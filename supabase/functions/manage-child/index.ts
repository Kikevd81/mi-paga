// Supabase Edge Function: Gestión de hijos por parte de un padre autenticado
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

async function sha256Hex(value: string): Promise<string> {
  const data = new TextEncoder().encode(value);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'No autenticado' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: authData, error: authErr } = await userClient.auth.getUser();
    if (authErr || !authData.user) {
      return new Response(JSON.stringify({ error: 'Sesión inválida' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const admin = createClient(supabaseUrl, serviceKey);
    const { data: caller } = await admin
      .from('family_members')
      .select('family_id, role')
      .eq('user_id', authData.user.id)
      .in('role', ['owner', 'parent'])
      .single();

    if (!caller) {
      return new Response(JSON.stringify({ error: 'Solo los padres pueden gestionar hijos' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json();
    const { action } = body;

    if (action === 'create') {
      const { displayName, alias, pin } = body;
      if (!displayName?.trim() || !alias?.trim() || !/^\d{4,6}$/.test(String(pin ?? ''))) {
        return new Response(JSON.stringify({ error: 'Nombre, alias y PIN (4-6 dígitos) obligatorios' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const techEmail = `${crypto.randomUUID()}@child.mipaga.local`;
      const techPassword = crypto.randomUUID();
      const { data: created, error: createErr } = await admin.auth.admin.createUser({
        email: techEmail,
        password: techPassword,
        email_confirm: true,
        user_metadata: { role: 'child', family_id: caller.family_id, alias: alias.trim() },
      });
      if (createErr || !created.user) throw createErr;

      const pinHash = await sha256Hex(`${created.user.id}:${pin}`);
      const { data: member, error: memErr } = await admin
        .from('family_members')
        .insert({
          family_id: caller.family_id,
          user_id: created.user.id,
          role: 'child',
          display_name: displayName.trim(),
          alias: alias.trim(),
          pin_hash: pinHash,
        })
        .select()
        .single();

      if (memErr) {
        await admin.auth.admin.deleteUser(created.user.id);
        throw memErr;
      }

      await admin.from('allowance_configurations').insert({
        family_id: caller.family_id,
        child_member_id: member.id,
        amount: 10,
        currency: 'EUR',
        frequency: 'weekly',
        pay_day: 7,
        bonus_percent: 10,
      });

      return new Response(JSON.stringify({ ok: true, member }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'reset_pin') {
      const { memberId, pin } = body;
      if (!memberId || !/^\d{4,6}$/.test(String(pin ?? ''))) {
        return new Response(JSON.stringify({ error: 'PIN inválido (4-6 dígitos)' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const { data: target } = await admin
        .from('family_members')
        .select('id, user_id')
        .eq('id', memberId)
        .eq('family_id', caller.family_id)
        .eq('role', 'child')
        .single();

      if (!target) {
        return new Response(JSON.stringify({ error: 'Hijo no encontrado' }), {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const pinHash = await sha256Hex(`${target.user_id}:${pin}`);
      await admin
        .from('family_members')
        .update({ pin_hash: pinHash, failed_pin_attempts: 0, pin_locked_until: null })
        .eq('id', target.id);

      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'delete') {
      const { memberId } = body;
      const { data: target } = await admin
        .from('family_members')
        .select('id, user_id')
        .eq('id', memberId)
        .eq('family_id', caller.family_id)
        .eq('role', 'child')
        .single();

      if (!target) {
        return new Response(JSON.stringify({ error: 'Hijo no encontrado' }), {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      await admin.auth.admin.deleteUser(target.user_id);
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ error: 'Acción no soportada' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

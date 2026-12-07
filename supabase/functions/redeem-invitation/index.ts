// Supabase Edge Function: Canjear código de invitación de 8 caracteres
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

async function sha256Hex(value: string): Promise<string> {
  const data = new TextEncoder().encode(value.trim().toUpperCase());
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const { code, role, email, password, alias, displayName, pin } = await req.json();
    if (!code || typeof code !== 'string') {
      return new Response(JSON.stringify({ error: 'Código inválido o caducado' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const codeHash = await sha256Hex(code);
    const { data: invitation, error: invError } = await supabase
      .from('family_invitations')
      .select('*')
      .eq('code_hash', codeHash)
      .is('used_at', null)
      .is('revoked_at', null)
      .gt('expires_at', new Date().toISOString())
      .single();

    if (invError || !invitation || (role && invitation.role !== role)) {
      return new Response(JSON.stringify({ error: 'Código inválido o caducado' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    let userId = '';
    let pinHash: string | null = null;

    if (invitation.role === 'child') {
      if (!alias || !pin || !/^\d{4,6}$/.test(pin)) {
        return new Response(JSON.stringify({ error: 'Alias y PIN de 4 a 6 dígitos obligatorios' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const techEmail = `${crypto.randomUUID()}@child.mipaga.local`;
      const techPassword = crypto.randomUUID();
      const { data: createdUser, error: userErr } = await supabase.auth.admin.createUser({
        email: techEmail,
        password: techPassword,
        email_confirm: true,
        user_metadata: { role: 'child', family_id: invitation.family_id, alias },
      });
      if (userErr || !createdUser.user) throw userErr;
      userId = createdUser.user.id;
      pinHash = await sha256Hex(`${userId}:${pin}`);
    } else {
      if (!email || !password) {
        return new Response(JSON.stringify({ error: 'Email y contraseña obligatorios' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const { data: createdUser, error: userErr } = await supabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { role: 'parent', family_id: invitation.family_id },
      });
      if (userErr || !createdUser.user) throw userErr;
      userId = createdUser.user.id;
    }

    await supabase.from('family_members').insert({
      family_id: invitation.family_id,
      user_id: userId,
      role: invitation.role,
      display_name: displayName || alias || email,
      alias: invitation.role === 'child' ? alias : null,
      pin_hash: pinHash,
    });

    await supabase
      .from('family_invitations')
      .update({ used_at: new Date().toISOString(), used_by_user_id: userId })
      .eq('id', invitation.id);

    await supabase.from('audit_logs').insert({
      family_id: invitation.family_id,
      user_id: userId,
      action: 'invitation_redeemed',
      entity: 'family_invitations',
      entity_id: invitation.id,
    });

    return new Response(JSON.stringify({ ok: true, familyId: invitation.family_id, role: invitation.role }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

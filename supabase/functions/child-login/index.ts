// Supabase Edge Function: Login de hijo/a con código de familia + alias + PIN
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
    const { familyCode, alias, pin } = await req.json();
    if (!familyCode || !alias || !pin) {
      return new Response(JSON.stringify({ error: 'Datos de acceso incompletos' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { data: family } = await supabase
      .from('families')
      .select('id, name')
      .eq('family_code', familyCode.trim().toUpperCase())
      .single();

    if (!family) {
      return new Response(JSON.stringify({ error: 'Credenciales inválidas' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: member } = await supabase
      .from('family_members')
      .select('*')
      .eq('family_id', family.id)
      .ilike('alias', alias.trim())
      .eq('role', 'child')
      .single();

    if (!member) {
      return new Response(JSON.stringify({ error: 'Credenciales inválidas' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (member.pin_locked_until && new Date(member.pin_locked_until) > new Date()) {
      return new Response(JSON.stringify({ error: 'PIN bloqueado temporalmente. Pide ayuda a tus padres.' }), {
        status: 429,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const expectedHash = await sha256Hex(`${member.user_id}:${pin}`);
    if (expectedHash !== member.pin_hash) {
      const attempts = (member.failed_pin_attempts ?? 0) + 1;
      const lockedUntil = attempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000).toISOString() : null;
      await supabase
        .from('family_members')
        .update({ failed_pin_attempts: attempts, pin_locked_until: lockedUntil })
        .eq('id', member.id);

      return new Response(JSON.stringify({ error: 'PIN incorrecto' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    await supabase
      .from('family_members')
      .update({ failed_pin_attempts: 0, pin_locked_until: null })
      .eq('id', member.id);

    const { data: userData } = await supabase.auth.admin.getUserById(member.user_id);
    const { data: linkData, error: linkErr } = await supabase.auth.admin.generateLink({
      type: 'magiclink',
      email: userData.user?.email ?? '',
    });
    if (linkErr) throw linkErr;

    return new Response(
      JSON.stringify({
        ok: true,
        familyName: family.name,
        member: { id: member.id, displayName: member.display_name, alias: member.alias },
        tokenHash: linkData.properties?.hashed_token,
        email: userData.user?.email,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

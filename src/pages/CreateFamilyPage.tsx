import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { createFamilyForCurrentUser, getCurrentMemberAndFamily } from '../lib/api';
import { supabase } from '../lib/supabase';

export function CreateFamilyPage() {
  const navigate = useNavigate();
  const [hasSession, setHasSession] = useState(false);
  const [familyName, setFamilyName] = useState('');
  const [parentName, setParentName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    getCurrentMemberAndFamily().then((res) => {
      if (res?.member && res?.family) {
        navigate('/padres', { replace: true });
      } else if (res?.user) {
        setHasSession(true);
      }
    });
  }, [navigate]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setInfo('');

    if (!familyName.trim()) {
      setError('Escribe un nombre para tu familia');
      return;
    }

    setLoading(true);
    try {
      if (!hasSession) {
        if (!email.trim() || password.length < 6) {
          setError('Introduce un email válido y una contraseña de al menos 6 caracteres');
          setLoading(false);
          return;
        }
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (signUpErr) throw signUpErr;

        if (!data.session) {
          setInfo(
            'Cuenta creada. Revisa tu correo para confirmar el email y después entra en "Ya tengo familia · Iniciar sesión" para terminar de crear tu familia.'
          );
          setLoading(false);
          return;
        }
      }

      await createFamilyForCurrentUser(familyName, parentName);
      navigate('/padres', { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto min-h-screen max-w-md bg-[#F6F6F9] px-5 py-6">
      <button
        type="button"
        onClick={() => navigate('/')}
        className="mb-6 flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-xs"
      >
        <ArrowLeft className="h-5 w-5 text-[#111827]" />
      </button>

      <form onSubmit={handleSubmit} className="space-y-4 rounded-3xl bg-white p-5 shadow-xs">
        <h1 className="text-xl font-bold text-[#111827]">Crear mi familia</h1>
        <p className="text-xs text-[#6B7280]">
          {hasSession
            ? 'Ya has iniciado sesión. Ponle nombre a tu familia para generar tu código de acceso.'
            : 'Crea tu cuenta de padre/madre y tu espacio familiar privado.'}
        </p>

        {error && <div className="rounded-2xl bg-[#FEE2E2] p-3 text-xs text-[#DC2626]">{error}</div>}
        {info && <div className="rounded-2xl bg-[#D1FAE5] p-3 text-xs text-[#047857]">{info}</div>}

        <div>
          <label className="mb-1 block text-xs font-medium text-[#4B5563]">Nombre de la familia</label>
          <input
            type="text"
            value={familyName}
            onChange={(e) => setFamilyName(e.target.value)}
            placeholder="Ej. Familia Vila"
            className="w-full rounded-xl border border-[#D1D5DB] px-3 py-2.5 text-sm outline-none focus:border-[#5B21B6]"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-[#4B5563]">Tu nombre (padre/madre)</label>
          <input
            type="text"
            value={parentName}
            onChange={(e) => setParentName(e.target.value)}
            placeholder="Ej. Enrique"
            className="w-full rounded-xl border border-[#D1D5DB] px-3 py-2.5 text-sm outline-none focus:border-[#5B21B6]"
          />
        </div>

        {!hasSession && (
          <>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#4B5563]">Tu email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu@email.com"
                className="w-full rounded-xl border border-[#D1D5DB] px-3 py-2.5 text-sm outline-none focus:border-[#5B21B6]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#4B5563]">Contraseña (mín. 6 caracteres)</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-[#D1D5DB] px-3 py-2.5 text-sm outline-none focus:border-[#5B21B6]"
              />
            </div>
          </>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-full bg-[#5B21B6] py-3 text-sm font-semibold text-white hover:bg-[#4C1D95] disabled:opacity-50"
        >
          {loading ? 'Creando...' : 'Crear familia y entrar'}
        </button>
      </form>
    </div>
  );
}

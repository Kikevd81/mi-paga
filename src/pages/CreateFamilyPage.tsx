import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { createNewFamilyState } from '../lib/familyStore';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

export function CreateFamilyPage() {
  const navigate = useNavigate();
  const [familyName, setFamilyName] = useState('');
  const [firstChild, setFirstChild] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!familyName.trim()) {
      setError('Escribe un nombre para tu familia');
      return;
    }

    if (isSupabaseConfigured && email.trim() && password.length >= 6) {
      setLoading(true);
      const { error: signUpErr } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { family_name: familyName.trim(), role: 'owner' } },
      });
      setLoading(false);
      if (signUpErr) {
        setError(signUpErr.message);
        return;
      }
    }

    createNewFamilyState(familyName, firstChild);
    navigate('/padres');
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
          Empieza desde cero con tus propios nombres. Luego podrás añadir más hijos o cambiar cualquier dato.
        </p>

        {error && <div className="rounded-2xl bg-[#FEE2E2] p-3 text-xs text-[#DC2626]">{error}</div>}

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
          <label className="mb-1 block text-xs font-medium text-[#4B5563]">Primer hijo/a (opcional)</label>
          <input
            type="text"
            value={firstChild}
            onChange={(e) => setFirstChild(e.target.value)}
            placeholder="Ej. Lucas"
            className="w-full rounded-xl border border-[#D1D5DB] px-3 py-2.5 text-sm outline-none focus:border-[#5B21B6]"
          />
        </div>

        {isSupabaseConfigured && (
          <>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#4B5563]">Tu email (padre/madre)</label>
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

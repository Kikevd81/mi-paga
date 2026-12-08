import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { loadFamilyState, saveFamilyState } from '../lib/familyStore';

export function LoginPage() {
  const [params] = useSearchParams();
  const initialMode = params.get('mode') === 'parent' ? 'parent' : 'child';
  const [mode, setMode] = useState<'child' | 'parent'>(initialMode);
  const [familyState] = useState(() => loadFamilyState());
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [familyCode, setFamilyCode] = useState(familyState.familyCode);
  const [alias, setAlias] = useState(familyState.children[0]?.alias ?? '');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function handleParentSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!isSupabaseConfigured) {
      navigate('/padres');
      return;
    }
    setLoading(true);
    const { error: authErr } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (authErr) {
      setError('Email o contraseña incorrectos');
      return;
    }
    navigate('/padres');
  }

  async function handleChildSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (pin.length < 4) {
      setError('Introduce tu PIN de 4 a 6 dígitos');
      return;
    }
    if (!isSupabaseConfigured) {
      const match = familyState.children.find(
        (c) => c.alias.toLowerCase() === alias.trim().toLowerCase()
      );
      if (match) {
        saveFamilyState({ ...familyState, selectedChildId: match.id });
      }
      navigate('/hija');
      return;
    }
    setLoading(true);
    const { data, error: fnErr } = await supabase.functions.invoke('child-login', {
      body: { familyCode, alias, pin },
    });
    setLoading(false);
    if (fnErr || !data?.ok) {
      setError(data?.error ?? 'No se pudo iniciar sesión');
      return;
    }
    navigate('/hija');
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

      <div className="mb-6 flex rounded-full bg-[#E5E7EB] p-1">
        <button
          type="button"
          onClick={() => setMode('child')}
          className={`flex-1 rounded-full py-2 text-sm font-semibold transition ${
            mode === 'child' ? 'bg-white text-[#5B21B6] shadow-xs' : 'text-[#6B7280]'
          }`}
        >
          Soy hijo/a
        </button>
        <button
          type="button"
          onClick={() => setMode('parent')}
          className={`flex-1 rounded-full py-2 text-sm font-semibold transition ${
            mode === 'parent' ? 'bg-white text-[#5B21B6] shadow-xs' : 'text-[#6B7280]'
          }`}
        >
          Soy padre/madre
        </button>
      </div>

      {!isSupabaseConfigured && (
        <div className="mb-4 rounded-2xl bg-[#FEF3C7] p-3 text-xs text-[#B45309]">
          Modo demo local: puedes entrar directamente o crear tu propia familia desde el inicio.
        </div>
      )}

      {error && <div className="mb-4 rounded-2xl bg-[#FEE2E2] p-3 text-xs text-[#DC2626]">{error}</div>}

      {mode === 'parent' ? (
        <form onSubmit={handleParentSubmit} className="space-y-4 rounded-3xl bg-white p-5 shadow-xs">
          <h1 className="text-xl font-bold text-[#111827]">Acceso padres</h1>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#4B5563]">Correo electrónico</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="padres@ejemplo.com"
              className="w-full rounded-xl border border-[#D1D5DB] px-3 py-2.5 text-sm outline-none focus:border-[#5B21B6]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#4B5563]">Contraseña</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-[#D1D5DB] px-3 py-2.5 text-sm outline-none focus:border-[#5B21B6]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-[#5B21B6] py-3 text-sm font-semibold text-white hover:bg-[#4C1D95] disabled:opacity-50"
          >
            {loading ? 'Entrando...' : 'Entrar como padre/madre'}
          </button>
        </form>
      ) : (
        <form onSubmit={handleChildSubmit} className="space-y-4 rounded-3xl bg-white p-5 shadow-xs">
          <h1 className="text-xl font-bold text-[#111827]">Entrar a mi familia</h1>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#4B5563]">Código de familia</label>
            <input
              type="text"
              value={familyCode}
              onChange={(e) => setFamilyCode(e.target.value.toUpperCase())}
              className="font-mono-num w-full rounded-xl border border-[#D1D5DB] px-3 py-2.5 text-sm uppercase outline-none focus:border-[#5B21B6]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#4B5563]">Tu alias</label>
            <input
              type="text"
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
              placeholder="Ej. Lucas"
              className="w-full rounded-xl border border-[#D1D5DB] px-3 py-2.5 text-sm outline-none focus:border-[#5B21B6]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#4B5563]">PIN (4-6 dígitos)</label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
              placeholder="••••"
              className="font-mono-num w-full rounded-xl border border-[#D1D5DB] px-3 py-2.5 text-center text-lg tracking-widest outline-none focus:border-[#5B21B6]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-[#5B21B6] py-3 text-sm font-semibold text-white hover:bg-[#4C1D95] disabled:opacity-50"
          >
            {loading ? 'Entrando...' : 'Entrar'}
          </button>
        </form>
      )}
    </div>
  );
}

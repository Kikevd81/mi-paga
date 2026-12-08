import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { getCurrentMemberAndFamily } from '../lib/api';
import { supabase } from '../lib/supabase';

export function LoginPage() {
  const [params] = useSearchParams();
  const initialMode = params.get('mode') === 'parent' ? 'parent' : 'child';
  const [mode, setMode] = useState<'child' | 'parent'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [familyCode, setFamilyCode] = useState('');
  const [alias, setAlias] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function handleParentSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { error: authErr } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (authErr) throw authErr;

      const ctx = await getCurrentMemberAndFamily();
      if (!ctx?.family) {
        navigate('/crear-familia');
      } else if (ctx.member?.role === 'child') {
        navigate('/hija');
      } else {
        navigate('/padres');
      }
    } catch (err) {
      setError((err as Error).message || 'Email o contraseña incorrectos');
    } finally {
      setLoading(false);
    }
  }

  async function handleChildSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!familyCode.trim() || !alias.trim() || pin.length < 4) {
      setError('Introduce el código de tu familia, tu alias y tu PIN');
      return;
    }

    setLoading(true);
    try {
      const { data, error: fnErr } = await supabase.functions.invoke('child-login', {
        body: { familyCode: familyCode.trim(), alias: alias.trim(), pin },
      });
      if (fnErr || !data?.ok || !data?.tokenHash) {
        throw new Error(data?.error ?? 'Credenciales inválidas');
      }

      const { error: otpErr } = await supabase.auth.verifyOtp({
        token_hash: data.tokenHash,
        type: 'magiclink',
      });
      if (otpErr) throw otpErr;

      navigate('/hija');
    } catch (err) {
      setError((err as Error).message || 'No se pudo iniciar sesión');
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

      <div className="mb-6 flex rounded-full bg-[#E5E7EB] p-1">
        <button
          type="button"
          onClick={() => {
            setError('');
            setMode('child');
          }}
          className={`flex-1 rounded-full py-2 text-sm font-semibold transition ${
            mode === 'child' ? 'bg-white text-[#5B21B6] shadow-xs' : 'text-[#6B7280]'
          }`}
        >
          Soy hijo/a
        </button>
        <button
          type="button"
          onClick={() => {
            setError('');
            setMode('parent');
          }}
          className={`flex-1 rounded-full py-2 text-sm font-semibold transition ${
            mode === 'parent' ? 'bg-white text-[#5B21B6] shadow-xs' : 'text-[#6B7280]'
          }`}
        >
          Soy padre/madre
        </button>
      </div>

      {error && <div className="mb-4 rounded-2xl bg-[#FEE2E2] p-3 text-xs text-[#DC2626]">{error}</div>}

      {mode === 'parent' ? (
        <form onSubmit={handleParentSubmit} className="space-y-4 rounded-3xl bg-white p-5 shadow-xs">
          <h1 className="text-xl font-bold text-[#111827]">Acceso padres</h1>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#4B5563]">Correo electrónico</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@email.com"
              className="w-full rounded-xl border border-[#D1D5DB] px-3 py-2.5 text-sm outline-none focus:border-[#5B21B6]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#4B5563]">Contraseña</label>
            <input
              type="password"
              required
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
              required
              value={familyCode}
              onChange={(e) => setFamilyCode(e.target.value.toUpperCase())}
              placeholder="Ej. PAGA-4821"
              className="font-mono-num w-full rounded-xl border border-[#D1D5DB] px-3 py-2.5 text-sm uppercase outline-none focus:border-[#5B21B6]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#4B5563]">Tu alias</label>
            <input
              type="text"
              required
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
              required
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

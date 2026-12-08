import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Home, Wallet, PiggyBank, History, Flame, LogOut } from 'lucide-react';
import { BottomNav } from '../components/BottomNav';
import { calculateBonus, calculateSavingsStreak, calculateTotalPayment, formatEuro } from '../lib/allowance';
import {
  AllowanceConfigRow,
  AllowancePeriodView,
  createOrConfirmPeriodPayment,
  FamilyMemberRow,
  FamilyRow,
  fetchFamilyData,
  getCurrentMemberAndFamily,
  updatePeriodPayment,
} from '../lib/api';
import { supabase } from '../lib/supabase';

type ChildTab = 'inicio' | 'paga' | 'ahorro' | 'historial';

export function ChildDashboard() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<ChildTab>('inicio');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [member, setMember] = useState<FamilyMemberRow | null>(null);
  const [family, setFamily] = useState<FamilyRow | null>(null);
  const [config, setConfig] = useState<AllowanceConfigRow | null>(null);
  const [periods, setPeriods] = useState<AllowancePeriodView[]>([]);
  const [savingsInput, setSavingsInput] = useState(0);

  const loadAll = useCallback(async () => {
    setLoading(true);
    const ctx = await getCurrentMemberAndFamily();
    if (!ctx?.family || !ctx.member) {
      navigate('/login', { replace: true });
      return;
    }
    setMember(ctx.member);
    setFamily(ctx.family);
    const data = await fetchFamilyData(ctx.family.id);
    const myConfig = data.configs.find((c) => c.child_member_id === ctx.member?.id) ?? null;
    const myPeriods = data.periods.filter((p) => p.child_member_id === ctx.member?.id);
    setConfig(myConfig);
    setPeriods(myPeriods);
    const activePeriod = myPeriods.find((p) => p.status !== 'paid');
    setSavingsInput(activePeriod?.savings_amount ?? 0);
    setLoading(false);
  }, [navigate]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleLogout() {
    await supabase.auth.signOut();
    navigate('/login', { replace: true });
  }

  if (loading || !member || !family) {
    return <div className="flex min-h-screen items-center justify-center bg-[#F6F6F9] text-sm">Cargando...</div>;
  }

  const activePeriod = periods.find((p) => p.status !== 'paid') ?? null;
  const paidPeriods = periods.filter((p) => p.status === 'paid');
  const baseAmount = activePeriod ? activePeriod.base_amount : Number(config?.amount ?? 10);
  const bonusPercent = activePeriod ? activePeriod.bonus_percent_snapshot : Number(config?.bonus_percent ?? 10);
  const bonus = calculateBonus(savingsInput, bonusPercent);
  const total = calculateTotalPayment(baseAmount, savingsInput, bonusPercent);
  const streak = calculateSavingsStreak(paidPeriods.map((p) => p.savings_amount));

  async function saveChildAction(markReceived: boolean) {
    if (!family || !member) return;
    setSaving(true);
    try {
      const nextStatus = markReceived ? 'received_by_child' : activePeriod?.status ?? 'pending';
      if (activePeriod) {
        await updatePeriodPayment({
          periodId: activePeriod.id,
          familyId: family.id,
          baseAmount,
          savingsAmount: savingsInput,
          bonusPercent,
          status: nextStatus,
        });
      } else {
        const today = new Date().toISOString().slice(0, 10);
        const label = new Date().toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
        await createOrConfirmPeriodPayment({
          familyId: family.id,
          childMemberId: member.id,
          startDate: today,
          endDate: today,
          periodLabel: label,
          baseAmount,
          savingsAmount: savingsInput,
          bonusPercent,
          status: nextStatus,
        });
      }
      await loadAll();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto min-h-screen max-w-md bg-[#F6F6F9] px-4 pb-24 pt-5">
      <header className="mb-5 flex items-center justify-between">
        <div>
          <p className="text-xs text-[#6B7280]">{family.name} · Hola, {member.display_name}</p>
          <h1 className="text-xl font-bold text-[#111827]">Mi Paga</h1>
        </div>
        <div className="flex items-center gap-2">
          {streak > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#D1FAE5] px-3 py-1 text-xs font-semibold text-[#047857]">
              <Flame className="h-3.5 w-3.5" /> {streak} seguidas
            </span>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-[#4B5563] shadow-xs"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {tab === 'inicio' && (
        <div className="space-y-4">
          <div className="rounded-3xl bg-[#5B21B6] p-5 text-white shadow-sm">
            <div className="flex items-center justify-between text-xs text-[#EDE9FE]">
              <span>Próxima paga</span>
              <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 font-semibold text-[#B45309]">
                {config?.frequency === 'monthly' ? 'Mensual' : 'Semanal'}
              </span>
            </div>
            <p className="font-mono-num mt-2 text-3xl font-bold">{formatEuro(total)}</p>
            <div className="mt-3 flex items-center justify-between border-t border-white/15 pt-3 text-xs text-[#EDE9FE]">
              <span>{formatEuro(baseAmount)} base + {bonusPercent} % de {formatEuro(savingsInput)}</span>
              <button type="button" onClick={() => setTab('paga')} className="font-semibold text-white underline">
                Desglose &gt;
              </button>
            </div>
          </div>

          <div className="rounded-3xl bg-white p-5 shadow-xs">
            <h2 className="text-base font-bold text-[#111827]">Tu ahorro de esta paga</h2>
            <p className="mt-1 text-sm text-[#4B5563]">
              Llevas <strong className="text-[#111827]">{formatEuro(savingsInput)}</strong> guardados.
            </p>
            <button
              type="button"
              onClick={() => setTab('ahorro')}
              className="mt-4 w-full rounded-full bg-[#EDE9FE] py-2.5 text-sm font-semibold text-[#5B21B6]"
            >
              Actualizar lo que me queda
            </button>
          </div>
        </div>
      )}

      {tab === 'paga' && (
        <div className="rounded-3xl bg-white p-5 shadow-xs">
          <p className="text-xs font-medium text-[#6B7280]">Estado actual</p>
          <div className="mt-3 flex items-center justify-between text-xs font-semibold">
            <span className={!activePeriod || activePeriod.status === 'pending' ? 'text-[#5B21B6]' : 'text-[#047857]'}>1. Programada</span>
            <span className={activePeriod?.status === 'received_by_child' ? 'text-[#5B21B6]' : 'text-[#9CA3AF]'}>2. Recibida</span>
            <span className="text-[#9CA3AF]">3. Confirmada</span>
          </div>
          <div className="mt-4 space-y-2 border-t border-[#F3F4F6] pt-4 text-sm">
            <div className="flex justify-between"><span>Paga base</span><span>{formatEuro(baseAmount)}</span></div>
            <div className="flex justify-between"><span>Ahorro declarado</span><span>{formatEuro(savingsInput)}</span></div>
            <div className="flex justify-between"><span>Bonus ({bonusPercent} %)</span><span className="font-semibold text-[#047857]">+ {formatEuro(bonus)}</span></div>
            <div className="flex justify-between border-t pt-2 font-bold"><span>Total estimado</span><span className="text-[#5B21B6]">{formatEuro(total)}</span></div>
          </div>
          <button
            type="button"
            disabled={saving || activePeriod?.status === 'received_by_child'}
            onClick={() => saveChildAction(true)}
            className="mt-5 w-full rounded-full bg-[#5B21B6] py-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            {activePeriod?.status === 'received_by_child' ? 'Esperando confirmación de tus padres' : 'He recibido la paga'}
          </button>
        </div>
      )}

      {tab === 'ahorro' && (
        <div className="rounded-3xl bg-white p-5 shadow-xs">
          <h2 className="text-base font-bold text-[#111827]">Lo que me queda</h2>
          <p className="mt-1 text-xs text-[#6B7280]">¿Cuánto has guardado antes de la siguiente paga?</p>
          <input
            type="number"
            min={0}
            step="0.5"
            value={savingsInput}
            onChange={(e) => setSavingsInput(Math.max(0, Number(e.target.value) || 0))}
            className="font-mono-num mt-4 w-full rounded-2xl bg-[#F3F4F6] px-4 py-3 text-2xl font-bold outline-none"
          />
          <div className="mt-3 flex gap-2">
            {[0, 5, 10, 15].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setSavingsInput(preset)}
                className={`flex-1 rounded-full py-1.5 text-xs font-semibold ${
                  savingsInput === preset ? 'border border-[#5B21B6] bg-[#EDE9FE] text-[#5B21B6]' : 'bg-[#F3F4F6] text-[#4B5563]'
                }`}
              >
                {preset} €
              </button>
            ))}
          </div>
          <div className="mt-4 rounded-2xl bg-[#D1FAE5] p-4 text-sm text-[#047857]">
            <div className="flex justify-between font-semibold">
              <span>Bonus ({bonusPercent} %)</span>
              <span>+ {formatEuro(bonus)}</span>
            </div>
            <div className="mt-1 flex justify-between font-bold">
              <span>Total próxima paga</span>
              <span>{formatEuro(total)}</span>
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => saveChildAction(false)}
            className="mt-4 w-full rounded-full bg-[#5B21B6] py-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            {saving ? 'Guardando...' : 'Guardar ahorro'}
          </button>
        </div>
      )}

      {tab === 'historial' && (
        <div className="space-y-3">
          {paidPeriods.length === 0 ? (
            <div className="rounded-2xl bg-white p-5 text-center text-xs text-[#6B7280] shadow-xs">
              Aún no hay pagas confirmadas.
            </div>
          ) : (
            paidPeriods.map((item) => (
              <div key={item.id} className="flex items-center justify-between rounded-2xl bg-white p-4 shadow-xs">
                <div>
                  <p className="text-sm font-semibold capitalize text-[#111827]">{item.period_label}</p>
                  <p className="text-xs text-[#6B7280]">
                    {formatEuro(item.base_amount)} base · Ahorro {formatEuro(item.savings_amount)} (+{formatEuro(item.bonus_amount)})
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono-num text-sm font-bold text-[#111827]">{formatEuro(item.total_amount)}</p>
                  <span className="rounded-full bg-[#D1FAE5] px-2 py-0.5 text-[10px] font-semibold text-[#047857]">
                    Confirmada
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      <BottomNav
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'inicio', label: 'Inicio', icon: <Home className="h-5 w-5" /> },
          { id: 'paga', label: 'Mi paga', icon: <Wallet className="h-5 w-5" /> },
          { id: 'ahorro', label: 'Ahorro', icon: <PiggyBank className="h-5 w-5" /> },
          { id: 'historial', label: 'Historial', icon: <History className="h-5 w-5" /> },
        ]}
      />
    </div>
  );
}

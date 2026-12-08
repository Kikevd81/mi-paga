import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LayoutGrid, CheckCircle2, SlidersHorizontal, BarChart3, LogOut, Trash2, UserPlus } from 'lucide-react';
import { BottomNav } from '../components/BottomNav';
import { calculateBonus, calculateTotalPayment, formatEuro, Frequency, PaymentMethod } from '../lib/allowance';
import {
  AllowanceConfigRow,
  AllowancePeriodView,
  createOrConfirmPeriodPayment,
  deletePeriod,
  FamilyMemberRow,
  FamilyRow,
  fetchFamilyData,
  getCurrentMemberAndFamily,
  saveChildConfig,
  updatePeriodPayment,
} from '../lib/api';
import { supabase } from '../lib/supabase';

type ParentTab = 'resumen' | 'pagas' | 'ajustes' | 'historial';

export function ParentDashboard() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<ParentTab>('resumen');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const [family, setFamily] = useState<FamilyRow | null>(null);
  const [currentUserId, setCurrentUserId] = useState('');
  const [members, setMembers] = useState<FamilyMemberRow[]>([]);
  const [configs, setConfigs] = useState<AllowanceConfigRow[]>([]);
  const [periods, setPeriods] = useState<AllowancePeriodView[]>([]);
  const [selectedChildId, setSelectedChildId] = useState<string>('');

  // Form estados para Pagas
  const [editingPeriodId, setEditingPeriodId] = useState<string | null>(null);
  const [payMonth, setPayMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [payWeek, setPayWeek] = useState<number>(1);
  const [payBase, setPayBase] = useState<number>(10);
  const [paySavings, setPaySavings] = useState<number>(0);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('cash');

  // Form estados para Ajustes (nuevo hijo)
  const [childName, setChildName] = useState('');
  const [childAlias, setChildAlias] = useState('');
  const [childPin, setChildPin] = useState('');

  // Form estados para Ajustes (config paga)
  const [cfgAmount, setCfgAmount] = useState<number>(10);
  const [cfgFreq, setCfgFreq] = useState<Frequency>('weekly');
  const [cfgDay, setCfgDay] = useState<number>(7);
  const [cfgBonus, setCfgBonus] = useState<number>(10);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const ctx = await getCurrentMemberAndFamily();
      if (!ctx?.family || !ctx.member) {
        navigate('/crear-familia', { replace: true });
        return;
      }
      setFamily(ctx.family);
      setCurrentUserId(ctx.user.id);
      const data = await fetchFamilyData(ctx.family.id);
      setMembers(data.members);
      setConfigs(data.configs);
      setPeriods(data.periods);

      const children = data.members.filter((m) => m.role === 'child');
      setSelectedChildId((prev) => (children.some((c) => c.id === prev) ? prev : children[0]?.id ?? ''));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const children = members.filter((m) => m.role === 'child');
  const selectedChild = children.find((c) => c.id === selectedChildId) ?? null;
  const selectedConfig = configs.find((c) => c.child_member_id === selectedChildId) ?? null;

  useEffect(() => {
    if (selectedConfig) {
      setCfgAmount(Number(selectedConfig.amount));
      setCfgFreq(selectedConfig.frequency);
      setCfgDay(selectedConfig.pay_day);
      setCfgBonus(Number(selectedConfig.bonus_percent));
      if (!editingPeriodId) {
        setPayBase(Number(selectedConfig.amount));
      }
    }
  }, [selectedConfig, editingPeriodId]);

  async function handleLogout() {
    await supabase.auth.signOut();
    navigate('/login', { replace: true });
  }

  async function handleCreateChild(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setFeedback('');
    setSaving(true);
    try {
      const { data, error: fnErr } = await supabase.functions.invoke('manage-child', {
        body: { action: 'create', displayName: childName, alias: childAlias || childName, pin: childPin },
      });
      if (fnErr || !data?.ok) throw new Error(data?.error ?? fnErr?.message ?? 'Error al crear hijo/a');
      setChildName('');
      setChildAlias('');
      setChildPin('');
      setFeedback('Hijo/a añadido correctamente.');
      await loadAll();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteChild(memberId: string) {
    setError('');
    setSaving(true);
    try {
      const { data, error: fnErr } = await supabase.functions.invoke('manage-child', {
        body: { action: 'delete', memberId },
      });
      if (fnErr || !data?.ok) throw new Error(data?.error ?? 'No se pudo eliminar');
      setFeedback('Miembro eliminado.');
      await loadAll();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveConfig() {
    if (!family || !selectedChild) return;
    setError('');
    setFeedback('');
    setSaving(true);
    try {
      await saveChildConfig(family.id, selectedChild.id, {
        amount: cfgAmount,
        frequency: cfgFreq,
        pay_day: cfgDay,
        bonus_percent: cfgBonus,
      });
      setFeedback(`Configuración de ${selectedChild.display_name} guardada.`);
      await loadAll();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmPayment() {
    if (!family || !selectedChild) return;
    setError('');
    setFeedback('');
    setSaving(true);
    try {
      const [y, m] = payMonth.split('-').map(Number);
      const monthName = new Date(y, m - 1, 1).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
      const label = cfgFreq === 'weekly' ? `Semana ${payWeek} · ${monthName}` : monthName;
      const startDate = `${payMonth}-${String(cfgFreq === 'weekly' ? Math.min(28, (payWeek - 1) * 7 + 1) : 1).padStart(2, '0')}`;
      const bonusPct = selectedConfig ? Number(selectedConfig.bonus_percent) : cfgBonus;

      if (editingPeriodId) {
        await updatePeriodPayment({
          periodId: editingPeriodId,
          familyId: family.id,
          baseAmount: payBase,
          savingsAmount: paySavings,
          bonusPercent: bonusPct,
          status: 'paid',
          paymentMethod: payMethod,
          confirmedByUserId: currentUserId,
        });
      } else {
        await createOrConfirmPeriodPayment({
          familyId: family.id,
          childMemberId: selectedChild.id,
          startDate,
          endDate: startDate,
          periodLabel: label,
          baseAmount: payBase,
          savingsAmount: paySavings,
          bonusPercent: bonusPct,
          status: 'paid',
          paymentMethod: payMethod,
          confirmedByUserId: currentUserId,
        });
      }

      setEditingPeriodId(null);
      setPaySavings(0);
      setFeedback(`Paga confirmada para ${selectedChild.display_name}.`);
      await loadAll();
      setTab('resumen');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeletePeriod(periodId: string) {
    setError('');
    setSaving(true);
    try {
      await deletePeriod(periodId);
      setFeedback('Paga eliminada.');
      await loadAll();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center bg-[#F6F6F9] text-sm">Cargando familia...</div>;
  }

  const childPeriods = periods.filter((p) => !selectedChild || p.child_member_id === selectedChild.id);
  const totalPaid = childPeriods.filter((p) => p.status === 'paid').reduce((acc, p) => acc + p.total_amount, 0);
  const pendingPeriods = childPeriods.filter((p) => p.status !== 'paid');
  const paidPeriods = childPeriods.filter((p) => p.status === 'paid');

  return (
    <div className="mx-auto min-h-screen max-w-md bg-[#F6F6F9] px-4 pb-24 pt-5">
      <header className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-xs text-[#6B7280]">
            {family?.name} · Código: <strong className="font-mono-num text-[#5B21B6]">{family?.family_code}</strong>
          </p>
          <h1 className="text-xl font-bold text-[#111827]">Panel de padres</h1>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#4B5563] shadow-xs"
        >
          <LogOut className="h-3.5 w-3.5" /> Salir
        </button>
      </header>

      {error && <div className="mb-3 rounded-2xl bg-[#FEE2E2] p-3 text-xs text-[#DC2626]">{error}</div>}
      {feedback && <div className="mb-3 rounded-2xl bg-[#D1FAE5] p-3 text-xs font-semibold text-[#047857]">{feedback}</div>}

      {tab === 'resumen' && (
        <div className="space-y-4">
          <div className="rounded-3xl bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#111827]">Miembros de la familia</h2>
              <button type="button" onClick={() => setTab('ajustes')} className="text-xs font-semibold text-[#5B21B6]">
                + Añadir hijo/a
              </button>
            </div>
            <div className="mt-2 space-y-1.5">
              {members.map((m) => (
                <div key={m.id} className="flex items-center justify-between rounded-xl bg-[#F6F6F9] px-3 py-2 text-xs">
                  <span className="font-semibold text-[#111827]">
                    {m.display_name} {m.alias ? `(${m.alias})` : ''}
                  </span>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#5B21B6]">
                    {m.role === 'child' ? 'Hijo/a' : 'Padre/Madre'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {children.length === 0 ? (
            <div className="rounded-3xl bg-white p-5 text-center shadow-xs">
              <p className="text-sm font-semibold">Añade a tu primer hijo/a</p>
              <p className="mt-1 text-xs text-[#6B7280]">Crea su alias y PIN en Ajustes para que pueda entrar desde su móvil.</p>
              <button
                type="button"
                onClick={() => setTab('ajustes')}
                className="mt-3 rounded-full bg-[#5B21B6] px-5 py-2 text-xs font-semibold text-white"
              >
                Ir a Ajustes
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                {children.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedChildId(c.id)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                      selectedChildId === c.id ? 'bg-[#5B21B6] text-white' : 'bg-white text-[#4B5563]'
                    }`}
                  >
                    {c.display_name}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-white p-4 shadow-xs">
                  <p className="text-xs text-[#6B7280]">Total confirmado</p>
                  <p className="font-mono-num mt-1 text-xl font-bold text-[#047857]">{formatEuro(totalPaid)}</p>
                </div>
                <div className="rounded-2xl bg-white p-4 shadow-xs">
                  <p className="text-xs text-[#6B7280]">Pendientes</p>
                  <p className="font-mono-num mt-1 text-xl font-bold text-[#5B21B6]">{pendingPeriods.length}</p>
                </div>
              </div>

              {childPeriods.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-[#6B7280]">Pagas recientes</h3>
                  {childPeriods.slice(0, 5).map((p) => (
                    <div key={p.id} className="flex items-center justify-between rounded-2xl bg-white p-3.5 shadow-xs">
                      <div>
                        <p className="text-sm font-semibold capitalize">{p.period_label}</p>
                        <p className="text-xs text-[#6B7280]">
                          {p.status === 'paid' ? 'Confirmada' : p.status === 'received_by_child' ? 'Marcada por hijo/a' : 'Pendiente'} ·{' '}
                          {formatEuro(p.total_amount)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPeriodId(p.id);
                            setPayBase(p.base_amount);
                            setPaySavings(p.savings_amount);
                            setPayMethod(p.payment_method ?? 'cash');
                            setTab('pagas');
                          }}
                          className="rounded-lg bg-[#EDE9FE] px-2.5 py-1 text-xs font-semibold text-[#5B21B6]"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePeriod(p.id)}
                          className="rounded-lg bg-[#FEE2E2] px-2.5 py-1 text-xs font-semibold text-[#DC2626]"
                        >
                          Eliminar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {tab === 'pagas' && (
        <div className="space-y-4 rounded-3xl bg-white p-5 shadow-xs">
          {!selectedChild ? (
            <p className="text-xs text-[#6B7280]">Primero añade un hijo/a en Ajustes.</p>
          ) : (
            <>
              <div>
                <p className="text-xs font-medium text-[#6B7280]">Dirigir paga a:</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {children.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setEditingPeriodId(null);
                        setSelectedChildId(c.id);
                      }}
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                        selectedChildId === c.id ? 'bg-[#5B21B6] text-white' : 'bg-[#F3F4F6] text-[#4B5563]'
                      }`}
                    >
                      {c.display_name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-[#4B5563]">Mes</label>
                  <input
                    type="month"
                    value={payMonth}
                    onChange={(e) => setPayMonth(e.target.value)}
                    className="mt-1 w-full rounded-xl bg-[#F3F4F6] px-3 py-2 text-xs font-semibold outline-none"
                  />
                </div>
                {cfgFreq === 'weekly' && (
                  <div>
                    <label className="text-xs font-medium text-[#4B5563]">Semana del mes</label>
                    <select
                      value={payWeek}
                      onChange={(e) => setPayWeek(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl bg-[#F3F4F6] px-3 py-2 text-xs font-semibold outline-none"
                    >
                      {[1, 2, 3, 4, 5].map((w) => (
                        <option key={w} value={w}>Semana {w}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-[#4B5563]">Paga base (€)</label>
                  <input
                    type="number"
                    min={1}
                    value={payBase}
                    onChange={(e) => setPayBase(Math.max(1, Number(e.target.value) || 1))}
                    className="font-mono-num mt-1 w-full rounded-xl bg-[#F3F4F6] px-3 py-2 text-sm font-bold outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-[#4B5563]">Ahorro (€)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={paySavings}
                    onChange={(e) => setPaySavings(Math.max(0, Number(e.target.value) || 0))}
                    className="font-mono-num mt-1 w-full rounded-xl bg-[#F3F4F6] px-3 py-2 text-sm font-bold outline-none"
                  />
                </div>
              </div>

              <div className="rounded-2xl bg-[#F6F6F9] p-3 text-xs">
                Total a confirmar:{' '}
                <strong className="font-mono-num text-sm text-[#5B21B6]">
                  {formatEuro(calculateTotalPayment(payBase, paySavings, cfgBonus))}
                </strong>{' '}
                (bonus {formatEuro(calculateBonus(paySavings, cfgBonus))})
              </div>

              <div className="flex gap-2">
                {(['cash', 'bizum_transfer'] as PaymentMethod[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPayMethod(m)}
                    className={`flex-1 rounded-full py-2 text-xs font-semibold ${
                      payMethod === m ? 'bg-[#EDE9FE] text-[#5B21B6]' : 'bg-[#F3F4F6] text-[#4B5563]'
                    }`}
                  >
                    {m === 'cash' ? 'Efectivo' : 'Bizum / Transf.'}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={handleConfirmPayment}
                className="w-full rounded-full bg-[#5B21B6] py-3 text-sm font-semibold text-white disabled:opacity-50"
              >
                {saving ? 'Guardando...' : editingPeriodId ? 'Guardar cambios y confirmar' : 'Confirmar abono'}
              </button>
            </>
          )}
        </div>
      )}

      {tab === 'ajustes' && (
        <div className="space-y-4">
          <form onSubmit={handleCreateChild} className="space-y-3 rounded-3xl bg-white p-5 shadow-xs">
            <h2 className="text-sm font-bold text-[#111827]">Añadir hijo/a</h2>
            <input
              type="text"
              required
              value={childName}
              onChange={(e) => setChildName(e.target.value)}
              placeholder="Nombre (ej. Lucas)"
              className="w-full rounded-xl border border-[#D1D5DB] px-3 py-2 text-sm outline-none"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={childAlias}
                onChange={(e) => setChildAlias(e.target.value)}
                placeholder="Alias de acceso"
                className="rounded-xl border border-[#D1D5DB] px-3 py-2 text-sm outline-none"
              />
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                required
                value={childPin}
                onChange={(e) => setChildPin(e.target.value.replace(/\D/g, ''))}
                placeholder="PIN (4-6 díg.)"
                className="font-mono-num rounded-xl border border-[#D1D5DB] px-3 py-2 text-sm outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#5B21B6] py-2.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              <UserPlus className="h-4 w-4" /> Crear perfil de hijo/a
            </button>

            {children.length > 0 && (
              <div className="space-y-2 pt-2">
                {children.map((c) => (
                  <div key={c.id} className="flex items-center justify-between rounded-xl bg-[#F6F6F9] px-3 py-2 text-xs">
                    <span>
                      <strong>{c.display_name}</strong> (alias: {c.alias})
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteChild(c.id)}
                      className="font-semibold text-[#DC2626]"
                    >
                      Eliminar
                    </button>
                  </div>
                ))}
              </div>
            )}
          </form>

          {selectedChild && (
            <div className="space-y-3 rounded-3xl bg-white p-5 shadow-xs">
              <h2 className="text-sm font-bold text-[#111827]">Configurar paga de {selectedChild.display_name}</h2>
              <div>
                <label className="text-xs font-medium text-[#4B5563]">Paga base (€)</label>
                <input
                  type="number"
                  min={1}
                  value={cfgAmount}
                  onChange={(e) => setCfgAmount(Math.max(1, Number(e.target.value) || 1))}
                  className="font-mono-num mt-1 w-full rounded-xl bg-[#F3F4F6] px-3 py-2 text-lg font-bold outline-none"
                />
              </div>
              <div className="flex gap-2">
                {(['weekly', 'monthly'] as Frequency[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setCfgFreq(f)}
                    className={`flex-1 rounded-full py-2 text-xs font-semibold ${
                      cfgFreq === f ? 'bg-[#5B21B6] text-white' : 'bg-[#F3F4F6] text-[#4B5563]'
                    }`}
                  >
                    {f === 'weekly' ? 'Semanal' : 'Mensual'}
                  </button>
                ))}
              </div>
              <div>
                <label className="text-xs font-medium text-[#4B5563]">Bonus por ahorro (%)</label>
                <div className="mt-2 flex gap-2">
                  {[0, 5, 10, 15, 20].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setCfgBonus(pct)}
                      className={`flex-1 rounded-full py-1.5 text-xs font-semibold ${
                        cfgBonus === pct ? 'bg-[#5B21B6] text-white' : 'bg-[#F3F4F6] text-[#4B5563]'
                      }`}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveConfig}
                className="w-full rounded-full bg-[#047857] py-3 text-sm font-semibold text-white disabled:opacity-50"
              >
                {saving ? 'Guardando...' : 'Guardar cambios'}
              </button>
            </div>
          )}
        </div>
      )}

      {tab === 'historial' && (
        <div className="space-y-3">
          {paidPeriods.length === 0 ? (
            <div className="rounded-2xl bg-white p-5 text-center text-xs text-[#6B7280] shadow-xs">
              No hay pagas confirmadas todavía.
            </div>
          ) : (
            paidPeriods.map((item) => (
              <div key={item.id} className="flex items-center justify-between rounded-2xl bg-white p-4 shadow-xs">
                <div>
                  <p className="text-sm font-semibold capitalize">
                    {item.period_label} · {item.payment_method === 'bizum_transfer' ? 'Bizum' : 'Efectivo'}
                  </p>
                  <p className="text-xs text-[#6B7280]">
                    Base {formatEuro(item.base_amount)} · Ahorro {formatEuro(item.savings_amount)} (+{formatEuro(item.bonus_amount)})
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono-num text-sm font-bold">{formatEuro(item.total_amount)}</span>
                  <button
                    type="button"
                    onClick={() => handleDeletePeriod(item.id)}
                    className="rounded-lg bg-[#FEE2E2] p-1.5 text-[#DC2626]"
                    title="Eliminar paga"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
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
          { id: 'resumen', label: 'Resumen', icon: <LayoutGrid className="h-5 w-5" /> },
          { id: 'pagas', label: 'Pagas', icon: <CheckCircle2 className="h-5 w-5" /> },
          { id: 'ajustes', label: 'Ajustes', icon: <SlidersHorizontal className="h-5 w-5" /> },
          { id: 'historial', label: 'Historial', icon: <BarChart3 className="h-5 w-5" /> },
        ]}
      />
    </div>
  );
}

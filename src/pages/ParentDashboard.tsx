import { useState } from 'react';
import { LayoutGrid, CheckCircle2, SlidersHorizontal, BarChart3, Trash2, UserPlus } from 'lucide-react';
import { BottomNav } from '../components/BottomNav';
import { calculateBonus, calculateTotalPayment, formatEuro, Frequency, PaymentMethod } from '../lib/allowance';
import {
  ChildProfile,
  clearToEmptyState,
  confirmChildPayment,
  FamilyState,
  loadFamilyState,
  saveFamilyState,
} from '../lib/familyStore';

type ParentTab = 'resumen' | 'pagas' | 'ajustes' | 'historial';

export function ParentDashboard() {
  const [tab, setTab] = useState<ParentTab>('resumen');
  const [state, setState] = useState<FamilyState>(() => loadFamilyState());
  const [newChildName, setNewChildName] = useState('');
  const [payMonth, setPayMonth] = useState(() => new Date().toISOString().slice(0, 7));

  const selectedChild = state.children.find((c) => c.id === state.selectedChildId) ?? state.children[0] ?? null;

  function persist(next: FamilyState) {
    setState(next);
    saveFamilyState(next);
  }

  function addChild(e: React.FormEvent) {
    e.preventDefault();
    if (!newChildName.trim()) return;
    const created: ChildProfile = {
      id: `child-${Date.now()}`,
      name: newChildName.trim(),
      alias: newChildName.trim(),
      pin: '1234',
      baseAmount: 10,
      frequency: 'weekly',
      payDay: 7,
      bonusPercent: 10,
      currentSavings: 0,
      currentStatus: 'pending',
      currentPaymentMethod: 'cash',
      nextPayLabel: 'Próximo cobro',
    };
    setNewChildName('');
    persist({
      ...state,
      children: [...state.children, created],
      selectedChildId: created.id,
    });
  }

  function removeChild(childId: string) {
    const remaining = state.children.filter((c) => c.id !== childId);
    persist({
      ...state,
      children: remaining,
      history: state.history.filter((h) => h.childId !== childId),
      selectedChildId: remaining[0]?.id ?? null,
    });
  }

  function updateSelectedChild(patch: Partial<ChildProfile>) {
    if (!selectedChild) return;
    persist({
      ...state,
      children: state.children.map((c) => (c.id === selectedChild.id ? { ...c, ...patch } : c)),
    });
  }

  function deleteHistoryItem(id: string) {
    persist({ ...state, history: state.history.filter((h) => h.id !== id) });
  }

  const childHistory = selectedChild ? state.history.filter((h) => h.childId === selectedChild.id) : [];

  return (
    <div className="mx-auto min-h-screen max-w-md bg-[#F6F6F9] px-4 pb-24 pt-5">
      <header className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-xs text-[#6B7280]">{state.familyName} · {state.familyCode}</p>
          <h1 className="text-xl font-bold text-[#111827]">Panel de padres</h1>
        </div>
        {state.children.length > 0 && (
          <select
            value={selectedChild?.id ?? ''}
            onChange={(e) => persist({ ...state, selectedChildId: e.target.value })}
            className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#111827] shadow-xs outline-none"
          >
            {state.children.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        )}
      </header>

      {tab === 'resumen' && (
        <div className="space-y-4">
          <div className="rounded-3xl bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#111827]">Miembros de la familia</h2>
              <button
                type="button"
                onClick={() => setTab('ajustes')}
                className="text-xs font-semibold text-[#5B21B6] hover:underline"
              >
                + Gestionar
              </button>
            </div>
            {state.children.length === 0 ? (
              <p className="mt-2 text-xs text-[#6B7280]">No hay hijos añadidos todavía.</p>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                {state.children.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => persist({ ...state, selectedChildId: c.id })}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                      selectedChild?.id === c.id
                        ? 'bg-[#5B21B6] text-white'
                        : 'bg-[#F3F4F6] text-[#374151] hover:bg-[#E5E7EB]'
                    }`}
                  >
                    {c.name} · {formatEuro(c.baseAmount)}
                  </button>
                ))}
              </div>
            )}
          </div>

          {!selectedChild ? (
            <div className="rounded-3xl bg-white p-5 text-center shadow-xs">
              <p className="text-sm font-semibold text-[#111827]">Aún no hay hijos en {state.familyName}</p>
              <p className="mt-1 text-xs text-[#6B7280]">Añade a tu primer hijo/a en la pestaña Ajustes.</p>
              <button
                type="button"
                onClick={() => setTab('ajustes')}
                className="mt-4 rounded-full bg-[#5B21B6] px-5 py-2.5 text-xs font-semibold text-white"
              >
                Añadir hijo/a
              </button>
            </div>
          ) : (
            <div className="rounded-3xl bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-[#EDE9FE] px-2.5 py-1 text-xs font-semibold text-[#5B21B6]">
                  {selectedChild.currentStatus === 'received_by_child' ? `Marcada por ${selectedChild.name}` : 'Programada'}
                </span>
                <button
                  type="button"
                  onClick={() => setTab('ajustes')}
                  className="text-xs font-semibold text-[#5B21B6] hover:underline"
                >
                  Editar importe
                </button>
              </div>
              <p className="mt-3 text-sm font-semibold text-[#4B5563]">Próxima paga de {selectedChild.name}</p>
              <p className="font-mono-num text-3xl font-bold text-[#111827]">
                {formatEuro(calculateTotalPayment(selectedChild.baseAmount, selectedChild.currentSavings, selectedChild.bonusPercent))}
              </p>
              <p className="mt-1 text-xs text-[#6B7280]">
                {formatEuro(selectedChild.baseAmount)} base + {formatEuro(calculateBonus(selectedChild.currentSavings, selectedChild.bonusPercent))} bonus ({selectedChild.bonusPercent} % sobre {formatEuro(selectedChild.currentSavings)})
              </p>
              <button
                type="button"
                onClick={() => setTab('pagas')}
                className="mt-4 w-full rounded-full bg-[#5B21B6] py-3 text-sm font-semibold text-white"
              >
                Revisar y confirmar en Pagas →
              </button>
            </div>
          )}

          {state.familyCode === 'PAGA-482' && (
            <button
              type="button"
              onClick={() => setState(clearToEmptyState())}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-[#FCA5A5] bg-[#FEE2E2] py-2.5 text-xs font-semibold text-[#DC2626]"
            >
              <Trash2 className="h-4 w-4" /> Borrar datos de demo y empezar de cero
            </button>
          )}
        </div>
      )}

      {tab === 'pagas' && selectedChild && (
        <div className="space-y-4 rounded-3xl bg-white p-5 shadow-xs">
          <div>
            <p className="text-xs font-medium text-[#6B7280]">Dirigir paga a:</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {state.children.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => persist({ ...state, selectedChildId: c.id })}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                    selectedChild.id === c.id ? 'bg-[#5B21B6] text-white' : 'bg-[#F3F4F6] text-[#4B5563]'
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="font-mono-num text-3xl font-bold text-[#111827]">
              {formatEuro(calculateTotalPayment(selectedChild.baseAmount, selectedChild.currentSavings, selectedChild.bonusPercent))}
            </p>
            <p className="mt-1 text-xs text-[#6B7280]">
              {formatEuro(selectedChild.baseAmount)} base + {formatEuro(calculateBonus(selectedChild.currentSavings, selectedChild.bonusPercent))} bonus
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-[#4B5563]">Paga base (€)</label>
              <input
                type="number"
                min={1}
                value={selectedChild.baseAmount}
                onChange={(e) => updateSelectedChild({ baseAmount: Math.max(1, Number(e.target.value) || 1) })}
                className="font-mono-num mt-1 w-full rounded-xl bg-[#F3F4F6] px-3 py-2 text-sm font-bold outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-[#4B5563]">Ahorro (€)</label>
              <input
                type="number"
                min={0}
                step="0.5"
                value={selectedChild.currentSavings}
                onChange={(e) => updateSelectedChild({ currentSavings: Math.max(0, Number(e.target.value) || 0) })}
                className="font-mono-num mt-1 w-full rounded-xl bg-[#F3F4F6] px-3 py-2 text-sm font-bold outline-none"
              />
            </div>
          </div>

          <div className="flex gap-2">
            {(['cash', 'bizum_transfer'] as PaymentMethod[]).map((method) => (
              <button
                key={method}
                type="button"
                onClick={() => updateSelectedChild({ currentPaymentMethod: method })}
                className={`flex-1 rounded-full py-2 text-xs font-semibold ${
                  selectedChild.currentPaymentMethod === method ? 'bg-[#EDE9FE] text-[#5B21B6]' : 'bg-[#F3F4F6] text-[#4B5563]'
                }`}
              >
                {method === 'cash' ? 'Efectivo' : 'Bizum / Transf.'}
              </button>
            ))}
          </div>

          <div>
            <label className="text-xs font-medium text-[#4B5563]">Mes que estás pagando</label>
            <input
              type="month"
              value={payMonth}
              onChange={(e) => setPayMonth(e.target.value)}
              className="mt-1 w-full rounded-xl bg-[#F3F4F6] px-3 py-2 text-sm font-semibold outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              const [y, m] = payMonth.split('-').map(Number);
              const label =
                y && m
                  ? new Date(y, m - 1, 1).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })
                  : undefined;
              persist(confirmChildPayment(state, selectedChild.id, selectedChild.currentPaymentMethod, label));
            }}
            className="w-full rounded-full bg-[#5B21B6] py-3 text-sm font-semibold text-white"
          >
            Confirmar abono y guardar en historial
          </button>
        </div>
      )}

      {tab === 'ajustes' && (
        <div className="space-y-4">
          <div className="space-y-3 rounded-3xl bg-white p-5 shadow-xs">
            <h2 className="text-sm font-bold text-[#111827]">Familia e hijos</h2>
            <div>
              <label className="text-xs font-medium text-[#4B5563]">Nombre de la familia</label>
              <input
                type="text"
                value={state.familyName}
                onChange={(e) => persist({ ...state, familyName: e.target.value })}
                className="mt-1 w-full rounded-xl bg-[#F3F4F6] px-3 py-2 text-sm outline-none"
              />
            </div>
            <form onSubmit={addChild} className="flex gap-2">
              <input
                type="text"
                value={newChildName}
                onChange={(e) => setNewChildName(e.target.value)}
                placeholder="Nombre del hijo/a..."
                className="flex-1 rounded-xl border border-[#D1D5DB] px-3 py-2 text-sm outline-none"
              />
              <button type="submit" className="inline-flex items-center gap-1 rounded-xl bg-[#5B21B6] px-3 py-2 text-xs font-semibold text-white">
                <UserPlus className="h-4 w-4" /> Añadir
              </button>
            </form>
            <div className="space-y-2">
              {state.children.map((c) => (
                <div key={c.id} className="flex items-center justify-between rounded-xl bg-[#F6F6F9] px-3 py-2 text-sm">
                  <span className="font-medium">{c.name}</span>
                  <button
                    type="button"
                    onClick={() => removeChild(c.id)}
                    className="text-xs font-semibold text-[#DC2626] hover:underline"
                  >
                    Eliminar
                  </button>
                </div>
              ))}
            </div>
          </div>

          {selectedChild && (
            <div className="space-y-3 rounded-3xl bg-white p-5 shadow-xs">
              <h2 className="text-sm font-bold text-[#111827]">Paga de {selectedChild.name}</h2>
              <div>
                <label className="text-xs font-medium text-[#4B5563]">Paga base (€)</label>
                <input
                  type="number"
                  min={1}
                  value={selectedChild.baseAmount}
                  onChange={(e) => updateSelectedChild({ baseAmount: Math.max(1, Number(e.target.value) || 1) })}
                  className="font-mono-num mt-1 w-full rounded-xl bg-[#F3F4F6] px-3 py-2 text-lg font-bold outline-none"
                />
              </div>
              <div className="flex gap-2">
                {(['weekly', 'monthly'] as Frequency[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => updateSelectedChild({ frequency: f })}
                    className={`flex-1 rounded-full py-2 text-xs font-semibold ${
                      selectedChild.frequency === f ? 'bg-[#5B21B6] text-white' : 'bg-[#F3F4F6] text-[#4B5563]'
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
                      onClick={() => updateSelectedChild({ bonusPercent: pct })}
                      className={`flex-1 rounded-full py-1.5 text-xs font-semibold ${
                        selectedChild.bonusPercent === pct ? 'bg-[#5B21B6] text-white' : 'bg-[#F3F4F6] text-[#4B5563]'
                      }`}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setState(clearToEmptyState())}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-[#FCA5A5] bg-[#FEE2E2] py-3 text-xs font-semibold text-[#DC2626]"
          >
            <Trash2 className="h-4 w-4" /> Borrar todos los datos de demo (empezar de cero)
          </button>
        </div>
      )}

      {tab === 'historial' && (
        <div className="space-y-3">
          {childHistory.length > 0 && (
            <button
              type="button"
              onClick={() =>
                persist({
                  ...state,
                  history: state.history.filter((h) => h.childId !== selectedChild?.id),
                })
              }
              className="w-full rounded-2xl border border-[#FCA5A5] bg-[#FEE2E2] py-2 text-xs font-semibold text-[#DC2626]"
            >
              Vaciar historial de {selectedChild?.name}
            </button>
          )}
          {childHistory.length === 0 ? (
            <div className="rounded-2xl bg-white p-5 text-center text-xs text-[#6B7280] shadow-xs">
              No hay pagas registradas.
            </div>
          ) : (
            childHistory.map((item) => (
              <div key={item.id} className="flex items-center justify-between rounded-2xl bg-white p-4 shadow-xs">
                <div>
                  <p className="text-sm font-semibold">
                    {item.dateLabel} · {item.paymentMethod === 'cash' ? 'Efectivo' : 'Bizum'}
                  </p>
                  <p className="text-xs text-[#6B7280]">
                    Base {formatEuro(item.baseAmount)} · Ahorro {formatEuro(item.savingsAmount)} (+{formatEuro(item.bonusAmount)})
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono-num text-sm font-bold">{formatEuro(item.totalAmount)}</span>
                  <button
                    type="button"
                    onClick={() => deleteHistoryItem(item.id)}
                    className="rounded-lg bg-[#FEE2E2] px-2 py-1 text-xs font-semibold text-[#DC2626]"
                  >
                    Eliminar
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

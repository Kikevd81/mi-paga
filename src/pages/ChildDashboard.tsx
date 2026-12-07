import { useState } from 'react';
import { Home, Wallet, PiggyBank, History, Flame } from 'lucide-react';
import { BottomNav } from '../components/BottomNav';
import { calculateBonus, calculateSavingsStreak, calculateTotalPayment, formatEuro } from '../lib/allowance';
import { AllowancePeriodItem } from '../types/app';

type ChildTab = 'inicio' | 'paga' | 'ahorro' | 'historial';

const INITIAL_HISTORY: AllowancePeriodItem[] = [
  { id: '1', dateLabel: '10 de abril', baseAmount: 20, savingsAmount: 10, bonusPercent: 10, bonusAmount: 1, totalAmount: 21, status: 'paid', paymentMethod: 'cash' },
  { id: '2', dateLabel: '10 de marzo', baseAmount: 20, savingsAmount: 15, bonusPercent: 10, bonusAmount: 1.5, totalAmount: 21.5, status: 'paid', paymentMethod: 'bizum_transfer' },
  { id: '3', dateLabel: '10 de febrero', baseAmount: 20, savingsAmount: 0, bonusPercent: 10, bonusAmount: 0, totalAmount: 20, status: 'paid', paymentMethod: 'cash' },
];

export function ChildDashboard() {
  const [tab, setTab] = useState<ChildTab>('inicio');
  const [savings, setSavings] = useState<number>(10);
  const [status, setStatus] = useState<'pending' | 'received_by_child' | 'paid'>('pending');

  const baseAmount = 20;
  const bonusPercent = 10;
  const bonus = calculateBonus(savings, bonusPercent);
  const total = calculateTotalPayment(baseAmount, savings, bonusPercent);
  const streak = calculateSavingsStreak([savings, ...INITIAL_HISTORY.map((h) => h.savingsAmount)]);

  return (
    <div className="mx-auto min-h-screen max-w-md bg-[#F6F6F9] px-4 pb-24 pt-5">
      <header className="mb-5 flex items-center justify-between">
        <div>
          <p className="text-xs text-[#6B7280]">Hola, Sofía</p>
          <h1 className="text-xl font-bold text-[#111827]">Mi Paga</h1>
        </div>
        {streak > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#D1FAE5] px-3 py-1 text-xs font-semibold text-[#047857]">
            <Flame className="h-3.5 w-3.5" /> {streak} seguidas
          </span>
        )}
      </header>

      {tab === 'inicio' && (
        <div className="space-y-4">
          <div className="rounded-3xl bg-[#5B21B6] p-5 text-white shadow-sm">
            <div className="flex items-center justify-between text-xs text-[#EDE9FE]">
              <span>Próxima paga · Dom 10 mayo</span>
              <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 font-semibold text-[#B45309]">En 2 días</span>
            </div>
            <p className="font-mono-num mt-2 text-3xl font-bold">{formatEuro(total)}</p>
            <div className="mt-3 flex items-center justify-between border-t border-white/15 pt-3 text-xs text-[#EDE9FE]">
              <span>{formatEuro(baseAmount)} base + {bonusPercent} % de {formatEuro(savings)}</span>
              <button type="button" onClick={() => setTab('paga')} className="font-semibold text-white underline">
                Desglose &gt;
              </button>
            </div>
          </div>

          <div className="rounded-3xl bg-white p-5 shadow-xs">
            <h2 className="text-base font-bold text-[#111827]">Tu ahorro de esta paga</h2>
            <p className="mt-1 text-sm text-[#4B5563]">
              Llevas <strong className="text-[#111827]">{formatEuro(savings)}</strong> guardados antes del domingo.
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
        <div className="space-y-4">
          <div className="rounded-3xl bg-white p-5 shadow-xs">
            <p className="text-xs font-medium text-[#6B7280]">Estado actual</p>
            <div className="mt-3 flex items-center justify-between text-xs font-semibold">
              <span className={status === 'pending' ? 'text-[#5B21B6]' : 'text-[#047857]'}>1. Programada</span>
              <span className={status === 'received_by_child' ? 'text-[#5B21B6]' : 'text-[#9CA3AF]'}>2. Recibida</span>
              <span className={status === 'paid' ? 'text-[#047857]' : 'text-[#9CA3AF]'}>3. Confirmada</span>
            </div>
            <div className="mt-4 space-y-2 border-t border-[#F3F4F6] pt-4 text-sm">
              <div className="flex justify-between"><span>Paga base</span><span>{formatEuro(baseAmount)}</span></div>
              <div className="flex justify-between"><span>Ahorro declarado</span><span>{formatEuro(savings)}</span></div>
              <div className="flex justify-between"><span>Bonus ({bonusPercent} %)</span><span className="font-semibold text-[#047857]">+ {formatEuro(bonus)}</span></div>
              <div className="flex justify-between border-t pt-2 font-bold"><span>Total estimado</span><span className="text-[#5B21B6]">{formatEuro(total)}</span></div>
            </div>
            <button
              type="button"
              disabled={status !== 'pending'}
              onClick={() => setStatus('received_by_child')}
              className="mt-5 w-full rounded-full bg-[#5B21B6] py-3 text-sm font-semibold text-white disabled:opacity-50"
            >
              {status === 'pending' ? 'He recibido la paga' : 'Esperando confirmación de tus padres'}
            </button>
          </div>
        </div>
      )}

      {tab === 'ahorro' && (
        <div className="space-y-4">
          <div className="rounded-3xl bg-white p-5 shadow-xs">
            <h2 className="text-base font-bold text-[#111827]">Lo que me queda</h2>
            <p className="mt-1 text-xs text-[#6B7280]">¿Cuánto has guardado antes de la siguiente paga?</p>
            <input
              type="number"
              min={0}
              step="0.5"
              value={savings}
              onChange={(e) => setSavings(Math.max(0, Number(e.target.value) || 0))}
              className="font-mono-num mt-4 w-full rounded-2xl bg-[#F3F4F6] px-4 py-3 text-2xl font-bold outline-none"
            />
            <div className="mt-3 flex gap-2">
              {[0, 5, 10, 15].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setSavings(preset)}
                  className={`flex-1 rounded-full py-1.5 text-xs font-semibold ${
                    savings === preset ? 'border border-[#5B21B6] bg-[#EDE9FE] text-[#5B21B6]' : 'bg-[#F3F4F6] text-[#4B5563]'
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
          </div>
        </div>
      )}

      {tab === 'historial' && (
        <div className="space-y-3">
          {INITIAL_HISTORY.map((item) => (
            <div key={item.id} className="flex items-center justify-between rounded-2xl bg-white p-4 shadow-xs">
              <div>
                <p className="text-sm font-semibold text-[#111827]">{item.dateLabel}</p>
                <p className="text-xs text-[#6B7280]">
                  {formatEuro(item.baseAmount)} base · Ahorro {formatEuro(item.savingsAmount)} (+{formatEuro(item.bonusAmount)})
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono-num text-sm font-bold text-[#111827]">{formatEuro(item.totalAmount)}</p>
                <span className="rounded-full bg-[#D1FAE5] px-2 py-0.5 text-[10px] font-semibold text-[#047857]">
                  Confirmada
                </span>
              </div>
            </div>
          ))}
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

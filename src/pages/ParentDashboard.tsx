import { useState } from 'react';
import { LayoutGrid, CheckCircle2, SlidersHorizontal, BarChart3 } from 'lucide-react';
import { BottomNav } from '../components/BottomNav';
import { calculateBonus, formatEuro, Frequency, PaymentMethod } from '../lib/allowance';

type ParentTab = 'resumen' | 'pagas' | 'ajustes' | 'historial';

export function ParentDashboard() {
  const [tab, setTab] = useState<ParentTab>('resumen');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [confirmed, setConfirmed] = useState(false);
  const [baseAmount, setBaseAmount] = useState(20);
  const [frequency, setFrequency] = useState<Frequency>('monthly');
  const [payDay, setPayDay] = useState(10);
  const [bonusPercent, setBonusPercent] = useState(10);

  const exampleBonus = calculateBonus(10, bonusPercent);

  return (
    <div className="mx-auto min-h-screen max-w-md bg-[#F6F6F9] px-4 pb-24 pt-5">
      <header className="mb-5 flex items-center justify-between">
        <div>
          <p className="text-xs text-[#6B7280]">Familia García · Padres</p>
          <h1 className="text-xl font-bold text-[#111827]">Resumen familiar</h1>
        </div>
        <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#111827] shadow-xs">
          Sofía
        </span>
      </header>

      {tab === 'resumen' && (
        <div className="space-y-4">
          <div className="rounded-3xl bg-white p-5 shadow-xs">
            <span className="rounded-full bg-[#EDE9FE] px-2.5 py-1 text-xs font-semibold text-[#5B21B6]">
              {confirmed ? 'Confirmada' : 'Marcada por Sofía'}
            </span>
            <p className="mt-3 text-sm font-semibold text-[#4B5563]">Paga pendiente de confirmar</p>
            <p className="font-mono-num text-3xl font-bold text-[#111827]">{formatEuro(21)}</p>
            <p className="mt-1 text-xs text-[#6B7280]">20,00 € base + 1,00 € bonus (10 % sobre 10,00 € ahorrados).</p>
            <button
              type="button"
              onClick={() => setTab('pagas')}
              className="mt-4 w-full rounded-full bg-[#5B21B6] py-3 text-sm font-semibold text-white"
            >
              Revisar y confirmar en Pagas →
            </button>
          </div>

          <div className="rounded-3xl bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#111827]">Regla activa de Sofía</h2>
              <button type="button" onClick={() => setTab('ajustes')} className="text-xs font-semibold text-[#5B21B6]">
                Editar
              </button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-2xl bg-[#F6F6F9] p-3">
                <p className="text-[#6B7280]">Paga base</p>
                <p className="mt-0.5 text-sm font-bold">{formatEuro(baseAmount)}</p>
              </div>
              <div className="rounded-2xl bg-[#F6F6F9] p-3">
                <p className="text-[#6B7280]">Bonus ahorro</p>
                <p className="mt-0.5 text-sm font-bold text-[#047857]">{bonusPercent} %</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'pagas' && (
        <div className="rounded-3xl bg-white p-5 shadow-xs">
          <p className="font-mono-num text-3xl font-bold text-[#111827]">{formatEuro(21)}</p>
          <p className="mt-1 text-xs text-[#6B7280]">20,00 € base + 1,00 € bonus (10 % de 10,00 €)</p>

          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={() => setPaymentMethod('cash')}
              className={`flex-1 rounded-full py-2 text-xs font-semibold ${
                paymentMethod === 'cash' ? 'bg-[#EDE9FE] text-[#5B21B6]' : 'bg-[#F3F4F6] text-[#4B5563]'
              }`}
            >
              Efectivo
            </button>
            <button
              type="button"
              onClick={() => setPaymentMethod('bizum_transfer')}
              className={`flex-1 rounded-full py-2 text-xs font-semibold ${
                paymentMethod === 'bizum_transfer' ? 'bg-[#EDE9FE] text-[#5B21B6]' : 'bg-[#F3F4F6] text-[#4B5563]'
              }`}
            >
              Bizum / Transf.
            </button>
          </div>

          <button
            type="button"
            disabled={confirmed}
            onClick={() => setConfirmed(true)}
            className="mt-4 w-full rounded-full bg-[#5B21B6] py-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            {confirmed ? 'Abono confirmado ✓' : 'Confirmar abono (21,00 €)'}
          </button>
        </div>
      )}

      {tab === 'ajustes' && (
        <div className="space-y-4 rounded-3xl bg-white p-5 shadow-xs">
          <div>
            <label className="text-xs font-medium text-[#4B5563]">Paga base (€)</label>
            <input
              type="number"
              min={1}
              value={baseAmount}
              onChange={(e) => setBaseAmount(Math.max(1, Number(e.target.value) || 1))}
              className="font-mono-num mt-1 w-full rounded-xl bg-[#F3F4F6] px-3 py-2.5 text-lg font-bold outline-none"
            />
          </div>
          <div className="flex gap-2">
            {(['weekly', 'monthly'] as Frequency[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFrequency(f)}
                className={`flex-1 rounded-full py-2 text-xs font-semibold ${
                  frequency === f ? 'bg-[#5B21B6] text-white' : 'bg-[#F3F4F6] text-[#4B5563]'
                }`}
              >
                {f === 'weekly' ? 'Semanal' : 'Mensual'}
              </button>
            ))}
          </div>
          <div>
            <label className="text-xs font-medium text-[#4B5563]">Día de cobro</label>
            <input
              type="number"
              min={1}
              max={31}
              value={payDay}
              onChange={(e) => setPayDay(Math.min(31, Math.max(1, Number(e.target.value) || 1)))}
              className="mt-1 w-full rounded-xl bg-[#F3F4F6] px-3 py-2 text-sm outline-none"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-[#4B5563]">Bonus por ahorro (%)</label>
            <div className="mt-2 flex gap-2">
              {[0, 5, 10, 15, 20].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setBonusPercent(pct)}
                  className={`flex-1 rounded-full py-1.5 text-xs font-semibold ${
                    bonusPercent === pct ? 'bg-[#5B21B6] text-white' : 'bg-[#F3F4F6] text-[#4B5563]'
                  }`}
                >
                  {pct}%
                </button>
              ))}
            </div>
          </div>
          <div className="rounded-2xl bg-[#D1FAE5] p-3 text-xs text-[#047857]">
            Ejemplo visible: si Sofía ahorra 10 €, suma +{formatEuro(exampleBonus)} y recibe {formatEuro(baseAmount + exampleBonus)}.
          </div>
        </div>
      )}

      {tab === 'historial' && (
        <div className="space-y-3">
          <div className="rounded-2xl bg-white p-4 shadow-xs">
            <div className="flex justify-between text-sm font-semibold">
              <span>10 abril · Efectivo</span>
              <span className="font-mono-num">21,00 €</span>
            </div>
            <p className="mt-1 text-xs text-[#6B7280]">Base 20 € · Ahorro declarado 10 € (+1 € bonus)</p>
          </div>
          <div className="rounded-2xl bg-white p-4 shadow-xs">
            <div className="flex justify-between text-sm font-semibold">
              <span>10 marzo · Bizum</span>
              <span className="font-mono-num">21,50 €</span>
            </div>
            <p className="mt-1 text-xs text-[#6B7280]">Base 20 € · Ahorro declarado 15 € (+1,50 € bonus)</p>
          </div>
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

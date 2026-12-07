export type Frequency = 'weekly' | 'monthly';
export type PaymentStatus = 'pending' | 'received_by_child' | 'paid';
export type PaymentMethod = 'cash' | 'bizum_transfer';

export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateBonus(savings: number, bonusPercent: number): number {
  if (savings < 0) throw new Error('El ahorro no puede ser negativo');
  if (bonusPercent < 0 || bonusPercent > 100) {
    throw new Error('El porcentaje de bonus debe estar entre 0 y 100');
  }
  return roundCurrency((savings * bonusPercent) / 100);
}

export function calculateTotalPayment(baseAmount: number, savings: number, bonusPercent: number): number {
  if (baseAmount <= 0) throw new Error('La paga base debe ser positiva');
  return roundCurrency(baseAmount + calculateBonus(savings, bonusPercent));
}

export function formatEuro(amount: number): string {
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * Calcula la racha informativa de periodos consecutivos con ahorro > 0
 * (empezando desde el periodo más reciente hacia atrás).
 */
export function calculateSavingsStreak(savingsHistoryDesc: number[]): number {
  let streak = 0;
  for (const amount of savingsHistoryDesc) {
    if (amount > 0) streak += 1;
    else break;
  }
  return streak;
}

export function canTransitionPayment(from: PaymentStatus, to: PaymentStatus, isParent: boolean): boolean {
  if (from === 'pending' && to === 'received_by_child') return true;
  if ((from === 'pending' || from === 'received_by_child') && to === 'paid') return isParent;
  if (from === 'paid' && to === 'pending') return isParent;
  return false;
}

/**
 * Calcula la próxima fecha de cobro respetando meses con menos días (ej. día 31 en febrero -> 28/29).
 */
export function getNextPayDate(fromDate: Date, frequency: Frequency, payDay: number): Date {
  const next = new Date(fromDate);
  if (frequency === 'weekly') {
    next.setDate(next.getDate() + 7);
    return next;
  }
  const targetMonth = next.getMonth() + 1;
  const targetYear = next.getFullYear() + Math.floor(targetMonth / 12);
  const normalizedMonth = targetMonth % 12;
  const daysInMonth = new Date(targetYear, normalizedMonth + 1, 0).getDate();
  return new Date(targetYear, normalizedMonth, Math.min(payDay, daysInMonth));
}

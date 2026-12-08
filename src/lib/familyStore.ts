import { Frequency, PaymentMethod, PaymentStatus, calculateBonus, calculateTotalPayment } from './allowance';

export interface ChildProfile {
  id: string;
  name: string;
  alias: string;
  pin: string;
  baseAmount: number;
  frequency: Frequency;
  payDay: number;
  bonusPercent: number;
  currentSavings: number;
  currentStatus: PaymentStatus;
  currentPaymentMethod: PaymentMethod;
  nextPayLabel: string;
}

export interface PaymentHistoryItem {
  id: string;
  childId: string;
  dateLabel: string;
  baseAmount: number;
  savingsAmount: number;
  bonusPercent: number;
  bonusAmount: number;
  totalAmount: number;
  status: PaymentStatus;
  paymentMethod: PaymentMethod;
}

export interface FamilyState {
  familyName: string;
  familyCode: string;
  children: ChildProfile[];
  history: PaymentHistoryItem[];
  selectedChildId: string | null;
}

const STORAGE_KEY = 'mi_paga_family_state_v1';

export const DEFAULT_DEMO_STATE: FamilyState = {
  familyName: 'Familia García',
  familyCode: 'PAGA-482',
  selectedChildId: 'child-1',
  children: [
    {
      id: 'child-1',
      name: 'Sofía',
      alias: 'Sofía',
      pin: '1234',
      baseAmount: 20,
      frequency: 'monthly',
      payDay: 10,
      bonusPercent: 10,
      currentSavings: 10,
      currentStatus: 'pending',
      currentPaymentMethod: 'cash',
      nextPayLabel: 'Dom 10 mayo',
    },
  ],
  history: [
    {
      id: 'h-1',
      childId: 'child-1',
      dateLabel: '10 de abril',
      baseAmount: 20,
      savingsAmount: 10,
      bonusPercent: 10,
      bonusAmount: 1,
      totalAmount: 21,
      status: 'paid',
      paymentMethod: 'cash',
    },
    {
      id: 'h-2',
      childId: 'child-1',
      dateLabel: '10 de marzo',
      baseAmount: 20,
      savingsAmount: 15,
      bonusPercent: 10,
      bonusAmount: 1.5,
      totalAmount: 21.5,
      status: 'paid',
      paymentMethod: 'bizum_transfer',
    },
  ],
};

export const EMPTY_STATE: FamilyState = {
  familyName: 'Mi Familia',
  familyCode: 'PAGA-001',
  selectedChildId: null,
  children: [],
  history: [],
};

export function loadFamilyState(): FamilyState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_DEMO_STATE;
    return JSON.parse(raw) as FamilyState;
  } catch {
    return DEFAULT_DEMO_STATE;
  }
}

export function saveFamilyState(state: FamilyState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function clearToEmptyState(): FamilyState {
  saveFamilyState(EMPTY_STATE);
  return EMPTY_STATE;
}

export function createNewFamilyState(familyName: string, firstChildName?: string): FamilyState {
  const code = `PAGA-${Math.floor(100 + Math.random() * 900)}`;
  const children: ChildProfile[] = firstChildName?.trim()
    ? [
        {
          id: `child-${Date.now()}`,
          name: firstChildName.trim(),
          alias: firstChildName.trim(),
          pin: '1234',
          baseAmount: 10,
          frequency: 'weekly',
          payDay: 7,
          bonusPercent: 10,
          currentSavings: 0,
          currentStatus: 'pending',
          currentPaymentMethod: 'cash',
          nextPayLabel: 'Próximo cobro',
        },
      ]
    : [];

  const next: FamilyState = {
    familyName: familyName.trim() || 'Mi Familia',
    familyCode: code,
    children,
    history: [],
    selectedChildId: children[0]?.id ?? null,
  };
  saveFamilyState(next);
  return next;
}

export function confirmChildPayment(
  state: FamilyState,
  childId: string,
  method: PaymentMethod,
  customDateLabel?: string
): FamilyState {
  const child = state.children.find((c) => c.id === childId);
  if (!child) return state;

  const bonus = calculateBonus(child.currentSavings, child.bonusPercent);
  const total = calculateTotalPayment(child.baseAmount, child.currentSavings, child.bonusPercent);
  const dateLabel =
    customDateLabel?.trim() ||
    new Date().toLocaleDateString('es-ES', { day: 'numeric', month: 'long' });

  const newEntry: PaymentHistoryItem = {
    id: `h-${Date.now()}`,
    childId: child.id,
    dateLabel,
    baseAmount: child.baseAmount,
    savingsAmount: child.currentSavings,
    bonusPercent: child.bonusPercent,
    bonusAmount: bonus,
    totalAmount: total,
    status: 'paid',
    paymentMethod: method,
  };

  const next: FamilyState = {
    ...state,
    children: state.children.map((c) =>
      c.id === childId ? { ...c, currentStatus: 'pending', currentSavings: 0, currentPaymentMethod: method } : c
    ),
    history: [newEntry, ...state.history],
  };
  saveFamilyState(next);
  return next;
}

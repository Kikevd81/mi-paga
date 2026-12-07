import { Frequency, PaymentMethod, PaymentStatus } from '../lib/allowance';

export interface ChildConfig {
  amount: number;
  frequency: Frequency;
  payDay: number;
  bonusPercent: number;
}

export interface AllowancePeriodItem {
  id: string;
  dateLabel: string;
  baseAmount: number;
  savingsAmount: number;
  bonusPercent: number;
  bonusAmount: number;
  totalAmount: number;
  status: PaymentStatus;
  paymentMethod?: PaymentMethod;
}

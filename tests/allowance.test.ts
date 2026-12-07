import { describe, expect, it } from 'vitest';
import {
  calculateBonus,
  calculateSavingsStreak,
  calculateTotalPayment,
  canTransitionPayment,
  formatEuro,
  getNextPayDate,
} from '../src/lib/allowance';

describe('Reglas de negocio de Mi Paga', () => {
  it('calcula el bonus y el total correctamente', () => {
    expect(calculateBonus(10, 10)).toBe(1);
    expect(calculateBonus(15, 10)).toBe(1.5);
    expect(calculateTotalPayment(20, 10, 10)).toBe(21);
  });

  it('valida importes negativos o porcentajes fuera de rango', () => {
    expect(() => calculateBonus(-1, 10)).toThrow();
    expect(() => calculateBonus(10, 105)).toThrow();
  });

  it('calcula la racha informativa de ahorro', () => {
    expect(calculateSavingsStreak([10, 15, 5, 0, 10])).toBe(3);
    expect(calculateSavingsStreak([0, 10, 10])).toBe(0);
  });

  it('respeta las transiciones de estado por rol', () => {
    expect(canTransitionPayment('pending', 'received_by_child', false)).toBe(true);
    expect(canTransitionPayment('received_by_child', 'paid', false)).toBe(false);
    expect(canTransitionPayment('received_by_child', 'paid', true)).toBe(true);
    expect(canTransitionPayment('paid', 'pending', true)).toBe(true);
  });

  it('ajusta el día de cobro en meses cortos', () => {
    const jan31 = new Date(2026, 0, 31);
    const feb = getNextPayDate(jan31, 'monthly', 31);
    expect(feb.getMonth()).toBe(1);
    expect(feb.getDate()).toBe(28);
  });

  it('formatea en euros con formato español', () => {
    expect(formatEuro(21)).toContain('21,00');
    expect(formatEuro(21)).toContain('€');
  });
});

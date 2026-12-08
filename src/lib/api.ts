import { supabase } from './supabase';
import { calculateBonus, Frequency, PaymentMethod, PaymentStatus } from './allowance';

export interface FamilyRow {
  id: string;
  name: string;
  family_code: string;
  owner_user_id: string;
}

export interface FamilyMemberRow {
  id: string;
  family_id: string;
  user_id: string;
  role: 'owner' | 'parent' | 'child';
  display_name: string;
  alias: string | null;
}

export interface AllowanceConfigRow {
  id: string;
  family_id: string;
  child_member_id: string;
  amount: number;
  frequency: Frequency;
  pay_day: number;
  bonus_percent: number;
}

export interface AllowancePeriodView {
  id: string;
  family_id: string;
  child_member_id: string;
  start_date: string;
  end_date: string;
  period_label: string;
  base_amount: number;
  bonus_percent_snapshot: number;
  status: PaymentStatus;
  payment_id?: string;
  payment_method?: PaymentMethod | null;
  savings_amount: number;
  bonus_amount: number;
  total_amount: number;
}

export async function getCurrentMemberAndFamily() {
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return null;

  const { data: member } = await supabase
    .from('family_members')
    .select('*')
    .eq('user_id', userData.user.id)
    .single();

  if (!member) return { user: userData.user, member: null, family: null };

  const { data: family } = await supabase
    .from('families')
    .select('*')
    .eq('id', member.family_id)
    .single();

  return {
    user: userData.user,
    member: member as FamilyMemberRow,
    family: family as FamilyRow | null,
  };
}

export function generateFamilyCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `PAGA-${suffix}`;
}

export async function createFamilyForCurrentUser(familyName: string, parentName: string) {
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) throw new Error('Debes iniciar sesión primero');

  const familyCode = generateFamilyCode();
  const { data: family, error: famErr } = await supabase
    .from('families')
    .insert({
      name: familyName.trim(),
      family_code: familyCode,
      owner_user_id: userData.user.id,
    })
    .select()
    .single();

  if (famErr) throw famErr;

  const { error: memErr } = await supabase.from('family_members').insert({
    family_id: family.id,
    user_id: userData.user.id,
    role: 'owner',
    display_name: parentName.trim() || userData.user.email || 'Padre/Madre',
  });

  if (memErr) throw memErr;
  return family as FamilyRow;
}

export async function fetchFamilyData(familyId: string) {
  const [membersRes, configsRes, periodsRes, paymentsRes, savingsRes, bonusesRes] = await Promise.all([
    supabase.from('family_members').select('*').eq('family_id', familyId).order('created_at'),
    supabase.from('allowance_configurations').select('*').eq('family_id', familyId),
    supabase.from('allowance_periods').select('*').eq('family_id', familyId).order('start_date', { ascending: false }),
    supabase.from('allowance_payments').select('*').eq('family_id', familyId),
    supabase.from('savings_entries').select('*').eq('family_id', familyId).order('version', { ascending: false }),
    supabase.from('bonuses').select('*').eq('family_id', familyId),
  ]);

  const members = (membersRes.data ?? []) as FamilyMemberRow[];
  const configs = (configsRes.data ?? []) as AllowanceConfigRow[];
  const paymentsByPeriod = new Map((paymentsRes.data ?? []).map((p) => [p.period_id, p]));
  const bonusesByPeriod = new Map((bonusesRes.data ?? []).map((b) => [b.period_id, b]));
  const latestSavingsByPeriod = new Map<string, number>();
  for (const s of savingsRes.data ?? []) {
    if (!latestSavingsByPeriod.has(s.period_id)) {
      latestSavingsByPeriod.set(s.period_id, Number(s.amount));
    }
  }

  const periods: AllowancePeriodView[] = (periodsRes.data ?? []).map((p) => {
    const payment = paymentsByPeriod.get(p.id);
    const bonusRow = bonusesByPeriod.get(p.id);
    const savings = latestSavingsByPeriod.get(p.id) ?? 0;
    const base = Number(p.base_amount);
    const pct = Number(p.bonus_percent_snapshot);
    const bonusAmount = bonusRow ? Number(bonusRow.amount) : calculateBonus(savings, pct);
    return {
      id: p.id,
      family_id: p.family_id,
      child_member_id: p.child_member_id,
      start_date: p.start_date,
      end_date: p.end_date,
      period_label: p.period_label ?? p.start_date,
      base_amount: base,
      bonus_percent_snapshot: pct,
      status: (payment?.status ?? p.status) as PaymentStatus,
      payment_id: payment?.id,
      payment_method: payment?.payment_method ?? null,
      savings_amount: savings,
      bonus_amount: bonusAmount,
      total_amount: base + bonusAmount,
    };
  });

  return { members, configs, periods };
}

export async function saveChildConfig(
  familyId: string,
  childMemberId: string,
  config: { amount: number; frequency: Frequency; pay_day: number; bonus_percent: number }
) {
  const { error } = await supabase.from('allowance_configurations').upsert(
    {
      family_id: familyId,
      child_member_id: childMemberId,
      amount: config.amount,
      frequency: config.frequency,
      pay_day: config.pay_day,
      bonus_percent: config.bonus_percent,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'child_member_id' }
  );
  if (error) throw error;
}

export async function createOrConfirmPeriodPayment(params: {
  familyId: string;
  childMemberId: string;
  startDate: string;
  endDate: string;
  periodLabel: string;
  baseAmount: number;
  savingsAmount: number;
  bonusPercent: number;
  status: PaymentStatus;
  paymentMethod?: PaymentMethod | null;
  confirmedByUserId?: string;
}) {
  const { data: period, error: pErr } = await supabase
    .from('allowance_periods')
    .insert({
      family_id: params.familyId,
      child_member_id: params.childMemberId,
      start_date: params.startDate,
      end_date: params.endDate,
      period_label: params.periodLabel,
      base_amount: params.baseAmount,
      bonus_percent_snapshot: params.bonusPercent,
      status: params.status,
    })
    .select()
    .single();
  if (pErr) throw pErr;

  const { error: payErr } = await supabase.from('allowance_payments').insert({
    family_id: params.familyId,
    period_id: period.id,
    status: params.status,
    payment_method: params.paymentMethod ?? null,
    paid_at: params.status === 'paid' ? new Date().toISOString() : null,
    confirmed_by_user_id: params.status === 'paid' ? params.confirmedByUserId ?? null : null,
  });
  if (payErr) throw payErr;

  const { data: userData } = await supabase.auth.getUser();
  if (params.savingsAmount > 0 && userData.user) {
    await supabase.from('savings_entries').insert({
      family_id: params.familyId,
      period_id: period.id,
      amount: params.savingsAmount,
      version: 1,
      created_by_user_id: userData.user.id,
    });
  }

  const bonusAmount = calculateBonus(params.savingsAmount, params.bonusPercent);
  await supabase.from('bonuses').insert({
    family_id: params.familyId,
    period_id: period.id,
    savings_base: params.savingsAmount,
    percent_applied: params.bonusPercent,
    amount: bonusAmount,
  });

  return period.id as string;
}

export async function updatePeriodPayment(params: {
  periodId: string;
  familyId: string;
  baseAmount: number;
  savingsAmount: number;
  bonusPercent: number;
  status: PaymentStatus;
  paymentMethod?: PaymentMethod | null;
  confirmedByUserId?: string;
}) {
  const { error: pErr } = await supabase
    .from('allowance_periods')
    .update({
      base_amount: params.baseAmount,
      bonus_percent_snapshot: params.bonusPercent,
      status: params.status,
    })
    .eq('id', params.periodId);
  if (pErr) throw pErr;

  const { error: payErr } = await supabase
    .from('allowance_payments')
    .update({
      status: params.status,
      payment_method: params.paymentMethod ?? null,
      paid_at: params.status === 'paid' ? new Date().toISOString() : null,
      confirmed_by_user_id: params.status === 'paid' ? params.confirmedByUserId ?? null : null,
    })
    .eq('period_id', params.periodId);
  if (payErr) throw payErr;

  const { data: userData } = await supabase.auth.getUser();
  if (userData.user) {
    const { data: prev } = await supabase
      .from('savings_entries')
      .select('version')
      .eq('period_id', params.periodId)
      .order('version', { ascending: false })
      .limit(1);
    const nextVersion = (prev?.[0]?.version ?? 0) + 1;
    await supabase.from('savings_entries').insert({
      family_id: params.familyId,
      period_id: params.periodId,
      amount: params.savingsAmount,
      version: nextVersion,
      created_by_user_id: userData.user.id,
    });
  }

  const bonusAmount = calculateBonus(params.savingsAmount, params.bonusPercent);
  await supabase
    .from('bonuses')
    .upsert(
      {
        family_id: params.familyId,
        period_id: params.periodId,
        savings_base: params.savingsAmount,
        percent_applied: params.bonusPercent,
        amount: bonusAmount,
        calculated_at: new Date().toISOString(),
      },
      { onConflict: 'period_id' }
    );
}

export async function deletePeriod(periodId: string) {
  const { error } = await supabase.from('allowance_periods').delete().eq('id', periodId);
  if (error) throw error;
}

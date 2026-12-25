import { round2 } from './budgetEngine.ts';
import type { BudgetItemInput, EnvelopeType, MacroScenarioId } from '../types/budget';

export interface EnvelopeInflationInput {
  scenarioId: MacroScenarioId;
  headlineCpi: number;
  foodCpi: number;
  transportCpi: number;
  coreCpi: number;
  tier2FxShock: number | null;
}

export interface ComputedBudgetItemRow extends BudgetItemInput {
  fluctuationPct: number;
  shockImpact: number;
  simulatedMonthly: number;
  weeklyPacing: number;
  dailyAllowance: number;
  ruleStatus: string;
}

export interface DynamicEnvelopeRow {
  category: EnvelopeType;
  label: string;
  baseShare: number;
  baseCap: number;
  dynamicShare: number;
  dynamicTarget: number;
  weeklyAusterityCap: number;
}

export interface DynamicEnvelopeEngineResult {
  monthlyGrossSalary: number;
  isTaxExempt: boolean;
  sssDeduction: number;
  philHealthDeduction: number;
  pagIbigDeduction: number;
  totalStatutorySlashes: number;
  netDisposablePay: number;
  sixMonthNetTakeHome: number;
  activeTier2Fx: number;
  blendedShock: number;
  items: ComputedBudgetItemRow[];
  needsBaselineTotal: number;
  needsShockSubtotal: number;
  needsSimulatedTotal: number;
  wantsBaselineTotal: number;
  wantsShockSubtotal: number;
  wantsSimulatedTotal: number;
  savingsBaselineTotal: number;
  savingsSimulatedTotal: number;
  consolidatedBaselineTotal: number;
  consolidatedShockTotal: number;
  consolidatedSimulatedTotal: number;
  envelopes: DynamicEnvelopeRow[];
  totalWeeklyAusterityCap: number;
  weeklyLivingCap: number;
  safeDailyLivingAllowance: number;
  needsFlexAmount: number;
  isEmergencyAusterity: boolean;
  debtBrakeStatus: string;
}

/**
 * Sheet 1 Core: Statutory Deductions, Scenario-Driven CPI+FX Shock Items,
 * Rule-Based 50/30/20 Dynamic Envelope Engine & Debt Brake Austerity Caps.
 */
export function computeDynamicEnvelopeEngine(
  income: { monthlyGrossSalary: number; isTaxExempt: boolean },
  inflation: EnvelopeInflationInput,
  budgetItems: BudgetItemInput[],
  live30dFxDelta: number,
): DynamicEnvelopeEngineResult {
  const gross = Math.max(0, income.monthlyGrossSalary);
  const sssDeduction = round2(gross * 0.045);
  const philHealthDeduction = round2(gross * 0.025);
  const pagIbigDeduction = gross > 0 ? 200 : 0;
  const totalStatutorySlashes = round2(sssDeduction + philHealthDeduction + pagIbigDeduction);
  const netDisposablePay = income.isTaxExempt
    ? round2(gross)
    : round2(Math.max(0, gross - totalStatutorySlashes));
  const sixMonthNetTakeHome = round2(netDisposablePay * 6);

  const activeTier2Fx = inflation.tier2FxShock ?? live30dFxDelta;
  const blendedShock =
    (inflation.headlineCpi +
      inflation.foodCpi +
      inflation.transportCpi +
      inflation.coreCpi +
      activeTier2Fx) /
    5;

  const items: ComputedBudgetItemRow[] = budgetItems.map((item) => {
    const baseCpi =
      item.cpiChannel === 'food'
        ? inflation.foodCpi
        : item.cpiChannel === 'transport'
          ? inflation.transportCpi
          : item.cpiChannel === 'core'
            ? inflation.coreCpi
            : 0;

    const fluctuationPct =
      item.cpiChannel === 'none' ? 0 : baseCpi + item.importBeta * activeTier2Fx;
    const shockImpact = round2(item.baselineCost * fluctuationPct);
    const simulatedMonthly = round2(item.baselineCost + shockImpact);
    const weeklyPacing = simulatedMonthly / 4.33;
    const dailyAllowance = simulatedMonthly / 30;
    const ruleStatus =
      item.envelope === 'Needs'
        ? 'Protected Shield'
        : item.envelope === 'Wants'
          ? 'Elastic Cushion'
          : 'Guarded Floor';

    return {
      ...item,
      fluctuationPct,
      shockImpact,
      simulatedMonthly,
      weeklyPacing,
      dailyAllowance,
      ruleStatus,
    };
  });

  const sumByEnv = (env: EnvelopeType, field: 'baselineCost' | 'shockImpact' | 'simulatedMonthly') =>
    round2(items.filter((i) => i.envelope === env).reduce((acc, i) => acc + i[field], 0));

  const needsBaselineTotal = sumByEnv('Needs', 'baselineCost');
  const needsShockSubtotal = sumByEnv('Needs', 'shockImpact');
  const needsSimulatedTotal = sumByEnv('Needs', 'simulatedMonthly');

  const wantsBaselineTotal = sumByEnv('Wants', 'baselineCost');
  const wantsShockSubtotal = sumByEnv('Wants', 'shockImpact');
  const wantsSimulatedTotal = sumByEnv('Wants', 'simulatedMonthly');

  const savingsBaselineTotal = sumByEnv('Savings', 'baselineCost');
  const savingsSimulatedTotal = sumByEnv('Savings', 'simulatedMonthly');

  const consolidatedBaselineTotal = round2(needsBaselineTotal + wantsBaselineTotal + savingsBaselineTotal);
  const consolidatedShockTotal = round2(needsShockSubtotal + wantsShockSubtotal);
  const consolidatedSimulatedTotal = round2(needsSimulatedTotal + wantsSimulatedTotal + savingsSimulatedTotal);

  // Rule 1: Needs Priority Shield
  const baseNeeds = netDisposablePay * 0.5;
  const dynamicNeeds = round2(baseNeeds + needsShockSubtotal);
  const needsFlexAmount = round2(dynamicNeeds - baseNeeds);

  // Rule 2 & Rule 4: Elastic Wants Compression with 10% hard floor
  const baseWants = netDisposablePay * 0.3;
  const wantsFloor = netDisposablePay * 0.1;
  const rawCompressedWants = baseWants - needsFlexAmount;
  const isEmergencyAusterity = rawCompressedWants < wantsFloor;
  const dynamicWants = round2(Math.max(wantsFloor, rawCompressedWants));

  // Rule 3: Savings Floor Guard (min 10% floor, 20% base protected)
  const baseSavings = netDisposablePay * 0.2;
  const dynamicSavings = round2(Math.max(wantsFloor, baseSavings));

  const safeDiv = (num: number, den: number) => (den > 0 ? num / den : 0);

  const needsWeekly = round2(dynamicNeeds / 4.33);
  const wantsWeekly = round2(dynamicWants / 4.33);
  const savingsWeekly = round2(dynamicSavings / 4.33);

  const envelopes: DynamicEnvelopeRow[] = [
    {
      category: 'Needs',
      label: 'Needs (50% Essential)',
      baseShare: 0.5,
      baseCap: round2(baseNeeds),
      dynamicShare: safeDiv(dynamicNeeds, netDisposablePay),
      dynamicTarget: dynamicNeeds,
      weeklyAusterityCap: needsWeekly,
    },
    {
      category: 'Wants',
      label: 'Wants (30% Discretionary)',
      baseShare: 0.3,
      baseCap: round2(baseWants * 1000) / 1000,
      dynamicShare: safeDiv(dynamicWants, netDisposablePay),
      dynamicTarget: dynamicWants,
      weeklyAusterityCap: wantsWeekly,
    },
    {
      category: 'Savings',
      label: 'Savings (20% Investments)',
      baseShare: 0.2,
      baseCap: round2(baseSavings * 1000) / 1000,
      dynamicShare: safeDiv(dynamicSavings, netDisposablePay),
      dynamicTarget: dynamicSavings,
      weeklyAusterityCap: savingsWeekly,
    },
  ];

  const totalWeeklyAusterityCap = round2(needsWeekly + wantsWeekly + savingsWeekly);
  const weeklyLivingCap = round2(needsWeekly + wantsWeekly);
  const safeDailyLivingAllowance = round2(dynamicNeeds / 30);
  const debtBrakeStatus = isEmergencyAusterity
    ? 'EMERGENCY AUSTERITY (10% Wants Floor Hit)'
    : 'SAFE (Floor Protected)';

  return {
    monthlyGrossSalary: gross,
    isTaxExempt: income.isTaxExempt,
    sssDeduction,
    philHealthDeduction,
    pagIbigDeduction,
    totalStatutorySlashes,
    netDisposablePay,
    sixMonthNetTakeHome,
    activeTier2Fx,
    blendedShock,
    items,
    needsBaselineTotal,
    needsShockSubtotal,
    needsSimulatedTotal,
    wantsBaselineTotal,
    wantsShockSubtotal,
    wantsSimulatedTotal,
    savingsBaselineTotal,
    savingsSimulatedTotal,
    consolidatedBaselineTotal,
    consolidatedShockTotal,
    consolidatedSimulatedTotal,
    envelopes,
    totalWeeklyAusterityCap,
    weeklyLivingCap,
    safeDailyLivingAllowance,
    needsFlexAmount,
    isEmergencyAusterity,
    debtBrakeStatus,
  };
}

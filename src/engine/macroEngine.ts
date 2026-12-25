import { round2 } from './budgetEngine.ts';
import type {
  CpiBasketRecord,
  CurrencyPair,
  FxHistoryPoint,
  ImportElasticityBasket,
  MacroPeriodRecord,
} from '../types/budget';

export interface ComputedFxHistoryRow extends FxHistoryPoint {
  dayOnDayDelta: number;
}

export interface ComputedImportBasketRow extends ImportElasticityBasket {
  fxShift30d: number;
  passThroughRate: number;
  projectedCostDelta: number;
}

export interface ForexEngineResult {
  liveUsdPhp: number;
  trailing30dFxDelta: number;
  volatilityRegime: 'STABLE BAND' | 'ELEVATED VOLATILITY';
  pairs: CurrencyPair[];
  history: ComputedFxHistoryRow[];
  baskets: ComputedImportBasketRow[];
  totalMonthlyBudget: number;
  weightedBeta: number;
  weightedPassThroughRate: number;
  totalProjectedFxImpact: number;
}

export interface ComputedCpiBasketRow extends CpiBasketRecord {
  rateShiftPts: number;
  relativeChange: number;
}

export interface InflationArchiveResult {
  baskets: ComputedCpiBasketRow[];
  blendedSep2026: number;
  blendedOct2026: number;
  blendedShiftPts: number;
  blendedRelativeChange: number;
  trailing3MonthAvg: {
    headlineCpi: number;
    foodCpi: number;
    transportCpi: number;
    housingCpi: number;
    coreCpi: number;
    bspPolicyRate: number;
  };
  threeMonthShift: {
    headlineCpi: number;
    foodCpi: number;
    transportCpi: number;
    housingCpi: number;
    coreCpi: number;
    bspPolicyRate: number;
  };
}

/**
 * Sheet 5: Macro Forex Engine & Personal Living Cost Sensitivity Matrix.
 */
export function computeForexEngine(
  pairs: CurrencyPair[],
  history: FxHistoryPoint[],
  baskets: ImportElasticityBasket[],
  liveUsdPhpOverride?: number,
): ForexEngineResult {
  const usdPair = pairs.find((p) => p.pair === 'USD / PHP');
  const liveUsdPhp = liveUsdPhpOverride ?? usdPair?.spotPhp ?? 63.7915;

  // Baseline start-of-cycle trading close (2026-11-02) matching the spreadsheet's 30-day delta
  const startClose = history[1]?.usdPhpClose ?? history[0]?.usdPhpClose ?? liveUsdPhp;
  const trailing30dFxDelta = startClose > 0 ? (liveUsdPhp - startClose) / startClose : 0;
  const volatilityRegime =
    Math.abs(trailing30dFxDelta) < 0.02 ? 'STABLE BAND' : 'ELEVATED VOLATILITY';

  const computedHistory: ComputedFxHistoryRow[] = history.map((pt, idx) => {
    if (idx === 0) return { ...pt, dayOnDayDelta: 0 };
    const prev = history[idx - 1].usdPhpClose;
    const dayOnDayDelta = prev > 0 ? (pt.usdPhpClose - prev) / prev : 0;
    return { ...pt, dayOnDayDelta };
  });

  const computedBaskets: ComputedImportBasketRow[] = baskets.map((b) => {
    const passThroughRate = b.beta * trailing30dFxDelta;
    const projectedCostDelta = b.monthlyBudget * passThroughRate;
    return {
      ...b,
      fxShift30d: trailing30dFxDelta,
      passThroughRate,
      projectedCostDelta,
    };
  });

  const totalMonthlyBudget = round2(
    computedBaskets.reduce((acc, b) => acc + b.monthlyBudget, 0),
  );
  const weightedBeta =
    computedBaskets.length > 0
      ? computedBaskets.reduce((acc, b) => acc + b.beta, 0) / computedBaskets.length
      : 0;
  const totalProjectedFxImpact = computedBaskets.reduce(
    (acc, b) => acc + b.projectedCostDelta,
    0,
  );
  const weightedPassThroughRate =
    totalMonthlyBudget > 0 ? totalProjectedFxImpact / totalMonthlyBudget : 0;

  return {
    liveUsdPhp,
    trailing30dFxDelta,
    volatilityRegime,
    pairs,
    history: computedHistory,
    baskets: computedBaskets,
    totalMonthlyBudget,
    weightedBeta,
    weightedPassThroughRate,
    totalProjectedFxImpact,
  };
}

/**
 * Sheet 10: Inflation Archive & Historical Comparison Engine.
 */
export function computeInflationArchive(
  cpiBaskets: CpiBasketRecord[],
  macroSnapshots: MacroPeriodRecord[],
  blendedOctOverride?: number,
): InflationArchiveResult {
  const baskets: ComputedCpiBasketRow[] = cpiBaskets.map((b) => {
    const rateShiftPts = b.oct2026Rate - b.sep2026Rate;
    const relativeChange = b.sep2026Rate !== 0 ? rateShiftPts / b.sep2026Rate : 0;
    return { ...b, rateShiftPts, relativeChange };
  });

  const subBaskets = baskets.filter((b) => b.weight < 1.0);
  const weightSum = subBaskets.reduce((acc, b) => acc + b.weight, 0) || 1;
  const blendedSep2026 =
    subBaskets.reduce((acc, b) => acc + b.sep2026Rate * b.weight, 0) / weightSum;
  const blendedOct2026 =
    blendedOctOverride ??
    subBaskets.reduce((acc, b) => acc + b.oct2026Rate * b.weight, 0) / weightSum;
  const blendedShiftPts = blendedOct2026 - blendedSep2026;
  const blendedRelativeChange =
    blendedSep2026 !== 0 ? blendedShiftPts / blendedSep2026 : 0;

  const sorted = [...macroSnapshots].sort((a, b) => a.period.localeCompare(b.period));
  const recent3 = sorted.slice(-3);
  const count = recent3.length || 1;

  const avgField = (key: keyof Pick<MacroPeriodRecord, 'headlineCpi' | 'foodCpi' | 'transportCpi' | 'housingCpi' | 'coreCpi' | 'bspPolicyRate'>) =>
    recent3.reduce((acc, r) => acc + r[key], 0) / count;

  const first = recent3[0];
  const last = recent3[recent3.length - 1];
  const shiftField = (key: keyof Pick<MacroPeriodRecord, 'headlineCpi' | 'foodCpi' | 'transportCpi' | 'housingCpi' | 'coreCpi' | 'bspPolicyRate'>) =>
    first && last ? last[key] - first[key] : 0;

  return {
    baskets,
    blendedSep2026,
    blendedOct2026,
    blendedShiftPts,
    blendedRelativeChange,
    trailing3MonthAvg: {
      headlineCpi: avgField('headlineCpi'),
      foodCpi: avgField('foodCpi'),
      transportCpi: avgField('transportCpi'),
      housingCpi: avgField('housingCpi'),
      coreCpi: avgField('coreCpi'),
      bspPolicyRate: avgField('bspPolicyRate'),
    },
    threeMonthShift: {
      headlineCpi: shiftField('headlineCpi'),
      foodCpi: shiftField('foodCpi'),
      transportCpi: shiftField('transportCpi'),
      housingCpi: shiftField('housingCpi'),
      coreCpi: shiftField('coreCpi'),
      bspPolicyRate: shiftField('bspPolicyRate'),
    },
  };
}

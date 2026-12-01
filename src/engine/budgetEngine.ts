import type {
  BudgetItemInput,
  CapexAsset,
  FxHistoryPoint,
  LiquidAccount,
  TransactionRecord,
  WorkdayLog,
} from '../types/budget';

/**
 * Barebones Formula Engine (Phase 0 Stubs).
 * Each function represents the pure calculation contract for one sheet.
 * Sheet-by-sheet formulas will be implemented incrementally in Phases 1–6.
 */

export interface BarebonesSummary {
  netDisposablePay: number;
  trailing30dFxDelta: number;
  totalActualSpent: number;
  totalLiquidReserves: number;
  totalCapexBaseline: number;
  workdayTotalOutflow: number;
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function computeBarebonesSummary(params: {
  monthlyGrossSalary: number;
  isTaxExempt: boolean;
  fxHistory: FxHistoryPoint[];
  liveUsdPhp: number;
  transactions: TransactionRecord[];
  liquidAccounts: LiquidAccount[];
  capexAssets: CapexAsset[];
  workdayLogs: WorkdayLog[];
  budgetItems: BudgetItemInput[];
}): BarebonesSummary {
  // Phase 0 Barebones: basic pass-through totals before sheet-by-sheet formula rollout
  const firstClose = params.fxHistory[1]?.usdPhpClose ?? params.liveUsdPhp;
  const trailing30dFxDelta = firstClose > 0 ? (params.liveUsdPhp - firstClose) / firstClose : 0;

  const totalActualSpent = params.transactions
    .filter((t) => t.type === 'Expense')
    .reduce((acc, t) => acc + t.amount, 0);

  const totalLiquidReserves = params.liquidAccounts.reduce((acc, a) => acc + a.balance, 0);
  const totalCapexBaseline = params.capexAssets.reduce((acc, c) => acc + c.baselineCost, 0);
  const workdayTotalOutflow = params.workdayLogs.reduce(
    (acc, w) => acc + w.dailyNeeds + w.dailyWants,
    0,
  );

  return {
    netDisposablePay: params.isTaxExempt ? params.monthlyGrossSalary : params.monthlyGrossSalary,
    trailing30dFxDelta,
    totalActualSpent,
    totalLiquidReserves,
    totalCapexBaseline,
    workdayTotalOutflow,
  };
}

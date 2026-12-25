export type SheetId =
  | 'simulator'
  | 'wiki'
  | 'tracker'
  | 'dashboard'
  | 'forex'
  | 'workday'
  | 'liquidity'
  | 'capex'
  | 'archive'
  | 'inflation';

export type MacroScenarioId = 'combined' | 'baseline' | 'fx_shock' | 'stagflation' | 'custom';

export interface MetricRange {
  min: number;
  max: number;
}

export interface ScenarioLimiters {
  headlineCpi: MetricRange;
  foodCpi: MetricRange;
  transportCpi: MetricRange;
  coreCpi: MetricRange;
  tier2FxShock: MetricRange;
}

export interface MacroScenarioPreset {
  id: MacroScenarioId;
  label: string;
  description: string;
  isStaticPsa?: boolean;
  headlineCpi: number;
  foodCpi: number;
  transportCpi: number;
  coreCpi: number;
  tier2FxShock: number | null; // null = use live/30D USD-PHP delta
  limiters?: ScenarioLimiters;
}

export type EnvelopeType = 'Needs' | 'Wants' | 'Savings';
export type PriorityTier = 'P1 - Essential' | 'P1 - Provision' | 'P1 - Critical' | 'P2 - Elastic' | 'P3 - Guarded';
export type PacingFlag = 'Normal' | 'Shock Spurt' | 'Discretionary Splurge' | 'Capital Transfer';

export interface BudgetItemInput {
  id: string;
  name: string;
  envelope: EnvelopeType;
  classification: string;
  priority: PriorityTier;
  baselineCost: number;
  cpiChannel: 'food' | 'transport' | 'core' | 'none';
  importBeta: number;
}

export interface TransactionRecord {
  id: string;
  date: string;
  type: 'Expense' | 'Fund Transfer' | 'Capital Inflow';
  envelope: EnvelopeType;
  item: string;
  priority: PriorityTier;
  location: string;
  paymentMethod: string;
  pacingFlag: PacingFlag;
  amount: number;
}

export interface CurrencyPair {
  pair: string;
  baseEconomy: string;
  spotPhp: number;
  dailyChange: number;
  dailyPctChange: number;
  macroImpactLevel: string;
}

export interface FxHistoryPoint {
  date: string;
  usdPhpClose: number;
}

export interface ImportElasticityBasket {
  category: string;
  monthlyBudget: number;
  beta: number;
  transmissionChannel: string;
}

export interface WorkdayLog {
  date: string;
  dayOfWeek: string;
  dailyNeeds: number;
  dailyWants: number;
  usdPhpRate: number;
}

export interface LiquidAccount {
  institution: string;
  linkedCard: string;
  liquidityTier: string;
  balance: number;
  apy: number;
  dailyCardLimit: number;
  status: string;
}

export interface CapexAsset {
  name: string;
  category: string;
  targetDate: string;
  monthsRemaining: number;
  baselineCost: number;
  importBeta: number;
  accumulatedReserve: number;
}

export interface HistoricalCycleSnapshot {
  cycle: string;
  auditStatus: string;
  workdays: number;
  actualOutflow: number;
  endingUsdPhp: number;
  trailing30dFxDelta: number;
  cumulativeFxImpact: number;
  breachWorkdays: number;
}

export interface CpiBasketRecord {
  category: string;
  weight: number;
  sep2026Rate: number;
  oct2026Rate: number;
  transmission: string;
  regimeStatus: string;
}

export interface MacroPeriodRecord {
  period: string;
  status: string;
  headlineCpi: number;
  foodCpi: number;
  transportCpi: number;
  housingCpi: number;
  coreCpi: number;
  bspPolicyRate: number;
  summary: string;
}

export interface ExportTablePayload {
  sheetName: string;
  title: string;
  headers: string[];
  rows: (string | number)[][];
}

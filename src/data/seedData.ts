import type {
  BudgetItemInput,
  CapexAsset,
  CpiBasketRecord,
  CurrencyPair,
  FxHistoryPoint,
  HistoricalCycleSnapshot,
  ImportElasticityBasket,
  LiquidAccount,
  MacroPeriodRecord,
  MacroScenarioPreset,
  TransactionRecord,
  WorkdayLog,
} from '../types/budget';

export const SEED_INCOME = {
  monthlyGrossSalary: 18204.54,
  isTaxExempt: true,
  sssRate: 0.045,
  philHealthRate: 0.025,
  pagIbigCap: 200,
  horizonMonths: 6,
};

export const MACRO_SCENARIO_PRESETS: MacroScenarioPreset[] = [
  {
    id: 'combined',
    label: 'Combined Stress (PSA + Live FX)',
    description: 'Static official PSA CPI benchmarks combined with live 30-day USD/PHP volatility',
    isStaticPsa: true,
    headlineCpi: 0.078,
    foodCpi: 0.061,
    transportCpi: 0.201,
    coreCpi: 0.054,
    tier2FxShock: null,
  },
  {
    id: 'baseline',
    label: 'Baseline (Light Shock)',
    description: 'Light shock rates aligned with BSP target band (~2.4% avg)',
    headlineCpi: 0.035,
    foodCpi: 0.03,
    transportCpi: 0.025,
    coreCpi: 0.03,
    tier2FxShock: 0.002,
    limiters: {
      headlineCpi: { min: 0.015, max: 0.04 },
      foodCpi: { min: 0.015, max: 0.04 },
      transportCpi: { min: 0.01, max: 0.04 },
      coreCpi: { min: 0.015, max: 0.035 },
      tier2FxShock: { min: 0.0, max: 0.01 },
    },
  },
  {
    id: 'fx_shock',
    label: 'FX Shock (Common Average)',
    description: 'Common average currency & import pass-through stress (~5.1% avg)',
    headlineCpi: 0.055,
    foodCpi: 0.05,
    transportCpi: 0.08,
    coreCpi: 0.045,
    tier2FxShock: 0.025,
    limiters: {
      headlineCpi: { min: 0.041, max: 0.075 },
      foodCpi: { min: 0.04, max: 0.07 },
      transportCpi: { min: 0.045, max: 0.12 },
      coreCpi: { min: 0.036, max: 0.065 },
      tier2FxShock: { min: 0.011, max: 0.05 },
    },
  },
  {
    id: 'stagflation',
    label: 'Stagflation (Severe Stressor)',
    description: 'Extreme supply + FX shock stressor (~13.3% avg); tests Debt Brake limits',
    headlineCpi: 0.12,
    foodCpi: 0.15,
    transportCpi: 0.22,
    coreCpi: 0.09,
    tier2FxShock: 0.085,
    limiters: {
      headlineCpi: { min: 0.076, max: 0.2 },
      foodCpi: { min: 0.071, max: 0.25 },
      transportCpi: { min: 0.121, max: 0.35 },
      coreCpi: { min: 0.066, max: 0.15 },
      tier2FxShock: { min: 0.051, max: 0.15 },
    },
  },
];

export const SEED_INFLATION_CONTROLS = {
  scenarioId: 'combined' as const,
  headlineCpi: 0.078,
  foodCpi: 0.061,
  transportCpi: 0.201,
  coreCpi: 0.054,
  tier2FxShock: 0.008290261906,
  macroScenario: 'Combined Stress (PSA + Live FX)',
};

export const SEED_BUDGET_ITEMS: BudgetItemInput[] = [
  { id: 'item-1', name: 'Food (Groceries & Core Meals)', envelope: 'Needs', classification: 'Food: Nutrition', priority: 'P1 - Essential', baselineCost: 50, cpiChannel: 'food', importBeta: 0.45 },
  { id: 'item-2', name: 'Beverage CapEx Space', envelope: 'Needs', classification: 'Provisional | Classified under Beverage', priority: 'P1 - Provision', baselineCost: 500, cpiChannel: 'food', importBeta: 0.30 },
  { id: 'item-3', name: 'Transport (Daily Commute)', envelope: 'Needs', classification: 'Transit: Work Commute', priority: 'P1 - Essential', baselineCost: 110, cpiChannel: 'transport', importBeta: 0.75 },
  { id: 'item-4', name: 'Travels (Essential Transit)', envelope: 'Needs', classification: 'Travels: Routine Essential', priority: 'P1 - Essential', baselineCost: 0, cpiChannel: 'transport', importBeta: 0.75 },
  { id: 'item-5', name: 'Urgent Upgrades', envelope: 'Needs', classification: 'Equipment & Critical Fixes', priority: 'P1 - Critical', baselineCost: 1500, cpiChannel: 'core', importBeta: 0.90 },
  { id: 'item-6', name: 'Repairs (Discretionary Fixes)', envelope: 'Wants', classification: 'Home & Gear Maintenance', priority: 'P2 - Elastic', baselineCost: 1200, cpiChannel: 'core', importBeta: 0.4785714286 },
  { id: 'item-7', name: 'Optional Upgrades (Tech / Lifestyle)', envelope: 'Wants', classification: 'Personal Discretionary', priority: 'P2 - Elastic', baselineCost: 1000, cpiChannel: 'core', importBeta: 0.90 },
  { id: 'item-8', name: 'Gifts & Celebrations', envelope: 'Wants', classification: 'Social Discretionary', priority: 'P2 - Elastic', baselineCost: 500, cpiChannel: 'core', importBeta: 0.30 },
  { id: 'item-9', name: 'Investments (MP2 / Index Funds)', envelope: 'Savings', classification: 'Wealth Accumulation', priority: 'P3 - Guarded', baselineCost: 1000, cpiChannel: 'none', importBeta: 0 },
];

export const SEED_TRACKER_SETTINGS = {
  activeCity: 'Metro Manila (NCR - Base)',
  costMultiplier: 1.0,
  trackingPeriod: 'Current Month (November 2026)',
  calendarHorizonDays: 30,
  daysElapsed: 12,
};

export const SEED_TRANSACTIONS: TransactionRecord[] = [
  { id: 'TX-001', date: '2026-11-24', type: 'Expense', envelope: 'Wants', item: 'Book - Inside Mercedes F1', priority: 'P2 - Elastic', location: 'Metro Manila', paymentMethod: 'Debit Card', pacingFlag: 'Normal', amount: 1200 },
  { id: 'TX-002', date: '2026-11-24', type: 'Expense', envelope: 'Needs', item: 'Debt Payment for Trading Cards', priority: 'P1 - Essential', location: 'Metro Manila', paymentMethod: 'Debit Card', pacingFlag: 'Normal', amount: 2600 },
  { id: 'TX-003', date: '2026-11-25', type: 'Expense', envelope: 'Wants', item: 'Family Meal in Hawker Chan', priority: 'P2 - Elastic', location: 'Metro Manila', paymentMethod: 'Debit Card', pacingFlag: 'Normal', amount: 2000 },
  { id: 'TX-004', date: '2026-11-27', type: 'Expense', envelope: 'Needs', item: 'FHD Monitor', priority: 'P1 - Essential', location: 'Metro Manila', paymentMethod: 'Debit Card', pacingFlag: 'Normal', amount: 3000 },
];

export const SEED_CURRENCY_PAIRS: CurrencyPair[] = [
  { pair: 'USD / PHP', baseEconomy: 'United States (US Dollar)', spotPhp: 63.7915, dailyChange: 0.0355, dailyPctChange: 0.00055681, macroImpactLevel: 'PRIMARY BENCHMARK' },
  { pair: 'EUR / PHP', baseEconomy: 'Eurozone (Euro)', spotPhp: 69.639, dailyChange: -0.271, dailyPctChange: -0.00387641, macroImpactLevel: 'MODERATE PASS-THROUGH' },
  { pair: 'JPY / PHP', baseEconomy: 'Japan (Japanese Yen)', spotPhp: 0.3991884, dailyChange: 0.0008406, dailyPctChange: 0.00211022, macroImpactLevel: 'IMPORT CAPITAL GOODS' },
  { pair: 'GBP / PHP', baseEconomy: 'United Kingdom (Pound)', spotPhp: 83.37832, dailyChange: -0.12386, dailyPctChange: -0.00148331, macroImpactLevel: 'REMITTANCES & SERVICES' },
  { pair: 'SGD / PHP', baseEconomy: 'Singapore (SG Dollar)', spotPhp: 49.42185, dailyChange: 0.01774, dailyPctChange: 0.00035908, macroImpactLevel: 'REGIONAL TRADE HUB' },
];

export const SEED_FX_HISTORY: FxHistoryPoint[] = [
  { date: '2026-11-01', usdPhpClose: 63.564 },
  { date: '2026-11-02', usdPhpClose: 63.267 },
  { date: '2026-11-03', usdPhpClose: 63.362 },
  { date: '2026-11-04', usdPhpClose: 63.311 },
  { date: '2026-11-05', usdPhpClose: 62.746 },
  { date: '2026-11-06', usdPhpClose: 63.025 },
  { date: '2026-11-09', usdPhpClose: 62.937 },
  { date: '2026-11-10', usdPhpClose: 62.946 },
  { date: '2026-11-11', usdPhpClose: 63.263 },
  { date: '2026-11-12', usdPhpClose: 62.97 },
  { date: '2026-11-13', usdPhpClose: 63.86 },
  { date: '2026-11-16', usdPhpClose: 63.86 },
  { date: '2026-11-17', usdPhpClose: 63.518 },
  { date: '2026-11-18', usdPhpClose: 63.58 },
  { date: '2026-11-19', usdPhpClose: 63.739 },
  { date: '2026-11-20', usdPhpClose: 63.898 },
  { date: '2026-11-23', usdPhpClose: 63.358 },
  { date: '2026-11-24', usdPhpClose: 63.658 },
  { date: '2026-11-25', usdPhpClose: 63.515 },
  { date: '2026-11-26', usdPhpClose: 63.608 },
  { date: '2026-11-27', usdPhpClose: 63.756 },
  { date: '2026-11-30', usdPhpClose: 63.701 },
];

export const SEED_IMPORT_BASKETS: ImportElasticityBasket[] = [
  { category: 'Food & Core Groceries', monthlyBudget: 4500, beta: 0.45, transmissionChannel: 'Imported wheat, feed grains, dairy & packaging' },
  { category: 'Transport, Fuel & Transit', monthlyBudget: 1600, beta: 0.75, transmissionChannel: 'Global crude, imported refined fuel & logistics' },
  { category: 'Tech, Hardware & Subscriptions', monthlyBudget: 1200, beta: 0.90, transmissionChannel: 'USD-denominated SaaS, chips & imported hardware' },
  { category: 'Utilities, Energy & Gas (LPG)', monthlyBudget: 2326.38, beta: 0.55, transmissionChannel: 'Imported coal/LNG generation & international LPG' },
  { category: 'Discretionary Dining & Coffee', monthlyBudget: 2500, beta: 0.30, transmissionChannel: 'Imported coffee beans, dairy & franchise royalties' },
  { category: 'Guarded Savings & Investments', monthlyBudget: 3640.908, beta: 0.00, transmissionChannel: 'PAG-IBIG MP2 & domestic savings (Zero FX risk)' },
  { category: 'Contingency Buffer & Medical', monthlyBudget: 2437.252, beta: 0.40, transmissionChannel: 'Imported pharmaceuticals & emergency supplies' },
];

export const SEED_WORKDAY_LOGS: WorkdayLog[] = [
  { date: '2026-11-02', dayOfWeek: 'Monday', dailyNeeds: 0, dailyWants: 0, usdPhpRate: 63.3795 },
  { date: '2026-11-03', dayOfWeek: 'Tuesday', dailyNeeds: 59, dailyWants: 0, usdPhpRate: 63.4875 },
  { date: '2026-11-04', dayOfWeek: 'Wednesday', dailyNeeds: 202, dailyWants: 0, usdPhpRate: 63.341 },
  { date: '2026-11-05', dayOfWeek: 'Thursday', dailyNeeds: 229, dailyWants: 0, usdPhpRate: 62.9465 },
  { date: '2026-11-06', dayOfWeek: 'Friday', dailyNeeds: 683, dailyWants: 0, usdPhpRate: 63.108 },
  { date: '2026-11-09', dayOfWeek: 'Monday', dailyNeeds: 130, dailyWants: 0, usdPhpRate: 63.089 },
  { date: '2026-11-10', dayOfWeek: 'Tuesday', dailyNeeds: 109, dailyWants: 0, usdPhpRate: 63.092 },
  { date: '2026-11-11', dayOfWeek: 'Wednesday', dailyNeeds: 176, dailyWants: 0, usdPhpRate: 63.338 },
  { date: '2026-11-12', dayOfWeek: 'Thursday', dailyNeeds: 142, dailyWants: 120, usdPhpRate: 63.85 },
  { date: '2026-11-13', dayOfWeek: 'Friday', dailyNeeds: 412, dailyWants: 0, usdPhpRate: 63.96 },
  { date: '2026-11-16', dayOfWeek: 'Monday', dailyNeeds: 0, dailyWants: 0, usdPhpRate: 63.9165 },
  { date: '2026-11-17', dayOfWeek: 'Tuesday', dailyNeeds: 0, dailyWants: 0, usdPhpRate: 63.6775 },
  { date: '2026-11-18', dayOfWeek: 'Wednesday', dailyNeeds: 176, dailyWants: 27, usdPhpRate: 63.6555 },
  { date: '2026-11-19', dayOfWeek: 'Thursday', dailyNeeds: 229, dailyWants: 55, usdPhpRate: 63.8025 },
  { date: '2026-11-20', dayOfWeek: 'Friday', dailyNeeds: 464, dailyWants: 99, usdPhpRate: 64.018 },
  { date: '2026-11-23', dayOfWeek: 'Monday', dailyNeeds: 147, dailyWants: 0, usdPhpRate: 63.6275 },
  { date: '2026-11-24', dayOfWeek: 'Tuesday', dailyNeeds: 146, dailyWants: 0, usdPhpRate: 63.733 },
  { date: '2026-11-25', dayOfWeek: 'Wednesday', dailyNeeds: 265, dailyWants: 0, usdPhpRate: 63.64 },
  { date: '2026-11-26', dayOfWeek: 'Thursday', dailyNeeds: 177, dailyWants: 0, usdPhpRate: 63.6815 },
  { date: '2026-11-27', dayOfWeek: 'Friday', dailyNeeds: 152, dailyWants: 0, usdPhpRate: 63.756 },
  { date: '2026-11-30', dayOfWeek: 'Monday', dailyNeeds: 85, dailyWants: 70, usdPhpRate: 63.701 },
];

export const SEED_LIQUID_ACCOUNTS: LiquidAccount[] = [
  { institution: 'BPI Payroll & Everyday Checking', linkedCard: 'BPI Visa Debit', liquidityTier: 'Tier 1: Daily Working Capital', balance: 5000, apy: 0.000625, dailyCardLimit: 20000, status: 'ACTIVE FLOAT' },
  { institution: 'Maya High-Yield Savings', linkedCard: 'Maya Visa Debit Card', liquidityTier: 'Tier 2: High-Yield Liquid Buffer', balance: 39000, apy: 0.045, dailyCardLimit: 50000, status: 'HIGH-YIELD BUFFER' },
  { institution: 'MariBank Daily Interest Deposit', linkedCard: 'SeaBank Debit Mastercard', liquidityTier: 'Tier 2: High-Yield Liquid Buffer', balance: 35000, apy: 0.04, dailyCardLimit: 30000, status: 'HIGH-YIELD BUFFER' },
  { institution: 'GoTyme Bank Everyday Account', linkedCard: 'GoTyme Visa Debit', liquidityTier: 'Tier 1: Daily Working Capital', balance: 12450, apy: 0.04, dailyCardLimit: 25000, status: 'ACTIVE FLOAT' },
  { institution: 'UnionBank Personal Savings', linkedCard: 'UB Visa Debit Card', liquidityTier: 'Tier 1: Utility & Pacing Float', balance: 9200, apy: 0.001, dailyCardLimit: 15000, status: 'ACTIVE FLOAT' },
  { institution: 'GCash Wallet Buffer', linkedCard: 'GCash Mastercard Debit', liquidityTier: 'Tier 1: Micro-Transact Float', balance: 4850, apy: 0, dailyCardLimit: 10000, status: 'ACTIVE FLOAT' },
  { institution: 'Physical Cash Emergency Envelope', linkedCard: 'Unlinked Physical Cash', liquidityTier: 'Tier 3: Offline Emergency Float', balance: 5000, apy: 0, dailyCardLimit: 5000, status: 'CASH RESERVE' },
];

export const SEED_CAPEX_ASSETS: CapexAsset[] = [
  { name: 'MacBook Pro M-Series / High-Spec Workstation', category: 'Tier 3 (Long-Term): Technology & Infrastructure', targetDate: '2029-10-31', monthsRemaining: 35, baselineCost: 85000, importBeta: 0.85, accumulatedReserve: 28000 },
  { name: 'Ergonomic Standing Desk & Mesh Executive Chair', category: 'Tier 2 (Medium-Term): Workspace Health & Ergonomics', targetDate: '2027-06-30', monthsRemaining: 7, baselineCost: 22000, importBeta: 0.40, accumulatedReserve: 11000 },
  { name: 'Portable Power Station & Solar Inverter (Resilience)', category: 'Tier 1 (Critical): Emergency & Grid Continuity', targetDate: '2027-03-31', monthsRemaining: 4, baselineCost: 32000, importBeta: 0.75, accumulatedReserve: 16000 },
  { name: 'High-Efficiency Inverter Air Conditioner Upgrade', category: 'Tier 3 (Long-Term): Home Energy Efficiency', targetDate: '2028-04-30', monthsRemaining: 17, baselineCost: 38000, importBeta: 0.55, accumulatedReserve: 9500 },
  { name: 'Cellular 5G Dual-SIM Contingency Device & Hotspot', category: 'Tier 1 (Critical): Communications & Redundancy', targetDate: '2027-01-31', monthsRemaining: 3, baselineCost: 14000, importBeta: 0.80, accumulatedReserve: 9000 },
  { name: 'Annual Professional Cloud Certifications & Licenses', category: 'Tier 2 (Medium-Term): Career Capital & Accreditation', targetDate: '2027-05-31', monthsRemaining: 6, baselineCost: 18500, importBeta: 0.90, accumulatedReserve: 12500 },
  { name: 'Home Inverter Refrigerator Overhaul', category: 'Tier 3 (Long-Term): Domestic Capital Preservation', targetDate: '2028-10-31', monthsRemaining: 23, baselineCost: 29000, importBeta: 0.50, accumulatedReserve: 6000 },
  { name: 'Health & Preventive Diagnostics Contingency', category: 'Tier 1 (Critical): Medical Resilience & Wellness', targetDate: '2027-08-31', monthsRemaining: 9, baselineCost: 20000, importBeta: 0.30, accumulatedReserve: 12000 },
];

export const SEED_HISTORICAL_CYCLES: HistoricalCycleSnapshot[] = [
  { cycle: '2026-10-01', auditStatus: 'CLOSED / AUDITED', workdays: 10, actualOutflow: 1410, endingUsdPhp: 63.701, trailing30dFxDelta: 0.008290261906, cumulativeFxImpact: 0.726218, breachWorkdays: 0 },
  { cycle: '2026-11-01', auditStatus: 'ACTIVE CYCLE', workdays: 21, actualOutflow: 4354, endingUsdPhp: 63.7915, trailing30dFxDelta: 0.008290261906, cumulativeFxImpact: 2.414887482, breachWorkdays: 1 },
];

export const SEED_CPI_BASKETS: CpiBasketRecord[] = [
  { category: 'Headline Inflation (National CPI)', weight: 1.0, sep2026Rate: 0.072, oct2026Rate: 0.078, transmission: 'Multi-Horizon Benchmark Anchor', regimeStatus: '3-Year High Acceleration' },
  { category: 'Food & Non-Alcoholic Beverages', weight: 0.39, sep2026Rate: 0.067, oct2026Rate: 0.061, transmission: 'Needs Envelope (Groceries & Core Meals)', regimeStatus: 'Moderation (Supply Disinflation)' },
  { category: 'Transport & Transit Basket', weight: 0.08, sep2026Rate: 0.146, oct2026Rate: 0.201, transmission: 'Needs Envelope (Commute & Transit)', regimeStatus: 'Severe Surge (+550 bps Spike)' },
  { category: 'Housing, Utilities, Electricity & Gas', weight: 0.22, sep2026Rate: 0.084, oct2026Rate: 0.093, transmission: 'Needs Envelope (Fixed Overhead)', regimeStatus: 'Elevated Energy Pass-Through' },
  { category: 'Core CPI (Discretionary Goods)', weight: 0.18, sep2026Rate: 0.047, oct2026Rate: 0.054, transmission: 'Wants Envelope (Elastic Cushion)', regimeStatus: 'Broadening Price Pressures' },
  { category: 'Restaurants & Accommodation', weight: 0.04, sep2026Rate: 0.07, oct2026Rate: 0.077, transmission: 'Wants Envelope (Social Discretionary)', regimeStatus: 'Elastic Compression Required' },
  { category: 'Tier 2 Real-Time Forex Volatility', weight: 0.09, sep2026Rate: 0.0032, oct2026Rate: 0.0057219, transmission: 'Imported Goods & Tech Upgrades', regimeStatus: 'Currency Depreciation Channel' },
];

export const SEED_MACRO_ARCHIVE: MacroPeriodRecord[] = [
  { period: '2026-08-01', status: 'Official (PSA Certified)', headlineCpi: 0.061, foodCpi: 0.046, transportCpi: 0.135, housingCpi: 0.079, coreCpi: 0.041, bspPolicyRate: 0.0475, summary: 'Temporary Easing Across Food & Utility Baskets' },
  { period: '2026-09-01', status: 'Official (PSA Certified)', headlineCpi: 0.072, foodCpi: 0.067, transportCpi: 0.146, housingCpi: 0.084, coreCpi: 0.047, bspPolicyRate: 0.05, summary: 'Broad-Based Surge Triggered by Food & Oil Shock' },
  { period: '2026-10-01', status: 'Active Benchmark (Nov 5 Release)', headlineCpi: 0.078, foodCpi: 0.061, transportCpi: 0.201, housingCpi: 0.093, coreCpi: 0.054, bspPolicyRate: 0.055, summary: '3-Year Peak; Transport Exceeds 20% Critical Barrier' },
  { period: '2026-11-01', status: 'Active Benchmark (Dec 4 Release)', headlineCpi: 0.074, foodCpi: 0.056, transportCpi: 0.161, housingCpi: 0.1, coreCpi: 0.054, bspPolicyRate: 0.055, summary: 'Headline eased to 7.4% on transport slowdown (16.1%) and food moderation (5.6%)' },
];

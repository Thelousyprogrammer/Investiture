import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Archive,
  BookOpen,
  Calculator,
  CalendarClock,
  Download,
  Globe,
  Landmark,
  Layers,
  Receipt,
  RefreshCw,
  RotateCcw,
  TrendingUp,
} from 'lucide-react';
import { ManualInputPanel, type InflationControlState } from './components/ManualInputPanel';
import { ForexView, InflationView, SimulatorView } from './components/Stage1Views';
import {
  SEED_BUDGET_ITEMS,
  SEED_CAPEX_ASSETS,
  SEED_CPI_BASKETS,
  SEED_CURRENCY_PAIRS,
  SEED_FX_HISTORY,
  SEED_HISTORICAL_CYCLES,
  SEED_IMPORT_BASKETS,
  SEED_INCOME,
  SEED_INFLATION_CONTROLS,
  SEED_LIQUID_ACCOUNTS,
  SEED_MACRO_ARCHIVE,
  SEED_TRACKER_SETTINGS,
  SEED_TRANSACTIONS,
  SEED_WORKDAY_LOGS,
} from './data/seedData';
import { computeBarebonesSummary } from './engine/budgetEngine';
import { computeDynamicEnvelopeEngine } from './engine/envelopeEngine';
import { computeForexEngine, computeInflationArchive } from './engine/macroEngine';
import { useLocalStorageState } from './hooks/useLocalStorageState';
import { fetchLivePhpCrossRates } from './services/forexService';
import { loadPsaCpiArchive } from './services/psaCpiService';
import type { CurrencyPair, ExportTablePayload, SheetId } from './types/budget';
import { exportToCsv, exportToPdf, exportToXlsx } from './utils/export';

const SHEET_TABS: { id: SheetId; label: string; phase: string; icon: typeof Calculator }[] = [
  { id: 'simulator', label: '1. Budget Simulator', phase: 'Phase 2', icon: Calculator },
  { id: 'wiki', label: '2. Methodology Wiki', phase: 'Phase 6', icon: BookOpen },
  { id: 'tracker', label: '3. Expense Tracker', phase: 'Phase 3', icon: Receipt },
  { id: 'dashboard', label: '4. Live Dashboard', phase: 'Phase 4', icon: Activity },
  { id: 'forex', label: '5. Macro FX Engine', phase: 'Phase 1', icon: Globe },
  { id: 'workday', label: '6. Workday Pacing', phase: 'Phase 4', icon: CalendarClock },
  { id: 'liquidity', label: '7. Liquidity Runway', phase: 'Phase 5', icon: Landmark },
  { id: 'capex', label: '8. CapEx Sinking', phase: 'Phase 5', icon: Layers },
  { id: 'archive', label: '9. Monthly Archive', phase: 'Phase 6', icon: Archive },
  { id: 'inflation', label: '10. Inflation Archive', phase: 'Phase 1', icon: TrendingUp },
];

const phpFmt = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });

export default function App() {
  const [activeSheet, setActiveSheet] = useState<SheetId>('simulator');
  const [fxPairs, setFxPairs] = useState<CurrencyPair[]>(SEED_CURRENCY_PAIRS);
  const [fxSource, setFxSource] = useState<'live-api' | 'offline-seed'>('offline-seed');
  const [fxUpdatedAt, setFxUpdatedAt] = useState<string>('Seeded Spreadsheet Snapshot');
  const [isRefreshingFx, setIsRefreshingFx] = useState(false);

  // Persisted user-editable state (Phase 0)
  const [income, setIncome] = useLocalStorageState('inv_income_v1', {
    monthlyGrossSalary: SEED_INCOME.monthlyGrossSalary,
    isTaxExempt: SEED_INCOME.isTaxExempt,
  });
  const [inflation, setInflation] = useLocalStorageState<InflationControlState>('inv_inflation_v1', {
    scenarioId: SEED_INFLATION_CONTROLS.scenarioId,
    headlineCpi: SEED_INFLATION_CONTROLS.headlineCpi,
    foodCpi: SEED_INFLATION_CONTROLS.foodCpi,
    transportCpi: SEED_INFLATION_CONTROLS.transportCpi,
    coreCpi: SEED_INFLATION_CONTROLS.coreCpi,
    tier2FxShock: null,
  });
  const [budgetItems, setBudgetItems] = useLocalStorageState('inv_budget_items_v1', SEED_BUDGET_ITEMS);
  const [trackerSettings, setTrackerSettings] = useLocalStorageState('inv_tracker_settings_v1', {
    activeCity: SEED_TRACKER_SETTINGS.activeCity,
    costMultiplier: SEED_TRACKER_SETTINGS.costMultiplier,
    daysElapsed: SEED_TRACKER_SETTINGS.daysElapsed,
  });
  const [transactions, setTransactions] = useLocalStorageState('inv_transactions_v1', SEED_TRANSACTIONS);
  const [liquidAccounts, setLiquidAccounts] = useLocalStorageState('inv_liquid_v1', SEED_LIQUID_ACCOUNTS);
  const [capexAssets, setCapexAssets] = useLocalStorageState('inv_capex_v1', SEED_CAPEX_ASSETS);
  const [workdayLogs, setWorkdayLogs] = useLocalStorageState('inv_workday_v1', SEED_WORKDAY_LOGS);
  const [macroSnapshots, setMacroSnapshots] = useLocalStorageState('inv_macro_archive_v1', SEED_MACRO_ARCHIVE);

  const resetToSeed = () => {
    setIncome({ monthlyGrossSalary: SEED_INCOME.monthlyGrossSalary, isTaxExempt: SEED_INCOME.isTaxExempt });
    setInflation({
      scenarioId: SEED_INFLATION_CONTROLS.scenarioId,
      headlineCpi: SEED_INFLATION_CONTROLS.headlineCpi,
      foodCpi: SEED_INFLATION_CONTROLS.foodCpi,
      transportCpi: SEED_INFLATION_CONTROLS.transportCpi,
      coreCpi: SEED_INFLATION_CONTROLS.coreCpi,
      tier2FxShock: null,
    });
    setBudgetItems(SEED_BUDGET_ITEMS);
    setTrackerSettings({
      activeCity: SEED_TRACKER_SETTINGS.activeCity,
      costMultiplier: SEED_TRACKER_SETTINGS.costMultiplier,
      daysElapsed: SEED_TRACKER_SETTINGS.daysElapsed,
    });
    setTransactions(SEED_TRANSACTIONS);
    setLiquidAccounts(SEED_LIQUID_ACCOUNTS);
    setCapexAssets(SEED_CAPEX_ASSETS);
    setWorkdayLogs(SEED_WORKDAY_LOGS);
    setMacroSnapshots(SEED_MACRO_ARCHIVE);
  };

  const refreshFx = async () => {
    setIsRefreshingFx(true);
    const snap = await fetchLivePhpCrossRates();
    setFxPairs(snap.pairs);
    setFxSource(snap.source);
    setFxUpdatedAt(snap.updatedAt);
    setIsRefreshingFx(false);
  };

  useEffect(() => {
    void refreshFx();
    void loadPsaCpiArchive().then((archive) => {
      setMacroSnapshots((prev) => {
        const byPeriod = new Map(prev.map((p) => [p.period, p]));
        for (const snap of archive.snapshots) {
          const existing = byPeriod.get(snap.period);
          if (!existing || existing.status !== 'User Snapshot (Saved)') {
            byPeriod.set(snap.period, snap);
          }
        }
        return Array.from(byPeriod.values()).sort((a, b) => a.period.localeCompare(b.period));
      });
    });
  }, []);

  const liveUsdPhp = fxPairs.find((p) => p.pair === 'USD / PHP')?.spotPhp ?? 63.7915;

  const forexEngine = useMemo(
    () => computeForexEngine(fxPairs, SEED_FX_HISTORY, SEED_IMPORT_BASKETS, liveUsdPhp),
    [fxPairs, liveUsdPhp],
  );

  const effectiveInflation = useMemo(() => {
    if (inflation.scenarioId !== 'combined') return inflation;
    const latestPsa = [...macroSnapshots].sort((a, b) => a.period.localeCompare(b.period)).at(-1);
    if (!latestPsa) return inflation;
    return {
      ...inflation,
      headlineCpi: latestPsa.headlineCpi,
      foodCpi: latestPsa.foodCpi,
      transportCpi: latestPsa.transportCpi,
      coreCpi: latestPsa.coreCpi,
      tier2FxShock: null,
    };
  }, [inflation, macroSnapshots]);

  const envelopeEngine = useMemo(
    () =>
      computeDynamicEnvelopeEngine(
        income,
        effectiveInflation,
        budgetItems,
        forexEngine.trailing30dFxDelta,
      ),
    [income, effectiveInflation, budgetItems, forexEngine.trailing30dFxDelta],
  );

  const inflationArchive = useMemo(
    () => computeInflationArchive(SEED_CPI_BASKETS, macroSnapshots, envelopeEngine.blendedShock),
    [macroSnapshots, envelopeEngine.blendedShock],
  );

  const summary = useMemo(
    () =>
      computeBarebonesSummary({
        monthlyGrossSalary: envelopeEngine.netDisposablePay,
        isTaxExempt: income.isTaxExempt,
        fxHistory: SEED_FX_HISTORY,
        liveUsdPhp,
        transactions,
        liquidAccounts,
        capexAssets,
        workdayLogs,
        budgetItems,
      }),
    [envelopeEngine.netDisposablePay, income.isTaxExempt, liveUsdPhp, transactions, liquidAccounts, capexAssets, workdayLogs, budgetItems],
  );

  const buildSheetExport = (sheet: SheetId): ExportTablePayload => {
    switch (sheet) {
      case 'simulator':
        return {
          sheetName: 'Budget Simulator',
          title: 'Philippine Budget Simulation & Dynamic 50/30/20 Engine',
          headers: ['Item', 'Envelope', 'Baseline (PHP)', 'Fluctuation %', 'Shock Impact', 'Simulated Monthly', 'Weekly (/4.33)', 'Daily (/30)', 'Status'],
          rows: envelopeEngine.items.map((i) => [
            i.name,
            i.envelope,
            i.baselineCost,
            `${(i.fluctuationPct * 100).toFixed(2)}%`,
            i.shockImpact,
            i.simulatedMonthly,
            Number(i.weeklyPacing.toFixed(2)),
            Number(i.dailyAllowance.toFixed(2)),
            i.ruleStatus,
          ]),
        };
      case 'tracker':
        return {
          sheetName: 'Expense Tracker',
          title: 'Philippine Real-World Expense Tracker',
          headers: ['Tx ID', 'Date', 'Type', 'Envelope', 'Item', 'Priority', 'Location', 'Method', 'Flag', 'Amount (PHP)'],
          rows: transactions.map((t) => [t.id, t.date, t.type, t.envelope, t.item, t.priority, t.location, t.paymentMethod, t.pacingFlag, t.amount]),
        };
      case 'forex':
        return {
          sheetName: 'Macro Forex Engine',
          title: 'Philippine Macro Forex Engine & Import Elasticity Matrix',
          headers: ['Basket', 'Monthly Budget (PHP)', 'Elasticity (Beta)', '30D FX Shift', 'Pass-Through Rate', 'Projected Cost Delta (PHP)'],
          rows: forexEngine.baskets.map((b) => [
            b.category,
            b.monthlyBudget,
            b.beta,
            `${(b.fxShift30d * 100).toFixed(3)}%`,
            `${(b.passThroughRate * 100).toFixed(3)}%`,
            Number(b.projectedCostDelta.toFixed(2)),
          ]),
        };
      case 'workday':
        return {
          sheetName: 'Workday Pacing',
          title: 'Workday Expense Pacing & Forex Correlation',
          headers: ['Date', 'Day', 'Daily Needs (PHP)', 'Daily Wants (PHP)', 'USD/PHP Rate'],
          rows: workdayLogs.map((w) => [w.date, w.dayOfWeek, w.dailyNeeds, w.dailyWants, w.usdPhpRate]),
        };
      case 'liquidity':
        return {
          sheetName: 'Liquidity Runway',
          title: 'Liquidity Runway & Debit Card Cash Allocation',
          headers: ['Institution', 'Linked Card', 'Tier', 'Balance (PHP)', 'APY', 'Daily Limit'],
          rows: liquidAccounts.map((a) => [a.institution, a.linkedCard, a.liquidityTier, a.balance, a.apy, a.dailyCardLimit]),
        };
      case 'capex':
        return {
          sheetName: 'CapEx Sinking Fund',
          title: 'Capital Expenditure & Asset Sinking Fund',
          headers: ['Asset', 'Category', 'Target Date', 'Months Rem', 'Baseline (PHP)', 'Beta', 'Reserve (PHP)'],
          rows: capexAssets.map((c) => [c.name, c.category, c.targetDate, c.monthsRemaining, c.baselineCost, c.importBeta, c.accumulatedReserve]),
        };
      case 'archive':
        return {
          sheetName: 'Monthly Archive',
          title: 'Monthly Forex & Expense Pacing Historical Archive',
          headers: ['Cycle', 'Status', 'Workdays', 'Actual Outflow', 'Ending USD/PHP', 'Breach Days'],
          rows: SEED_HISTORICAL_CYCLES.map((h) => [h.cycle, h.auditStatus, h.workdays, h.actualOutflow, h.endingUsdPhp, h.breachWorkdays]),
        };
      case 'inflation':
        return {
          sheetName: 'Inflation Archive',
          title: 'Philippine Inflation Archive & Historical Comparison (PSA Monthly Snapshots)',
          headers: ['Period', 'Status', 'Headline CPI', 'Food CPI', 'Transport CPI', 'Housing CPI', 'Core CPI', 'BSP Rate', 'Summary'],
          rows: macroSnapshots.map((m) => [
            m.period,
            m.status,
            `${(m.headlineCpi * 100).toFixed(2)}%`,
            `${(m.foodCpi * 100).toFixed(2)}%`,
            `${(m.transportCpi * 100).toFixed(2)}%`,
            `${(m.housingCpi * 100).toFixed(2)}%`,
            `${(m.coreCpi * 100).toFixed(2)}%`,
            `${(m.bspPolicyRate * 100).toFixed(2)}%`,
            m.summary,
          ]),
        };
      case 'dashboard':
        return {
          sheetName: 'Live Dashboard',
          title: 'Live Budget vs Actual Summary',
          headers: ['Metric', 'Value'],
          rows: [
            ['Net Disposable Pay', summary.netDisposablePay],
            ['Total Actual Spent', summary.totalActualSpent],
            ['Workday Outflow MTD', summary.workdayTotalOutflow],
            ['Liquid Reserves', summary.totalLiquidReserves],
          ],
        };
      case 'wiki':
        return {
          sheetName: 'Methodology Wiki',
          title: 'Macro & Personal Budget Methodology Reference',
          headers: ['Period', 'Status', 'Headline CPI', 'Food CPI', 'Transport CPI', 'BSP Rate'],
          rows: SEED_MACRO_ARCHIVE.map((m) => [m.period, m.status, m.headlineCpi, m.foodCpi, m.transportCpi, m.bspPolicyRate]),
        };
    }
  };

  const allExports = () => SHEET_TABS.map((t) => buildSheetExport(t.id));

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-emerald-400">
            Investiture • Swiss-Knife Budget & Macro Engine
          </h1>
          <p className="text-xs text-slate-400">
            Phase 0 Barebones + User Inputs • Open-Source Zero-Cost Architecture • USD/PHP:{' '}
            <span className="font-mono text-slate-200">{liveUsdPhp.toFixed(4)}</span>{' '}
            <span className="text-slate-500">({fxSource === 'live-api' ? 'Live' : 'Offline Seed'} • {fxUpdatedAt})</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={resetToSeed}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium hover:bg-slate-700"
            title="Reset all manual inputs back to original .xlsx seed"
          >
            <RotateCcw className="h-3.5 w-3.5 text-amber-400" />
            Reset Seed
          </button>
          <button
            type="button"
            onClick={() => void refreshFx()}
            disabled={isRefreshingFx}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium hover:bg-slate-700 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshingFx ? 'animate-spin' : ''}`} />
            Sync FX
          </button>
          <button
            type="button"
            onClick={() => exportToCsv(buildSheetExport(activeSheet))}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium hover:bg-slate-700"
          >
            <Download className="h-3.5 w-3.5 text-sky-400" />
            CSV (Active)
          </button>
          <button
            type="button"
            onClick={() => exportToXlsx(allExports())}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium hover:bg-slate-700"
          >
            <Download className="h-3.5 w-3.5 text-emerald-400" />
            XLSX (All 10)
          </button>
          <button
            type="button"
            onClick={() => exportToPdf(allExports())}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium hover:bg-slate-700"
          >
            <Download className="h-3.5 w-3.5 text-rose-400" />
            PDF (Report)
          </button>
        </div>
      </header>

      {/* Barebones KPI Strip */}
      <section className="grid grid-cols-2 md:grid-cols-6 gap-3 px-6 py-4 border-b border-slate-800/70 bg-slate-900/40">
        <KpiCard label="Net Disposable" value={phpFmt.format(summary.netDisposablePay)} />
        <KpiCard label="30D FX Shift" value={`${(summary.trailing30dFxDelta * 100).toFixed(2)}%`} />
        <KpiCard label="Actual Spent (MTD)" value={phpFmt.format(summary.totalActualSpent)} />
        <KpiCard label="Workday Outflow" value={phpFmt.format(summary.workdayTotalOutflow)} />
        <KpiCard label="Liquid Reserves" value={phpFmt.format(summary.totalLiquidReserves)} />
        <KpiCard label="CapEx Baseline" value={phpFmt.format(summary.totalCapexBaseline)} />
      </section>

      {/* Main Workspace: 10-Sheet Navigation + Manual Inputs + Table Preview */}
      <div className="flex-1 flex flex-col md:flex-row">
        <nav className="w-full md:w-64 border-b md:border-b-0 md:border-r border-slate-800 bg-slate-900/30 p-3 space-y-1">
          {SHEET_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeSheet === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSheet(tab.id)}
                className={`w-full flex items-center justify-between rounded-md px-3 py-2 text-left text-xs font-medium transition ${
                  active
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                    : 'text-slate-300 hover:bg-slate-800/70'
                }`}
              >
                <span className="flex items-center gap-2 truncate">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </span>
                <span className="text-[10px] text-slate-500 font-mono">{tab.phase}</span>
              </button>
            );
          })}
        </nav>

        <main className="flex-1 p-6 space-y-6 overflow-auto">
          <ManualInputPanel
            activeSheet={activeSheet}
            live30dFxDelta={summary.trailing30dFxDelta}
            income={income}
            setIncome={setIncome}
            inflation={inflation}
            setInflation={setInflation}
            budgetItems={budgetItems}
            setBudgetItems={setBudgetItems}
            trackerSettings={trackerSettings}
            setTrackerSettings={setTrackerSettings}
            transactions={transactions}
            setTransactions={setTransactions}
            liquidAccounts={liquidAccounts}
            setLiquidAccounts={setLiquidAccounts}
            capexAssets={capexAssets}
            setCapexAssets={setCapexAssets}
            workdayLogs={workdayLogs}
            setWorkdayLogs={setWorkdayLogs}
            macroSnapshots={macroSnapshots}
            setMacroSnapshots={setMacroSnapshots}
          />
          {activeSheet === 'simulator' ? (
            <SimulatorView
              data={envelopeEngine}
              onUpdateItemBaseline={(id, baselineCost) =>
                setBudgetItems(
                  budgetItems.map((item) => (item.id === id ? { ...item, baselineCost } : item)),
                )
              }
            />
          ) : activeSheet === 'forex' ? (
            <ForexView data={forexEngine} />
          ) : activeSheet === 'inflation' ? (
            <InflationView data={inflationArchive} snapshots={macroSnapshots} />
          ) : (
            <SheetBarebonesView payload={buildSheetExport(activeSheet)} />
          )}
        </main>
      </div>
    </div>
  );
}

function KpiCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2">
      <div className="text-[11px] text-slate-400">{label}</div>
      <div className="text-sm font-semibold font-mono text-slate-100 mt-0.5">{value}</div>
    </div>
  );
}

function SheetBarebonesView({ payload }: { payload: ExportTablePayload }) {
  return (
    <div className="space-y-3">
      <div>
        <h2 className="text-base font-semibold text-slate-100">{payload.title}</h2>
        <p className="text-xs text-slate-400">
          Persisted locally in browser storage • Formula implementation scheduled per Roadmap
        </p>
      </div>
      <div className="overflow-x-auto rounded-lg border border-slate-800">
        <table className="min-w-full divide-y divide-slate-800 text-xs">
          <thead className="bg-slate-900/90">
            <tr>
              {payload.headers.map((h) => (
                <th key={h} className="px-3 py-2.5 text-left font-semibold text-slate-300">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70 bg-slate-950/60">
            {payload.rows.map((row, rIdx) => (
              <tr key={rIdx} className="hover:bg-slate-900/50">
                {row.map((cell, cIdx) => (
                  <td key={cIdx} className="px-3 py-2 text-slate-300 font-mono whitespace-nowrap">
                    {String(cell)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

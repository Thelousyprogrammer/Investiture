import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { MACRO_SCENARIO_PRESETS } from '../data/seedData';
import type {
  BudgetItemInput,
  CapexAsset,
  EnvelopeType,
  LiquidAccount,
  MacroPeriodRecord,
  MacroScenarioId,
  PacingFlag,
  PriorityTier,
  SheetId,
  TransactionRecord,
  WorkdayLog,
} from '../types/budget';

export interface InflationControlState {
  scenarioId: MacroScenarioId;
  headlineCpi: number;
  foodCpi: number;
  transportCpi: number;
  coreCpi: number;
  tier2FxShock: number | null;
}

interface ManualInputPanelProps {
  activeSheet: SheetId;
  live30dFxDelta: number;
  income: { monthlyGrossSalary: number; isTaxExempt: boolean };
  setIncome: (v: { monthlyGrossSalary: number; isTaxExempt: boolean }) => void;
  inflation: InflationControlState;
  setInflation: (v: InflationControlState) => void;
  budgetItems: BudgetItemInput[];
  setBudgetItems: (v: BudgetItemInput[]) => void;
  trackerSettings: { activeCity: string; costMultiplier: number; daysElapsed: number };
  setTrackerSettings: (v: { activeCity: string; costMultiplier: number; daysElapsed: number }) => void;
  transactions: TransactionRecord[];
  setTransactions: (v: TransactionRecord[]) => void;
  liquidAccounts: LiquidAccount[];
  setLiquidAccounts: (v: LiquidAccount[]) => void;
  capexAssets: CapexAsset[];
  setCapexAssets: (v: CapexAsset[]) => void;
  workdayLogs: WorkdayLog[];
  setWorkdayLogs: (v: WorkdayLog[]) => void;
  macroSnapshots: MacroPeriodRecord[];
  setMacroSnapshots: (v: MacroPeriodRecord[]) => void;
}

const inputCls =
  'w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-emerald-500 focus:outline-none';
const labelCls = 'block text-[11px] text-slate-400 mb-1';

export function ManualInputPanel(props: ManualInputPanelProps) {
  const { activeSheet } = props;

  if (activeSheet === 'simulator') return <SimulatorInputs {...props} />;
  if (activeSheet === 'tracker') return <TrackerInputs {...props} />;
  if (activeSheet === 'liquidity') return <LiquidityInputs {...props} />;
  if (activeSheet === 'capex') return <CapexInputs {...props} />;
  if (activeSheet === 'workday') return <WorkdayInputs {...props} />;
  if (activeSheet === 'inflation') return <InflationArchiveInputs {...props} />;
  return null;
}

function SimulatorInputs({
  live30dFxDelta,
  income,
  setIncome,
  inflation,
  setInflation,
  budgetItems,
  setBudgetItems,
  macroSnapshots,
}: ManualInputPanelProps) {
  const [name, setName] = useState('');
  const [envelope, setEnvelope] = useState<EnvelopeType>('Needs');
  const [baselineCost, setBaselineCost] = useState('500');
  const [importBeta, setImportBeta] = useState('0.45');

  const activePreset = MACRO_SCENARIO_PRESETS.find((p) => p.id === inflation.scenarioId);
  const isStaticCombined = Boolean(activePreset?.isStaticPsa);
  const limiters = activePreset?.limiters;
  const latestPsa = [...macroSnapshots].sort((a, b) => a.period.localeCompare(b.period)).at(-1);

  const activeHeadline = isStaticCombined && latestPsa ? latestPsa.headlineCpi : inflation.headlineCpi;
  const activeFood = isStaticCombined && latestPsa ? latestPsa.foodCpi : inflation.foodCpi;
  const activeTransport = isStaticCombined && latestPsa ? latestPsa.transportCpi : inflation.transportCpi;
  const activeCore = isStaticCombined && latestPsa ? latestPsa.coreCpi : inflation.coreCpi;
  const activeTier2Fx = isStaticCombined ? live30dFxDelta : (inflation.tier2FxShock ?? live30dFxDelta);
  const blendedShock = (activeHeadline + activeFood + activeTransport + activeCore + activeTier2Fx) / 5;

  const clampRate = (pctVal: number, field: keyof NonNullable<typeof limiters>) => {
    const decimal = (Number.isFinite(pctVal) ? pctVal : 0) / 100;
    const range = limiters?.[field];
    if (!range) return decimal;
    return Math.min(range.max, Math.max(range.min, decimal));
  };

  const applyPreset = (id: MacroScenarioId) => {
    if (id === 'custom') {
      setInflation({ ...inflation, scenarioId: 'custom' });
      return;
    }
    const preset = MACRO_SCENARIO_PRESETS.find((p) => p.id === id);
    if (!preset) return;
    if (preset.isStaticPsa && latestPsa) {
      setInflation({
        scenarioId: preset.id,
        headlineCpi: latestPsa.headlineCpi,
        foodCpi: latestPsa.foodCpi,
        transportCpi: latestPsa.transportCpi,
        coreCpi: latestPsa.coreCpi,
        tier2FxShock: null,
      });
      return;
    }
    setInflation({
      scenarioId: preset.id,
      headlineCpi: preset.headlineCpi,
      foodCpi: preset.foodCpi,
      transportCpi: preset.transportCpi,
      coreCpi: preset.coreCpi,
      tier2FxShock: preset.tier2FxShock,
    });
  };

  const addItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const priority: PriorityTier =
      envelope === 'Needs' ? 'P1 - Essential' : envelope === 'Wants' ? 'P2 - Elastic' : 'P3 - Guarded';
    const next: BudgetItemInput = {
      id: `item-${Date.now()}`,
      name: name.trim(),
      envelope,
      classification: 'User Added',
      priority,
      baselineCost: Number(baselineCost) || 0,
      cpiChannel: envelope === 'Savings' ? 'none' : 'core',
      importBeta: Number(importBeta) || 0,
    };
    setBudgetItems([...budgetItems, next]);
    setName('');
  };

  const fmtRange = (field: keyof NonNullable<typeof limiters>) => {
    const r = limiters?.[field];
    if (!r) return isStaticCombined ? `Static PSA (${latestPsa?.period ?? 'Oct 2026'})` : 'Unconstrained';
    return `Limiter: ${(r.min * 100).toFixed(1)}%–${(r.max * 100).toFixed(1)}%`;
  };

  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">
          Manual Inputs • Income, Scenario Selector & Inflation Controls
        </div>
        <div className="text-xs font-mono text-slate-300">
          Blended Basket Fluctuation:{' '}
          <span className="text-amber-300 font-semibold">{(blendedShock * 100).toFixed(2)}%</span>
        </div>
      </div>

      {/* Macro Scenario Selector */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pb-2 border-b border-slate-800/80">
        <div>
          <label className={labelCls}>Macro Scenario Selector</label>
          <select
            value={inflation.scenarioId}
            onChange={(e) => applyPreset(e.target.value as MacroScenarioId)}
            className={inputCls}
          >
            {MACRO_SCENARIO_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
            <option value="custom">Custom (Unconstrained Override)</option>
          </select>
        </div>
        <div className="flex items-end">
          <p className="text-[11px] text-slate-400">
            {activePreset?.description ??
              'Unconstrained user-calibrated shock rates feeding Dynamic 50/30/20 Envelopes & Debt Brake.'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-7 gap-3">
        <div>
          <label className={labelCls}>Monthly Gross (PHP)</label>
          <input
            type="number"
            step="0.01"
            value={income.monthlyGrossSalary}
            onChange={(e) => setIncome({ ...income, monthlyGrossSalary: Number(e.target.value) || 0 })}
            className={inputCls}
          />
        </div>
        <div className="flex items-end pb-1">
          <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={income.isTaxExempt}
              onChange={(e) => setIncome({ ...income, isTaxExempt: e.target.checked })}
              className="rounded border-slate-700 bg-slate-900 accent-emerald-500"
            />
            Tax Exempt
          </label>
        </div>
        <div>
          <label className={labelCls}>Headline CPI (%)</label>
          <input
            type="number"
            step="0.1"
            disabled={isStaticCombined}
            min={limiters ? Number((limiters.headlineCpi.min * 100).toFixed(1)) : undefined}
            max={limiters ? Number((limiters.headlineCpi.max * 100).toFixed(1)) : undefined}
            value={Number((activeHeadline * 100).toFixed(2))}
            onChange={(e) =>
              setInflation({ ...inflation, headlineCpi: clampRate(Number(e.target.value), 'headlineCpi') })
            }
            className={`${inputCls} ${isStaticCombined ? 'opacity-60 cursor-not-allowed' : ''}`}
          />
          <span className="text-[10px] text-slate-500">{fmtRange('headlineCpi')}</span>
        </div>
        <div>
          <label className={labelCls}>Food CPI (%)</label>
          <input
            type="number"
            step="0.1"
            disabled={isStaticCombined}
            min={limiters ? Number((limiters.foodCpi.min * 100).toFixed(1)) : undefined}
            max={limiters ? Number((limiters.foodCpi.max * 100).toFixed(1)) : undefined}
            value={Number((activeFood * 100).toFixed(2))}
            onChange={(e) =>
              setInflation({ ...inflation, foodCpi: clampRate(Number(e.target.value), 'foodCpi') })
            }
            className={`${inputCls} ${isStaticCombined ? 'opacity-60 cursor-not-allowed' : ''}`}
          />
          <span className="text-[10px] text-slate-500">{fmtRange('foodCpi')}</span>
        </div>
        <div>
          <label className={labelCls}>Transport CPI (%)</label>
          <input
            type="number"
            step="0.1"
            disabled={isStaticCombined}
            min={limiters ? Number((limiters.transportCpi.min * 100).toFixed(1)) : undefined}
            max={limiters ? Number((limiters.transportCpi.max * 100).toFixed(1)) : undefined}
            value={Number((activeTransport * 100).toFixed(2))}
            onChange={(e) =>
              setInflation({ ...inflation, transportCpi: clampRate(Number(e.target.value), 'transportCpi') })
            }
            className={`${inputCls} ${isStaticCombined ? 'opacity-60 cursor-not-allowed' : ''}`}
          />
          <span className="text-[10px] text-slate-500">{fmtRange('transportCpi')}</span>
        </div>
        <div>
          <label className={labelCls}>Core CPI (%)</label>
          <input
            type="number"
            step="0.1"
            disabled={isStaticCombined}
            min={limiters ? Number((limiters.coreCpi.min * 100).toFixed(1)) : undefined}
            max={limiters ? Number((limiters.coreCpi.max * 100).toFixed(1)) : undefined}
            value={Number((activeCore * 100).toFixed(2))}
            onChange={(e) =>
              setInflation({ ...inflation, coreCpi: clampRate(Number(e.target.value), 'coreCpi') })
            }
            className={`${inputCls} ${isStaticCombined ? 'opacity-60 cursor-not-allowed' : ''}`}
          />
          <span className="text-[10px] text-slate-500">{fmtRange('coreCpi')}</span>
        </div>
        <div>
          <label className={labelCls}>Tier 2 FX (%)</label>
          <input
            type="number"
            step="0.1"
            disabled={isStaticCombined}
            min={limiters ? Number((limiters.tier2FxShock.min * 100).toFixed(1)) : undefined}
            max={limiters ? Number((limiters.tier2FxShock.max * 100).toFixed(1)) : undefined}
            value={Number((activeTier2Fx * 100).toFixed(2))}
            onChange={(e) =>
              setInflation({ ...inflation, tier2FxShock: clampRate(Number(e.target.value), 'tier2FxShock') })
            }
            className={`${inputCls} ${isStaticCombined ? 'opacity-60 cursor-not-allowed' : ''}`}
          />
          <span className="text-[10px] text-slate-500">
            {isStaticCombined ? 'Live 30D FX Feed' : fmtRange('tier2FxShock')}
          </span>
        </div>
      </div>

      <form onSubmit={addItem} className="grid grid-cols-2 md:grid-cols-5 gap-3 pt-2 border-t border-slate-800/80">
        <div className="col-span-2 md:col-span-2">
          <label className={labelCls}>New Budget Item Name</label>
          <input
            type="text"
            placeholder="e.g. Internet & Fiber Plan"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>Envelope</label>
          <select value={envelope} onChange={(e) => setEnvelope(e.target.value as EnvelopeType)} className={inputCls}>
            <option value="Needs">Needs (50%)</option>
            <option value="Wants">Wants (30%)</option>
            <option value="Savings">Savings (20%)</option>
          </select>
        </div>
        <div>
          <label className={labelCls}>Baseline (PHP) / β</label>
          <div className="flex gap-1.5">
            <input type="number" value={baselineCost} onChange={(e) => setBaselineCost(e.target.value)} className={inputCls} />
            <input type="number" step="0.05" value={importBeta} onChange={(e) => setImportBeta(e.target.value)} className={inputCls} title="Import Beta" />
          </div>
        </div>
        <div className="flex items-end">
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1 rounded bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white"
          >
            <Plus className="h-3.5 w-3.5" /> Add Item
          </button>
        </div>
      </form>
    </div>
  );
}

function TrackerInputs({
  trackerSettings,
  setTrackerSettings,
  transactions,
  setTransactions,
}: ManualInputPanelProps) {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [envelope, setEnvelope] = useState<EnvelopeType>('Needs');
  const [item, setItem] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Debit Card');
  const [pacingFlag, setPacingFlag] = useState<PacingFlag>('Normal');
  const [amount, setAmount] = useState('');

  const addTx = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amount);
    if (!item.trim() || !amt || amt <= 0) return;
    const nextNum = String(transactions.length + 1).padStart(3, '0');
    const priority: PriorityTier =
      envelope === 'Needs' ? 'P1 - Essential' : envelope === 'Wants' ? 'P2 - Elastic' : 'P3 - Guarded';
    const next: TransactionRecord = {
      id: `TX-${nextNum}`,
      date,
      type: 'Expense',
      envelope,
      item: item.trim(),
      priority,
      location: trackerSettings.activeCity.split(' (')[0],
      paymentMethod,
      pacingFlag,
      amount: amt,
    };
    setTransactions([next, ...transactions]);
    setItem('');
    setAmount('');
  };

  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-4 space-y-4">
      <div className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">
        Manual Inputs • Location COLA & Transaction Ledger
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div>
          <label className={labelCls}>Active City / Location</label>
          <input
            type="text"
            value={trackerSettings.activeCity}
            onChange={(e) => setTrackerSettings({ ...trackerSettings, activeCity: e.target.value })}
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>COLA Cost Multiplier</label>
          <input
            type="number"
            step="0.05"
            value={trackerSettings.costMultiplier}
            onChange={(e) => setTrackerSettings({ ...trackerSettings, costMultiplier: Number(e.target.value) || 1 })}
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>Days Elapsed (of 30)</label>
          <input
            type="number"
            min="1"
            max="31"
            value={trackerSettings.daysElapsed}
            onChange={(e) => setTrackerSettings({ ...trackerSettings, daysElapsed: Number(e.target.value) || 1 })}
            className={inputCls}
          />
        </div>
      </div>

      <form onSubmit={addTx} className="grid grid-cols-2 md:grid-cols-6 gap-2.5 pt-2 border-t border-slate-800/80">
        <div>
          <label className={labelCls}>Date</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Envelope</label>
          <select value={envelope} onChange={(e) => setEnvelope(e.target.value as EnvelopeType)} className={inputCls}>
            <option value="Needs">Needs</option>
            <option value="Wants">Wants</option>
            <option value="Savings">Savings</option>
          </select>
        </div>
        <div className="col-span-2">
          <label className={labelCls}>Expenditure Item</label>
          <input
            type="text"
            placeholder="e.g. Groceries / Grab Fare"
            value={item}
            onChange={(e) => setItem(e.target.value)}
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>Method / Flag</label>
          <div className="flex gap-1">
            <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className={inputCls}>
              <option>Debit Card</option>
              <option>GCash</option>
              <option>Maya</option>
              <option>Cash</option>
              <option>Credit Card</option>
            </select>
            <select value={pacingFlag} onChange={(e) => setPacingFlag(e.target.value as PacingFlag)} className={inputCls}>
              <option value="Normal">Normal</option>
              <option value="Shock Spurt">Shock Spurt</option>
              <option value="Discretionary Splurge">Discretionary Splurge</option>
              <option value="Capital Transfer">Capital Transfer</option>
            </select>
          </div>
        </div>
        <div>
          <label className={labelCls}>Amount (PHP)</label>
          <div className="flex gap-1.5">
            <input type="number" step="0.01" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)} className={inputCls} />
            <button
              type="submit"
              className="shrink-0 inline-flex items-center gap-1 rounded bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" /> Log
            </button>
          </div>
        </div>
      </form>

      {transactions.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {transactions.slice(0, 5).map((t) => (
            <span key={t.id} className="inline-flex items-center gap-1.5 rounded bg-slate-800 px-2 py-1 text-[11px] text-slate-300">
              {t.id}: {t.item} (₱{t.amount.toLocaleString()})
              <button
                type="button"
                onClick={() => setTransactions(transactions.filter((x) => x.id !== t.id))}
                className="text-slate-500 hover:text-rose-400"
                title="Remove transaction"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function LiquidityInputs({ liquidAccounts, setLiquidAccounts }: ManualInputPanelProps) {
  const [institution, setInstitution] = useState('');
  const [linkedCard, setLinkedCard] = useState('');
  const [balance, setBalance] = useState('');
  const [apy, setApy] = useState('4.0');

  const addAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!institution.trim()) return;
    setLiquidAccounts([
      ...liquidAccounts,
      {
        institution: institution.trim(),
        linkedCard: linkedCard.trim() || 'Debit / Wallet',
        liquidityTier: 'Tier 1: Daily Working Capital',
        balance: Number(balance) || 0,
        apy: (Number(apy) || 0) / 100,
        dailyCardLimit: 25000,
        status: 'ACTIVE FLOAT',
      },
    ]);
    setInstitution('');
    setLinkedCard('');
    setBalance('');
  };

  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-4 space-y-3">
      <div className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">
        Manual Inputs • Add Liquid Account / Debit Float
      </div>
      <form onSubmit={addAccount} className="grid grid-cols-2 md:grid-cols-5 gap-2.5">
        <div>
          <label className={labelCls}>Institution</label>
          <input type="text" placeholder="e.g. Maya Savings" value={institution} onChange={(e) => setInstitution(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Linked Card</label>
          <input type="text" placeholder="e.g. Visa Debit" value={linkedCard} onChange={(e) => setLinkedCard(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Balance (PHP)</label>
          <input type="number" placeholder="10000" value={balance} onChange={(e) => setBalance(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>APY (%)</label>
          <input type="number" step="0.1" value={apy} onChange={(e) => setApy(e.target.value)} className={inputCls} />
        </div>
        <div className="flex items-end">
          <button type="submit" className="w-full inline-flex items-center justify-center gap-1 rounded bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white">
            <Plus className="h-3.5 w-3.5" /> Add Account
          </button>
        </div>
      </form>
    </div>
  );
}

function CapexInputs({ capexAssets, setCapexAssets }: ManualInputPanelProps) {
  const [name, setName] = useState('');
  const [targetDate, setTargetDate] = useState('2027-12-31');
  const [baselineCost, setBaselineCost] = useState('');
  const [accumulatedReserve, setAccumulatedReserve] = useState('0');

  const addAsset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setCapexAssets([
      ...capexAssets,
      {
        name: name.trim(),
        category: 'Tier 2 (Medium-Term): User Capital Asset',
        targetDate,
        monthsRemaining: 12,
        baselineCost: Number(baselineCost) || 0,
        importBeta: 0.6,
        accumulatedReserve: Number(accumulatedReserve) || 0,
      },
    ]);
    setName('');
    setBaselineCost('');
  };

  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-4 space-y-3">
      <div className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">
        Manual Inputs • Add CapEx Sinking Fund Target
      </div>
      <form onSubmit={addAsset} className="grid grid-cols-2 md:grid-cols-5 gap-2.5">
        <div className="col-span-2 md:col-span-1">
          <label className={labelCls}>Asset Name</label>
          <input type="text" placeholder="e.g. UPS Battery" value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Target Date</label>
          <input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Baseline Cost (PHP)</label>
          <input type="number" placeholder="15000" value={baselineCost} onChange={(e) => setBaselineCost(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Saved Reserve (PHP)</label>
          <input type="number" value={accumulatedReserve} onChange={(e) => setAccumulatedReserve(e.target.value)} className={inputCls} />
        </div>
        <div className="flex items-end">
          <button type="submit" className="w-full inline-flex items-center justify-center gap-1 rounded bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white">
            <Plus className="h-3.5 w-3.5" /> Add Asset
          </button>
        </div>
      </form>
    </div>
  );
}

function WorkdayInputs({ workdayLogs, setWorkdayLogs }: ManualInputPanelProps) {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [dailyNeeds, setDailyNeeds] = useState('');
  const [dailyWants, setDailyWants] = useState('');

  const addLog = (e: React.FormEvent) => {
    e.preventDefault();
    const dayOfWeek = new Date(`${date}T00:00:00`).toLocaleDateString('en-US', { weekday: 'long' });
    setWorkdayLogs([
      ...workdayLogs,
      {
        date,
        dayOfWeek,
        dailyNeeds: Number(dailyNeeds) || 0,
        dailyWants: Number(dailyWants) || 0,
        usdPhpRate: workdayLogs[workdayLogs.length - 1]?.usdPhpRate ?? 63.7915,
      },
    ]);
    setDailyNeeds('');
    setDailyWants('');
  };

  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-4 space-y-3">
      <div className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">
        Manual Inputs • Log Workday End-of-Day Spend
      </div>
      <form onSubmit={addLog} className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
        <div>
          <label className={labelCls}>Workday Date</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Daily Needs (PHP)</label>
          <input type="number" placeholder="0" value={dailyNeeds} onChange={(e) => setDailyNeeds(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Daily Wants (PHP)</label>
          <input type="number" placeholder="0" value={dailyWants} onChange={(e) => setDailyWants(e.target.value)} className={inputCls} />
        </div>
        <div className="flex items-end">
          <button type="submit" className="w-full inline-flex items-center justify-center gap-1 rounded bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white">
            <Plus className="h-3.5 w-3.5" /> Log Workday
          </button>
        </div>
      </form>
    </div>
  );
}

function InflationArchiveInputs({ inflation, macroSnapshots, setMacroSnapshots }: ManualInputPanelProps) {
  const [period, setPeriod] = useState(new Date().toISOString().slice(0, 7) + '-01');
  const [housingPct, setHousingPct] = useState('9.3');
  const [bspPct, setBspPct] = useState('5.50');
  const [summary, setSummary] = useState('Manual PSA Monthly Snapshot');

  const saveSnapshot = (e: React.FormEvent) => {
    e.preventDefault();
    const next: MacroPeriodRecord = {
      period,
      status: 'User Snapshot (Saved)',
      headlineCpi: inflation.headlineCpi,
      foodCpi: inflation.foodCpi,
      transportCpi: inflation.transportCpi,
      housingCpi: (Number(housingPct) || 0) / 100,
      coreCpi: inflation.coreCpi,
      bspPolicyRate: (Number(bspPct) || 0) / 100,
      summary: summary.trim() || 'PSA Monthly Snapshot',
    };
    const filtered = macroSnapshots.filter((s) => s.period !== period);
    setMacroSnapshots([...filtered, next].sort((a, b) => a.period.localeCompare(b.period)));
  };

  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-4 space-y-3">
      <div className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">
        Optional Manual Override / What-If Snapshot ({macroSnapshots.length} periods stored • Automated via CI/CD on the 6th)
      </div>
      <form onSubmit={saveSnapshot} className="grid grid-cols-2 md:grid-cols-5 gap-2.5">
        <div>
          <label className={labelCls}>Macro Period</label>
          <input type="date" value={period} onChange={(e) => setPeriod(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Housing & Utilities (%)</label>
          <input type="number" step="0.1" value={housingPct} onChange={(e) => setHousingPct(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>BSP Policy Rate (%)</label>
          <input type="number" step="0.05" value={bspPct} onChange={(e) => setBspPct(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Feasibility Note</label>
          <input type="text" value={summary} onChange={(e) => setSummary(e.target.value)} className={inputCls} />
        </div>
        <div className="flex items-end">
          <button type="submit" className="w-full inline-flex items-center justify-center gap-1 rounded bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white">
            <Plus className="h-3.5 w-3.5" /> Save PSA Snapshot
          </button>
        </div>
      </form>
    </div>
  );
}

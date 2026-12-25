import type { DynamicEnvelopeEngineResult } from '../engine/envelopeEngine';
import type { ForexEngineResult, InflationArchiveResult } from '../engine/macroEngine';
import type { MacroPeriodRecord } from '../types/budget';

const php = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });
const pct = (v: number, digits = 2) => `${(v * 100).toFixed(digits)}%`;

export function SimulatorView({
  data,
  onUpdateItemBaseline,
}: {
  data: DynamicEnvelopeEngineResult;
  onUpdateItemBaseline?: (id: string, baselineCost: number) => void;
}) {
  return (
    <div className="space-y-6">
      {/* Dynamic 50/30/20 Envelope & Debt Brake Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard
          label="Net Take-Home Pay"
          value={php.format(data.netDisposablePay)}
          sub={data.isTaxExempt ? '100% Retained (Tax-Free)' : `After ₱${data.totalStatutorySlashes.toFixed(2)} statutory`}
        />
        <StatCard
          label="Adjusted Needs Target (P1)"
          value={php.format(data.envelopes[0].dynamicTarget)}
          sub={`${pct(data.envelopes[0].dynamicShare, 1)} • +₱${data.needsFlexAmount.toFixed(2)} flex`}
          accent="text-emerald-400"
        />
        <StatCard
          label="Compressed Wants Cap (P2)"
          value={php.format(data.envelopes[1].dynamicTarget)}
          sub={`${pct(data.envelopes[1].dynamicShare, 1)} • Compacted by ₱${data.needsFlexAmount.toFixed(2)}`}
          accent="text-amber-300"
        />
        <StatCard
          label="Safe Daily Living Allowance"
          value={php.format(data.safeDailyLivingAllowance)}
          sub={`Weekly Living Cap: ${php.format(data.weeklyLivingCap)} / wk`}
          accent="text-sky-400"
        />
      </div>

      {/* Rule-Based Dynamic Envelope Engine Table */}
      <div className="rounded-lg border border-slate-800 overflow-x-auto">
        <div className="bg-slate-900/90 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            Rule-Based Dynamic Envelope Engine (50/30/20 & Debt Brake)
          </h3>
          <span
            className={`text-[11px] font-mono px-2 py-0.5 rounded ${
              data.isEmergencyAusterity
                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
            }`}
          >
            {data.debtBrakeStatus}
          </span>
        </div>
        <table className="min-w-full divide-y divide-slate-800 text-xs">
          <thead className="bg-slate-900/60 text-slate-400">
            <tr>
              <th className="px-3 py-2 text-left">Envelope Category</th>
              <th className="px-3 py-2 text-right">Base %</th>
              <th className="px-3 py-2 text-right">Base Cap</th>
              <th className="px-3 py-2 text-right">Dynamic %</th>
              <th className="px-3 py-2 text-right">Dynamic Target</th>
              <th className="px-3 py-2 text-right">Weekly Austerity Cap</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70 font-mono">
            {data.envelopes.map((env) => (
              <tr key={env.category} className="hover:bg-slate-900/40">
                <td className="px-3 py-2 font-sans text-slate-200">{env.label}</td>
                <td className="px-3 py-2 text-right text-slate-400">{pct(env.baseShare, 1)}</td>
                <td className="px-3 py-2 text-right text-slate-300">{php.format(env.baseCap)}</td>
                <td className="px-3 py-2 text-right text-emerald-300">{pct(env.dynamicShare, 2)}</td>
                <td className="px-3 py-2 text-right font-semibold text-slate-100">{php.format(env.dynamicTarget)}</td>
                <td className="px-3 py-2 text-right text-sky-300">{php.format(env.weeklyAusterityCap)}</td>
              </tr>
            ))}
            <tr className="bg-slate-900/70 font-semibold">
              <td className="px-3 py-2 font-sans text-slate-100">Total Envelope Allocation</td>
              <td className="px-3 py-2 text-right">100.0%</td>
              <td className="px-3 py-2 text-right">{php.format(data.netDisposablePay)}</td>
              <td className="px-3 py-2 text-right">100.00%</td>
              <td className="px-3 py-2 text-right">{php.format(data.netDisposablePay)}</td>
              <td className="px-3 py-2 text-right text-sky-300">{php.format(data.totalWeeklyAusterityCap)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Itemized CPI + FX Shock Table */}
      <div className="rounded-lg border border-slate-800 overflow-x-auto">
        <div className="bg-slate-900/90 px-4 py-2.5 border-b border-slate-800 flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            Itemized CPI + Live FX Shock Simulation
          </h3>
          <span className="text-[11px] font-mono text-slate-400">
            Blended Shock: {pct(data.blendedShock, 2)} • Tier 2 FX: {pct(data.activeTier2Fx, 2)}
          </span>
        </div>
        <table className="min-w-full divide-y divide-slate-800 text-xs">
          <thead className="bg-slate-900/60 text-slate-400">
            <tr>
              <th className="px-3 py-2 text-left">Expenditure Item</th>
              <th className="px-3 py-2 text-left">Envelope</th>
              <th className="px-3 py-2 text-right">Baseline (PHP Input)</th>
              <th className="px-3 py-2 text-right">Fluctuation %</th>
              <th className="px-3 py-2 text-right">Shock Impact</th>
              <th className="px-3 py-2 text-right">Simulated Monthly</th>
              <th className="px-3 py-2 text-right">Weekly (/4.33)</th>
              <th className="px-3 py-2 text-right">Daily (/30)</th>
              <th className="px-3 py-2 text-left">Rule Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70 font-mono">
            {data.items.map((item) => (
              <tr key={item.id} className="hover:bg-slate-900/40">
                <td className="px-3 py-2 font-sans text-slate-200">{item.name}</td>
                <td className="px-3 py-2 font-sans text-slate-400">{item.envelope}</td>
                <td className="px-3 py-1.5 text-right">
                  {onUpdateItemBaseline ? (
                    <input
                      type="number"
                      min="0"
                      step="1"
                      aria-label={`Baseline cost for ${item.name}`}
                      value={item.baselineCost}
                      onChange={(e) => onUpdateItemBaseline(item.id, Math.max(0, Number(e.target.value) || 0))}
                      className="w-24 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-right font-mono text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                    />
                  ) : (
                    php.format(item.baselineCost)
                  )}
                </td>
                <td className="px-3 py-2 text-right text-amber-300">{pct(item.fluctuationPct, 2)}</td>
                <td className="px-3 py-2 text-right text-rose-300">+{php.format(item.shockImpact)}</td>
                <td className="px-3 py-2 text-right font-semibold text-slate-100">{php.format(item.simulatedMonthly)}</td>
                <td className="px-3 py-2 text-right text-slate-300">{php.format(item.weeklyPacing)}</td>
                <td className="px-3 py-2 text-right text-slate-400">{php.format(item.dailyAllowance)}</td>
                <td className="px-3 py-2 font-sans text-[11px] text-emerald-300">{item.ruleStatus}</td>
              </tr>
            ))}
            <tr className="bg-slate-900/70 font-semibold">
              <td className="px-3 py-2 font-sans">Consolidated Expenditure Total</td>
              <td className="px-3 py-2 font-sans text-slate-400">All</td>
              <td className="px-3 py-2 text-right">{php.format(data.consolidatedBaselineTotal)}</td>
              <td className="px-3 py-2 text-right text-amber-300">
                {data.consolidatedBaselineTotal > 0
                  ? pct(data.consolidatedShockTotal / data.consolidatedBaselineTotal, 2)
                  : '0.00%'}
              </td>
              <td className="px-3 py-2 text-right text-rose-300">+{php.format(data.consolidatedShockTotal)}</td>
              <td className="px-3 py-2 text-right">{php.format(data.consolidatedSimulatedTotal)}</td>
              <td className="px-3 py-2 text-right">{php.format(data.consolidatedSimulatedTotal / 4.33)}</td>
              <td className="px-3 py-2 text-right">{php.format(data.consolidatedSimulatedTotal / 30)}</td>
              <td className="px-3 py-2 font-sans text-emerald-400">
                {data.consolidatedSimulatedTotal <= data.netDisposablePay ? 'BALANCED' : 'DEFICIT'}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ForexView({ data }: { data: ForexEngineResult }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="Live USD / PHP Spot" value={`₱${data.liveUsdPhp.toFixed(4)}`} sub="BSP / Open FX Feed" />
        <StatCard label="30-Day USD / PHP Delta" value={pct(data.trailing30dFxDelta, 2)} sub="Trailing 30-Day Shift" accent="text-amber-300" />
        <StatCard label="Est. Monthly FX Cost Impact" value={php.format(data.totalProjectedFxImpact)} sub={`Weighted β: ${data.weightedBeta.toFixed(3)}`} accent="text-rose-300" />
        <StatCard label="Currency Volatility Regime" value={data.volatilityRegime} sub="Target Buffer: < 2.0%" accent="text-emerald-400" />
      </div>

      {/* 30-Day USD/PHP Sparkline */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/40 p-4">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            USD / PHP 30-Day Trajectory ({data.history.length} Sessions)
          </h3>
          <span className="text-[11px] font-mono text-slate-400">
            {data.history[0]?.date} → {data.history[data.history.length - 1]?.date}
          </span>
        </div>
        <FxSparkline points={data.history.map((h) => h.usdPhpClose)} />
      </div>

      {/* Import Elasticity Pass-Through Sensitivity Matrix */}
      <div className="rounded-lg border border-slate-800 overflow-x-auto">
        <div className="bg-slate-900/90 px-4 py-2.5 border-b border-slate-800">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            Personal Economy Sensitivity Matrix (Import Pass-Through Elasticity)
          </h3>
        </div>
        <table className="min-w-full divide-y divide-slate-800 text-xs">
          <thead className="bg-slate-900/60 text-slate-400">
            <tr>
              <th className="px-3 py-2 text-left">Expenditure Basket</th>
              <th className="px-3 py-2 text-right">Monthly Budget</th>
              <th className="px-3 py-2 text-right">Elasticity (β)</th>
              <th className="px-3 py-2 text-right">Pass-Through Rate</th>
              <th className="px-3 py-2 text-right">Projected Cost Delta</th>
              <th className="px-3 py-2 text-left">FX Transmission Channel</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70 font-mono">
            {data.baskets.map((b) => (
              <tr key={b.category} className="hover:bg-slate-900/40">
                <td className="px-3 py-2 font-sans text-slate-200">{b.category}</td>
                <td className="px-3 py-2 text-right">{php.format(b.monthlyBudget)}</td>
                <td className="px-3 py-2 text-right text-sky-300">{b.beta.toFixed(2)}</td>
                <td className="px-3 py-2 text-right text-amber-300">{pct(b.passThroughRate, 3)}</td>
                <td className="px-3 py-2 text-right text-rose-300">+{php.format(b.projectedCostDelta)}</td>
                <td className="px-3 py-2 font-sans text-slate-400">{b.transmissionChannel}</td>
              </tr>
            ))}
            <tr className="bg-slate-900/70 font-semibold">
              <td className="px-3 py-2 font-sans">Consolidated Monthly Basket Impact</td>
              <td className="px-3 py-2 text-right">{php.format(data.totalMonthlyBudget)}</td>
              <td className="px-3 py-2 text-right text-sky-300">{data.weightedBeta.toFixed(3)}</td>
              <td className="px-3 py-2 text-right text-amber-300">{pct(data.weightedPassThroughRate, 3)}</td>
              <td className="px-3 py-2 text-right text-rose-300">+{php.format(data.totalProjectedFxImpact)}</td>
              <td className="px-3 py-2 font-sans text-slate-400">Weighted Household Pass-Through</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function InflationView({
  data,
  snapshots,
}: {
  data: InflationArchiveResult;
  snapshots: MacroPeriodRecord[];
}) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="3-Mo Avg Headline CPI" value={pct(data.trailing3MonthAvg.headlineCpi, 2)} sub={`3-Mo Shift: +${pct(data.threeMonthShift.headlineCpi, 2)} pts`} />
        <StatCard label="3-Mo Avg Transport CPI" value={pct(data.trailing3MonthAvg.transportCpi, 2)} sub={`3-Mo Shift: +${pct(data.threeMonthShift.transportCpi, 2)} pts`} accent="text-rose-300" />
        <StatCard label="3-Mo Avg Core CPI" value={pct(data.trailing3MonthAvg.coreCpi, 2)} sub={`3-Mo Shift: +${pct(data.threeMonthShift.coreCpi, 2)} pts`} accent="text-amber-300" />
        <StatCard label="Blended Pacing Basket" value={pct(data.blendedOct2026, 2)} sub={`Sep: ${pct(data.blendedSep2026, 2)} (Δ +${pct(data.blendedShiftPts, 2)})`} accent="text-emerald-400" />
      </div>

      {/* Sectoral CPI Comparison */}
      <div className="rounded-lg border border-slate-800 overflow-x-auto">
        <div className="bg-slate-900/90 px-4 py-2.5 border-b border-slate-800">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            PSA Sectoral CPI Baskets (Rate Shift & Relative Change)
          </h3>
        </div>
        <table className="min-w-full divide-y divide-slate-800 text-xs">
          <thead className="bg-slate-900/60 text-slate-400">
            <tr>
              <th className="px-3 py-2 text-left">CPI Basket</th>
              <th className="px-3 py-2 text-right">Weight</th>
              <th className="px-3 py-2 text-right">Sep 2026</th>
              <th className="px-3 py-2 text-right">Oct 2026</th>
              <th className="px-3 py-2 text-right">Shift (Δ pts)</th>
              <th className="px-3 py-2 text-right">Rel. Change</th>
              <th className="px-3 py-2 text-left">Regime Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70 font-mono">
            {data.baskets.map((b) => (
              <tr key={b.category} className="hover:bg-slate-900/40">
                <td className="px-3 py-2 font-sans text-slate-200">{b.category}</td>
                <td className="px-3 py-2 text-right">{pct(b.weight, 0)}</td>
                <td className="px-3 py-2 text-right">{pct(b.sep2026Rate, 2)}</td>
                <td className="px-3 py-2 text-right font-semibold">{pct(b.oct2026Rate, 2)}</td>
                <td className={`px-3 py-2 text-right ${b.rateShiftPts >= 0 ? 'text-rose-300' : 'text-emerald-300'}`}>
                  {b.rateShiftPts >= 0 ? '+' : ''}{pct(b.rateShiftPts, 2)}
                </td>
                <td className="px-3 py-2 text-right text-amber-300">
                  {b.relativeChange >= 0 ? '+' : ''}{pct(b.relativeChange, 1)}
                </td>
                <td className="px-3 py-2 font-sans text-slate-400">{b.regimeStatus}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Saved PSA Monthly Snapshots */}
      <div className="rounded-lg border border-slate-800 overflow-x-auto">
        <div className="bg-slate-900/90 px-4 py-2.5 border-b border-slate-800">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            Automated PSA Monthly Economic Metric Archive ({snapshots.length} Periods)
          </h3>
        </div>
        <table className="min-w-full divide-y divide-slate-800 text-xs">
          <thead className="bg-slate-900/60 text-slate-400">
            <tr>
              <th className="px-3 py-2 text-left">Period</th>
              <th className="px-3 py-2 text-left">Status</th>
              <th className="px-3 py-2 text-right">Headline</th>
              <th className="px-3 py-2 text-right">Food</th>
              <th className="px-3 py-2 text-right">Transport</th>
              <th className="px-3 py-2 text-right">Housing</th>
              <th className="px-3 py-2 text-right">Core</th>
              <th className="px-3 py-2 text-right">BSP Rate</th>
              <th className="px-3 py-2 text-left">Summary</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70 font-mono">
            {snapshots.map((m) => (
              <tr key={m.period} className="hover:bg-slate-900/40">
                <td className="px-3 py-2">{m.period}</td>
                <td className="px-3 py-2 font-sans text-slate-300">{m.status}</td>
                <td className="px-3 py-2 text-right">{pct(m.headlineCpi, 2)}</td>
                <td className="px-3 py-2 text-right">{pct(m.foodCpi, 2)}</td>
                <td className="px-3 py-2 text-right text-rose-300">{pct(m.transportCpi, 2)}</td>
                <td className="px-3 py-2 text-right">{pct(m.housingCpi, 2)}</td>
                <td className="px-3 py-2 text-right">{pct(m.coreCpi, 2)}</td>
                <td className="px-3 py-2 text-right text-sky-300">{pct(m.bspPolicyRate, 2)}</td>
                <td className="px-3 py-2 font-sans text-slate-400">{m.summary}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  sub,
  accent = 'text-slate-100',
}: {
  label: string;
  value: string;
  sub: string;
  accent?: string;
}) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900/60 px-3.5 py-2.5">
      <div className="text-[11px] text-slate-400">{label}</div>
      <div className={`text-base font-bold font-mono mt-0.5 ${accent}`}>{value}</div>
      <div className="text-[11px] text-slate-500 mt-0.5">{sub}</div>
    </div>
  );
}

function FxSparkline({ points }: { points: number[] }) {
  if (points.length < 2) return null;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const w = 640;
  const h = 64;
  const coords = points
    .map((p, i) => {
      const x = (i / (points.length - 1)) * w;
      const y = h - 6 - ((p - min) / span) * (h - 12);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-16 overflow-visible">
      <polyline fill="none" stroke="#34d399" strokeWidth="2" points={coords} />
    </svg>
  );
}

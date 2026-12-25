import assert from 'node:assert/strict';
import {
  MACRO_SCENARIO_PRESETS,
  SEED_BUDGET_ITEMS,
  SEED_CPI_BASKETS,
  SEED_CURRENCY_PAIRS,
  SEED_FX_HISTORY,
  SEED_IMPORT_BASKETS,
  SEED_INCOME,
  SEED_INFLATION_CONTROLS,
  SEED_MACRO_ARCHIVE,
} from '../src/data/seedData.ts';
import { computeDynamicEnvelopeEngine } from '../src/engine/envelopeEngine.ts';
import { computeForexEngine, computeInflationArchive } from '../src/engine/macroEngine.ts';

// 1. Sheet 5: Macro Forex Engine
const fx = computeForexEngine(SEED_CURRENCY_PAIRS, SEED_FX_HISTORY, SEED_IMPORT_BASKETS, 63.7915);
assert.ok(Math.abs(fx.trailing30dFxDelta - 0.008290261906) < 1e-9, '30D FX delta mismatch');
assert.ok(Math.abs(fx.totalProjectedFxImpact - 60.59692162) < 1e-4, 'Projected FX impact mismatch');
assert.equal(fx.volatilityRegime, 'STABLE BAND');

// 2. Sheet 1 Core: Dynamic 50/30/20 Envelope & Debt Brake (Combined Stress)
const env = computeDynamicEnvelopeEngine(
  { monthlyGrossSalary: SEED_INCOME.monthlyGrossSalary, isTaxExempt: SEED_INCOME.isTaxExempt },
  {
    scenarioId: 'combined',
    headlineCpi: SEED_INFLATION_CONTROLS.headlineCpi,
    foodCpi: SEED_INFLATION_CONTROLS.foodCpi,
    transportCpi: SEED_INFLATION_CONTROLS.transportCpi,
    coreCpi: SEED_INFLATION_CONTROLS.coreCpi,
    tier2FxShock: null,
  },
  SEED_BUDGET_ITEMS,
  fx.trailing30dFxDelta,
);

assert.equal(env.netDisposablePay, 18204.54);
assert.equal(env.sssDeduction, 819.2);
assert.equal(env.philHealthDeduction, 455.11);
assert.equal(env.totalStatutorySlashes, 1474.31);
assert.equal(env.needsShockSubtotal, 149.96);
assert.equal(env.envelopes[0].dynamicTarget, 9252.23);
assert.equal(env.envelopes[1].dynamicTarget, 5311.4);
assert.equal(env.envelopes[2].dynamicTarget, 3640.91);
assert.equal(env.totalWeeklyAusterityCap, 4204.28);
assert.equal(env.weeklyLivingCap, 3363.42);
assert.equal(env.safeDailyLivingAllowance, 308.41);
assert.ok(Math.abs(env.blendedShock - 0.08045805238) < 1e-8, 'Blended shock mismatch');

// 3. Scenario Presets (Baseline, FX Shock, Stagflation)
for (const preset of MACRO_SCENARIO_PRESETS.filter((p) => p.id !== 'combined')) {
  const s = computeDynamicEnvelopeEngine(
    { monthlyGrossSalary: SEED_INCOME.monthlyGrossSalary, isTaxExempt: true },
    {
      scenarioId: preset.id,
      headlineCpi: preset.headlineCpi,
      foodCpi: preset.foodCpi,
      transportCpi: preset.transportCpi,
      coreCpi: preset.coreCpi,
      tier2FxShock: preset.tier2FxShock,
    },
    SEED_BUDGET_ITEMS,
    fx.trailing30dFxDelta,
  );
  assert.ok(s.envelopes[0].dynamicTarget >= 9102.27, `${preset.id} Needs shield failed`);
  assert.ok(s.envelopes[1].dynamicTarget >= 1820.45, `${preset.id} 10% Wants floor breached`);
}

// 4. Sheet 10: Inflation Archive
const inf = computeInflationArchive(SEED_CPI_BASKETS, SEED_MACRO_ARCHIVE, env.blendedShock);
assert.ok(inf.trailing3MonthAvg.headlineCpi > 0.06);
assert.ok(Math.abs(inf.baskets[0].rateShiftPts - 0.006) < 1e-9);

console.log('Stage 1 Formula Verification PASSED: All Sheet 1 Core, Sheet 5, and Sheet 10 assertions matched .xlsx benchmarks.');

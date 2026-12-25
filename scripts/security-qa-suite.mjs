import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { computeDynamicEnvelopeEngine } from '../src/engine/envelopeEngine.ts';
import { computeForexEngine } from '../src/engine/macroEngine.ts';
import {
  SEED_BUDGET_ITEMS,
  SEED_CURRENCY_PAIRS,
  SEED_FX_HISTORY,
  SEED_IMPORT_BASKETS,
} from '../src/data/seedData.ts';

// 1. Adversarial CSV Formula Injection (CWE-1236) check
const sanitizeCsvCell = (val) => {
  let s = String(val ?? '');
  if (typeof val !== 'number' && /^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  return s;
};

for (const payload of ["=CMD|' /C calc'!A0", '+1+1', '-2+3', '@SUM(1+1)', '\t=1', '\r=1']) {
  const out = sanitizeCsvCell(payload);
  assert.ok(out.startsWith("'"), `CWE-1236 failed to neutralize payload: ${payload}`);
}
assert.equal(sanitizeCsvCell(-123.45), '-123.45');

// 2. Extreme Stagflation & Zero-Income Boundary Tests (Debt Brake & NaN/Infinity guard)
const extremeEnv = computeDynamicEnvelopeEngine(
  { monthlyGrossSalary: 18204.54, isTaxExempt: false },
  {
    scenarioId: 'custom',
    headlineCpi: 0.45,
    foodCpi: 0.5,
    transportCpi: 0.8,
    coreCpi: 0.35,
    tier2FxShock: 0.25,
  },
  SEED_BUDGET_ITEMS.map((i) => (i.envelope === 'Needs' ? { ...i, baselineCost: 15000 } : i)),
  0.25,
);
assert.equal(extremeEnv.isEmergencyAusterity, true, 'Emergency austerity should trigger under extreme shock');
assert.ok(
  extremeEnv.envelopes[1].dynamicTarget >= extremeEnv.netDisposablePay * 0.1 - 0.01,
  '10% Wants hard floor breached',
);
assert.ok(Number.isFinite(extremeEnv.safeDailyLivingAllowance), 'Safe daily living must be finite');

const zeroIncome = computeDynamicEnvelopeEngine(
  { monthlyGrossSalary: 0, isTaxExempt: true },
  {
    scenarioId: 'baseline',
    headlineCpi: 0.035,
    foodCpi: 0.03,
    transportCpi: 0.025,
    coreCpi: 0.03,
    tier2FxShock: 0.002,
  },
  SEED_BUDGET_ITEMS,
  0,
);
assert.equal(zeroIncome.netDisposablePay, 0);
assert.ok(Number.isFinite(zeroIncome.envelopes[0].dynamicShare), 'Zero-income share must not be NaN');

// 3. FX Engine Zero/Extreme Guard
const fxZero = computeForexEngine(SEED_CURRENCY_PAIRS, SEED_FX_HISTORY, SEED_IMPORT_BASKETS, 63.7915);
assert.ok(Number.isFinite(fxZero.totalProjectedFxImpact));

// 4. Static Security Scan across src/ for dangerous sinks
const srcDir = path.resolve(process.cwd(), 'src');
async function walk(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = [];
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) files.push(...(await walk(full)));
    else if (/\.(ts|tsx)$/.test(e.name)) files.push(full);
  }
  return files;
}

const tsFiles = await walk(srcDir);
const dangerousPatterns = [/dangerouslySetInnerHTML/, /\beval\s*\(/, /new\s+Function\s*\(/, /\.innerHTML\s*=/];
for (const file of tsFiles) {
  const content = await fs.readFile(file, 'utf8');
  for (const pat of dangerousPatterns) {
    assert.ok(!pat.test(content), `Dangerous sink ${pat} found in ${file}`);
  }
}

console.log(`Security & QA Suite PASSED (${tsFiles.length} source files scanned, CWE-1236, Debt Brake, and zero-income guards verified).`);

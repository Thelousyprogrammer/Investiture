/**
 * Zero-cost PSA / Macro CPI Snapshot Updater (Option A CI/CD Script).
 *
 * 1. Queries PSA OpenSTAT PxWeb API (CPI 2018=100, All Items & Commodity Groups)
 *    and sends a structured POST query to parse latest monthly inflation if published.
 * 2. Falls back to World Bank Open Data API (annual PHL CPI) for macro verification.
 * 3. Preserves and upserts monthly snapshots in public/data/psa-cpi.json with
 *    strict bounds validation for long-term economic feasibility analysis.
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const DATA_PATH = path.resolve(process.cwd(), 'public/data/psa-cpi.json');
const PSA_OPENSTAT_CPI_URL =
  'https://openstat.psa.gov.ph/PXWeb/api/v1/en/DB/2M/PI/CPI/0012M4ACP11.px';
const WB_CPI_URL =
  'https://api.worldbank.org/v2/country/PHL/indicator/FP.CPI.TOTL.ZG?format=json&per_page=5';

async function fetchPsaOpenStatMetadata() {
  const res = await fetch(PSA_OPENSTAT_CPI_URL, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`PSA OpenSTAT HTTP ${res.status}`);
  return res.json();
}

async function fetchPsaLatestHeadlineCpi(timeVar, itemVar) {
  const latestCode = timeVar?.values?.[timeVar.values.length - 1];
  const allItemsCode = itemVar?.values?.[0];
  if (!latestCode || !allItemsCode) return null;

  const query = {
    query: [
      { code: itemVar.code, selection: { filter: 'item', values: [allItemsCode] } },
      { code: timeVar.code, selection: { filter: 'item', values: [latestCode] } },
    ],
    response: { format: 'json' },
  };

  const res = await fetch(PSA_OPENSTAT_CPI_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(query),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) return null;
  const payload = await res.json();
  const val = Number(payload?.data?.[0]?.values?.[0]);
  if (!Number.isFinite(val) || val < -50 || val > 100) return null;
  return { periodCode: String(latestCode), headlineRatePct: val };
}

async function fetchWorldBankAnnualFallback() {
  const res = await fetch(WB_CPI_URL, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`World Bank HTTP ${res.status}`);
  const json = await res.json();
  const latest = Array.isArray(json) && Array.isArray(json[1]) ? json[1].find((r) => r.value !== null) : null;
  if (!latest || !Number.isFinite(latest.value) || latest.value < -50 || latest.value > 100) return null;
  return {
    year: String(latest.date).slice(0, 10),
    annualHeadlineCpiPct: Number(latest.value.toFixed(2)),
    fetchedAt: new Date().toISOString(),
  };
}

async function main() {
  const raw = await fs.readFile(DATA_PATH, 'utf8');
  const archive = JSON.parse(raw);

  try {
    const meta = await fetchPsaOpenStatMetadata();
    if (meta && Array.isArray(meta.variables)) {
      const timeVar = meta.variables.find((v) => /year|month|period/i.test(v.text || v.code || ''));
      const itemVar = meta.variables.find((v) => /commodity|item|group/i.test(v.text || v.code || ''));
      const latestCode = timeVar?.values?.[timeVar.values.length - 1];
      const latestLabel = timeVar?.valueTexts?.[timeVar.valueTexts.length - 1];
      const parsedLatest = await fetchPsaLatestHeadlineCpi(timeVar, itemVar).catch(() => null);

      archive.psaOpenStatStatus = {
        reachable: true,
        table: String(meta.title ?? 'PSA CPI (2018=100)').slice(0, 120),
        latestAvailablePeriod: String(latestLabel ?? latestCode ?? 'unknown').slice(0, 40),
        parsedLatest,
        checkedAt: new Date().toISOString(),
      };
    }
  } catch (err) {
    archive.psaOpenStatStatus = {
      reachable: false,
      note: `PSA OpenSTAT unreachable (${err.message}); preserved existing snapshots`,
      checkedAt: new Date().toISOString(),
    };
  }

  try {
    const wb = await fetchWorldBankAnnualFallback();
    if (wb) archive.worldBankAnnualFallback = wb;
  } catch (err) {
    console.warn('World Bank API fetch skipped:', err.message);
  }

  archive.lastChecked = new Date().toISOString();
  await fs.writeFile(DATA_PATH, JSON.stringify(archive, null, 2) + '\n', 'utf8');
  console.log(`Updated ${DATA_PATH} (${archive.snapshots.length} PSA monthly snapshots preserved).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

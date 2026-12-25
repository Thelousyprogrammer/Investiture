import { SEED_MACRO_ARCHIVE } from '../data/seedData';
import type { MacroPeriodRecord } from '../types/budget';

export interface PsaCpiArchivePayload {
  source: string;
  lastUpdated: string;
  snapshots: MacroPeriodRecord[];
}

function isBoundedRate(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val >= -0.5 && val <= 1.0;
}

function isValidSnapshot(item: unknown): item is MacroPeriodRecord {
  if (typeof item !== 'object' || item === null) return false;
  const s = item as Record<string, unknown>;
  return (
    typeof s.period === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(s.period) &&
    typeof s.status === 'string' &&
    typeof s.summary === 'string' &&
    isBoundedRate(s.headlineCpi) &&
    isBoundedRate(s.foodCpi) &&
    isBoundedRate(s.transportCpi) &&
    isBoundedRate(s.housingCpi) &&
    isBoundedRate(s.coreCpi) &&
    isBoundedRate(s.bspPolicyRate)
  );
}

/**
 * Loads the static CI/CD-maintained PSA CPI snapshot file (/data/psa-cpi.json),
 * validates every snapshot's schema and numeric bounds, and falls back cleanly
 * to the bundled seed archive if offline or tampered.
 */
export async function loadPsaCpiArchive(): Promise<PsaCpiArchivePayload> {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}data/psa-cpi.json`, { signal: AbortSignal.timeout(3000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as Partial<PsaCpiArchivePayload>;
    if (!Array.isArray(data.snapshots)) throw new Error('Invalid snapshots array');

    const validSnapshots = data.snapshots.filter(isValidSnapshot);
    if (validSnapshots.length === 0) throw new Error('No valid snapshots');

    return {
      source: typeof data.source === 'string' ? data.source : 'PSA Archive',
      lastUpdated: typeof data.lastUpdated === 'string' ? data.lastUpdated : new Date().toISOString(),
      snapshots: validSnapshots,
    };
  } catch {
    return {
      source: 'Bundled Seed Archive',
      lastUpdated: '2026-11-05T09:00:00+08:00',
      snapshots: SEED_MACRO_ARCHIVE,
    };
  }
}

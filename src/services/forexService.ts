import { SEED_CURRENCY_PAIRS } from '../data/seedData';
import type { CurrencyPair } from '../types/budget';

export interface LiveFxSnapshot {
  source: 'live-api' | 'offline-seed';
  updatedAt: string;
  pairs: CurrencyPair[];
}

function isSaneRate(rate: unknown): rate is number {
  return typeof rate === 'number' && Number.isFinite(rate) && rate > 0 && rate < 100_000;
}

/**
 * Fetches zero-cost, keyless open-source FX cross rates against PHP.
 * Validates response schema and numeric bounds; falls back cleanly to
 * the spreadsheet's seeded spot rates if offline or malformed.
 */
export async function fetchLivePhpCrossRates(): Promise<LiveFxSnapshot> {
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/PHP', {
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as {
      result?: string;
      time_last_update_utc?: string;
      rates?: Record<string, unknown>;
    };

    if (
      typeof data !== 'object' ||
      data === null ||
      data.result !== 'success' ||
      typeof data.rates !== 'object' ||
      data.rates === null
    ) {
      throw new Error('Malformed FX response');
    }

    const r = data.rates;
    const toPhp = (code: string, fallback: number): number => {
      if (!Object.prototype.hasOwnProperty.call(r, code)) return fallback;
      const raw = r[code];
      if (!isSaneRate(raw)) return fallback;
      const converted = Number((1 / raw).toFixed(6));
      return isSaneRate(converted) ? converted : fallback;
    };

    const pairs: CurrencyPair[] = SEED_CURRENCY_PAIRS.map((seed) => {
      const code = seed.pair.split(' / ')[0];
      const liveSpot = toPhp(code, seed.spotPhp);
      const dailyChange = Number((liveSpot - seed.spotPhp).toFixed(6));
      const dailyPctChange = seed.spotPhp > 0 ? dailyChange / seed.spotPhp : 0;
      return {
        ...seed,
        spotPhp: liveSpot,
        dailyChange,
        dailyPctChange,
      };
    });

    return {
      source: 'live-api',
      updatedAt:
        typeof data.time_last_update_utc === 'string'
          ? data.time_last_update_utc.slice(0, 64)
          : new Date().toISOString(),
      pairs,
    };
  } catch {
    return {
      source: 'offline-seed',
      updatedAt: 'Seeded Spreadsheet Snapshot (Nov 2026)',
      pairs: SEED_CURRENCY_PAIRS,
    };
  }
}

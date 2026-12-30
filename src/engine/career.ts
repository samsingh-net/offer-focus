import type { FactorKey } from './types';
import { FACTOR_KEYS } from './types';

/**
 * Career value score.
 *
 * The score uses only two things, both typed in by you:
 *   - your 1-5 rating of each factor for each offer
 *   - your weight for each factor
 *
 *   score = sum over factors of ( weight share x (rating - 1) / 4 ) x 100
 *
 * so all 1s score 0 and all 5s score 100. Offer Focus holds no opinions or data
 * about any employer. If a factor that carries weight is not rated, there is no
 * score at all rather than a guessed one.
 */

export interface CareerPart {
  key: FactorKey;
  /** This factor's share of the total weight, 0 to 1. */
  share: number;
  /** Your rating, 1 to 5 (0 = not rated). */
  rating: number;
  /** Points this factor adds to the score (0 to 100 x share). */
  points: number;
}

export interface CareerScore {
  /** 0 to 100, or null when it cannot be computed honestly. */
  score: number | null;
  parts: CareerPart[];
  /** Weighted factors that still need a rating. */
  missing: FactorKey[];
}

export function weightShares(weights: Record<FactorKey, number>): Record<FactorKey, number> {
  const clean = (w: number) => (Number.isFinite(w) && w > 0 ? w : 0);
  const total = FACTOR_KEYS.reduce((a, k) => a + clean(weights[k]), 0);
  const out = {} as Record<FactorKey, number>;
  for (const k of FACTOR_KEYS) out[k] = total > 0 ? clean(weights[k]) / total : 0;
  return out;
}

export function careerScore(
  ratings: Record<FactorKey, number>,
  weights: Record<FactorKey, number>,
): CareerScore {
  const shares = weightShares(weights);
  const totalShare = FACTOR_KEYS.reduce((a, k) => a + shares[k], 0);
  const parts: CareerPart[] = [];
  const missing: FactorKey[] = [];
  for (const key of FACTOR_KEYS) {
    const raw = ratings[key];
    const rating = Number.isFinite(raw) && raw >= 1 && raw <= 5 ? raw : 0;
    const share = shares[key];
    if (share > 0 && rating === 0) missing.push(key);
    const points = rating === 0 ? 0 : share * ((rating - 1) / 4) * 100;
    parts.push({ key, share, rating, points });
  }
  const computable = totalShare > 0 && missing.length === 0;
  return {
    score: computable ? parts.reduce((a, p) => a + p.points, 0) : null,
    parts,
    missing,
  };
}

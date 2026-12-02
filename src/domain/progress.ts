/** Progress rules as pure functions. Stars only ever go up. */

export const MAX_STARS_PER_TOPIC = 3;

export type BestStars = Record<string, number>;

export type Badge = 'none' | 'bronze' | 'silver' | 'gold';

export function recordStars(best: BestStars, topicId: string, stars: number): BestStars {
  return { ...best, [topicId]: Math.max(stars, best[topicId] ?? 0) };
}

export function totalStars(best: BestStars): number {
  return Object.values(best).reduce((sum, value) => sum + value, 0);
}

export function maxStars(topicCount: number): number {
  return topicCount * MAX_STARS_PER_TOPIC;
}

export function badgeFor(best: BestStars, topicCount: number): Badge {
  const max = maxStars(topicCount);
  if (max === 0) return 'none';
  const fraction = totalStars(best) / max;
  if (fraction >= 0.9) return 'gold';
  if (fraction >= 0.5) return 'silver';
  if (fraction >= 0.2) return 'bronze';
  return 'none';
}

export const BADGE_ICON: Record<Badge, string> = {
  none: '🌱',
  bronze: '🥉',
  silver: '🥈',
  gold: '🥇',
};

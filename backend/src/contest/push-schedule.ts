export type ContestPushKind = 'reminder' | 'published';

export function dueContestPush(scheduledAt: Date, now: Date): ContestPushKind | null {
  const remaining = scheduledAt.getTime() - now.getTime();
  if (remaining > 9 * 60_000 && remaining <= 10 * 60_000) return 'reminder';
  if (remaining <= 0 && remaining > -60_000) return 'published';
  return null;
}

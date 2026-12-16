export type CircleDetailTab = 'cycle' | 'members' | 'report' | 'settings';

const lastTabByCircle = new Map<string, CircleDetailTab>();

export function rememberCircleTab(circleId: string, tab: CircleDetailTab): void {
  if (!circleId) return;
  lastTabByCircle.set(circleId, tab);
}

export function getRememberedCircleTab(circleId: string, isAdmin: boolean): CircleDetailTab {
  const saved = lastTabByCircle.get(circleId);
  if ((saved === 'settings' || saved === 'report') && !isAdmin) return 'cycle';
  return saved ?? 'cycle';
}

export function clearAllCircleTabMemory(): void {
  lastTabByCircle.clear();
}


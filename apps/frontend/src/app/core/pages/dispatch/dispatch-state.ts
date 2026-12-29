const key = 'fleet-manager.dispatch';

interface DispatchState {
  airline: string;
  network: string;
  base: string;
  routeId: string;
  query: string;
  typeId?: string;
  airframeId: string;
  expanded: boolean;
}

function isDispatchState(saved: unknown): saved is DispatchState {
  if (!saved || typeof saved !== 'object') return false;

  const state = saved as Partial<DispatchState>;
  return (
    typeof state.airline === 'string' &&
    typeof state.network === 'string' &&
    typeof state.base === 'string' &&
    typeof state.routeId === 'string' &&
    typeof state.query === 'string' &&
    (state.typeId === undefined || typeof state.typeId === 'string') &&
    typeof state.airframeId === 'string' &&
    typeof state.expanded === 'boolean'
  );
}

export function readDispatch(): DispatchState | undefined {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
    return isDispatchState(saved) ? saved : undefined;
  } catch {
    // Invalid or unavailable storage must not block route selection.
    return undefined;
  }
}

export function saveDispatch(state: DispatchState): void {
  try {
    if (
      state.expanded &&
      !state.airline &&
      !state.network &&
      !state.base &&
      !state.query &&
      !state.routeId &&
      !state.typeId &&
      !state.airframeId
    )
      localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(state));
  } catch {
    // The form remains usable when the webview blocks storage.
  }
}

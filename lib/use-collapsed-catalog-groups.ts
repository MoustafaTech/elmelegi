"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function read(key: string) {
  try { return window.sessionStorage.getItem(key) ?? "[]"; }
  catch { return "[]"; }
}
function write(key: string, groups: string[]) {
  try {
    if (groups.length) window.sessionStorage.setItem(key, JSON.stringify(groups));
    else window.sessionStorage.removeItem(key);
  } catch { /* Folding sections still works where session storage is available. */ }
  listeners.forEach(listener => listener());
}

/** Keep section choices when a customer opens a product and returns. */
export function useCollapsedCatalogGroups(storageKey: string) {
  const json = useSyncExternalStore(subscribe, () => read(storageKey), () => "[]");
  const collapsedGroups = useMemo(() => JSON.parse(json) as string[], [json]);
  const toggleGroup = useCallback((key: string) => {
    write(storageKey, collapsedGroups.includes(key) ? collapsedGroups.filter(item => item !== key) : [...collapsedGroups, key]);
  }, [collapsedGroups, storageKey]);
  return { collapsedGroups, toggleGroup };
}

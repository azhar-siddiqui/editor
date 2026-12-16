import { useEffect } from "react";

import {
  parsePreferences,
  serializePreferences,
  type TablePreferences,
} from "@/lib/data-table/serialize";
import { useDataTableStore, type SessionTableState } from "@/lib/data-table/store";
import { readPreference, writePreference } from "@/lib/tauri/preferences";

const SAVE_DELAY_MS = 300;

const storageKey = (id: string) => `data-table:${id}`;

/** The keys of session state that are layout preferences (saved between launches). */
const PREFERENCE_KEYS = [
  "columnVisibility",
  "columnOrder",
  "columnSizing",
  "columnPinning",
  "density",
] as const;

function toPreferences(id: string, defaults: SessionTableState): TablePreferences {
  const store = useDataTableStore.getState();
  const state = { ...defaults, ...store.tables[id] };
  const views = store.views[id];
  return {
    columnVisibility: state.columnVisibility,
    columnOrder: state.columnOrder,
    columnSizing: state.columnSizing,
    columnPinning: state.columnPinning,
    density: state.density,
    pageSize: state.pagination.pageSize,
    views: views?.views ?? [],
    defaultViewId: views?.defaultViewId,
  };
}

/** Puts loaded preferences into the session, without overriding anything changed this session. */
function hydrate(id: string, preferences: TablePreferences) {
  const store = useDataTableStore.getState();
  const session = store.tables[id] ?? {};
  const patch: Partial<SessionTableState> = {};

  for (const key of PREFERENCE_KEYS) {
    if (session[key] === undefined) Object.assign(patch, { [key]: preferences[key] });
  }
  if (session.pagination === undefined && preferences.pageSize) {
    patch.pagination = { pageIndex: 0, pageSize: preferences.pageSize };
  }

  // The default view opens the table, unless the user already narrowed it this session.
  const defaultView = preferences.views.find((view) => view.id === preferences.defaultViewId);
  const untouched =
    session.filters === undefined &&
    session.sorting === undefined &&
    session.globalFilter === undefined;
  if (defaultView && untouched) Object.assign(patch, defaultView.state);

  store.patchTableState(id, patch);
  store.setViews(id, () => ({
    views: preferences.views,
    defaultViewId: preferences.defaultViewId,
    activeViewId: defaultView && untouched ? defaultView.id : undefined,
  }));
}

/**
 * Loads a table's saved layout and views once per session, then saves changes (debounced, and
 * flushed when the table unmounts). Data, filters outside views and selection are never saved.
 */
export function useTablePersistence(
  id: string,
  columnIds: readonly string[],
  defaults: SessionTableState,
  enabled: boolean,
) {
  const hydrated = useDataTableStore((store) => store.hydrated[id] === true);
  const columnKey = columnIds.join("|");

  useEffect(() => {
    if (!enabled || hydrated) return;
    let cancelled = false;
    // Hydrate once per table per session, even when several loads race (remounts, StrictMode):
    // a second pass would see the first one's view as user changes.
    const settle = (preferences: TablePreferences | null) => {
      const store = useDataTableStore.getState();
      if (cancelled || store.hydrated[id]) return;
      if (preferences) hydrate(id, preferences);
      store.markHydrated(id);
    };
    readPreference<unknown>(storageKey(id))
      .then((raw) => settle(parsePreferences(raw, columnKey.split("|"))))
      .catch((error: unknown) => {
        console.warn(`Couldn't load preferences for "${id}"`, error);
        settle(null);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, hydrated, id, columnKey]);

  useEffect(() => {
    if (!enabled || !hydrated) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const save = () => {
      timer = undefined;
      writePreference(storageKey(id), serializePreferences(toPreferences(id, defaults))).catch(
        (error: unknown) => console.warn(`Couldn't save preferences for "${id}"`, error),
      );
    };
    const unsubscribe = useDataTableStore.subscribe((store, previous) => {
      if (store.tables[id] === previous.tables[id] && store.views[id] === previous.views[id])
        return;
      clearTimeout(timer);
      timer = setTimeout(save, SAVE_DELAY_MS);
    });
    return () => {
      unsubscribe();
      if (timer !== undefined) {
        clearTimeout(timer);
        save();
      }
    };
  }, [enabled, hydrated, id, defaults]);

  return hydrated || !enabled;
}

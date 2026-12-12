'use client';

import { useEffect, useLayoutEffect, useState } from 'react';
import { columnSize, type ColumnInfo, type ColumnSize } from './data-table-columns.js';
import { orderedTableColumns } from './data-table-order.js';

type Column = ColumnInfo & ColumnSize;
type Preferences = {
  columnOrder: readonly string[];
  hiddenColumnIds: ReadonlySet<string>;
  columnWidths: ReadonlyMap<string, number>;
};

function defaults(): Preferences {
  return { columnOrder: [], hiddenColumnIds: new Set(), columnWidths: new Map() };
}

function decode(columns: readonly Column[], json: string): Preferences {
  const data = JSON.parse(json);
  if (data?.version !== 1) return defaults();
  const order = Array.isArray(data.order) ? data.order : [];
  const ordered = orderedTableColumns(columns, order);
  const hidden = new Set(Array.isArray(data.hidden) ? data.hidden : []);
  const visible = ordered.filter(column => column.rowHeader || !hidden.has(column.id));
  const hiddenColumnIds = new Set<string>();
  const columnWidths = new Map<string, number>();
  for (const column of ordered) {
    if (!column.rowHeader && hidden.has(column.id) && (visible.length || column !== ordered[0])) {
      hiddenColumnIds.add(column.id);
    }
    const width = data.widths?.[column.id];
    if (Number.isFinite(width) && width > 0) columnWidths.set(column.id, columnSize(column, width).width);
  }
  return { columnOrder: ordered.filter(column => !column.pinned).map(column => column.id), hiddenColumnIds, columnWidths };
}

const useClientLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** Share one layout between DataTable and its column settings. Omit storageKey for in-memory state. */
export function useDataTableColumns(columns: readonly Column[], storageKey?: string) {
  const [layout, setLayout] = useState(defaults);
  const [storageError, setStorageError] = useState(false);
  const [editedKey, setEditedKey] = useState<string>();
  useClientLayoutEffect(() => {
    setEditedKey(undefined);
    setStorageError(false);
    let json: string | null = null;
    try {
      if (storageKey) json = window.localStorage.getItem(storageKey);
    } catch {
      setStorageError(true);
    }
    try {
      setLayout(json ? decode(columns, json) : defaults());
    } catch {
      setLayout(defaults());
    }
    // Reload only when switching tables. Consumers may recreate the column array on every render.
  }, [storageKey]);

  useEffect(() => {
    if (!storageKey || editedKey !== storageKey) return;
    try {
      const { columnOrder, hiddenColumnIds, columnWidths } = layout;
      if (!columnOrder.length && !hiddenColumnIds.size && !columnWidths.size) {
        window.localStorage.removeItem(storageKey);
      } else {
        window.localStorage.setItem(storageKey, JSON.stringify({
          version: 1, order: columnOrder, hidden: [...hiddenColumnIds], widths: Object.fromEntries(columnWidths),
        }));
      }
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }, [layout, editedKey, storageKey]);

  function update(patch: Partial<Preferences>) {
    setLayout(current => ({ ...current, ...patch }));
    setEditedKey(storageKey);
  }
  const shared = {
    columnOrder: layout.columnOrder,
    onColumnOrderChange: (columnOrder: readonly string[]) => update({ columnOrder }),
    hiddenColumnIds: layout.hiddenColumnIds,
  };
  return {
    snapshot: { version: 1, order: layout.columnOrder, hidden: [...layout.hiddenColumnIds], widths: Object.fromEntries(layout.columnWidths) },
    restore: (snapshot: unknown) => update(decode(columns, JSON.stringify(snapshot ?? null))),
    tableProps: {
      ...shared, columnWidths: layout.columnWidths,
      onColumnWidthsChange: (columnWidths: ReadonlyMap<string, number>) => update({ columnWidths }),
    },
    settingsProps: {
      ...shared, onHiddenColumnIdsChange: (hiddenColumnIds: ReadonlySet<string>) => update({ hiddenColumnIds }),
      onReset: () => update(defaults()),
    },
    storageError,
  };
}

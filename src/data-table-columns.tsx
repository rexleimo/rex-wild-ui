'use client';
import { useLocale } from './locale.js';

import { useRef } from 'react';
import { Button } from './button.js';
import { Popover } from './popover.js';
import { Checkbox } from './selection.js';
import { orderedTableColumns, useColumnMove, type ColumnOrderProps } from './data-table-order.js';

export type ColumnInfo = { id: string; header: string; rowHeader?: boolean; pinned?: 'left' | 'right' };

export function visibleTableColumns<T extends ColumnInfo>(columns: readonly T[], hidden?: ReadonlySet<string>) {
  if (!hidden?.size) return columns;
  const visible = columns.filter(column => column.rowHeader || !hidden.has(column.id));
  return visible.length ? visible : columns.slice(0, 1);
}

export interface DataTableColumnSettingsProps extends ColumnOrderProps {
  columns: readonly ColumnInfo[];
  hiddenColumnIds: ReadonlySet<string>;
  onHiddenColumnIdsChange: (ids: ReadonlySet<string>) => void;
  onReset?: () => void;
  labels?: { title?: string; reset?: string; close?: string; pinned?: string; move?: (header: string) => string };
}

export function DataTableColumnSettings({
  columns, columnOrder, onColumnOrderChange, hiddenColumnIds, onHiddenColumnIdsChange, onReset, labels,
}: DataTableColumnSettingsProps) {
  if (useLocale() === 'zh-CN') labels = {
    title: '列配置', pinned: '固定', reset: '恢复默认', close: '完成',
    move: header => '移动' + header + '列，拖动或按上下方向键', ...labels,
  };
  const title = labels?.title ?? 'Columns';
  const ordered = orderedTableColumns(columns, columnOrder);
  const reorder = useColumnMove(ordered, onColumnOrderChange, true);
  const shown = new Set(visibleTableColumns(ordered, hiddenColumnIds).map(column => column.id));
  return <Popover.Root>
    <Popover.Trigger render={<Button size="sm" variant="secondary" />}>{title}</Popover.Trigger>
    <Popover.Content align="end" className="rw-column-settings">
      <div className="rw-column-settings-title">
        <Popover.Title>{title}</Popover.Title>
        <span>{shown.size} / {columns.length}</span>
      </div>
      <div className="rw-column-settings-list">
        {ordered.map(column => {
          const checked = shown.has(column.id);
          const handle = reorder.handle(column);
          const label = labels?.move?.(column.header) ?? `Move ${column.header} by dragging or using ↑ ↓`;
          return <div key={column.id} className="rw-column-option" {...reorder.item(column)}>
            <Checkbox label={column.header} checked={checked}
              disabled={column.rowHeader || (checked && shown.size === 1)}
              onChange={event => {
                const next = new Set(hiddenColumnIds);
                for (const id of shown) next.delete(id);
                if (event.currentTarget.checked) next.delete(column.id);
                else next.add(column.id);
                onHiddenColumnIdsChange(next);
              }} />
            {handle && <button type="button" className="rw-column-grip" {...handle} title={label}
              aria-label={label} aria-keyshortcuts="ArrowUp ArrowDown Home End"
              onKeyDown={event => {
                const ids = reorder.movable;
                const index = ids.indexOf(column.id);
                let to: number;
                switch (event.key) {
                  case 'ArrowUp': to = index - 1; break;
                  case 'ArrowDown': to = index + 1; break;
                  case 'Home': to = 0; break;
                  case 'End': to = ids.length - 1; break;
                  default: return;
                }
                event.preventDefault();
                if (!ids[to]) return;
                const grip = event.currentTarget;
                reorder.move(column.id, ids[to]);
                requestAnimationFrame(() => {
                  grip.focus({ preventScroll: true });
                  grip.scrollIntoView({ block: 'nearest' });
                });
              }}>
              <svg width="12" height="16" viewBox="0 0 12 16" fill="currentColor" aria-hidden="true">
                <circle cx="3" cy="3" r="1.5"/><circle cx="9" cy="3" r="1.5"/>
                <circle cx="3" cy="8" r="1.5"/><circle cx="9" cy="8" r="1.5"/>
                <circle cx="3" cy="13" r="1.5"/><circle cx="9" cy="13" r="1.5"/>
              </svg>
            </button>}
            {onColumnOrderChange && column.pinned && <small>{labels?.pinned ?? 'Pinned'}</small>}
          </div>;
        })}
      </div>
      <div className="rw-column-settings-actions">
        {onReset && <Button size="sm" variant="quiet" onClick={onReset}>{labels?.reset ?? 'Reset'}</Button>}
        <Popover.Close render={<Button size="sm" />}>{labels?.close ?? 'Done'}</Popover.Close>
      </div>
    </Popover.Content>
  </Popover.Root>;
}

export type ColumnSize = { width?: number; minWidth?: number; maxWidth?: number };

function pixels(value: number | undefined, fallback: number) {
  return value !== undefined && Number.isFinite(value) ? Math.max(1, value) : fallback;
}

export function columnSize(column: ColumnSize, override?: number) {
  const initial = pixels(column.width, 144);
  const min = pixels(column.minWidth, Math.min(64, initial));
  const max = Math.max(min, pixels(column.maxWidth, Math.max(1600, initial)));
  const width = Math.min(max, Math.max(min, pixels(override, initial)));
  return { width, min, max };
}

type ResizeHandleProps = {
  label: string;
  width: number;
  min: number;
  max: number;
  fromLeft: boolean;
  onResize: (width: number | undefined) => void;
};

export function ColumnResizeHandle({ label, width, min, max, fromLeft, onResize }: ResizeHandleProps) {
  const drag = useRef<{ id: number; start: number; width: number } | null>(null);
  const direction = fromLeft ? -1 : 1;
  function resize(value: number) {
    const next = Math.max(min, Math.min(max, Math.round(value)));
    if (next !== width) onResize(next);
  }
  return <span className="rw-column-resize" role="separator" tabIndex={0}
    aria-label={label} aria-orientation="vertical" aria-valuemin={min} aria-valuemax={max}
    aria-valuenow={width} aria-valuetext={`${width} px`} data-from-left={fromLeft || undefined}
    onPointerDown={event => {
      if (event.button !== 0 || drag.current) return;
      event.preventDefault();
      event.currentTarget.focus({ preventScroll: true });
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = { id: event.pointerId, start: event.clientX, width };
    }}
    onPointerMove={event => {
      const start = drag.current;
      if (start?.id === event.pointerId) resize(start.width + direction * (event.clientX - start.start));
    }}
    onPointerCancel={event => {
      if (drag.current?.id === event.pointerId) onResize(drag.current.width);
    }}
    onLostPointerCapture={event => {
      if (drag.current?.id === event.pointerId) drag.current = null;
    }}
    onDoubleClick={() => onResize(undefined)}
    onKeyDown={event => {
      const step = (event.shiftKey ? 32 : 8) * direction;
      switch (event.key) {
        case 'ArrowLeft': resize(width - step); break;
        case 'ArrowRight': resize(width + step); break;
        case 'Home': resize(min); break;
        case 'End': resize(max); break;
        case 'Enter': onResize(undefined); break;
        case 'Escape':
          if (!drag.current) return;
          onResize(drag.current.width);
          event.currentTarget.releasePointerCapture(drag.current.id);
          drag.current = null;
          break;
        default: return;
      }
      event.preventDefault();
    }} />;
}

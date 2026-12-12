'use client';

import { useLocale } from './locale.js';
import { useDensity } from './theme.js';
import { Fragment, useMemo, forwardRef, useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ComponentPropsWithoutRef, type MouseEvent, type ReactNode, type Ref } from 'react';
import { Button } from './button.js';
import { Empty } from './feedback.js';
import { ColumnResizeHandle, columnSize, visibleTableColumns } from './data-table-columns.js';
import { EditableCell } from './data-table-edit.js';
import { VirtualRows } from './data-table-virtual.js';
import { orderedTableColumns, useColumnMove, type ColumnOrderProps } from './data-table-order.js';
import { Checkbox } from './selection.js';
import { Skeleton, skeletonCellWidth } from './skeleton.js';
import { useCompactTable } from './data-table-responsive.js';
import { classes } from './theme.js';

export type DataTableSort = { column: string; direction: 'ascending' | 'descending' };
export type DataTableColumn<T> = {
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  editable?: boolean;
  accessorKey?: keyof T;
  sortable?: boolean;
  rowHeader?: boolean;
  mobile?: 'primary' | 'secondary' | 'hidden';
  pinned?: 'left' | 'right';
  width?: number;
  minWidth?: number;
  maxWidth?: number;
  resizable?: boolean;
};
export interface DataTableExpansion<T> {
  expandedRowKeys: readonly string[];
  onExpandChange: (keys: string[]) => void;
  renderExpandedRow: (row: T) => ReactNode;
  rowLabel?: (row: T) => string;
  columnLabel?: string;
}
export type DataTableProps<T> = Omit<ComponentPropsWithoutRef<'div'>, 'children' | 'onChange'> & ColumnOrderProps & {
  caption: string;
  columns: readonly DataTableColumn<T>[];
  hiddenColumnIds?: ReadonlySet<string>;
  columnWidths?: ReadonlyMap<string, number>;
  onColumnWidthsChange?: (widths: ReadonlyMap<string, number>) => void;
  rows: readonly T[];
  getRowId: (row: T) => string;
  onCellCommit?: (rowKey: string, columnId: string, nextValue: string) => void | Promise<void>;
  cellEditLabel?: (row: T, column: DataTableColumn<T>) => string;
  density?: 'comfortable' | 'compact';
  stickyHeader?: boolean;
  virtualized?: boolean;
  /** Zero-based rendered range, excluding the end index. Includes overscan. */
  onVirtualRangeChange?: (start: number, end: number) => void;
  expandable?: DataTableExpansion<T>;
  sort?: DataTableSort;
  onSortChange?: (sort: DataTableSort) => void;
  selection?: {
    pinned?: 'left';
    ids: ReadonlySet<string>;
    onChange: (ids: ReadonlySet<string>) => void;
    pageLabel?: string;
    rowLabel: (row: T) => string;
    disabled?: boolean;
    isRowSelectable?: (row: T) => boolean;
  };
  responsive?: 'scroll' | 'cards' | 'collapse';
  responsiveBreakpoint?: number;
  onRowClick?: (row: T) => void;
  rowActionLabel?: (row: T) => string;
  cardActions?: (row: T) => ReactNode;
  renderCard?: (row: T, fields: ReactNode) => ReactNode;
  sortLabel?: string;
  moreLabel?: string;
  /** true shows aligned skeleton rows. A custom node replaces the loading body. */
  loading?: ReactNode;
  skeletonRows?: number;
  empty?: ReactNode;
  /** Distinguish no matches from an empty data source when rows is empty. */
  filtered?: boolean;
  noMatch?: ReactNode;
  onClearFilters?: () => void;
  error?: ReactNode;
  onRetry?: () => void;
  errorVariant?: 'error' | 'forbidden';
  stateDescriptions?: Partial<Record<'empty' | 'no-match' | 'error' | 'forbidden', ReactNode>>;
  emptyAction?: ReactNode;
  stateLabels?: { loading?: string; clearFilters?: string; retry?: string };
};
function PageCheckbox({ mixed, ...props }: ComponentPropsWithoutRef<typeof Checkbox> & { mixed: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (ref.current) ref.current.indeterminate = mixed; }, [mixed]);
  return <Checkbox {...props} ref={ref} />;
}

function pinProps(side: 'left' | 'right' | undefined, index: number) {
  if (!side) return {};
  return { 'data-pinned': side, style: { [side]: `var(--rw-pin-${index}, 0px)` } };
}

function tableState(error: ReactNode, loading: ReactNode, rowCount: number, filtered: boolean) {
  if (error != null && error !== false) return 'error';
  if (loading === true) return 'skeleton';
  if (loading != null && loading !== false) return 'loading';
  if (rowCount) return 'rows';
  return filtered ? 'no-match' : 'empty';
}

const useTableLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

// Native table layout resolves widths from the whole column, including the body.
// Share the measured offsets across rows without doing work on scroll.
function observeTableLayout(table: HTMLTableElement, stickyHeader: boolean) {
  const viewport = table.parentElement!;
  const header = table.tHead!;
  const cells = Array.from(header.rows[0].cells).filter(cell => cell.dataset.pinned);
  const left = cells.filter(cell => cell.dataset.pinned === 'left');
  const right = cells.filter(cell => cell.dataset.pinned === 'right').reverse();
  function measure() {
    const headerHeight = stickyHeader ? header.getBoundingClientRect().height : 0;
    const offsets = new Map<number, number>();
    function measureSide(group: HTMLTableCellElement[]) {
      let offset = 0;
      for (const cell of group) {
        offsets.set(cell.cellIndex, offset);
        offset += cell.getBoundingClientRect().width;
      }
      return offset;
    }
    const leftWidth = measureSide(left);
    const rightWidth = measureSide(right);
    const width = viewport.clientWidth;
    for (const [index, offset] of offsets) {
      table.style.setProperty(`--rw-pin-${index}`, `${offset}px`);
    }
    // Keep the middle columns reachable even if both pinned groups fill the viewport.
    const overflow = leftWidth + rightWidth >= width;
    table.toggleAttribute('data-pin-overflow', overflow);
    viewport.style.setProperty('--rw-table-top', `${headerHeight}px`);
    viewport.style.setProperty('--rw-table-left', `${overflow ? 0 : leftWidth}px`);
    viewport.style.setProperty('--rw-table-right', `${overflow ? 0 : rightWidth}px`);
    viewport.style.setProperty('--rw-table-viewport', `${width}px`);
  }
  measure();
  const indices = cells.map(cell => cell.cellIndex);
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
  for (const element of [viewport, header, ...cells]) observer?.observe(element);
  return () => {
    observer?.disconnect();
    for (const index of indices) table.style.removeProperty(`--rw-pin-${index}`);
    table.removeAttribute('data-pin-overflow');
    for (const name of ['top', 'left', 'right', 'viewport']) viewport.style.removeProperty(`--rw-table-${name}`);
  };
}

const Table = forwardRef(function DataTable<T>({
  caption, columns, columnOrder, onColumnOrderChange, hiddenColumnIds, columnWidths, onColumnWidthsChange, rows, getRowId,
  density: overrideDensity, stickyHeader = false, expandable, sort, onSortChange, selection, onCellCommit, cellEditLabel,
  responsive = 'scroll', responsiveBreakpoint = 640, onRowClick, rowActionLabel, cardActions, renderCard,
  sortLabel, moreLabel,
  loading, skeletonRows = 6, error, empty, filtered = false, noMatch,
  onClearFilters, onRetry, errorVariant = 'error', stateLabels, stateDescriptions, emptyAction,
  virtualized, onVirtualRangeChange, className, ...props
}: DataTableProps<T>, ref: Ref<HTMLDivElement>) {
  const inherited = useDensity();
  const density = overrideDensity ?? inherited;
  const zh = useLocale() === 'zh-CN';
  sortLabel ??= zh ? '排序方式' : 'Sort by';
  moreLabel ??= zh ? '更多字段' : 'More fields';
  if (empty === undefined) empty = zh ? '暂无数据。' : 'No results.';
  if (noMatch === undefined) noMatch = zh ? '没有匹配的结果。' : 'No matching results.';
  if (zh) stateLabels = { retry: '重试', clearFilters: '清除筛选', loading: '正在加载…', ...stateLabels };
  const ordered = orderedTableColumns(columns, columnOrder);
  const reorder = useColumnMove(ordered, onColumnOrderChange, false);
  const available = visibleTableColumns(ordered, hiddenColumnIds);
  const region = useRef<HTMLDivElement | null>(null);
  const setRegion = useCallback((node: HTMLDivElement | null) => {
    region.current = node;
    if (typeof ref === 'function') ref(node);
    else if (ref) ref.current = node;
  }, [ref]);
  // VirtualRows measures native table rows. Keep its bounded window on small screens.
  const compact = useCompactTable(region, !virtualized && responsive !== 'scroll', responsiveBreakpoint);
  const cards = compact && responsive === 'cards';
  const collapse = compact && responsive === 'collapse';
  const mobileColumns = available.filter(column => column.mobile !== 'hidden');
  const primary = mobileColumns.find(column => column.mobile === 'primary')
    ?? mobileColumns.find(column => column.rowHeader) ?? mobileColumns[0] ?? available[0];
  const collapsedColumns = collapse ? mobileColumns.filter(column => column !== primary && column.mobile === 'secondary') : [];
  const visibleColumns = collapse ? [primary, ...mobileColumns.filter(column => column !== primary && column.mobile !== 'secondary')].filter(Boolean) : available;

  const leadingPin = visibleColumns.some(column => column.pinned === 'left') || selection?.pinned ? 'left' : undefined;
  const hasPins = Boolean(leadingPin || visibleColumns.some(column => column.pinned === 'right'));
  const hasSelection = Boolean(selection);
  const hasExpansion = Boolean(expandable);
  const leadingCount = Number(hasSelection) + Number(hasExpansion);
  const columnCount = Math.max(1, visibleColumns.length + leadingCount);
  const [localWidths, setLocalWidths] = useState<ReadonlyMap<string, number>>(() => new Map());
  const widths = columnWidths ?? localWidths;
  const sized = columns.some(column => column.resizable || column.width != null ||
    column.minWidth != null || column.maxWidth != null || widths.has(column.id));
  const sizes = visibleColumns.map(column => columnSize(column, widths.get(column.id)));
  const controlWidth = density === 'compact' ? 36 : 48;
  const tableWidth = leadingCount * controlWidth + sizes.reduce((sum, size) => sum + size.width, 0);
  function resizeColumn(id: string, width: number | undefined) {
    const next = new Map(widths);
    if (width === undefined) next.delete(id);
    else next.set(id, width);
    if (columnWidths === undefined) setLocalWidths(next);
    onColumnWidthsChange?.(next);
  }
  const expandProps = pinProps(leadingPin, 0);
  const checkProps = pinProps(leadingPin, Number(hasExpansion));
  const cellProps = visibleColumns.map((column, index) => pinProps(column.pinned, leadingCount + index));
  const state = tableState(error, loading, rows.length, filtered);
  const failed = state === 'error';
  const pending = state === 'loading' || state === 'skeleton';
  const message = state !== 'rows' && state !== 'skeleton';
  const windowed = virtualized && state === 'rows';
  const tableRef = useRef<HTMLTableElement>(null);
  useTableLayoutEffect(() => {
    if (tableRef.current && (hasPins || stickyHeader || message)) return observeTableLayout(tableRef.current, stickyHeader);
  }, [columns, columnOrder, hiddenColumnIds, stickyHeader, hasPins, leadingPin, hasExpansion, hasSelection, message, cards, collapse]);
  const panelIdPrefix = useId();
  const expandedRows = expandable?.expandedRowKeys;
  const isSelectable = selection?.isRowSelectable;
  // Keep the virtual row index stable when only selection or column geometry changes.
  const { entries, pageIds, rowCount, expandedKeys } = useMemo(() => {
    const expandedKeys = new Set(expandedRows);
    let rowCount = 1;
    const pageIds: string[] = [];
    const entries = (state === 'rows' ? rows : []).map(row => {
      const id = getRowId(row);
      const expanded = expandedKeys.has(id);
      const rowIndex = ++rowCount;
      if (expanded) rowCount++;
      const selectable = isSelectable?.(row) ?? true;
      if (hasSelection && selectable) pageIds.push(id);
      return { row, id, rowIndex, expanded, selectable };
    });
    return { entries, pageIds, rowCount, expandedKeys };
  }, [rows, state, getRowId, expandedRows, hasSelection, isSelectable]);
  const selected = selection?.ids;
  const count = useMemo(() => selected?.size
    ? pageIds.reduce((n, id) => n + Number(selected.has(id)), 0) : 0, [pageIds, selected]);
  const all = pageIds.length > 0 && pageIds.length === count;
  const busy = pending || props['aria-busy'] === true || props['aria-busy'] === 'true';
  function select(ids: readonly string[], checked: boolean) {
    if (!selection || selection.disabled || busy) return;
    const next = new Set(selection.ids);
    for (const id of ids) checked ? next.add(id) : next.delete(id);
    selection.onChange(next);
  }
  function renderSkeleton() {
    const count = Number.isFinite(skeletonRows) ? Math.max(1, Math.floor(skeletonRows)) : 6;
    return <tbody aria-hidden="true" className="rw-table-skeleton">
      {Array.from({ length: count }, (_, row) => <tr key={row}>
        {expandable && <td className="rw-data-table-expand" {...expandProps}><Skeleton /></td>}
        {selection && <td className="rw-data-table-check" {...checkProps}><Skeleton /></td>}
        {visibleColumns.map((column, index) => <td key={column.id} {...cellProps[index]}>
          <Skeleton style={{ inlineSize: skeletonCellWidth(row, index) }} />
        </td>)}
      </tr>)}
    </tbody>;
  }
  function renderMessage() {
    const action = failed ? onRetry : state === 'no-match' ? onClearFilters : undefined;
    const content = failed ? (error === true ? (zh ? '数据加载失败。' : 'Could not load data.') : error)
      : pending ? loading : filtered ? noMatch : empty;
    const variant = failed ? errorVariant : filtered ? 'no-match' : 'empty';
    const actions = action ? <Button size="sm" disabled={busy} onClick={() => {
      region.current?.focus({ preventScroll: true });
      action();
    }}>{failed ? stateLabels?.retry ?? 'Retry' : stateLabels?.clearFilters ?? 'Clear filters'}</Button>
      : state === 'empty' ? emptyAction : null;
    const body = <div className="rw-table-state" data-state={state}>
      {!pending && typeof content === 'string'
        ? <Empty variant={variant} title={content} description={stateDescriptions?.[variant]} actions={actions}/>
        : <><div role={failed ? 'alert' : 'status'}>{content}</div>{actions}</>}
    </div>;
    return cards ? body : <tbody><tr className="rw-table-message"><td colSpan={columnCount}>{body}</td></tr></tbody>;
  }
  const pageCheck = selection && <PageCheckbox label={selection.pageLabel ?? (zh ? '全选当前页' : 'Select this page')} checked={all}
    mixed={!all && count > 0} disabled={!pageIds.length || selection.disabled || busy || failed}
    onChange={event => select(pageIds, event.currentTarget.checked)} />;
  function rowCheck(row: T, id: string, selectable: boolean) {
    return selection && <Checkbox label={selection.rowLabel(row)} disabled={!selectable || selection.disabled || busy}
      checked={selection.ids.has(id)} onChange={event => select([id], event.currentTarget.checked)} />;
  }
  function open(row: T, event: MouseEvent<HTMLElement>) {
    if (event.defaultPrevented || busy || !onRowClick) return;
    const target = event.target as Element;
    if (target.closest('button,a,input,.rw-editable-cell,textarea,select,label,details,[contenteditable],[role="button"],[role="link"],[data-rw-ignore-row-click]')) return;
    onRowClick(row);
  }
  function fields(row: T, take: readonly DataTableColumn<T>[]) {
    return <dl className="rw-data-fields">{take.map(column =>
      <div key={column.id}><dt>{column.header}</dt><dd>{column.cell(row)}</dd></div>
    )}</dl>;
  }
  function rowAction(row: T) {
    return onRowClick && <Button variant="ghost" size="xs" disabled={busy || failed} onClick={() => onRowClick(row)}>
      {rowActionLabel?.(row) ?? (zh ? '打开详情' : 'Open details')}
    </Button>;
  }
  function sortControl(column: DataTableColumn<T>) {
    return column.sortable && onSortChange
      ? <Button size="sm" variant="quiet" disabled={busy || failed}
          aria-pressed={cards || collapsedColumns.includes(column) ? sort?.column === column.id : undefined}
          aria-label={cards || collapsedColumns.includes(column) ? sortLabel + ': ' + column.header + (sort?.column === column.id ? ' (' + (zh ? (sort.direction === 'ascending' ? '升序' : '降序') : sort.direction) + ')' : '') : undefined}
          onClick={() => onSortChange({
            column: column.id, direction: sort?.column === column.id && sort.direction === 'ascending' ? 'descending' : 'ascending',
          })}>{column.header}<span aria-hidden="true">{sort?.column === column.id ? sort.direction === 'ascending' ? ' ↑' : ' ↓' : ' ↕'}</span></Button>
      : column.header;
  }
  const cardSort = mobileColumns.filter(column => column.sortable);
  function renderRow(index: number) {
    const { row, id, rowIndex, expanded, selectable } = entries[index];
    const panelId = `${panelIdPrefix}-detail-${index}`;
    return <Fragment key={id}>
      <tr data-row-id={windowed ? id : undefined} aria-rowindex={windowed ? rowIndex : undefined}
        data-selected={selection?.ids.has(id) || undefined}
        data-clickable={Boolean(onRowClick) || undefined} onClick={onRowClick ? event => open(row, event) : undefined}>
        {expandable && <td className="rw-data-table-expand" {...expandProps}>
          <Button size="sm" variant="quiet" aria-expanded={expanded}
            aria-controls={expanded ? panelId : undefined}
            aria-label={expandable.rowLabel?.(row) ?? (zh ? '行内详情 ' + id : `Row details: ${id}`)}
            onClick={() => {
              const next = new Set(expandedKeys);
              if (expanded) next.delete(id);
              else next.add(id);
              expandable.onExpandChange([...next]);
            }}>
            <span className="rw-data-table-chevron" aria-hidden="true">▸</span>
          </Button>
        </td>}
        {selection && <td className="rw-data-table-check" {...checkProps}><Checkbox label={selection.rowLabel(row)}
          disabled={!selectable || selection.disabled || busy} checked={selection.ids.has(id)}
          onChange={e => select([id], e.currentTarget.checked)} /></td>}
        {visibleColumns.map((column, index) => {
          const content = column === primary && (onRowClick || collapsedColumns.length) ? <>
            {column.cell(row)}
            {rowAction(row)}
            {collapsedColumns.length > 0 && <details><summary>{moreLabel}</summary>{fields(row, collapsedColumns)}</details>}
          </> : column.cell(row);
          if (column.editable && onCellCommit && !busy) {
            const raw = row[column.accessorKey ?? column.id as keyof T];
            return <EditableCell key={column.id} {...cellProps[index]} rowHeader={column.rowHeader}
              value={String(raw ?? '')} numeric={typeof raw === 'number'}
              label={cellEditLabel?.(row, column) ?? (zh ? '编辑 ' + column.header + ' ' + id : `Edit ${column.header}, ${id}`)}
              onCommit={value => onCellCommit(id, column.id, value)}>{content}</EditableCell>;
          }
          return column.rowHeader
            ? <th key={column.id} scope="row" {...cellProps[index]}>{content}</th>
            : <td key={column.id} {...cellProps[index]}>{content}</td>;
        })}
      </tr>
      {expandable && expanded && <tr className="rw-data-table-expanded"
        data-detail-id={windowed ? id : undefined} aria-rowindex={windowed ? rowIndex + 1 : undefined}>
        <td colSpan={columnCount}>
          <div id={panelId} className="rw-data-table-panel">{expandable.renderExpandedRow(row)}</div>
        </td>
      </tr>}
    </Fragment>;
  }
  return <div {...props} ref={setRegion} className={classes('rw-data-table', className)}
    data-responsive={cards ? 'cards' : collapse ? 'collapse' : 'scroll'}
    data-adaptive={!virtualized && responsive !== 'scroll' || undefined}
    data-virtualized={virtualized || undefined}
    data-sized={sized || undefined} data-rw-density={density} aria-busy={busy || undefined} role="region" aria-label={props['aria-label'] ?? caption} tabIndex={props.tabIndex ?? 0}>
    {state === 'skeleton' && <span role="status" className="rw-sr-only">{stateLabels?.loading ?? 'Loading…'}</span>}
    {cards ? <>
      {(pageCheck || (cardSort.length > 0 && onSortChange)) && <div className="rw-data-card-tools">
        {pageCheck}
        {onSortChange && cardSort.length > 0 && <div role="group" aria-label={sortLabel}>{cardSort.map(column => <span key={column.id}>{sortControl(column)}</span>)}</div>}
      </div>}
      {state === 'skeleton' ? <Skeleton variant="list" rows={skeletonRows} /> : message ? renderMessage() : <ul className="rw-data-cards" role="list">
        {entries.map(({ row, id, selectable }) => <li key={id} data-selected={selection?.ids.has(id) || undefined}
          data-clickable={Boolean(onRowClick) || undefined} onClick={onRowClick ? event => open(row, event) : undefined}>
          {renderCard
            ? renderCard(row, fields(row, mobileColumns))
            : <>{primary && <div className="rw-data-card-primary">{primary.cell(row)}</div>}
              {fields(row, mobileColumns.filter(column => column !== primary))}</>}
          <div className="rw-data-card-tools">{rowCheck(row, id, selectable)}{rowAction(row)}{cardActions?.(row)}</div>
        </li>)}
      </ul>}
    </> : <>
      {onSortChange && collapsedColumns.some(column => column.sortable) && <div className="rw-data-card-tools" role="group" aria-label={sortLabel}>
        {collapsedColumns.filter(column => column.sortable).map(column => <span key={column.id}>{sortControl(column)}</span>)}
      </div>}
    <table ref={tableRef} data-sticky-header={stickyHeader || undefined} data-has-pins={hasPins || undefined}
      aria-rowcount={windowed ? rowCount : undefined}
      style={sized ? { tableLayout: 'fixed', inlineSize: tableWidth } : undefined}>
      <caption className="rw-sr-only">{caption}</caption>
      {sized && <colgroup>
        {expandable && <col style={{ width: controlWidth }} />}
        {selection && <col style={{ width: controlWidth }} />}
        {visibleColumns.map((column, index) => <col key={column.id} style={{ width: sizes[index].width }} />)}
      </colgroup>}
      <thead><tr aria-rowindex={windowed ? 1 : undefined}>
        {expandable && <th scope="col" className="rw-data-table-expand" {...expandProps}>
          <span className="rw-sr-only">{expandable.columnLabel ?? (zh ? '行内详情' : 'Row details')}</span>
        </th>}
        {selection && <th scope="col" className="rw-data-table-check" {...checkProps}>
          {pageCheck}
        </th>}
        {visibleColumns.map((column, index) => <th key={column.id} scope="col" {...cellProps[index]}
          {...reorder.item(column)} {...reorder.handle(column)}
          aria-label={column.resizable ? column.header : undefined}
          aria-sort={sort?.column === column.id ? sort.direction : undefined}>
          {sortControl(column)}
          {column.resizable && <ColumnResizeHandle label={column.header} {...sizes[index]}
            fromLeft={column.pinned === 'right'} onResize={width => resizeColumn(column.id, width)} />}
        </th>)}
      </tr></thead>
      {state === 'skeleton' ? renderSkeleton() : message ? renderMessage() : windowed
        ? <VirtualRows entries={entries} columnCount={columnCount} compact={density === 'compact'}
            renderRow={renderRow} onRangeChange={onVirtualRangeChange} />
        : <tbody>{entries.map((_, index) => renderRow(index))}</tbody>}
    </table>
    </>}
  </div>;
});
export const DataTable = Table as <T>(props: DataTableProps<T> & { ref?: Ref<HTMLDivElement> }) => ReactNode;

export type BulkActionsProps = Omit<ComponentPropsWithoutRef<'div'>, 'children'> & {
  selectedCount: number;
  hiddenCount?: number;
  onClear?: () => void;
  actions: ReactNode;
  busy?: boolean;
  selectionLabel?: (selected: number, hidden: number) => string;
  clearLabel?: string;
};
export const BulkActions = forwardRef<HTMLDivElement, BulkActionsProps>(function BulkActions({
  selectedCount, hiddenCount = 0, onClear, actions, busy = false,
  selectionLabel, clearLabel, className, ...props
}, ref) {
  const zh = useLocale() === 'zh-CN';
  clearLabel ??= zh ? '清除选择' : 'Clear selection';
  selectionLabel ??= (n, hidden) => zh ? '已选 ' + n + ' 项' + (hidden ? '，其中 ' + hidden + ' 项不在本页' : '')
    : n + ' selected' + (hidden ? ' (' + hidden + ' not on this page)' : '');
  return <div {...props} ref={ref} className={classes('rw-bulk-actions', className)}>
    <span role="status">{selectionLabel(selectedCount, hiddenCount)}</span>
    {selectedCount > 0 && <div className="rw-bulk-actions-controls">{actions}
      {onClear && <Button size="sm" variant="quiet" disabled={busy} onClick={onClear}>{clearLabel}</Button>}
    </div>}
  </div>;
});

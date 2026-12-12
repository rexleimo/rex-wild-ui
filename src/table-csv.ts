import { orderedTableColumns } from './data-table-order.js';

type Cell = string | number | boolean | null | undefined;
export interface CsvColumn<Row> {
  id: string;
  header: string;
  pinned?: 'left' | 'right';
  value: (row: Row) => Cell;
}

function escapeCell(value: Cell) {
  const raw = String(value ?? '');
  // Quoting alone does not stop spreadsheets from treating text as a formula.
  const safe = typeof value === 'string' && /^(?:\s*[=+@-]|[\t\r\n])/.test(raw) ? "'" + raw : raw;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function tableCsv<Row>(rows: readonly Row[], columns: readonly CsvColumn<Row>[], layout?: {
  columnOrder?: readonly string[];
  hiddenColumnIds?: ReadonlySet<string>;
}) {
  const visible = orderedTableColumns(columns, layout?.columnOrder).filter(c => !layout?.hiddenColumnIds?.has(c.id));
  const lines = [visible.map(c => escapeCell(c.header)).join(',')];
  for (const row of rows) lines.push(visible.map(c => escapeCell(c.value(row))).join(','));
  return '\uFEFF' + lines.join('\r\n');
}

export function downloadCsv(csv: string, filename: string) {
  const link = document.createElement('a');
  link.download = filename;
  link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  try { link.click(); } finally { setTimeout(() => URL.revokeObjectURL(link.href), 1000); }
}

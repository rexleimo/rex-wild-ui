import { useEffect, useState } from 'react';
import { AdvancedFilter, Button, SavedViews, downloadCsv, tableCsv, validFilter,
  type DataTableColumn, type DataTableSort, type DateRangeValue, type FilterField, type FilterGroup, type useDataTableColumns } from '../src';
import { validDay } from '../src/date-range';
import type { Model } from './model-admin';

export const noFilters: FilterGroup = { match: 'all', rules: [] };
const state = (m: Model) => m.online ? '运行中' : '已停用';
const latency = (m: Model) => m.online && m.requests ? m.latency : undefined;
export const filters: FilterField<Model>[] = [
  { id: 'state', label: '运行状态', type: 'enum', options: ['运行中','已停用'], read: state },
  { id: 'concurrency', label: '并发上限', type: 'range', read: m => m.concurrency },
  { id: 'requests', label: '近 24 小时请求数', type: 'range', read: m => m.requests },
  { id: 'latency', label: 'P95 延迟 (ms)', type: 'range', read: latency },
];
type Layout = ReturnType<typeof useDataTableColumns>;
type View = {
  query: string; status: string; deployment: DateRangeValue | null; advanced: FilterGroup;
  sort: DataTableSort; compact: boolean; layout: Layout['snapshot'];
};
function minute(v: unknown) {
  return typeof v === 'string' && /^\d{4}-\d\d-\d\dT([01]\d|2[0-3]):[0-5]\d$/.test(v) && validDay(v.slice(0,10));
}
function isView(data: unknown): data is View {
  const v = data as View;
  return typeof v?.query === 'string' && ['all','online','offline'].includes(v.status) &&
    (v.deployment === null || (minute(v.deployment?.start) && minute(v.deployment.end) && v.deployment.start <= v.deployment.end)) &&
    validFilter(filters, v.advanced) && ['name','family'].includes(v.sort?.column) &&
    ['ascending','descending'].includes(v.sort.direction) && typeof v.compact === 'boolean' && v.layout?.version === 1;
}

const cells: Record<string, (model: Model) => string | number | undefined> = {
  name: m => m.name, family: m => m.family, state, region: m => m.region, version: m => m.version,
  concurrency: m => m.concurrency, latency, requests: m => m.requests, updated: m => m.updated.replace('T',' '),
};

export function ModelTools({ current, apply, changeFilter, columns, page, visible, selected }: {
  current: View; apply: (next: View) => void; changeFilter: (next: FilterGroup) => void; columns: DataTableColumn<Model>[];
  page?: Model[]; visible: Model[]; selected: Model[];
}) {
  const [draft, setDraft] = useState(current.advanced);
  useEffect(() => setDraft(current.advanced), [current.advanced]);
  function exportRows(rows: Model[], scope: string) {
    const schema = columns.filter(c => Object.hasOwn(cells, c.id)).map(c => ({ ...c, value: cells[c.id] }));
    downloadCsv(tableCsv(rows, schema, { columnOrder: current.layout.order, hiddenColumnIds: new Set(current.layout.hidden) }),
      'models-' + scope + '.csv');
  }
  return <div className="model-tools">
    <details>
      <summary>高级筛选{current.advanced.rules.length ? ' · ' + current.advanced.rules.length : ''}</summary>
      <AdvancedFilter fields={filters} value={draft} onChange={setDraft}/>
      <div className="rw-tool-row">
        <Button size="sm" disabled={!validFilter(filters, draft)} onClick={() => changeFilter(draft)}>应用条件</Button>
        <Button size="sm" variant="quiet" onClick={() => { setDraft(noFilters); changeFilter(noFilters); }}>重置条件</Button>
      </div>
    </details>
    <details>
      <summary>保存视图</summary>
      <p>在本机保存已应用的筛选、排序、列配置和密度。</p>
      <SavedViews storageKey="wild-ui:model-admin:views:1" validate={isView} value={current} onApply={apply}/>
    </details>
    <details>
      <summary>导出 CSV</summary>
      <p>仅导出可见数据列，选中行包含其他页和筛选外的记录。</p>
      <div className="rw-tool-row">
        {page && <Button size="sm" variant="secondary" disabled={!page.length} onClick={() => exportRows(page, 'page')}>当前页 ({page.length})</Button>}
        <Button size="sm" variant="secondary" disabled={!selected.length} onClick={() => exportRows(selected, 'selected')}>选中行 ({selected.length})</Button>
        <Button size="sm" variant="secondary" disabled={!visible.length} onClick={() => exportRows(visible, 'filtered')}>筛选结果 ({visible.length})</Button>
      </div>
    </details>
  </div>;
}

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ModelTools, filters, noFilters } from './model-tools';
import { matchesFilter, Badge, BulkActions, Button, DataTable, DataTableColumnSettings, DateRangePicker, DescriptionList, Drawer, FilterBar, Pagination, Segmented, Skeleton, Switch, TextField, Theme, useDataTableColumns } from '../src';
import type { DataTableColumn, DataTableSort, DateRangeValue, FilterBarLabels, FilterChipItem } from '../src';
import { localMinute } from '../src/date-range';
import { useCompactTable } from '../src/data-table-responsive';
import { ModelForm, modelFieldError, regions, type ModelSettings } from './model-form';
import { ModelOverview, RequestCell } from './model-metrics';
import { ModelChat } from './model-chat';
import { pageLabels } from './pagination-preview';
import { changeLimit, type LimitState } from './model-checkpoints';
import './model-admin.css';

const timeZone = 'Asia/Shanghai';
// Keep both hourly and calendar presets useful whenever the demo is opened.
const deploymentHoursAgo = [0.2, 0.75, 3, 6, 12, 18, 30, 42, 56, 72, 96, 120, 144, 168, 192, 216, 264, 312, 384, 456, 528, 600, 696, 792];
const fixtures = [
  { id: 'atlas', name: 'Atlas Chat', family: '对话', online: true },
  { id: 'birch', name: 'Birch Embed', family: '向量', online: true },
  { id: 'cedar', name: 'Cedar Vision', family: '视觉', online: true },
  { id: 'delta', name: 'Delta Audio', family: '音频', online: true },
  { id: 'ember', name: 'Ember Code', family: '代码', online: false },
  { id: 'finch', name: 'Finch Chat', family: '对话', online: true },
  { id: 'grove', name: 'Grove Vision', family: '视觉', online: true },
  { id: 'harbor', name: 'Harbor Code', family: '代码', online: true },
  { id: 'iris', name: 'Iris Vision', family: '视觉', online: true },
  { id: 'jade', name: 'Jade Embed', family: '向量', online: true },
  { id: 'kite', name: 'Kite Audio', family: '音频', online: true },
  { id: 'lumen', name: 'Lumen Chat', family: '对话', online: true },
  { id: 'nova', name: 'Nova Chat', family: '对话', online: true },
  { id: 'oak', name: 'Oak Embed', family: '向量', online: true },
  { id: 'onyx', name: 'Onyx Code', family: '代码', online: true },
  { id: 'opal', name: 'Opal Vision', family: '视觉', online: true },
  { id: 'orbit', name: 'Orbit Chat', family: '对话', online: true },
  { id: 'peak', name: 'Peak Chat', family: '对话', online: true },
  { id: 'pine', name: 'Pine Vision', family: '视觉', online: true },
  { id: 'piper', name: 'Piper Audio', family: '音频', online: true },
  { id: 'prism', name: 'Prism Vision', family: '视觉', online: true },
  { id: 'quartz', name: 'Quartz Chat', family: '对话', online: true },
  { id: 'quill', name: 'Quill Code', family: '代码', online: true },
  { id: 'raven', name: 'Raven Code', family: '代码', online: false },
].map((model, index) => ({
  ...model,
  region: regions[index % regions.length],
  version: `v${1 + index % 3}.${index % 7}.${index % 5}`,
  concurrency: [64, 128, 32][index % 3],
  latency: 110 + (index * 73) % 420,
  requests: 12400 + (index * 8191) % 89000,
}));
export type Model = (typeof fixtures)[number] & ModelSettings & LimitState & { updated: string };
const modelId = (row: Model) => row.id;
const canSelectModel = (row: Model) => row.online;
function createModels(large: boolean): Model[] {
  const now = Date.now();
  const samples = fixtures.map((row, i) => ({
    ...row, updated: localMinute(new Date(now - deploymentHoursAgo[i] * 3600000), timeZone),
  }));
  if (!large) return samples;
  return Array.from({ length: 10_000 }, (_, i) => {
    const base = samples[i % samples.length];
    const number = String(i + 1).padStart(5, '0');
    return {
      ...base, id: `${base.id}-${number}`, name: `${number} ${base.name.split(' ')[0]}`,
      latency: 110 + (i * 73) % 420, requests: 12400 + (i * 8191) % 89000,
    };
  });
}
const familyOrder = new Intl.Collator('zh-CN');
type Panel = { mode: 'create' | 'edit' | 'details' | 'chat'; id?: string; trigger: HTMLElement };
const modelColumns = (open: (panel: Panel) => void): DataTableColumn<Model>[] => [
  { id: 'name', header: '模型', editable: true, pinned: 'left', sortable: true, rowHeader: true, width: 116, minWidth: 104, maxWidth: 320, resizable: true, cell: row => row.name },
  { id: 'family', header: '用途', editable: true, sortable: true, width: 112, minWidth: 96, resizable: true, cell: row => row.family },
  { id: 'state', header: '状态', width: 122, minWidth: 100, resizable: true, cell: row => <Badge tone={row.online ? 'success' : 'neutral'}>{row.online ? '运行中' : '已停用'}</Badge> },
  { id: 'region', header: '部署区域', editable: true, width: 156, minWidth: 116, resizable: true, cell: row => row.region },
  { id: 'version', header: '版本', editable: true, width: 110, minWidth: 84, resizable: true, cell: row => <code>{row.version}</code> },
  { id: 'concurrency', header: '并发上限', editable: true, width: 118, minWidth: 96, resizable: true, cell: row => row.concurrency },
  { id: 'latency', header: 'P95 延迟', width: 120, minWidth: 96, resizable: true, cell: row => row.online && row.requests ? `${row.latency} ms` : '—' },
  { id: 'requests', header: '近 24 小时请求数', width: 180, minWidth: 152, resizable: true, cell: row => <RequestCell row={row}/> },
  { id: 'updated', header: '最近部署', width: 156, minWidth: 132, resizable: true, cell: row =>
    <time dateTime={row.updated} title={row.updated.replace('T', ' ') + ' · ' + timeZone}>{row.updated.slice(5).replace('T', ' ')}</time> },
  { id: 'actions', header: '详情', pinned: 'right', width: 80, minWidth: 76, maxWidth: 220, resizable: true, cell: row =>
    <div className="model-row-actions">
      <Button variant="quiet" size="sm" aria-label={`查看 ${row.name}`} aria-haspopup="dialog"
        onClick={event => open({ mode: 'details', id: row.id, trigger: event.currentTarget })}>查看</Button>
      <Button variant="secondary" size="sm" aria-label={`编辑模型 ${row.name}`} aria-haspopup="dialog"
        onClick={event => open({ mode: 'edit', id: row.id, trigger: event.currentTarget })}>编辑</Button>
    </div> },
];

const statusFilters = [{value:'all',label:'全部状态'}, {value:'online',label:'仅运行中'}, {value:'offline',label:'仅已停用'}];
const labels = { ...pageLabels, navigation: '模型分页' };
const filterLabels: FilterBarLabels = {
  active: '已应用的筛选',
  clear: '清空筛选',
  remove: (label, value) => `移除 ${label}: ${value}`,
};
export function ModelAdmin({ virtual = false, large = false }: { virtual?: boolean; large?: boolean }) {
  const [models, setModels] = useState(() => createModels(virtual || large));
  const [panel, setPanel] = useState<Panel>();
  const [open, setOpen] = useState(false);
  const submitting = useRef(false);
  const [notice, setNotice] = useState('');
  const reveal = useRef<string | undefined>(undefined);
  const target = panel?.id ? models.find(model => model.id === panel.id) : undefined;
  const openPanel = useCallback((next: Panel) => {
    setPanel(next);
    setOpen(true);
    setNotice('');
  }, []);
  const columns = useMemo(() => modelColumns(openPanel).map(column => ({
    ...column, mobile: column.rowHeader ? 'primary' as const :
      ['actions', 'requests', 'updated', 'latency'].includes(column.id) ? 'hidden' as const : 'secondary' as const,
  })), [openPanel]);
  const display = (ids: readonly string[]) => (virtual || large) && ids.length > 5
    ? `${ids.length.toLocaleString('zh-CN')} 项`
    : ids.map(id => models.find(model => model.id === id)?.name).join('、');
  const [query, setQuery] = useState('');
  const [deployment, setDeployment] = useState<DateRangeValue | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(large ? 20 : 12);
  const [sort, setSort] = useState<DataTableSort>({ column: 'name', direction: 'ascending' });
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const selectedModels = useMemo(() => selected.size ? models.filter(m => selected.has(m.id)) : [], [models, selected]);
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<'ready' | 'loading' | 'empty' | 'error' | 'forbidden'>('ready');
  const denied = view === 'forbidden';
  const ready = view === 'ready';
  const loading = view === 'loading';
  const [status, setStatus] = useState('all');
  const [advanced, setAdvanced] = useState(noFilters);
  const { tableProps, settingsProps, storageError, snapshot, restore } = useDataTableColumns(columns, 'wild-ui:model-admin:columns');
  const hiddenColumns = settingsProps.hiddenColumnIds;
  const [compact, setCompact] = useState(true);
  const [expandedRowKeys, setExpandedRowKeys] = useState<string[]>([]);
  const tableRegion = useRef<HTMLDivElement>(null);
  const [autoCards, setAutoCards] = useState(large);
  const cards = useCompactTable(tableRegion, autoCards && !virtual, 640);
  const range = useRef<HTMLSpanElement>(null);
  const savedTop = useRef(0);
  function simulate(next: typeof view) {
    if (ready) savedTop.current = tableRegion.current?.scrollTop ?? 0;
    setView(next);
  }
  function jump(fraction: number) {
    const viewport = tableRegion.current;
    if (viewport) viewport.scrollTop = (viewport.scrollHeight - viewport.clientHeight) * fraction;
  }
  useLayoutEffect(() => {
    savedTop.current = 0;
    if (tableRegion.current) tableRegion.current.scrollTop = 0;
  }, [page, pageSize, query, status, sort, deployment, advanced]);
  useLayoutEffect(() => {
    const viewport = tableRegion.current;
    if (!viewport) return;
    viewport.scrollTop = ready ? savedTop.current : 0;
    // An estimated virtual height can clamp the initial jump before the first measurement.
    if (virtual && ready && viewport.scrollTop < savedTop.current - 1) {
      const frame = requestAnimationFrame(() => { viewport.scrollTop = savedTop.current; });
      return () => cancelAnimationFrame(frame);
    }
  }, [ready, virtual]);
  useEffect(() => {
    if (!loading) return;
    const timeout = setTimeout(() => setView('ready'), 1800);
    return () => clearTimeout(timeout);
  }, [loading]);
  const [result, setResult] = useState<{ submitted: string[]; succeeded: string[]; failed: string[] }>();
  const searchTerm = query.trim();
  const matchesQuery = useCallback((model: ModelSettings) => {
    const term = searchTerm.toLowerCase();
    return !term || model.name.toLowerCase().includes(term) || model.family.toLowerCase().includes(term);
  }, [searchTerm]);
  const matchesDeployment = useCallback((model: Model) =>
    !deployment || (model.updated >= deployment.start && model.updated <= deployment.end), [deployment]);
  const searched = useMemo(() => models.filter(row => matchesQuery(row) && matchesDeployment(row) && matchesFilter(row, filters, advanced)),
    [models, matchesQuery, matchesDeployment, advanced]);
  const matchesStatus = useCallback((model: ModelSettings) =>
    status === 'all' || model.online === (status === 'online'), [status]);
  const visible = useMemo(() => searched.filter(matchesStatus).sort((a, b) =>
        ((sort.column === 'family' ? familyOrder.compare(a.family, b.family) : a.name.localeCompare(b.name)) *
          (sort.direction === 'ascending' ? 1 : -1)) || a.name.localeCompare(b.name)), [searched, matchesStatus, sort]);
  const pageCount = Math.ceil(visible.length / pageSize);
  const chatModel = visible.find(model => model.online) ?? models.find(model => model.online);
  const currentPage = Math.min(page, Math.max(1, pageCount));
  const rows = virtual ? visible : visible.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const hidden = selected.size - rows.filter(row => selected.has(row.id)).length;
  useLayoutEffect(() => {
    const viewport = tableRegion.current;
    if (!reveal.current || !viewport) return;
    const index = visible.findIndex(row => row.id === reveal.current);
    const destination = Math.floor(index / pageSize) + 1;
    if (!virtual && index >= 0 && currentPage !== destination) {
      setPage(destination);
      return;
    }
    reveal.current = undefined;
    if (index < 0) return;
    if (virtual) {
      const height = viewport.querySelector('tbody tr[data-row-id]')?.getBoundingClientRect().height ?? 34;
      viewport.scrollTop = index * height - viewport.clientHeight / 2;
    } else {
      const row = viewport.querySelectorAll('.rw-data-cards > li, tbody tr:not(.rw-data-table-expanded)')[index % pageSize];
      if (row) viewport.scrollTop += row.getBoundingClientRect().top - viewport.getBoundingClientRect().top - viewport.clientHeight / 2;
    }
  }, [visible, currentPage, pageSize, virtual]);
  function updateQuery(next: string) {
    setQuery(next);
    setPage(1);
  }
  function updateStatus(next: string) {
    setStatus(next);
    setPage(1);
  }
  function updateDeployment(next: DateRangeValue | null) {
    setDeployment(next);
    setPage(1);
  }
  function clearFilters() {
    setQuery('');
    setStatus('all');
    setDeployment(null);
    setAdvanced(noFilters);
    setPage(1);
  }
  function saveModel(settings: ModelSettings) {
    const updated = localMinute(new Date(), timeZone);
    const saved: Model = {
      ...(target ?? { id: `model-${Date.now()}`, requests: 0, latency: 0 }), ...settings, updated,
      ...(target ? changeLimit(target, settings.concurrency, '表单编辑') : {}),
    };
    setModels(current => target ? current.map(item => item.id === saved.id ? saved : item) : [...current, saved]);
    if (!saved.online) setSelected(current => {
      const next = new Set(current);
      next.delete(saved.id);
      return next;
    });
    const reset = !matchesQuery(saved) || !matchesStatus(saved) || !matchesDeployment(saved) || !matchesFilter(saved, filters, advanced);
    if (reset) clearFilters();
    reveal.current = saved.id;
    setNotice(`已${target ? '更新' : '新增'}模型「${saved.name}」${reset ? '，已清除筛选以显示该模型' : ''}。`);
    setOpen(false);
  }
  function changeHiddenColumns(next: ReadonlySet<string>) {
    settingsProps.onHiddenColumnIdsChange(next);
    if (next.has(sort.column)) {
      setSort({ column: 'name', direction: 'ascending' });
      setPage(1);
    }
  }
  const activeFilters: FilterChipItem[] = [];
  if (searchTerm) {
    activeFilters.push({ key: 'query', label: '搜索', valueLabel: searchTerm, onRemove: () => updateQuery('') });
  }
  const statusFilter = statusFilters.find(option => option.value === status && option.value !== 'all');
  if (advanced.rules.length) activeFilters.push({ key: 'advanced', label: '高级筛选',
    valueLabel: (advanced.match === 'all' ? '全部满足' : '任一满足') + ' · ' + advanced.rules.length,
    onRemove: () => { setAdvanced(noFilters); setPage(1); } });
  if (statusFilter) {
    activeFilters.push({ key: 'status', label: '状态', valueLabel: statusFilter.label, onRemove: () => updateStatus('all') });
  }
  if (deployment) {
    activeFilters.push({ key: 'deployment', label: '部署时间',
      valueLabel: deployment.start.replace('T', ' ') + ' 至 ' + deployment.end.replace('T', ' '),
      onRemove: () => updateDeployment(null) });
  }
  async function commitCell(id: string, columnId: string, draft: string) {
    await new Promise(resolve => setTimeout(resolve, 180));
    const value = draft.trim();
    const column = columns.find(item => item.id === columnId);
    if (!column?.editable) throw new Error('此列只读');
    if (!value) throw new Error(`${column.header}不能为空`);
    const message = modelFieldError(columnId, value, models, id);
    if (message) throw new Error(message);
    setModels(current => current.map(model => model.id !== id ? model : columnId === 'concurrency'
      ? { ...model, ...changeLimit(model, Number(value), '行内编辑') } : { ...model, [columnId]: value }));
  }
  async function disable(ids: readonly string[], retry = false) {
    if (busy || !ids.length) return;
    setBusy(true);
    await new Promise(resolve => setTimeout(resolve, 320));
    const submitted = [...ids];
    const failed: string[] = retry ? [] : submitted.filter(id => id === 'nova');
    const succeeded = submitted.filter(id => !failed.includes(id));
    const disabledIds = new Set(succeeded);
    setModels(previous => previous.map(model => disabledIds.has(model.id) ? { ...model, online: false } : model));
    setSelected(previous => {
      const remaining = new Set(previous);
      succeeded.forEach(id => remaining.delete(id));
      return remaining;
    });
    setResult({ submitted, succeeded, failed });
    setBusy(false);
  }
  return <Theme wildness="wild" className="model-admin">
    <main className="model-admin-sheet">
      <nav className="model-admin-nav" aria-label="管理台示例">
        <a className="rw-pressable" href="#/">返回文档</a>
        <a className="rw-pressable" href="#/patterns/system">设计系统</a>
        <a className="rw-pressable" href="#/patterns/model-admin" aria-current={!virtual && !large ? 'page' : undefined}>分页</a>
        <a className="rw-pressable" href="#/patterns/model-admin/pagination" aria-current={large ? 'page' : undefined}>分页 · 10,000 条</a>
        <a className="rw-pressable" href="#/patterns/model-admin/virtual" aria-current={virtual ? 'page' : undefined}>虚拟滚动 · 10,000 条</a>
      </nav>
      <header><p className="model-admin-kicker">WORKING PATTERN / DATA ADMIN</p>
        <div className="model-admin-title">
          <h1>模型服务管理台</h1>
          <Button size="sm" aria-haspopup="dialog" disabled={!ready || busy || !chatModel}
            onClick={event => openPanel({ mode: 'chat', id: chatModel?.id, trigger: event.currentTarget })}>模型对话</Button>
        </div>
        <div className="model-admin-intro">
          <p>
            <span aria-hidden={loading}>本地模拟数据。点击指标卡筛选模型，卡片显示近 7 天趋势，图表每 2 小时汇总一次。</span>
            {loading && <Skeleton variant="text" lines={1} />}
          </p>
          <div role="group" aria-label="模拟表格状态">
            <Button size="sm" variant="secondary" disabled={busy || !ready} onClick={() => simulate('loading')}>
              {loading ? '加载中…' : '模拟加载'}
            </Button>
            <Button size="sm" variant="secondary" disabled={busy || loading || view === 'error'}
              onClick={() => simulate(ready ? 'empty' : 'ready')}>{view === 'empty' ? '恢复示例数据' : '模拟空数据'}</Button>
            <Button size="sm" variant="secondary" disabled={busy || !ready} onClick={() => simulate('error')}>模拟加载失败</Button>
            <Button size="sm" variant="secondary" disabled={busy || !ready} onClick={() => simulate('forbidden')}>模拟无权限</Button>
          </div>
        </div>
      </header>
      {!denied && <ModelOverview matches={searched} visible={visible} status={status} onStatus={updateStatus} view={view}/>}
      {ready && <ModelTools current={{ query, status, deployment, advanced, sort, compact, layout: snapshot }}
        changeFilter={next => { setAdvanced(next); setPage(1); }}
        apply={next => {
          setQuery(next.query); setStatus(next.status); setDeployment(next.deployment); setAdvanced(next.advanced);
          setSort(next.sort); setCompact(next.compact); setPage(1);
          restore(next.layout);
        }} columns={columns} page={virtual ? undefined : rows} visible={visible}
        selected={selectedModels}/>}
      <FilterBar className="model-admin-filters" aria-label="模型筛选" filters={activeFilters}
        labels={filterLabels} onClear={clearFilters} actions={<>
          <Switch label="紧凑视图" checked={compact} onChange={event => setCompact(event.currentTarget.checked)} />
          {!virtual && <Switch label="窄屏卡片" checked={autoCards} onChange={e => setAutoCards(e.currentTarget.checked)}/>}
          <Switch label="显示用途列" checked={!hiddenColumns.has('family')} onChange={event => {
            const next = new Set(hiddenColumns);
            if (event.currentTarget.checked) next.delete('family');
            else next.add('family');
            changeHiddenColumns(next);
          }}/>
          <DataTableColumnSettings columns={columns} {...settingsProps}
            onHiddenColumnIdsChange={changeHiddenColumns}
            labels={{ title: '列配置', reset: '恢复默认', close: '完成', pinned: '固定',
              move: header => `移动${header}列，拖动或按上下方向键` }} />
          <Button size="sm" disabled={busy || !ready} aria-haspopup="dialog"
            onClick={event => openPanel({ mode: 'create', trigger: event.currentTarget })}>新增模型</Button>
        </>}>
        <TextField label="筛选模型" placeholder="按名称或用途搜索" value={query}
          onChange={e => updateQuery(e.currentTarget.value)} />
        <Segmented label="模型状态" options={statusFilters} value={status} onValueChange={updateStatus} />
        <DateRangePicker label="部署时间" value={deployment} timeZone={timeZone} onValueChange={updateDeployment}/>
      </FilterBar>
      {!denied && <BulkActions selectedCount={selected.size} hiddenCount={hidden} busy={busy}
        onClear={() => setSelected(new Set())} clearLabel="清空选择"
        selectionLabel={(count, offPage) => `已选 ${count} 项${offPage ? `，其中 ${offPage} 项${virtual ? '不在筛选结果中' : '不在本页'}` : ''}`}
        actions={<Button size="sm" loading={busy} disabled={!ready} onClick={() => { void disable([...selected]); }}>批量停用</Button>} />}
      {!denied && result && <aside className="model-admin-result" aria-label="批量操作结果">
        <p role="status">本次提交：{display(result.submitted)}。{result.succeeded.length > 0 && `已停用：${display(result.succeeded)}。`}</p>
        {result.failed.length > 0 && <><p role="alert">停用失败：{display(result.failed)}。模拟服务超时。</p>
          <Button size="sm" variant="secondary" disabled={busy || !ready} onClick={() => { void disable(result.failed, true); }}>仅重试失败项</Button></>}
      </aside>}
      {!denied && notice && <div className="model-admin-notice" role="status">{notice}</div>}
      <DataTable ref={tableRegion} caption="模型服务" columns={columns} {...tableProps} rows={ready ? rows : []} getRowId={modelId} sort={sort}
        responsive={autoCards ? 'cards' : 'scroll'} sortLabel="排序"
        onRowClick={cards ? row => {
          const region = tableRegion.current;
          if (!region) return;
          const focused = document.activeElement;
          openPanel({ mode: 'details', id: row.id,
            trigger: focused instanceof HTMLButtonElement && region.contains(focused) ? focused : region });
        } : undefined}
        rowActionLabel={row => '查看 ' + row.name}
        cardActions={row => <Button size="sm" variant="secondary" disabled={busy}
          aria-label={'编辑模型 ' + row.name} onClick={event => openPanel({ mode: 'edit', id: row.id, trigger: event.currentTarget })}>编辑</Button>}
        onFocus={event => {
          // Keep the scroll window in view when starting a draft below the overview.
          if (event.target.matches('.rw-cell-input')) event.currentTarget.scrollIntoView({ block: 'nearest' });
        }}
        virtualized={virtual} onVirtualRangeChange={(start, end) => {
          if (range.current) range.current.textContent = `渲染第 ${start + 1}–${end} 条（含缓冲行）`;
        }}
        onCellCommit={commitCell} cellEditLabel={(model, column) => `编辑 ${model.name} 的${column.header}`}
        stickyHeader density={compact ? 'compact' : 'comfortable'}
        expandable={{
          expandedRowKeys, onExpandChange: next => {
            setExpandedRowKeys(next);
            if (next.length > expandedRowKeys.length) {
              requestAnimationFrame(() => tableRegion.current?.scrollIntoView({ block: 'nearest' }));
            }
          },
          columnLabel: '行内详情', rowLabel: model => `行内详情 ${model.name}`,
          renderExpandedRow: model => <div className="model-admin-row-details">
            <h2>{model.name} 服务配置</h2>
            <pre><code>{JSON.stringify({
              id: model.id, family: model.family, online: model.online, region: model.region,
              version: model.version, concurrency: model.concurrency,
            }, null, 2)}</code></pre>
          </div>,
        }}
        aria-busy={busy} onSortChange={next => { setSort(next); setPage(1); }}
        selection={{ pinned: 'left', ids: selected, onChange: setSelected, rowLabel: row => `选择 ${row.name}`,
          pageLabel: virtual ? '全选筛选结果中的运行模型' : '全选当前页', isRowSelectable: canSelectModel }}
        loading={loading} skeletonRows={virtual ? 15 : pageSize}
        stateLabels={{ loading: '正在加载模型…', clearFilters: '清除筛选条件', retry: denied ? '恢复模拟权限' : '重新加载' }}
        stateDescriptions={{
          empty: '载入本地示例，体验模型筛选、编辑和对话。',
          'no-match': '请修改搜索词、状态或部署时间，也可以清除所有筛选条件。',
          error: '模拟请求失败，重新加载会保留当前筛选和选择。',
          forbidden: '当前模拟账户没有模型读取权限。恢复权限后可继续浏览。',
        }}
        emptyAction={<Button size="sm" onClick={() => { tableRegion.current?.focus(); simulate('ready'); }}>载入示例模型</Button>}
        empty="暂无模型服务。" filtered={ready && models.length > 0 && activeFilters.length > 0}
        noMatch="没有匹配的模型。" onClearFilters={clearFilters}
        errorVariant={denied ? 'forbidden' : 'error'}
        error={denied ? '无权查看模型服务。' : view === 'error' && '暂时无法读取模型列表。'}
        onRetry={() => simulate(denied ? 'ready' : 'loading')} />
      {ready && virtual && rows.length > 0 && <div className="model-admin-window">
        <span>共 {rows.length.toLocaleString('zh-CN')} 条　<span ref={range} /></span>
        <div>
          {['首行', '中间', '末行'].map((label, i) => <Button key={label} size="sm" variant="secondary"
            onClick={() => jump(i / 2)}>{label}</Button>)}
        </div>
      </div>}
      {!virtual && (ready || view === 'empty') && <Pagination labels={labels} page={currentPage}
        total={ready ? visible.length : 0} pageSize={pageSize} pageSizeOptions={large ? undefined : [5, 10, 12, 20, 50, 100]}
        showQuickJumper onPageChange={setPage} disabled={busy || !ready}
        onPageSizeChange={(size, targetPage) => { setPageSize(size); setPage(targetPage); }}/>}
      {cards ? <p className="model-admin-kicker">点击卡片或用键盘选择「查看」打开详情。关闭「窄屏卡片」可返回表格。</p>
      : <p className="model-admin-kicker">双击单元格或点击铅笔编辑，回车或失焦保存，Esc 取消。刷新后恢复演示数据。<br />
        拖动表头换序，拖动分隔线调宽，双击分隔线恢复列宽。点击行首三角查看服务配置。
        {storageError ? <span role="status">浏览器存储不可用，列配置仅在当前页面生效。</span> : '列配置自动保存在此浏览器。'}</p>}
    </main>
    <Drawer.Root open={open} onOpenChange={(next, details) => {
      if (!next && submitting.current) { details.cancel(); return; }
      setOpen(next);
    }} onOpenChangeComplete={next => {
      if (next) return;
      setPanel(undefined);
      if (notice) tableRegion.current?.scrollIntoView({ block: 'nearest' });
    }}>
      <Drawer.Content className={panel?.mode === 'chat' ? 'model-chat' : panel?.mode === 'details' ? 'model-details' : 'model-editor'}
        finalFocus={() => !notice && panel?.trigger.isConnected ? panel.trigger : tableRegion.current}>
        {panel?.mode === 'chat' && target ? <ModelChat initial={target} models={models}
          onLimitChange={(id, next) => setModels(rows => rows.map(row => row.id === id ? { ...row, ...next } : row))}/>
        : panel?.mode === 'details' && target ? <>
          <Drawer.Title>{target.name}</Drawer.Title>
          <Drawer.Description>示例模型 · {target.family} · API Key 仅用于本地演示</Drawer.Description>
          <DescriptionList key={target.id} aria-label="模型服务详情" items={[
            { label: '服务标识', value: target.id, copyable: true },
            { label: '状态', value: <Badge tone={target.online ? 'success' : 'neutral'}>{target.online ? '运行中' : '已停用'}</Badge> },
            { label: '部署区域', value: target.region },
            { label: '版本', value: target.version },
            { label: '并发上限', value: target.concurrency },
            ...(target.online && target.retries !== undefined ? [{ label: '失败重试次数', value: target.retries }] : []),
            ...(target.parameters?.length ? [{ label: '自定义参数', value: target.parameters.map(p => p.key + ' = ' + p.value).join('\n'), fullWidth: true }] : []),
            ...(target.config ? [{ label: '服务附件', value: target.config.name }] : []),
            { label: 'P95 延迟', value: target.online && target.requests ? target.latency + ' ms' : null },
            { label: '最近部署', value: target.updated.replace('T', ' ') + ' · 北京时间', fullWidth: true },
            { label: 'API Key', value: 'demo-only-' + target.id + '-example', sensitive: true, copyable: true, fullWidth: true },
            { label: '调用说明', fullWidth: true, collapseAfter: 42,
              value: `调用 ${target.name} 时，请在请求的 model 字段填写服务标识「${target.id}」。\n当前并发上限为 ${target.concurrency}，超过上限时请等待已有请求完成后再试。${target.online ? '' : '该模型已停用，请先在编辑模型中启用服务。'}` },
          ]} />
          <div className="rw-dialog-actions">
            <Drawer.Close>关闭详情</Drawer.Close>
            <Button variant="secondary" disabled={!target.online || busy || !ready}
              onClick={() => setPanel({ ...panel, mode: 'chat' })}>模型对话</Button>
            <Button onClick={() => setPanel({ ...panel, mode: 'edit' })}>编辑模型</Button>
          </div>
        </> : <ModelForm model={target} models={models} onSave={saveModel}
          onSubmittingChange={value => { submitting.current = value; }} />}
      </Drawer.Content>
    </Drawer.Root>
  </Theme>;
}

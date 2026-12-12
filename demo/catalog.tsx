import { lazy, Suspense, useState, type ReactNode } from 'react';
import { Badge, Button, Card, Checkbox, DataTable, DataTableColumnSettings, DescriptionList, FilterBar, Form, Segmented, Slider, Skeleton, Switch, TextArea, TextField, useDataTableColumns } from '../src';
import type { BadgeProps, ButtonProps, SkeletonProps } from '../src';
import { advancedCatalog } from './advanced-catalog';
import { businessCatalog } from './business-catalog';
import { chatCatalog } from './chat-catalog';
import { settingsCatalog } from './settings-catalog';
import { sidebarCatalog } from './sidebar-catalog';
import { commandCatalog } from './command-catalog';
import { suggestionCatalog } from './suggestion-catalog';
import { sourcesCatalog } from './sources-catalog';
import { floatingCatalog } from './floating-catalog';
import { aiReadingCatalog } from './ai-reading-catalog';
import { aiTaskCatalog } from './ai-task-catalog';
import { planCatalog } from './plan-catalog';
import { checkpointCatalog } from './checkpoint-catalog';
import { testResultsCatalog } from './test-results-catalog';
import { stackTraceCatalog } from './stack-trace-catalog';
import { observationCatalog } from './observation-catalog';
import { editorialFoundationsCatalog } from './editorial-foundations-catalog';
import { interactionCatalog } from './interaction-catalog';
import { workspaceCatalog } from './workspace-catalog';
import { operationsCatalog } from './operations-catalog';
import { generalFoundationsCatalog } from './general-foundations-catalog';
import { editorLayoutCatalog } from './editor-layout-catalog';
import { schedulingCatalog } from './scheduling-catalog';
import { contentFoundationsCatalog } from './content-foundations-catalog';
import { messageElementsCatalog } from './message-elements-catalog';
import { modelSelectorCatalog } from './model-selector-catalog';
import { toolCatalog } from './tool-catalog';
import { feedbackCatalog } from './feedback-catalog';
import { chatShellCatalog } from './chat-shell-catalog';
import { aiInputsCatalog } from './ai-inputs-catalog';
import { PaginationPreview } from './pagination-preview';

export type PreviewState = { disabled: boolean; variant: NonNullable<ButtonProps['variant']>; size: NonNullable<ButtonProps['size']>; loading: boolean; invalid: boolean; checked: boolean; value: number; tone: NonNullable<BadgeProps['tone']>; skeleton: NonNullable<SkeletonProps['variant']> };
export const defaults: PreviewState = { disabled: false, variant: 'primary', size: 'md', loading: false, invalid: false, checked: false, value: 16, tone: 'neutral', skeleton: 'text' };
export type Control = keyof PreviewState;
type ApiRow = readonly [prop: string, values: string, meaning: string];
export type Spec = {
  name: string; id: string; title: string; category: string; summary: string; keyboard: string;
  controls: readonly Control[]; api: readonly ApiRow[];
  preview: (state: PreviewState, report: (value: string) => void) => ReactNode;
  code: (state: PreviewState) => string;
  extraImports?: readonly string[];
  setup?: (state: PreviewState) => string;
};
const ThemedSelect = lazy(() => import('../src/themed-select').then(module => ({ default: module.ThemedSelect })));
const options = [{ value: 'weekly', label: '每周' }, { value: 'monthly', label: '每月' }];
const disabledApi: ApiRow = ['disabled', 'boolean · false', '禁用控件，不可交互。'];
const labelApi: ApiRow = ['label', 'string · 必填', '用户和辅助技术都能读到的名称。'];
const errorApi: ApiRow = ['error', 'string', '显示错误并将控件标为无效。'];
const descriptionApi: ApiRow = ['description', 'string', '通过 aria-describedby 关联一条说明。'];
const flags = (s: PreviewState) => s.disabled ? ' disabled' : '';
const error = (s: PreviewState) => s.invalid ? ' error="请检查输入内容。"' : '';
const segments = [{ value: 'all', label: '全部' }, { value: 'draft', label: '草稿' }, { value: 'published', label: '已发布' }];
const textApi = [labelApi, descriptionApi, errorApi, disabledApi];
export const skeletonLabels = { text: '文本', card: '卡片', table: '表格', list: '列表', chart: '图表', bar: '单条' };

function FilterBarExample() {
  const [query, setQuery] = useState('Atlas');
  const clear = () => setQuery('');
  return <FilterBar aria-label="模型筛选" onClear={clear}
    filters={query.trim() ? [{ key: 'query', label: '搜索', valueLabel: query.trim(), onRemove: clear }] : []}
    labels={{ active: '已应用的筛选', clear: '清空筛选', remove: (label, value) => `移除 ${label}: ${value}` }}>
    <TextField label="筛选模型" value={query} onChange={event => setQuery(event.currentTarget.value)} />
  </FilterBar>;
}

const tableStates = ['正常', '加载中', '空数据', '无匹配', '加载失败'].map(label => ({ label, value: label }));

function DataTableExample() {
  const [state, setState] = useState('正常');
  const [expandedRowKeys, setExpandedRowKeys] = useState<string[]>([]);
  const [rows, setRows] = useState([{ id: 'atlas', name: 'Atlas Chat', family: '对话' }]);
  const columns = [
    { id: 'name', header: '模型', rowHeader: true, width: 160, minWidth: 110, resizable: true, cell: (row: typeof rows[number]) => row.name },
    { id: 'family', header: '用途', editable: true, width: 108, resizable: true, cell: (row: typeof rows[number]) => row.family },
  ];
  const { tableProps, settingsProps } = useDataTableColumns(columns, 'wild-ui:example:columns');
  return <div style={{ display: 'grid', gap: '.75rem', minWidth: 0 }}>
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '.75rem', justifyContent: 'space-between', alignItems: 'end' }}>
      <Segmented label="表格状态" options={tableStates} value={state} onValueChange={setState} />
      <DataTableColumnSettings columns={columns} {...settingsProps}
        labels={{ title: '列配置', close: '完成', reset: '恢复默认', move: header => `移动${header}列，拖动或按上下方向键` }} />
    </div>
    <DataTable caption="示例数据表" density="compact" rows={state === '正常' ? rows : []} columns={columns}
      loading={state === '加载中'} skeletonRows={4}
      empty="暂无模型服务。" filtered={state === '无匹配'} noMatch="没有匹配的模型。" onClearFilters={() => setState('正常')}
      error={state === '加载失败' && '暂时无法读取模型列表。'} onRetry={() => setState('正常')}
      stateLabels={{ loading: '正在加载模型…', clearFilters: '清除筛选条件', retry: '重新加载' }}
      {...tableProps} getRowId={row => row.id}
      cellEditLabel={(row, column) => `编辑 ${row.name} 的${column.header}`}
      onCellCommit={(id, key, value) => {
        if (!value.trim()) throw new Error('用途不能为空');
        setRows(current => current.map(row => row.id === id ? { ...row, [key]: value.trim() } : row));
      }}
      expandable={{
        expandedRowKeys, onExpandChange: setExpandedRowKeys, columnLabel: '行内详情',
        rowLabel: row => `行内详情 ${row.name}`, renderExpandedRow: row => <code>{row.id}</code>,
      }} />
  </div>;
}

function DescriptionListExample() {
  const [columns, setColumns] = useState('3');
  return <div className="description-list-example">
    <Segmented label="最大列数" value={columns} onValueChange={setColumns}
      options={[{ value: '1', label: '单栏' }, { value: '2', label: '双栏' }, { value: '3', label: '三栏' }]} />
    <DescriptionList aria-label="模型配置" columns={columns === '3' ? 3 : columns === '2' ? 2 : 1} items={[
      { label: '服务标识', value: 'atlas', copyable: true },
      { label: '部署区域', value: '华东 · 上海' },
      { label: '版本', value: 'v1.0.0' },
      { label: 'API Key', value: 'demo-only-atlas-example', fullWidth: true, sensitive: true, copyable: true },
      { label: '调用说明', fullWidth: true, collapseAfter: 24, value: '请在请求的 model 字段填写服务标识 atlas。示例密钥仅用于预览，无法调用真实接口。' },
    ]} />
  </div>;
}

export const catalog = [
  {
    id: 'form', name: 'Form', title: '分节表单', category: '表单',
    summary: '统一处理必填、业务校验与异步提交。在抽屉中滚动字段时，底部操作栏保持可见。',
    keyboard: '离开字段时检查输入，按 Enter 提交。校验失败后焦点移到第一个错误字段。提交期间锁定控件。',
    controls: [],
    api: [
      ['Form.Field', 'name / label / required / hint', '将渲染函数收到的属性展开到输入控件，自动关联标签、提示和错误。可单独导入 FormField。'],
      ['readOnly / density', 'boolean / compact | comfortable', '在字段上设置只读展示和紧凑尺寸。'],
      ['useFormList', 'initial → items / add / remove', '用 item.id 生成 React key 和字段名。删除前面的行会保留其余输入。条件字段卸载后不再参与表单校验。'],
      ['Upload', 'upload / validate / onChange / defaultFile', '支持单文件选择、拖放、进度、预览和重试。upload(file, { signal, report }) 通过 report 上报 0 到 100 的进度。'],
      ['Form.Section', 'title / children', '用分隔线和小标题组织字段。也可单独导入 FormSection。'],
      ['validate', '(data: FormData) => FormErrors', '按字段名返回错误消息，覆盖原生约束的提示。requiredMessage 可定制必填提示。'],
      ['onSubmit', '(data: FormData) => void | FormErrors | Promise', '校验通过后提交。返回字段错误或抛出错误时保留输入。'],
      ['actions / onSubmittingChange', 'render / callback', 'actions 接收 submitting。可通过 onSubmittingChange 同步抽屉关闭限制。'],
    ],
    extraImports: ['Button'],
    preview: (_, report) => <>
      <Form aria-label="示例表单" requiredMessage="请输入模型名称"
        validate={data => String(data.get('name')).trim() === 'Atlas' ? { name: '模型名称已存在' } : {}}
        onSubmit={async data => {
          await new Promise(resolve => setTimeout(resolve, 700));
          report(`已保存 ${data.get('name')}`);
        }}
        actions={({ submitting }) => <Button type="submit" loading={submitting}>{submitting ? '正在提交…' : '保存'}</Button>}>
        <Form.Section title="基础配置">
          <Form.Field name="name" label="模型名称" required hint="输入 Atlas 可试用重名校验。">
            {control => <input {...control} className="rw-input" />}
          </Form.Field>
        </Form.Section>
      </Form>
      <p><a href="#/patterns/model-admin">在管理台试用新增和编辑模型</a></p>
    </>,
    code: () => [
      '<Form aria-label="示例表单" requiredMessage="请输入模型名称"',
      '  validate={data => String(data.get("name")).trim() === "Atlas" ? { name: "模型名称已存在" } : {}}',
      '  onSubmit={async data => {',
      '    await new Promise(resolve => setTimeout(resolve, 700));',
      '    console.log(data.get("name"));',
      '  }}',
      '  actions={({ submitting }) => <Button type="submit" loading={submitting}>保存</Button>}>',
      '  <Form.Section title="基础配置">',
      '    <Form.Field name="name" label="模型名称" required hint="输入 Atlas 可试用重名校验。">',
      '      {control => <input {...control} className="rw-input" />}',
      '    </Form.Field>',
      '  </Form.Section>',
      '</Form>',
    ].join('\n'),
  },
  {
    id: 'filter-bar', name: 'FilterBar', title: '筛选栏', category: '表单',
    summary: '组织列表顶部的搜索、筛选和视图操作，显示已应用条件，支持逐项移除和清空。',
    keyboard: 'Tab 聚焦筛选控件或标签。Enter 或空格移除标签，焦点移到相邻标签或筛选区。',
    controls: [],
    api: [
      ['children / actions', 'ReactNode', '左侧筛选控件与右侧视图操作，窄屏自动折行。'],
      ['filters', 'readonly FilterChipItem[]', '应用传入已生效的条件。每项提供稳定 key、名称、显示值和移除回调。'],
      ['onClear', '() => void', '提供时显示清空按钮。由应用更新已生效的条件。'],
      ['labels', 'Partial<FilterBarLabels>', '本地化标签列表、清空按钮与移除按钮的名称。'],
    ],
    preview: () => <><FilterBarExample /><p><a href="#/patterns/model-admin">在模型服务管理台试用组合筛选</a></p></>,
    extraImports: ['TextField'],
    setup: () => [
      'import { useState } from "react";',
      '',
      'function ModelFilters() {',
      '  const [query, setQuery] = useState("Atlas");',
      '  const clear = () => setQuery("");',
      '  return (',
      '    <FilterBar aria-label="Model filters" onClear={clear}',
      '      filters={query.trim() ? [{ key: "query", label: "Search", valueLabel: query.trim(), onRemove: clear }] : []}>',
      '      <TextField label="Search models" value={query} onChange={event => setQuery(event.currentTarget.value)} />',
      '    </FilterBar>',
      '  );',
      '}',
    ].join('\n'),
    code: () => '<ModelFilters />',
  },
  {
    id: 'data-table', name: 'DataTable', title: '数据表格', category: '展示',
    summary: '双击「用途」单元格或点击铅笔编辑，回车或失焦保存，Esc 取消。拖动表头换序，拖动分隔线调整列宽，双击分隔线恢复单列宽度。刷新后保留列配置。',
    keyboard: '聚焦铅笔后按 Enter 编辑，输入法选词时不会触发保存。聚焦列配置中的拖动手柄后，用上下键移动，Home / End 移到首尾。Esc 取消拖动。聚焦分隔线后用左右键调宽，Shift 加大步长，Enter 恢复默认宽度。行首三角可用 Enter 或空格展开详情。',
    controls: [],
    api: [
      ['rows / columns', 'readonly array', '传入当前页或虚拟滚动所需的全部记录，以及列定义。'],
      ['virtualized', 'boolean · false', '超过 200 行时建议开启。为滚动容器设置最大高度，普通行保持等高，展开区单独测量。表头全选作用于传入的全部可选记录。'],
      ['onVirtualRangeChange', '(start, end) => void', '返回从 0 开始的渲染范围，包含上下缓冲行，不包含结束位置。'],
      ['getRowId', '(row) => string', '跨页稳定、唯一的行标识。'],
      ['columns[].editable / accessorKey', 'boolean / keyof T', '传入 onCellCommit 后可按列启用编辑。输入框从行数据读取原始值，字段名默认使用列 ID。'],
      ['onCellCommit', '(rowKey, columnId, text) => void | Promise<void>', '接收文本，由业务层校验、转换类型并更新 rows。原值未改时跳过提交。抛出 Error 或拒绝 Promise 时保留原值并显示错误提示。'],
      ['cellEditLabel', '(row, column) => string', '为编辑按钮和输入框提供可访问名称。'],
      ['stickyHeader', 'boolean · false', '将表头固定在表格滚动区域顶部。用 style 或 className 设置容器最大高度。'],
      ['columns[].pinned', 'left | right', '固定列按原顺序排列在两侧。左侧有固定列时，行首的展开和勾选控件也会固定。'],
      ['columns[].resizable', 'boolean · false', '在表头边缘启用拖拽和键盘调宽。右侧固定列从左边缘调整。'],
      ['width / minWidth / maxWidth', 'number · px', '列的初始宽度及可调范围。启用列宽配置后，未指定宽度的列默认占 144px。'],
      ['columnWidths / onColumnWidthsChange', 'ReadonlyMap<string, number> / callback', '可用列 ID 控制宽度。省略时由表格管理，隐藏再显示仍保留宽度。'],
      ['columnOrder / onColumnOrderChange', 'readonly string[] / callback', '表格和面板共用可移动列的 ID 顺序，含隐藏列。传入回调启用拖动。固定列保持原位。'],
      ['useDataTableColumns', '(columns, storageKey?)', '将 tableProps、settingsProps 分别传给表格和面板。指定独立键名后用 localStorage 保存列宽、顺序和显隐。省略键名则仅当前页面生效，读写失败时 storageError 为 true。'],
      ['AdvancedFilter', 'fields / value / onChange', '用 validFilter 校验条件组，再用 matchesFilter 筛选。支持枚举和数值闭区间，可任选 AND 或 OR。'],
      ['SavedViews', 'storageKey / value / validate / onApply', '将可序列化的筛选、排序、密度和 useDataTableColumns 返回的 snapshot 一起保存。应用时调用 restore 恢复列配置。'],
      ['tableCsv / downloadCsv', 'rows, columns, layout / csv, filename', '传入要导出的行与各列的取值函数，可用 tableProps 指定顺序和显隐。示例见模型服务管理台。'],
      ['DataTableColumnSettings', 'columns / hiddenColumnIds / onHiddenColumnIdsChange', '与表格共享列定义和隐藏集合。onReset 可恢复默认列宽、顺序和显隐，labels 可定制文案。'],
      ['selection.pinned', 'left', '可单独固定勾选列及前面的展开按钮。'],
      ['density', 'comfortable | compact', '默认使用常规行距。紧凑布局的基础行高为 34px，表头为 36px。'],
      ['expandable', 'DataTableExpansion<T>', '传入 expandedRowKeys、onExpandChange 和 renderExpandedRow。可用 rowLabel 与 columnLabel 自定义可访问名称。'],
      ['hiddenColumnIds', 'ReadonlySet<string>', '隐藏非行标题列，至少保留一列。若隐藏排序列，业务层可重设排序（示例回到模型名）。'],
      ['sort / onSortChange', 'controlled', '回传排序列和方向。'],
      ['selection', 'controlled', '当前页全选保留其他页的选中项。'],
      ['loading / skeletonRows', 'boolean | ReactNode / number · 6', 'loading 为 true 时按当前列宽和固定位置绘制骨架行，也可传入自定义加载内容。'],
      ['empty / filtered / noMatch', 'ReactNode / boolean / ReactNode', '数据为空时显示 empty。如果数据源有记录且筛选后没有匹配项，设置 filtered 显示 noMatch。'],
      ['onClearFilters / onRetry', '() => void', '无匹配时显示清除筛选按钮，传入 error 时显示重试按钮。按钮仅在提供对应回调时出现。'],
      ['error / stateLabels', 'ReactNode / object', 'error 提供错误摘要。stateLabels 可设置 loading、clearFilters 和 retry 文案。'],
    ],
    preview: () => <><DataTableExample />
      <p><a href="#/patterns/model-admin">在模型服务管理台试用列配置、表头吸顶和固定列</a></p>
      <p><a href="#/patterns/model-admin/virtual">试用 10,000 条记录的虚拟滚动</a></p></>,
    extraImports: ['DataTableColumnSettings', 'useDataTableColumns', 'Segmented'],
    setup: () => [
      'import { useState } from "react";',
      '',
      'function ModelTable() {',
      '  const [state, setState] = useState("正常");',
      '  const [expandedRowKeys, setExpandedRowKeys] = useState<string[]>([]);',
      '  const [rows, setRows] = useState([{ id: "atlas", name: "Atlas Chat", family: "对话" }]);',
      '  const columns = [',
      '    { id: "name", header: "模型", rowHeader: true, width: 160, minWidth: 110, resizable: true, cell: (row: typeof rows[number]) => row.name },',
      '    { id: "family", header: "用途", editable: true, width: 108, resizable: true, cell: (row: typeof rows[number]) => row.family },',
      '  ];',
      '  const { tableProps, settingsProps } = useDataTableColumns(columns, "wild-ui:example:columns");',
      '  return <>',
      '    <Segmented label="表格状态" value={state} onValueChange={setState}',
      '      options={["正常", "加载中", "空数据", "无匹配", "加载失败"].map(label => ({ label, value: label }))} />',
      '    <DataTableColumnSettings columns={columns} {...settingsProps}',
      '      labels={{ title: "列配置", close: "完成", reset: "恢复默认", move: header => "移动" + header + "列，拖动或按上下方向键" }} />',
      '    <DataTable caption="模型服务" density="compact" rows={state === "正常" ? rows : []} columns={columns}',
      '    loading={state === "加载中"} skeletonRows={4}',
      '    empty="暂无模型服务。" filtered={state === "无匹配"} noMatch="没有匹配的模型。" onClearFilters={() => setState("正常")}',
      '    error={state === "加载失败" && "暂时无法读取模型列表。"} onRetry={() => setState("正常")}',
      '    stateLabels={{ loading: "正在加载模型…", clearFilters: "清除筛选条件", retry: "重新加载" }}',
      '    getRowId={row => row.id} {...tableProps}',
      '    cellEditLabel={(row, column) => "编辑 " + row.name + " 的" + column.header}',
      '    onCellCommit={(id, key, value) => {',
      '      if (!value.trim()) throw new Error("用途不能为空");',
      '      setRows(current => current.map(row => row.id === id ? { ...row, [key]: value.trim() } : row));',
      '    }}',
      '    expandable={{',
      '      expandedRowKeys, onExpandChange: setExpandedRowKeys, columnLabel: "行内详情",',
      '      rowLabel: row => `行内详情 ${row.name}`, renderExpandedRow: row => <code>{row.id}</code>,',
      '    }} />',
      '  </>;',
      '}',
    ].join('\n'),
    code: () => '<ModelTable />',
  },
  {
    id: 'description-list', name: 'DescriptionList', title: '详情列表', category: '展示',
    summary: '用键值网格展示只读详情，按可用宽度自动减少列数。敏感值默认隐藏，复制原文会将完整值写入剪贴板。',
    keyboard: 'Tab 移动到操作按钮，Enter 或空格切换显示、展开文本或复制。',
    controls: [],
    preview: () => <DescriptionListExample />,
    api: [
      ['items', 'readonly DescriptionListItem[]', '每项提供 label 和 value。标签重复时传入唯一 id。空值显示为破折号。'],
      ['columns', '1 | 2 | 3 · 2', '最大列数。容器宽度达到 34rem 可显示两栏，达到 51rem 可显示三栏。'],
      ['fullWidth', 'boolean', '该字段独占一行，适合说明、地址和密钥。'],
      ['sensitive', 'boolean', '只遮蔽界面显示。请勿将用户无权读取的原文发送到客户端。'],
      ['collapseAfter', 'number', '文本超过指定字符数时显示展开按钮。'],
      ['copyable', 'boolean', '复制完整值，成功或失败均有提示。复制、折叠和遮蔽仅支持字符串或数字。'],
      ['labels', 'Partial<DescriptionListLabels>', '自定义按钮文字、遮蔽说明和复制反馈。'],
    ],
    code: () => `<DescriptionList columns={3} aria-label="模型配置" items={[
  { label: '服务标识', value: 'atlas', copyable: true },
  { label: '部署区域', value: '华东 · 上海' },
  { label: '版本', value: 'v1.0.0' },
  { label: 'API Key', value: 'demo-only-atlas-example', sensitive: true, copyable: true, fullWidth: true },
  { label: '调用说明', value: '请在请求的 model 字段填写服务标识 atlas。示例密钥仅用于预览，无法调用真实接口。', collapseAfter: 24, fullWidth: true },
]} />`,
  },
  {
    id: 'pagination', name: 'Pagination', title: '分页', category: '导航',
    summary: '展示筛选后的总条数，切换每页条数或跳到指定页。切换条数时保留当前页首条记录所在的位置。',
    keyboard: '聚焦翻页按钮后，左右方向键翻页，Home 和 End 到首尾页。输入页码后按 Enter 跳转，Esc 清空输入。',
    controls: ['disabled'],
    preview: s => <PaginationPreview disabled={s.disabled} />,
    setup: s => ['import { useState } from "react";', '', 'function PageControls() {',
      '  const [page, setPage] = useState(1);',
      '  const [size, setSize] = useState(20);',
      '  return <Pagination page={page} total={237} pageSize={size} showQuickJumper',
      '    onPageSizeChange={(size, page) => { setSize(size); setPage(page); }}',
      '    onPageChange={setPage}' + (s.disabled ? ' disabled' : '') + ' />;',
      '}'].join('\n'),
    api: [
      ['page / pageCount', 'number', '页码从 1 开始。可直接传入总页数，或通过 total 与 pageSize 计算。'],
      ['total / pageSize', 'number', '筛选后的记录数和每页条数。传入总数后，即使只有一页也会展示统计。'],
      ['pageSizeOptions', 'readonly number[]', '默认可选 20、50、100，自动包含当前条数。'],
      ['onPageSizeChange', '(size, page) => void', '启用条数选择器。回调给出新条数及原首条记录所在的页码，应用需同时更新二者。'],
      ['showQuickJumper', 'boolean', '有多页时显示跳转输入框，校验整数及范围。'],
      ['onPageChange', '(page) => void', '由应用加载数据并更新页码。'],
      ['labels', 'Partial<PaginationLabels>', '覆盖翻页、统计、条数、跳转和错误提示文案。'],
      ['disabled / aria-busy', 'boolean', '阻止重复操作。'],
    ],
    code: () => '<PageControls />',
  },
  {
    id: 'button', name: 'Button', title: '按钮', category: '操作',
    summary: '执行明确的操作。默认不提交表单；加载中会阻止重复点击。',
    keyboard: 'Tab 聚焦，Enter 或空格触发。', controls: ['variant', 'size', 'loading', 'disabled'],
    api: [['variant', 'primary | secondary | quiet | danger', '视觉优先级；默认 primary。'], ['size', 'sm | md | lg', '按钮尺寸；默认 md。'], ['loading', 'boolean · false', '显示加载并阻止操作。'], ['type', 'button | submit | reset', '默认 button；提交表单要明确写 submit。'], disabledApi],
    preview: (s, report) => <Button variant={s.variant} size={s.size} loading={s.loading} disabled={s.disabled} onClick={() => report('已点击保存设置。')}>保存设置</Button>,
    code: s => `<Button variant="${s.variant}" size="${s.size}"${s.loading ? ' loading' : ''}${flags(s)}>保存设置</Button>`,
  },
  {
    id: 'text-field', name: 'TextField', title: '单行输入框', category: '表单',
    summary: '采集简短文本，把标题、帮助和错误绑定到同一个输入框。',
    keyboard: 'Tab 聚焦；使用原生文本编辑快捷键。', controls: ['invalid', 'disabled'],
    api: textApi,
    preview: s => <TextField label="项目名称" placeholder="例如：素材清单" description="只用于本次预览。" error={s.invalid ? '请检查输入内容。' : undefined} disabled={s.disabled} />,
    code: s => `<TextField label="项目名称" placeholder="例如：素材清单"\n  description="只用于本次预览。"${error(s)}${flags(s)} />`,
  },
  {
    id: 'text-area', name: 'TextArea', title: '多行输入框', category: '表单',
    summary: '记录备注或较长内容，保留原生多行输入和尺寸调整。',
    keyboard: 'Tab 聚焦，Enter 换行。', controls: ['invalid', 'disabled'],
    api: [...textApi, ['rows', 'number · 4', '初始可见行数。']],
    preview: s => <TextArea label="编辑备注" placeholder="写下这次修改的理由" rows={3} error={s.invalid ? '请检查输入内容。' : undefined} disabled={s.disabled} />,
    code: s => `<TextArea label="编辑备注" placeholder="写下这次修改的理由" rows={3}${error(s)}${flags(s)} />`,
  },
  {
    id: 'select', name: 'Select', title: '下拉选择', category: '表单',
    summary: '默认示例的触发框和选项菜单跟随同一套主题。下方还可以试长列表搜索和批量多选。',
    keyboard: 'Tab 聚焦，Enter 或方向键打开，方向键移动，Enter 选中，Esc 关闭。', controls: ['invalid', 'disabled'],
    extraImports: ['ThemedSelect'],
    api: [labelApi, descriptionApi, errorApi, disabledApi, ['options', '{ value, label, disabled? }[]', '主题版的选项，value 需唯一。'], ['value / defaultValue', 'string | null', '受控值或初始值。'], ['onValueChange / name', 'callback / string', '订阅变更或为表单指定字段名。']],
    preview: (s, report) => <Suspense fallback={<span role="status">正在加载预览…</span>}><ThemedSelect label="统计周期" defaultValue="weekly" disabled={s.disabled} error={s.invalid ? '请检查输入内容。' : undefined} options={options} onValueChange={value => report(options.find(option => option.value === value)?.label ?? '')} /></Suspense>,
    code: s => `<ThemedSelect label="统计周期" defaultValue="weekly"${error(s)}${flags(s)} options={${JSON.stringify(options)}} />`,
  },
  {
    id: 'slider', name: 'Slider', title: '滑块', category: '表单',
    summary: '在一个连续范围内选择数值。目前是单滑块；需要精确值时同时展示数字。',
    keyboard: 'Tab 聚焦，方向键微调，Home / End 跳到边界。', controls: ['value', 'disabled'],
    api: [labelApi, descriptionApi, ['min / max / step', 'number', '定义范围与步长。'], ['value / defaultValue', 'number', '受控值或初始值，二选一。'], disabledApi],
    preview: (s, report) => <Slider key={s.value} label="预览字号" min={12} max={32} step={1} defaultValue={s.value} description="12–32 px" disabled={s.disabled} onChange={e => report(e.currentTarget.value + ' px')} />,
    code: s => `<Slider label="预览字号" min={12} max={32} step={1}\n  defaultValue={${s.value}} description="12–32 px"${flags(s)} />`,
  },
  {
    id: 'checkbox', name: 'Checkbox', title: '复选框', category: '选择',
    summary: '适合可独立勾选的选项，或需要和其他字段一起提交的表单值。',
    keyboard: 'Tab 聚焦，空格切换。', controls: ['checked', 'disabled'],
    api: [labelApi, ['checked / defaultChecked', 'boolean', '受控状态或默认勾选。'], ['name / value', 'string', '原生表单提交字段。'], disabledApi],
    preview: (s, report) => <Checkbox key={String(s.checked)} label="附上源文件" defaultChecked={s.checked} disabled={s.disabled} onChange={e => report(e.currentTarget.checked ? '已勾选' : '未勾选')} />,
    code: s => `<Checkbox label="附上源文件"${s.checked ? ' defaultChecked' : ''}${flags(s)} />`,
  },
  {
    id: 'switch', name: 'Switch', title: '开关', category: '选择',
    summary: '状态立即切换；狂野模式用内凹轨道、凸起滑块和单次止挡反馈。减少动态效果时不播放。',
    keyboard: 'Tab 聚焦，空格切换。', controls: ['checked', 'disabled'],
    api: [labelApi, ['checked / defaultChecked', 'boolean', '受控状态或默认开关状态。'], disabledApi],
    preview: (s, report) => <Switch key={String(s.checked)} label="接收更新通知" defaultChecked={s.checked} disabled={s.disabled} onChange={e => report(e.currentTarget.checked ? '通知已开启' : '通知已关闭')} />,
    code: s => `<Switch label="接收更新通知"${s.checked ? ' defaultChecked' : ''}${flags(s)} />`,
  },
  {
    id: 'segmented', name: 'Segmented', title: '分段选择', category: '选择',
    summary: '用并排选项切换简短、互斥的模式；它是单选组，不是分页导航。',
    keyboard: 'Tab 进入单选组，方向键在可用选项间移动。', controls: ['disabled'],
    api: [labelApi, ['options', '{ value, label, disabled? }[]', '每个值必须唯一。'], ['value / defaultValue', 'string', '当前值或初始值，二选一。'], ['onValueChange', '(value: string) => void', '选择变化时调用。'], disabledApi],
    preview: (s, report) => <Segmented label="稿件状态" options={segments} defaultValue="all" disabled={s.disabled} onValueChange={v => report(segments.find(o => o.value === v)?.label ?? v)} />,
    code: s => `<Segmented label="稿件状态" defaultValue="all"${flags(s)}\n  options={${JSON.stringify(segments, null, 2)}} />`,
  },
  {
    id: 'card', name: 'Card', title: '卡片', category: '展示',
    summary: '给相关内容一块独立纸面。它本身不是按钮，也不接管内部交互。',
    keyboard: '卡片本身不进入 Tab 顺序；其中的按钮和链接仍可聚焦。', controls: [],
    api: [['children', 'ReactNode', '放入标题、说明或其他组件。'], ['className', 'string', '扩展布局样式；保留通用容器属性。']],
    preview: () => <Card><strong>编辑手记</strong><p>用一条边界把标题和说明留在一起。</p></Card>,
    code: () => '<Card>\n  <strong>编辑手记</strong>\n  <p>用一条边界把标题和说明留在一起。</p>\n</Card>',
  },
  {
    id: 'badge', name: 'Badge', title: '徽标', category: '展示',
    summary: '用短文本标注状态。颜色只辅助识别，不能代替可读的状态名称。',
    keyboard: '纯展示，不需要获得焦点。', controls: ['tone'],
    api: [['tone', 'neutral | info | success | warning | danger', '状态色，默认 neutral。'], ['children', 'ReactNode', '用可读文字标明状态。']],
    preview: s => <Badge tone={s.tone}>{badgeLabel[s.tone]}</Badge>,
    code: s => `<Badge tone="${s.tone}">${badgeLabel[s.tone]}</Badge>`,
  },
  {
    id: 'skeleton', name: 'Skeleton', title: '骨架屏', category: '展示',
    summary: '按内容选择加载占位。开启减少动态效果时保持静止，加载状态由外层容器统一播报。',
    keyboard: '占位已从辅助技术树隐藏，不进入 Tab 顺序。', controls: ['skeleton'],
    api: [
      ['variant', 'bar | text | card | table | list | chart', '默认显示单条。已有表头和固定列时使用 DataTable 的 loading 属性。'],
      ['lines', 'number · 3', '文本行数，范围 1–100。'],
      ['rows / columns', 'number · 4 / 4', '列表项或表格正文行数为 1–100。表格另有一行表头，列数为 1–24。'],
      ['animation', 'sweep | none', '默认扫光两次，none 始终静止。'],
      ['style / className', 'CSSProperties / string', '设置占位的宽度、形状和布局。'],
    ],
    preview: ({ skeleton }) => <div className="skeleton-sample" role="status">
      <span className="rw-sr-only">正在加载</span><Skeleton key={skeleton} variant={skeleton} />
    </div>,
    code: ({ skeleton }) => {
      const size = skeleton === 'text' ? ' lines={3}' : skeleton === 'list' ? ' rows={4}' : skeleton === 'table' ? ' rows={4} columns={4}' : '';
      return `<div role="status">\n  <span className="rw-sr-only">正在加载</span>\n  <Skeleton variant="${skeleton}"${size} />\n</div>`;
    },
  },
  ...businessCatalog,
  ...chatCatalog,
  ...settingsCatalog,
  ...sidebarCatalog,
  ...commandCatalog,
  ...suggestionCatalog,
  ...sourcesCatalog,
  ...floatingCatalog,
  ...aiReadingCatalog,
  ...aiTaskCatalog,
  ...planCatalog,
  ...checkpointCatalog,
  ...testResultsCatalog,
  ...stackTraceCatalog,
  ...observationCatalog,
  ...editorialFoundationsCatalog,
  ...interactionCatalog,
  ...workspaceCatalog,
  ...operationsCatalog,
  ...generalFoundationsCatalog,
  ...editorLayoutCatalog,
  ...schedulingCatalog,
  ...contentFoundationsCatalog,
  ...messageElementsCatalog,
  ...modelSelectorCatalog,
  ...toolCatalog,
  ...feedbackCatalog,
  ...chatShellCatalog,
  ...aiInputsCatalog,
  ...advancedCatalog,
] satisfies readonly Spec[];

const badgeLabel = { neutral: '待处理', info: '进行中', success: '已完成', warning: '待确认', danger: '失败' };
export const categories = [...new Set(catalog.map(item => item.category))];

const aliases: Record<string, string> = {
  'text-field': '文本框 单行 input',
  'text-area': '文本域 多行 textarea',
  select: '下拉选择 下拉框 select',
  slider: '范围 区间 拖动 range',
  checkbox: '勾选 checkbox',
  segmented: '分段切换 选项卡 单选组 radio',
  skeleton: '骨架 加载占位 loading',
  field: '字段 提示 校验 表单项 validation',
  dialog: '弹窗 模态框 modal 确认框',
  'dropdown-menu': '动作菜单 下拉菜单 更多操作 dropdown',
  combobox: '搜索选择 可搜索下拉 自动完成 autocomplete',
  sidebar: '侧栏 工作区导航',
  drawer: '抽屉 任务面板 side panel',
  progress: '进度条 任务进度 百分比 导入',
  toast: '轻提示 消息通知 消息 提醒 snackbar',
};
export function searchCatalog(query: string) {
  const terms = query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
  const matches = catalog.filter(item => {
    const keywords = [item.name, item.id, item.title, item.category, aliases[item.id] ?? '', item.summary, item.keyboard, ...item.api.flat()].join(' ').toLocaleLowerCase();
    return terms.every(term => keywords.includes(term));
  });
  const normalized = query.toLocaleLowerCase().trim();
  const exact = matches.find(item => [item.name.toLocaleLowerCase(), item.title, item.id].includes(normalized))
    ?? matches.find(item => (aliases[item.id] ?? '').toLocaleLowerCase().split(/\s+/u).includes(normalized));
  return exact ? [exact, ...matches.filter(item => item !== exact)] : matches;
}

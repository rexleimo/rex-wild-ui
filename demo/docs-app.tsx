import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Badge, Button, Checkbox, Slider, Switch, TextField, Theme } from '../src';
import type { ColorScheme, Wildness } from '../src';
import { catalog, categories, defaults, searchCatalog, skeletonLabels } from './catalog';
import type { Control, PreviewState, Spec } from './catalog';
import './docs.css';
import { ProductionFoundations } from './production-foundations';
import { DemoSelect } from './demo-select';

const SelectScenarios = lazy(() => import('./select-scenarios'));
const repo = 'https://github.com/inkloom-im/wild-ui';
const componentUrl = (id: string) => '#/components/' + id;
const levels: readonly Wildness[] = ['restrained', 'standard', 'wild'];
const levelLabels = { restrained: '克制', standard: '标准', wild: '狂野' };
const controlLabels = { disabled: '禁用', variant: '样式', size: '尺寸', loading: '加载中', invalid: '错误状态', checked: '默认开启', value: '初始值', tone: '状态色', skeleton: '占位样式' };

function PreviewControl({ control, state, update }: {
  control: Control; state: PreviewState; update: (change: Partial<PreviewState>) => void;
}) {
  const label = controlLabels[control];
  if (control === 'skeleton') return <DemoSelect label={label} value={state.skeleton}
    options={Object.entries(skeletonLabels).map(([value, label]) => ({ value, label }))}
    onValueChange={value => { if (value) update({ skeleton: value as PreviewState['skeleton'] }); }} />;
  if (control === 'value') return <Slider label={label + ' · ' + state.value} min={12} max={32} value={state.value} onChange={e => update({ value: e.currentTarget.valueAsNumber })} />;
  if (control === 'variant' || control === 'size' || control === 'tone') {
    const choices = control === 'variant' ? ['primary', 'secondary', 'quiet', 'danger']
      : control === 'size' ? ['sm', 'md', 'lg'] : ['neutral', 'info', 'success', 'warning', 'danger'];
    return <DemoSelect label={label} value={state[control]} options={choices.map(value => ({ value, label: value }))} onValueChange={v => {
      if (v === null) return;
      if (control === 'variant') update({ variant: v as PreviewState['variant'] });
      if (control === 'size') update({ size: v as PreviewState['size'] });
      if (control === 'tone') update({ tone: v as PreviewState['tone'] });
    }} />;
  }
  return <Checkbox label={label} checked={state[control]} onChange={e => update({ [control]: e.currentTarget.checked })} />;
}

function ComponentPage({ spec, scheme, wildness }: { spec: Spec; scheme: ColorScheme; wildness: Wildness }) {
  const [state, setState] = useState(defaults);
  const [event, setEvent] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  const [previewRevision, setPreviewRevision] = useState(0);
  const codeElement = useRef<HTMLElement>(null);
  const body = spec.code(state).split('\n').map(line => '      ' + line).join('\n');
  const code = [
    "import { " + ['Theme', spec.name, ...(spec.extraImports ?? [])].join(', ') + " } from 'wild-ui';",
    "import 'wild-ui/styles.css';",
    '',
    ...(spec.setup ? [spec.setup(state), ''] : []),
    'export default function Example() {',
    '  return (',
    '    <Theme scheme="' + scheme + '" wildness="' + wildness + '">',
    body,
    '    </Theme>',
    '  );',
    '}',
  ].join('\n');
  useEffect(() => { setCopyStatus(''); }, [code]);
  return <>
    <div className="docs-intro docs-component-heading">
      <p className="docs-kicker">{spec.category} / 组件目录</p>
      <h1>{spec.name}<span> / {spec.title}</span></h1>
      <p>{spec.summary}</p>
    </div>
    <section className="docs-panel" aria-label="交互预览" data-component={spec.id}>
      <div className="panel-cap"><h2>交互预览</h2><span>{spec.title}</span></div>
      <div className="docs-preview">
        <div className="specimen-stage"><div key={previewRevision}>{spec.preview(state, setEvent)}</div></div>
        {spec.controls.length > 0 && <fieldset className="docs-controls">
          <legend>调节参数</legend>
          {spec.controls.map(control => <PreviewControl key={control} control={control} state={state} update={change => {
            setState(current => ({ ...current, ...change })); setCopyStatus(''); setEvent('');
          }} />)}
          {spec.id === 'skeleton' && <Button size="sm" variant="secondary" onClick={() => setPreviewRevision(revision => revision + 1)}>重播加载动效</Button>}
          <Button size="sm" variant="quiet" onClick={() => { setState(defaults); setCopyStatus(''); setEvent(''); }}>重置参数</Button>
        </fieldset>}
      </div>
      <div className="docs-keyboard"><p><strong>键盘</strong> {spec.keyboard}</p><p aria-live="polite">{event}</p></div>
    </section>
    {spec.id === 'select' && <Suspense fallback={<p role="status">正在加载业务示例…</p>}><SelectScenarios /></Suspense>}
    <section className="docs-panel" aria-label="代码示例">
      <div className="panel-cap"><h2>代码</h2><div className="docs-copy">
        <span role="status">{copyStatus}</span>
        <Button size="sm" variant="secondary" onClick={async () => {
          try { await navigator.clipboard.writeText(code); setCopyStatus('已复制'); }
          catch {
            const selection = window.getSelection();
            if (!selection || !codeElement.current) { setCopyStatus('请手动选择代码'); return; }
            const range = document.createRange(); range.selectNodeContents(codeElement.current);
            selection.removeAllRanges(); selection.addRange(range);
            setCopyStatus('已选中，请手动复制');
          }
        }}>复制代码</Button>
      </div></div>
      <pre tabIndex={0} aria-label="TSX 示例"><code ref={codeElement}>{code}</code></pre>
    </section>
    <section className="docs-api" aria-labelledby="api-heading">
      <h2 id="api-heading">常用参数</h2>
      <dl>{spec.api.map(([prop, values, meaning]) => <div key={prop}>
        <dt><code>{prop}</code><small>{values}</small></dt><dd>{meaning}</dd>
      </div>)}</dl>
    </section>
  </>;
}

function Overview({ results, query, onOpen }: { results: readonly Spec[]; query: string; onOpen: () => void }) {
  const [imprint, setImprint] = useState(0);
  return <>
    {!query && <section className="docs-intro docs-cover" aria-labelledby="docs-cover-title">
      <div className="docs-cover-lead">
        <h1 id="docs-cover-title">触觉组件<br />参考手册<span>。</span></h1>
        <p>直接试用按钮、输入框和工作台。用上方的视觉强度切换比较手感。</p>
        <div className="docs-cover-actions">
          <a className="rw-pressable" data-variant="primary" href={componentUrl('button')}>试用 Button ↗</a>
          <a className="rw-pressable" data-variant="secondary" href="#/examples">浏览四个场景 ↗</a>
          <a className="rw-pressable docs-cover-link" href="#/patterns/records">试用预设工作台 ↗</a>
        </div>
      </div>
      <section className="docs-key-tray" aria-label="手感试按">
        <h2>手感试按</h2>
        <div className="docs-key-well">
          <TextField label="编辑输入槽" placeholder="在这里输入…" />
          <Button size="lg" onClick={() => setImprint(count => count + 1)}><span aria-hidden="true">↳</span> 试按键帽</Button>
        </div>
        <output aria-live="polite">{imprint ? '已试按 ' + imprint + ' 次' : '按下，再松手，感受回弹。'}</output>
      </section>
    </section>}
    {!query && <section aria-labelledby="patterns-heading" className="docs-index">
      <div className="docs-index-title"><h2 id="patterns-heading">业务场景</h2></div>
      <div className="docs-tiles docs-patterns">
        <a className="rw-pressable" href="#/patterns/system"><span><strong>设计系统</strong><small>在模型目录中切换中英文、密度与主题</small></span><span aria-hidden="true">↗</span></a>
        <a className="rw-pressable" href="#/patterns/navigation"><span><strong>导航工作台</strong><small>可折叠侧栏、移动抽屉与键盘命令</small></span><span aria-hidden="true">↗</span></a>
        <a className="rw-pressable" href="#/patterns/ai-workbench"><span><strong>AI 对话工作台</strong><small>引用稿件、对话生成与逐块采纳</small></span><span aria-hidden="true">↗</span></a>
        <a className="rw-pressable" href="#/patterns/records"><span><strong>预设工作台</strong><small>创建、确认删除和反馈</small></span><span aria-hidden="true">↗</span></a>
        <a className="rw-pressable" href="#/patterns/model-admin"><span><strong>模型服务管理台</strong><small>筛选、跨页选择、批量操作与局部失败重试</small></span><span aria-hidden="true">↗</span></a>
        <a className="rw-pressable" href="#/patterns/task-queue"><span><strong>后台任务队列</strong><small>提交、进度、重试和详情</small></span><span aria-hidden="true">↗</span></a>
      </div>
    </section>}
    <section aria-labelledby="catalog-heading" className="docs-index">
      <div className="docs-index-title"><h2 id="catalog-heading">{query ? '搜索结果' : '组件目录'}</h2><span>{String(results.length).padStart(2, '0')} / {catalog.length}</span></div>
      {results.length > 0 ? <div className="docs-tiles">{results.map(item => <a key={item.id} className="rw-pressable" href={componentUrl(item.id)} onClick={onOpen}>
        <span><strong>{item.name}</strong><small>{item.title}</small></span><span aria-hidden="true">↗</span>
      </a>)}</div> : <p>没找到组件。试试「按钮」、Slider 或 disabled。</p>}
    </section>
  </>;
}

export function DocsApp() {
  const [route, setRoute] = useState(() => window.location.hash);
  const [scheme, setScheme] = useState<ColorScheme>('light');
  const [wildness, setWildness] = useState<Wildness>('wild');
  const [query, setQuery] = useState('');
  const [navOpen, setNavOpen] = useState(false);
  const search = useRef<HTMLInputElement>(null);
  const main = useRef<HTMLElement>(null);
  const spec = catalog.find(item => componentUrl(item.id) === route);
  const results = searchCatalog(query);
  const notFound = route.startsWith('#/components/') && !spec;
  useEffect(() => {
    const onRoute = () => { setRoute(window.location.hash); setNavOpen(false); window.scrollTo(0, 0); if (document.activeElement !== search.current) main.current?.focus({ preventScroll: true }); };
    const shortcuts = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault(); search.current?.focus(); search.current?.select();
      }
    };
    window.addEventListener('hashchange', onRoute); window.addEventListener('keydown', shortcuts);
    return () => { window.removeEventListener('hashchange', onRoute); window.removeEventListener('keydown', shortcuts); };
  }, []);
  useEffect(() => { document.title = spec ? spec.name + ' / Wild UI' : 'Wild UI · 组件文档'; }, [spec]);
  return <Theme className="docs-shell" scheme={scheme} wildness={wildness}>
    <header className="docs-bar"><div className="docs-frame docs-bar-inner">
      <a href="#/" className="docs-brand"><i aria-hidden="true">W</i><span>Wild UI<small>Inkloom 开源组件库</small></span></a>
      <nav aria-label="站点导航"><a className="rw-pressable" href="#/" aria-current="page">组件文档</a><a className="rw-pressable" href="#/examples">场景</a><a className="rw-pressable" href={repo}>GitHub ↗</a></nav>
    </div></header>
    <div className="docs-frame docs-layout">
      <aside className="docs-side">
        <form role="search" onSubmit={e => e.preventDefault()}>
          <TextField ref={search} type="search" label="搜索组件" placeholder="按钮 / Button" value={query} enterKeyHint="search" onChange={e => setQuery(e.currentTarget.value)} onKeyDown={e => {
            if (e.key !== 'Enter' || e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return;
            e.preventDefault();
            if (results[0] && query.trim()) { window.location.hash = componentUrl(results[0].id); setQuery(''); main.current?.focus({ preventScroll: true }); }
          }} />
          <kbd aria-hidden="true">⌘ / Ctrl K</kbd>
          <span className="rw-sr-only" role="status">{results.length} 项匹配</span>
        </form>
        <button type="button" className="docs-nav-toggle rw-pressable" aria-controls="component-nav" aria-expanded={navOpen || Boolean(query)} onClick={() => { if (query) setQuery(''); else setNavOpen(!navOpen); }}>{navOpen || query ? '收起' : '展开'}组件目录</button>
        <nav id="component-nav" className={navOpen || query ? 'is-open' : ''} aria-label="组件目录">
          <a className="rw-pressable" href="#/patterns/production-foundations">生产接入示例</a>
          {categories.filter(category => results.some(item => item.category === category)).map(category => <div className="docs-nav-group" key={category}>
            <h2>{category}</h2>
            {results.filter(item => item.category === category).map(item => <a key={item.id} className="rw-pressable" href={componentUrl(item.id)} onClick={() => setQuery('')} aria-current={spec?.id === item.id ? 'page' : undefined}>{item.name}<small>{item.title}</small></a>)}
          </div>)}
          {results.length === 0 && <p>暂无匹配</p>}
        </nav>
      </aside>
      <main ref={main} tabIndex={-1} className="docs-main">
        <div className="docs-toolbar"><Badge>{spec ? spec.category : 'REACT / 0.1'}</Badge><div>
          <DemoSelect label="视觉强度" value={wildness} options={levels.map(value => ({ value, label: levelLabels[value] }))} onValueChange={value => { if (value) setWildness(value as Wildness); }} />
          <Switch label="暗色" checked={scheme === 'dark'} onChange={e => setScheme(e.currentTarget.checked ? 'dark' : 'light')} />
        </div></div>
        {route === '#/patterns/production-foundations' ? <ProductionFoundations /> : spec ? <ComponentPage key={spec.id} spec={spec} scheme={scheme} wildness={wildness} /> : notFound
          ? <div className="docs-intro"><h1>组件不存在</h1><p><a href="#/">返回组件目录</a></p></div>
          : <Overview results={results} query={query.trim()} onOpen={() => setQuery('')} />}
      </main>
    </div>
  </Theme>;
}

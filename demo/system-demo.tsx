import { useRef, useState } from 'react';
import { Badge, Button, Card, CodeBlock, DataTable, Input, LocaleProvider, Pagination, Segmented, Switch, Theme,
  type Density, type Locale } from '../src';
import './system-demo.css';

const models = ['Atlas Chat', 'Birch Embed', 'Cedar Vision', 'Delta Code', 'Ember Audio', 'Fern Chat',
  'Glide Embed', 'Harbor Code', 'Iris Chat', 'Juniper Audio', 'Kite Vision', 'Lumen Chat'].map((name, i) => ({
    name, online: i % 4 !== 2, requests: 12650 + 7451 * i, latency: 142 + (i * 43) % 260,
  }));
const pageSize = 5;

export default function SystemDemo() {
  const [locale, setLocale] = useState<Locale>('zh-CN');
  const [density, setDensity] = useState<Density>('comfortable');
  const [dark, setDark] = useState(false);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const input = useRef<HTMLInputElement>(null);
  const en = locale === 'en-US';
  const scheme = dark ? 'dark' : 'light';
  const matches = models.filter(row => row.name.toLowerCase().includes(query.trim().toLowerCase()));
  const start = (page - 1) * pageSize;
  const title = en ? 'Model directory' : '模型目录';
  const code = [
    'import { LocaleProvider, Theme, Pagination } from "wild-ui";',
    'import "wild-ui/styles.css";', '',
    '<LocaleProvider locale="' + locale + '">',
    '  <Theme density="' + density + '" scheme="' + scheme + '" wildness="wild">',
    '    <Pagination page={page} total={12} pageSize={5} onPageChange={setPage} />',
    '  </Theme>', '</LocaleProvider>',
  ].join('\n');
  function filter(text: string) { setQuery(text); setPage(1); }
  function clear() { filter(''); input.current?.focus(); }

  return <LocaleProvider locale={locale}>
    <Theme className="system-page" scheme={scheme} wildness="wild" density={density}>
      <main>
        <nav>
          <a href="#/">{en ? '← Components' : '← 组件文档'}</a>
          <a href="#/patterns/model-admin">{en ? 'Model admin ↗' : '模型服务管理台 ↗'}</a>
        </nav>
        <header>
          <p>WILD UI / DESIGN SYSTEM</p>
          <h1>{en ? 'Interface settings' : '界面设置'}</h1>
          <p>{en ? 'Switch language, density or theme without losing your search or page.'
            : '切换语言、密度和明暗主题，当前搜索与页码会保留。'}</p>
        </header>
        <section className="system-settings" aria-label={en ? 'Preferences' : '显示偏好'}>
          <Segmented label={en ? 'Language' : '语言'} value={locale}
            options={[{ value: 'zh-CN', label: '中文' }, { value: 'en-US', label: 'English' }]}
            onValueChange={next => setLocale(next as Locale)}/>
          <Segmented label={en ? 'Density' : '密度'} value={density} options={[
            { value: 'comfortable', label: en ? 'Comfortable' : '舒适' },
            { value: 'compact', label: en ? 'Compact' : '紧凑' },
          ]} onValueChange={next => setDensity(next as Density)}/>
          <Switch label={en ? 'Dark mode' : '暗色模式'} checked={dark} onChange={e => setDark(e.target.checked)}/>
        </section>
        <Card className="system-example">
          <div className="system-search">
            <h2>{title}</h2>
            <Input type="search" ref={input} value={query} onChange={e => filter(e.target.value)}
              aria-label={en ? 'Search models' : '搜索模型'} placeholder={en ? 'Search models' : '搜索模型'}/>
            <Button variant="secondary" disabled={!query} onClick={clear}>{en ? 'Reset' : '重置'}</Button>
          </div>
          <DataTable caption={title} rows={matches.slice(start, start + pageSize)} getRowId={row => row.name}
            filtered={!!query} onClearFilters={clear} responsive="cards" responsiveBreakpoint={540}
            columns={[
              { id: 'model', header: en ? 'Model' : '模型', rowHeader: true, cell: row => row.name },
              { id: 'status', header: en ? 'Status' : '状态', cell: row =>
                <Badge tone={row.online ? 'success' : 'neutral'}>{row.online ? en ? 'Online' : '运行中' : en ? 'Offline' : '已停用'}</Badge> },
              { id: 'requests', header: en ? 'Requests · 24h' : '请求量 · 24h', cell: row => row.requests.toLocaleString(locale) },
              { id: 'latency', header: en ? 'P95 latency' : 'P95 延迟', cell: row => row.online ? row.latency + ' ms' : '—' },
            ]}/>
          <Pagination page={page} total={matches.length} pageSize={pageSize} onPageChange={setPage}/>
        </Card>
        <CodeBlock label={en ? 'Current settings' : '当前配置示例'} language="tsx" code={code}/>
      </main>
    </Theme>
  </LocaleProvider>;
}

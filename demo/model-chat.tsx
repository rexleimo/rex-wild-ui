import { useMemo, useState, type ReactNode } from 'react';
import { AIChat, Button, Composer, Drawer, ModelSelector, type AIChatRequest, type ComposerDraft, type MessagePart, type ModelOption } from '../src';
import type { ModelSettings } from './model-form';
import { useModelCheckpoints, type LimitState } from './model-checkpoints';
import { modelDiff } from './model-diff';
import { useModelTests } from './model-tests';

type ChatModel = ModelSettings & LimitState & { id: string; requests: number; latency: number };
const prompts = ['运行模型测试', '生成服务巡检报告', '调整并发上限', '对比调用代码', '对比服务文案',
  '介绍一下你的能力', '用表格列出服务配置', '给我一段调用示例', '模拟工具失败'];
const commands = [
  { name: 'report', label: '服务巡检', prompt: '生成服务巡检报告' },
  { name: 'config', label: '配置表格', prompt: '用表格列出服务配置' },
  { name: 'example', label: '调用示例', prompt: '给我一段调用示例' },
  { name: 'stats', label: '统计粘贴文本', prompt: '统计附件的字数和行数' },
  { name: 'tune', label: '调整并发上限', prompt: '调整并发上限' },
  { name: 'diff', label: '对比调用代码', prompt: '对比调用代码' },
  { name: 'edit', label: '对比服务文案', prompt: '对比服务文案' },
  { name: 'test', label: '运行模型测试', prompt: '运行模型测试' },
];

function composerOptions(model: ChatModel) {
  return {
    commands, characterBudget: 32000, placeholder: '输入消息，@ 引用，/ 指令',
    references: [
      { id: 'model', label: '当前模型', description: model.name, content: model.name + ' · ' + model.family + ' · ' + model.id },
      { id: 'config', label: '部署配置', description: model.region,
        content: model.region + '，版本 ' + model.version + '，并发上限 ' + model.concurrency + '。' },
      { id: 'usage', label: '近 24 小时指标', description: '请求数与延迟',
        content: model.requests ? model.requests.toLocaleString('zh-CN') + ' 次请求，P95 延迟 ' + model.latency + ' ms。' : '暂无请求记录。' },
    ],
  };
}

function reply(model: ChatModel, { messages, attempt }: AIChatRequest) {
  const prompt = messages.at(-1)!.content;
  const previous = messages.at(-3)?.content;
  const intro = attempt % 2 === 1 ? '## ' + model.name + ' · ' + model.family : '## ' + model.family + '服务概览';
  const config = [
    '| 配置项 | 当前值 |', '| --- | --- |',
    '| 部署区域 | ' + model.region + ' |', '| 版本 | ' + model.version + ' |',
    '| 并发上限 | ' + model.concurrency + ' |', '| 近 24 小时请求 | ' + model.requests.toLocaleString('zh-CN') + ' |',
    '| P95 延迟 | ' + (model.requests ? model.latency + ' ms' : '暂无记录') + ' |',
  ].join('\n');
  const payload = JSON.stringify({ model: model.id, messages: [{ role: 'user', content: '你好' }], stream: true }, null, 2);
  const example = [
    '下面是 **请求参数示例**，可以复制后调整输入内容。', '',
    '```json', payload,
    '```', '', '示例只展示请求格式，实际地址和鉴权方式由服务端提供。',
  ].join('\n');
  const welcome = '我是 **' + model.name + '**，用途是 **' + model.family + '**。当前演示可以帮你查看服务信息。';
  const options = ['查看部署区域、版本与并发上限', '用表格对比请求量与延迟', '生成可复制的 `JSON` 调用示例'];
  if (attempt % 2 === 0) options.reverse();
  const context = /你好|介绍|能力/.test(prompt) ? welcome :
    '已收到你的消息。这是 **本地模拟回复**，可以继续询问模型配置或调用方式。';
  const latency = model.requests ? 'P95 延迟为 **' + model.latency + ' ms**。' : '暂无延迟样本。';
  const summary = '**' + model.name + '** 正在' + model.region + '运行。近 24 小时处理了 **' +
    model.requests.toLocaleString('zh-CN') + '** 次请求，' + latency;
  let text = [intro, context, options.map(item => '- ' + item).join('\n'), config].join('\n\n');
  let result: Extract<MessagePart, { type: 'artifact' }> = {
    id: 'result', type: 'artifact', kind: 'table', title: model.name + ' 服务配置表', version: attempt, content: config,
  };
  if (/巡检|报告|模拟工具失败/.test(prompt)) {
    text = summary + '\n\n' + (attempt % 2 ? '已整理部署配置和用量，完整数据见下方报告。' : '报告包含当前版本和并发上限，可下载留存。');
    result = { ...result, kind: 'doc', title: model.name + ' 服务巡检报告',
      content: [intro, summary, '### 服务配置与用量', config, '数据来自模型服务管理台的本地演示记录。'].join('\n\n') };
  } else if (/代码|示例|调用|json|api/i.test(prompt)) {
    text = (attempt % 2 ? '## 流式调用' : '## 如何设置请求参数') + '\n\n' + example;
    result = { ...result, kind: 'code', title: model.name + ' 调用参数', language: 'json', content: payload };
  } else if (/表格|配置|并发|延迟|版本|区域|请求量/.test(prompt)) {
    text = intro + '\n\n' + config + '\n\n当前模型处于 **运行中**。';
  } else if (previous && /上[一个条轮]|刚才|之前/.test(prompt)) {
    text = '上一轮你问的是\n\n' + previous.split('\n').map(line => '> ' + line).join('\n') +
      '\n\n本次对话使用 **' + model.name + '**，目前是第 ' + ((messages.length + 1) / 2) + ' 轮。';
  }
  const { references, attachments } = messages.at(-1)!;
  const notes = [
    ...references?.map(ref => '**' + ref.label + '**　' + ref.content) ?? [],
    ...attachments?.map(file => '**' + file.name + '**　' + Array.from(file.content).length +
      ' 字，' + file.content.split(/\r\n?|\n/).length + ' 行。') ?? [],
  ].join('\n\n');
  if (notes) {
    if (!prompt || prompt.includes('统计附件')) {
      text = notes;
      result = { ...result, kind: 'doc', title: '输入内容摘要', content: notes };
    } else {
      text = notes + '\n\n' + text;
      if (result.kind === 'doc') result.content += '\n\n### 本轮输入\n\n' + notes;
    }
  }
  return { text, result };
}

function delay(signal: AbortSignal, ms = 65) {
  return new Promise<void>(resolve => {
    const timer = setTimeout(finish, ms);
    function finish() {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    }
    signal.addEventListener('abort', finish, { once: true });
  });
}

async function* streamModel(model: ChatModel, request: AIChatRequest): AsyncGenerator<string | MessagePart> {
  const { signal, messages, attempt } = request;
  const start = performance.now();
  const summary = { id: 'summary', type: 'reasoning', content: '核对 ' + model.name + ' 的部署配置，汇总近 24 小时的请求量和延迟。' } as const;
  yield { ...summary, status: 'streaming' };
  await delay(signal, 950);
  if (signal.aborted) return;
  yield { ...summary, status: 'done', durationMs: performance.now() - start };
  const tool = { id: 'service', type: 'tool', name: '查询模型服务', input: { model: model.id, hours: 24 } } as const;
  const started = performance.now();
  yield { ...tool, status: 'running' };
  await delay(signal, 900);
  if (signal.aborted) return;
  if (messages.at(-1)?.content === '模拟工具失败' && attempt === 1) {
    yield { ...tool, status: 'error', error: '模拟查询超时，请重新生成以重试。' };
    return;
  }
  yield { ...tool, status: 'success', durationMs: performance.now() - started,
    output: { version: model.version, region: model.region, concurrency: model.concurrency,
      requests: model.requests, p95_ms: model.requests ? model.latency : null } };
  const { text, result } = reply(model, request);
  const chars = Array.from(text);
  for (let i = 0; i < chars.length && !signal.aborted; i += 6) {
    await delay(signal);
    if (!signal.aborted) yield chars.slice(i, i + 6).join('');
  }
  if (signal.aborted) return;
  yield { id: 'sources', type: 'citation', sources: [
    { id: 'config', title: model.name + ' · 部署记录', publisher: '管理台 · 本地模型配置',
      excerpt: model.region + '，版本 ' + model.version + '，并发上限 ' + model.concurrency + '。' },
    { id: 'usage', title: '近 24 小时服务指标', publisher: '管理台 · 模拟用量',
      excerpt: model.requests ? model.requests.toLocaleString('zh-CN') + ' 次请求，P95 延迟 ' + model.latency + ' ms。' : '暂无请求记录。' },
  ] };
  yield result;
}

function DemoChat({ model, selector, onChange }: { model: ChatModel; selector?: ReactNode; onChange: (next: LimitState) => void }) {
  const { tasks, header, propose } = useModelCheckpoints(model, onChange);
  const { testResults, startTests } = useModelTests(model);
  return <AIChat contextWindow={8192} assistant={model.name} tasks={{ ...tasks, testResults }} header={header}
    composer={{ ...composerOptions(model), modelSelector: selector }} suggestions={prompts} empty={<>
    <strong>与 {model.name} 对话</strong>
    <p>试试运行模型测试，查看失败详情并重新运行。</p>
  </>} stream={async function* (request) {
    const prompt = request.messages.at(-1)!.content.trim();
    if (/^(运行模型测试|运行测试|测试结果|测试模型|\/test)$/.test(prompt)) {
      yield startTests();
      return;
    }
    if (/^(对比调用代码|代码对比|代码差异|\/diff)$/.test(prompt)) {
      yield modelDiff(model, 'code');
      return;
    }
    if (/^(对比服务文案|文本对比|文本差异|\/edit)$/.test(prompt)) {
      yield modelDiff(model, 'text');
      return;
    }
    const proposal = propose(prompt);
    if (proposal) yield* proposal;
    else yield* streamModel(model, request);
  }}/>;
}

function option(model: ChatModel): ModelOption {
  return { id: model.id, label: model.name, capabilities: [model.family], provider: model.region,
    unavailableReason: model.online ? undefined : '模型已停用' };
}

export function ModelChat({ initial, models, onLimitChange }: {
  initial: ChatModel; models: readonly ChatModel[]; onLimitChange: (id: string, next: LimitState) => void;
}) {
  const [id, setId] = useState(initial.id);
  const [query, setQuery] = useState('');
  const model = models.find(row => row.id === id) ?? initial;
  const results = useMemo(() => {
    const term = query.toLowerCase().trim();
    const options: ModelOption[] = [];
    for (const row of models) {
      if (!term || [row.name, row.family, row.region].some(value => value.toLowerCase().includes(term))) {
        options.push(option(row));
        if (options.length === 30) break;
      }
    }
    return options;
  }, [models, query]);
  return <>
    <div className="model-chat-header">
      <div><Drawer.Title>模型对话</Drawer.Title><Drawer.Close render={<Button size="sm" variant="secondary"/>}>关闭对话</Drawer.Close></div>
      <Drawer.Description>本地模拟。切换模型或关闭抽屉会清空对话，保留本页检查点。</Drawer.Description>
    </div>
    <DemoChat key={model.id} model={model} onChange={next => onLimitChange(model.id, next)} selector={
      <ModelSelector value={option(model)} items={results} onQueryChange={setQuery} onValueChange={next => setId(next.id)}
        footer={results.length === 30 ? <small>显示前 30 项，可按名称、用途或区域搜索。</small> : undefined}/>
    }/>
  </>;
}

const atlas = { id: 'atlas', name: 'Atlas Chat', online: true, region: '华东 · 上海', family: '对话',
  concurrency: 64, version: 'v1.0.0', requests: 12400, latency: 110 };

export function AIChatPreview() {
  const [model, setModel] = useState<ChatModel>(atlas);
  return <DemoChat model={model} onChange={next => setModel(previous => ({ ...previous, ...next }))}/>;
}

export function ComposerPreview() {
  const [draft, setDraft] = useState<ComposerDraft>({ text: '' });
  const [sent, setSent] = useState<ComposerDraft>();
  return <div className="composer-example">
    <p role="status">{sent ? '已发送 ' + (sent.references?.length ?? 0) + ' 条引用、' + (sent.attachments?.length ?? 0) + ' 个附件。' + sent.text
      : '输入 @ 或 / 试试，也可以粘贴一段 500 字以上的文本。'}</p>
    <Composer {...composerOptions(atlas)} value={draft} onChange={setDraft}
      onSend={message => { setSent(message); setDraft({ text: '' }); }}/>
  </div>;
}

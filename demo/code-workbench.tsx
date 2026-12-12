import { useRef, useState } from 'react';
import { AIChat, ConversationHistory, type ChatSession, type MessagePart, Button, Checkpoint, CodeBlock, Confirmation, DiffView, Empty, type AIChatRequest, type CodeSnippet, type DiffReview } from '../src';

const sample = `export function formatRequests(count: number) {
  return count.toLocaleString('zh-CN') + ' 次';
}`;

async function* respond({ messages, signal, attempt }: AIChatRequest): AsyncGenerator<string | MessagePart> {
  const latest = messages[messages.length - 1];
  const kind = /json/i.test(latest.content) ? 'json' : /markdown/i.test(latest.content) ? 'markdown'
    : /代码预览/.test(latest.content) ? 'code' : null;
  if (kind) {
    const result = {
      json: { title: '指标配置', content: '{"metric":"requests","period":"24h","enabled":true}' },
      markdown: { title: '指标说明', content: '## 请求量\n\n统计近 **24 小时** 的请求总数。\n\n- 单位为次\n- 刷新间隔为两小时' },
      code: { title: '请求量格式化', content: sample, language: 'ts' },
    };
    yield { id: 'preview', type: 'artifact', kind, ...result[kind], version: attempt };
    return;
  }
  const supplied = latest.attachments?.[0]?.content ?? latest.references?.[0]?.content;
  const code = supplied ?? (/延迟/.test(latest.content)
    ? "export function formatLatency(ms: number) {\n  return Math.round(ms) + ' ms';\n}"
    : sample);
  const fence = '`'.repeat((code.match(/`+/g) ?? []).reduce((n, run) => Math.max(n, run.length + 1), 3));
  const intro = supplied ? '已取出第一份附件或引用的内容。' : '这里是一个用于模型指标的格式化函数。';
  yield { type: 'tool' as const, id: 'prepare', name: '整理代码片段', status: 'running' as const };
  await new Promise(resolve => setTimeout(resolve, 400));
  if (signal.aborted) return;
  yield { type: 'tool' as const, id: 'prepare', name: '整理代码片段', status: 'success' as const, output: code.length + ' 字符' };
  for (const chunk of [intro, '可以打开画布编辑并查看差异。\n\n', fence + (supplied ? 'text' : 'ts') + '\n', code, '\n' + fence]) {
    if (signal.aborted) return;
    yield chunk;
    await new Promise(resolve => setTimeout(resolve, 160));
  }
}

type Snapshot = CodeSnippet & { title: string };
const version = (i: number) => 'CP-' + String(i + 1).padStart(2, '0');

type Conversation = { id: string; name?: string; session?: ChatSession };

function describe({ id, name, session }: Conversation) {
  const prompts = session?.turns.map(turn => turn.prompt.text) ?? [];
  const answers = session?.turns.flatMap(turn => turn.answers.flatMap(answer => answer.parts.map(part =>
    part.type === 'text' ? part.markdown : part.type === 'artifact' ? part.title + ' ' + part.content : ''))) ?? [];
  return { id, title: name || prompts[0]?.slice(0, 28) || '新会话 ' + id, searchText: [...prompts, ...answers].join(' ') };
}

export function CodeWorkbench() {
  const nextId = useRef(2);
  const [sessions, setSessions] = useState<Conversation[]>([{ id: '1' }]);
  const [active, setActive] = useState('1');
  function create() {
    const id = String(nextId.current++);
    setSessions(previous => [{ id }, ...previous]);
    setActive(id);
  }
  function update(id: string, patch: Partial<Conversation>) {
    setSessions(previous => previous.map(item => item.id === id ? { ...item, ...patch } : item));
  }
  function remove(id: string) {
    const remaining = sessions.filter(item => item.id !== id);
    setSessions(remaining);
    if (!remaining.length) create();
    else if (active === id) setActive(remaining[0].id);
  }
  const selected = sessions.find(item => item.id === active)!;
  const [versions, setVersions] = useState<Snapshot[]>([]);
  const [index, setIndex] = useState(0);
  const current = versions[index];
  const [draft, setDraft] = useState('');
  const [review, setReview] = useState<DiffReview>();
  const [revision, setRevision] = useState(0);
  const [replacement, setReplacement] = useState<CodeSnippet>();
  const [notice, setNotice] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const dirty = !!current && draft !== current.code;
  function load(snippet: CodeSnippet, title: string) {
    setVersions([...versions, { ...snippet, title }]);
    setIndex(versions.length);
    setDraft(snippet.code);
    setReview(undefined);
    setNotice('已保存 ' + version(versions.length));
  }
  function open(snippet: CodeSnippet) {
    if (dirty) setReplacement(snippet);
    else if (current?.code !== snippet.code || current?.language !== snippet.language) load(snippet, '打开代码');
    heading.current?.focus();
    heading.current?.scrollIntoView({ block: 'nearest' });
  }
  function edit(value: string) {
    setDraft(value);
    setReview(undefined);
    setNotice('');
  }

  return <div className="ai-code-grid">
    <section className="ai-review-panel" aria-label="代码对话">
      <header className="ai-review-panel-heading"><h1>代码助手</h1><ConversationHistory items={sessions.map(describe)} current={active}
        onSelect={setActive} onCreate={create} onDelete={remove} onRename={(id, name) => update(id, { name })}
        description="记录仅保留在本页，刷新后清空。切换会话会停止生成，右侧画布独立保留。"/></header>
      <div className="ai-session-title"><strong>{describe(selected).title}</strong><small>本地模拟 · 不执行代码</small></div>
      <AIChat key={active} contextWindow={4096} initialSession={selected.session}
        onSessionChange={session => update(active, { session })} label="代码对话记录" assistant="代码助手" stream={respond} onOpenCode={open}
        suggestions={['生成请求量格式化函数', '生成延迟格式化函数', '生成 JSON 配置', '生成 Markdown 说明', '生成代码预览']}
        empty={<><strong>从一段代码开始</strong><p>选择示例，或粘贴长代码作为附件。打开画布后可以编辑、对比并恢复历史版本。</p></>}
        composer={{ placeholder: '输入 / 选择示例，@ 引用代码', characterBudget: 8000,
          commands: [{ name: 'latency', label: '格式化延迟', prompt: '生成延迟格式化函数' },
            { name: 'json', label: 'JSON 配置', prompt: '生成 JSON 配置' },
            { name: 'md', label: 'Markdown 说明', prompt: '生成 Markdown 说明' },
            { name: 'code', label: '代码预览', prompt: '生成代码预览' }],
          references: [{ id: 'sample', label: '请求量示例', content: sample },
            ...(current ? [{ id: 'draft', label: '画布草稿', content: draft }] : [])] }} />
    </section>
    <section className="ai-review-panel" aria-labelledby="code-canvas-title">
      <header className="ai-review-panel-heading">
        <h2 tabIndex={-1} id="code-canvas-title" ref={heading}>代码画布</h2>
        <small>{current ? version(index) + ' · ' + (current.language || 'text') : '等待打开'}</small>
      </header>
      <div className="ai-code-body">
        {!current ? <Empty title="还没有代码" description="在助手回复的代码块上选择「打开画布」。" /> : <>
          {replacement && <Confirmation title="替换未保存的草稿？" danger approveLabel="替换草稿" declineLabel="保留草稿"
            onDecision={yes => { if (yes) load(replacement, '打开代码'); setReplacement(undefined); }}>
            当前草稿将被替换，已保存的检查点仍可恢复。
          </Confirmation>}
          <label>编辑代码<textarea className="rw-input" value={draft} spellCheck={false}
            disabled={Boolean(replacement)} onChange={e => edit(e.currentTarget.value)} /></label>
          <div className="ai-code-actions">
            <Button size="sm" variant="quiet" disabled={!dirty || !!replacement} onClick={() => edit(current.code)}>撤销草稿</Button>
            <span role="status">{notice || (dirty ? '草稿未保存' : '')}</span>
          </div>
          {dirty && !replacement && <>
            <DiffView key={revision} label="草稿差异" kind="code" before={current.code} after={draft} defaultMode="unified" onReviewChange={setReview}/>
            {review?.pending === 0 && review.result !== current.code &&
              <Confirmation key={review.result} title="保存已采纳的修改？" approveLabel="确认保存" declineLabel="继续编辑"
                onDecision={yes => {
                  if (yes) load({ code: review.result, language: current.language }, '采纳修改');
                  else { edit(review.result); setRevision(value => value + 1); setNotice('已保留采纳内容，请继续编辑'); }
                }}>
                仅保存到本页，刷新后清空。<CodeBlock code={review.result} label="待保存内容" language={current.language}/>
              </Confirmation>}
          </>}
          <details><summary>查看并复制草稿</summary><CodeBlock label="画布草稿" code={draft} language={current.language}/></details>
          <h3>版本检查点</h3>
          {versions.map((item, i) => <Checkpoint key={i} title={item.title} version={version(i)} current={index === i}
            inactive={i > index} impact="恢复后将替换当前草稿，已保存的版本会保留。"
            disabledReason={replacement ? '请先处理替换请求' : undefined}
            onRestore={() => { setIndex(i); edit(item.code); setNotice('已恢复 ' + version(i)); }} />)}
        </>}
      </div>
    </section>
  </div>;
}

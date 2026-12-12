'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Button } from './button.js';
import { Context } from './context.js';
import { Chat } from './chat-shell.js';
import { OpenCodeContext, type CodeSnippet } from './code-block.js';
import { Composer, type ComposerOptions, type ComposerDraft } from './composer.js';
import { Message, type MessageState } from './message.js';
import { StreamingMarkdown } from './streaming-markdown.js';
import { PartView, type ChatTasks, type MessagePart, type ReviewCache } from './message-parts.js';

export interface AIChatMessage extends Pick<ComposerDraft, 'references' | 'attachments'> {
  role: 'user' | 'assistant';
  content: string;
}
export interface AIChatRequest {
  messages: readonly AIChatMessage[];
  signal: AbortSignal;
  /** One-based generation number for the current prompt. */
  attempt: number;
}
export interface AIChatProps {
  /** Strings append text. A structured snapshot replaces the part with the same ID in place. */
  stream: (request: AIChatRequest) => AsyncIterable<string | MessagePart>;
  assistant?: string;
  label?: string;
  empty?: ReactNode;
  suggestions?: readonly string[];
  composer?: ComposerOptions;
  tasks?: ChatTasks;
  /** Set a distinct React key for each session. Interrupted replies reopen as stopped. */
  initialSession?: ChatSession;
  onSessionChange?: (session: ChatSession) => void;
  contextWindow?: number;
  countTokens?: (text: string) => number;
  header?: ReactNode;
  /** Enable opening completed code blocks in a host-owned editor. */
  onOpenCode?: (snippet: CodeSnippet) => void;
}

interface Answer { parts: MessagePart[]; status?: MessageState }
interface Turn { prompt: ComposerDraft; answers: Answer[]; selected: number }

export interface ChatSession { draft: ComposerDraft; turns: Turn[]; includeHistory?: boolean }

/** Approximate plain text only. Supply the model's tokenizer for model-specific counts. */
export function estimateTokens(text: string) {
  let units = 0;
  for (const char of text) units += char.codePointAt(0)! < 128 ? 1 : 4;
  return Math.ceil(units / 4);
}

function restoreTurns(turns: Turn[]) {
  return turns.map(turn => ({ ...turn, answers: turn.answers.map((answer): Answer => answer.status === 'streaming'
    ? { status: 'stopped', parts: finishParts(answer.parts, 'stopped') } : answer) }));
}

function userMessage({ text, references, attachments }: ComposerDraft): AIChatMessage {
  const message: AIChatMessage = { role: 'user', content: text };
  if (references?.length) message.references = references;
  if (attachments?.length) message.attachments = attachments;
  return message;
}

function updateParts(parts: MessagePart[], chunk: string | MessagePart): MessagePart[] {
  if (typeof chunk === 'string') {
    if (!chunk) return parts;
    const previous = parts.at(-1);
    if (previous?.type === 'text' && previous.streaming !== false) {
      return [...parts.slice(0, -1), { ...previous, markdown: previous.markdown + chunk }];
    }
    return [...parts, { type: 'text', id: 'delta-' + parts.length, markdown: chunk }];
  }
  // Structured IDs and the generated IDs for plain deltas have separate namespaces.
  const snapshot = { ...chunk, id: 'part-' + chunk.id };
  const index = parts.findIndex(part => part.id === snapshot.id);
  if (index < 0) return [...parts, snapshot];
  return parts.map((part, i) => i === index ? snapshot : part);
}

function finishParts(parts: MessagePart[], status?: MessageState): MessagePart[] {
  return parts.map(part => {
    if (part.type === 'reasoning' && part.status === 'streaming') {
      return { ...part, status: status === 'stopped' ? 'stopped' : status === 'error' ? 'error' : 'done' };
    }
    if (part.type === 'tool' && (part.status === 'queued' || part.status === 'running')) {
      return { ...part, status: status === 'stopped' ? 'cancelled' : 'error' };
    }
    if (part.type === 'text' && part.streaming && !status) return { ...part, streaming: false };
    return part;
  });
}

// Keep UI-only summaries, source metadata and tool diagnostics out of subsequent prompts.
function answerContent(parts: MessagePart[]) {
  return parts.map(part => part.type === 'text' ? part.markdown : part.type === 'artifact' ? part.content : '')
    .filter(Boolean).join('\n\n');
}

function historyMessages(turns: Turn[]) {
  const messages: AIChatMessage[] = [];
  for (const turn of turns) {
    const content = answerContent(turn.answers[turn.selected].parts);
    if (content) messages.push(userMessage(turn.prompt), { role: 'assistant', content });
  }
  return messages;
}

function countMessage(message: AIChatMessage, count: (text: string) => number) {
  return count(message.content) + [...message.attachments ?? [], ...message.references ?? []]
    .reduce((total, item) => total + count(item.content), 0);
}

export interface AssistantTurnProps {
  label?: string;
  markdown?: string;
  parts?: readonly MessagePart[];
  tasks?: ChatTasks;
  actionable?: boolean;
  status?: MessageState;
  onRegenerate?: () => void;
  branch?: { current: number; total: number; onChange: (index: number) => void };
}

export function AssistantTurn({ label, markdown, parts, status, onRegenerate, branch, tasks, actionable = true }: AssistantTurnProps) {
  const generating = status === 'streaming';
  // Regenerated answers can reuse part IDs. Associate decisions with the exact snapshot.
  const [reviews] = useState<ReviewCache>(() => new WeakMap());
  return <Message role="assistant" label={label} status={status} actions={!generating && (branch || onRegenerate) && <>
    {branch && <div className="rw-answer-versions" role="group" aria-label="回答版本">
      <Button size="sm" variant="quiet" aria-label="上一版回答" disabled={branch.current === 0}
        onClick={() => branch.onChange(branch.current - 1)}>‹</Button>
      <span>{branch.current + 1} / {branch.total}</span>
      <Button size="sm" variant="quiet" aria-label="下一版回答" disabled={branch.current + 1 >= branch.total}
        onClick={() => branch.onChange(branch.current + 1)}>›</Button>
    </div>}
    {onRegenerate && <Button size="sm" variant="secondary" onClick={onRegenerate}>重新生成</Button>}
  </>}>
    {parts ? <div className="rw-message-parts" key={branch?.current ?? 0}>
      {parts.map((part, index) => <PartView key={part.id} part={part} tasks={tasks} reviews={reviews} actionable={actionable && !status}
        streaming={Boolean(status) && index === parts.length - 1}/>)}
    </div> : <StreamingMarkdown markdown={markdown ?? ''} streaming={Boolean(status)}/>}
    {status === 'error' && <p>未能完成回复，请重新生成。</p>}
  </Message>;
}

export function AIChat({ stream, assistant = '助手', label = 'AI 对话', empty, suggestions, composer, tasks, header, onOpenCode,
  contextWindow, countTokens = estimateTokens, initialSession, onSessionChange }: AIChatProps) {
  const [draft, setDraft] = useState<ComposerDraft>(initialSession?.draft ?? { text: '' });
  const [turns, setTurns] = useState<Turn[]>(() => restoreTurns(initialSession?.turns ?? []));
  const [includeHistory, setIncludeHistory] = useState(initialSession?.includeHistory ?? true);
  const listener = useRef(onSessionChange);
  useEffect(() => { listener.current = onSessionChange; }, [onSessionChange]);
  useEffect(() => { listener.current?.({ draft, turns, includeHistory }); }, [draft, turns, includeHistory]);
  const capacity = contextWindow && contextWindow > 0 ? contextWindow : undefined;
  const historyTokens = useMemo(() => capacity && includeHistory
    ? historyMessages(turns).reduce((total, message) => total + countMessage(message, countTokens), 0) : 0,
    [capacity, includeHistory, turns, countTokens]);
  const used = capacity ? historyTokens + countMessage(userMessage(draft), countTokens) : 0;
  const over = Boolean(capacity && used > capacity);
  const active = useRef<AbortController | null>(null);
  const last = turns.at(-1);
  const busy = last?.answers[last.selected].status === 'streaming';
  const latestAnswer = last?.answers[last.selected];
  const waiting = !latestAnswer?.status && latestAnswer?.parts.some(part => {
    if (part.type !== 'confirmation') return false;
    const record = tasks?.confirmation?.(part.requestId);
    return record && record.state !== 'approved' && record.state !== 'declined';
  });

  useEffect(() => () => { active.current?.abort(); }, []);

  function stop() {
    const controller = active.current;
    if (!controller) return;
    controller.abort();
    active.current = null;
    setTurns(previous => {
      const turn = previous.at(-1)!;
      const answer = turn.answers[turn.selected];
      const stopped: Answer = { parts: finishParts(answer.parts, 'stopped'), status: 'stopped' };
      return [...previous.slice(0, -1), { ...turn, answers: [...turn.answers.slice(0, -1), stopped] }];
    });
  }

  async function generate(prompt: ComposerDraft, regenerate = false) {
    if (waiting || active.current || (!prompt.text.trim() && !prompt.references?.length && !prompt.attachments?.length)) return;
    const history = regenerate ? turns.slice(0, -1) : turns;
    const versions = regenerate && last ? last.answers : [];
    const messages = includeHistory ? historyMessages(history) : [];
    messages.push(userMessage(prompt));
    if (capacity && messages.reduce((sum, m) => sum + countMessage(m, countTokens), 0) > capacity) {
      if (!regenerate) setDraft(prompt);
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    if (!regenerate) setDraft({ text: '' });
    let parts: MessagePart[] = [];
    function publish(status?: MessageState) {
      const answers = [...versions, { parts: status === 'streaming' ? parts : finishParts(parts, status), status }];
      setTurns([...history, { prompt, answers, selected: versions.length }]);
    }
    publish('streaming');
    try {
      const chunks = stream({ messages, signal: controller.signal, attempt: versions.length + 1 });
      for await (const delta of chunks) {
        if (controller.signal.aborted) return;
        parts = updateParts(parts, delta);
        publish('streaming');
      }
      const hasTask = parts.some(part => part.type === 'confirmation' || part.type === 'checkpoint' ||
        part.type === 'diff' || part.type === 'test-results');
      if (!controller.signal.aborted) publish(hasTask || answerContent(parts).trim() ? undefined : 'error');
    } catch {
      if (!controller.signal.aborted) publish('error');
    } finally {
      if (active.current === controller) active.current = null;
    }
  }

  return <Chat className="rw-ai-chat" header={header} label={label} announcement={waiting ? '等待操作确认' : last && !latestAnswer?.status ? '回复已完成' : ''}
    empty={<div className="rw-chat-start">
      {empty ?? <strong>开始对话</strong>}
      {suggestions?.map(prompt => <Button key={prompt} variant="secondary" size="sm"
        onClick={() => void generate({ ...draft, text: prompt })}>{prompt}</Button>)}
    </div>}
    composer={<Composer {...composer} sendDisabled={over} contextBar={capacity && <div className="rw-chat-budget">
      <Context label="预计 Token" usedTokens={used} maxTokens={capacity} parts={[
        { id: 'history', label: '历史消息', tokens: historyTokens },
        { id: 'text', label: '当前输入', tokens: countTokens(draft.text) },
        ...(draft.references ?? []).map(r => ({ id: 'ref-' + r.id, label: '@' + r.label, tokens: countTokens(r.content) })),
        ...(draft.attachments ?? []).map(f => ({ id: 'file-' + f.id, label: f.name, tokens: countTokens(f.content) })),
      ]} actions={!!(draft.attachments?.length || draft.references?.length) &&
        <Button size="sm" variant="secondary" onClick={() => setDraft({ text: draft.text })}>清除引用和附件</Button>}/>
      {turns.length > 0 && <label><input type="checkbox" checked={includeHistory} disabled={busy}
        onChange={e => setIncludeHistory(e.target.checked)}/>携带历史</label>}
      {over && <small role="status">已超出上下文容量，请缩短输入或减少引用。</small>}
    </div>} busy={busy} disabled={waiting} value={draft} onChange={setDraft}
      onSend={prompt => void generate(prompt)} onStop={stop}/>}>
    {turns.length ? turns.map((turn, i) => {
      const answer = turn.answers[turn.selected];
      const latest = i === turns.length - 1;
      return <div className="rw-chat-turn" key={i}>
        <Message role="user">
          {turn.prompt.references?.map(ref => <details key={ref.id} className="rw-sent-item">
            <summary>@{ref.label}</summary><pre>{ref.content}</pre>
          </details>)}
          {turn.prompt.attachments?.map(file => <details key={file.id} className="rw-sent-item">
            <summary>{file.name}</summary><pre>{file.content}</pre>
          </details>)}
          {turn.prompt.text}
        </Message>
        <OpenCodeContext.Provider value={answer.status ? undefined : onOpenCode}>
        <AssistantTurn label={assistant} parts={answer.parts} status={answer.status} tasks={tasks} actionable={latest}
          branch={latest && !waiting && turn.answers.length > 1 ? {
            current: turn.selected, total: turn.answers.length,
            onChange: selected => setTurns([...turns.slice(0, -1), { ...turn, selected }]),
          } : undefined}
          onRegenerate={latest && !waiting ? () => void generate(turn.prompt, true) : undefined}/>
        </OpenCodeContext.Provider>
      </div>;
    }) : null}
  </Chat>;
}

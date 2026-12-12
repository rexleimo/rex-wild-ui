'use client';

import { useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AttachmentItem } from './attachment-item.js';
import { Button } from './button.js';
import { Dialog } from './dialog.js';
import { InputGroup, InputGroupAddon } from './input-group.js';

export interface ComposerReference { id: string; label: string; content: string; description?: string }
export interface ComposerCommand { name: string; label: string; prompt: string }
export interface ComposerAttachment { id: string; name: string; content: string }
export interface ComposerDraft {
  text: string;
  references?: readonly ComposerReference[];
  attachments?: readonly ComposerAttachment[];
}
export interface ComposerOptions {
  references?: readonly ComposerReference[];
  commands?: readonly ComposerCommand[];
  /** Minimum number of pasted Unicode characters to fold. Defaults to 500. */
  pasteThreshold?: number;
  modelSelector?: ReactNode;
  placeholder?: string;
  /** Optional visual reference for draft size in characters, not a token or billing limit. */
  characterBudget?: number;
}
export interface ComposerProps extends ComposerOptions {
  value: ComposerDraft;
  onChange: (draft: ComposerDraft) => void;
  onSend: (draft: ComposerDraft) => void;
  onStop?: () => void;
  disabled?: boolean;
  busy?: boolean;
  sendDisabled?: boolean;
  contextBar?: ReactNode;
  label?: string;
}

type Trigger = '@' | '/';
type Menu = { trigger: Trigger; start: number; end: number; query: string };
const lengthOf = (text: string) => Array.from(text).length;

function triggerAtCaret(input: HTMLTextAreaElement): Menu | null {
  const end = input.selectionEnd;
  if (end !== input.selectionStart) return null;
  // Don't treat the middle of an email address, path or URL as a trigger.
  const match = /(?:^|[\s，。！？、（：\p{Script=Han}])([@/])([^\s@/]*)$/u.exec(input.value.slice(0, end));
  if (!match) return null;
  return { trigger: match[1] as Trigger, start: end - match[2].length - 1, end, query: match[2] };
}

function resize(input: HTMLTextAreaElement) {
  const scroll = input.scrollTop;
  input.style.height = 'auto';
  if (!input.value) return;
  input.style.height = input.scrollHeight + 'px';
  input.scrollTop = scroll;
}

function Preview({ title, content, caption }: { title: string; content: string; caption: string }) {
  return <Dialog.Root>
    <Dialog.Trigger className="rw-composer-preview-trigger" aria-label={caption.startsWith('@') ? '预览 ' + caption : caption + ' ' + title}
      render={<button type="button"/>}>{caption}</Dialog.Trigger>
    <Dialog.Content className="rw-composer-preview">
      <Dialog.Title>{title}</Dialog.Title>
      <Dialog.Description>{lengthOf(content).toLocaleString('zh-CN')} 字</Dialog.Description>
      <pre tabIndex={0} aria-label={title}>{content}</pre>
      <div className="rw-dialog-actions"><Dialog.Close>关闭预览</Dialog.Close></div>
    </Dialog.Content>
  </Dialog.Root>;
}

export function Composer({ value, onChange, onSend, onStop, disabled, busy, sendDisabled, contextBar, label = '消息', placeholder,
  references = [], commands = [], pasteThreshold = 500, modelSelector, characterBudget }: ComposerProps) {
  const id = useId();
  const input = useRef<HTMLTextAreaElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const caret = useRef<number | null>(null);
  const sequence = useRef(0);
  const composing = useRef(false);
  const [menu, setMenu] = useState<Menu | null>(null);
  const [index, setIndex] = useState(0);
  const { text, references: selected = [], attachments = [] } = value;
  const hasItems = selected.length + attachments.length > 0;
  const canSend = !busy && !disabled && !sendDisabled && (Boolean(text.trim()) || hasItems);
  const size = useMemo(() => lengthOf(text) + [...selected, ...attachments]
    .reduce((total, item) => total + lengthOf(item.content), 0), [value]);
  const options = menu?.trigger === '@' ? references.filter(ref => !selected.some(item => item.id === ref.id)) : commands;
  const matches = menu ? options.filter(item =>
    [item.label, 'name' in item ? item.name : item.description].join(' ').toLowerCase().includes(menu.query.toLowerCase())) : [];
  const active = Math.min(index, matches.length - 1);
  const menuTitle = menu?.trigger === '@' ? '引用上下文' : '快捷指令';

  useLayoutEffect(() => {
    const el = input.current;
    if (!el) return;
    resize(el);
    if (caret.current !== null) {
      el.focus({ preventScroll: true });
      el.setSelectionRange(caret.current, caret.current);
      caret.current = null;
    }
  }, [value]);
  useLayoutEffect(() => {
    const el = input.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let width = el.clientWidth;
    const observer = new ResizeObserver(() => {
      if (width === el.clientWidth) return;
      width = el.clientWidth;
      resize(el);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    const box = list.current;
    const option = box?.children[active] as HTMLElement | undefined;
    if (!box || !option) return;
    if (option.offsetTop < box.scrollTop) box.scrollTop = option.offsetTop;
    else if (option.offsetTop + option.offsetHeight > box.scrollTop + box.clientHeight) {
      box.scrollTop = option.offsetTop + option.offsetHeight - box.clientHeight;
    }
  }, [active, menu]);

  function show(next: Menu | null) {
    setIndex(0);
    setMenu(next && !disabled && (next.trigger === '@' ? references.length : commands.length) ? next : null);
  }
  function open(trigger: Trigger) {
    const el = input.current!;
    el.focus();
    const token = triggerAtCaret(el);
    show(token?.trigger === trigger ? token : { trigger, start: el.selectionStart, end: el.selectionEnd, query: '' });
  }
  function choose(item: ComposerReference | ComposerCommand) {
    if (!menu) return;
    const replacement = 'prompt' in item ? item.prompt : '';
    const next = text.slice(0, menu.start) + replacement + text.slice(menu.end);
    caret.current = menu.start + replacement.length;
    show(null);
    onChange('prompt' in item ? { ...value, text: next } : { ...value, text: next, references: [...selected, item] });
  }
  function send() {
    if (!canSend) return;
    show(null);
    onSend({ ...value, text: text.trim() });
  }
  return <form className="rw-composer" onSubmit={event => { event.preventDefault(); send(); }}>
    <label className="rw-sr-only" htmlFor={id}>{label}</label>
    {contextBar}
    <InputGroup>
      {hasItems && <ul className="rw-composer-items" aria-label="随消息发送的内容">
        {selected.map(ref => <li className="rw-composer-reference" key={'ref-' + ref.id}>
          <Preview title={ref.label} content={ref.content} caption={'@' + ref.label}/>
          <button type="button" aria-label={'移除 ' + ref.label} disabled={disabled}
            onClick={() => { onChange({ ...value, references: selected.filter(item => item.id !== ref.id) }); input.current?.focus(); }}>×</button>
        </li>)}
        {attachments.map(file => <AttachmentItem key={file.id} name={file.name}
          detail={<Preview title={file.name} content={file.content} caption={lengthOf(file.content) + ' 字 · 预览'}/>}
          onRemove={disabled ? undefined : () => {
            onChange({ ...value, attachments: attachments.filter(item => item.id !== file.id) });
            input.current?.focus();
          }}/>)}
      </ul>}
      <textarea ref={input} rows={1} id={id} className="rw-input" value={text} disabled={disabled}
        placeholder={placeholder ?? '输入消息…'} aria-describedby={id + '-help'}
        aria-autocomplete={commands.length || references.length ? 'list' : undefined}
        aria-controls={menu ? id + '-list' : undefined}
        aria-activedescendant={menu && active >= 0 ? id + '-option-' + active : undefined}
        onChange={event => {
          const el = event.currentTarget;
          onChange({ ...value, text: el.value });
          if (!composing.current) show(triggerAtCaret(el));
        }}
        onCompositionStart={() => { composing.current = true; show(null); }}
        onCompositionEnd={event => { composing.current = false; show(triggerAtCaret(event.currentTarget)); }}
        onClick={event => show(triggerAtCaret(event.currentTarget))}
        onBlur={() => show(null)}
        onPaste={event => {
          const content = event.clipboardData.getData('text/plain');
          if (!content.trim() || lengthOf(content) < pasteThreshold) return;
          event.preventDefault();
          const el = event.currentTarget;
          const n = ++sequence.current;
          const file = { id: id + '-paste-' + n, name: '粘贴文本-' + n + '.txt', content };
          caret.current = el.selectionStart;
          show(null);
          onChange({ ...value, text: text.slice(0, el.selectionStart) + text.slice(el.selectionEnd),
            attachments: [...attachments, file] });
        }}
        onKeyUp={event => {
          if (!composing.current && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
            show(triggerAtCaret(event.currentTarget));
          }
        }}
        onKeyDown={event => {
          if (composing.current || event.nativeEvent.isComposing || event.keyCode === 229) return;
          if (menu && event.key === 'Escape') {
            event.stopPropagation();
            event.preventDefault();
            show(null);
          } else if (menu && matches.length && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
            event.preventDefault();
            setIndex((active + (event.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length);
          } else if (!event.shiftKey && (event.key === 'Enter' || (menu && matches.length && event.key === 'Tab'))) {
            event.preventDefault();
            if (event.repeat) return;
            if (menu && matches[active]) choose(matches[active]);
            else if (menu) show(null);
            else send();
          }
        }}/>
      <InputGroupAddon className="rw-composer-bar">
        {references.length > 0 && <Button size="sm" variant="quiet" disabled={disabled} aria-label="引用上下文"
          aria-haspopup="listbox" aria-expanded={menu?.trigger === '@'} onClick={() => open('@')}>@<span>引用</span></Button>}
        {commands.length > 0 && <Button size="sm" variant="quiet" disabled={disabled} aria-label="快捷指令"
          aria-haspopup="listbox" aria-expanded={menu?.trigger === '/'} onClick={() => open('/')}>/<span>指令</span></Button>}
        <div className="rw-composer-model">{modelSelector}</div>
        {characterBudget && characterBudget > 0 ? <span role="meter" className="rw-composer-meter" aria-label="输入字符用量"
          aria-valuemin={0} aria-valuemax={characterBudget} aria-valuenow={Math.min(size, characterBudget)} aria-valuetext={size + ' 字'}
          title={'输入与附件共 ' + size + ' 字，参考容量 ' + characterBudget + ' 字'}
          style={{ backgroundImage: 'conic-gradient(currentColor ' + Math.min(100, size / characterBudget * 100) + '%, var(--rw-grid) 0)' }}/> : null}
        {busy && onStop ? <Button size="sm" variant="secondary" onClick={event => {
          // The same button becomes a submit control as soon as generation stops.
          event.preventDefault();
          onStop();
        }} disabled={disabled}>停止生成</Button>
          : <Button type="submit" size="sm" disabled={!canSend}>发送</Button>}
      </InputGroupAddon>
    </InputGroup>
    <small className="rw-sr-only" id={id + '-help'}>Enter 发送，Shift + Enter 换行。粘贴至少 {pasteThreshold} 字会转为附件。</small>
    {menu && <div className="rw-composer-menu">
      <strong>{menuTitle}</strong>
      <div id={id + '-list'} role="listbox" aria-label={menuTitle} ref={list}>
        {matches.map((item, i) => <div role="option" aria-selected={i === active} id={id + '-option-' + i}
          key={'name' in item ? item.name : item.id} onMouseDown={event => event.preventDefault()}
          onMouseMove={() => setIndex(i)} onClick={() => choose(item)}>
          <span>{'name' in item ? '/' + item.name : '@' + item.label}</span>
          <small>{'name' in item ? item.label : item.description}</small>
        </div>)}
      </div>
      {!matches.length && <p role="status">没有匹配项</p>}
    </div>}
  </form>;
}

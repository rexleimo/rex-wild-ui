'use client';

import { useState } from 'react';
import { Button } from './button.js';
import { Drawer } from './dialog.js';

export interface ConversationItem {
  id: string;
  title: string;
  searchText?: string;
}
export interface ConversationHistoryProps {
  items: readonly ConversationItem[];
  current: string;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onRename: (id: string, title: string) => void;
  onDelete: (id: string) => void;
  description?: string;
}

export function ConversationHistory({ items, current, onSelect, onCreate, onRename, onDelete, description }: ConversationHistoryProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [edit, setEdit] = useState<{ id: string; title: string }>();
  const [remove, setRemove] = useState<string>();
  function clear() { setEdit(undefined); setRemove(undefined); }
  function show(next: boolean) {
    if (next) { clear(); setQuery(''); }
    setOpen(next);
  }
  const matches = items.filter(item => [item.title, item.searchText].some(text => text?.toLowerCase().includes(query.trim().toLowerCase())));
  return <Drawer.Root open={open} onOpenChange={show}>
    <Drawer.Trigger render={<Button size="sm" variant="secondary"/>}>会话历史</Drawer.Trigger>
    <Drawer.Content className="rw-conversations">
      <Drawer.Title>会话历史</Drawer.Title>
      <Drawer.Description>{description ?? '搜索、重命名或删除对话。'}</Drawer.Description>
      <div className="rw-tool-row">
        <input type="search" className="rw-input" aria-label="搜索会话" placeholder="搜索标题或内容" value={query}
          onChange={e => { clear(); setQuery(e.target.value); }}/>
        <Button size="sm" onClick={() => { onCreate(); show(false); }}>新建会话</Button>
      </div>
      {!matches.length && <p role="status">没有匹配的会话</p>}
      {matches.map(item => <div className="rw-tool-row" key={item.id}>
        {edit?.id === item.id ? <form className="rw-tool-row" onSubmit={e => {
          e.preventDefault();
          if (edit.title.trim()) { onRename(item.id, edit.title.trim()); clear(); setQuery(''); }
        }}>
          <input className="rw-input" aria-label="会话名称" autoFocus maxLength={64} value={edit.title}
            onChange={e => setEdit({ ...edit, title: e.target.value })}/>
          <Button type="submit" size="sm" disabled={!edit.title.trim()}>保存名称</Button>
          <Button size="sm" variant="quiet" onClick={clear}>取消</Button>
        </form> : <>
          <Button size="sm" variant={current === item.id ? 'secondary' : 'quiet'} aria-current={current === item.id || undefined}
            onClick={() => { onSelect(item.id); show(false); }}>{item.title}</Button>
          {remove === item.id ? <>
            <Button size="sm" onClick={() => { onDelete(item.id); clear(); }}>确认删除</Button>
            <Button size="sm" variant="quiet" onClick={clear}>取消</Button>
          </> : <>
            <Button size="sm" variant="quiet" aria-label={'重命名 ' + item.title}
              onClick={() => { clear(); setEdit({ id: item.id, title: item.title }); }}>重命名</Button>
            <Button size="sm" variant="quiet" aria-label={'删除 ' + item.title}
              onClick={() => { clear(); setRemove(item.id); }}>删除</Button>
          </>}
        </>}
      </div>)}
      <Drawer.Close>关闭历史</Drawer.Close>
    </Drawer.Content>
  </Drawer.Root>;
}

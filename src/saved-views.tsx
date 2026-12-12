'use client';
import { useLocale } from './locale.js';

import { useEffect, useRef, useState } from 'react';
import { Button } from './button.js';

type Entry<T> = { name: string; value: T };
export function SavedViews<T>({ storageKey, value, validate, onApply }: {
  storageKey: string;
  value: T;
  validate: (candidate: unknown) => candidate is T;
  onApply: (value: T) => void;
}) {
  const en = useLocale() === 'en-US';
  const input = useRef<HTMLInputElement>(null);
  const [views, setViews] = useState<Entry<T>[]>([]);
  const [name, setName] = useState('');
  const [notice, setNotice] = useState('');
  const validator = useRef(validate);
  useEffect(() => { validator.current = validate; }, [validate]);
  useEffect(() => {
    setName('');
    setNotice('');
    try {
      const data: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
      const next = Array.isArray(data) ? data.filter(v => typeof v?.name === 'string' && validator.current(v.value)) : [];
      setViews(next);
      if (!Array.isArray(data) || next.length !== data.length) setNotice(en ? 'Invalid views skipped.' : '已忽略无效视图。');
    } catch {
      setViews([]);
      setNotice(en ? 'Unable to load saved views.' : '无法读取本地视图。');
    }
  }, [storageKey]);

  function save(next: Entry<T>[], message: string) {
    setViews(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setNotice(message);
    } catch { setNotice(en ? 'Storage unavailable. Changes apply to this page only.' : '无法写入本地存储，修改仅在当前页面生效。'); }
  }
  const key = name.trim();
  const exists = views.some(v => v.name === key);
  return <div className="rw-filter-builder" role="group" aria-label={en ? 'Saved views' : '保存视图'}>
    <div className="rw-tool-row">
      <input className="rw-input" ref={input} aria-label={en ? 'View name' : '视图名称'} placeholder={en ? 'View name' : '视图名称'} maxLength={48}
        value={name} onChange={e => setName(e.target.value)}/>
      <Button size="sm" variant="secondary" disabled={!key} onClick={() => {
        save([...views.filter(v => v.name !== key), { name: key, value }], en ? 'Saved ' + key : '已保存「' + key + '」。');
        setName('');
        input.current?.focus();
      }}>{en ? (exists ? 'Update view' : 'Save current view') : exists ? '更新同名视图' : '保存当前视图'}</Button>
    </div>
    {views.map(v => <div key={v.name} className="rw-tool-row">
      <strong>{v.name}</strong>
      <Button size="sm" variant="secondary" aria-label={(en ? 'Apply view ' : '应用视图 ') + v.name}
        onClick={() => { onApply(v.value); setNotice(en ? 'Applied ' + v.name : '已应用「' + v.name + '」。'); }}>{en ? 'Apply' : '应用'}</Button>
      <Button size="sm" variant="quiet" aria-label={(en ? 'Delete view ' : '删除视图 ') + v.name}
        onClick={() => {
          input.current?.focus();
          save(views.filter(item => item !== v), en ? 'Deleted ' + v.name : '已删除「' + v.name + '」。');
        }}>{en ? 'Delete' : '删除'}</Button>
    </div>)}
    <small role="status">{notice}</small>
  </div>;
}

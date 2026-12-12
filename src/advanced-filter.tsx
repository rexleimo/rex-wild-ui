'use client';
import { useLocale } from './locale.js';

import { useRef } from 'react';
import { Button } from './button.js';

export type FilterField<T> = { id: string; label: string } & (
  | { type: 'range'; read: (row: T) => number | undefined }
  | { type: 'enum'; options: readonly string[]; read: (row: T) => string }
);
type Rule = { field: string; value: string; upper: string };
export type FilterGroup = { match: 'all' | 'any'; rules: readonly Rule[] };

export function validFilter<T>(fields: readonly FilterField<T>[], input: unknown): input is FilterGroup {
  const group = input as FilterGroup;
  return ['all','any'].includes(group?.match) && Array.isArray(group.rules) && group.rules.every(rule => {
    const field = fields.find(f => f.id === rule?.field);
    if (!field || typeof rule.value !== 'string' || typeof rule.upper !== 'string') return false;
    if (field.type === 'enum') return field.options.includes(rule.value);
    const { value, upper } = rule;
    return Boolean(value || upper) && [value, upper].every(v => !v || (!!v.trim() && Number.isFinite(Number(v)))) &&
      (!value || !upper || Number(value) <= Number(upper));
  });
}

export function matchesFilter<T>(row: T, fields: readonly FilterField<T>[], group: FilterGroup) {
  function matches(rule: Rule) {
    const field = fields.find(f => f.id === rule.field);
    if (!field) return false;
    if (field.type === 'enum') return field.read(row) === rule.value;
    const n = field.read(row);
    return n !== undefined && (!rule.value || n >= Number(rule.value)) && (!rule.upper || n <= Number(rule.upper));
  }
  return !group.rules.length || (group.match === 'all' ? group.rules.every(matches) : group.rules.some(matches));
}

export function AdvancedFilter<T>({ fields, value, onChange }: {
  fields: readonly FilterField<T>[];
  value: FilterGroup;
  onChange: (group: FilterGroup) => void;
}) {
  const en = useLocale() === 'en-US';
  const add = useRef<HTMLButtonElement>(null);
  function create(field: FilterField<T>) {
    return { field: field.id, value: field.type === 'enum' ? field.options[0] ?? '' : '', upper: '' };
  }
  function update(index: number, patch: Partial<Rule>) {
    onChange({ ...value, rules: value.rules.map((r,i) => i === index ? { ...r, ...patch } : r) });
  }
  return <div className="rw-filter-builder" role="group" aria-label={en ? 'Advanced filters' : '高级筛选'}>
    <div className="rw-tool-row">
      <select aria-label={en ? 'Match conditions' : '条件组合'} className="rw-input" value={value.match}
        onChange={e => onChange({ ...value, match: e.target.value === 'all' ? 'all' : 'any' })}>
        <option value="all">{en ? 'Match all · AND' : '全部满足 · AND'}</option><option value="any">{en ? 'Match any · OR' : '任一满足 · OR'}</option>
      </select>
      <Button ref={add} size="sm" variant="secondary" disabled={!fields.length}
        onClick={() => onChange({ ...value, rules: [...value.rules, create(fields[0])] })}>{en ? 'Add condition' : '添加条件'}</Button>
    </div>
    {value.rules.map((rule, i) => {
      const field = fields.find(f => f.id === rule.field);
      return <div className="rw-tool-row" key={i}>
        <select className="rw-input" aria-label={(en ? 'Field ' : '筛选字段 ') + (i+1)} value={rule.field}
          onChange={e => update(i, create(fields[e.target.selectedIndex]))}>
          {fields.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
        </select>
        {field?.type === 'enum' ? <select className="rw-input" aria-label={(en ? 'Value ' : '筛选值 ') + (i+1)}
          value={rule.value} onChange={e => update(i, { value: e.target.value })}>
          {field.options.map(v => <option key={v}>{v}</option>)}
        </select> : <>{(['value','upper'] as const).map((key,n) => {
          const label = en ? (n ? 'Maximum' : 'Minimum') : n ? '最大值' : '最小值';
          return <input className="rw-input" type="number" step="any" key={key} placeholder={label}
            aria-label={label + ' ' + (i+1)} value={rule[key]} onChange={e => update(i, { [key]: e.target.value })}/>;
        })}</>}
        <Button size="sm" variant="quiet" aria-label={(en ? 'Remove condition ' : '移除条件 ') + (i+1)}
          onClick={() => {
            add.current?.focus();
            onChange({ ...value, rules: value.rules.filter((_,j) => j !== i) });
          }}>{en ? 'Remove' : '移除'}</Button>
      </div>;
    })}
    {!validFilter(fields, value) && <small role="status">{en ? 'Enter at least one bound. Minimum cannot exceed maximum.' : '请至少填写一个边界，最小值不能大于最大值。'}</small>}
  </div>;
}

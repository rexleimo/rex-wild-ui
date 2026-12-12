'use client';
import { useLocale } from './locale.js';
import { forwardRef, useEffect, useId, useRef, useState, type ComponentPropsWithoutRef } from 'react';
import { Button } from './button.js';
import { classes } from './theme.js';

export type PaginationLabels = {
  navigation: string;
  previous: string;
  next: string;
  page: (page: number) => string;
  summary: (page: number, pageCount: number) => string;
  total?: (total: number) => string;
  pageSize?: string;
  jumpInput?: string;
  jump?: string;
  invalidPage?: (pageCount: number) => string;
};
const defaults: Required<PaginationLabels> = {
  navigation: 'Pagination',
  previous: 'Previous',
  next: 'Next',
  page: page => `Page ${page}`,
  summary: (page, count) => `Page ${page} of ${count}`,
  total: total => `${total.toLocaleString('en-US')} items`,
  pageSize: 'Items per page',
  jumpInput: 'Page number',
  jump: 'Go',
  invalidPage: count => `Enter a page number from 1 to ${count}.`,
};

const chinese: Required<PaginationLabels> = {
  navigation: '分页', previous: '上一页', next: '下一页',
  page: n => '第 ' + n + ' 页', summary: (n, count) => '第 ' + n + ' 页，共 ' + count + ' 页',
  total: n => '共 ' + n.toLocaleString('zh-CN') + ' 条', pageSize: '每页条数', jumpInput: '跳转页码',
  jump: '跳转', invalidPage: n => '请输入 1 到 ' + n + ' 之间的整数。',
};

export type PaginationProps = Omit<ComponentPropsWithoutRef<'nav'>, 'children' | 'onChange'> & {
  page: number;
  onPageChange: (page: number) => void;
  pageSizeOptions?: readonly number[];
  /** Commit both values together to keep the previous first item on the new page. */
  onPageSizeChange?: (size: number, page: number) => void;
  showQuickJumper?: boolean;
  labels?: Partial<PaginationLabels>;
  disabled?: boolean;
} & ({ pageCount: number; total?: number; pageSize?: number } | { pageCount?: never; total: number; pageSize: number });

function positiveInteger(value: number | undefined): value is number {
  return value !== undefined && Number.isSafeInteger(value) && value > 0;
}

function PageJump({ count, current, busy, labels, request }: {
  count: number; current: number; busy: boolean; labels: Required<PaginationLabels>; request: (page: number) => void;
}) {
  const [draft, setDraft] = useState('');
  const [invalid, setInvalid] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const errorId = useId();
  function reset() {
    setDraft('');
    setInvalid(false);
  }
  useEffect(reset, [current, count, busy]);

  function submit() {
    if (busy) return;
    const value = draft.trim();
    const target = Number(value);
    if (!/^\d+$/.test(value) || !positiveInteger(target) || target > count) {
      setInvalid(true);
      input.current?.focus();
      input.current?.select();
      return;
    }
    reset();
    request(target);
  }

  return <div className="rw-pagination-jump">
    <input className="rw-input" ref={input} inputMode="numeric" autoComplete="off"
      aria-label={labels.jumpInput} placeholder={String(current)} disabled={busy}
      aria-invalid={invalid || undefined} aria-describedby={invalid ? errorId : undefined}
      value={draft} onChange={event => { setDraft(event.target.value); setInvalid(false); }}
      onKeyDown={event => {
        if (event.nativeEvent.isComposing) return;
        if (event.key === 'Enter') { event.preventDefault(); submit(); }
        if (event.key === 'Escape' && (draft || invalid)) { event.stopPropagation(); reset(); }
      }}/>
    <Button size="sm" variant="secondary" disabled={busy} onClick={submit}>{labels.jump}</Button>
    {invalid && <span id={errorId} role="alert">{labels.invalidPage(count)}</span>}
  </div>;
}

function getPages(page: number, count: number) {
  if (count < 8) return Array.from({ length: count }, (_, i) => i + 1);
  if (page < 5) return [1, 2, 3, 4, 5, 'after', count] as const;
  if (page > count - 4) return [1, 'before', count - 4, count - 3, count - 2, count - 1, count] as const;
  return [1, 'before', page - 1, page, page + 1, 'after', count] as const;
}

export const Pagination = forwardRef<HTMLElement, PaginationProps>(function Pagination({
  page, pageCount, total, pageSize, pageSizeOptions = [20, 50, 100], onPageSizeChange, showQuickJumper,
  onPageChange, labels: overrides, disabled = false, className, ...props
}, ref) {
  const keyboardTarget = useRef<number | null>(null);
  const locale = useLocale();
  const validTotal = total !== undefined && Number.isSafeInteger(total) && total >= 0;
  const count = positiveInteger(pageCount) ? pageCount : pageCount === undefined && validTotal && positiveInteger(pageSize)
    ? Math.ceil(total / pageSize) : 0;
  const adjustable = positiveInteger(pageSize) && !!onPageSizeChange;
  if (count < 2 && !validTotal && !adjustable) return null;
  const current = count && Number.isFinite(page) ? Math.min(count, Math.max(1, Math.trunc(page))) : 1;
  const labels = { ...(locale === 'zh-CN' ? chinese : defaults), ...overrides };
  const busy = disabled || props['aria-busy'] === true || props['aria-busy'] === 'true';
  const sizes = adjustable ? [...new Set([...pageSizeOptions.filter(positiveInteger), pageSize])].sort((a, b) => a - b) : [];

  function request(target: number) {
    if (!busy && target !== current && target >= 1 && target <= count) onPageChange(target);
  }

  return <nav aria-label={labels.navigation} {...props} ref={ref} className={classes('rw-pagination', className)}>
    {(validTotal || adjustable) && <div className="rw-pagination-info">
      {validTotal && <span className="rw-pagination-total" aria-live="polite">{labels.total(total)}</span>}
      {adjustable && <label>{labels.pageSize}
        <select className="rw-input" disabled={busy} value={pageSize} onChange={event => {
          const size = Number(event.target.value);
          if (busy || !sizes.includes(size) || size === pageSize) return;
          const next = Math.floor((current - 1) * pageSize / size) + 1;
          onPageSizeChange(size, next);
        }}>
          {sizes.map(size => <option key={size} value={size}>{size}</option>)}
        </select>
      </label>}
    </div>}
    {count > 0 && <div className="rw-pagination-controls" onKeyDown={event => {
      if (busy || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const target = event.key === 'ArrowLeft' ? current - 1 : event.key === 'ArrowRight' ? current + 1
        : event.key === 'Home' ? 1 : event.key === 'End' ? count : undefined;
      if (target === undefined) return;
      event.preventDefault();
      if (target < 1 || target > count || target === current) return;
      keyboardTarget.current = target;
      request(target);
    }}>
      <Button variant="secondary" size="sm" disabled={busy || current === 1} onClick={() => request(current - 1)}>{labels.previous}</Button>
      <ul className="rw-pagination-pages">
        {getPages(current, count).map(item => typeof item === 'number'
          ? <li key={item} data-current={item === current || undefined}>
              <Button size="sm" variant={item === current ? 'primary' : 'secondary'}
                ref={node => {
                  if (node && item === current && keyboardTarget.current === current) {
                    keyboardTarget.current = null;
                    node.focus();
                  }
                }}
                aria-label={labels.page(item)} aria-current={item === current ? 'page' : undefined}
                disabled={busy} onClick={() => request(item)}>{item}</Button>
            </li>
          : <li key={item} aria-hidden="true" className="rw-pagination-gap">…</li>)}
      </ul>
      <Button variant="secondary" size="sm" disabled={busy || current === count} onClick={() => request(current + 1)}>{labels.next}</Button>
    </div>}
    {count > 0 && <span className="rw-pagination-summary" aria-live="polite">{labels.summary(current, count)}</span>}
    {showQuickJumper && count > 1 && <PageJump key={pageSize} count={count} current={current}
      busy={busy} labels={labels} request={request}/>}
  </nav>;
});

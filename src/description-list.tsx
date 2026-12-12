'use client';
import { useLocale } from './locale.js';
import { useEffect, useId, useState, type ComponentPropsWithoutRef, type ReactNode } from 'react';
import { Button } from './button.js';
import { classes } from './theme.js';

export interface DescriptionListLabels {
  show: string;
  hide: string;
  masked: string;
  expand: string;
  collapse: string;
  copy: string;
  copyOriginal: string;
  copied: string;
  copyError: string;
}

const defaults: DescriptionListLabels = {
  show: '显示', hide: '隐藏', masked: '已隐藏', expand: '展开', collapse: '收起',
  copy: '复制', copyOriginal: '复制原文', copied: '已复制', copyError: '复制失败，请手动复制',
};

interface TextOptions {
  value: string | number;
  /** Mask the displayed value. This does not protect data already supplied to the client. */
  sensitive?: boolean;
  /** Copy the complete original value, including when masked or shortened. */
  copyable?: boolean;
  /** Number of Unicode code points to preview before the expand button. */
  collapseAfter?: number;
}

export type DescriptionListItem = {
  /** Defaults to the label. Supply a stable id when labels repeat. */
  id?: string;
  label: string;
  fullWidth?: boolean;
} & (TextOptions | { value: ReactNode; sensitive?: never; copyable?: never; collapseAfter?: never });

export interface DescriptionListProps extends Omit<ComponentPropsWithoutRef<'dl'>, 'children'> {
  items: readonly DescriptionListItem[];
  /** Maximum number of fields per row. Narrow containers use fewer columns. */
  columns?: 1 | 2 | 3;
  labels?: Partial<DescriptionListLabels>;
}

function TextValue({ item, labels }: { item: DescriptionListItem; labels: DescriptionListLabels }) {
  const id = useId();
  const [revealed, setRevealed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [status, setStatus] = useState<'pending' | 'copied' | 'copyError'>();
  const text = String(item.value);
  const masked = item.sensitive && !revealed;
  const limit = Math.floor(item.collapseAfter ?? 0);
  const chars = !masked && limit > 0 && text.length > limit ? Array.from(text) : [];
  const shortened = chars.length > limit && limit > 0;

  useEffect(() => {
    if (status !== 'copied') return;
    const timer = setTimeout(() => setStatus(undefined), 2000);
    return () => clearTimeout(timer);
  }, [status]);

  async function copy() {
    if (status === 'pending') return;
    setStatus('pending');
    try {
      await navigator.clipboard.writeText(text);
      setStatus('copied');
    } catch {
      setStatus('copyError');
    }
  }

  const visibility = revealed ? labels.hide : labels.show;
  const disclosure = expanded ? labels.collapse : labels.expand;
  const copyLabel = item.sensitive ? labels.copyOriginal : labels.copy;
  return <>
    <span id={id} className="rw-description-value">
      {masked ? <><span aria-hidden="true">••••••••</span><span className="rw-sr-only">{labels.masked}</span></>
        : shortened && !expanded ? chars.slice(0, limit).join('') + '…' : text}
    </span>
    {item.sensitive && <Button size="sm" variant="quiet" aria-label={visibility + ' ' + item.label}
      aria-controls={id} onClick={() => setRevealed(!revealed)}>{visibility}</Button>}
    {shortened && <Button size="sm" variant="quiet" aria-expanded={expanded} aria-controls={id}
      aria-label={disclosure + ' ' + item.label} onClick={() => setExpanded(!expanded)}>{disclosure}</Button>}
    {item.copyable && <>
      <Button size="sm" variant="secondary" aria-label={copyLabel + ' ' + item.label}
        aria-disabled={status === 'pending'} onClick={copy}>
        {status === 'copied' ? labels.copied : copyLabel}
      </Button>
      <span role="status" className={status === 'copyError' ? 'rw-description-error' : 'rw-sr-only'}>
        {status === 'copied' || status === 'copyError' ? labels[status] : null}
      </span>
    </>}
  </>;
}

export function DescriptionList({ items, columns = 2, labels, className, ...props }: DescriptionListProps) {
  const messages = { ...(useLocale() === 'en-US' ? {
    show: 'Show', hide: 'Hide', masked: 'Hidden', expand: 'Expand', collapse: 'Collapse',
    copy: 'Copy', copyOriginal: 'Copy original', copied: 'Copied', copyError: 'Copy failed. Copy manually.',
  } : defaults), ...labels };
  return <dl {...props} className={classes('rw-description-list', className)} data-columns={columns}>
    {items.map(item => <div key={item.id ?? item.label} className="rw-description-item" data-full={item.fullWidth || undefined}>
      <dt>{item.label}</dt>
      <dd>
        {item.value == null || item.value === '' ? '—'
          : item.sensitive || item.copyable || item.collapseAfter
            ? <TextValue key={String(item.value)} item={item} labels={messages} />
            : item.value}
      </dd>
    </div>)}
  </dl>;
}

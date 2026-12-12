'use client';
import { useLocale } from './locale.js';
import { useState, type ComponentPropsWithoutRef, type ReactNode } from 'react';
import { IconButton } from './button.js';
import { Badge, type BadgeProps } from './surfaces.js';
import { classes } from './theme.js';

type AlertTone = Extract<NonNullable<BadgeProps['tone']>, 'info' | 'success' | 'warning' | 'danger'>;
const labels = {
  en: { info: 'Information', success: 'Success', warning: 'Warning', danger: 'Error', dismiss: 'Dismiss alert' },
  zh: { info: '说明', success: '成功', warning: '注意', danger: '错误', dismiss: '关闭提示' },
};
export interface AlertProps extends Omit<ComponentPropsWithoutRef<'div'>, 'title' | 'role'> {
  title?: ReactNode;
  icon?: ReactNode;
  toneLabel?: string | false;
  closeLabel?: string;
  onDismiss?: () => void;
  tone?: AlertTone;
  /** Use assertive only for an urgent message added in response to an action. */
  announcement?: 'off' | 'polite' | 'assertive';
  actions?: ReactNode;
}
export function Alert({
  title, tone = 'info', toneLabel, announcement, actions, icon, closeLabel, onDismiss, children, className, lang, ...props
}: AlertProps) {
  const [dismissed, setDismissed] = useState(false);
  const locale = useLocale();
  if (dismissed) return null;
  const localized = (lang ?? locale)?.toLowerCase().startsWith('zh') ? labels.zh : labels.en;
  const label = toneLabel === undefined && title != null ? localized[tone] : toneLabel;
  return <div {...props} lang={lang} data-tone={tone} className={classes('rw-alert', className)}>
    {icon && <AlertIcon>{icon}</AlertIcon>}
    <div className="rw-alert-copy" role={announcement === 'assertive' ? 'alert' : announcement === 'polite' ? 'status' : undefined}>
      {(label || title != null) && <div className="rw-alert-heading">
        {label && <Badge tone={tone}>{label}</Badge>}
        {title != null && <AlertTitle>{title}</AlertTitle>}
      </div>}
      {children && <div className="rw-alert-body">{children}</div>}
    </div>
    {actions && <AlertAction>{actions}</AlertAction>}
    {(closeLabel || onDismiss) && <IconButton variant="ghost" size="icon-sm" aria-label={closeLabel ?? localized.dismiss}
      onClick={() => { setDismissed(true); onDismiss?.(); }}><span aria-hidden="true">×</span></IconButton>}
  </div>;
}

export function AlertTitle({ className, ...props }: ComponentPropsWithoutRef<'strong'>) {
  return <strong {...props} className={classes('rw-alert-title', className)} />;
}
export function AlertDescription({ className, ...props }: ComponentPropsWithoutRef<'div'>) {
  return <div {...props} className={classes('rw-alert-description', className)} />;
}
export function AlertIcon({ className, ...props }: ComponentPropsWithoutRef<'span'>) {
  return <span aria-hidden="true" {...props} className={classes('rw-alert-icon', className)} />;
}
export function AlertAction({ className, ...props }: ComponentPropsWithoutRef<'div'>) {
  return <div {...props} className={classes('rw-feedback-actions', className)} />;
}

export interface EmptyProps extends Omit<ComponentPropsWithoutRef<'div'>, 'title'> {
  title: string;
  variant?: 'empty' | 'no-match' | 'error' | 'forbidden';
  description?: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
}
const symbols = {
  empty: 'M3 13 7 5h10l4 8v6H3v-6Zm0 0h6l1 3h4l1-3h6',
  'no-match': 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6M7 10h6',
  error: 'M12 3 2 21h20L12 3Zm0 6v5m0 3v.3',
  forbidden: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
};
export function Empty({ title, variant, description, icon, actions, children, className, ...props }: EmptyProps) {
  if (icon === undefined && variant) icon = <svg viewBox="0 0 24 24" width="28" height="28" fill="none"
    stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round"><path d={symbols[variant]}/></svg>;
  return <div {...props} className={classes('rw-empty', className)} data-variant={variant}>
    {icon && <div className="rw-empty-icon" aria-hidden="true">{icon}</div>}
    <strong>{variant && !props.role ? <span role={variant === 'error' || variant === 'forbidden' ? 'alert' : 'status'}>{title}</span> : title}</strong>
    {description && <div className="rw-empty-description">{description}</div>}
    {children}
    {actions && <div className="rw-feedback-actions">{actions}</div>}
  </div>;
}

export interface SpinnerProps extends Omit<ComponentPropsWithoutRef<'span'>, 'children' | 'role'> {
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  /** Hide from assistive technology when adjacent text already announces the same work. */
  decorative?: boolean;
}
export function Spinner({ label, size = 'md', decorative = false, className, ...props }: SpinnerProps) {
  const locale = useLocale();
  label ??= locale === 'en-US' ? 'Loading' : '正在加载';
  return <span {...props} role={decorative ? undefined : 'status'} aria-hidden={decorative || undefined}
    className={classes('rw-spinner',className)} data-size={size}>
    {decorative ? null : <span className="rw-sr-only">{label}</span>}
  </span>;
}

'use client';
import { useLocale } from './locale.js';

import { forwardRef, useRef, type ComponentPropsWithoutRef, type ReactNode } from 'react';
import { Button } from './button.js';
import { classes } from './theme.js';

export interface FilterChipItem {
  key: string;
  label: string;
  valueLabel: string;
  onRemove: () => void;
}

export interface FilterBarLabels {
  clear: string;
  active: string;
  remove: (label: string, valueLabel: string) => string;
}

export interface FilterBarProps extends Omit<ComponentPropsWithoutRef<'div'>, 'children'> {
  children: ReactNode;
  actions?: ReactNode;
  filters?: readonly FilterChipItem[];
  onClear?: () => void;
  labels?: Partial<FilterBarLabels>;
}

const defaultLabels: FilterBarLabels = {
  clear: 'Clear all filters',
  active: 'Active filters',
  remove: (label, valueLabel) => `Remove ${label}: ${valueLabel}`,
};

export const FilterBar = forwardRef<HTMLDivElement, FilterBarProps>(function FilterBar({
  children, actions, filters = [], onClear, labels, className, ...props
}, ref) {
  if (useLocale() === 'zh-CN') labels = {
    clear: '清除全部筛选', active: '已应用的筛选', remove: (label, value) => '移除' + label + ' ' + value, ...labels,
  };
  const fields = useRef<HTMLDivElement>(null);
  const removeLabel = labels?.remove ?? defaultLabels.remove;

  function moveFocus(button: HTMLButtonElement, next?: HTMLButtonElement | null) {
    if (button.ownerDocument.activeElement === button) {
      (next ?? fields.current)?.focus();
    }
  }

  return (
    <div role="group" aria-label="Filters" {...props} ref={ref} className={classes('rw-filter-bar', className)}>
      <div className="rw-filter-bar-row">
        <div className="rw-filter-bar-fields" ref={fields} tabIndex={-1}>{children}</div>
        {actions != null && <div className="rw-filter-bar-actions">{actions}</div>}
      </div>
      {filters.length > 0 && (
        <div className="rw-filter-bar-active">
          <ul role="list" aria-label={labels?.active ?? defaultLabels.active} className="rw-filter-bar-chips">
            {filters.map(({ key, label, valueLabel, onRemove }) => (
              <li key={key}>
                <button type="button" className="rw-filter-bar-chip" aria-label={removeLabel(label, valueLabel)}
                  onClick={event => {
                    const item = event.currentTarget.closest('li');
                    const neighbor = item?.nextElementSibling ?? item?.previousElementSibling;
                    moveFocus(event.currentTarget, neighbor?.querySelector('button'));
                    onRemove();
                  }}>
                  <span><strong>{label}</strong>: {valueLabel}</span>
                  <span aria-hidden="true">×</span>
                </button>
              </li>
            ))}
          </ul>
          {onClear && (
            <Button variant="quiet" size="sm" onClick={event => {
              moveFocus(event.currentTarget);
              onClear();
            }}>{labels?.clear ?? defaultLabels.clear}</Button>
          )}
        </div>
      )}
    </div>
  );
});

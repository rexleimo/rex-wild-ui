'use client';
import { useLocale } from './locale.js';

import { useId, useRef, useState } from 'react';
import { Button } from './button.js';
import { Dialog } from './dialog.js';
import { dateAt, dateKey, MonthGrid, moveMonth, parseDate } from './calendar.js';
import { localMinute, presets, resolvePreset, validDay, type DateRangePreset, type DateRangeValue } from './date-range.js';
import { classes } from './theme.js';

export interface DateRangePickerProps {
  label: string;
  value: DateRangeValue | null;
  onValueChange: (value: DateRangeValue | null) => void;
  timeZone?: string;
  /** Supply a fixed reference instant for reports or reproducible previews. */
  now?: Date;
  disabled?: boolean;
  className?: string;
}

function monthStart(day: Date) {
  return dateAt(day.getUTCFullYear(), day.getUTCMonth(), 1);
}

function leftMonth(day: Date, right: boolean) {
  const month = monthStart(day);
  if (dateKey(month) === '0001-01-01') return month;
  return right || dateKey(month) === '9999-12-01' ? moveMonth(month, -1) : month;
}

function fields(value: DateRangeValue | null) {
  return {
    start: value?.start.slice(0, 10) ?? '', end: value?.end.slice(0, 10) ?? '',
    startTime: value?.start.slice(11) || '00:00', endTime: value?.end.slice(11) || '23:59',
    preset: value?.preset,
  };
}

const englishPresets: Record<DateRangePreset, string> = {
  '1h': 'Last hour', '24h': 'Last 24 hours', today: 'Today', yesterday: 'Yesterday',
  '7d': 'Last 7 days', '30d': 'Last 30 days', month: 'This month', previousMonth: 'Last month',
};

function RangePanel({ label, value, onValueChange, timeZone, now }: DateRangePickerProps & { timeZone: string }) {
  const locale = useLocale() ?? 'zh-CN';
  const en = locale === 'en-US';
  const id = useId();
  const target = useRef<string | null>(null);
  const [today] = useState(() => parseDate(localMinute(now ?? new Date(), timeZone).slice(0, 10))!);
  const [draft, setDraft] = useState(() => fields(value));
  const { start, end, startTime, endTime, preset } = draft;
  const [active, setActive] = useState(() => parseDate(start) ?? today);
  const [left, setLeft] = useState(() => leftMonth(active, !start || start.slice(0, 7) === end.slice(0, 7)));
  const right = moveMonth(left, 1);
  const [hover, setHover] = useState('');
  const [error, setError] = useState('');
  const choosingEnd = validDay(start) && !end;
  const title = new Intl.DateTimeFormat(locale, { timeZone: 'UTC', year: 'numeric', month: 'long' });

  function reveal(day: Date) {
    if (monthStart(day) < left) setLeft(leftMonth(day, false));
    if (monthStart(day) > right) setLeft(leftMonth(day, true));
    setActive(day);
  }

  function navigate(day: Date) {
    if (day.getUTCFullYear() < 1 || day.getUTCFullYear() > 9999) return;
    target.current = dateKey(day);
    setHover(dateKey(day));
    reveal(day);
  }

  function select(day: Date) {
    const date = dateKey(day);
    setActive(day);
    setError('');
    setHover('');
    if (!choosingEnd) {
      setDraft({ ...(preset ? fields(null) : draft), start: date, end: '', preset: undefined });
    } else {
      setDraft({ ...draft, start: date < start ? date : start, end: date < start ? start : date, preset: undefined });
    }
  }

  function choosePreset(key: DateRangePreset) {
    const next = resolvePreset(key, now ?? new Date(), timeZone);
    const day = parseDate(next.end.slice(0, 10))!;
    setError('');
    setHover('');
    setDraft(fields(next));
    setActive(day);
    setLeft(leftMonth(day, true));
  }

  function apply() {
    if (!start || !end) return setError(en ? 'Select a start and end date.' : '请选择开始日期和结束日期。');
    if (!validDay(start) || !validDay(end)) return setError(en ? 'Enter a valid date in YYYY-MM-DD format.' : '请输入有效日期，格式为 YYYY-MM-DD。');
    if (!startTime || !endTime) return setError(en ? 'Enter both times.' : '请补全起止时间。');
    const from = start + 'T' + startTime, to = end + 'T' + endTime;
    if (from > to) return setError(en ? 'End must be on or after start.' : '结束时间不能早于开始时间。');
    onValueChange({ start: from, end: to, preset });
  }

  return <>
    <div className="rw-range-head">
      <Dialog.Title>{label}</Dialog.Title>
      <Dialog.Description>{en ? 'Time zone' : '时区'} · {timeZone}</Dialog.Description>
    </div>
    <div className="rw-range-body">
      <div className="rw-range-presets" role="group" aria-label={en ? 'Presets' : '快捷时间范围'}>
        {(Object.keys(presets) as DateRangePreset[]).map(key =>
          <Button key={key} variant="quiet" size="sm" aria-pressed={preset === key}
            onClick={() => choosePreset(key)}>{en ? englishPresets[key] : presets[key]}</Button>)}
      </div>
      <div className="rw-range-fields" role="group" aria-label={en ? 'Custom range' : '自定义范围'}
        onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); apply(); } }}>
        {(['start', 'end'] as const).map(side => {
          const name = en ? (side === 'start' ? 'Start' : 'End') : side === 'start' ? '开始' : '结束';
          const time = side === 'start' ? 'startTime' : 'endTime';
          return <div key={side}>
            <label htmlFor={id + side}>{name}{en ? ' date' : '日期'}</label>
            <input id={id + side} className="rw-input" value={draft[side]} placeholder="YYYY-MM-DD"
              maxLength={10} autoComplete="off" aria-describedby={error ? id + 'error' : undefined}
              onChange={event => {
                setError('');
                setDraft({ ...draft, [side]: event.target.value, preset: undefined });
              }}
              onBlur={() => { if (validDay(draft[side])) reveal(parseDate(draft[side])!); }}/>
            <input type="time" aria-label={name + (en ? ' time' : '时间')} className="rw-input" value={draft[time]}
              onChange={event => {
                setError('');
                setDraft({ ...draft, [time]: event.target.value, preset: undefined });
              }}/>
          </div>;
        })}
      </div>
      <div className="rw-range-months" onMouseLeave={() => setHover('')}>
        <div className="rw-range-nav">
          <Button size="sm" variant="secondary" aria-label={en ? 'Previous month' : '上个月'} disabled={dateKey(left) === '0001-01-01'}
            onClick={() => { setLeft(moveMonth(left, -1)); setActive(moveMonth(active, -1)); }}>‹</Button>
          <Button size="sm" variant="secondary" aria-label={en ? 'Next month' : '下个月'} disabled={dateKey(right) === '9999-12-01'}
            onClick={() => { setLeft(right); setActive(moveMonth(active, 1)); }}>›</Button>
        </div>
        {[left, right].map((month, i) => <div className="rw-calendar" key={dateKey(month)}>
          <strong id={id + i} aria-live="polite">{title.format(month)}</strong>
          <MonthGrid range heading={id + i} month={month} today={today} active={active} target={target}
            weekStartsOn={1} locale={locale} start={start} end={end}
            preview={choosingEnd ? hover : undefined} onPreview={choosingEnd ? setHover : undefined}
            onSelect={select} onNavigate={navigate}/>
        </div>)}
      </div>
    </div>
    <div className="rw-range-footer">
      {error ? <span role="alert" id={id + 'error'}>{error}</span> :
        <span role="status">{en ? (choosingEnd ? 'Select end date' : 'Both endpoints included') : choosingEnd ? '请选择结束日期' : '范围包含起止时间'}</span>}
      <Button variant="quiet" size="sm" onClick={() => onValueChange(null)}>{en ? 'Clear' : '清除'}</Button>
      <Dialog.Close render={<Button size="sm" variant="secondary"/>}>{en ? 'Cancel' : '取消'}</Dialog.Close>
      <Button size="sm" onClick={apply}>{en ? 'Apply' : '应用'}</Button>
    </div>
  </>;
}

export function DateRangePicker({ label, value, onValueChange, timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
  now, disabled, className }: DateRangePickerProps) {
  const [open, setOpen] = useState(false);
  const en = useLocale() === 'en-US';
  const summary = value && value.start.replace('T', ' ') + (en ? ' to ' : ' 至 ') + value.end.replace('T', ' ');
  return <Dialog.Root open={open && !disabled} onOpenChange={setOpen}>
    <Dialog.Trigger disabled={disabled} className={classes('rw-range-trigger', className)}
      render={<Button size="sm" variant="secondary"/>} title={summary || undefined}>
      <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
        <rect x="2.5" y="4" width="15" height="13.5" rx="1.5"/><path d="M6 2v4m8-4v4M3 8h14"/>
      </svg>
      <span>{label}</span>
      <span>{value ? value.preset ? (en ? englishPresets : presets)[value.preset] : en ? 'Custom' : '自定义' : en ? 'Any time' : '不限'}</span>
    </Dialog.Trigger>
    <Dialog.Content className="rw-range-panel">
      <RangePanel label={label} value={value} timeZone={timeZone} now={now}
        onValueChange={next => { onValueChange(next); setOpen(false); }}/>
    </Dialog.Content>
  </Dialog.Root>;
}

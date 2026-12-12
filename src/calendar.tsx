'use client';
import { useLocale } from './locale.js';
import { useId, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { Button } from './button.js';
import { classes } from './theme.js';

const DAY=86_400_000;
const dateAt=(year:number,month:number,day:number) => {
  const date=new Date(0);
  date.setUTCFullYear(year,month,day);
  return date;
};
function key(date: Date) {
  return [String(date.getUTCFullYear()).padStart(4,'0'),String(date.getUTCMonth()+1).padStart(2,'0'),String(date.getUTCDate()).padStart(2,'0')].join('-');
}
function parse(value?: string | null) {
  if(!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year,month,day]=value.split('-').map(Number);
  const date=dateAt(year,month-1,day);
  return key(date)===value?date:null;
}
const format=(locale:string,options:Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale,{...options,timeZone:'UTC'});
const addDays=(date:Date,delta:number)=>new Date(date.getTime()+delta*DAY);
function moveMonth(date:Date,delta:number) {
  const year=date.getUTCFullYear(), month=date.getUTCMonth()+delta;
  return dateAt(year,month,Math.min(date.getUTCDate(),dateAt(year,month+1,0).getUTCDate()));
}
const sameMonth=(a:Date,b:Date)=>a.getUTCFullYear()===b.getUTCFullYear()&&a.getUTCMonth()===b.getUTCMonth();
const weekStart=(date:Date,startsOn:number)=>addDays(date,-((date.getUTCDay()-startsOn+7)%7));

export { key as dateKey, parse as parseDate, moveMonth, addDays, dateAt };

interface MonthGridProps {
  heading: string;
  month: Date;
  active: Date;
  today: Date;
  weekStartsOn: 0 | 1;
  locale: string;
  target: RefObject<string | null>;
  start?: string | null;
  end?: string;
  preview?: string;
  range?: boolean;
  isDisabled?: (date: string) => boolean;
  onNavigate: (date: Date) => void;
  onSelect: (date: Date) => void;
  onPreview?: (date: string) => void;
}

export function MonthGrid({ heading, month, active, today, weekStartsOn, locale, target, start, end,
  preview, range, isDisabled, onNavigate, onSelect, onPreview }: MonthGridProps) {
  const first = weekStart(dateAt(month.getUTCFullYear(), month.getUTCMonth(), 1), weekStartsOn);
  const weekdayShort = format(locale, { weekday: 'short' }), weekdayLong = format(locale, { weekday: 'long' });
  const dayLabel = format(locale, { dateStyle: 'full' });
  const last = end || preview;
  function navigate(event: KeyboardEvent<HTMLButtonElement>, date: Date) {
    const offsets:Partial<Record<string,number>>={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7};
    const offset=Object.prototype.hasOwnProperty.call(offsets,event.key)?offsets[event.key]:undefined;
    const destination=offset!==undefined?addDays(date,offset)
      :event.key==='Home'?weekStart(date,weekStartsOn)
      :event.key==='End'?addDays(weekStart(date,weekStartsOn),6)
      :event.key==='PageUp'?moveMonth(date,event.shiftKey?-12:-1)
      :event.key==='PageDown'?moveMonth(date,event.shiftKey?12:1):null;
    if (!destination) return;
    event.preventDefault();
    onNavigate(destination);
  }
  return <table role="grid" aria-labelledby={heading} aria-multiselectable={range || undefined}>
    <thead><tr>{Array.from({length:7},(_,i)=>{
      const date=addDays(first,i);
      return <th key={i} scope="col" aria-label={weekdayLong.format(date)}>{weekdayShort.format(date)}</th>;
    })}</tr></thead>
    <tbody>{Array.from({length:6},(_,week)=><tr key={week}>
      {Array.from({length:7},(_,i)=>{
        const date=addDays(first,week*7+i),id=key(date);
        const outside = !sameMonth(date, month);
        if (range && outside) return <td key={id}/>;
        const selected = id === start || id === end;
        const inside = !!(start && last && (start < id && id < last || last < id && id < start));
        const disabled = isDisabled?.(id);
        return <td key={id} aria-selected={selected || (!!end && inside)}>
          <button type="button" className="rw-calendar-day"
            ref={node => {
              if (node && target.current === id) {
                target.current = null;
                node.focus({ preventScroll: !range });
              }
            }}
            aria-label={dayLabel.format(date)} aria-current={id===key(today)?'date':undefined}
            data-outside={outside||undefined} data-selected={selected||undefined}
            data-in-range={inside || undefined} data-preview={preview === id || undefined}
            aria-disabled={disabled||undefined} tabIndex={id===key(active)?0:-1}
            onMouseEnter={onPreview && (() => onPreview(id))}
            onKeyDown={event=>navigate(event,date)} onClick={()=>{if (!disabled) onSelect(date);}}>
            {date.getUTCDate()}
          </button>
        </td>;
      })}
    </tr>)}</tbody>
  </table>;
}

export interface CalendarProps {
  /** A date-only ISO value; no timezone conversion. */
  value?: string | null;
  onValueChange?: (value:string)=>void;
  defaultMonth?: string;
  min?: string;
  max?: string;
  isDateDisabled?: (value:string)=>boolean;
  weekStartsOn?: 0|1;
  locale?: string;
  className?: string;
}

export function Calendar({
  value,onValueChange,defaultMonth,min,max,isDateDisabled,weekStartsOn=1,locale,className,
}: CalendarProps){
  const inherited = useLocale();
  locale ??= inherited ?? 'zh-CN';
  const en = locale.toLowerCase().startsWith('en');
  const heading=useId();
  const now=new Date();
  const today=dateAt(now.getFullYear(),now.getMonth(),now.getDate());
  const currentValue=parse(value);
  const minimum=parse(min),maximum=parse(max);
  const seed=currentValue??parse(defaultMonth)??today;
  const [active,setActive]=useState(()=>minimum && seed<minimum?minimum:maximum && seed>maximum?maximum:seed);
  const target=useRef<string|null>(null);
  const previous=moveMonth(active,-1),next=moveMonth(active,1);
  const previousDisabled=!!minimum && previous<minimum && !sameMonth(previous,minimum);
  const nextDisabled=!!maximum && next>maximum && !sameMonth(next,maximum);
  const title=format(locale,{month:'long',year:'numeric'}).format(active);
  function navigate(destination:Date){
    if((minimum && destination<minimum && !sameMonth(destination,minimum)) ||
      (maximum && destination>maximum && !sameMonth(destination,maximum))) return;
    target.current=key(destination);
    setActive(destination);
  }

  return <div className={classes('rw-calendar',className)}>
    <div className="rw-calendar-head">
      <Button size="sm" variant="secondary" aria-label={en ? 'Previous month' : '上个月'} aria-disabled={previousDisabled}
        onClick={()=>{if(!previousDisabled)setActive(previous);}}>‹</Button>
      <strong id={heading} aria-live="polite">{title}</strong>
      <Button size="sm" variant="secondary" aria-label={en ? 'Next month' : '下个月'} aria-disabled={nextDisabled}
        onClick={()=>{if(!nextDisabled)setActive(next);}}>›</Button>
    </div>
    <MonthGrid heading={heading} month={active} active={active} today={today} target={target}
      weekStartsOn={weekStartsOn} locale={locale} start={value} onNavigate={navigate}
      isDisabled={id => !!(minimum && id < key(minimum) || maximum && id > key(maximum) || isDateDisabled?.(id))}
      onSelect={date => { setActive(date); onValueChange?.(key(date)); }}/>
  </div>;
}

'use client';
import { useLocale } from './locale.js';
import { useId, useState } from 'react';
import { Badge } from './surfaces.js';
import { Calendar, type CalendarProps } from './calendar.js';
import { Popover } from './popover.js';
import { Button } from './button.js';
import { classes } from './theme.js';

export interface DatePickerProps extends Omit<CalendarProps,'className'|'onValueChange'|'value'> {
  label:string;
  value:string|null;
  onValueChange:(value:string|null)=>void;
  name?:string;
  disabled?:boolean;
  clearable?:boolean;
  className?:string;
}

export function DatePicker({label,value,onValueChange,name,disabled=false,clearable=false,className,...calendar}:DatePickerProps){
  const locale = useLocale();
  const en = (calendar.locale ?? locale)?.toLowerCase().startsWith('en');
  const labelId=useId();
  const displayId=useId();
  const [open,setOpen]=useState(false);
  return <div className={classes('rw-date-picker',className)}>
    <div className="rw-date-picker-label" id={labelId}>{label}</div>
    <Popover.Root open={open && !disabled} onOpenChange={setOpen}>
      <Popover.Trigger aria-labelledby={labelId+' '+displayId} disabled={disabled} className="rw-date-picker-trigger">
        <span id={displayId}>{value ?? (en ? 'Choose date' : '选择日期')}</span><span aria-hidden="true">▦</span>
      </Popover.Trigger>
      <Popover.Content className="rw-date-picker-panel">
        <Popover.Title>{label}</Popover.Title>
        <Calendar {...calendar} value={value} onValueChange={date=>{onValueChange(date);setOpen(false);}} />
        {clearable && value && <div className="rw-date-picker-footer"><Badge tone="neutral">{en ? 'Selected' : '已选择'}</Badge>
          <Button variant="quiet" size="sm" onClick={()=>{onValueChange(null);setOpen(false);}}>{en ? 'Clear date' : '清除日期'}</Button>
        </div>}
      </Popover.Content>
    </Popover.Root>
    {name && <input type="hidden" name={name} disabled={disabled} value={value??''}/>}
  </div>;
}

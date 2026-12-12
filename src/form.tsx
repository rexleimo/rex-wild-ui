'use client';
import { useLocale } from './locale.js';

import { createContext, forwardRef, useContext, useEffect, useId, useRef, useState, type ComponentPropsWithoutRef, type ReactNode } from 'react';
import { Field, type FieldControlProps } from './field.js';
import { classes } from './theme.js';

export type FormErrors = Record<string, string | undefined>;
type SubmitResult = void | FormErrors;
export interface FormProps extends Omit<ComponentPropsWithoutRef<'form'>, 'onSubmit' | 'onChange' | 'onBlur' | 'onReset'> {
  validate?: (data: FormData) => FormErrors;
  onSubmit: (data: FormData) => SubmitResult | Promise<SubmitResult>;
  onSubmittingChange?: (pending: boolean) => void;
  actions?: (state: { submitting: boolean }) => ReactNode;
  requiredMessage?: string;
}

const Errors = createContext<FormErrors>({});
export interface FormFieldProps {
  name: string;
  label: ReactNode;
  required?: boolean;
  hint?: ReactNode;
  error?: string;
  readOnly?: boolean;
  disabled?: boolean;
  density?: 'comfortable' | 'compact';
  children: (props: FieldControlProps & { name: string; readOnly?: boolean }) => ReactNode;
}

export function FormField({ name, label, required, hint, error, readOnly, disabled, density, children }: FormFieldProps) {
  const errors = useContext(Errors);
  const message = error ?? (Object.hasOwn(errors, name) ? errors[name] : undefined);
  return <Field className="rw-form-field" data-rw-density={density} data-readonly={readOnly || undefined}
    label={<>{label}{required && !readOnly && <span aria-hidden="true"> *</span>}</>}
    required={required && !readOnly} disabled={disabled} description={message ? undefined : hint}
    error={message && <span role="alert">{message}</span>}>
    {control => children({ ...control, name, readOnly })}
  </Field>;
}

export interface FormSectionProps extends Omit<ComponentPropsWithoutRef<'section'>, 'title'> {
  title: ReactNode;
}
export function FormSection({ title, children, className, ...props }: FormSectionProps) {
  const id = useId();
  return <section {...props} className={classes('rw-form-section', className)} aria-labelledby={id}>
    <h3 id={id}>{title}</h3>{children}
  </section>;
}

const FormRoot = forwardRef<HTMLFormElement, FormProps>(function Form({
  validate, onSubmit, onSubmittingChange, requiredMessage, actions, className, children, ...props
}, ref) {
  const zh = useLocale() === 'zh-CN';
  requiredMessage ??= zh ? '此项不能为空' : 'Required';
  const [errors, setErrors] = useState<FormErrors>({});
  const [failure, setFailure] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const locked = useRef(false);
  const composing = useRef(false);
  const focusTarget = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (submitting || !focusTarget.current) return;
    focusTarget.current.focus();
    focusTarget.current.closest('.rw-form-field')?.scrollIntoView?.({ block: 'nearest' });
    focusTarget.current = null;
  }, [errors, failure, submitting]);

  function inspect(form: HTMLFormElement, data: FormData) {
    const result: FormErrors = Object.create(null);
    for (const control of form.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(
      'input[name], select[name], textarea[name]',
    )) {
      if (!control.willValidate) continue;
      if (control.validity.valueMissing || (control.required && !control.value.trim() && control.type !== 'radio' && control.type !== 'checkbox')) {
        result[control.name] = requiredMessage;
      } else if (!control.validity.valid) result[control.name] = control.validationMessage;
    }
    for (const [name, message] of Object.entries(validate?.(data) ?? {})) {
      if (message) result[name] = message;
    }
    return result;
  }
  function checkField(form: HTMLFormElement, target: EventTarget, blur: boolean) {
    if (locked.current || !(target instanceof HTMLElement)) return;
    const name = target.getAttribute('name');
    if (!name || !target.matches('input, textarea, select')) return;
    if (!blur) setFailure('');
    if (!blur && !Object.hasOwn(errors, name)) return;
    const next = inspect(form, new FormData(form));
    setErrors(previous => ({ ...previous, [name]: next[name] ?? '' }));
  }
  function showErrors(form: HTMLFormElement, next: FormErrors) {
    if (!Object.values(next).some(Boolean)) return false;
    // The submit fieldset may still be locked while an asynchronous result is being applied.
    focusTarget.current = Array.from(form.querySelectorAll<HTMLInputElement>('input[name], textarea[name], select[name]'))
      .find(control => !control.disabled && Object.hasOwn(next, control.name) && next[control.name]) ?? null;
    setErrors(next);
    return true;
  }

  return <form {...props} ref={ref} noValidate className={classes('rw-form', className)} aria-busy={submitting || undefined}
    onCompositionStart={event => { composing.current = true; props.onCompositionStart?.(event); }}
    onCompositionEnd={event => { composing.current = false; props.onCompositionEnd?.(event); }}
    onBlur={event => checkField(event.currentTarget, event.target, true)}
    onChange={event => checkField(event.currentTarget, event.target, false)}
    onReset={event => {
      if (locked.current) return event.preventDefault();
      setErrors({});
      setFailure('');
    }}
    onSubmit={async event => {
      event.preventDefault();
      if (locked.current || composing.current) return;
      const form = event.currentTarget;
      const submitter = (event.nativeEvent as SubmitEvent).submitter;
      const data = new FormData(form);
      setFailure('');
      if (showErrors(form, inspect(form, data))) return;
      setErrors({});
      locked.current = true;
      setSubmitting(true);
      try {
        onSubmittingChange?.(true);
        const result = await onSubmit(data);
        if (result) showErrors(form, result);
      } catch (error) {
        focusTarget.current = submitter;
        setFailure(error instanceof Error && error.message ? error.message : zh ? '提交失败，请重试。' : 'Submission failed.');
      } finally {
        locked.current = false;
        setSubmitting(false);
        onSubmittingChange?.(false);
      }
    }}>
    <fieldset className="rw-form-lock" disabled={submitting}>
      <div className="rw-form-body"><Errors.Provider value={errors}>{children}</Errors.Provider></div>
      {failure && <div className="rw-form-failure" role="alert">{failure}</div>}
      {actions && <div className="rw-form-actions">{actions({ submitting })}</div>}
    </fieldset>
  </form>;
});

export const Form = Object.assign(FormRoot, { Field: FormField, Section: FormSection });

/** Stable names keep uncontrolled inputs and validation attached to the same row on removal. */
export function useFormList<T>(initial: readonly T[] = []) {
  const next = useRef(initial.length);
  const [items, setItems] = useState(() => initial.map((value, id) => ({ id, value })));
  return {
    items,
    add(value: T) {
      const id = next.current++;
      setItems(rows => [...rows, { id, value }]);
    },
    remove(id: number) { setItems(rows => rows.filter(row => row.id !== id)); },
  };
}

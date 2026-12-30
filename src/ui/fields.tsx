import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { num, parseMoney } from '../engine/format';

interface FieldShell {
  label: string;
  hint?: string;
  children: (id: string, hintId: string | undefined) => ReactNode;
}

function Field({ label, hint, children }: FieldShell) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children(id, hintId)}
      {hint ? (
        <p className="field-hint" id={hintId}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

interface NumberProps {
  label: string;
  hint?: string;
  value: number;
  onChange: (value: number) => void;
  /** Shown before the box, e.g. "$". */
  prefix?: string;
  /** Shown after the box, e.g. "%" or "a month". */
  suffix?: string;
  min?: number;
  max?: number;
  /** Accept "120k" and "$120,000" and show thousands separators. */
  money?: boolean;
}

/**
 * A number box that lets people type freely ("120k", "$120,000") and only
 * commits valid numbers. Invalid text stays in the box with its message until it is corrected,
 * and the number from before you started typing is kept: never 0, never half of what you typed.
 */
export function NumberField({ label, hint, value, onChange, prefix, suffix, min = 0, max, money }: NumberProps) {
  const show = (v: number) => (v === 0 ? '' : money ? num(v) : String(v));
  const [text, setText] = useState(show(value));
  const [focused, setFocused] = useState(false);
  const [invalid, setInvalid] = useState(false);

  /** The number when typing began, and the number last seen from outside. */
  const before = useRef(value);
  const seen = useRef(value);

  useEffect(() => {
    if (!focused && (!invalid || seen.current !== value)) {
      setText(show(value));
      setInvalid(false);
    }
    seen.current = value;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, focused]);

  const commit = (raw: string) => {
    setText(raw);
    const parsed = money ? parseMoney(raw) : raw.trim() === '' ? 0 : Number(raw.replace(/[%,\s]/g, ''));
    if (Number.isNaN(parsed) || parsed < min || (max !== undefined && parsed > max)) {
      setInvalid(true);
      if (value !== before.current) onChange(before.current);
      return;
    }
    setInvalid(false);
    onChange(parsed);
  };

  return (
    <Field label={label} hint={invalid ? rangeMessage(min, max) : hint}>
      {(id, hintId) => (
        <div className={`input-wrap${invalid ? ' is-invalid' : ''}`}>
          {prefix ? <span className="affix">{prefix}</span> : null}
          <input
            id={id}
            type="text"
            inputMode={money || min < 0 ? 'text' : 'decimal'}
            pattern={money ? '[0-9$,.kKmM\\s]*' : undefined}
            autoComplete="off"
            value={text}
            placeholder="0"
            aria-describedby={hintId}
            aria-invalid={invalid || undefined}
            onFocus={(e) => {
              before.current = value;
              setFocused(true);
              e.currentTarget.select();
            }}
            onBlur={() => setFocused(false)}
            onChange={(e) => commit(e.currentTarget.value)}
          />
          {suffix ? <span className="affix">{suffix}</span> : null}
          {/* Always in the page, so a screen reader announces the message when it appears. */}
          <span className="visually-hidden" role="status">
            {invalid ? rangeMessage(min, max) : ''}
          </span>
        </div>
      )}
    </Field>
  );
}

function rangeMessage(min: number, max?: number): string {
  if (max !== undefined) return `Enter a number from ${min} to ${num(max)}.`;
  return min < 0 ? `Enter a number of ${min} or more.` : 'Enter a number, such as 120000 or 120k.';
}

interface TextProps {
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  maxLength?: number;
}

export function TextField({ label, hint, value, onChange, placeholder, maxLength = 80 }: TextProps) {
  return (
    <Field label={label} hint={hint}>
      {(id, hintId) => (
        <div className="input-wrap">
          <input
            id={id}
            type="text"
            autoComplete="off"
            value={value}
            placeholder={placeholder}
            maxLength={maxLength}
            aria-describedby={hintId}
            onChange={(e) => onChange(e.currentTarget.value)}
          />
        </div>
      )}
    </Field>
  );
}

export function DateField({ label, hint, value, onChange }: Omit<TextProps, 'placeholder' | 'maxLength'>) {
  return (
    <Field label={label} hint={hint}>
      {(id, hintId) => (
        <div className="input-wrap">
          <input
            id={id}
            type="date"
            value={value}
            aria-describedby={hintId}
            onChange={(e) => onChange(e.currentTarget.value)}
          />
        </div>
      )}
    </Field>
  );
}

interface SelectProps<T extends string> {
  label: string;
  hint?: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}

export function SelectField<T extends string>({ label, hint, value, options, onChange }: SelectProps<T>) {
  return (
    <Field label={label} hint={hint}>
      {(id, hintId) => (
        <div className="input-wrap is-select">
          <select id={id} value={value} aria-describedby={hintId} onChange={(e) => onChange(e.currentTarget.value as T)}>
            {options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      )}
    </Field>
  );
}

interface SegmentedProps<T extends string> {
  label: string;
  value: T;
  options: readonly { value: T; label: string; title?: string }[];
  onChange: (value: T) => void;
  className?: string;
}

/** A small set of mutually exclusive choices, as a labelled radio group. */
export function Segmented<T extends string>({ label, value, options, onChange, className }: SegmentedProps<T>) {
  const name = useId();
  return (
    <fieldset className={`segmented ${className ?? ''}`}>
      <legend className="visually-hidden">{label}</legend>
      {options.map((o) => (
        <label key={o.value} className={o.value === value ? 'is-on' : undefined} title={o.title}>
          <input
            type="radio"
            name={name}
            value={o.value}
            aria-label={o.title ? `${o.label}, ${o.title}` : undefined}
            checked={o.value === value}
            onChange={() => onChange(o.value)}
          />
          <span>{o.label}</span>
        </label>
      ))}
    </fieldset>
  );
}

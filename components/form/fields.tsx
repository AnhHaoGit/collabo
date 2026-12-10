"use client";

import type { ReactNode } from "react";

export function Field({
  label,
  hint,
  required,
  className = "",
  as = "label",
  children,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  className?: string;
  /** Use "div" when the field holds buttons, so a click never reaches the first button. */
  as?: "label" | "div";
  children: ReactNode;
}) {
  const Wrapper = as;

  return (
    <Wrapper className={`block ${className}`}>
      <span className="field-label">
        <span>
          {label}
          {required ? <span className="text-danger"> *</span> : null}
        </span>
      </span>
      {children}
      {hint ? <span className="field-hint block">{hint}</span> : null}
    </Wrapper>
  );
}

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  maxLength,
  hint,
  required,
  type = "text",
  className = "",
  inputMode,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  maxLength?: number;
  hint?: string;
  required?: boolean;
  type?: string;
  className?: string;
  inputMode?: "text" | "numeric" | "tel" | "url" | "email";
}) {
  return (
    <Field
      label={label}
      hint={hint}
      required={required}
      className={className}
    >
      <input
        className="field"
        type={type}
        inputMode={inputMode}
        value={value}
        maxLength={maxLength}
        placeholder={placeholder}
        required={required}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  );
}

export function TextAreaField({
  label,
  value,
  onChange,
  placeholder,
  maxLength,
  hint,
  rows = 4,
  className = "",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  maxLength?: number;
  hint?: string;
  rows?: number;
  className?: string;
}) {
  return (
    <Field label={label} hint={hint} className={className}>
      <textarea
        className="field resize-y"
        rows={rows}
        value={value}
        maxLength={maxLength}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
      {maxLength ? (
        <span className="mt-1 block text-right text-[11px] text-ink-faint">
          {value.length}/{maxLength}
        </span>
      ) : null}
    </Field>
  );
}

export function SelectField({
  label,
  value,
  onChange,
  options,
  hint,
  required,
  className = "",
  disabled,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly { value: string; label: string }[];
  hint?: string;
  required?: boolean;
  className?: string;
  disabled?: boolean;
  placeholder?: string;
}) {
  return (
    <Field label={label} hint={hint} required={required} className={className}>
      <select
        className="field"
        value={value}
        required={required}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      >
        {placeholder ? <option value="">{placeholder}</option> : null}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function SectionCard({
  title,
  description,
  action,
  children,
  className = "",
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`card p-6 sm:p-7 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[14.5px] font-medium text-ink">{title}</h2>
          {description ? (
            <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">
              {description}
            </p>
          ) : null}
        </div>
        {action}
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

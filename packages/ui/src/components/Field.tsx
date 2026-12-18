import type { InputHTMLAttributes, ReactNode } from 'react';

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  hint?: ReactNode;
};

export function Field({ label, hint, id, ...props }: FieldProps) {
  return (
    <div className="hc-field">
      <label htmlFor={id}>{label}</label>
      <input id={id} {...props} />
      {hint}
    </div>
  );
}

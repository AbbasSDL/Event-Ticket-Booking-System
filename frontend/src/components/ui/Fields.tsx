import { useState, type ComponentPropsWithoutRef, type ReactNode } from 'react'

const INPUT_STYLE =
  'w-full min-w-0 rounded-xl border border-border text-ink outline-none transition placeholder:text-ink-muted focus:border-primary'
const SIZES = {
  compact: 'bg-surface px-3 py-2.5',
  regular: 'bg-surface/55 px-4 py-3',
}

interface FieldProps {
  id: string
  label: string
  required?: boolean
  optional?: boolean
  error?: string
  children: ReactNode
}

function Field({ id, label, required, optional, error, children }: FieldProps) {
  return (
    <div className="min-w-0">
      <div className="mb-2 flex items-baseline gap-1 text-sm font-medium">
        <label htmlFor={id}>
          {label}
          {optional && <span className="text-ink-muted"> (optional)</span>}
        </label>
        {required && (
          <span aria-hidden="true" className="text-ink-muted">
            *
          </span>
        )}
      </div>
      {children}
      {error && (
        <p className="mt-1.5 text-sm text-error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  )
}

type FieldOptions = Omit<FieldProps, 'children'> & {
  density?: keyof typeof SIZES
}

type InputFieldProps = Omit<ComponentPropsWithoutRef<'input'>, 'id' | 'size'> &
  FieldOptions & { leadingText?: string }

export function InputField({
  id,
  label,
  required,
  optional,
  error,
  leadingText,
  density = 'regular',
  className = '',
  ...props
}: InputFieldProps) {
  const input = (
    <input
      {...props}
      aria-describedby={error ? `${id}-error` : props['aria-describedby']}
      aria-invalid={error ? true : undefined}
      className={`${INPUT_STYLE} ${SIZES[density]} ${leadingText ? 'pl-14' : ''} ${className}`}
      id={id}
      required={required}
    />
  )

  return (
    <Field error={error} id={id} label={label} optional={optional} required={required}>
      {leadingText ? (
        <div className="relative isolate">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-4 z-10 flex items-center text-sm font-medium text-ink-muted"
          >
            {leadingText}
          </span>
          {input}
        </div>
      ) : (
        input
      )}
    </Field>
  )
}

type TextAreaFieldProps = Omit<ComponentPropsWithoutRef<'textarea'>, 'id'> & FieldOptions

export function TextAreaField({
  id,
  label,
  required,
  optional,
  error,
  density = 'regular',
  className = '',
  ...props
}: TextAreaFieldProps) {
  return (
    <Field error={error} id={id} label={label} optional={optional} required={required}>
      <textarea
        {...props}
        aria-describedby={error ? `${id}-error` : props['aria-describedby']}
        aria-invalid={error ? true : undefined}
        className={`${INPUT_STYLE} ${SIZES[density]} min-h-24 resize-y ${className}`}
        id={id}
        required={required}
      />
    </Field>
  )
}

type SelectFieldProps = Omit<ComponentPropsWithoutRef<'select'>, 'id'> & FieldOptions

export function SelectField({
  id,
  label,
  required,
  optional,
  error,
  density = 'regular',
  className = '',
  ...props
}: SelectFieldProps) {
  return (
    <Field error={error} id={id} label={label} optional={optional} required={required}>
      <select
        {...props}
        aria-describedby={error ? `${id}-error` : props['aria-describedby']}
        aria-invalid={error ? true : undefined}
        className={`${INPUT_STYLE} ${SIZES[density]} ${className}`}
        id={id}
        required={required}
      />
    </Field>
  )
}

export function PasswordInput({ className, ...props }: Omit<InputFieldProps, 'type'>) {
  const [visible, setVisible] = useState(false)

  return (
    <div className="relative">
      <InputField
        className={`pr-20 ${className ?? ''}`}
        {...props}
        type={visible ? 'text' : 'password'}
      />
      <button
        aria-controls={props.id}
        aria-label={visible ? 'Hide password' : 'Show password'}
        className="absolute right-2 top-[1.9rem] min-h-10 rounded-lg px-2 text-sm font-medium text-ink-muted hover:text-ink"
        onClick={() => setVisible((current) => !current)}
        type="button"
      >
        {visible ? 'Hide' : 'Show'}
      </button>
    </div>
  )
}

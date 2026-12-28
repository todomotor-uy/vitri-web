'use client'

/** The parts of Kasat's design system that /oportunidades uses (design-system/core and forms). */
import { useEffect, useId, useRef, useState } from 'react'
import type { ButtonHTMLAttributes, CSSProperties, HTMLAttributes, InputHTMLAttributes, ReactNode } from 'react'

export interface Option {
  value: string
  label: string
}

export type BadgeVariant = 'terra' | 'green' | 'neutral' | 'success' | 'warning' | 'danger' | 'info'

const BADGE: Record<BadgeVariant, [string, string]> = {
  terra: ['var(--terra-100)', 'var(--terra-700)'],
  green: ['var(--green-100)', 'var(--green-700)'],
  neutral: ['var(--surface-3)', 'var(--ink-600)'],
  success: ['var(--success-100)', 'var(--green-700)'],
  warning: ['var(--warning-100)', '#8a5a12'],
  danger: ['var(--danger-100)', '#a83a31'],
  info: ['var(--info-100)', 'var(--info-500)'],
}

export function Badge({ variant = 'neutral', style, children, ...rest }: HTMLAttributes<HTMLSpanElement> & { variant?: BadgeVariant }) {
  const [background, color] = BADGE[variant]
  return (
    <span className="kst-badge" style={{ background, color, ...style }} {...rest}>
      {children}
    </span>
  )
}

export function Card({
  accent,
  padding = 'md',
  className = '',
  style,
  children,
  ...rest
}: HTMLAttributes<HTMLDivElement> & { accent?: 'terra' | 'green'; padding?: 'none' | 'sm' | 'md' }) {
  return (
    <div className={`kst-card ${className}`} style={style} {...rest}>
      {accent && <span className={`kst-card__accent kst-card__accent--${accent}`} />}
      <div className={`kst-card__body kst-card__body--${padding}`}>{children}</div>
    </div>
  )
}

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'outline' | 'ghost'; size?: 'sm' | 'md' }) {
  return <button type={type} className={`kst-btn kst-btn--${variant} kst-btn--${size} ${className}`} {...rest} />
}

function Label({ htmlFor, children }: { htmlFor: string; children: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="kst-label">
      {children}
    </label>
  )
}

export function Input({
  label,
  suffix,
  hint,
  error,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { label: string; suffix?: ReactNode; hint?: string; error?: string }) {
  const id = useId()
  return (
    <div className="kst-field">
      <Label htmlFor={id}>{label}</Label>
      <div className={`kst-control kst-input${error ? ' is-invalid' : ''}${rest.disabled ? ' is-disabled' : ''}`}>
        <input id={id} aria-invalid={error ? true : undefined} {...rest} />
        {suffix && <span className="kst-input__suffix">{suffix}</span>}
      </div>
      {hint && !error && <span className="kst-hint">{hint}</span>}
      {error && <span className="kst-error">{error}</span>}
    </div>
  )
}

export function Select({
  label,
  value,
  options,
  placeholder,
  onChange,
}: {
  label: string
  value: string
  options: Option[]
  placeholder?: string
  onChange: (value: string) => void
}) {
  const id = useId()
  return (
    <div className="kst-field">
      <Label htmlFor={id}>{label}</Label>
      <select id={id} className="kst-control kst-select" data-empty={!value || undefined} value={value} onChange={(e) => onChange(e.target.value)}>
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  )
}

/**
 * A select of several values: a button that opens a panel of checkboxes (a
 * `<select multiple>` cannot be used on a phone). Chosen values that are no
 * longer among the options stay listed, so they can be removed.
 */
export function MultiSelect({
  label,
  options,
  value,
  placeholder,
  onChange,
}: {
  label: string
  options: string[]
  value: string[]
  placeholder: string
  onChange: (value: string[]) => void
}) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const box = useRef<HTMLDivElement>(null)

  const all = [...value.filter((v) => !options.includes(v)), ...options]
  const filtered = search.trim() ? all.filter((o) => o.toLowerCase().includes(search.trim().toLowerCase())) : all

  useEffect(() => {
    if (!open) return
    const outside = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false)
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', outside)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('mousedown', outside)
      document.removeEventListener('keydown', key)
    }
  }, [open])

  return (
    <div ref={box} className="kst-field kst-multi">
      <Label htmlFor={id}>{label}</Label>
      <button
        id={id}
        type="button"
        className="kst-control kst-multi__button"
        data-empty={value.length === 0 || undefined}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        {value.length === 0 ? placeholder : value.length <= 2 ? value.join(', ') : `${value.length} seleccionados`}
      </button>
      {open && (
        <div role="listbox" aria-multiselectable className="kst-multi__panel">
          {all.length > 8 && (
            <input autoFocus className="kst-multi__search" placeholder="Buscar…" value={search} onChange={(e) => setSearch(e.target.value)} />
          )}
          {value.length > 0 && (
            <button type="button" className="kst-multi__clear" onClick={() => onChange([])}>
              Limpiar selección
            </button>
          )}
          {filtered.length === 0 ? (
            <p className="kst-multi__none">Sin resultados</p>
          ) : (
            filtered.map((o) => (
              <label key={o} role="option" aria-selected={value.includes(o)} className="kst-multi__option">
                <input
                  type="checkbox"
                  checked={value.includes(o)}
                  onChange={() => onChange(value.includes(o) ? value.filter((v) => v !== o) : [...value, o])}
                />
                <span>{o}</span>
              </label>
            ))
          )}
        </div>
      )}
    </div>
  )
}

export function Checkbox({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="kst-check" style={{ '--check': 'var(--brand-primary)' } as CSSProperties}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  )
}

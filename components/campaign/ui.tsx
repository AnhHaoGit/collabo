import { useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown, Loader2, Sparkles, X } from 'lucide-react'

/* -------------------------------- Field ---------------------------------- */

interface FieldProps {
  label: string
  required?: boolean
  hint?: string
  error?: string
  htmlFor?: string
  optional?: boolean
  children: React.ReactNode
  className?: string
}

export function Field({ label, required, hint, error, htmlFor, optional, children, className }: FieldProps) {
  return (
    <div className={`field ${className ?? ''}`}>
      <label className="field-label" htmlFor={htmlFor}>
        {label}
        {required && <span className="req">*</span>}
        {optional && <span className="text-muted" style={{ fontWeight: 400 }}>· Optional</span>}
      </label>
      {children}
      {hint && !error && <span className="field-hint">{hint}</span>}
      {error && (
        <span className="field-error" role="alert">
          <X size={12} /> {error}
        </span>
      )}
    </div>
  )
}

/* ------------------------------- Chips ----------------------------------- */

interface ChipSelectProps {
  options: string[]
  value: string[]
  onChange: (next: string[]) => void
  allowCustom?: boolean
  addLabel?: string
}

export function ChipSelect({ options, value, onChange, allowCustom, addLabel = 'Add' }: ChipSelectProps) {
  const [custom, setCustom] = useState('')
  const [adding, setAdding] = useState(false)

  const toggle = (option: string) => {
    onChange(value.includes(option) ? value.filter((v) => v !== option) : [...value, option])
  }

  const submitCustom = () => {
    const next = custom.trim()
    if (next && !value.includes(next)) onChange([...value, next])
    setCustom('')
    setAdding(false)
  }

  const all = [...options, ...value.filter((v) => !options.includes(v))]

  return (
    <div className="chip-row">
      {all.map((option) => {
        const selected = value.includes(option)
        return (
          <button
            type="button"
            key={option}
            className={`chip ${selected ? 'selected' : ''}`}
            aria-pressed={selected}
            onClick={() => toggle(option)}
          >
            {selected && <Check size={13} className="chip-check" />}
            {option}
          </button>
        )
      })}
      {allowCustom && !adding && (
        <button type="button" className="chip chip-add" onClick={() => setAdding(true)}>
          + {addLabel}
        </button>
      )}
      {allowCustom && adding && (
        <span className="chip chip-input">
          <input
            autoFocus
            value={custom}
            placeholder="Type and press Enter"
            onChange={(e) => setCustom(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                submitCustom()
              }
              if (e.key === 'Escape') setAdding(false)
            }}
            onBlur={submitCustom}
          />
        </span>
      )}
    </div>
  )
}

/* --------------------------- Searchable select --------------------------- */

interface SearchSelectProps {
  options: string[]
  value: string
  onChange: (value: string) => void
  placeholder?: string
  invalid?: boolean
  id?: string
}

export function SearchSelect({ options, value, onChange, placeholder = 'Search…', invalid, id }: SearchSelectProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)
  const listId = useId()

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [open])

  const filtered = options.filter((o) => o.toLowerCase().includes(query.toLowerCase()))

  return (
    <div className="search-select" ref={rootRef}>
      <button
        id={id}
        type="button"
        className={`select select-trigger ${invalid ? 'invalid' : ''} ${value ? '' : 'is-empty'}`}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span>{value || placeholder}</span>
        <ChevronDown size={15} className="select-caret" />
      </button>
      {open && (
        <div className="select-popover" id={listId} role="listbox">
          <input
            autoFocus
            className="input select-search"
            placeholder="Search categories…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className="select-options">
            {filtered.length === 0 && <div className="select-empty">No match. Try another word.</div>}
            {filtered.map((option) => (
              <button
                type="button"
                key={option}
                role="option"
                aria-selected={option === value}
                className={`select-option ${option === value ? 'active' : ''}`}
                onClick={() => {
                  onChange(option)
                  setOpen(false)
                  setQuery('')
                }}
              >
                {option}
                {option === value && <Check size={14} />}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

/* --------------------------------- AI ------------------------------------ */

interface AiHelperProps {
  label: string
  suggestions: string[]
  onApply: (text: string) => void
  applyLabel?: string
  note?: string
}

export function AiHelper({ label, suggestions, onApply, applyLabel = 'Use suggestion', note }: AiHelperProps) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [index, setIndex] = useState(0)

  const generate = () => {
    setOpen(true)
    setLoading(true)
    window.setTimeout(() => {
      setLoading(false)
      setIndex((i) => (i + 1) % suggestions.length)
    }, 700)
  }

  return (
    <div className="ai-helper">
      {!open && (
        <button type="button" className="ai-btn" onClick={generate}>
          <Sparkles size={13} /> {label}
        </button>
      )}
      {open && (
        <div className="ai-panel" aria-live="polite">
          <div className="ai-panel-head">
            <span className="ai-panel-title">
              <Sparkles size={13} /> Collabo Assistant
            </span>
            <button
              type="button"
              className="btn-icon ai-close"
              onClick={() => setOpen(false)}
              aria-label="Close suggestion"
            >
              <X size={14} />
            </button>
          </div>
          {loading ? (
            <div className="ai-loading">
              <Loader2 size={14} className="spin" /> Drafting a suggestion…
            </div>
          ) : (
            <>
              <p className="ai-text">{suggestions[index]}</p>
              <div className="ai-actions">
                <button type="button" className="btn btn-sm btn-soft" onClick={() => { onApply(suggestions[index]); setOpen(false) }}>
                  {applyLabel}
                </button>
                <button type="button" className="btn btn-sm btn-ghost" onClick={generate}>
                  Try another
                </button>
              </div>
            </>
          )}
          <p className="ai-note">{note ?? 'Sample suggestion · no AI service is connected in this demo.'}</p>
        </div>
      )}
    </div>
  )
}

/* ------------------------------- Toast ----------------------------------- */

export interface ToastMessage {
  id: string
  title: string
  description?: string
  tone: 'success' | 'info'
}

export function ToastStack({ toasts, onDismiss }: { toasts: ToastMessage[]; onDismiss: (id: string) => void }) {
  return (
    <div className="toast-stack" role="status" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast toast-${toast.tone}`}>
          <span className="toast-icon">
            <Check size={15} />
          </span>
          <div className="toast-body">
            <strong>{toast.title}</strong>
            {toast.description && <span>{toast.description}</span>}
          </div>
          <button type="button" className="toast-close" onClick={() => onDismiss(toast.id)} aria-label="Dismiss">
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  )
}

/* ------------------------------- Modal ----------------------------------- */

interface ModalProps {
  open: boolean
  onClose: () => void
  labelledBy: string
  children: React.ReactNode
}

export function Modal({ open, onClose, labelledBy, children }: ModalProps) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby={labelledBy}>
        {children}
      </div>
    </div>
  )
}

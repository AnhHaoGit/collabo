"use client";
import {
  Check,
  CircleDollarSign,
  Compass,
  FileText,
  Package,
  Sparkles,
  Target,
  Users,
  CalendarClock,
  ChevronDown,
} from 'lucide-react'
import { useState } from 'react'

const ICONS = {
  overview: Compass,
  products: Package,
  goals: Target,
  budget: CircleDollarSign,
  creative: Sparkles,
  requirements: Users,
  timeline: CalendarClock,
  documents: FileText,
} as const

export type SectionKey = keyof typeof ICONS

export interface SectionItem {
  key: SectionKey
  index: string
  label: string
  short: string
}

export const SECTIONS: SectionItem[] = [
  { key: 'overview', index: '01', label: 'Campaign Overview', short: 'Overview' },
  { key: 'products', index: '02', label: 'Products & Services', short: 'Products' },
  { key: 'goals', index: '03', label: 'Goals & Audience', short: 'Goals' },
  { key: 'budget', index: '04', label: 'Budget & Compensation', short: 'Budget' },
  { key: 'creative', index: '05', label: 'Creative Brief', short: 'Creative' },
  { key: 'requirements', index: '06', label: 'Creator Requirements', short: 'Creators' },
  { key: 'timeline', index: '07', label: 'Timeline & Milestones', short: 'Timeline' },
  { key: 'documents', index: '08', label: 'Files & Documents', short: 'Files' },
]

interface CampaignNavProps {
  active: SectionKey
  progress: Record<string, { done: number; total: number }>
  onNavigate: (key: SectionKey) => void
}

export function CampaignNav({ active, progress, onNavigate }: CampaignNavProps) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const activeSection = SECTIONS.find((s) => s.key === active) ?? SECTIONS[0]
  const completedCount = SECTIONS.filter((s) => {
    const p = progress[s.key]
    return p && p.done === p.total
  }).length

  const statusOf = (key: SectionKey) => {
    const p = progress[key]
    if (!p) return 'empty'
    if (p.done === 0) return 'empty'
    if (p.done === p.total) return 'complete'
    return 'partial'
  }

  return (
    <>
      <aside className="section-nav" aria-label="Campaign sections">
        <div className="nav-head">
          <span className="eyebrow">Campaign Sections</span>
          <span className="nav-count">{completedCount}/{SECTIONS.length}</span>
        </div>
        <ol className="nav-list">
          {SECTIONS.map((section) => {
            const Icon = ICONS[section.key]
            const state = statusOf(section.key)
            return (
              <li key={section.key}>
                <button
                  type="button"
                  className={`nav-item ${active === section.key ? 'active' : ''}`}
                  onClick={() => onNavigate(section.key)}
                  aria-current={active === section.key ? 'true' : undefined}
                >
                  <Icon size={15} className="nav-icon" />
                  <span className="nav-label">{section.label}</span>
                  <span className={`nav-state ${state}`} aria-label={state}>
                    {state === 'complete' ? <Check size={11} /> : <span className="nav-dot" />}
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
        <div className="nav-foot">
          <p>Drafts save to this browser.</p>
          <span>{completedCount} of {SECTIONS.length} sections complete</span>
        </div>
      </aside>

      {/* Mobile compact navigator */}
      <div className={`mobile-nav ${mobileOpen ? 'open' : ''}`}>
        <button
          type="button"
          className="mobile-nav-trigger"
          onClick={() => setMobileOpen((v) => !v)}
          aria-expanded={mobileOpen}
        >
          <span className="mobile-nav-current">
            <span className="mobile-nav-index">{activeSection.index}</span>
            {activeSection.label}
          </span>
          <ChevronDown size={16} className="mobile-nav-caret" />
        </button>
        {mobileOpen && (
          <div className="mobile-nav-menu">
            {SECTIONS.map((section) => {
              const Icon = ICONS[section.key]
              const state = statusOf(section.key)
              return (
                <button
                  type="button"
                  key={section.key}
                  className={`mobile-nav-item ${active === section.key ? 'active' : ''}`}
                  onClick={() => {
                    onNavigate(section.key)
                    setMobileOpen(false)
                  }}
                >
                  <Icon size={15} />
                  <span>{section.label}</span>
                  {state === 'complete' ? (
                    <Check size={13} className="nav-check" />
                  ) : (
                    <span className={`nav-state ${state}`}><span className="nav-dot" /></span>
                  )}
                </button>
              )
            })}
          </div>
        )}
      </div>
    </>
  )
}

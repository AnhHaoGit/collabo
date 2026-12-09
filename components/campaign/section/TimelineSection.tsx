import { useState } from 'react'
import { ArrowDown, ArrowUp, CalendarClock, MapPin, Pencil, Plus, Trash2, UserRound } from 'lucide-react'
import type { Milestone } from '@/types/campaign'
import { RESPONSIBLE_PARTIES } from '@/components/campaign/options'
import { formatDate, uid } from '@/lib/campaign'
import { Field } from '@/components/campaign/ui'
import { SectionWrap, type SectionProps } from './shared'

interface MilestoneItemProps {
  milestone: Milestone
  index: number
  total: number
  open: boolean
  onToggle: () => void
  onChange: (patch: Partial<Milestone>) => void
  onRemove: () => void
  onMove: (direction: -1 | 1) => void
}

function MilestoneItem({ milestone, index, total, open, onToggle, onChange, onRemove, onMove }: MilestoneItemProps) {
  const date = milestone.date ? new Date(milestone.date) : null
  const day = date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString('en-GB', { day: '2-digit' }) : '—'
  const month = date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString('en-GB', { month: 'short' }) : ''

  return (
    <li className={`timeline-item ${open ? 'open' : ''}`}>
      <div className="timeline-date">
        <span className="timeline-day">{day}</span>
        <span className="timeline-month">{month}</span>
      </div>
      <span className="timeline-marker" aria-hidden="true" />
      <div className="timeline-card">
        <div className="timeline-card-head">
          <div className="timeline-title-block">
            <span className="timeline-step">Milestone {String(index + 1).padStart(2, '0')}</span>
            <strong>{milestone.title || 'Untitled milestone'}</strong>
            <span className="timeline-when">
              {formatDate(milestone.date)}
              {milestone.time && ` · ${milestone.time}`}
            </span>
          </div>
          <div className="timeline-actions">
            <button type="button" className="btn-icon" onClick={() => onMove(-1)} disabled={index === 0} aria-label="Move milestone up">
              <ArrowUp size={14} />
            </button>
            <button type="button" className="btn-icon" onClick={() => onMove(1)} disabled={index === total - 1} aria-label="Move milestone down">
              <ArrowDown size={14} />
            </button>
            <button type="button" className="btn-icon" onClick={onToggle} aria-label={open ? 'Close milestone editor' : 'Edit milestone'} aria-expanded={open}>
              <Pencil size={14} />
            </button>
            <button type="button" className="btn-icon" onClick={onRemove} aria-label="Delete milestone">
              <Trash2 size={14} />
            </button>
          </div>
        </div>

        {!open && (
          <div className="timeline-card-body">
            {milestone.description && <p>{milestone.description}</p>}
            <div className="timeline-meta">
              {milestone.responsible && (
                <span className="tag"><UserRound size={11} /> {milestone.responsible}</span>
              )}
              {milestone.location && (
                <span className="tag"><MapPin size={11} /> {milestone.location}</span>
              )}
            </div>
          </div>
        )}

        {open && (
          <div className="timeline-form form-grid cols-2">
            <Field label="Milestone Title" htmlFor={`ms-title-${milestone.id}`} className="span-2">
              <input
                id={`ms-title-${milestone.id}`}
                className="input"
                value={milestone.title}
                placeholder="e.g. Draft Submission"
                onChange={(e) => onChange({ title: e.target.value })}
              />
            </Field>
            <Field label="Date" htmlFor={`ms-date-${milestone.id}`}>
              <input
                id={`ms-date-${milestone.id}`}
                className="input"
                type="date"
                value={milestone.date}
                onChange={(e) => onChange({ date: e.target.value })}
              />
            </Field>
            <Field label="Time" optional htmlFor={`ms-time-${milestone.id}`}>
              <input
                id={`ms-time-${milestone.id}`}
                className="input"
                type="time"
                value={milestone.time}
                onChange={(e) => onChange({ time: e.target.value })}
              />
            </Field>
            <Field label="Description" htmlFor={`ms-desc-${milestone.id}`} className="span-2">
              <textarea
                id={`ms-desc-${milestone.id}`}
                className="textarea"
                rows={2}
                value={milestone.description}
                placeholder="What happens at this stage?"
                onChange={(e) => onChange({ description: e.target.value })}
              />
            </Field>
            <Field label="Responsible Party" htmlFor={`ms-resp-${milestone.id}`}>
              <select
                id={`ms-resp-${milestone.id}`}
                className="select"
                value={milestone.responsible}
                onChange={(e) => onChange({ responsible: e.target.value })}
              >
                <option value="">Not assigned</option>
                {RESPONSIBLE_PARTIES.map((party) => (
                  <option key={party} value={party}>{party}</option>
                ))}
              </select>
            </Field>
            <Field label="Location" optional htmlFor={`ms-loc-${milestone.id}`}>
              <input
                id={`ms-loc-${milestone.id}`}
                className="input"
                value={milestone.location}
                placeholder="e.g. Google Meet, Ho Chi Minh City"
                onChange={(e) => onChange({ location: e.target.value })}
              />
            </Field>
            <div className="timeline-form-actions span-2">
              <button type="button" className="btn btn-sm btn-primary" onClick={onToggle}>Done editing</button>
            </div>
          </div>
        )}
      </div>
    </li>
  )
}

export function TimelineSection({ campaign, update }: SectionProps) {
  const [openId, setOpenId] = useState<string | null>(campaign.milestones[0]?.id ?? null)

  const changeMilestone = (id: string, patch: Partial<Milestone>) => {
    update({ milestones: campaign.milestones.map((m) => (m.id === id ? { ...m, ...patch } : m)) })
  }

  const removeMilestone = (id: string) => {
    update({ milestones: campaign.milestones.filter((m) => m.id !== id) })
    if (openId === id) setOpenId(null)
  }

  const moveMilestone = (index: number, direction: -1 | 1) => {
    const next = [...campaign.milestones]
    const target = index + direction
    if (target < 0 || target >= next.length) return
    ;[next[index], next[target]] = [next[target], next[index]]
    update({ milestones: next })
  }

  const addMilestone = () => {
    const milestone: Milestone = {
      id: uid('ms'),
      title: '',
      date: '',
      time: '',
      description: '',
      responsible: 'Brand',
      location: '',
    }
    update({ milestones: [...campaign.milestones, milestone] })
    setOpenId(milestone.id)
  }

  return (
    <SectionWrap
      id="timeline"
      index="07"
      title="Timeline & Milestones"
      description="Plan important dates and keep every collaboration on track."
      aside={
        <span className="count-pill">
          <CalendarClock size={13} /> {campaign.milestones.length} milestones
        </span>
      }
    >
      {campaign.milestones.length === 0 ? (
        <div className="empty-state">
          <span className="empty-icon"><CalendarClock size={19} /></span>
          <h4>No milestones yet</h4>
          <p>Add key dates such as product delivery, draft review and content publication.</p>
          <button type="button" className="btn btn-secondary btn-sm" style={{ marginTop: 10 }} onClick={addMilestone}>
            <Plus size={15} /> Add milestone
          </button>
        </div>
      ) : (
        <>
          <ol className="timeline">
            {campaign.milestones.map((milestone, index) => (
              <MilestoneItem
                key={milestone.id}
                milestone={milestone}
                index={index}
                total={campaign.milestones.length}
                open={openId === milestone.id}
                onToggle={() => setOpenId(openId === milestone.id ? null : milestone.id)}
                onChange={(patch) => changeMilestone(milestone.id, patch)}
                onRemove={() => removeMilestone(milestone.id)}
                onMove={(direction) => moveMilestone(index, direction)}
              />
            ))}
          </ol>
          <button type="button" className="add-row-btn" onClick={addMilestone}>
            <span className="add-row-icon"><Plus size={15} /></span>
            Add milestone
            <span className="add-row-hint">Keep the whole collaboration on schedule</span>
          </button>
        </>
      )}
    </SectionWrap>
  )
}

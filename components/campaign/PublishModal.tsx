"use client"
import { CheckCircle2, Globe, X } from 'lucide-react'
import type { Campaign } from '@/types/campaign'
import { formatDate, formatVND } from '@/lib/campaign'
import { Modal } from '@/components/campaign/ui'

interface PublishModalProps {
  open: boolean
  campaign: Campaign
  onClose: () => void
  onConfirm: () => void
}

export function PublishModal({ open, campaign, onClose, onConfirm }: PublishModalProps) {
  return (
    <Modal open={open} onClose={onClose} labelledBy="publish-title">
      <div className="modal-head">
        <span className="modal-icon"><Globe size={18} /></span>
        <button type="button" className="btn-icon modal-close" onClick={onClose} aria-label="Close">
          <X size={16} />
        </button>
      </div>
      <h2 id="publish-title" className="modal-title">Publish this campaign?</h2>
      <p className="modal-desc">
        The campaign will move from Draft to Active. Your agency and selected creators will be able to
        view the brief and requirements.
      </p>

      <div className="modal-summary">
        <div className="modal-campaign">
          <span className="eyebrow">Campaign</span>
          <strong>{campaign.name || 'Untitled campaign'}</strong>
        </div>
        <dl className="modal-list">
          <div><dt>Category</dt><dd>{campaign.category || '—'}</dd></div>
          <div><dt>Objective</dt><dd>{campaign.objective || '—'}</dd></div>
          <div><dt>Platforms</dt><dd>{campaign.platforms.join(', ') || '—'}</dd></div>
          <div>
            <dt>Dates</dt>
            <dd>{formatDate(campaign.startDate)} – {formatDate(campaign.endDate)}</dd>
          </div>
          <div><dt>Budget</dt><dd>{campaign.budget.total > 0 ? formatVND(campaign.budget.total) : '—'}</dd></div>
          <div><dt>Deliverables</dt><dd>{campaign.creative.deliverables.length} content items</dd></div>
        </dl>
      </div>

      <p className="modal-note">
        <CheckCircle2 size={14} /> You can keep editing the campaign after it goes live.
      </p>

      <div className="modal-actions">
        <button type="button" className="btn btn-secondary" onClick={onClose}>Keep editing</button>
        <button type="button" className="btn btn-primary" onClick={onConfirm}>Publish campaign</button>
      </div>
    </Modal>
  )
}

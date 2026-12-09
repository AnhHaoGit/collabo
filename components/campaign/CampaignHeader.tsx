"use client";
import { ChevronRight, CloudUpload, Loader2 } from 'lucide-react'

interface CampaignHeaderProps {
  saveState: 'saved' | 'unsaved' | 'saving'
  onSaveDraft: () => void
  onPublish: () => void
  published?: boolean
}

export function CampaignHeader({ saveState, onSaveDraft, onPublish, published }: CampaignHeaderProps) {
  return (
    <header className="app-header">
      <div className="header-inner">
        <div className="header-left">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <path
                  d="M17 7.5a6.5 6.5 0 1 0 0 9"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
                <circle cx="18.5" cy="12" r="1.4" fill="currentColor" />
              </svg>
            </span>
            <span className="brand-name">collabo</span>
          </div>
          <span className="header-sep" aria-hidden="true" />
          <nav className="breadcrumb" aria-label="Breadcrumb">
            <span>Campaigns</span>
            <ChevronRight size={13} />
            <span className="current">Create Campaign</span>
          </nav>
        </div>

        {published ? (
          <span className="status-pill active">
            <span className="dot" />
            Active campaign
          </span>
        ) : (
        <div className="header-actions">
          <span className={`save-status ${saveState}`}>
            {saveState === 'saving' ? (
              <Loader2 size={13} className="spin" />
            ) : (
              <span className="save-dot" />
            )}
            <span className="save-label">
              {saveState === 'saved' ? 'All changes saved' : saveState === 'saving' ? 'Saving…' : 'Unsaved changes'}
            </span>
          </span>
          <button type="button" className="btn btn-secondary btn-sm header-draft" onClick={onSaveDraft} aria-label="Save as Draft" title="Save as Draft">
            <CloudUpload size={15} />
            <span>Save as Draft</span>
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={onPublish}>
            Publish Campaign
          </button>
        </div>
        )}
      </div>
    </header>
  )
}

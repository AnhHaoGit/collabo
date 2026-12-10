"use client";
import { useState } from 'react'
import { CalendarDays, ChevronDown, CircleDollarSign, Package, Flag } from 'lucide-react'
import type { Campaign } from '@/types/campaign'
import { formatCompactVND, formatDate } from '@/lib/campaign'

interface CampaignSummaryProps {
  campaign: Campaign
  completion: number
}

export function CampaignSummary({ campaign, completion }: CampaignSummaryProps) {
  const [open, setOpen] = useState(false)
  const creatorBudget = campaign.budget.perCreator * campaign.budget.plannedCreators
  const totalBudget = campaign.budget.total

  return (
    <aside className={`campaign-summary ${open ? 'open' : ''}`} aria-label="Campaign summary">
      <button type="button" className="summary-mobile-trigger" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <span>
          <span className="eyebrow">Campaign Summary</span>
          <strong>{completion}% complete</strong>
        </span>
        <ChevronDown size={17} className="summary-caret" />
      </button>

      <div className="summary-inner">
        <div className="summary-head">
          <div>
            <span className="eyebrow">Campaign Summary</span>
            <h2 className="summary-name">{campaign.name.trim() || 'Untitled campaign'}</h2>
          </div>
          <span className={`status-pill ${campaign.status}`}>
            <span className="dot" />
            {campaign.status === 'active' ? 'Active' : 'Draft'}
          </span>
        </div>

        <div className="summary-progress">
          <div className="summary-progress-top">
            <span>Form completion</span>
            <strong>{completion}%</strong>
          </div>
          <div className="progress-track">
            <span className="progress-fill" style={{ width: `${completion}%` }} />
          </div>
        </div>

        <dl className="summary-list">
          <div className="summary-row">
            <dt>Platforms</dt>
            <dd>
              {campaign.platforms.length > 0 ? (
                <div className="summary-chips">
                  {campaign.platforms.map((platform) => (
                    <span className="tag" key={platform}>{platform}</span>
                  ))}
                </div>
              ) : (
                <span className="summary-empty">Not selected</span>
              )}
            </dd>
          </div>

          <div className="summary-row">
            <dt><CalendarDays size={13} /> Dates</dt>
            <dd>
              {campaign.startDate && campaign.endDate ? (
                <>
                  {formatDate(campaign.startDate)}
                  <span className="summary-sep">–</span>
                  {formatDate(campaign.endDate)}
                </>
              ) : (
                <span className="summary-empty">Not set</span>
              )}
            </dd>
          </div>

          <div className="summary-row">
            <dt><CircleDollarSign size={13} /> Total budget</dt>
            <dd className={totalBudget > 0 ? 'summary-strong' : ''}>
              {totalBudget > 0 ? formatCompactVND(totalBudget) : <span className="summary-empty">Not set</span>}
            </dd>
          </div>

          <div className="summary-row">
            <dt><Package size={13} /> Products</dt>
            <dd>{campaign.products.length} {campaign.products.length === 1 ? 'product' : 'products'}</dd>
          </div>

          <div className="summary-row">
            <dt><Flag size={13} /> Milestones</dt>
            <dd>{campaign.milestones.length} {campaign.milestones.length === 1 ? 'milestone' : 'milestones'}</dd>
          </div>
        </dl>

        {totalBudget > 0 && (
          <div className="summary-budget">
            <div className="summary-budget-row">
              <span>Creator compensation</span>
              <strong>{formatCompactVND(creatorBudget)}</strong>
            </div>
            <div className="summary-budget-row">
              <span>Unallocated</span>
              <strong>{formatCompactVND(Math.max(totalBudget - creatorBudget - campaign.budget.productSeeding - campaign.budget.additionalExpenses, 0))}</strong>
            </div>
          </div>
        )}

        <p className="summary-note">Only your team can see this campaign until you publish it.</p>
      </div>
    </aside>
  )
}

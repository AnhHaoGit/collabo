import type { LucideIcon } from 'lucide-react'
import {
  Heart,
  Megaphone,
  Rocket,
  ShoppingBag,
  Sparkles,
  Users,
  Check,
  CalendarRange,
  MapPin,
} from 'lucide-react'
import { CAMPAIGN_TYPES, CATEGORIES, OBJECTIVES, PLATFORMS } from '@/components/campaign/options'
import { AiHelper, ChipSelect, Field, SearchSelect } from '../ui'
import { SectionWrap, type SectionProps } from './shared'

const ICONS: Record<string, LucideIcon> = {
  Megaphone,
  Rocket,
  ShoppingBag,
  Heart,
  Users,
  Sparkles,
}

const DESCRIPTION_SUGGESTIONS = [
  'We are launching a lightweight vitamin C serum for busy people who want healthy, glowing skin without a long routine. We want creators to show their real morning routine, how the serum fits between cleansing and sunscreen, and what changed after four weeks of daily use. Honest, warm storytelling works best — no polished studio ads.',
  'A summer campaign that introduces our new sunscreen-serum duo to young professionals in Vietnam. Creators show a real morning routine in natural light, explain why the texture matters under makeup, and invite their audience to build a simple two-step ritual for the season.',
]

const OBJECTIVE_SUGGESTIONS = [
  'For this product launch, choose Product Launch as the main objective. Add Brand Awareness as a secondary goal in the brief so creators focus on reach and story, not direct sales. Track reach and video views for the first two weeks.',
  'This campaign fits Engagement best. Your audience already knows the brand, so ask creators for routine content that invites comments and saves. Keep conversion as a secondary KPI through the TikTok Shop link.',
]

export function OverviewSection({ campaign, update, errors }: SectionProps) {
  const today = new Date().toISOString().slice(0, 10)
  const dateError =
    campaign.startDate && campaign.endDate && campaign.endDate < campaign.startDate
      ? 'End date must be after the start date.'
      : errors.endDate

  return (
    <SectionWrap
      id="overview"
      index="01"
      title="Campaign Overview"
      description="Start with the essentials. Give your campaign a name and define what you want to achieve."
      aside={<span className="section-status"><span className="dot" /> Draft</span>}
    >
      <div className="form-grid cols-2">
        <Field
          label="Campaign Name"
          required
          htmlFor="campaign-name"
          error={errors.name}
          className="span-2"
          hint="A clear name helps your agency and creators find the campaign later."
        >
          <input
            id="campaign-name"
            className={`input ${errors.name ? 'invalid' : ''}`}
            value={campaign.name}
            placeholder="e.g. Glow Into Summer — Skincare Launch"
            onChange={(e) => update({ name: e.target.value })}
          />
        </Field>

        <Field
          label="Short Description"
          required
          htmlFor="campaign-description"
          error={errors.description}
          className="span-2"
        >
          <textarea
            id="campaign-description"
            className={`textarea ${errors.description ? 'invalid' : ''}`}
            value={campaign.description}
            placeholder="Tell creators what this campaign is about..."
            rows={4}
            onChange={(e) => update({ description: e.target.value })}
          />
          <div className="ai-row">
            <AiHelper
              label="Generate description"
              suggestions={DESCRIPTION_SUGGESTIONS}
              onApply={(text) => update({ description: text })}
              applyLabel="Use this description"
            />
          </div>
        </Field>
      </div>

      <div className="field-group">
        <div className="subhead">
          <div>
            <h3>Campaign Objective <span className="req">*</span></h3>
            <p>Choose the main outcome. You can refine it in the creative brief.</p>
          </div>
          <AiHelper
            label="Suggest objective"
            suggestions={OBJECTIVE_SUGGESTIONS}
            onApply={(text) => {
              if (/Product Launch/i.test(text)) update({ objective: 'Product Launch' })
              else if (/Engagement/i.test(text)) update({ objective: 'Engagement' })
            }}
            applyLabel="Apply suggestion"
          />
        </div>
        {errors.objective && <p className="field-error" style={{ marginBottom: 10 }}>{errors.objective}</p>}
        <div className="choice-grid">
          {OBJECTIVES.map((objective) => {
            const Icon = ICONS[objective.icon] ?? Sparkles
            const selected = campaign.objective === objective.value
            return (
              <button
                type="button"
                key={objective.value}
                className={`choice-card ${selected ? 'selected' : ''}`}
                aria-pressed={selected}
                onClick={() => update({ objective: objective.value })}
              >
                <span className="choice-icon"><Icon size={16} /></span>
                <span className="choice-body">
                  <span className="choice-title">{objective.value}</span>
                  <span className="choice-desc">{objective.description}</span>
                </span>
                {selected && <span className="choice-check"><Check size={11} /></span>}
              </button>
            )
          })}
        </div>
      </div>

      <div className="form-grid cols-2 field-group">
        <Field label="Campaign Category" required htmlFor="campaign-category" error={errors.category}>
          <SearchSelect
            id="campaign-category"
            options={CATEGORIES}
            value={campaign.category}
            onChange={(category) => update({ category })}
            placeholder="Select a category"
            invalid={Boolean(errors.category)}
          />
        </Field>

        <Field label="Campaign Type" htmlFor="campaign-type">
          <select
            id="campaign-type"
            className="select"
            value={campaign.type}
            onChange={(e) => update({ type: e.target.value })}
          >
            <option value="">Select a type</option>
            {CAMPAIGN_TYPES.map((type) => (
              <option key={type} value={type}>{type}</option>
            ))}
          </select>
        </Field>

        <Field label="Campaign Platforms" required error={errors.platforms} className="span-2">
          <ChipSelect
            options={PLATFORMS}
            value={campaign.platforms}
            onChange={(platforms) => update({ platforms })}
          />
        </Field>
      </div>

      <div className="form-grid cols-2 field-group">
        <Field label="Start Date" required htmlFor="start-date" error={errors.startDate}>
          <div className="input-with-icon">
            <CalendarRange size={15} />
            <input
              id="start-date"
              type="date"
              className={`input ${errors.startDate ? 'invalid' : ''}`}
              value={campaign.startDate}
              min={today}
              onChange={(e) => update({ startDate: e.target.value })}
            />
          </div>
        </Field>
        <Field label="End Date" required htmlFor="end-date" error={dateError}>
          <div className="input-with-icon">
            <CalendarRange size={15} />
            <input
              id="end-date"
              type="date"
              className={`input ${dateError ? 'invalid' : ''}`}
              value={campaign.endDate}
              min={campaign.startDate || today}
              onChange={(e) => update({ endDate: e.target.value })}
            />
          </div>
        </Field>

        <Field
          label="Campaign Location"
          optional
          htmlFor="campaign-location"
          className="span-2"
          hint="Useful for product seeding and in-person events."
        >
          <div className="input-with-icon">
            <MapPin size={15} />
            <input
              id="campaign-location"
              className="input"
              value={campaign.location}
              placeholder="e.g. Ho Chi Minh City, Vietnam"
              onChange={(e) => update({ location: e.target.value })}
            />
          </div>
        </Field>
      </div>
    </SectionWrap>
  )
}

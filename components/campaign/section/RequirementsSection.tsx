import type { CreatorRequirements } from '@/types/campaign'
import {
  CREATOR_CATEGORIES,
  CREATOR_TYPES,
  LOCATIONS,
  PLATFORMS,
} from '@/components/campaign/options'
import { Field } from '../ui'
import { ChipSelect } from '../ui'
import { SectionWrap, type SectionProps } from './shared'

function formatFollowers(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(value % 1_000_000 === 0 ? 0 : 1)}M`
  if (value >= 1_000) return `${Math.round(value / 1_000)}K`
  return String(value)
}

export function RequirementsSection({ campaign, update }: SectionProps) {
  const req = campaign.requirements
  const setReq = (patch: Partial<CreatorRequirements>) => update({ requirements: { ...req, ...patch } })

  const toggleType = (type: string) => {
    if (type === 'All Types') {
      setReq({ types: req.types.includes('All Types') ? [] : ['All Types'] })
      return
    }
    const withoutAll = req.types.filter((t) => t !== 'All Types')
    setReq({
      types: withoutAll.includes(type) ? withoutAll.filter((t) => t !== type) : [...withoutAll, type],
    })
  }

  const followersLeft = ((req.followerMin - 5000) / (2_000_000 - 5000)) * 100
  const followersRight = 100 - ((req.followerMax - 5000) / (2_000_000 - 5000)) * 100

  return (
    <SectionWrap
      id="requirements"
      index="06"
      title="Creator Requirements"
      description="Describe the creators who would be the best fit for your campaign."
    >
      <div className="form-grid cols-2">
        <Field label="Creator Type" required hint="Select all that apply.">
          <div className="chip-row">
            {CREATOR_TYPES.map((type) => {
              const selected = req.types.includes(type)
              return (
                <button
                  type="button"
                  key={type}
                  className={`chip ${selected ? 'selected' : ''}`}
                  aria-pressed={selected}
                  onClick={() => toggleType(type)}
                >
                  {type}
                </button>
              )
            })}
          </div>
        </Field>

        <Field label="Preferred Platforms" required>
          <ChipSelect options={PLATFORMS} value={req.platforms} onChange={(platforms) => setReq({ platforms })} />
        </Field>

        <Field label="Follower Range" hint={`${formatFollowers(req.followerMin)} – ${formatFollowers(req.followerMax)} followers`}>
          <div className="range">
            <div className="range-values">
              <span className="range-value">{formatFollowers(req.followerMin)}</span>
              <span className="range-value-sep">to</span>
              <span className="range-value">{formatFollowers(req.followerMax)}</span>
            </div>
            <div className="range-dual">
              <div className="range-track">
                <span className="range-fill" style={{ left: `${followersLeft}%`, right: `${followersRight}%` }} />
              </div>
              <input
                type="range"
                min={5000}
                max={2_000_000}
                step={5000}
                value={req.followerMin}
                aria-label="Minimum followers"
                onChange={(e) => setReq({ followerMin: Math.min(Number(e.target.value), req.followerMax) })}
              />
              <input
                type="range"
                min={5000}
                max={2_000_000}
                step={5000}
                value={req.followerMax}
                aria-label="Maximum followers"
                onChange={(e) => setReq({ followerMax: Math.max(Number(e.target.value), req.followerMin) })}
              />
            </div>
            <div className="range-ends">
              <span>5K</span>
              <span>2M</span>
            </div>
          </div>
        </Field>

        <Field label="Minimum Engagement Rate" hint={`${req.minEngagement}% or higher`}>
          <div className="range range-single">
            <input
              type="range"
              min={0}
              max={20}
              step={0.5}
              value={req.minEngagement}
              aria-label="Minimum engagement rate"
              onChange={(e) => setReq({ minEngagement: Number(e.target.value) })}
            />
            <div className="range-ends">
              <span>0%</span>
              <span>20%</span>
            </div>
          </div>
        </Field>

        <Field label="Content Categories" required className="span-2">
          <ChipSelect
            options={CREATOR_CATEGORIES}
            value={req.categories}
            onChange={(categories) => setReq({ categories })}
            allowCustom
            addLabel="Add category"
          />
        </Field>

        <Field label="Preferred Locations" className="span-2">
          <ChipSelect options={LOCATIONS} value={req.locations} onChange={(locations) => setReq({ locations })} />
        </Field>

        <Field
          label="Creator Experience"
          htmlFor="creator-experience"
          className="span-2"
          hint="Past campaign types, audience match and content style."
        >
          <textarea
            id="creator-experience"
            className="textarea"
            rows={3}
            value={req.experience}
            placeholder="e.g. At least one beauty campaign in the last 12 months..."
            onChange={(e) => setReq({ experience: e.target.value })}
          />
        </Field>

        <Field label="Additional Requirements" optional htmlFor="creator-additional" className="span-2">
          <textarea
            id="creator-additional"
            className="textarea"
            rows={2}
            value={req.additional}
            placeholder="Anything else creators should know before applying..."
            onChange={(e) => setReq({ additional: e.target.value })}
          />
        </Field>
      </div>
    </SectionWrap>
  )
}

import { useEffect, useState } from 'react'
import { Gauge, Plus, Target, Trash2 } from 'lucide-react'
import type { Audience, Kpi } from '@/types/campaign'
import { AGE_GROUPS, GENDERS, INTERESTS, KPI_METRICS, KPI_UNITS } from '@/components/campaign/options'
import { AiHelper, ChipSelect, Field } from '../ui'
import { uid } from '@/lib/campaign'
import { SectionWrap, type SectionProps } from './shared'

function KpiRow({ kpi, onChange, onRemove }: { kpi: Kpi; onChange: (patch: Partial<Kpi>) => void; onRemove: () => void }) {
  const [custom, setCustom] = useState(Boolean(kpi.metric) && !KPI_METRICS.includes(kpi.metric))

  useEffect(() => {
    if (kpi.metric && !KPI_METRICS.includes(kpi.metric)) setCustom(true)
  }, [kpi.metric])

  return (
    <div className="kpi-row">
      <div className="kpi-field">
        {custom ? (
          <input
            className="input"
            value={kpi.metric}
            placeholder="Custom metric name"
            onChange={(e) => onChange({ metric: e.target.value })}
            aria-label="Custom KPI metric"
          />
        ) : (
          <select
            className="select"
            value={kpi.metric}
            aria-label="KPI metric"
            onChange={(e) => {
              if (e.target.value === '__custom') {
                setCustom(true)
                onChange({ metric: '' })
              } else {
                onChange({ metric: e.target.value })
              }
            }}
          >
            <option value="">Select metric</option>
            {KPI_METRICS.map((metric) => (
              <option key={metric} value={metric}>{metric}</option>
            ))}
            <option value="__custom">Custom metric…</option>
          </select>
        )}
      </div>
      <div className="kpi-field kpi-target">
        <input
          className="input"
          value={kpi.target}
          inputMode="decimal"
          placeholder="Target"
          aria-label="KPI target"
          onChange={(e) => onChange({ target: e.target.value.replace(/[^\d.]/g, '') })}
        />
      </div>
      <div className="kpi-field kpi-unit">
        <select
          className="select"
          value={kpi.unit}
          aria-label="KPI unit"
          onChange={(e) => onChange({ unit: e.target.value })}
        >
          {KPI_UNITS.map((unit) => (
            <option key={unit} value={unit}>{unit}</option>
          ))}
        </select>
      </div>
      <button type="button" className="btn-icon kpi-remove" onClick={onRemove} aria-label="Remove KPI">
        <Trash2 size={14} />
      </button>
    </div>
  )
}

function DualRange({
  min,
  max,
  step,
  valueMin,
  valueMax,
  onChange,
  format = (v: number) => String(v),
}: {
  min: number
  max: number
  step: number
  valueMin: number
  valueMax: number
  onChange: (min: number, max: number) => void
  format?: (v: number) => string
}) {
  const left = ((valueMin - min) / (max - min)) * 100
  const right = 100 - ((valueMax - min) / (max - min)) * 100

  return (
    <div className="range">
      <div className="range-values">
        <span className="range-value">{format(valueMin)}</span>
        <span className="range-value-sep">to</span>
        <span className="range-value">{format(valueMax)}</span>
      </div>
      <div className="range-dual">
        <div className="range-track">
          <span className="range-fill" style={{ left: `${left}%`, right: `${right}%` }} />
        </div>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={valueMin}
          aria-label="Minimum"
          onChange={(e) => onChange(Math.min(Number(e.target.value), valueMax), valueMax)}
        />
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={valueMax}
          aria-label="Maximum"
          onChange={(e) => onChange(valueMin, Math.max(Number(e.target.value), valueMin))}
        />
      </div>
      <div className="range-ends">
        <span>{format(min)}</span>
        <span>{format(max)}</span>
      </div>
    </div>
  )
}

const KPI_SUGGESTIONS = [
  'Benchmark set for a 10-creator skincare launch: Reach 1,500,000 people, Video Views 800,000, Engagement Rate 4.5%. Add Clicks 25,000 if you also run TikTok Shop links.',
  'For a launch with 30-day tracking: Impressions 2,000,000, Video Views 1,000,000, Engagement Rate 4%, Conversions 500. Review results weekly with your agency.',
]

const KEY_MESSAGE_SUGGESTIONS = [
  'Your morning glow should not take an hour. Two simple steps, four weeks of daily use, and skin that looks healthy in real light — no filter needed.',
  'Real skin, real routine, real results. Show how one serum fits into the five minutes you already have each morning.',
]

export function GoalsSection({ campaign, update }: SectionProps) {
  const setAudience = (patch: Partial<Audience>) => update({ audience: { ...campaign.audience, ...patch } })

  const addKpi = (metric = 'Reach', unit = 'people', target = '') => {
    update({ kpis: [...campaign.kpis, { id: uid('kpi'), metric, unit, target }] })
  }

  const changeKpi = (id: string, patch: Partial<Kpi>) => {
    update({ kpis: campaign.kpis.map((k) => (k.id === id ? { ...k, ...patch } : k)) })
  }

  const removeKpi = (id: string) => update({ kpis: campaign.kpis.filter((k) => k.id !== id) })

  const missingMetrics = KPI_METRICS.filter((metric) => !campaign.kpis.some((k) => k.metric === metric))

  return (
    <SectionWrap
      id="goals"
      index="03"
      title="Goals & Audience"
      description="Define your campaign goals and the audience you want to reach."
    >
      <div className="field-group">
        <div className="subhead">
          <div>
            <h3><Target size={15} style={{ marginRight: 6, verticalAlign: -2 }} /> Campaign KPIs</h3>
            <p>Add the numbers that define success for this campaign.</p>
          </div>
          <AiHelper
            label="Suggest KPIs"
            suggestions={KPI_SUGGESTIONS}
            applyLabel="Add suggested KPIs"
            onApply={() => {
              update({
                kpis: [
                  ...campaign.kpis,
                  { id: uid('kpi'), metric: 'Impressions', target: '2000000', unit: 'impressions' },
                  { id: uid('kpi'), metric: 'Video Views', target: '1000000', unit: 'views' },
                  { id: uid('kpi'), metric: 'Engagement Rate', target: '4', unit: '%' },
                  { id: uid('kpi'), metric: 'Conversions', target: '500', unit: 'orders' },
                ],
              })
            }}
          />
        </div>

        {campaign.kpis.length > 0 && (
          <div className="kpi-table">
            <div className="kpi-table-head">
              <span>Metric</span>
              <span>Target</span>
              <span>Unit</span>
              <span />
            </div>
            {campaign.kpis.map((kpi) => (
              <KpiRow
                key={kpi.id}
                kpi={kpi}
                onChange={(patch) => changeKpi(kpi.id, patch)}
                onRemove={() => removeKpi(kpi.id)}
              />
            ))}
          </div>
        )}

        {campaign.kpis.length === 0 && (
          <div className="empty-state">
            <span className="empty-icon"><Gauge size={19} /></span>
            <h4>No KPIs yet</h4>
            <p>Set at least one metric so your agency and creators know what to aim for.</p>
          </div>
        )}

        <div className="kpi-add">
          <button type="button" className="btn btn-sm btn-secondary" onClick={() => addKpi()}>
            <Plus size={14} /> Add KPI
          </button>
          {missingMetrics.length > 0 && (
            <div className="quick-add">
              <span>Quick add</span>
              {missingMetrics.slice(0, 4).map((metric) => (
                <button
                  type="button"
                  key={metric}
                  className="quick-chip"
                  onClick={() =>
                    addKpi(
                      metric,
                      metric === 'Engagement Rate' ? '%' : metric === 'Sales' ? 'VND' : 'views',
                    )
                  }
                >
                  + {metric}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="field-group divided">
        <div className="subhead">
          <div>
            <h3>Target Audience</h3>
            <p>Describe the people you want this campaign to reach.</p>
          </div>
        </div>

        <div className="form-grid cols-2">
          <Field label="Target Age Range" hint={`${campaign.audience.ageMin}–${campaign.audience.ageMax} years old`}>
            <DualRange
              min={18}
              max={60}
              step={1}
              valueMin={campaign.audience.ageMin}
              valueMax={campaign.audience.ageMax}
              onChange={(ageMin, ageMax) => setAudience({ ageMin, ageMax })}
            />
          </Field>

          <Field label="Gender" optional htmlFor="audience-gender">
            <select
              id="audience-gender"
              className="select"
              value={campaign.audience.gender}
              onChange={(e) => setAudience({ gender: e.target.value })}
            >
              <option value="">Not specified</option>
              {GENDERS.map((gender) => (
                <option key={gender} value={gender}>{gender}</option>
              ))}
            </select>
            <div className="age-groups">
              {AGE_GROUPS.map((group) => (
                <span className="age-chip" key={group}>{group}</span>
              ))}
            </div>
          </Field>

          <Field label="Geographic Location" htmlFor="audience-location">
            <input
              id="audience-location"
              className="input"
              value={campaign.audience.location}
              placeholder="e.g. Ho Chi Minh City & Hanoi"
              onChange={(e) => setAudience({ location: e.target.value })}
            />
          </Field>

          <Field label="Audience Interests" hint="Select all that apply.">
            <ChipSelect
              options={INTERESTS}
              value={campaign.audience.interests}
              onChange={(interests) => setAudience({ interests })}
              allowCustom
              addLabel="Add interest"
            />
          </Field>

          <Field
            label="Audience Characteristics"
            htmlFor="audience-characteristics"
            className="span-2"
            hint="Buying habits, daily routines, values and pain points."
          >
            <textarea
              id="audience-characteristics"
              className="textarea"
              rows={3}
              value={campaign.audience.characteristics}
              placeholder="Describe how this audience thinks, shops and spends their time..."
              onChange={(e) => setAudience({ characteristics: e.target.value })}
            />
          </Field>

          <Field label="Target Customer Profile" htmlFor="audience-profile" className="span-2">
            <textarea
              id="audience-profile"
              className="textarea"
              rows={2}
              value={campaign.audience.customerProfile}
              placeholder="A short persona, e.g. Ngoc, 27, marketing executive in District 2..."
              onChange={(e) => setAudience({ customerProfile: e.target.value })}
            />
          </Field>
        </div>
      </div>

      <div className="field-group divided">
        <div className="subhead">
          <div>
            <h3>Key Message</h3>
            <p>The one idea every piece of content should carry.</p>
          </div>
          <AiHelper
            label="Improve key message"
            suggestions={KEY_MESSAGE_SUGGESTIONS}
            onApply={(text) => update({ keyMessage: text })}
            applyLabel="Use this message"
          />
        </div>
        <Field label="Main Message" htmlFor="key-message" hint="Keep it short enough for a creator to repeat in one sentence.">
          <textarea
            id="key-message"
            className="textarea"
            rows={3}
            value={campaign.keyMessage}
            placeholder="What is the main message creators should communicate?"
            onChange={(e) => update({ keyMessage: e.target.value })}
          />
        </Field>
      </div>
    </SectionWrap>
  )
}

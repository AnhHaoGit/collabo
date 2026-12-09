import { AlertTriangle, CalendarDays, Plus, Trash2, Wallet } from 'lucide-react'
import type { Budget, PaymentMilestone } from '@/types/campaign'
import { COMPENSATION_MODELS } from '@/components/campaign/options'
import { formatVND, uid } from '@/lib/campaign'
import { Field } from '../ui'
import { SectionWrap, type SectionProps } from '@/components/campaign/section/shared'

function MoneyInput({
  id,
  value,
  onChange,
  placeholder,
  invalid,
}: {
  id: string
  value: number
  onChange: (value: number) => void
  placeholder?: string
  invalid?: boolean
}) {
  return (
    <div className="input-affix">
      <input
        id={id}
        className={`input ${invalid ? 'invalid' : ''}`}
        type="number"
        min={0}
        step={500000}
        value={value || ''}
        placeholder={placeholder ?? '0'}
        onChange={(e) => onChange(Math.max(0, Number(e.target.value)))}
      />
      <span className="input-affix-suffix">VND</span>
    </div>
  )
}

export function BudgetSection({ campaign, update, errors }: SectionProps) {
  const budget = campaign.budget
  const setBudget = (patch: Partial<Budget>) => update({ budget: { ...budget, ...patch } })

  const creatorBudget = budget.perCreator * budget.plannedCreators
  const allocated = creatorBudget + budget.productSeeding + budget.additionalExpenses
  const remaining = budget.total - allocated
  const overBudget = remaining < 0
  const paymentTotal = budget.paymentMilestones.reduce((sum, m) => sum + (Number(m.percentage) || 0), 0)

  const segments = [
    { label: 'Creator compensation', value: creatorBudget, color: 'var(--primary-sage)' },
    { label: 'Product costs', value: budget.productSeeding, color: 'var(--soft-sage)' },
    { label: 'Additional expenses', value: budget.additionalExpenses, color: 'var(--warm-taupe)' },
  ]

  const addPaymentMilestone = () => {
    setBudget({
      paymentMilestones: [
        ...budget.paymentMilestones,
        { id: uid('pay'), title: '', percentage: 0, dueDate: '' },
      ],
    })
  }

  const changePaymentMilestone = (id: string, patch: Partial<PaymentMilestone>) => {
    setBudget({
      paymentMilestones: budget.paymentMilestones.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    })
  }

  return (
    <SectionWrap
      id="budget"
      index="04"
      title="Budget & Compensation"
      description="Set your campaign budget and outline how creators will be compensated."
      aside={<span className="count-pill"><Wallet size={13} /> {formatVND(budget.total)}</span>}
    >
      <div className="form-grid cols-3">
        <Field label="Total Campaign Budget" required htmlFor="budget-total" error={errors.total} hint={budget.total > 0 ? formatVND(budget.total) : 'In Vietnamese dong (VND)'}>
          <MoneyInput
            id="budget-total"
            value={budget.total}
            onChange={(total) => setBudget({ total })}
            invalid={Boolean(errors.total)}
          />
        </Field>
        <Field
          label="Estimated Budget Per Creator"
          required
          htmlFor="budget-per-creator"
          error={errors.perCreator}
          hint={budget.perCreator > 0 ? formatVND(budget.perCreator) : 'Fixed fee per creator'}
        >
          <MoneyInput
            id="budget-per-creator"
            value={budget.perCreator}
            onChange={(perCreator) => setBudget({ perCreator })}
            invalid={Boolean(errors.perCreator)}
          />
        </Field>
        <Field label="Planned Creators" htmlFor="budget-creators" hint="Used to estimate creator compensation.">
          <input
            id="budget-creators"
            className="input"
            type="number"
            min={0}
            max={500}
            value={budget.plannedCreators || ''}
            placeholder="0"
            onChange={(e) => setBudget({ plannedCreators: Math.max(0, Number(e.target.value)) })}
          />
        </Field>
      </div>

      <div className="field-group">
        <Field label="Compensation Model" required error={errors.compensation} hint="Choose the main way creators are rewarded.">
          <div className="chip-row">
            {COMPENSATION_MODELS.map((model) => {
              const selected = budget.compensationModels.includes(model)
              return (
                <button
                  type="button"
                  key={model}
                  className={`chip ${selected ? 'selected' : ''}`}
                  aria-pressed={selected}
                  onClick={() =>
                    setBudget({ compensationModels: selected ? [] : [model] })
                  }
                >
                  {model}
                </button>
              )
            })}
          </div>
        </Field>

        <div className="form-grid cols-2">
          <Field label="Product Seeding Budget" htmlFor="budget-seeding" hint={budget.productSeeding > 0 ? formatVND(budget.productSeeding) : 'Product value sent to creators'}>
            <MoneyInput
              id="budget-seeding"
              value={budget.productSeeding}
              onChange={(productSeeding) => setBudget({ productSeeding })}
            />
          </Field>
          <Field label="Additional Expenses" htmlFor="budget-additional" hint="Shipping, agency fee, paid media…">
            <MoneyInput
              id="budget-additional"
              value={budget.additionalExpenses}
              onChange={(additionalExpenses) => setBudget({ additionalExpenses })}
            />
          </Field>
        </div>
      </div>

      <div className="budget-card field-group">
        <div className="budget-card-head">
          <div>
            <span className="eyebrow">Budget Overview</span>
            <h3>Where the money goes</h3>
          </div>
          <span className={`budget-remaining ${overBudget ? 'over' : ''}`}>
            {overBudget ? 'Over budget' : 'Unallocated'}
            <strong>{formatVND(Math.abs(remaining))}</strong>
          </span>
        </div>

        <div className="budget-bar" aria-hidden="true">
          {segments.map((segment) =>
            segment.value > 0 && budget.total > 0 ? (
              <span
                key={segment.label}
                style={{
                  width: `${Math.min((segment.value / budget.total) * 100, 100)}%`,
                  background: segment.color,
                }}
              />
            ) : null,
          )}
          <span className="budget-bar-rest" />
        </div>

        <ul className="budget-breakdown">
          <li>
            <span className="budget-dot" style={{ background: 'var(--primary-sage)' }} />
            <span className="budget-label">Creator compensation</span>
            <span className="budget-formula">{budget.plannedCreators || 0} × {formatVND(budget.perCreator)}</span>
            <strong>{formatVND(creatorBudget)}</strong>
          </li>
          <li>
            <span className="budget-dot" style={{ background: 'var(--soft-sage)' }} />
            <span className="budget-label">Product costs</span>
            <span className="budget-formula">Seeding</span>
            <strong>{formatVND(budget.productSeeding)}</strong>
          </li>
          <li>
            <span className="budget-dot" style={{ background: 'var(--warm-taupe)' }} />
            <span className="budget-label">Additional expenses</span>
            <span className="budget-formula">Operations</span>
            <strong>{formatVND(budget.additionalExpenses)}</strong>
          </li>
          <li className="budget-total-row">
            <span className="budget-label">Total allocated</span>
            <strong>{formatVND(allocated)}</strong>
          </li>
        </ul>

        {overBudget && (
          <p className="budget-warning">
            <AlertTriangle size={14} /> Allocated costs are {formatVND(Math.abs(remaining))} above the total budget.
          </p>
        )}
      </div>

      <div className="field-group divided">
        <Field label="Payment Terms" htmlFor="payment-terms" error={errors.paymentTerms}>
          <textarea
            id="payment-terms"
            className="textarea"
            rows={3}
            value={budget.paymentTerms}
            placeholder="e.g. 50% deposit after contract signing, 50% after final content approval."
            onChange={(e) => setBudget({ paymentTerms: e.target.value })}
          />
        </Field>

        <div className="subhead" style={{ marginTop: 22 }}>
          <div>
            <h3>Payment Milestones</h3>
            <p>Split the creator fee into clear payment stages.</p>
          </div>
          <button type="button" className="btn btn-sm btn-secondary" onClick={addPaymentMilestone}>
            <Plus size={14} /> Add payment
          </button>
        </div>

        {budget.paymentMilestones.length === 0 ? (
          <div className="empty-state">
            <span className="empty-icon"><CalendarDays size={18} /></span>
            <h4>No payment stages yet</h4>
            <p>Add at least one stage, such as a deposit and a final settlement.</p>
          </div>
        ) : (
          <div className="payment-list">
            {budget.paymentMilestones.map((milestone, index) => (
              <div className="payment-row" key={milestone.id}>
                <span className="payment-index">{String(index + 1).padStart(2, '0')}</span>
                <input
                  className="input"
                  value={milestone.title}
                  placeholder="Stage name, e.g. Deposit"
                  aria-label="Payment milestone name"
                  onChange={(e) => changePaymentMilestone(milestone.id, { title: e.target.value })}
                />
                <div className="input-affix payment-pct">
                  <input
                    className="input"
                    type="number"
                    min={0}
                    max={100}
                    value={milestone.percentage || ''}
                    placeholder="0"
                    aria-label="Payment percentage"
                    onChange={(e) => changePaymentMilestone(milestone.id, { percentage: Math.min(100, Math.max(0, Number(e.target.value))) })}
                  />
                  <span className="input-affix-suffix">%</span>
                </div>
                <input
                  className="input payment-date"
                  type="date"
                  value={milestone.dueDate}
                  aria-label="Payment due date"
                  onChange={(e) => changePaymentMilestone(milestone.id, { dueDate: e.target.value })}
                />
                <span className="payment-amount">{formatVND((creatorBudget * milestone.percentage) / 100)}</span>
                <button
                  type="button"
                  className="btn-icon"
                  aria-label="Remove payment stage"
                  onClick={() => setBudget({ paymentMilestones: budget.paymentMilestones.filter((m) => m.id !== milestone.id) })}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
            <div className={`payment-total ${paymentTotal !== 100 ? 'warn' : ''}`}>
              Total allocated to payment stages: <strong>{paymentTotal}%</strong>
              {paymentTotal !== 100 && <span> · Should equal 100%</span>}
            </div>
          </div>
        )}
      </div>
    </SectionWrap>
  )
}

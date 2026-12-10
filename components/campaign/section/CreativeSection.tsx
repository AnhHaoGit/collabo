import { FileImage, Plus, Trash2 } from 'lucide-react'
import type { Creative, Deliverable } from '@/types/campaign'
import { DELIVERABLE_TYPES, TONES } from '@/components/campaign/options'
import { uid } from '@/lib/campaign'
import { AiHelper, ChipSelect, Field } from '../ui'
import { FileUpload } from '../FileUpload'
import { SectionWrap, type SectionProps } from '@/components/campaign/section/shared'

const BRIEF_SUGGESTIONS = [
  'Show a real morning routine with the serum as the hero. Open on bare skin in natural light, apply three drops, then layer the sunscreen. Talk about texture and how makeup sits on top. Keep it warm and personal, like a voice note to a friend. Close with the four-week result and a soft invitation to try it. Avoid studio lighting, heavy filters and scripted sales lines.',
  'Build the video around one honest problem: dull skin after late nights. Show the product in your actual bathroom, use it while getting ready, and share what you noticed after two and four weeks. Keep cuts slow and natural. Include one close-up of the texture and one of the finished look in daylight.',
]

const GUIDELINE_SUGGESTIONS = [
  'Film in vertical 9:16 with natural daylight. Keep the product label readable and in focus. Introduce the product before the halfway mark. Use your own voice, no robotic voice-over. Put the paid partnership label on every post. Do not use beauty filters that change skin texture. Do not show competitor products. Keep captions in Vietnamese with the required hashtags in the first line.',
  'Use a clean, warm set with one or two props only. Keep the first three seconds product-free to hook with the problem, then reveal the serum. Show the texture on the back of your hand. Mention your skin type and how long you used the product. Add subtitles for silent viewing. Avoid medical claims and before/after edits.',
]

export function CreativeSection({ campaign, update }: SectionProps) {
  const creative = campaign.creative
  const setCreative = (patch: Partial<Creative>) => update({ creative: { ...creative, ...patch } })

  const addDeliverable = (type = '') => {
    const deliverable: Deliverable = {
      id: uid('del'),
      type,
      quantity: 1,
      description: '',
      deadline: '',
      requirements: '',
    }
    setCreative({ deliverables: [...creative.deliverables, deliverable] })
  }

  const changeDeliverable = (id: string, patch: Partial<Deliverable>) => {
    setCreative({ deliverables: creative.deliverables.map((d) => (d.id === id ? { ...d, ...patch } : d)) })
  }

  const removeDeliverable = (id: string) => {
    setCreative({ deliverables: creative.deliverables.filter((d) => d.id !== id) })
  }

  const missingTypes = DELIVERABLE_TYPES.filter((type) => !creative.deliverables.some((d) => d.type === type))

  return (
    <SectionWrap
      id="creative"
      index="05"
      title="Creative Brief & References"
      description="Give creators the direction and inspiration they need to create content that fits your brand."
    >
      <div className="form-grid cols-2">
        <Field
          label="Creative Brief"
          htmlFor="creative-brief"
          className="span-2"
          hint="Describe the story, the mood and the key moments you want to see."
        >
          <textarea
            id="creative-brief"
            className="textarea"
            rows={5}
            value={creative.brief}
            placeholder="Describe the creative direction for this campaign..."
            onChange={(e) => setCreative({ brief: e.target.value })}
          />
          <div className="ai-row">
            <AiHelper
              label="Improve creative brief"
              suggestions={BRIEF_SUGGESTIONS}
              onApply={(text) => setCreative({ brief: text })}
              applyLabel="Use this brief"
            />
          </div>
        </Field>

        <Field
          label="Content Guidelines"
          htmlFor="creative-guidelines"
          className="span-2"
          hint="Technical rules: format, lighting, captions, disclosure."
        >
          <textarea
            id="creative-guidelines"
            className="textarea"
            rows={4}
            value={creative.guidelines}
            placeholder="List the visual and technical rules creators must follow..."
            onChange={(e) => setCreative({ guidelines: e.target.value })}
          />
          <div className="ai-row">
            <AiHelper
              label="Generate content guidelines"
              suggestions={GUIDELINE_SUGGESTIONS}
              onApply={(text) => setCreative({ guidelines: text })}
              applyLabel="Use these guidelines"
            />
          </div>
        </Field>

        <Field label="Key Messages" htmlFor="creative-key-messages" hint="One message per line.">
          <textarea
            id="creative-key-messages"
            className="textarea"
            rows={3}
            value={creative.keyMessages}
            placeholder="What must every piece of content say?"
            onChange={(e) => setCreative({ keyMessages: e.target.value })}
          />
        </Field>

        <Field label="Tone of Voice" hint="Select up to three tones.">
          <ChipSelect
            options={TONES}
            value={creative.tones}
            onChange={(tones) => setCreative({ tones: tones.slice(0, 3) })}
          />
        </Field>

        <Field label="Required Hashtags" htmlFor="creative-hashtags" hint="Separate hashtags with a space.">
          <input
            id="creative-hashtags"
            className="input"
            value={creative.hashtags}
            placeholder="#CampaignName #BrandName"
            onChange={(e) => setCreative({ hashtags: e.target.value })}
          />
        </Field>

        <Field label="Required Mentions" htmlFor="creative-mentions" hint="Brand handles and partner accounts to tag.">
          <input
            id="creative-mentions"
            className="input"
            value={creative.mentions}
            placeholder="@yourbrand"
            onChange={(e) => setCreative({ mentions: e.target.value })}
          />
        </Field>

        <Field label="Do's" htmlFor="creative-dos">
          <textarea
            id="creative-dos"
            className="textarea"
            rows={3}
            value={creative.dos}
            placeholder="What creators should do..."
            onChange={(e) => setCreative({ dos: e.target.value })}
          />
        </Field>

        <Field label="Don'ts" htmlFor="creative-donts">
          <textarea
            id="creative-donts"
            className="textarea"
            rows={3}
            value={creative.donts}
            placeholder="What creators must avoid..."
            onChange={(e) => setCreative({ donts: e.target.value })}
          />
        </Field>
      </div>

      <div className="field-group divided">
        <div className="subhead">
          <div>
            <h3>Content Deliverables</h3>
            <p>Define exactly what creators must produce and when.</p>
          </div>
          <button type="button" className="btn btn-sm btn-secondary" onClick={() => addDeliverable()}>
            <Plus size={14} /> Add deliverable
          </button>
        </div>

        {creative.deliverables.length === 0 ? (
          <div className="empty-state">
            <span className="empty-icon"><FileImage size={18} /></span>
            <h4>No deliverables yet</h4>
            <p>Add the content types you expect, with quantity and deadlines.</p>
          </div>
        ) : (
          <div className="deliverable-list">
            {creative.deliverables.map((deliverable, index) => (
              <div className="deliverable-card" key={deliverable.id}>
                <div className="deliverable-head">
                  <span className="deliverable-index">{String(index + 1).padStart(2, '0')}</span>
                  <div className="deliverable-fields">
                    <select
                      className="select"
                      value={deliverable.type}
                      aria-label="Deliverable type"
                      onChange={(e) => changeDeliverable(deliverable.id, { type: e.target.value })}
                    >
                      <option value="">Select content type</option>
                      {DELIVERABLE_TYPES.map((type) => (
                        <option key={type} value={type}>{type}</option>
                      ))}
                    </select>
                    <div className="qty-input">
                      <span>×</span>
                      <input
                        className="input"
                        type="number"
                        min={1}
                        max={99}
                        value={deliverable.quantity}
                        aria-label="Deliverable quantity"
                        onChange={(e) => changeDeliverable(deliverable.id, { quantity: Math.max(1, Number(e.target.value)) })}
                      />
                    </div>
                    <button
                      type="button"
                      className="btn-icon"
                      aria-label="Remove deliverable"
                      onClick={() => removeDeliverable(deliverable.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
                <div className="form-grid cols-2 deliverable-body">
                  <Field label="Description" htmlFor={`del-desc-${deliverable.id}`} className="span-2">
                    <input
                      id={`del-desc-${deliverable.id}`}
                      className="input"
                      value={deliverable.description}
                      placeholder="e.g. 60-second morning routine with voice-over"
                      onChange={(e) => changeDeliverable(deliverable.id, { description: e.target.value })}
                    />
                  </Field>
                  <Field label="Deadline" htmlFor={`del-deadline-${deliverable.id}`}>
                    <input
                      id={`del-deadline-${deliverable.id}`}
                      className="input"
                      type="date"
                      value={deliverable.deadline}
                      onChange={(e) => changeDeliverable(deliverable.id, { deadline: e.target.value })}
                    />
                  </Field>
                  <Field label="Additional Requirements" optional htmlFor={`del-req-${deliverable.id}`}>
                    <input
                      id={`del-req-${deliverable.id}`}
                      className="input"
                      value={deliverable.requirements}
                      placeholder="Format, captions, tagging…"
                      onChange={(e) => changeDeliverable(deliverable.id, { requirements: e.target.value })}
                    />
                  </Field>
                </div>
              </div>
            ))}
            {missingTypes.length > 0 && (
              <div className="quick-add deliverable-quick">
                <span>Quick add</span>
                {missingTypes.slice(0, 4).map((type) => (
                  <button type="button" key={type} className="quick-chip" onClick={() => addDeliverable(type)}>
                    + {type}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="field-group divided">
        <div className="subhead">
          <div>
            <h3>Reference Materials</h3>
            <p>Mood boards, sample videos, brand guidelines and other inspiration.</p>
          </div>
        </div>
        <FileUpload
          title="Drop reference files here"
          hint="Images, videos, PDFs · drag and drop or browse"
          accept="image/*,video/*,.pdf,.doc,.docx,.ppt,.pptx"
          files={campaign.references}
          onChange={(references) => update({ references })}
        />
      </div>
    </SectionWrap>
  )
}

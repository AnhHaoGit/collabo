import type { Campaign } from '@/types/campaign'

export interface SectionProps {
  campaign: Campaign
  update: (patch: Partial<Campaign>) => void
  errors: Record<string, string>
}

interface SectionHeadProps {
  index: string
  title: string
  description: string
  aside?: React.ReactNode
}

export function SectionHead({ index, title, description, aside }: SectionHeadProps) {
  return (
    <div className="section-head">
      <div className="section-head-row">
        <div>
          <span className="eyebrow">Section {index}</span>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
        {aside && <div className="section-head-aside">{aside}</div>}
      </div>
    </div>
  )
}

export function SectionWrap({
  id,
  index,
  title,
  description,
  aside,
  children,
}: {
  id: string
  index: string
  title: string
  description: string
  aside?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section className="section-block" id={id} aria-labelledby={`${id}-title`}>
      <SectionHead index={index} title={title} description={description} aside={aside} />
      <div id={`${id}-title`} className="sr-only">{title}</div>
      {children}
    </section>
  )
}

import type { Campaign } from '../types/campaign'

export const STORAGE_KEY = 'collabo.campaign.create.v1'

export function uid(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-3)}`
}

export function formatVND(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0
  return `${new Intl.NumberFormat('vi-VN').format(safe)} ₫`
}

export function formatCompactVND(value: number): string {
  if (!value) return '—'
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(value % 1_000_000_000 === 0 ? 0 : 1)}B ₫`
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(value % 1_000_000 === 0 ? 0 : 1)}M ₫`
  if (value >= 1_000) return `${Math.round(value / 1_000)}K ₫`
  return `${value} ₫`
}

export function formatDate(value: string, opts: Intl.DateTimeFormatOptions = {}): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', ...opts })
}

export function shortDate(value: string): string {
  return formatDate(value, { day: '2-digit', month: 'short' })
}

export function formatBytes(bytes: number): string {
  if (!bytes) return '0 KB'
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function toDateInput(date: Date): string {
  return date.toISOString().slice(0, 10)
}

export function fileKind(mime: string, name: string): 'image' | 'video' | 'document' {
  if (mime.startsWith('image/')) return 'image'
  if (mime.startsWith('video/')) return 'video'
  if (/\.(png|jpe?g|webp|gif|avif)$/i.test(name)) return 'image'
  if (/\.(mp4|mov|webm|m4v)$/i.test(name)) return 'video'
  return 'document'
}

export function readFilePreview(file: File): Promise<string | undefined> {
  return new Promise((resolve) => {
    if (!file.type.startsWith('image/') || file.size > 2_500_000) {
      resolve(undefined)
      return
    }
    const reader = new FileReader()
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : undefined)
    reader.onerror = () => resolve(undefined)
    reader.readAsDataURL(file)
  })
}

export function clampNumber(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/* ------------------------------- progress -------------------------------- */

export type SectionProgress = Record<string, { done: number; total: number }>

export function getSectionProgress(c: Campaign): SectionProgress {
  const overviewDone = [
    c.name.trim().length > 0,
    c.description.trim().length > 0,
    Boolean(c.objective),
    Boolean(c.category),
    Boolean(c.type),
    c.platforms.length > 0,
    Boolean(c.startDate && c.endDate),
  ].filter(Boolean).length

  const productsDone = [
    c.products.length > 0,
    c.products.some((p) => p.name.trim() && p.description.trim()),
    c.products.some((p) => p.price > 0),
  ].filter(Boolean).length

  const goalsDone = [
    c.kpis.length > 0,
    Boolean(c.audience.location.trim()),
    c.audience.interests.length > 0,
    c.keyMessage.trim().length > 0,
  ].filter(Boolean).length

  const budgetDone = [
    c.budget.total > 0,
    c.budget.perCreator > 0,
    c.budget.compensationModels.length > 0,
    c.budget.paymentTerms.trim().length > 0,
  ].filter(Boolean).length

  const creativeDone = [
    c.creative.brief.trim().length > 0,
    c.creative.guidelines.trim().length > 0,
    c.creative.deliverables.length > 0,
    c.creative.deliverables.every((d) => d.type && d.quantity > 0),
  ].filter(Boolean).length

  const requirementsDone = [
    c.requirements.types.length > 0,
    c.requirements.platforms.length > 0,
    c.requirements.categories.length > 0,
    c.requirements.experience.trim().length > 0,
  ].filter(Boolean).length

  const timelineDone = [
    c.milestones.length > 0,
    c.milestones.every((m) => m.title.trim() && m.date),
  ].filter(Boolean).length

  const documentsDone = [c.documents.length > 0, c.references.length > 0].filter(Boolean).length

  return {
    overview: { done: overviewDone, total: 7 },
    products: { done: productsDone, total: 3 },
    goals: { done: goalsDone, total: 4 },
    budget: { done: budgetDone, total: 4 },
    creative: { done: creativeDone, total: 4 },
    requirements: { done: requirementsDone, total: 4 },
    timeline: { done: timelineDone, total: 2 },
    documents: { done: documentsDone, total: 2 },
  }
}

export function getCompletion(c: Campaign): number {
  const progress = getSectionProgress(c)
  const values = Object.values(progress)
  const done = values.reduce((sum, s) => sum + s.done, 0)
  const total = values.reduce((sum, s) => sum + s.total, 0)
  return Math.round((done / total) * 100)
}

/* --------------------------------- draft --------------------------------- */

export function createDefaultCampaign(): Campaign {
  const now = new Date().toISOString()
  return {
    id: 'camp_glow_summer',
    status: 'draft',
    name: 'Glow Into Summer — Skincare Launch',
    description:
      'Introduce our new vitamin C brightening serum to young skincare lovers through honest, sun-kissed everyday content. We want creators to show their real morning routine and the visible glow after four weeks.',
    objective: 'Product Launch',
    category: 'Beauty & Skincare',
    type: 'Paid Collaboration',
    platforms: ['TikTok', 'Instagram'],
    startDate: '2027-03-01',
    endDate: '2027-04-30',
    location: 'Ho Chi Minh City, Vietnam',
    products: [
      {
        id: 'prod_1',
        name: 'Lumi Glow Serum — Vitamin C 15%',
        category: 'Beauty & Skincare',
        description:
          'A lightweight brightening serum with 15% vitamin C, hyaluronic acid and centella. Brightens dull skin and fades dark spots in four weeks.',
        price: 690000,
        quantity: 40,
        referenceUrl: 'https://collabo.example.com/lumi-glow-serum',
        notes: '30ml glass bottle. Please keep the box visible in the first five seconds.',
      },
      {
        id: 'prod_2',
        name: 'Lumi Daily Sunscreen SPF50+',
        category: 'Beauty & Skincare',
        description:
          'A weightless daily sunscreen with no white cast. Pairs with the glow serum for a complete morning routine.',
        price: 420000,
        quantity: 40,
        referenceUrl: 'https://collabo.example.com/lumi-sunscreen',
        notes: 'Send both products in the same seeding parcel.',
      },
    ],
    kpis: [
      { id: 'kpi_1', metric: 'Reach', target: '1500000', unit: 'people' },
      { id: 'kpi_2', metric: 'Video Views', target: '800000', unit: 'views' },
      { id: 'kpi_3', metric: 'Engagement Rate', target: '4.5', unit: '%' },
    ],
    audience: {
      ageMin: 20,
      ageMax: 34,
      gender: 'Female',
      location: 'Ho Chi Minh City & Hanoi',
      interests: ['Beauty', 'Skincare', 'Fashion'],
      characteristics:
        'Urban women who follow skincare routines, care about ingredients and trust creator reviews more than ads. Many work in offices and shop online weekly.',
      customerProfile:
        'Ngoc, 27, marketing executive in District 2. She buys skincare from TikTok Shop and reads reviews before every order.',
    },
    keyMessage: 'A simple morning ritual that gives real, visible glow in four weeks — no filters needed.',
    budget: {
      total: 180000000,
      perCreator: 12000000,
      plannedCreators: 10,
      compensationModels: ['Fixed Fee', 'Product Exchange'],
      productSeeding: 32000000,
      additionalExpenses: 8500000,
      paymentTerms: '50% deposit after contract signing, 50% within 7 days after final content approval.',
      paymentMilestones: [
        { id: 'pay_1', title: 'Deposit', percentage: 50, dueDate: '2027-03-05' },
        { id: 'pay_2', title: 'Final settlement', percentage: 50, dueDate: '2027-05-07' },
      ],
    },
    creative: {
      brief:
        'Show a real morning routine with the serum as the hero. Start with bare skin, apply the serum, and finish with the sunscreen. Keep the tone warm and personal, like a message to a close friend. Mention that results took four weeks of consistent use.',
      guidelines:
        'Use natural daylight. Keep the product label readable. Do not use heavy beauty filters. No competitor products in frame. Keep the first three seconds clear and introduce the product before the halfway mark.',
      keyMessages:
        '1. Four weeks of daily use gives visible glow.\n2. Lightweight texture that sits well under sunscreen.\n3. Suitable for sensitive skin.',
      hashtags: '#GlowIntoSummer #LumiGlowSerum #Collabo',
      mentions: '@lumiskin.vn',
      tones: ['Warm', 'Honest', 'Aspirational'],
      dos: 'Show the texture on the back of your hand. Mention your skin type. Keep captions in Vietnamese.',
      donts: 'Do not promise medical results. Do not hide that this is a paid partnership. Do not use before/after filters.',
      deliverables: [
        {
          id: 'del_1',
          type: 'TikTok Video',
          quantity: 1,
          description: '60-second morning routine video with voice-over.',
          deadline: '2027-03-24',
          requirements: 'Vertical 9:16, clear audio, product visible in the first 3 seconds.',
        },
        {
          id: 'del_2',
          type: 'Instagram Reel',
          quantity: 1,
          description: '30-second cut-down of the TikTok video.',
          deadline: '2027-03-27',
          requirements: 'Add the paid partnership label and the campaign hashtags.',
        },
        {
          id: 'del_3',
          type: 'Instagram Story',
          quantity: 3,
          description: 'Behind-the-scenes story series with a link sticker.',
          deadline: '2027-03-31',
          requirements: 'Tag @lumiskin.vn and keep the link live for 24 hours.',
        },
      ],
    },
    references: [],
    requirements: {
      types: ['KOL', 'KOC'],
      platforms: ['TikTok', 'Instagram'],
      followerMin: 25000,
      followerMax: 350000,
      minEngagement: 3,
      categories: ['Beauty & Skincare', 'Fashion & Lifestyle'],
      locations: ['Ho Chi Minh City', 'Hanoi'],
      experience: 'At least one skincare or beauty campaign in the last 12 months. Skincare routine content preferred.',
      additional: 'Creators must have clear, natural lighting in past videos and reply to briefs within 48 hours.',
    },
    milestones: [
      {
        id: 'ms_1',
        title: 'Campaign Launch',
        date: '2027-03-01',
        time: '09:00',
        description: 'Kick-off call with the agency and selected creators.',
        responsible: 'Brand',
        location: 'Google Meet',
      },
      {
        id: 'ms_2',
        title: 'Creator Recruitment Deadline',
        date: '2027-03-08',
        time: '',
        description: 'Final list of creators confirmed and contracts sent.',
        responsible: 'Agency',
        location: '',
      },
      {
        id: 'ms_3',
        title: 'Product Delivery',
        date: '2027-03-12',
        time: '',
        description: 'Seeding parcels delivered to every creator.',
        responsible: 'Brand',
        location: 'Ho Chi Minh City',
      },
      {
        id: 'ms_4',
        title: 'Draft Submission',
        date: '2027-03-22',
        time: '18:00',
        description: 'Creators send the first cut for review.',
        responsible: 'Creator',
        location: '',
      },
      {
        id: 'ms_5',
        title: 'Content Review',
        date: '2027-03-24',
        time: '',
        description: 'Brand and agency review scripts and first cuts.',
        responsible: 'All parties',
        location: '',
      },
      {
        id: 'ms_6',
        title: 'Content Revision',
        date: '2027-03-27',
        time: '',
        description: 'Creators send revised content with feedback applied.',
        responsible: 'Creator',
        location: '',
      },
      {
        id: 'ms_7',
        title: 'Final Approval',
        date: '2027-03-29',
        time: '',
        description: 'Brand signs off every deliverable.',
        responsible: 'Brand',
        location: '',
      },
      {
        id: 'ms_8',
        title: 'Content Publication',
        date: '2027-04-01',
        time: '19:00',
        description: 'Content goes live on TikTok and Instagram.',
        responsible: 'Creator',
        location: '',
      },
      {
        id: 'ms_9',
        title: 'Payment Settlement',
        date: '2027-05-07',
        time: '',
        description: 'Final payment released after the performance report.',
        responsible: 'Brand',
        location: '',
      },
      {
        id: 'ms_10',
        title: 'Campaign Completion',
        date: '2027-05-15',
        time: '',
        description: 'Wrap-up report shared with all parties.',
        responsible: 'Agency',
        location: '',
      },
    ],
    documents: [],
    updatedAt: now,
  }
}

export function createBlankCampaign(): Campaign {
  const base = createDefaultCampaign()
  const now = new Date().toISOString()
  return {
    ...base,
    id: uid('camp'),
    status: 'draft',
    name: '',
    description: '',
    objective: '',
    category: '',
    type: '',
    platforms: [],
    startDate: '',
    endDate: '',
    location: '',
    products: [],
    kpis: [],
    keyMessage: '',
    audience: {
      ageMin: 18,
      ageMax: 34,
      gender: '',
      location: '',
      interests: [],
      characteristics: '',
      customerProfile: '',
    },
    budget: {
      total: 0,
      perCreator: 0,
      plannedCreators: 0,
      compensationModels: [],
      productSeeding: 0,
      additionalExpenses: 0,
      paymentTerms: '',
      paymentMilestones: [],
    },
    creative: {
      brief: '',
      guidelines: '',
      keyMessages: '',
      hashtags: '',
      mentions: '',
      tones: [],
      dos: '',
      donts: '',
      deliverables: [],
    },
    references: [],
    requirements: {
      types: [],
      platforms: [],
      followerMin: 10000,
      followerMax: 200000,
      minEngagement: 2,
      categories: [],
      locations: [],
      experience: '',
      additional: '',
    },
    milestones: [],
    documents: [],
    updatedAt: now,
    publishedAt: undefined,
  }
}

export function loadDraft(): Campaign {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return createDefaultCampaign()
    const parsed = JSON.parse(raw) as Partial<Campaign>
    if (!parsed || typeof parsed !== 'object' || !parsed.name) return createDefaultCampaign()
    return { ...createDefaultCampaign(), ...parsed }
  } catch {
    return createDefaultCampaign()
  }
}

export function saveDraft(campaign: Campaign): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(campaign))
    return true
  } catch {
    return false
  }
}

export interface FileAsset {
  id: string
  name: string
  mime: string
  size: number
  uploadedAt: string
  dataUrl?: string
  kind: 'image' | 'video' | 'document'
}

export interface Product {
  id: string
  name: string
  category: string
  description: string
  image?: string
  price: number
  quantity: number
  referenceUrl: string
  notes: string
}

export interface Kpi {
  id: string
  metric: string
  target: string
  unit: string
}

export interface Audience {
  ageMin: number
  ageMax: number
  gender: string
  location: string
  interests: string[]
  characteristics: string
  customerProfile: string
}

export interface PaymentMilestone {
  id: string
  title: string
  percentage: number
  dueDate: string
}

export interface Budget {
  total: number
  perCreator: number
  plannedCreators: number
  compensationModels: string[]
  productSeeding: number
  additionalExpenses: number
  paymentTerms: string
  paymentMilestones: PaymentMilestone[]
}

export interface Deliverable {
  id: string
  type: string
  quantity: number
  description: string
  deadline: string
  requirements: string
}

export interface Creative {
  brief: string
  guidelines: string
  keyMessages: string
  hashtags: string
  mentions: string
  tones: string[]
  dos: string
  donts: string
  deliverables: Deliverable[]
}

export interface CreatorRequirements {
  types: string[]
  platforms: string[]
  followerMin: number
  followerMax: number
  minEngagement: number
  categories: string[]
  locations: string[]
  experience: string
  additional: string
}

export interface Milestone {
  id: string
  title: string
  date: string
  time: string
  description: string
  responsible: string
  location: string
}

export type CampaignStatus = 'draft' | 'active'

export interface Campaign {
  id: string
  status: CampaignStatus
  name: string
  description: string
  objective: string
  category: string
  type: string
  platforms: string[]
  startDate: string
  endDate: string
  location: string
  products: Product[]
  kpis: Kpi[]
  audience: Audience
  keyMessage: string
  budget: Budget
  creative: Creative
  references: FileAsset[]
  requirements: CreatorRequirements
  milestones: Milestone[]
  documents: FileAsset[]
  updatedAt: string
  publishedAt?: string
}

export interface SectionDef {
  id: string
  index: string
  label: string
  shortLabel: string
  icon: string
}

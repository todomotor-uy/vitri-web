/** The shapes of vitri-api's /api/kasat/* (internal/kasat/oportunidades/types.go). */

/** The legal whitelist of the anonymous teaser. Adding a field is a legal decision. */
export interface PublicOpportunity {
  operation: string
  property_type: string | null
  zone: string | null
  department: string | null
  area_covered_m2: number | null
  bedrooms: number | null
  currency: string
  asking_price: number
  estimated_price: number
  discount_pct: number
  level: string | null
  url: string | null
}

export interface PublicOpportunities {
  as_of: string | null
  items: PublicOpportunity[]
}

export interface MarketOpportunity {
  id: number
  operation: string
  property_type: string | null
  department: string | null
  zone: string | null
  area_covered_m2: number | null
  bedrooms: number | null
  bathrooms: number | null
  has_garage: boolean
  currency: string
  /** Legacy names: both prices are in `currency`. */
  asking_price_usd: number
  predicted_price_usd: number
  predicted_low_usd: number | null
  predicted_high_usd: number | null
  discount_pct: number
  strong: boolean
  snapshot_date: string
  url: string
  title: string | null
  ai_validated: boolean | null
  ai_confidence: string | null
  ai_level: string | null
  ai_reason: string | null
  ai_flags: string[]
  ai_condition: string | null
  ai_image_notes: string | null
  public_teaser: boolean
}

export interface MarketList {
  items: MarketOpportunity[]
  total: number
  page: number
  page_size: number
}

export interface MarketScope {
  operations: string[]
  property_types: string[]
  departments: string[]
  localities: string[]
  price_min_usd: number | null
  price_max_usd: number | null
  bedrooms_min: number | null
  history_days: number
}

/** Where a response came from. */
export type DataSource = 'api' | 'fixture'

export interface Sourced<T> {
  source: DataSource
  data: T
}

/** The preview's stand-in for a signed-in role. */
export type MarketView = 'registered' | 'admin'

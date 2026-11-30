import { OG_SIZE, OG_CONTENT_TYPE, renderOgImage } from '@/lib/og'
import { SITE_CONFIG } from '@/lib/tenant'

const OG = SITE_CONFIG.copy.blog.og

export const alt = OG.alt
export const size = OG_SIZE
export const contentType = OG_CONTENT_TYPE

export default function BlogOpengraphImage() {
  return renderOgImage(OG)
}

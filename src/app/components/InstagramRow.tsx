import { AtSign } from 'lucide-react'
import { instagramUrl } from '@/lib/instagram'

/** The Instagram line among a storefront's contact points. */
export default function InstagramRow({ handle }: { handle: string }) {
  return (
    <div className="flex items-start gap-2 text-sm text-body">
      <AtSign size={14} className="flex-shrink-0 mt-0.5 text-muted" aria-hidden="true" />
      <a
        href={instagramUrl(handle)}
        target="_blank"
        rel="noopener noreferrer"
        className="break-words text-accent"
        aria-label={`Instagram: ${handle}`}
      >
        {handle}
      </a>
    </div>
  )
}

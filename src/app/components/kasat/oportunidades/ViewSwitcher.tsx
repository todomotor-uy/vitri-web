import Link from 'next/link'
import { VIEWS, type ViewId } from './views'

/** Preview only: it replaces signing in. */
export default function ViewSwitcher({ active }: { active: ViewId }) {
  return (
    <nav className="kst-views" aria-label="Vistas de la vista previa">
      {VIEWS.map((v) => (
        <Link
          key={v.id}
          href={v.id === 'publica' ? '/oportunidades' : `/oportunidades?vista=${v.id}`}
          aria-current={v.id === active ? 'page' : undefined}
          prefetch={false}
        >
          {v.label}
        </Link>
      ))}
    </nav>
  )
}

'use client'

import Link from 'next/link'
import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { BadgeCheck, Clock, Store } from 'lucide-react'
import { ClassifiedFacets } from '@/types/classified'
import { BIZ, SITE_CONFIG } from '@/lib/tenant'
import RequireAuth from '../../components/RequireAuth'
import ClassifiedForm from '../../components/ClassifiedForm'
import { useAuth } from '../../components/AuthProvider'
import { useManagedBusinesses } from '../../components/useManagedBusinesses'
import { isVerifiedSeller, JOIN_HREF } from '../../components/PublishLink'

interface Props {
  facets: ClassifiedFacets
  /** Only accounts with an approved storefront may publish on this site. */
  verifiedSellersOnly: boolean
}

export default function NewClassifiedClient({ facets, verifiedSellersOnly }: Props) {
  return (
    <RequireAuth>
      <div className="max-w-2xl mx-auto px-4 py-8 space-y-6">
        <div>
          <nav className="iv__crumb mb-3">
            <Link href="/clasificados">{SITE_CONFIG.copy.classifieds.heading}</Link>
            <span>/</span>
            <span>{SITE_CONFIG.copy.classifieds.publishCta}</span>
          </nav>
          <h1 className="font-display text-3xl font-bold text-ink" style={{ letterSpacing: '-0.03em' }}>
            {SITE_CONFIG.copy.classifieds.publishCta}
          </h1>
        </div>

        <Suspense fallback={null}>
          <ForBusiness verifiedSellersOnly={verifiedSellersOnly} facets={facets} />
        </Suspense>
      </div>
    </RequireAuth>
  )
}

/**
 * `?negocio=<id>` publishes the listing as a product of a business the user
 * runs, from its panel. Without it, as before: the user's own listing.
 */
function ForBusiness({ verifiedSellersOnly, facets }: Props) {
  const businessId = useSearchParams().get('negocio') || undefined
  const managed = useManagedBusinesses()
  const business = businessId ? managed?.find((b) => b.id === businessId) : undefined

  if (businessId) {
    if (!managed) return <p className="text-sm text-muted">Cargando…</p>
    if (!business) {
      return (
        <Notice icon={<Store size={22} aria-hidden="true" />} title="No podés publicar para ese negocio">
          Solo los dueños y encargados publican productos de un negocio.
        </Notice>
      )
    }
  }

  const form = (
    <>
      {business ? (
        <p className="text-sm text-muted -mt-3">
          Lo publicás como producto de <strong className="text-ink">{business.name}</strong>: aparece en su página y
          cualquier encargado lo puede editar. Queda activo 30 días y se puede renovar.
        </p>
      ) : (
        <p className="text-sm text-muted -mt-3">
          Publicar es gratis. Queda activo 30 días y lo podés renovar cuando esté por vencer.
        </p>
      )}
      <ClassifiedForm mode="create" facets={facets} businessId={business?.id} />
    </>
  )
  // An approved business can publish on a verified-sellers site even when
  // the person doing it has no storefront of their own.
  if (business && business.status === 'approved') return form
  return <Gate verifiedSellersOnly={verifiedSellersOnly}>{form}</Gate>
}

/**
 * On a verified-sellers site the form is only for accounts with an approved
 * storefront (and the site's admins); everyone else is told what to do next.
 * The API enforces the same rule, so this only spares a form that would fail.
 */
function Gate({ verifiedSellersOnly, children }: { verifiedSellersOnly: boolean; children: React.ReactNode }) {
  const { user } = useAuth()
  if (!verifiedSellersOnly || !user) return <>{children}</>
  if (isVerifiedSeller(user)) return <>{children}</>
  const status = user.dealership?.status

  if (status === 'pending') {
    return (
      <Notice icon={<Clock size={22} aria-hidden="true" />} title={`Tu ${BIZ.account} está en revisión`}>
        Cuando lo aprobemos vas a poder publicar tus obras desde acá. Te avisamos por mail.
      </Notice>
    )
  }
  if (status === 'suspended') {
    return (
      <Notice icon={<Clock size={22} aria-hidden="true" />} title={`Tu ${BIZ.account} está suspendido`}>
        Si creés que es un error, escribinos a{' '}
        <a className="text-accent underline" href={`mailto:${SITE_CONFIG.contactEmail}`}>
          {SITE_CONFIG.contactEmail}
        </a>
        .
      </Notice>
    )
  }
  return (
    <Notice
      icon={<BadgeCheck size={22} aria-hidden="true" />}
      title={`En ${SITE_CONFIG.name} publican ${BIZ.many} verificados`}
      action={
        <Link href={JOIN_HREF} className="tm-btn">
          Pedir mi {BIZ.account}
        </Link>
      }
    >
      Para mostrar y vender tu trabajo acá, pedí tu {BIZ.account}: lo revisamos y, una vez aprobado, publicás todas tus
      obras con tu nombre, tu historia y tus datos de contacto.
      {status === 'rejected' && ' Tu pedido anterior no fue aprobado; podés corregirlo y volver a enviarlo.'}
    </Notice>
  )
}

function Notice({
  icon,
  title,
  action,
  children,
}: {
  icon: React.ReactNode
  title: string
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="nh-empty" style={{ textAlign: 'left' }}>
      <div className="flex items-center gap-2 text-accent mb-2">{icon}</div>
      <strong>{title}</strong>
      <p className="m-0">{children}</p>
      {action && <div style={{ marginTop: 16 }}>{action}</div>}
    </div>
  )
}

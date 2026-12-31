'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { AlertCircle, Store } from 'lucide-react'
import { applyForDealership } from '@/lib/dealerships-api'
import { INSTAGRAM_ERROR, looksLikeInstagram } from '@/lib/instagram'
import { translateApplicationError } from '@/lib/api-error'
import RequireAuth from '../../components/RequireAuth'
import { useAuth } from '../../components/AuthProvider'
import { Button } from '../../components/ui/Button'
import { Input, Textarea } from '../../components/ui/Input'
import { BIZ, SITE_CONFIG } from '@/lib/tenant'
import { Select } from '../../components/ui/Select'
import MapPicker from '../../components/map/MapPicker'
import { UY_DEPARTMENTS, UY_DEPARTMENT_CENTERS, type LatLng } from '@/lib/location'
import { useModule } from '../../components/SiteSettingsProvider'
import LocationFields from '../../components/LocationFields'
import { useLocations } from '../../components/useLocations'
import { sellerPlaceError, sellerPlacePayload } from '@/lib/locations'

const COUNTRY = process.env.NEXT_PUBLIC_COUNTRY || 'uy'

function ApplyInner() {
  const router = useRouter()
  const { user, loading, login, loginDismissals } = useAuth()
  const sellerLocation = useModule('seller_location')
  const locations = useLocations(sellerLocation)
  const openApply = SITE_CONFIG.features.openStorefrontApply
  const showInstagram = SITE_CONFIG.features.instagram
  const copy = SITE_CONFIG.copy.storefronts

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [city, setCity] = useState('')
  const [address, setAddress] = useState('')
  const [department, setDepartment] = useState('')
  const [pin, setPin] = useState<LatLng | null>(null)
  // The localidad choice; department and city above hold the rest.
  const [localityCode, setLocalityCode] = useState('')
  const place = { department, localityCode, city }
  const [phone, setPhone] = useState('')
  const [whatsapp, setWhatsapp] = useState('')
  const [website, setWebsite] = useState('')
  const [hours, setHours] = useState('')
  const [instagram, setInstagram] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [receivedSlug, setReceivedSlug] = useState<string | null>(null)
  // A visitor pressed submit and is signing in; send as soon as there is a user.
  const awaitingLogin = useRef(false)

  const send = async () => {
    setError(null)

    const trimmedName = name.trim()
    if (!trimmedName) {
      setError(`Poné el nombre de tu ${BIZ.account}.`)
      return
    }
    if (trimmedName.length > 80) {
      setError('El nombre debe tener máximo 80 caracteres.')
      return
    }
    const placeError = sellerLocation ? sellerPlaceError(locations.list, place) : null
    if (placeError) {
      setError(placeError)
      return
    }
    if (showInstagram && !looksLikeInstagram(instagram)) {
      setError(INSTAGRAM_ERROR)
      return
    }
    if (openApply && !user) {
      awaitingLogin.current = true
      login()
      return
    }

    setSubmitting(true)
    try {
      const created = await applyForDealership({
        name: trimmedName,
        countryCode: COUNTRY,
        description: description.trim() || undefined,
        city: city.trim() || undefined,
        address: address.trim() || undefined,
        department: department || undefined,
        ...(sellerLocation ? sellerPlacePayload(locations.list, place) : {}),
        ...(pin ? { pin } : {}),
        phone: phone.trim() || undefined,
        whatsapp: whatsapp.trim() || undefined,
        website: website.trim() || undefined,
        hours: hours.trim() || undefined,
        ...(showInstagram ? { instagram: instagram.trim() || undefined } : {}),
      })
      if (openApply) {
        setReceivedSlug(created.slug)
        return
      }
      router.push('/clasificados/mis')
      // Left disabled on purpose: the redirect is in flight and a second
      // submit would collide with the one-application-per-user index.
    } catch (err) {
      setError(translateApplicationError(err, 'No pudimos enviar tu solicitud'))
      setSubmitting(false)
    }
  }

  // Closing the login modal ends that attempt: signing in later, from
  // anywhere, must not send the form by itself.
  useEffect(() => {
    awaitingLogin.current = false
  }, [loginDismissals])

  // Resumes the submit that opened the login modal. Someone who turns out to
  // have an account already gets its status below instead of a second request.
  useEffect(() => {
    if (!user || !awaitingLogin.current) return
    awaitingLogin.current = false
    if (user.dealership && user.dealership.status !== 'rejected') return
    queueMicrotask(send)
    // Only the arrival of a session resumes; the fields are read as they are then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  const existing = user?.dealership

  if (receivedSlug !== null) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4" role="status">
        <h1
          className="font-display text-2xl font-bold text-ink outline-none"
          tabIndex={-1}
          // The form was longer than this: bring the confirmation into view.
          ref={(node) => node?.focus()}
        >
          {copy.receivedTitle}
        </h1>
        <p className="text-sm text-muted">{copy.receivedBody?.replace('{slug}', receivedSlug)}</p>
      </div>
    )
  }

  // Pending and approved accounts have nothing to do here, and a suspended one
  // must not be able to re-apply its way back in — that is the whole reason
  // suspended and rejected are separate states.
  if (existing && existing.status !== 'rejected') {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-ink">
          {existing.status === 'approved'
            ? (copy.approvedTitle ?? `Ya tenés un ${BIZ.account}`)
            : existing.status === 'pending'
              ? copy.pendingReviewTitle
              : 'Tu cuenta está suspendida'}
        </h1>
        <p className="text-sm text-muted">
          {existing.status === 'approved'
            ? 'Podés editar sus datos desde tu panel.'
            : existing.status === 'pending'
              ? copy.pendingReviewBody
              : 'Escribinos si creés que es un error.'}
        </p>
        {existing.status === 'approved' && (
          <Link href="/comercios/panel" className="text-accent underline">
            Ir a mi panel
          </Link>
        )}
      </div>
    )
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    void send()
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 space-y-6">
      <div>
        <nav className="iv__crumb mb-3">
          <Link href={copy.applyCrumb?.href ?? '/clasificados'}>{copy.applyCrumb?.label ?? 'Clasificados'}</Link>
          <span>/</span>
          <span>Registrar {BIZ.account}</span>
        </nav>
        <h1 className="font-display text-3xl font-bold text-ink" style={{ letterSpacing: '-0.03em' }}>
          Registrá tu {BIZ.account}
        </h1>
        <p className="text-sm text-muted mt-2">
          {SITE_CONFIG.copy.storefronts.perks} Revisamos cada solicitud a mano.
        </p>
      </div>

      {existing?.status === 'rejected' && existing.rejectionReason && (
        <div className="p-4 rounded-[var(--radius-md)] bg-sunken text-sm text-body">
          Tu solicitud anterior fue rechazada: {existing.rejectionReason}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        // Editing after dismissing the login modal withdraws the pending submit.
        onChange={() => {
          awaitingLogin.current = false
        }}
        className="space-y-6"
      >
        <div className="bg-surface border border-line rounded-[var(--radius-lg)] p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-ink">{copy.formSectionTitle}</h2>

          <Input
            label="Nombre"
            required
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
            placeholder={SITE_CONFIG.copy.storefronts.namePlaceholder}
            hint={copy.nameHint ?? 'Así te van a ver los compradores, y define la dirección de tu vidriera.'}
          />

          <Textarea
            label="Descripción"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={1000}
            rows={4}
            placeholder={SITE_CONFIG.copy.storefronts.descriptionPlaceholder}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {sellerLocation ? (
              <LocationFields
                list={locations.list}
                failed={locations.failed}
                value={place}
                onChange={(p) => {
                  setDepartment(p.department)
                  setLocalityCode(p.localityCode)
                  setCity(p.city)
                }}
              />
            ) : (
              <>
                <Select
                  label="Departamento"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="Elegí el departamento"
                  options={[...UY_DEPARTMENTS]}
                />
                <Input
                  label="Ciudad o barrio"
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  maxLength={100}
                  placeholder={SITE_CONFIG.copy.cityPlaceholder}
                />
              </>
            )}
            <Input
              label="Dirección"
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              maxLength={200}
              placeholder={SITE_CONFIG.copy.storefronts.addressPlaceholder}
            />
          </div>

          {sellerLocation && (
            <p className="text-xs text-muted">La dirección y el mapa son opcionales y no se publican.</p>
          )}

          <div>
            <p className="tm-field__label mb-2">Ubicación en el mapa</p>
            <MapPicker value={pin} onChange={setPin} subject={`tu ${BIZ.account}`} focus={UY_DEPARTMENT_CENTERS[department] ?? null} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Teléfono"
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              maxLength={40}
              placeholder="+598 2 123 4567"
            />
            <Input
              label="WhatsApp"
              type="text"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              maxLength={40}
              placeholder="099 123 456"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Sitio web"
              type="text"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              maxLength={200}
              placeholder="https://…"
            />
            <Input
              label="Horarios"
              type="text"
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              maxLength={200}
              placeholder={copy.hoursPlaceholder}
            />
          </div>

          {showInstagram && (
            <Input
              label={copy.instagramLabel}
              type="text"
              value={instagram}
              onChange={(e) => setInstagram(e.target.value)}
              maxLength={200}
              placeholder={copy.instagramPlaceholder}
              autoCapitalize="none"
              autoCorrect="off"
            />
          )}
        </div>

        {error && (
          <div className="flex items-start gap-2 p-4 rounded-[var(--radius-md)] bg-danger-soft text-danger-ink text-sm">
            <AlertCircle size={16} className="flex-shrink-0 mt-0.5" aria-hidden="true" />
            {error}
          </div>
        )}

        <div className="flex items-center gap-3">
          <Button type="submit" loading={submitting} disabled={openApply && loading} iconLeft={<Store size={16} aria-hidden="true" />}>
            Enviá tu solicitud
          </Button>
          <Button variant="ghost" onClick={() => router.back()} disabled={submitting}>
            Cancelar
          </Button>
        </div>
      </form>
    </div>
  )
}

export default function ApplyForDealershipPage() {
  // The form is the pitch on an open site: it shows before any sign-in.
  if (SITE_CONFIG.features.openStorefrontApply) return <ApplyInner />
  return (
    <RequireAuth description={SITE_CONFIG.copy.storefronts.applySignInHint}>
      <ApplyInner />
    </RequireAuth>
  )
}

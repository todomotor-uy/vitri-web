'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Search } from 'lucide-react'
import { directoryHref } from '@/lib/sora/directory'
import { Button } from '../ui/Button'
import PlaceFields from './PlaceFields'

/** The hero's quick search: what and where, answered by the directory. */
export default function SoraSearch() {
  const router = useRouter()
  const [q, setQ] = useState('')
  const [place, setPlace] = useState({ department: '', locality: '' })
  return (
    <form
      role="search"
      className="so-search"
      onSubmit={(e) => {
        e.preventDefault()
        router.push(directoryHref({ q, ...place }))
      }}
    >
      <label className="tm-field">
        <span className="tm-field__label">¿Qué buscás?</span>
        <span className="tm-input-wrap">
          <input
            className="tm-input tm-input--md"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Corte, masaje, uñas…"
            maxLength={100}
          />
        </span>
      </label>
      <PlaceFields
        department={place.department}
        locality={place.locality}
        onChange={(department, locality) => setPlace({ department, locality })}
      />
      <Button type="submit" iconLeft={<Search size={16} aria-hidden="true" />}>Buscar</Button>
    </form>
  )
}

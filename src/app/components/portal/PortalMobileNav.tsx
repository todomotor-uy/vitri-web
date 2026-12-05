'use client'

import Link from 'next/link'
import { useState, useRef, useEffect } from 'react'
import { Menu, X } from 'lucide-react'
import { BIZ } from '@/lib/tenant'
import { useModule, useSiteNav } from '../SiteSettingsProvider'
import PublishLink from '../PublishLink'

export default function PortalMobileNav() {
  const nav = useSiteNav()
  const classifieds = useModule('classifieds')
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    if (open) document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [open])

  return (
    <div className="k-mobilenav" ref={ref}>
      <button
        type="button"
        className="k-icbtn k-menu-btn"
        aria-label={open ? 'Cerrar menú' : 'Abrir menú'}
        aria-expanded={open}
        onClick={() => setOpen(v => !v)}
      >
        {open ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
      </button>

      {open && (
        <nav className="k-menu" onClick={() => setOpen(false)}>
          {nav.map((l) => (
            <Link key={l.href} href={l.href}>{l.label}</Link>
          ))}
          {classifieds && <PublishLink join={`Sumate como ${BIZ.one}`}>Publicar</PublishLink>}
        </nav>
      )}
    </div>
  )
}

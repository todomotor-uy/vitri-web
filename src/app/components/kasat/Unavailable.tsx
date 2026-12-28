import type { ReactNode } from 'react'

/** A page whose data cannot be read right now. It is not a 404: the page may well exist. */
export default function Unavailable({ title, message, children }: { title: string; message?: string; children?: ReactNode }) {
  return (
    <div className="kst-container">
      <h1 className="kst-h1">{title}</h1>
      {message && <p className="kst-state">{message}</p>}
      {children}
    </div>
  )
}

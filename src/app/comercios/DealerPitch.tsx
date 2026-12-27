import { BadgeCheck, CalendarCheck, MessageCircle, Percent } from 'lucide-react'
import { ButtonLink } from '../components/ui/Button'

const PERKS = [
  { icon: BadgeCheck, text: 'Vidriera verificada gratis' },
  { icon: Percent, text: '0% de comisión' },
  { icon: CalendarCheck, text: 'Avisos que no vencen' },
  { icon: MessageCircle, text: 'Contacto directo por WhatsApp' },
]

/** TodoMotor's invitation to car dealers, on /comercios. */
export default function DealerPitch() {
  return (
    <section
      aria-labelledby="dealer-pitch-title"
      className="mb-8 p-6 bg-surface border border-line rounded-[var(--radius-lg)] flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between"
    >
      <div>
        <h2 id="dealer-pitch-title" className="font-display text-xl font-bold text-ink">
          ¿Tenés una automotora o concesionaria?
        </h2>
        <ul className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2 text-sm text-body">
          {PERKS.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-2">
              <Icon size={16} className="text-accent flex-shrink-0" aria-hidden="true" />
              {text}
            </li>
          ))}
        </ul>
      </div>
      <ButtonLink size="lg" href="/comercios/solicitar" className="flex-shrink-0">
        Sumá tu automotora gratis
      </ButtonLink>
    </section>
  )
}

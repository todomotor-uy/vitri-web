'use client'

/** Its children on every page but /alertas/baja, whose address held a token. */
import { usePathname } from 'next/navigation'
import { BAJA_PATH } from '../alertas/baja/takeToken'

export default function OutsideBaja({ children }: { children: React.ReactNode }) {
  return BAJA_PATH.test(usePathname() ?? '') ? null : children
}

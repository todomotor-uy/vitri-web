import { IS_CUADRA, IS_KASAT, IS_SORA } from '@/lib/tenant'
import { NautiLogo, NautiMark } from '../nauti/NautiLogo'
import { CuadraLogo, CuadraMark } from '../cuadra/CuadraLogo'
import { SoraLogo, SoraMark } from '../sora/SoraLogo'
import { KasatLogo, KasatMark } from '../kasat/KasatLogo'

/** The logo of a portal site (every site but TodoMotor, which has its own header). */
export function BrandLogo(props: { size?: number; inverse?: boolean; className?: string }) {
  if (IS_SORA) return <SoraLogo {...props} />
  if (IS_KASAT) return <KasatLogo {...props} />
  return IS_CUADRA ? <CuadraLogo {...props} /> : <NautiLogo {...props} />
}

export function BrandMark({ size = 40 }: { size?: number }) {
  if (IS_SORA) return <SoraMark size={size} />
  if (IS_KASAT) return <KasatMark size={size} />
  return IS_CUADRA ? <CuadraMark size={size} /> : <NautiMark size={size} />
}

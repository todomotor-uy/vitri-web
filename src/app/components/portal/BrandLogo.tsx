import { IS_CUADRA } from '@/lib/tenant'
import { NautiLogo, NautiMark } from '../nauti/NautiLogo'
import { CuadraLogo, CuadraMark } from '../cuadra/CuadraLogo'

/** The logo of a portal site (every site but TodoMotor, which has its own header). */
export function BrandLogo(props: { size?: number; inverse?: boolean; className?: string }) {
  return IS_CUADRA ? <CuadraLogo {...props} /> : <NautiLogo {...props} />
}

export function BrandMark({ size = 40 }: { size?: number }) {
  return IS_CUADRA ? <CuadraMark size={size} /> : <NautiMark size={size} />
}

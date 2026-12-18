import { IS_CUADRA } from '@/lib/tenant'

/**
 * The line above the publish form. On Cuadra with the API's
 * storefrontPublishNeverExpires on, an approved profile's works do not expire,
 * and it says so; everywhere else (and on Cuadra with the flag off) the
 * 30-day text is exactly what it was.
 */
export default function PublishNote({ businessName, neverExpires }: { businessName?: string; neverExpires: boolean }) {
  const lasting = IS_CUADRA && neverExpires
  if (businessName) {
    return lasting ? (
      <p className="text-sm text-muted -mt-3">
        Lo publicás como producto de <strong className="text-ink">{businessName}</strong>: aparece en su página y
        cualquier encargado lo puede editar. Las obras de un perfil aprobado no vencen.
      </p>
    ) : (
      <p className="text-sm text-muted -mt-3">
        Lo publicás como producto de <strong className="text-ink">{businessName}</strong>: aparece en su página y
        cualquier encargado lo puede editar. Queda activo 30 días y se puede renovar.
      </p>
    )
  }
  // Cuadra's copy never talks about price. A branch of its own, so the other
  // sites' markup stays exactly as it was.
  if (IS_CUADRA && !neverExpires) {
    return <p className="text-sm text-muted -mt-3">Queda activo 30 días y lo podés renovar cuando esté por vencer.</p>
  }
  return lasting ? (
    <p className="text-sm text-muted -mt-3">
      Las obras de un perfil aprobado no vencen, y las de Servicios tampoco. Si tu perfil todavía no está aprobado, quedan activas 30 días y las podés renovar cuando estén por vencer.
    </p>
  ) : (
    <p className="text-sm text-muted -mt-3">
      Publicar es gratis. Queda activo 30 días y lo podés renovar cuando esté por vencer.
    </p>
  )
}

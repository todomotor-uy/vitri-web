import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { IS_CUADRA } from '@/lib/tenant'
import { getSiteSettings } from '@/lib/site-settings.server'

// Cuadra only. Elsewhere the metadata stays empty so the 404 that the route
// answers there carries nothing of this page.
export const metadata: Metadata = IS_CUADRA
  ? {
      title: 'Términos y condiciones',
      description:
        'Cómo funciona Cuadra, qué podés hacer en el sitio y cuáles son las responsabilidades de quienes publican y de quienes los visitan.',
      alternates: { canonical: '/terminos' },
    }
  : {}

// Static, like /privacidad: the only live input is the site settings, which
// carry their own revalidation (an hour, "site-settings" tag).
export const dynamic = 'force-static'

export default async function TerminosPage() {
  // The text is Cuadra's; TodoMotor and Nauti keep answering 404 here.
  if (!IS_CUADRA) notFound()
  // Same rule as /privacidad: only promise that publications do not expire
  // when the API's storefrontPublishNeverExpires says so.
  const lasting = IS_CUADRA && (await getSiteSettings()).storefrontPublishNeverExpires === true
  return (
    <div className="art">
      <h1 className="art__title">Términos y condiciones</h1>
      <div className="blog-content" style={{ marginTop: 'var(--space-7)' }}>
        <p>
          Estos términos explican cómo funciona Cuadra, qué podés hacer en el sitio y cuáles son las
          responsabilidades de quienes publican y de quienes los visitan. Al usar cuadra.uy, aceptás estos
          términos.
        </p>
        <p>Última actualización: 10 de diciembre de 2026</p>

        <h2>Quién opera Cuadra y contacto</h2>
        <p>
          Cuadra, Montevideo, Uruguay. Consultas sobre estos términos:{' '}
          <a href="mailto:contacto@cuadra.uy">contacto@cuadra.uy</a>.
        </p>

        <h2>Qué es Cuadra</h2>
        <p>
          Cuadra es una plataforma donde artistas, fotógrafos y artesanos verificados publican sus obras y
          servicios. Cada vendedor tiene su propio perfil, con su nombre, su historia y sus datos de contacto. Si
          te interesa algo, le escribís directo a quien lo publicó.
        </p>
        <p>Cuadra no vende obras por su cuenta: conecta a quienes crean con quienes buscan su trabajo.</p>

        <h2>Verificación de vendedores</h2>
        <p>
          Para tener un perfil de vendedor, tenés que solicitarlo. Cuadra revisa cada solicitud y la aprueba o la
          rechaza de forma manual. Podemos pedirte información adicional para confirmar tu identidad o que las
          obras que vas a publicar son tuyas.
        </p>
        <p>
          Tener un perfil verificado no significa que Cuadra garantice cada obra publicada ni los acuerdos que
          hagas con otras personas. La verificación busca cuidar que quienes publican en Cuadra sean artistas,
          fotógrafos y artesanos reales.
        </p>
        <p>Podemos rechazar una solicitud o dar de baja un perfil si no cumple estos términos.</p>

        <h2>Responsabilidades del vendedor</h2>
        <p>Si publicás en Cuadra, te comprometés a:</p>
        <ul>
          <li>Dar datos veraces sobre vos, tu perfil y tus obras, y mantenerlos actualizados.</li>
          <li>Publicar solo obras propias o sobre las que tenés los derechos necesarios.</li>
          <li>
            Describir tus obras y servicios de forma exacta: qué son, de qué materiales están hechos, sus
            medidas y su estado, cuando corresponda.
          </li>
          <li>
            Cumplir la ley uruguaya en todo lo que publiques y en los acuerdos que hagas, incluidas tus propias
            obligaciones fiscales.
          </li>
        </ul>

        <h2>Acuerdos entre comprador y vendedor</h2>
        <p>
          Toda operación se hace directamente entre el comprador y el vendedor. Cuadra no es parte de esos
          acuerdos.
        </p>
        <p>
          Cuadra no cobra ni procesa pagos dentro de la plataforma. Tampoco interviene en los envíos, las
          entregas, las garantías ni las devoluciones. Esas condiciones las acuerdan entre sí las personas
          involucradas.
        </p>
        <p>
          Te recomendamos confirmar los detalles directamente con la otra persona antes de cerrar cualquier
          acuerdo.
        </p>

        <h2>Reglas de contenido y bajas</h2>
        <p>No está permitido publicar contenido que:</p>
        <ul>
          <li>sea ilegal o promueva actividades ilegales;</li>
          <li>infrinja derechos de autor, marcas u otros derechos de terceros;</li>
          <li>sea engañoso o falso;</li>
          <li>sea ofensivo o discriminatorio;</li>
          <li>sea sexual explícito o violento;</li>
          <li>sea spam o publicidad no solicitada;</li>
          <li>incluya datos personales de terceros sin su permiso.</li>
        </ul>
        <p>Cuadra puede quitar cualquier contenido o suspender un perfil que incumpla estas reglas o estos términos.</p>
        <p>
          Si ves contenido que no debería estar en Cuadra, escribinos a{' '}
          <a href="mailto:contacto@cuadra.uy">contacto@cuadra.uy</a> con el link de la publicación y el motivo.
          Lo revisamos.
        </p>

        <h2>Propiedad intelectual</h2>
        <p>Las obras publicadas siguen siendo de sus autores.</p>
        <p>
          Al publicar una obra en Cuadra, el vendedor le otorga a Cuadra una licencia no exclusiva, limitada a
          mostrar y difundir la obra dentro de Cuadra y para promocionarla. Esa licencia termina cuando el
          vendedor elimina la publicación.
        </p>
        <p>La marca, el logo y el diseño de Cuadra son de Cuadra y no se pueden usar sin permiso.</p>
        <p>Los usuarios no pueden copiar, reproducir ni usar las obras publicadas sin permiso de su autor.</p>

        <h2>Vigencia de las publicaciones</h2>
        <p>
          {lasting
            ? 'Las obras y servicios publicados desde perfiles verificados no vencen: siguen visibles hasta que el vendedor los elimine o Cuadra los dé de baja según estos términos.'
            : 'Las publicaciones de Servicios no vencen; las demás vencen a los 30 días y se archivan.'}
        </p>

        <h2>Limitación de responsabilidad</h2>
        <p>
          Cuadra se ofrece tal cual. Hacemos lo posible para que el sitio funcione bien, pero no garantizamos que
          esté disponible de forma continua ni sin errores.
        </p>
        <p>
          Cuadra no responde por la calidad, la legalidad ni la entrega de las obras o servicios publicados, ni
          por los acuerdos entre compradores y vendedores.
        </p>
        <p>
          Esta limitación se aplica en la medida permitida por la ley uruguaya y no limita los derechos
          irrenunciables que te reconoce la Ley 17.250 de Relaciones de Consumo.
        </p>

        <h2>Privacidad</h2>
        <p>
          El uso de tus datos personales se explica en nuestra <Link href="/privacidad">Política de privacidad</Link>.
        </p>

        <h2>Cambios en los términos</h2>
        <p>
          Podemos actualizar estos términos. Cuando lo hagamos, publicamos la nueva versión en esta página con su
          fecha de actualización. Si seguís usando Cuadra después de un cambio, se entiende que lo aceptás.
        </p>
        <p>Si el cambio es relevante, se lo avisamos a los vendedores por email.</p>

        <h2>Ley aplicable y jurisdicción</h2>
        <p>
          Estos términos se rigen por las leyes de la República Oriental del Uruguay. Cualquier controversia se
          somete a los tribunales competentes de Montevideo.
        </p>
      </div>
    </div>
  )
}

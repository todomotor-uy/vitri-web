/**
 * Kasat's privacy policy, at /privacidad on the Kasat build only. Carried over
 * from the old Kasat site's approved text, without the claims about features
 * this site does not have, plus the measurement cookie (lib/analytics/session).
 */
export default function KasatPrivacidad() {
  const email = <a href="mailto:hola@kasat.uy">hola@kasat.uy</a>
  return (
    <div className="art">
      <h1 className="art__title">Política de privacidad</h1>
      <div className="blog-content" style={{ marginTop: 'var(--space-7)' }}>
        <p>Última actualización: 31 de diciembre de 2026</p>
        <p>
          En Kasat (kasat.uy) cuidamos tus datos personales y los tratamos según la Ley N.º 18.331 de Protección
          de Datos Personales y su normativa reglamentaria. Para pedir acceso, rectificación, actualización o
          supresión de tus datos, escribinos a {email}.
        </p>

        <h2>Qué datos usamos</h2>
        <ul>
          <li>Los que nos das al crear tu cuenta (nombre y email).</li>
          <li>
            Los datos de la propiedad que estimás: ubicación por barrio, tipo, metraje y dormitorios.
          </li>
          <li>
            Datos técnicos de uso del sitio (por ejemplo páginas visitadas y tipo de navegador), para que
            funcione bien y para medir qué mejorar.
          </li>
        </ul>

        <h2>Para qué los usamos</h2>
        <ul>
          <li>Darte las estimaciones y mostrarte propiedades.</li>
          <li>Mejorar el sitio y prevenir abusos.</li>
        </ul>
        <p>No vendemos tus datos.</p>

        <h2>Cookie de medición</h2>
        <ul>
          <li>
            Kasat usa una cookie propia llamada <code>vitri_sid</code>. Se crea cuando empezás el formulario de
            estimación (/estimar); no se crea solo por visitar páginas.
          </li>
          <li>
            Guarda un identificador aleatorio que usamos para medir las visitas y el recorrido de estimación y
            registro, incluido si una visita termina en la creación de una cuenta. Se vincula a la creación de la
            cuenta y a los inicios de sesión.
          </li>
          <li>Dura 30 días.</li>
          <li>En el servidor guardamos solo un hash con clave del identificador, sin dirección IP.</li>
          <li>Los eventos de medición se conservan 30 días.</li>
          <li>No se usa para publicidad.</li>
          <li>
            Para borrarla, eliminá las cookies del sitio kasat.uy desde la configuración de tu navegador. También
            se elimina sola cuando vence, a los 30 días.
          </li>
          <li>Por consultas sobre tus datos, escribinos a {email}.</li>
        </ul>

        <h2>Con quién los compartimos</h2>
        <p>
          Solo con proveedores que nos ayudan a operar el servicio (hosting, envío de emails, medición), que los
          tratan por cuenta nuestra, y cuando la ley lo exija.
        </p>

        <h2>Cuánto tiempo los guardamos</h2>
        <p>
          Mientras tengas tu cuenta activa o mientras sean necesarios para lo que pediste. Si nos pedís que
          eliminemos tus datos, los eliminamos o anonimizamos, salvo lo que debamos conservar por ley.
        </p>

        <h2>Tus derechos</h2>
        <p>
          Podés pedir acceso, rectificación, actualización, inclusión o supresión de tus datos escribiendo a{' '}
          {email}.
        </p>
        <p>
          Si tenés un reclamo, también podés recurrir a la Unidad Reguladora y de Control de Datos Personales
          (URCDP).
        </p>

        <h2>Cambios</h2>
        <p>Si cambiamos esta política, lo vamos a publicar en esta página con la fecha de actualización.</p>
      </div>
    </div>
  )
}

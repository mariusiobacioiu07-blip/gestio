import type { Metadata } from "next";
import { LegalPage, Pending, type LegalSection } from "@/components/legal/LegalPage";
import { owner } from "@/content/legal";

export const metadata: Metadata = {
  title: "Política de privacidad — Gestio",
  description: "Qué datos se tratan en gestio.com.es y cómo ejercer tus derechos.",
  alternates: { canonical: "/privacidad" },
};

const sections: LegalSection[] = [
  {
    id: "resumen",
    title: "Resumen",
    content: (
      <ul>
        <li>No hay registro ni cuentas de usuario.</li>
        <li>Si usas el formulario de contacto, lo que escribas se envía para poder responderte.</li>
        <li>Los datos que introduces en las herramientas gratuitas no salen de tu navegador.</li>
        <li>Las herramientas gratuitas muestran anuncios de Google y miden visitas con Cloudflare.</li>
      </ul>
    ),
  },
  {
    id: "responsable",
    title: "1. Responsable del tratamiento",
    content: (
      <>
        <p>
          El responsable del sitio web gestio.com.es es {owner.name}, con domicilio en {owner.location}. Para cualquier consulta sobre privacidad, escribe a <a href={`mailto:${owner.email}`}>{owner.email}</a>.
        </p>
        <Pending>completar los datos identificativos del responsable.</Pending>
      </>
    ),
  },
  {
    id: "contacto",
    title: "2. Formulario de contacto",
    content: (
      <>
        <p>
          El formulario recoge tu nombre, dirección de correo, asunto y mensaje. Se envía a través de Formspree, un servicio externo que lo entrega al responsable.
        </p>
        <p>
          Los datos se usan exclusivamente para responder a tu consulta. Se conservan el tiempo necesario para gestionar la comunicación y, como máximo, durante el plazo legal aplicable.
        </p>
        <Pending>
          base jurídica, plazo concreto de conservación, contrato de encargo con Formspree y posibles transferencias internacionales de datos.
        </Pending>
      </>
    ),
  },
  {
    id: "herramientas",
    title: "3. Herramientas gratuitas",
    content: (
      <>
        <p>
          Las herramientas de generación de documentos funcionan en tu navegador. Los datos que introduces (nombre, NIF, importes, datos de clientes) no se envían a ningún servidor ni son accesibles para el responsable. Desaparecen al cerrar o recargar la página, y no se guardan en el almacenamiento local del navegador.
        </p>
      </>
    ),
  },
  {
    id: "terceros",
    title: "4. Servicios de terceros",
    content: (
      <>
        <ul>
          <li><strong>Vercel:</strong> aloja el sitio y puede tratar datos técnicos de la conexión, como la dirección IP.</li>
          <li><strong>Google AdSense:</strong> anuncios en las herramientas gratuitas. Google y sus socios pueden usar cookies para recopilar la IP, identificadores del dispositivo y datos de navegación. Más información en <a href="https://policies.google.com/technologies/partner-sites">cómo usa Google los datos</a> y en la <a href="https://adssettings.google.com">configuración de anuncios</a>.</li>
          <li><strong>Cloudflare Web Analytics:</strong> estadísticas de visitas en las herramientas gratuitas.</li>
          <li><strong>Google Fonts y cdnjs:</strong> tipografías y una librería para crear los PDF en las herramientas gratuitas.</li>
          <li><strong>Stripe y Supabase:</strong> pago y entrega de la plantilla de Excel.</li>
        </ul>
        <p>Las páginas de inicio, contacto y legales no muestran anuncios, no miden visitas y sirven la tipografía desde el propio dominio.</p>
        <Pending>
          condiciones de cada proveedor, contratos de encargo, transferencias internacionales y datos de compra tratados a través de Stripe.
        </Pending>
      </>
    ),
  },
  {
    id: "derechos",
    title: "5. Tus derechos",
    content: (
      <p>
        Puedes solicitar el acceso, rectificación, supresión, oposición, portabilidad o limitación del tratamiento de tus datos escribiendo a <a href={`mailto:${owner.email}`}>{owner.email}</a>. Si consideras que el tratamiento vulnera la normativa vigente, puedes presentar una reclamación ante la <a href="https://www.aepd.es">Agencia Española de Protección de Datos</a>.
      </p>
    ),
  },
  {
    id: "cambios",
    title: "6. Cambios en esta política",
    content: (
      <>
        <p>Cualquier modificación relevante se indicará en la fecha que aparece en la cabecera.</p>
        <Pending>antes de abrir cuentas de empresas y trabajadores habrá que redactar el tratamiento de datos de la plataforma, que hoy no existe.</Pending>
      </>
    ),
  },
];

export default function Page() {
  return <LegalPage title="Política de privacidad" sections={sections} />;
}

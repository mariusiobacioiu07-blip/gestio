import type { Metadata } from "next";
import { LegalPage, Pending, type LegalSection } from "@/components/legal/LegalPage";
import { owner } from "@/content/legal";

export const metadata: Metadata = {
  title: "Aviso legal — Gestio",
  description: "Titular, objeto y condiciones de uso de gestio.com.es.",
  alternates: { canonical: "/aviso-legal" },
};

const sections: LegalSection[] = [
  {
    id: "titular",
    title: "1. Titular del sitio web",
    content: (
      <>
        <p>
          El sitio web gestio.com.es es operado a título personal por {owner.name}, con domicilio en {owner.location} (en adelante, «el Titular»). Para cualquier consulta legal puedes escribir a{" "}
          <a href={`mailto:${owner.email}`}>{owner.email}</a> o usar el <a href="/contacto">formulario de contacto</a>.
        </p>
        <p>El acceso y uso de este sitio implica la aceptación de las condiciones recogidas en este aviso legal.</p>
        <Pending>
          faltan datos identificativos que la normativa (entre ella, la LSSI) puede exigir, como el NIF y el domicilio completo, y confirmar la forma jurídica con la que se comercializará Gestio.
        </Pending>
      </>
    ),
  },
  {
    id: "objeto",
    title: "2. Objeto y naturaleza del servicio",
    content: (
      <>
        <p>
          gestio.com.es presenta Gestio, una plataforma de gestión para empresas que está en desarrollo y todavía no se puede contratar.
        </p>
        <p>
          El sitio ofrece además herramientas web gratuitas de generación de documentos (facturas, albaranes, presupuestos, nóminas y similares) para autónomos y pequeñas empresas, sin necesidad de registro. Los datos introducidos en esas herramientas se procesan en el navegador del usuario y los PDF se generan en su dispositivo.
        </p>
        <Pending>
          el sitio también tiene a la venta una plantilla de Excel con pago a través de Stripe. Faltan sus condiciones de venta, entrega, desistimiento y reembolso.
        </Pending>
      </>
    ),
  },
  {
    id: "propiedad",
    title: "3. Propiedad intelectual",
    content: (
      <>
        <p>
          El diseño, código fuente, textos y elementos visuales de gestio.com.es son propiedad del Titular y están protegidos por la legislación española e internacional sobre propiedad intelectual.
        </p>
        <p>
          Queda prohibida su reproducción total o parcial, distribución, transformación o comunicación pública sin autorización expresa del Titular, salvo para uso personal y privado.
        </p>
        <p>Los documentos PDF generados por el usuario con sus propios datos son de su exclusiva propiedad.</p>
        <Pending>confirmar los derechos y licencias de las fotografías e ilustraciones de la página comercial.</Pending>
      </>
    ),
  },
  {
    id: "responsabilidad",
    title: "4. Exclusión de responsabilidad",
    content: (
      <>
        <p>Las herramientas gratuitas tienen carácter meramente orientativo. El Titular no se responsabiliza de:</p>
        <ul>
          <li>La validez legal, fiscal o laboral de los documentos generados para casos concretos. Se recomienda consultar con un asesor fiscal o laboral ante cualquier duda.</li>
          <li>Errores en los cálculos derivados de datos incorrectos introducidos por el usuario.</li>
          <li>Cambios normativos que puedan afectar a los tipos impositivos, tramos o porcentajes mostrados en las herramientas.</li>
          <li>Interrupciones en la disponibilidad del servicio por causas técnicas o de mantenimiento.</li>
        </ul>
        <p>Las funciones de Gestio que se describen en este sitio son previstas y pueden cambiar durante el desarrollo.</p>
      </>
    ),
  },
  {
    id: "legislacion",
    title: "5. Legislación aplicable",
    content: (
      <p>
        Este aviso legal se rige por la legislación española. Para cualquier controversia derivada del uso del sitio, las partes se someten a los juzgados y tribunales del domicilio del Titular, salvo que la normativa de protección al consumidor establezca otro fuero.
      </p>
    ),
  },
];

export default function Page() {
  return <LegalPage title="Aviso legal" sections={sections} />;
}

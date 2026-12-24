import type { Metadata } from "next";
import { LegalPage, type LegalSection } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Política de cookies — Gestio",
  description: "Uso de cookies en el sitio de Gestio.",
  alternates: { canonical: "/cookies" },
};

const sections: LegalSection[] = [
  {
    id: "que-son",
    title: "1. Qué son las cookies",
    content: <p>Son pequeños archivos que un sitio web guarda en tu navegador para recordar información entre visitas o páginas.</p>,
  },
  {
    id: "uso",
    title: "2. Uso en este sitio",
    content: (
      <>
        <p>Este sitio no instala cookies y no carga publicidad ni analítica.</p>
        <p>
          Si usas los recorridos guiados de la ayuda, tu navegador guarda por qué paso ibas y si ya has cerrado la bienvenida (almacenamiento local, clave «gestio-ayuda»). No incluye datos personales ni lo que escribes en las demostraciones, no se envía a nadie y no se guarda nada si no los usas. Puedes borrarlo desde los ajustes del navegador.
        </p>
        <p>
          Lo que dejas a medias en una demostración (texto, casillas, firmas dibujadas y fotos simuladas) se guarda mientras la pestaña está abierta, para que puedas seguir si sales de la pantalla o recargas (almacenamiento de sesión, claves que empiezan por «gestio-a-medias»). No se envía a nadie. Se borra al confirmar, al reiniciar la demostración o al cerrar la pestaña.
        </p>
        <p>
          Si pruebas el primer acceso, tu navegador guarda tus respuestas sobre la empresa, la configuración que eliges y las que guardas con un nombre, para que puedas seguir otro día (almacenamiento local, clave «gestio-configuracion»). Si guardas asignaciones habituales, también las recuerda (clave «gestio-asignaciones») hasta que las eliminas en «Asignaciones». Tampoco se envía a nadie. Se borra con «Borrar lo guardado», en esa misma demostración, o desde los ajustes del navegador.
        </p>
      </>
    ),
  },
  {
    id: "cambios",
    title: "3. Cambios",
    content: <p>Si en el futuro se incorporan cookies u otros datos guardados, se informará aquí y, cuando sea necesario, se pedirá tu consentimiento antes de usarlas.</p>,
  },
];

export default function Page() {
  return <LegalPage title="Política de cookies" sections={sections} />;
}

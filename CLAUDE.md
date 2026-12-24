# Gestio

Antes de hacer nada, lee `GESTIO_PROYECTO.md`: objetivo, estado, decisiones y pendientes.

- Responde en español.
- No empieces una fase nueva sin autorización expresa.
- No publiques en producción (`main`) ni toques DNS sin autorización.
- Actualiza `GESTIO_PROYECTO.md` al terminar cada fase o al cambiar una decisión.
- **Especialización permanente:** Gestio es solo para transporte, distribución y logística de mercancías, desde un autónomo hasta cientos de vehículos. Textos, ejemplos, preguntas, ayuda y funciones nuevas se piensan para ese público. No volver al mensaje genérico de «cualquier empresa». Lo que Gestio no cubre se dice (`src/content/catalog/es/cobertura.ts`).
- No cambies, agrupes ni quites ninguna de las 18 funcionalidades sin que se apruebe `PROPUESTA_FUNCIONALIDADES.md`.
- **Ayuda, requisito permanente:** toda funcionalidad nueva se entrega con su tutorial interactivo, ayuda contextual, preguntas frecuentes y conocimientos para el chat (`src/content/help/`), y con sus pruebas. Sin eso no está terminada. Al cambiar una pantalla, actualiza su ayuda.
- **Catálogo central, requisito permanente:** toda funcionalidad nueva, y toda opción nueva de una existente, se declara en `src/content/catalog/` y `src/features/catalog/`. De ahí salen el primer acceso, Configuración, plantillas, recomendaciones, resúmenes y chat. Cada opción lleva explicación completa, comportamiento real y pruebas. No se crean asistentes ni pantallas de configuración aparte. Ver «Configuración de la empresa» en `GESTIO_PROYECTO.md`.
- **Tres niveles que no se mezclan:** configuración permanente de la empresa, asignaciones de cada día y aplicación del trabajador. Cambiar la configuración nunca borra, oculta, duplica ni reasigna operaciones, documentos o historial. Reorganizar lo ya asignado exige una acción aparte, con vista previa y confirmación.
- **Reducir el trabajo, requisito permanente:** ningún trabajador introduce dos veces lo que Gestio ya sabe: se propone y la persona lo confirma. Cada automatización debe reducir el trabajo total de la empresa, no pasarlo de un departamento a otro. Se comprueba contando también lo que queda pendiente después. Nunca se automatizan firmas, comprobaciones físicas, permisos ni decisiones entre versiones.
- **Firmas, requisito permanente en toda funcionalidad, actual o futura:** una firma solo acredita lo que tenía delante quien firmó.
  - Cambiar productos, cantidades, documentos o resultados firmados exige otra firma, y se avisa **antes** del cambio. Lo interno conserva la firma.
  - Lo firmado y registrado no se modifica nunca: las correcciones se guardan aparte y el original sigue en el historial.
  - Se usa siempre `src/features/common/signing.ts` y `src/components/demo/Signing.tsx`. No se guarda una firma por otro camino. Ver «Norma de firmas» en `GESTIO_PROYECTO.md`.
- Ejecuta `npm test` completo antes de cerrar una fase o publicar. No borres ni rebajes pruebas para que pasen (`tests/README.md`).
- Comprueba que `npm run build` termina bien antes de subir cualquier commit, también los intermedios: cada subida lanza un despliegue en Vercel y un fallo avisa por correo al propietario.

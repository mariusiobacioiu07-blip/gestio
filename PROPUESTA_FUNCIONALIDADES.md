# Propuesta: las 18 funcionalidades con el enfoque logístico

> **Pendiente de aprobación del propietario (23-12-2026).** No se ha cambiado, agrupado ni eliminado nada: la web y el
> catálogo siguen con las 18. El repositorio es público: no escribir aquí datos de clientes.

## Conclusión

1. **Falta lo más urgente:** el documento de control digital (DeCA). No está entre las 18.
2. **Fotografías, Firmas, Notificaciones y Formularios** no son módulos: son capacidades de los demás. Dos ya
   funcionan así en Entregas y Recogidas.
3. **Devoluciones** está casi cubierta entre Entregas (rechazos) y Recogidas. Mantenerla aparte duplicaría datos.
4. Sobran módulos pequeños: Combustible, Gastos y Vehículos tratan de lo mismo, el coste y el estado de la flota.
5. Quedarían **12 módulos y 4 capacidades transversales**, en lugar de 18 piezas del mismo nivel.

Qué es cada cosa: lo marcado **[hecho]** está comprobado en el código o en la fuente citada; lo marcado **[criterio]** es una
valoración sin datos de clientes. **No se ha entrevistado a ninguna empresa de transporte**, así que el orden de
prioridad es una hipótesis. En las tablas, lo que dice que algo ya existe es un hecho; el resto es criterio.

## Lo que falta y es obligatorio: documento de control (DeCA)

- **[hecho]** La Ley 9/2025, disposición transitoria octava, obliga a que el documento de control del transporte público
  de mercancías sea digital a los diez meses de su entrada en vigor. Las fuentes consultadas sitúan esa fecha en el
  5-10-2026: ya ha pasado. Las características técnicas están en la
  [Resolución de 5 de junio de 2026](https://www.boe.es/buscar/pdf/2026/BOE-A-2026-12784-consolidado.pdf).
- **[hecho]** Exige un PDF generado desde los datos (no vale un escaneo), creado antes de salir, con código QR y una dirección
  propia que lo descargue sin contraseña, y conservarlo al menos un año. La firma no es obligatoria. El repositorio
  no necesita comunicación previa.
- **Sin confirmar:** las excepciones (mudanzas, vehículos ligeros, paquetería de pocos bultos, transporte privado complementario).
  Las fuentes secundarias no coinciden. Hay que leer la Orden FOM/2861/2012 consolidada y consultar a un profesional.
- **[criterio]** Es la mejor razón para que un transportista pruebe Gestio, y Entregas ya tiene parte de los datos.
  **No se puede ofrecer en modo demostración como si fuera válido:** necesita servidor, repositorio y conservación.

## Las 18, una a una

| # | Funcionalidad | Propuesta | Por qué |
|---|---|---|---|
| 1 | Entregas | **Conservar** | Centro del producto. Demostración aprobada |
| 2 | Recogidas | **Conservar y ampliar** | Añadir envases y palés retornables con saldo por cliente |
| 3 | Incidencias | **Conservar** | Hoy se abren desde Entregas y Recogidas, pero no hay un sitio común para seguirlas |
| 4 | Documentación | **Ampliar** | Documento de control, carta de porte y caducidades de conductores y vehículos |
| 5 | Gestión de almacén | **Ampliar, por partes** | Primero control de carga del vehículo. Las existencias completas son otro producto y compiten con programas asentados |
| 6 | Informes y estadísticas | **Conservar, más tarde** | Sin datos reales no aporta nada |
| 7 | Devoluciones | **Agrupar en Recogidas** | El rechazo en la entrega y la recogida posterior ya existen; falta unirlos en una sola vista |
| 8 | Fotografías | **Capacidad transversal** | Ya funciona dentro de Entregas y Recogidas |
| 9 | Gestión de rutas | **Ampliar** | Citas y franjas horarias. Calcular la ruta óptima exige mapas de pago: decidir aparte |
| 10 | Trabajadores | **Ampliar a «Personas y transportistas»** | Altas, permisos, documentos y empresas subcontratadas con su propio acceso |
| 11 | Vehículos | **Ampliar** | Mantenimiento, revisiones y avisos por fecha o kilómetros |
| 12 | Combustible | **Agrupar en Vehículos** | Es un coste del vehículo |
| 13 | Gastos | **Agrupar en Vehículos («Flota y costes»)** | Peajes, dietas y gasoil se justifican igual: foto e importe |
| 14 | Firmas | **Capacidad transversal** | Ya funciona dentro de Entregas y Recogidas |
| 15 | Notificaciones | **Capacidad transversal** | Un aviso siempre es de algo: una entrega, una caducidad… |
| 16 | Automatizaciones | **Conservar** | Ya hay reglas en los dos módulos; falta un sitio común |
| 17 | Formularios personalizados | **Capacidad transversal** | Los campos propios ya existen en pruebas y condiciones |
| 18 | Integraciones | **Conservar, al final** | Depende de qué programas usen los clientes reales |

## Los seis temas que pediste estudiar

| Tema | Dónde | Valoración |
|---|---|---|
| Control de carga del vehículo | Primera parte de Gestión de almacén | **Prioritario.** Evita salir sin un bulto. Usa las comprobaciones y el escáner que ya existen |
| Palés y envases retornables | Ampliar Recogidas | **Prioritario para distribución de bebidas y palés.** Recogerlos por cantidad ya se puede; falta el saldo por cliente |
| Mantenimiento de vehículos | Ampliar Vehículos | Útil, pero no diferencia: lo ofrecen muchos programas de flota |
| Caducidades y documentación | Ampliar Documentación | **Buena relación entre esfuerzo y utilidad:** ITV, seguros, carnés, tarjeta de transporte. Fechas y avisos |
| Comunicación oficina–conductor | Capacidad transversal | **No hacer un chat general.** WhatsApp ya lo cubre. Sí mensajes ligados a una operación, como las autorizaciones de Recogidas |
| Seguimiento para clientes | **Módulo nuevo** | Útil para última milla y terceros: enlace con estado y justificante, sin posición en tiempo real al principio (coste y privacidad de los conductores) |

## Cómo quedaría

**Módulos (12):** Entregas · Recogidas y devoluciones · Incidencias · Documentación y documento de control · Almacén y carga ·
Rutas y citas · Personas y transportistas · Flota y costes · Seguimiento para clientes · Informes · Automatizaciones · Integraciones.

**Capacidades transversales (4):** fotografías, firmas, notificaciones y mensajes, campos y formularios propios. Se configuran una vez en el
catálogo central y las usan todos los módulos. No se venderían ni activarían por separado.

## Orden recomendado

1. Documentación, empezando por el documento de control y las caducidades.
2. Control de carga del vehículo.
3. Saldo de envases y palés.
4. Personas y transportistas; Flota y costes.
5. Seguimiento para clientes.

**Antes de desarrollar nada:** enseñar la demostración a entre 5 y 10 empresas (al menos dos autónomos, una distribuidora con envases
y una con subcontratas) y preguntar cómo emiten hoy el documento de control y qué pagarían. Es más barato que construir otro módulo.

## Qué cambiaría si se aprueba

- Portada, catálogo, ayuda y chat pasarían de 18 a 12 módulos y 4 capacidades.
- La configuración guardada no cambia: ninguna de las piezas agrupadas se puede activar hoy.
- Recogidas cambiaría de nombre, no de funcionamiento.

## Decisiones que necesita el propietario

1. ¿Se aprueba el paso a 12 módulos y 4 capacidades?
2. ¿Documentación, con el documento de control, es la siguiente funcionalidad?
3. ¿Se mantiene fuera el control completo de existencias?

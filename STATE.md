# ShopFlow — STATE

> Update this file at the end of every working session so the next session resumes instead of restarting.

## 🚦 CONTINUA AQUI — 2026-12-10 (PORTAL DEL TÉCNICO — v58)

**QUÉ ES:** Michael (TEC-1) y Solimar (TEC-2) trabajan carros que Roberto les pasa. `tecnico.html#<token>` = su app
en el iPad: SOLO las órdenes abiertas que se les asignan (cliente, tel, carro, VIN, queja, trabajos, `techNotes`),
estado (camino/trabajando/terminado), reloj, hallazgos, hasta 10 fotos, recomendaciones, y "tu parte (estimado)" +
semana/mes. Nunca precios de la orden, ni otros clientes, ni borrar.
**NUBE:** `supabase/tecnicos.sql` (idempotente). El técnico NO tiene cuenta: token de 128 bits y 2 puertas
security definer (`tec_listar`, `tec_reportar`, allowlist + topes). El dueño publica SOLO por `tec_publicar(lista, resumen)`
(allowlist de campos, reconciliación: lo que no viene se retira, limpia el reporte al cambiar de técnico o reabrir,
advisory lock). `authenticated` solo puede `select` y `update(aplicado_at)` en `tec_trabajos`.
**APP:** Ajustes → Técnicos → 📲 (crea/rota el acceso, publica, enseña "Mandar por WhatsApp" con un 2do toque: iOS
bloquea compartir después de un await) y 🚫. `tecPull` baja el reporte a `o.tecReporte` + fotos a `o.fotos`
(dedupe `o.tecFotosK`), acuse `aplicado_at` solo después de `saveDB()` bueno (si falla se deshace en memoria).
"+ A la orden" pasa una recomendación a `o.denegados` con el precio que pone Roberto. Parte del técnico =
(total/1.115 − costo de piezas) × com% (regla 80/20, piezas al costo). La tarjeta de técnicos del P&L usa la misma
`tecParte()` desde v58 (antes era total/1.115 × com%, sin restar piezas).
**AVISO:** `Desktop/HQ/Jarvis/tec_avisos.js` (lee por CDP con la sesión de la pestaña ShopFlow) + `jarvis.py vigia`.
**SW:** `tecnico.html` va siempre a la red (`no-store`); antes se guardaba como `./index.html`.
**CODEX (2 pasadas, 25 + 11):** arreglados los reales. **Aceptado:** token recordado en el iPad (iPad compartido =
entra el último), 2 iPads del mismo técnico pisan el reporte (no hay `reporte_rev`), textos libres pueden llevar un
precio si Roberto lo escribe ahí, portal sin modo offline, una foto que el técnico quita no se borra de la orden,
mismo origen que la app del dueño (no abrir el portal en el iPad del taller).
**PRUEBAS:** sin nube real todavía (falta correr el SQL): portal con RPC simulado (iPad/cel, carrera de envíos), dueño
con cliente simulado (publica sin precios, retira, baja sin duplicar, deshace si no guarda). Suite completa verde.

## 🚦 CONTINUA AQUI — 2026-11-27 (ESTIMADOS — v52)

**✅ EN VIVO Y VERIFICADO CONTRA EL SERVIDOR:** `main` 9ffb765, GitHub Pages sirve **v52** (`sw.js` shopflow-v52),
`live == repo`. `test/estimados.js` **49/49 contra el sitio en vivo**; suite completa 55 archivos verde en local.

**QUE ES:** seccion **Estimados** (tarjeta roja en el home). Pedido de Roberto tras el Corolla de Jose: *un estimado NO
es una orden de reparacion*. Cliente, vehiculo (VIN, millaje), "lo que encontramos", trabajos con mano de obra +
piezas, total con IVU al momento, diagnostico pagado que se acredita, **PDF** con el formato que aprobo Roberto
(negro + raya roja, tabla MO/piezas/total), y **"Cliente aprobo: abrir orden"** que llena el asistente de RO con
SOLO los trabajos marcados ✓.

**REGLAS DEL DISENO (no romper):**
- `DB.estimados` aparte: no cuenta en ventas ni "por cobrar". Viaja en `COLS_SYNC` (gana el `_editedAt` mas nuevo).
- Nunca se borra: `estado` abierto / convertido / descartado (si se borrara, la nube lo resucita).
- El estimado pasa a `convertido` **cuando la RO se GUARDA** (`upsertRO` -> `estMarcarConvertido`), no al abrir el
  asistente; `roId` = numero FINAL. Salirse del asistente lo deja pendiente.
- ids `EST-<base36 tiempo><seq><rand>` (unicos entre equipos); `num` es solo la etiqueta visible ("Estimado #3").
- Guardado inmediato en cada tecla (sin debounce: el iPad mata timers). `estCur()` re-engancha `EST` tras un sync.

**CODEX (2 pasadas):** arreglados convertido-antes-de-guardar, ids que chocaban, EST obsoleto tras sync, guardado
perdido al salir, coma decimal/negativos, ids en onclick sin sanear, datos largos en el PDF, rerender tras sync.
**Aceptado/pendiente:** `saveDB()` falso no avisa en estimados; `num` puede repetirse entre 2 equipos (cosmetico);
un bloque de texto > 1 pagina se sale del PDF; reabrir uno convertido permite otra orden (avisa antes).

## 🚦 CONTINUA AQUI — 2026-09-05 (batch 36: EL RESPALDO YA NO MIENTE — v40)

**✅ EN VIVO Y VERIFICADO CONTRA EL SERVIDOR** (no contra el disco): commit `8c5c899` en `main`,
`robert30z.github.io/ShopFlow` sirve **v40** y `sw.js` **shopflow-v40**, `live == repo` (solo
difieren los finales de linea, que los pone git al sacar el archivo). Las **14 pruebas nuevas
corridas CONTRA EL SITIO EN VIVO: 14/14**. Captura del aviso mirada: sale la banda roja con
"Hace 43 dias que no sube nada a GitHub" y "2 ordenes en riesgo".

👁️ **Visto de paso, NO es de este cambio y NO se toco:** la ficha **Garage** del home sale con el
cuadro del icono **vacio** — la clase es `ti ti-building-garage` y esa glifa no existe en la
version de Tabler que carga el CDN (todos los demas iconos pintan bien, asi que no es carga).
Es cosmetico y esta en la pantalla que el ensena para vender ShopFlow.

**LO QUE SE ARREGLO: los 43 dias de silencio del 24-jul al 04-sep.** El aviso del home estuvo
VERDE todo ese tiempo mientras NADA subia a GitHub. La causa raiz, encontrada en el codigo:

1. 🔴 **`gitOk` miraba `_bkLastErr`, una bandera EN MEMORIA que se borra en cada recarga.**
   Con el respaldo configurado y sin error *todavia en esa sesion*, la app se pintaba verde.
   `last` (la fecha del ultimo respaldo que SI subio) se calculaba en `protectState` y **no la
   miraba nadie**. Es el fallo #4 del 24-jul otra vez, una capa mas arriba: la app decia
   "configurado" y no le preguntaba a la nube.
2. 🔴 **El respaldo colgaba SOLO de un `setTimeout` de 45s que nace al guardar.** En el iPad la
   app se cierra antes de que dispare y el temporizador se muere con ella: ese trabajo no sube
   nunca y **nada lo reintentaba**.
3. 🔴 **No habia recuperacion al arrancar.** Una subida perdida quedaba perdida para siempre.

**EL ARREGLO (todo en `index.html`):**
- `backupPendiente()` — UNA sola definicion de "hay trabajo sin subir": compara `DB._rev` (el
  contador de escrituras del equipo, que sube `saveDB`) contra `DB.settings.backup.rev` (la
  revision que de verdad quedo arriba). La usan el aviso del home, Ajustes y el reintento.
- `backupHoras()` — edad del ultimo respaldo bueno. Sin fecha, fecha rota **o fecha en el
  futuro** = infinito.
- El aviso del home ahora **dice cuanto lleva sin subir** ("Hace 43 dias que no sube nada a
  GitHub") en vez de callarse.
- `flushCloudBackup()` enganchado en **tres sitios**: al abrir la app (4s), al esconder la
  pantalla y en `pagehide`. Debounce de 45s → **10s**.
- La revision se anota **al ARMAR el envio**, no al confirmar: si guarda mientras el PUT viaja,
  ese cambio sigue contando como pendiente.

**Prueba: `test/respaldo-no-miente.js` (14 checks, NUEVO).** Suite completa **48 archivos /
893 checks**. Mutacion: se le devolvio el bug viejo a `gitOk` (4 fallos) y se movio la revision
al confirmar (1 fallo) — la prueba caza las dos.

⚠️ **`test/photos-cloud.js` falla** ("Failed to fetch"). **Ya fallaba ANTES de este cambio**
(comprobado corriendolo contra el `index.html` de HEAD): necesita un Supabase vivo y el proyecto
lleva pausado desde julio. No es regresion.

**REVISORES (regla de Roberto):**
- **Codex: 4 hallazgos, 3 reales y arreglados** — (a) fecha del ultimo respaldo **en el futuro**
  (reloj adelantado) daba edad negativa, no pasaba la holgura y el aviso volvia a quedarse verde;
  (b) `flushCloudBackup` limpiaba el temporizador y `cloudBackup` salia de una por `_cbBusy`, o
  sea **se comia el reintento**; (c) `_cbBusy` no caducaba: una subida colgada por iOS trancaba
  el respaldo **para siempre**. El 4to (que `restoreFromCloud` no anota `rev`) se verifico y
  **NO es defecto**: restaurar normaliza y mueve fotos, asi que lo local ya no es igual a lo de
  la nube y volver a subirlo es lo correcto.
- **opencode: 5 hallazgos, 1 real y arreglado** — `_cbRevEnviada` era **global**: con `cbOcupado`
  caducando a los 60s, dos subidas pueden solaparse en red lenta, la segunda le pisaba el numero
  a la primera y **la primera marcaba como respaldado trabajo que no subio**. Ahora es local por
  subida. De los otros 4: el de `keepalive` en `pagehide` es real pero **no aplica** (el limite de
  64KB de keepalive es mucho menor que este respaldo, asi que ponerlo lo romperia mas); la
  holgura de 30 min es **deliberada** (en el taller la senal se cae y un aviso que grita cada
  2 minutos se aprende a ignorar); los otros dos son humo.

### ⏭ LO QUE FALTA, Y ES DE ROBERTO
1. 📲 **Abrir ShopFlow en el iPad y en el iPhone y recargar DOS veces** (Ajustes → Version de la
   app tiene que decir **v40**). A los 4 segundos de abrir, la app intenta subir sola todo lo que
   lleva sin respaldar.
2. 👀 **Mirar el aviso del home.** Si sale rojo diciendo un error HTTP, el token del equipo esta
   vencido o el repo cambio: hay que volver a poner repo y token en Ajustes → Respaldo.
   **Si el aviso desaparece, el respaldo subio y ya hay copia fuera del equipo.**
3. 🔑 Rotar el PAT de Supabase y cambiar la contrasena (pendiente desde el 26-jul).
4. 📄 Correr `supabase/aprobaciones.sql` en el SQL Editor.
5. ⏳ Despausar el proyecto de Supabase antes de finales de octubre (a los 90 dias pausado se
   puede borrar). Vacio no se pierde data, pero habria que rehacer proyecto y claves.

⚠️ **LO QUE ESTE ARREGLO NO HACE:** no puedo ver el iPad desde aqui. Si en ese equipo el repo y
el token **nunca estuvieron puestos**, la app va a avisar en rojo pero no va a subir nada hasta
que se configuren. El arreglo garantiza que **deje de mentir**, no que el token sea valido.

---

## 🚦 (antes) CONTINUA AQUI — 2026-08-22 (batch 35: FICHAS TOCABLES + LETRAS GRANDES CERRADO)

**EN VIVO (v39).** El batch 34 salio antes hoy como v38 con el visto bueno de Roberto.

**BATCH 35 - dos cosas que Roberto pidio juntas:**

1. **Las fichas del home se tocan y te llevan** ("x cobrar hoy taller... los pueda tocar y me
   lleven a donde es"): Hoy -> Historial, Taller -> Garage, x Cobrar -> Ordenes, Ordenes ->
   Ordenes. El grid paso de `sg sg4` (4 columnas) a `sg` (2 columnas, igual que Acciones
   rapidas): blancos mas grandes para el dedo y la fila deja de cortarse por la derecha con
   letras grandes. Los valores se actualizan in-place (`textContent` sobre h-hoy/h-taller/
   h-cobrar/h-ords), asi que los onclick persisten entre renders.
2. **Bug LETRAS GRANDES CERRADO** (abierto el 12-ago). Causa raiz confirmada: `.pan`
   reservaba `padding-bottom:80px` fijo pero la barra `.act` crece con el escalado del
   sistema -> tapaba el final del panel a 1.6x/2x. Arreglo: ResizeObserver mide `#ro-nav`
   de verdad y ajusta el padding de los paneles del wizard. Endurecido tras revision de
   Codex: scoped a `#ro-panes-wrap .pan` y guard `h>0` para que la barra escondida no pise
   nada. Ademas `.tb` gano `flex-wrap:wrap;row-gap:8px`: logo y fecha ya no chocan a texto
   grande en ninguna de las 12 barras.
3. De paso hoy: APP_V/CACHE_V desfasados (v33 vs v37) encontrados por version.js y
   arreglados; un push desde worktree habia partido main en dos -> rebase con resolucion v38.

Prueba: `test/fichas-tocables.js` (7 checks, NUEVO) + `letras-grandes.js` ahora 5/5 verde +
suite completa **47 archivos / 0 fallos**. Codex reviso el diff: 2 hallazgos verificados,
1 real (el stomp global del observer) endurecido, 1 seguro (.tb wrap) documentado.

⚠️ **PENDIENTE QUE ROBERTO CONFIRME EN LA TABLET**: que las fichas se sientan bien en 2x2
(antes eran 4 en fila) y que con SUS letras grandes llegue al final de cada pantalla.
Si prefiere 4 en fila a tamano normal, se hace auto-fit con umbral.

---

## 🚦 (antes) CONTINUA AQUI — 2026-08-12 (batch 34: INSPECCION PRE-COMPRA)

**(HISTORICO - SALIO EN VIVO COMO v38 EL 2026-08-22.)**

**BATCH 34 — MODO INSPECCION PRE-COMPRA.** Lo pidio el dia que le llego el scanner Launch.
El DVI estaba hecho para un carro que YA es del cliente: sus terminos hablan de garantia de
piezas, denegados y vehiculos no reclamados, y su pie dice "inspeccion visual de cortesia".
Nada de eso aplica cuando alguien PAGA desde $80 por que le revisen un carro AJENO antes de
comprarlo. Mandarle ese papel es documentar el trabajo con el documento equivocado.

Lo nuevo (todo dentro de `index.html`, reusa la inspeccion multipuntos y las fotos que ya habia):
- `DISC_PC` terminos propios de pre-compra (alcance, lo que no cubre, que NO es revision legal
  ni de historial, y que la decision es del comprador). Sin "certificado" ni "licenciado".
- `PC_VER` los 3 veredictos, definidos UNA vez para pantalla, PDF y WhatsApp.
- `pcCard()` / `pcMath()` la tarjeta arriba del paso de inspeccion, con la resta en vivo:
  **precio del vendedor menos lo que necesita = precio a conversar.** Ese numero ES el producto.
- `preCompraPDF()` reporte propio, veredicto y numero ARRIBA, terminos en su propia pagina.
- `waPreCompra()` el mensaje en su voz (abre "Saludos!!", cierra "Quedo al pendiente 🏁").
- Una pre-compra **NO ofrece el boton de DVI** y una orden normal **no ofrece el de pre-compra**.

Prueba: `test/pre-compra.js` (46 checks). Sin regresiones en las 8 suites que corri.

🔴 **BUG ABIERTO, SEPARADO DE ESTO — LETRAS GRANDES** (`test/letras-grandes.js`, lo reporto el
12-ago). A 2x de tamano de letra: **el logo choca con la fecha en la barra de arriba**
(holgura -89px a 1x, **0px a 2x**) y **la fila de numeros del home se corta por la derecha**.
Lo que el midio como "no llego abajo" NO se reprodujo: el scroll llega al final en los dos
tamanos (`cortado:-34`). **Falta que el diga en cual pantalla le pasa.**
📌 Metodo: el escalado de Android NO cambia el font-size raiz, MULTIPLICA el ya calculado y deja
los padding en px. Subir `html{font-size}` no reproduce nada porque la app declara
`body{font-size:14px}`. Hay que recorrer el DOM y multiplicar cada font-size.

---

## 🚦 (anterior) cierre del 2026-07-29 (batches 25-33)

**Estado: TODO EN VIVO Y VERDE.** SW **v33**, suite **39 archivos / 753 checks / 0 fallos**
(local Y en vivo), `live == repo`. Working tree limpio y pusheado.

**🆕 BATCH 33 — BOTON "CERRAR EL DIA" (lo pidio EL).** No es un resumen bonito: es un chequeo
que lo PARA si algo quedo mal, y cada cosa que revisa salio de algo que le paso de verdad.
**El respaldo** (si no corrio hoy lo dice con las horas — el 26-jul estuvo DOS DIAS sin respaldo y
la app nunca se lo dijo) · **la caja POR METODO** para contar el bolsillo · **ordenes abiertas con
su numero** (dinero invisible: no cuentan en ninguna pantalla) · **carros sin entregar** · **lo que
le deben** · **seguimientos/resenas pendientes** (su hueco #1) · **citas de manana**.
Solo dice "todo quedo bien" si no hay nada critico. Queda anotado en la bitacora.
Prueba: `test/cerrar-el-dia.js` (23 checks).

**🆕 BATCHES 31-32 — AUDITORIAS INDEPENDIENTES CON CODEX (idea suya, y valieron).**
Roberto instalo el plugin de Codex (OpenAI) y lo puso a auditar el codigo que yo acababa de
escribir. **Encontro 9 defectos reales que a mi se me fueron**, auditando yo mismo toda la noche.
Los de dinero (batch 31):
1. 🐛 **Re-generar el PDF le cambiaba el dinero al cliente.** `reExportPDF` copiaba los campos
   A MANO y se le olvidaban `garantia`, `cortesia`, `descTipo`, `totalManual`: **una orden por
   garantia se reimprimia cobrando $111.50 en vez de $0.00**, y un descuento de $10 pasaba a 10%.
   Ahora copia la orden COMPLETA.
2. 🐛 **Reabrir una orden pagada y subirle el precio inventaba un cobro** ($111.50 -> $223
   aparecia cobrada $223). Ahora pregunta con los numeros; y si el total BAJA, registra devolucion.
3. 🐛 **El merge rompia "abonado = suma de pagos"** (`Math.max` resucitaba dinero devuelto).
4. 🐛 **Borrar una orden cobrada** se llevaba la caja del dia sin avisar.
5. 🐛 **El descuento porcentual no tenia tope** (200% => total de -$111.50).
Los de datos (batch 32):
6. 🚨 **DISCO CORRUPTO = LA APP ARRANCABA VACIA.** Si `JSON.parse(sf_v1)` fallaba, el catch
   normalizaba un DB vacio y seguia como taller nuevo; el primer guardado consolidaba la perdida y
   el guard no protestaba porque su censo tambien estaba vacio. **Es la forma exacta del desastre
   del 26-jul.** Ahora: el texto danado se guarda aparte, `saveDB` RECHAZA escribir, y le dice que
   restaure.
7. 🚨 **Foto fantasma en modo privado:** `photoPut().catch(()=>{})` se tragaba el error, la
   orden guardaba la referencia y los bytes nunca existian. Ahora avisa y lo anota.
Prueba: `test/hallazgos-codex.js` (24 checks).
💡 **LECCION:** mis pruebas heredaron mi punto ciego — `precio-final.js` probaba `exportPDF()`
directo y **nunca `reExportPDF()`, que es el boton que el toca**. Una segunda opinion independiente
encuentra lo que uno no puede ver de su propio trabajo. **Vale la pena correr Codex en cada batch.**

⏭ **PENDIENTES DE LA AUDITORIA DE CODEX (verificados como reales, todavia SIN arreglar):**
- Dos equipos sin sincronizar pueden crear **el mismo numero de RO** y el merge se come uno de los
  dos expedientes (ids correlativos usados como identidad).
- `syncPush` hace **escritura ciega** sin control de version: una orden creada en un equipo puede
  desaparecer de la nube si el otro escribe despues.
- **Restaurar de la papelera** puede deshacerse si llega un pull con la papelera vieja.
- Una **firma se puede sustituir** sin romper el sello (`fpFactura` no incluye `sigData`).
- La **purga borra las fotos ANTES** de confirmar que el guardado funciono.
- La **bitacora "append-only" se poda** a los 4,000 eventos sin avisar.
- **Texto del cliente se concatena crudo en `innerHTML`** (nombre con `<img onerror=...>` ejecuta).

## 🚦 (historico) cierre del 2026-07-29 (batches 25-30)

**Estado: TODO EN VIVO Y VERDE.** SW **v30**, suite **37 archivos / 706 checks / 0 fallos**
(local Y contra el sitio en vivo), `live == repo` byte a byte. Working tree limpio y pusheado.

**🆕 BATCH 30 — LOS MENSAJES AL CLIENTE LE SEMBRABAN UNA DUDA QUE NO TENIA.**
🚨 **Lo cazo EL, y tenia toda la razon.** El seguimiento automatico decia *"Si nota algo raro,
aviseme"*, y el que le salio a una clienta decia *"¿como quedaste con el servicio? **Si algo no te
gusto** me avisas"* + *"**y si quedaste contenta**, nos ayudarias un monton..."*. Eso le siembra al
cliente la idea de que algo pudo salir mal justo cuando el trabajo quedo bien.
**Esa clienta ni contesto y no dejo resena.**
Sus palabras: *"yo nunca te he dicho algo asi a ti, dimelo en la cara ESTA PROHIBIDO, es una falta
de respeto, y todo lo que sea similar NO VA NUNCA"* · *"un error de dinero o lo que sea cuesta
reputacion tambien, y un cliente que deje un mal review es horrendo"*.
**La causa estaba DENTRO de la app** (`waFollowUp`), asi que le salia automatico a TODOS.
- Los **11 mensajes** que la app le manda al cliente reescritos en SU voz: abren `Saludos [Nombre]!!`
  y cierran `Quedo al pendiente` 🏁 (antes tenian un 👋 y una llave que no son suyos).
- El **seguimiento es ahora SU PROPIO TEXTO**, palabra por palabra: junta seguimiento y resena en un
  solo mensaje, que es como el lo hace.
- Matiz que EL marco: *"si todo quedo bien y esta satisfecho, me ayudaria un review"* **SI va**
  (enmarca en positivo). Lo prohibido es invitar a la queja.
⭐ **EL GUARDIAN: `test/mensajes-al-cliente.js`** renderiza CADA mensaje al cliente y falla si trae
frases que siembran duda, arrogancia, o basura tecnica. No puede volver a pasar en silencio.
🚨 **REGLA NUEVA SUYA, NO NEGOCIABLE:** *"cuando vayas a escribirle a un cliente directo espera
por mi aprobacion por favor"*. Ver memoria `feedback-aprobacion-mensajes-cliente`.

## 🚦 (historico) cierre del 2026-07-29 (batches 25-29)

**Estado: TODO EN VIVO Y VERDE.** SW **v28**, suite **36 archivos / 697 checks / 0 fallos**
(local Y contra el sitio en vivo), `live == repo` byte a byte. Working tree limpio y pusheado.

**🆕 BATCH 29 — PRECIO FINAL ACORDADO (lo pidio EL).** *"si ya le di precio al cliente me
gustaria poder poner el precio exacto que ya le di."* En el taller se cotiza redondo y con todo
incluido ("son $140"), no "$125.56 mas IVU". Campo nuevo en el estimado: **"Precio final acordado
con el cliente (todo incluido)"**. Ese numero ES el total, y de ahi se derivan subtotal
(total / 1.115) e IVU, para que la factura y la planilla sigan cuadrando.
⭐ **Lo que hace que no sea un parche:** fijar el total a mano rompe la factura si no se dice
nada, porque el cliente suma los renglones y le da otro numero. La diferencia sale como linea
**VISIBLE, "Ajuste acordado con el cliente"**, en las CINCO superficies: estimado, detalle del RO,
PDF, link de WhatsApp y CSV del contable. Renglones + ajuste + IVU = el precio prometido, al centavo.
**Precedencia probada:** garantia/cortesia > precio fijado > descuento (fijar el precio ignora el
descuento a proposito).
🔧 **Arreglo de fondo del mismo batch:** existian DOS matematicas del dinero (`calcEst` para
el asistente y `recalcROTotal` para la orden guardada) mas copias sueltas en el detalle, el PDF y el
link del cliente. **Ahora las cinco llaman a `dineroRO()`**, una sola definicion.
Prueba: `test/precio-final.js` (29 checks), con los bordes: vacio, cero, texto basura, negativo,
con descuento encima y con garantia encima.
⚠️ **1 fallo mio que la prueba cazo:** meti comillas simples dentro de una cadena de comillas
simples en el HTML del campo y **la app no arrancaba** (splash pegado). Se arreglo sacando el
`onclick` a una funcion (`limpiarPrecioFinal`). Verificar SIEMPRE con `node --check` sobre el script
extraido despues de tocar HTML dentro de strings de JS.

## 🚦 (historico) cierre del 2026-07-29 (batches 25-28)

**Estado: TODO EN VIVO Y VERDE.** SW **v27**, suite **35 archivos / 668 checks / 0 fallos**
(local Y contra el sitio en vivo), `live == repo` byte a byte. Working tree limpio y pusheado.

**🆕 BATCH 28 — LA CAJA SE DESCUADRABA CALLADA (2 bugs, de correr los EXTREMOS del dinero).**
1. 🐛 **Ya cobrada y despues sin cargo.** Pasa de verdad: cobras, y despues te enteras de que la
   pieza estaba en garantia. El total bajaba a $0 pero los $223 se quedaban en el libro de pagos
   ⇒ *"Cierre de hoy: Vendido $0.00 · Cobrado $223.00"*. Ninguna pantalla mentia por su cuenta y
   aun asi el dia no cuadraba — y ese dinero es del cliente. `conciliarSinCargo` avisa y registra
   una **DEVOLUCION** (renglon negativo): el cobro no se borra, se le pone su contrapartida.
2. 🐛 **Le pagan de mas y la app se lo tragaba.** `registrarPago` ya recortaba al balance y hasta
   guardaba el `vuelto`, pero **en pantalla no salia**: tecleabas $150 sobre $111.50 y contestaba
   "Recibido $111.50" sin mencionar los $38.50. Ahora: *"DEVUELVELE $38.50 de vuelto"*.
✅ Verificado sin bugs: una orden de 7 renglones con centavos y labor fraccionada cuadra en las 3
superficies (la suma de las lineas ES el subtotal del link del cliente, y +IVU es el total).
Prueba: `test/dinero-extremos.js` (17 checks).

**⏭ PEDIDO Y PENDIENTE (Roberto, 29-jul):** *"¿hay alguna manera de editar los precios finales?
si ya le di precio al cliente me gustaria poner el precio exacto que ya le di"*. Diseno pensado:
campo **"Precio final acordado (todo incluido)"** que fija `o.total`, y la diferencia sale como un
renglon visible **"Ajuste acordado con el cliente"** — asi la factura sigue cuadrando renglon por
renglon (si no, la suma de las lineas deja de dar el subtotal y se rompe lo que se acaba de
verificar). Tocar: `calcEst`, `recalcROTotal`, PDF, pagina del cliente, CSV.

## 🚦 (historico) cierre del 2026-07-28 (batches 25-27)

**Estado: TODO EN VIVO Y VERDE.** SW **v26**, suite **34 archivos / 651 checks / 0 fallos**
(local Y contra el sitio en vivo), `live == repo` byte a byte. Working tree limpio y pusheado.

**🆕 BATCH 27 — AVISO DE GARANTIA (se lo pidio EL) + 3 bugs mas.**
El aviso, en los dos momentos que sirven: **en el home** las que vencen en ≤60 dias con boton de
WhatsApp (mensaje de SERVICIO, no de alarma — no le siembra al cliente que la pieza va a fallar) ·
**al escribir el nombre en una orden nueva**, "este cliente tiene N piezas EN GARANTIA" con pieza,
carro, hasta cuando, orden e invoice (**este es el que ahorra plata**) · **seccion de Garantias en
la ficha del cliente** (vigentes arriba, vencidas abajo en gris — las vencidas explican por que
esta vez si se cobra).
Los 3 bugs, todos de la misma familia ("se descuenta en un camino y no se devuelve en el opuesto"):
1. 🐛 **Borrar una orden NO devolvia las piezas al estante.** Hermano mayor del bug del 27-jul.
   Orden al cliente equivocado, 4 bujias (10→6), la borras, y el estante se queda en 6 para siempre
   aunque las bujias nunca salieron de la gaveta. `deleteRO` devuelve, `restaurarDePapelera` vuelve
   a descontar, las dos anotadas en la bitacora.
2. 🐛 **Lo mismo en el CATALOGO** (Menu → servicio → Piezas): borrar no devolvia y **editar la
   cantidad no ajustaba nada** (de 1 a 3 descontaba 1 solo). Ahora los dos caminos usan
   `ajustarInventario`, una sola definicion.
3. 🐛 **El dialogo de cobro pedia el TOTAL cuando ya habia un abono.** Orden de $390.25 con $223
   abonados decia *"Deja como esta si pago todo ($390.25)"*. La caja NO se rompia (`recibeAhora`
   topa en el balance) pero **le habria cobrado $223 de mas a la clienta en la puerta**. Ahora los
   prompts ensenan "Ya abono / DEBE", proponen el BALANCE, y el aviso final dice lo que entro AHORA
   por ese metodo (decir "$390.25 por Cash" descuadra el cierre de caja).
Pruebas nuevas: `test/garantia-avisa.js` (22), `test/papelera-inventario.js` (17),
`test/pago-y-mas-trabajo.js` (29 — **el cliente paga y despues aprueba mas trabajo**, camino que
ningun test habia corrido; de ahi salio el bug 3).
⚠️ **2 de los 3 "fallos" iniciales de esa prueba eran de la PRUEBA, no de la app** (usaba un camino
que la interfaz no ofrece, y el guard bloqueo correctamente una manipulacion de factura sellada).
Separar siempre fallo-de-prueba de fallo-de-app antes de tocar codigo.

**🆕 BATCH 26 — GARANTIA (se lo pregunto EL, con una clienta real de hoy).** Le instalo una
bateria con **5 anos de garantia del fabricante pero A TRAVES DE EL** (el la compro y la revendio).
Pregunto dos cosas; las dos estaban rotas:
1. 🐛 *"¿puedo ver la informacion que entre en la pieza para reclamar la garantia?"* — el dato SI
   se guardaba (# invoice, suplidor, # parte, fecha), pero **el buscador NO llegaba a las piezas**:
   miraba cliente, RO, tablilla, VIN, marca/modelo, empresa, notas y queja. Buscar `ADV-789012`
   daba **CERO**. La garantia se reclama con ese numero. Ahora `textoBuscableRO` indexa nombre de
   pieza, # de parte, suplidor e invoice.
2. 🐛 *"¿como pongo en el invoice que fue una garantia?"* — **no se podia**. Solo existia "Cortesia
   del taller", que contablemente es otra cosa (buena voluntad vs costo de calidad, y la garantia
   muchas veces la repone el suplidor).
Lo construido: **garantia de la PIEZA** (meses 3m–10a + vencimiento calculado, en vivo en el
formulario, verde/gris en la lista, **impresa en la factura** con su invoice) · **orden por
GARANTIA** (casilla en el estimado, $0 sin IVU, amarrada a la orden original — el selector ofrece
las ordenes anteriores de ESE cliente, las de su carro primero — sellada en PDF, WhatsApp y pagina
del cliente) · **se excluye con cortesia** · **columna Garantia APARTE en el CSV del contable** +
tarjeta en KPIs. Fix de la CLASE: `sinCargo()`/`motivoSinCargo()` reemplazan los ~20 sitios que
preguntaban `o.cortesia` para poner el total en $0. De paso: la factura decia **"Part:" en ingles**.
Prueba: `test/garantia.js` (28 checks) — la venta de hoy y el reclamo 3 anos despues.

**🆕 BATCH 25 — EL CLIENTE QUE VUELVE: su historial se partia.** Salio de correr **DOS ordenes del
MISMO cliente** escribiendo el nombre como lo escribe un ser humano. La ficha se unia ignorando
mayusculas (`autoSaveCli`/`pickCli`) pero **el historial, el gasto acumulado, el contador de
ordenes y la "ultima visita" se buscaban con match EXACTO** (`o.cliente===c.nombre`):
- 2da visita tecleada "ramon figueroa" ⇒ la app decia **1 orden / $156 cuando habia gastado
  $311.09** en 2 visitas, y la 2da NO salia en su ficha.
- "Ultima visita" apuntaba a la vieja ⇒ el **win-back le mandaba "hace tiempo no cotejamos su
  vehiculo" por WhatsApp a un cliente que vino la semana pasada**.
- Con el acento caido ("Ramon" vs "Ramón") se creaba **una FICHA DUPLICADA**, con los carros y el
  telefono repartidos entre las dos.
Fix de la CLASE: `mismoCli`/`ordenesDeCli`, una sola definicion para las 4 pantallas.
**¿Y lo que ya quedo mal?** `fusionarClientesRepetidos` corre en cada carga (junto a `migrarPagos`
y `repararCitasPisadas`): se queda con la ficha mas vieja, une los carros sin duplicar tablilla,
rellena lo vacio, respeta el recordatorio mas adelantado, deja renglon en la bitacora. Idempotente
y conservadora (NO junta a "Ramón Figueroa Jr."). Prueba: `test/cliente-repetido.js` (18 checks),
que le pregunta lo MISMO a tres pantallas e **inyecta el estado ya danado en disco** para verificar
la reparacion tras recargar.

**LO QUE LE TOCA A ROBERTO — sin cambios, sigue igual que el cierre anterior** (ver la lista de
abajo): pegar `supabase/aprobaciones.sql`, recargar iPad+iPhone **2 veces (ahora a v33)**, **rotar
el PAT de Supabase** y sacar la API key de Anthropic.

**QUEDA EXPUESTO (nuevo de estos batches):**
- La fusion de fichas repetidas **se deshace si la nube trae la ficha borrada** (`mergeDB` conserva
  lo que solo existe de un lado, igual que la papelera): la proxima carga la vuelve a tragar, asi
  que el nunca ve dos, pero la fila fantasma puede seguir viajando entre equipos.
- ✅ RESUELTO en el batch 27: la garantia **ya avisa sola** (home + orden nueva + ficha del cliente).
- El aviso de garantia **vive dentro de la app**: si no la abre, no lo ve. No hay push ni correo.
- El SQL de aprobaciones **sigue sin correrse contra la base real** (falta el PAT).

## 🚦 (historico) cierre del 2026-07-28 (batches 18-24)

**🆕 BATCH 24 — LA CITA DE AMANDA SE REPARA SOLA.** Arreglar el merge (batch 23) evita que vuelva
a pasar pero **NO reparaba la cita que ya quedo mal** — Roberto abrio el iPad en v22 y la cita
seguia en la agenda con el carro ya trabajado y cobrado. **El la cazo, no yo: yo di el arreglo por
terminado.** El enlace sobrevivio del lado de la ORDEN (`o.citaId`); con eso se reconstruye.
`repararCitasPisadas` corre en cada carga (junto a `migrarPagos`): cada orden que nacio de una cita
cierra su cita. Idempotente, no toca citas que ninguna orden reclame, deja renglon en la bitacora.
**VERIFICADO CON SU RESPALDO REAL** en equipo limpio: la cita queda `completada` con `roId: RO-3`
y el home pasa de ensenarla a "Sin citas para hoy".

**🆕 BATCH 22 — LA VERSION SE VE EN PANTALLA (se lo pidio Roberto).** `APP_V` pegado a la fecha del
encabezado ("Julio 28 · v22") + tarjeta en Ajustes con la version que corre, la que esta guardada
en el equipo, de que equipo se trata y un veredicto ("Estas al dia" / "Falta una recarga"), mas un
boton **"Buscar actualizacion y recargar"** que le ahorra el "cierra la app dos veces".
`test/version.js` vigila que `APP_V` (index.html) y `CACHE_V` (sw.js) digan lo MISMO.

**🆕 BATCH 23 — LA NUBE ATRASADA PISABA LO FRESCO (13 listas) + EL CARRO NO SALIA DEL GARAGE.**
Los dos salieron de **auditar su RESPALDO REAL** (el lo pidio), no el codigo: su data contradecia
a su propia bitacora.
1. 🐛 `mergeDB` resolvia las ORDENES por "gana la edicion mas reciente" (arreglado el 27-jul) pero
   **las otras 13 listas seguian con la regla vieja: para un id presente en los dos lados LA NUBE
   GANABA SIEMPRE**. EVIDENCIA REAL: el 28-jul convirtio la cita de Amanda en orden a las 12:13 PM,
   la app la marco "completada" (quedo en la bitacora) y **el respaldo de las 12:58 la tenia otra
   vez "agendada"** — la nube la resucito. Con `inventario` eso = conteos de piezas mal sin que
   nadie se entere; con `gastos`, una correccion que se revierte sola.
   Fix: `COLS_SYNC` + huella por item en `censo()` + marca en `marcarEditadas()` + la misma
   resolucion por `_editedAt` de las ordenes. `papelera` se queda con la union (un borrado tiene
   que llegar a los demas equipos).
2. 🐛 **El carro se quedaba en el garage como EN TRABAJO para siempre** si la orden se cerraba con
   "Marcar pagado" (sacarlo vivia dentro de `cobrarYCerrar`). EVIDENCIA REAL: el Kia Soul de Amanda
   se cobro y sello 12:13 PM y a las 12:58 seguia `working`. Fix: `cerrarGarageDeRO` en los dos
   caminos. Prueba: `test/sync-no-pisa.js` (21 checks, reproduce el caso de Amanda).
3. 🧹 `smoke.js`: la prueba del VIN arrastraba el carro del paso anterior y fallaba 2 de 3 corridas
   contra el sitio en vivo. **Era la prueba, no la app** (`decodeVIN` solo rellena campos vacios a
   proposito). Limpia los campos antes de decodificar.

**✅ RESPALDO VERIFICADO DE PUNTA A PUNTA (28-jul tarde).** Roberto cerro una orden en casa de un
cliente y pidio confirmar el respaldo. Corrio 4 veces ese dia (ultimo 12:58 PM). Bajado por
`gh api`, **restaurado con `importBackup` en equipo limpio contra el sitio EN VIVO**: RO-3 Amanda
Ortiz ($372.02, 26 fotos, firmada) vuelve completa, cobro en el libro, **factura sellada e
`facturaIntacta`=true**. Sin secretos dentro. Las **fotos NO van en el respaldo de GitHub** (solo
la referencia a Supabase Storage) — bucket privado, **no verificable sin credencial**; lo confirmo
EL abriendo la orden en el iPhone. Eso ademas confirma que **el bug del 23-jul "el iPhone no baja
datos" esta RESUELTO**.

## 🚦 (historico) cierre previo del 2026-07-28 (batches 18-21)

**Estado: TODO EN VIVO Y VERDE.** SW **v23**, suite **30 archivos / 537 checks / 0 fallos** (local Y en vivo), `live == repo` byte a byte.
Working tree limpio y pusheado.

**🆕 BATCH 21 (28-jul, 2da auditoria del dia): LA CAJA NO CUADRABA.** 4 bugs, todos de dinero o
de cara al cliente, encontrados sondeando la app en el navegador en equipo limpio:
1. **La ORDEN RAPIDA DEL MENU cobraba sin dejar rastro** — `saveMO` la creaba 'pagada' pero nunca
   le decia nada al libro de pagos: "Cierre de hoy" mostraba **Vendido $111.50 y COBRADO $0**, y
   como ya estaba 'pagada' tampoco salia como deuda. Ese dinero no existia en NINGUNA pantalla de
   cobro. Ademas hardcodeaba "ATH Movil" ⇒ el desglose de la caja mentia en cada venta de mostrador.
2. **"Resumen del dia" (Historial) CONTRADECIA a "Cierre de hoy" (Finanzas)** — el mismo dia, con
   las mismas 2 ordenes: **"$112 / $223" contra "$100 / $123"**, y la verdad era **$211.50 / $123**.
   Historial sumaba el total de las pagadas ignorando la fecha real del cobro y los abonos.
   Ahora las dos llaman a `cobradoEnRango` (una sola definicion, no pueden volver a separarse).
3. **El "x Cobrar" de KPIs ignoraba los abonos** ($223 en vez de $123) — misma clase del bug del
   home arreglado el 27-jul; esa pantalla se habia quedado fuera. Ahora usa `porCobrarTotal`.
4. **"undefined" en pantalla y MANDADO AL CLIENTE** — `o.vehiculo` casi siempre existe como objeto,
   asi que el respaldo `'—'` nunca caia: sin ano se armaba "undefined Kia Forte". Salia en Ordenes,
   Historial (dia/todas/por cliente) y en el **WhatsApp al cliente**: *"Le toca el mantenimiento de
   undefined"*. Los 5 sitios pasan por `vehTxt`.
Prueba nueva: `test/caja-cuadra.js` (16 checks). ⭐ **Lo que mas rindio otra vez: preguntarle lo
MISMO a dos pantallas distintas y comparar** — los 3 primeros bugs salieron de ahi.

**LO QUE LE TOCA A ROBERTO (en orden):**
1. **Pegar `supabase/aprobaciones.sql`** en Supabase -> SQL Editor -> New query -> Run (una sola
   vez). Atajo desde la app: Ajustes -> "Aprobacion del cliente desde el link" -> **Copiar el SQL**,
   y despues **Probar la puerta**. SIN ese paso la app funciona exactamente igual que ayer (el
   boton del cliente abre WhatsApp); CON el paso, el cliente aprueba con un toque y entra solo.
2. Abrir la app en **iPad e iPhone y recargar 2 veces** (SW v23). Para confirmar que agarro:
   Ajustes -> **Version de la app** debe decir v22 y "Estas al dia" (o usar el boton nuevo
   "Buscar actualizacion y recargar"). La version tambien sale junto a la fecha del encabezado.
3. **Rotar el PAT de Supabase y cambiar la contrasena** (pendiente desde el 26-jul).
4. **API key de Anthropic** para que funcionen los botones AI: console.anthropic.com -> Billing
   (minimo $5) -> API keys -> Create key -> pegarla en Ajustes -> Inteligencia Artificial. La key
   vive SOLO en ese equipo (no viaja en respaldo ni sincronizacion): hay que pegarla en el iPad y
   en el iPhone por separado. ~2 centavos por uso.
4. Si quiere, revisar los precios del catalogo nuevo (Ajustes -> Catalogo de servicios): entraron
   los de su guia (aceite $100/$140, diagnostico $60, bateria $45, pre-compra $80, frenos $139).

**LO QUE SE HIZO (28-jul):** la **aprobacion remota del estimado** (el punto 1 de la lista de ayer)
+ **7 bugs** que salieron corriendo una orden de reparacion COMPLETA en un equipo limpio, tocando
la interfaz de verdad — no llamando funciones.

**QUEDA EXPUESTO (dicho de frente):**
- **El SQL de las aprobaciones NO se corrio contra la base de datos real** (no hay PAT: se pidio
  rotarlo). Se probaron los caminos de la app contra un cliente Supabase falso, con las dos
  respuestas (buena y mala) y el degradado a WhatsApp. La primera aprobacion de verdad hay que
  mirarla.
- El link `#s=` de una orden con 25 servicios pesa 3.2 KB; con ~40 reventaria wa.me.
- Los nombres de cliente se pintan crudos en varias pantallas (un `<` rompe el layout; no hay XSS
  explotable con un solo usuario, probado).
- Sin permisos/roles. IndexedDB no existe en navegacion privada.
- La sincronizacion entre dos equipos sigue probada sintetico, **no con dos aparatos en la mano**.
- El token del link vale para quien lo tenga (igual que cualquier link de firma): 128 bits al azar,
  vence a los 45 dias, y queda registrado nombre + IP + navegador de quien aprobo.

**LO SIGUIENTE QUE YO ATACARIA (en orden):**
1. Historial por vehiculo en pantalla + recordatorio de `nextDate` (ya se guarda, nadie lo persigue).
2. Video de 15 seg — DISENO CRITICO: **solo a Supabase Storage, nunca al respaldo GitHub**.
3. Escape general de texto del usuario en el HTML.
4. Editar jobs personalizados y promos.
5. Aviso cuando una aprobacion lleva 24h sin contestar.

**COMO SE AUDITA ESTO** (no negociable, ver memoria `feedback-auditoria-bulletproof`): una
auditoria que termina en "todo verde" sin un hallazgo, fallo. Sondear la app REAL en el navegador,
no releer lo ya arreglado. Ejes: datos en vuelo · que los numeros cuadren entre pantallas · probar
el camino de recuperacion con el archivo de verdad · arreglar la CLASE, no la instancia · una
prueba por bug · reportar honesto lo que NO se reviso.
⭐ **Lo que mas rindio el 28-jul: correr una orden COMPLETA como la corre el** (equipo limpio,
clicks reales, de la cita al cobro). Los 7 bugs salieron de ahi o de tirar del hilo de uno de ellos.

**Correr las pruebas:** `python -m http.server 8931` en la raiz del repo y `node <archivo>.js`
desde `test/`. Contra el sitio en vivo: `SHOPFLOW_URL="https://robert30z.github.io/ShopFlow/index.html" node smoke.js`.
La mas completa: `node orden-completa.js` (43 checks, la orden de punta a punta).
La de la caja: `node caja-cuadra.js` (16 checks, que las dos pantallas de cobro digan lo mismo).

## Last updated: 2026-07-29 (batches 25-30: mensajes al cliente en su voz + guardian; antes 25-29: cliente que vuelve, garantia+aviso, devolucion/vuelto, precio final acordado) (antes 25-27: el cliente que vuelve + garantia + aviso de garantia + 3 bugs de inventario/cobro)
## version visible, la nube ya no pisa lo fresco, respaldo verificado con orden real)

## 2026-07-28 (batch 20): EL AI PASA A CLAUDE OPUS 5 (SW v19)
`aiFetch` llamaba a `claude-opus-4-8`. Ahora **`claude-opus-5`**, con dos decisiones a proposito:
- **`thinking: {type:'disabled'}`** — en Opus 5 el razonamiento viene ENCENDIDO por defecto y
  comparte el techo de `max_tokens` con la respuesta. Los 4 sitios que llaman al AI usan techos de
  300 a 800 tokens (descripcion de trabajo, estimado de horas, diagnostico), asi que con el
  razonamiento puesto las contestaciones habrian salido CORTADAS a la mitad. Desactivarlo es
  valido al effort por defecto (`high`); a `xhigh`/`max` daria 400.
- **`system` corto en espanol de taller** — con el razonamiento apagado el modelo a veces deja
  etiquetas internas sueltas en el texto; esta linea lo evita y de paso fija la voz.
⚠️ **NO se pudo probar contra la API**: sin la API key de Roberto no hay a que llamar. La primera
vez que toque un boton AI hay que mirar que conteste bien.

## 2026-07-28 (batch 19): LA CITA NO SE PUEDE PERDER + EL DIA ES EL DE PR (SW v18, 482 checks)
6. 🐛 **Convertir una cita en orden la daba por atendida al INSTANTE.** `citaToRO` marcaba la
   cita "completada" al abrir el asistente, antes de que existiera ninguna orden: tocar el boton y
   salirse (o que iOS matara Safari a media orden) borraba la cita del dia sin dejar orden. El
   cliente llegaba a las 10:00 y en la app no habia rastro de el. Ahora se cierra cuando la orden
   EXISTE (`cerrarCitaDeRO` en `saveRO` y `saveOpenRO`), con bitacora y enlace `citaId`.
7. 🐛 **7 sitios seguian escribiendo el dia del calendario en UTC** — la misma clase del bug de
   los gastos del dia 1. En PR (UTC-4) desde las 8:00 PM ya es MANANA. La peor: `promoVigente`
   apagaba sola una promo el ultimo dia a las 8 de la noche. Tambien la fecha por defecto de las
   piezas y la de las ordenes a suplidores. Todo pasa por `localDateStr()`.
   Prueba `cita-y-fechas.js`: corre con el reloj en `America/Puerto_Rico` y **escanea el fuente**
   para que no vuelva a entrar una fecha UTC.
   ⚠️ `smoke.js` exigia el contrato viejo de las citas ("marked completada" al abrir): actualizado.

## 2026-07-28 (batch 18): APROBACION REMOTA DEL ESTIMADO + 5 bugs de la orden completa (SW v17)
**LO NUEVO — el cliente aprueba DESDE EL LINK y lo sella el SERVIDOR.** Era el punto 1 de la lista
de ayer y la ultima pieza de la proteccion legal: antes el boton "Aprobar" abria un WhatsApp y la
aprobacion se quedaba en el chat, con el taller escribiendo a mano una nota sobre si mismo.
- `supabase/aprobaciones.sql`: tabla + **dos** funciones publicas (`aprob_ver`, `aprob_registrar`),
  RLS que deja al anonimo SIN acceso a la tabla, freno de intentos por IP, y un **trigger que
  impide reescribir una aprobacion ya decidida** (ni el taller puede). Guarda hora del servidor,
  nombre, IP y navegador. ⚠️ **Falta correr el SQL** (no hay PAT; se pega desde Ajustes).
- App: `aprobTokenDe` (token de 128 bits que **se renueva si el presupuesto cambia** — aprobar $154
  no puede valer por $656), `aprobPublicar` (fire-and-forget: en iOS un `await` antes de abrir
  WhatsApp lo bloquea el navegador), `aprobPull` (baja las decisiones, idempotente, no avisa dos
  veces) enganchado a `syncPull` + canal realtime **aparte** (si la tabla no existe, la suscripcion
  falla sin llevarse por delante la sincronizacion del taller).
- Degradado: sin SQL, sin sesion o sin senal, el link va SIN token y el boton abre WhatsApp como
  siempre. La pagina del cliente **nunca le dice "aprobado" si no se registro**.
- La orden muestra "esperando la aprobacion", quien aprobo y desde donde, y avisa si el trabajo
  crecio despues. El rechazo sale en rojo.

**5 BUGS de correr una orden completa en equipo limpio (`test/orden-completa.js`, 43 checks):**
1. 🐛 **El catalogo de fabrica estaba en INGLES** ("Front Brake Service", "Battery Replacement")
   en una app en espanol para un taller en Bayamon: buscar "freno", "bateria", "alternador" o
   "goma" daba CERO resultados en las 10 categorias.
2. 🐛 **El buscador solo miraba la categoria ABIERTA** y sin resultados dejaba el area EN BLANCO,
   sin mensaje — parecia que la app se colgo. Ahora busca en todo el catalogo, dice de que
   categoria salio cada uno, **ignora acentos** (`norm()`, tambien en clientes, ordenes,
   inventario, flotas, promos y jobs) y ofrece anadirlo a mano cuando no hay nada.
3. 🐛 **El aceite cotizaba $45/$75 cuando su precio real es $100/$140** — cotizar por el catalogo
   era regalar la mitad del trabajo. Su propia guia (`HQ\Pit Stop\PRECIOS-LABOR.md`) ya avisaba de
   esto. Entraron tambien diagnostico $60, bateria $45, pre-compra $80, frenos $139.
4. 🐛 **Horas facturadas infladas por la cantidad.** La MISMA tarjeta de la orden decia "Mano de
   obra: 1h x $100 = $100.00" y debajo "FACTURADAS 2.00 h" (renglon "Amortiguador x2 · 1h"): la
   factura multiplica el PRECIO por la cantidad, nunca las horas. Su **$/hora salia a la MITAD** —
   el numero con el que decide si sube la tarifa o si un tecnico rinde. Una sola fuente:
   `_horasFactDe` (la usan la tarjeta de la orden, el $/hora y los asesores).
5. 🐛 **Cobrar mas que el balance se aceptaba callado.** $500 en una cuenta de $111.50 dejaba
   "Cobrado hoy" en $500 y el P&L en $111.50: la caja del dia no cerraba por $388.50 que nunca
   entraron, y un cero de mas al teclear bastaba. Ahora avisa, apunta el balance, y el vuelto queda
   anotado en el renglon (`p.vuelto`) y en la bitacora. El invariante vive en `registrarPago`, o
   sea que ningun camino puede volver a apuntar de mas.

## 2026-07-27 (batch 17): LA APP ABIERTA DOS VECES SE COMIA ORDENES (SW v16, 368 verdes)
Sonda creativa, escenarios que nadie habia probado. **Hallazgo grave:** la PWA instalada Y Safari
con ShopFlow abierto (o dos ventanas) se pisan. Pestana A crea una orden con firma y pago y
guarda (disco: 2 ordenes); pestana B, cargada antes, cambia el telefono en Ajustes y guarda =>
**disco con 1 orden, la de A desaparecida, sin aviso y con `saveDB` devolviendo exito**. El guard
no lo veia: compara contra su memoria, no contra el disco.
- **Fix:** `DB._rev` por escritura + `reconciliarDisco()` en `saveDB`: si el disco trae una
  revision que este contexto no escribio, se UNE con `mergeDB` (gana la edicion mas reciente,
  pagos y versiones se suman) y queda en la bitacora (`otra-pestana`).
- **Ajustes a tres bandas:** se parte de lo del disco y solo se pisa lo que ESTE contexto cambio
  desde que leyo. Sin eso, el ultimo en guardar borraba el ajuste del otro.
- **Trampa que cazo la prueba:** si la revision reconciliada no SUBE por encima de la del disco,
  la otra pestana cree que nadie escribio y vuelve a pisar (colision de numeros).
- Probado sin hallazgos: nombres/servicios con comillas, `< >`, emoji y HTML inyectado (5
  pantallas + detalle + PDF + link del cliente: aguanta todo, no ejecuta nada); orden con fecha
  futura por reloj mal puesto (P&L, CSV y cobro del dia siguen cuadrando entre si).

## 2026-07-27 (batch 16): LO QUE FALTABA + 3 bugs (SW v15, 359 verdes)
1. **LIBRO DE PAGOS** (`o.pagos[]`): `abonado` decia CUANTO pero nunca CUANDO ni COMO. "Cobrado
   hoy" contaba la orden entera el dia que se saldaba (abono del martes + resto del jueves = $88
   el jueves, $0 el martes) => imposible cuadrar caja o separar ATH de efectivo. Cada cobro deja
   renglon {fecha, monto, metodo, equipo}; el cierre del dia desglosa por metodo. Migracion
   automatica de lo viejo + backfill defensivo en `registrarPago` (una orden que llegue de un
   equipo con version vieja no pierde su abono al recalcular).
2. **APROBACION DEL ESTIMADO** (`o.aprob`): fecha, canal, monto y huella. Si el trabajo crece
   despues, la app avisa "aprobo $X, ahora $Y" en vez de asumir. La firma del papel cubre la
   inspeccion, no el precio final — este es el hueco legal que quedaba.
3. **AVISO "SU CARRO ESTA LISTO"** por WhatsApp (sale solo al marcar listo + boton en el garage).
4. **FOTOS POR PUNTO DE INSPECCION** (`o.inspFotos[item]`): la camara cambia de destino
   (`_camDest`), el DVI PDF trae "EVIDENCIA POR PUNTO REVISADO" con la foto pegada a su punto.
   **Clave:** las tuberias (migrar a IDB, subir a Storage, censo del guard) recorren TODAS las
   listas via `listasDeFotos(o)` — si no, habrian sido fotos de segunda, sin respaldo.
5. 🐛 **EL MERGE SE COMIA PLATA:** cobrar $50 en el iPad y $38 en el iPhone sobre la misma orden
   => el merge se quedaba con UNA version entera y **un cobro desaparecia**. Igual con las
   versiones congeladas de una factura reabierta. `unirAppendOnly` une por id. Por esto `abonado`
   SALIO de la huella de la factura (`fpFactura`): un pago que llega de otro equipo cambiaria la
   huella y bloquearia la app por un cambio legitimo. Las selladas de antes se validan con
   `fpFacturaLegacy`.
6. 🐛 **EL INVENTARIO MENTIA:** se descontaba al agregar pero no se devolvia al borrar ni se
   ajustaba al cambiar cantidad (`ajustarInventario`).
7. 🐛 **IVU FANTASMA:** todo ingreso manual se reportaba con IVU incluido ($200 en efectivo =>
   $20.63 a la planilla que nunca cobro). Ahora se pregunta (`sinIVU`).

## Last updated antes: 2026-07-27 (batch 15: auditoria parte 3 - el boton Restaurar estaba roto)

## 2026-07-27 (batch 15): AUDITORIA PARTE 3 - 4 bugs (SW v14, 317 pruebas verdes, live==repo)
Eje 3 del estandar (*probar el camino de recuperacion con el archivo de verdad*) + la superficie
que ve el CLIENTE.

1. **"Restaurar desde la nube" no restauraba.** `importBackup` se blindo el 26-jul; su hermana
   `restoreFromCloud` -- el boton que usaria si PIERDE el equipo -- quedo cruda. Medido: respaldo
   de antes del 24-jul (fotos base64 inline, **5.15 MB**) => todo a localStorage => "ALMACENAMIENTO
   LLENO", en disco **641 bytes**, y la app decia igual **"Datos restaurados desde la nube ✓"**.
   Ahora migra fotos a IndexedDB antes de guardar (5.15MB -> 2.2KB), sube las que falten, y no
   avisa de exito si el guardado fallo.
2. **Sin normalizar, restaurar dejaba la app inservible:** una lista corrompida en el respaldo =>
   excepciones en home, clientes, finanzas, garage y citas *justo despues de recuperar*. Fix de
   clase: **`normalizarDB(db)` para las TRES puertas** (loadDB, importBackup, restoreFromCloud).
3. **Contadores a 0 al importar/restaurar** => con RO-7 en el respaldo la proxima orden seria RO-1
   y **pisaria una existente** (`upsertRO` une por id). Ahora `_maxIdNum` los deriva del id mas
   alto, papelera incluida.
4. **La pagina del cliente (link `#s=`) no cuadraba.** Los renglones traian solo el precio base:
   "Frenos delanteros $139" con "TOTAL $407.53" abajo y **sin linea de IVU en ningun sitio** = se
   lee como cobro escondido. Y los recomendados salian todos como la palabra "Recomendado"
   (leia `d.n`; el campo real es `d.nombre`). Ahora renglon = servicio+labor+piezas y van aparte
   subtotal, descuento e IVU; los "revisar" automaticos sin confirmar no se le mandan.

**Verificacion con datos REALES:** su respaldo de la nube de hoy (23.5 KB, commit `bb6fe94`
27-jul 19:06) restaura completo -- RO-2 Migdalia $88.20 **sellada**, 35 fotos como referencia con
ruta de Storage, firma, 35 puntos de inspeccion, 4 denegados, garage `ready`, proxima orden RO-3,
23 KB en localStorage, las 8 pantallas renderizan, factura cuadra (88.88 - 9.78 desc + 9.10 IVU =
88.20). Supabase REST/auth 200, los 4 CDN 200.

**Pruebas nuevas:** `test/restaurar-nube.js` (14), `test/pagina-cliente.js` (13).
**Suite: 17 archivos, 317 verdes, 0 fallos**, local y en vivo.

## Last updated antes: 2026-07-27 (batch 14: auditoria parte 2 - dinero entre pantallas + candado usable)

## 2026-07-27 (batch 14): AUDITORIA PARTE 2 - 5 bugs nuevos (SW v13, 290 pruebas verdes, live==repo)
Continuacion de la auditoria de la manana. Metodo: sonda en navegador contra la app REAL (no
repasar lo ya arreglado). Los 5 salieron de dos ejes del estandar: **que los numeros cuadren entre
superficies** y **datos en vuelo**.

1. **El P&L no cuadraba con el CSV del contable.** `renderPL` era la UNICA superficie que contaba
   las ordenes ABIERTAS (el CSV, el reporte semanal, Equipo, el home y la linea de IVU si las
   excluyen). Medido: una orden abierta de $557.50 => "Ingresos brutos" $1,115.00 vs CSV $557.50, y
   la linea "de esto, IVU cobrado" justo debajo contradecia al numero de encima **en la misma
   tarjeta**. Arrastraba tambien margen, ticket promedio, conteo de ordenes y costo de piezas.
   Fix de clase: `esContable(o)` decide en un sitio.
2. **El "Por cobrar" del home cobraba de mas.** Sumaba el TOTAL de las pendientes ignorando los
   abonos. Cliente que abono $200 de $446: home $446, Cierre de hoy $246, detalle $246. Fix de
   clase: `balanceRO(o)` + `porCobrarTotal(lista)`, usados por home, Equipo, reporte semanal,
   flotas y el detalle. **Raiz: no existia UNA definicion de "lo que deben"; cada pantalla la
   reimplementaba.**
3. **El candado paralizaba la venta.** Con la factura sellada, "Cliente aprobo - mover a servicios"
   (el upsell de los denegados) mutaba la orden, el guard rechazaba y salia *"GUARDADO BLOQUEADO -
   se detecto una perdida de datos"*: aviso FALSO (no se perdio nada) y sin salida. Fix:
   `conFacturaEditable(roId,queHace,fn)` ofrece reabrir en el sitio (version congelada + motivo en
   bitacora) y sigue; `reabrirOrden` acepta `{motivo,callado}`. Ademas reabrir ya lleva a algun
   sitio: boton **"Corregir la orden en el asistente"** en toda orden no sellada (antes reabrir una
   pagada quitaba el sello y te dejaba mirando la misma pantalla).
4. **El candado casi nunca se enganchaba.** De los 4 caminos a PAGADO solo sellaban `markPaid` y
   `cobrarYCerrar`. El PRINCIPAL - terminar el asistente con estado Pagado - NO sellaba, ni
   `registrarAbono` al saldar. O sea: la proteccion legal del batch 12 no cubria el uso normal.
   Ahora sellan los cuatro.
5. **Los campos a medias de los MODALES seguian a la intemperie.** El arreglo de la manana cubre
   `.pg.v`; los dos formularios mas largos de la app (piezas de la orden - 8 campos - e inventario
   - 11) son modales fuera de `.pg`. Medido: 19 campos sin red. Escribir una pieza en el mostrador
   del suplidor + iOS mata Safari = todo en blanco. Fix: borrador de modal **con contexto**
   (`pp:ro:<orden>:<svcIdx>`, `pp:cat:<svcId>`, `inv:<id|nuevo>`) que solo se repone si se abre el
   MISMO formulario - reponer una pieza en el servicio equivocado seria peor que perderla. El
   contexto lo declara quien abre el modal (`abrirModalCtx`), no se adivina mirando overlays.

**Pruebas nuevas:** `test/dinero-cuadra.js` (10), `test/factura-editable.js` (19),
`test/campos-modal.js` (9) - incluye un check que falla si aparece cualquier campo de formulario
fuera de la red. **Suite: 15 archivos, 290 verdes, 0 fallos**, local y contra el sitio en vivo.

## Last updated antes: 2026-07-26 (batch 12: FUNDACION DE INTEGRIDAD + cobrar y cerrar)

## 2026-07-26 (batch 12): FUNDACION DE INTEGRIDAD - "no puedo perder info de un cliente"
Roberto: *"me estoy arriesgando a una demanda... realiza una inspeccion bien carbona, compara con otras
companias, que yo pueda dormir en paz"* + *"no quiero un patch, quiero una fundacion"*.
**Diagnostico de raiz:** el problema nunca fueron 4 bugs sueltos, era que **ningun sitio garantizaba la
integridad**. Todo pasa por `saveDB()`, que serializaba y empujaba sin preguntarse jamas "acabo de
perder algo?". Por eso cada bug nuevo costaba datos. **Ahora hay UN camino de escritura con garantias.**

### Las 4 reglas de la casa (`index.html`, bloque FUNDACION DE INTEGRIDAD)
1. **NADA SE DESTRUYE.** `deleteRO` borraba la orden + sus fotos de IndexedDB **Y DE LA NUBE** + el
   garage con UN `confirm()`, y sincronizaba el borron a Supabase y GitHub. **Un mis-tap destruia un
   expediente legal con firma y 35 fotos en todos los sitios a la vez.** Ahora va completo a
   `DB.papelera` (con su entrada de garage para devolverlo) y se restaura desde cualquier equipo; las
   fotos **se quedan**. Destruir de verdad (`purgarDePapelera`) exige **30 dias + doble confirmacion**
   y es el UNICO sitio de la app que borra bytes. `deletePhoto` tambien destruia la foto de la nube
   ANTES de guardar (si te arrepentias y cerrabas, la orden nombraba una foto inexistente); ya solo
   quita la referencia. `reconciliarPapelera()` evita que un borrado revida por `mergeDB` (une por id).
2. **TODO QUEDA ESCRITO.** `DB.bitacora` append-only (id, fecha, equipo, tipo, detalle), techo 4000.
   Rastro legal + herramienta de diagnostico. `bita()` NO guarda (evita recursion); el que llama guarda.
3. **`saveDB` VERIFICA ANTES DE ESCRIBIR.** `verificaIntegridad()` rechaza el guardado si: (1) un
   expediente desapareceria de la union activas+papelera, (2) una orden perderia fotos sin baja
   declarada, (3) bajarian las firmas, (4) **una factura sellada se estaria alterando**. Ataja bugs
   FUTUROS, que es lo que lo hace fundacion y no parche.
4. **COPIAS LOCALES.** Ultimas `SNAP_MAX=20` en IndexedDB **propia** (`shopflow_snaps`, aparte de la de
   fotos para no arriesgar lo que ya funciona), sin fotos ni secretos. Volver atras **sin red** - lo que
   no existia el 24-jul cuando localStorage quedo vacio. `restaurarSnapshot` guarda copia del estado
   actual ANTES de cambiar (deshacer el deshacer).

### DOS FALLOS DE DISENO PROPIOS que las pruebas encontraron (importantes)
- **(a) El guard bricheaba la app.** Al bloquear, la memoria se quedaba con el cambio malo -> memoria !=
  disco -> **TODOS los guardados siguientes se bloqueaban tambien.** Arreglado con
  `revertirAlUltimoBueno()`: rechaza Y deshace en el sitio. Probado explicitamente.
- **(b) Borrar una orden firmada era IMPOSIBLE.** El censo contaba firmas solo en `ordenes`, asi que
  mandar a la papelera una orden firmada se leia como "se perdio una firma". **El censo mide sobre la
  UNION `ordenes`+`papelera`** - eso es lo que significa "nada se destruye".

### CANDADO DE FACTURA (comparacion con la competencia)
Tekmetric documenta *Unpost Repair Order* y *How to Find and Restore a Deleted Repair Order* => el
estandar de la industria es **borrado recuperable + orden cerrada con candado**. ShopFlow ya tenia lo
primero; lo segundo faltaba y **era el punto debil legal**: una orden PAGADA se podia editar en
silencio. Ahora al cobrar se **sella** con la huella (`fpFactura` = cliente, vehiculo, servicios,
denegados, total, descuento, cortesia, pago, abonado) y **el guard hace cumplir el sello**.
`reabrirOrden` pide motivo, **congela la version cerrada completa en `o._versiones`** y lo anota. La
factura original nunca se pierde, solo se supera. Las pagadas de ANTES no se sellan solas (seria fingir
una garantia): boton `sellarAhora` para que Roberto las revise y las selle.

### PERDIDA SILENCIOSA CERRADA: la nube atrasada ya no pisa lo fresco
`mergeDB` construia el resultado desde `remote`, asi que para un id en los dos lados **la nube ganaba
SIEMPRE, incluso mas vieja** -> bajar datos podia borrar sin avisar una orden recien editada (caso iPad +
iPhone). Ahora gana la **edicion mas reciente**, y descartar una version queda en la bitacora
(`conflicto-resuelto`). Para eso hacia falta saber cuando cambio cada orden: en vez de sellar la hora en
las ~15 funciones que editan una orden (donde se te olvida una), **`marcarEditadas()` lo hace en
`saveDB`** comparando la huella de cada orden con la del ultimo estado bueno. Un solo sitio, ninguna sin
marcar. `aplicarRemoto()` unifica los 2 sitios que aplicaban data remota (unir -> reconciliar ->
refrescar censo): si el censo no se refresca, el guard compara contra un conteo viejo y **bloquea
trabajo bueno**.

### LO QUE PIDIO: "cobrar y cerrar" (y un bug de DINERO)
Una orden `abierta` solo ofrecia "Continuar orden" (reabrir el wizard de 9 pasos). Y **`abierta` se
excluye de TODAS las finanzas** (`o.estado!=='abierta'` en ventas, IVU, tecnico, asesor, por cobrar) =>
**trabajo cobrado que no aparecia en ningun numero.** `cobrarYCerrar()`: boton verde con el total, pago
completo o **abono parcial** (-> `pendiente` con balance), mueve el carro en el garage
(entregado/listo), sella la factura. Aviso en el home (`renderAbiertas`) con las abiertas, su **edad** y
el total sin cobrar.

### Ajustes -> Seguridad de datos
`verificarTodo()` **le pregunta a Supabase y a GitHub cuantas ordenes tienen y compara con el equipo**
(la pregunta que nadie hacia el 24-jul, cuando la app decia que todo bien y la nube llevaba 2 dias en 0),
+ fotos que viven solo en este equipo (`fotosSinSubir` + `subirFotosYa`), + estado de
`navigator.storage.persisted()` (Safari eviciona a los ~7 dias), + papelera / copias / bitacora.

### Verificacion
`test/fundacion.js` NUEVO (**54 checks**). Suites: smoke 89, diag 24, protect-banner 10, photos-idb 14,
parts-edit 7, import-fotos 21, fundacion 54 = **219 verdes, 0 fallos**. `smoke` actualizado: su fixture
ahora usa `saveDB({force:true})` (quitar una orden a pelo ya se bloquea, y hace bien) + 2 checks nuevos
de papelera/restaurar. **E2E EN VIVO contra los datos REALES de Migdalia (taller de prueba temporal,
borrado despues): sellar su factura y luego intentar cambiarle el total = BLOQUEADO; borrarla la manda
completa a la papelera con sus 35 fotos y se restaura con las fotos viendose.** SW v7->**v9**,
live==repo. Commits `21d245e` (fundacion) . `46b8e32` (conflictos) . `9ace184` (candado).

### LO QUE SIGUE ABIERTO (dicho claro, no maquillado)
- **Permisos/roles**: cualquiera con el equipo puede borrar o reabrir. Irrelevante hoy (trabaja solo),
  necesario cuando emplee o venda. Los grandes tienen "solo el dueno despostea".
- **Respaldo del lado del servidor**: los grandes corren en su nube con respaldos del vendedor.
  ShopFlow depende de que ESTE equipo empuje. Mitigado (verificacion real + snapshots + 2 destinos)
  pero es estructuralmente distinto.
- **IndexedDB no disponible** (navegacion privada): las fotos caen a inline y vuelve el riesgo de cuota.
- **Los clientes del 25-26 siguen sin rescate** (ningun respaldo los capturo).

## Last updated: 2026-07-26 (batch 11: la orden de Migdalia YA ESTÁ EN LA NUBE — recuperada sin Roberto)

## 2026-07-26 (batch 11): Roberto dijo "hazlo tú" — el rescate se subió a la nube por API
No hacía falta que él importara nada. Se restauró **directo a su nube** con la llave de servicio,
en el formato exacto que la app espera:
- **35 fotos → Supabase Storage**, bucket `fotos`, ruta `<uid>/<fotoId>.jpg` (idéntico a lo que hace
  `photoUploadPending`). Verificadas **byte-idénticas** (sha256) contra el rescate: 35/35.
- **Orden RO-2 Migdalia Cotto → `public.shops.data`** con las fotos como **ref `{id,t,sp}`** (cero
  base64 en el jsonb: la fila pesa **17.7 KB**). rev 10 → **rev 11**, `updated_by='rescate-migdalia'`.
- **RO-1 "PRUEBA" se descartó** (era basura, era un pendiente de Roberto). `roCounter=2` ⇒ la próxima
  orden real será RO-3. Secretos (aiKey/backup) fuera del payload, como manda `cloudDataPayload`.
- **Respaldo GitHub reescrito: 345 bytes → 23,465 bytes** (commit `916765d`), con guard propio en el
  script: aborta si el respaldo nuevo trae MENOS órdenes que el viejo.
- ⚠️ Guard respetado: el script **aborta si la nube ya tiene órdenes** (no pisa nada a ciegas).
🧪 **VERIFICACIÓN E2E EN VIVO CON SESIÓN REAL (32/32 verde).** Se creó un taller de prueba temporal
(usuario nuevo + copia server-side de las 35 fotos a su propia carpeta, porque la RLS exige
`foldername[1] = auth.uid()`), se manejó **https://robert30z.github.io/ShopFlow** con Playwright y se
comprobó: la orden **baja sola** al entrar · $88.20/PAGADO/ATH · tag JLJ712 + VIN + 17,166 mi ·
35 fotos · 4 denegados · firma · inspección de 35 puntos · Kia `ready` en el garage · las **fotos
bajan de Storage y se PINTAN** (36/36 imágenes con `naturalWidth>0`) · recibo PDF 550 KB con imágenes
dentro · guardar vuelve a subir sin error · **el aviso rojo del home desaparece** · 0 errores de página.
**Taller de prueba y sus 35 fotos borrados después**; verificado estado final: 1 usuario, 1 taller,
35 fotos (todas de Roberto).
🐛 **Bug de fidelidad de prueba corregido:** el fixture de `import-fotos.js` usaba `vehiculo.tablilla`
y `servicios[].nombre/precio` — **campos que la app no lee** (el schema real es
`year/make/model/tag/vin/odoIn/odoOut/color` y `servicios[] = {id,uid,n,p,qty,ep,parts}`). La prueba se
validaba contra sí misma. Alineado al schema real y sigue verde.
✅ Suites: smoke, diag, protect-banner, photos-idb, parts-edit, import-fotos — **0 fallos**.

## 2026-07-26 (batch 10): importar el rescate ya no revienta el almacenamiento

## 2026-07-26 (batch 10): el paso del rescate estaba MINADO — importar habría fallado igual
Al verificar si Roberto ya había importado (no lo había hecho: nube en 0 órdenes, respaldo GitHub en
345 bytes, bucket `fotos` vacío, último sign-in 07-24 03:07) se midió el archivo del rescate:
**`RESCATE-shopflow-2026-07-24.json` pesa 4.59 MB** porque las 35 fotos van **base64 inline** (4.57 MB
de fotos). Y `importBackup` hacía `DB=imported` → **`saveDB()` con las fotos inline puestas**.
🚨 **Eso mete 4.59 MB en `localStorage`, cuyo techo en Safari es ~5 MB** ⇒ el import revienta con
"ALMACENAMIENTO LLENO" (el bug del 07-24) o entra sin margen y muere en la próxima orden. **El paso que
le estábamos pidiendo dar para recuperar sus datos era el que iba a fallar.** La migración a IndexedDB
solo corría en el boot (línea 4381), nunca después de importar.
✅ **ARREGLADO:** `importBackup` ahora corre `migratePhotosToIDB()` **ANTES del primer `saveDB()`**
(medido: **4.59 MB → 4.1 KB** en localStorage), avisa si alguna foto no se pudo mover (sin borrar nada),
y dispara `schedulePhotoUpload()` para que las 35 fotos suban a Supabase Storage.
✅ **BONUS (misma clase de bug):** `importBackup` asignaba `DB=imported` **saltándose todos los guards
de `loadDB`** — un respaldo con un campo del tipo equivocado (objeto donde va lista) tumbaba la app al
renderizar. Ahora normaliza las 14 listas + `serviceParts` + los 3 counters + `laborRate`. Se descubrió
porque el fixture de la prueba usó `svcsCustom:{}` y la app tiró `.map is not a function`.
🧪 **`test/import-fotos.js` NUEVO (21 checks):** importa un respaldo pesado de verdad (4.37 MB) y
verifica que la orden entra completa (total $88.20, ATH, garage `ready`, 4 denegados, firma, 35 fotos),
que las fotos quedan como **ref** (0 inline) y se vuelven a ver desde IDB **tras recargar**, que el
token de respaldo y la key de IA **sobreviven** al import, y que un respaldo malformado no tumba nada.
Suites verdes: smoke, diag, protect-banner, photos-idb, parts-edit. **SW v6 → v7.** Commit `2140900`.
⚠️ **LECCIÓN:** cuando se entrega un archivo de recuperación, **probar el camino de recuperación
completo con ese archivo**, no solo generarlo. El rescate estaba correcto y el import estaba roto.

## 2026-07-26 (batch 9): la app estaba VACÍA — se rescató una orden real del historial de respaldos

## 2026-07-26 (batch 9): la app estaba VACÍA — se rescató una orden real del historial de respaldos
Roberto: *"shopflow is empty even if i respaldar ahora nothing is going to show up"* (y aclaró que el
respaldo vacío de hoy 14:03 **fue una prueba suya**). O sea: no era solo "falta respaldar", los datos
del equipo ya no estaban.
🛟 **RESCATE (el respaldo es un repo git = recuperación punto-en-el-tiempo).** Se recorrieron los 22
commits de `Robert30z/shopflow-backup` contando órdenes por versión:
| fecha (AST) | órdenes/clientes/garage | commit |
|---|---|---|
| 07-10 21:39 | 1 / 0 / 0 | cf5765c |
| 07-23 23:11 | 1 / 1 / 0 | 07014d6 |
| 07-24 09:50 | 1 / 1 / 0 | f5824a9 |
| **07-24 10:01** | **2 / 2 / 1** ⭐ | **4836d0b** |
| 07-24 12:15 | 0 / 0 / 0 ← se vació | a2a8a35 |
| 07-26 14:03 | 0 / 0 / 0 (prueba de Roberto) | 95414f4 |
⇒ Rescatado de `4836d0b`: **RO-2 Migdalia Cotto, 2020 Kia Forte, tablilla JLJ712, $88.20 pendiente,
35 fotos (base64 inline, se recuperan), firma del cliente, piezas con costo/suplidor (Valvoline 5w-20
$20.81→$35.38 + filtro 26300-35505) y 4 denegados de gomas marcados urgentes.** (RO-1 "PRUEBA" es
basura de prueba, se puede borrar tras importar.) Archivo entregado:
`HQ\Pit Stop\ShopFlow-Rescate\RESCATE-shopflow-2026-07-24.json` → Ajustes → **Importar respaldo**.
⚠️ **Sin rescate posible para clientes del 25-26**: ningún respaldo los capturó nunca.
🔧 **DOS HUECOS TAPADOS (los que permitían el borrón):**
1. **`syncPush` no tenía guard.** El respaldo GitHub sí lo tenía desde `b0ef2a4` (07-23 22:21), pero la
   sincronización a Supabase subía a ciegas → un equipo con 0 órdenes pisaba la nube del taller. Ahora
   consulta la nube antes: si el equipo está vacío y la nube tiene órdenes, **BLOQUEA** y dice que
   recargue para bajarlas.
2. **`importBackup` hacía `DB=imported` de golpe.** Como los secretos son por-equipo y NO viajan en el
   respaldo, importar dejaba el aparato **sin respaldo configurado y sin avisar** (círculo vicioso).
   Ahora conserva `aiKey` + config de respaldo, y el confirm dice cuántas órdenes entran vs se pierden.
📌 **Nota sobre el borrón del 07-24 12:15:** el guard de GitHub YA existía ese día, así que lo más
probable es que el equipo corriera una build vieja cacheada (ese fue el día de la crisis de
"ALMACENAMIENTO LLENO" + migración de fotos, SW v3→v4→v5). No se pudo determinar con certeza.
✅ `test/protect-banner.js` ahora 10 checks. diag + smoke verdes, live==repo.

## Last updated: 2026-07-26 (batch 8: 🚨 HALLAZGO — 2 días sin respaldo + aviso en el home)

## 2026-07-26 (batch 8): la app dejaba trabajar SIN RESPALDO y no lo decía
Roberto pidió diagnóstico completo porque ya tiene clientes reales y le está subiendo el flujo.
**La app en sí está sana** (ver abajo), pero el diagnóstico destapó algo peor que un bug de código:
🔴 **HALLAZGO: desde el 2026-07-24 4:15pm NADA ha llegado a la nube.**
- Supabase `public.shops`: **rev 8, 0 órdenes, 0 clientes**, último update 07-24 16:15 (equipo `disp-p14y`).
- Bucket `fotos`: **0 archivos, 0 bytes.**
- `auth.users`: 1 usuario (rjohn7148@gmail.com), **último sign-in 07-24 03:07 — nunca más**.
- Respaldo GitHub (`Robert30z/shopflow-backup`): último commit 07-24 16:16, archivo de **330 bytes con
  `"ordenes":[]`** = vacío. El token del respaldo SÍ sirve (probado, HTTP 200 lectura y escritura),
  o sea que el fallo es del lado del equipo, no de GitHub.
⇒ Todo el trabajo con clientes de estos días vive SOLO en el localStorage/IndexedDB de su equipo.
**Causa de que no se enterara:** el estado del respaldo solo se veía entrando a Ajustes, y
`cloudBackup()` fallaba **callado** (solo alertaba con `manual=true`). El mensaje de "orden guardada"
podía decir "Subiendo respaldo a la nube..." aunque el push fallara.
✅ **ARREGLO (batch 8):** `renderProtect()` pinta una banda en el HOME — **ROJA** si ni la nube ni
GitHub están protegiendo ("TUS DATOS SOLO ESTÁN EN ESTE EQUIPO" + cuántas órdenes hay en riesgo),
**ÁMBAR** si solo una vía funciona, y nada si las dos están sanas. `protectState()` NO se fía de
"configurado": si el último intento falló, esa vía cuenta como caída y enseña el error.
`updBackupStatus`/`updSyncStatus` la refrescan; se calla en demo. **SW v5→v6.**
- **Test nuevo `test/protect-banner.js` (8 checks verde)**, incluido el caso "configurado pero
  fallando". diag (153 handlers) + smoke (87) verdes local Y live, 0 page errors. **live==repo.**
📌 **PENDIENTE ROBERTO (en este orden, no lo cambies):** (1) abrir ShopFlow en el equipo donde están
las órdenes → Ajustes → **"Exportar respaldo"** y guardar el .json (esa es la copia de seguridad real);
(2) **NO tocar "Restaurar"** — la nube está vacía y borraría el equipo; (3) recargar 2 veces (SW v6) →
entrar con rjohn7148@gmail.com en Ajustes→Sincronización → confirmar "última sync" con hora; (4) tocar
"Respaldar ahora" y verificar que el commit nuevo en shopflow-backup ya NO pese 330 bytes.

## Estado verificado 2026-07-26 (todo lo demás VERDE)
diag.js 153 handlers / 10 pantallas / PDF válido / cámara / RO en vivo / respaldo · smoke.js 87 checks
(local **y** contra el sitio en vivo) · photos-idb 13 · parts-edit 6 · protect-banner 8 · 0 errores de
página en todas. **live == repo** (blob idéntico). Los 4 CDN (jsPDF, ZXing, Tabler, Supabase) responden
200. Supabase vivo, RLS aislando bien (lectura anónima = 0 filas).

## Last updated: 2026-07-24 (batch 7: firma visible en dark mode + EDITAR pieza ingresada)

## 2026-07-24 (batch 7): 2 arreglos que pidió Roberto en el campo
- **🖊 Firma invisible en dark mode → ARREGLADO.** La tinta es `#1a1a1a` (negro) pero el `.sig-pad`
  en dark tenía fondo `#141C26` (oscuro) → firma no se veía. Fix: `:root[data-theme="dark"] .sig-pad`
  ahora `background:#fff` (cajón blanco, como pidió) + border `#3a4759`. Los canvas sig-1/sig-2/sig-den
  llevan class sig-pad → aplica. (Regla CSS verificada; el elemento solo existe al llegar al paso de firma.)
- **🔧 EDITAR una pieza ya ingresada → AGREGADO.** Antes solo se podía borrar y volver a crear (si había
  typo). Ahora cada pieza tiene botón ✏️ (lápiz azul) además del 🗑. `editPartRO(i)`/`editPart(i)` llenan
  el form con la pieza + `_editPartIdx=i` + el botón cambia a "Actualizar pieza"; `savePartRO`/`savePart`
  reemplazan en ese índice (NO duplican) y NO re-descuentan inventario al editar. Reset tras guardar y al
  abrir el modal. Funciona en las 2 vistas de piezas (RO específica + catálogo del menú).
- **Test nuevo `test/parts-edit.js`** (7 checks verde): agregar con typo → editar → actualiza en su sitio
  sin duplicar + resetea modo edición. diag+smoke verdes, 0 page errors. **live==repo, SW no cambió** (v5).

## Last updated: 2026-07-24 (batch 6: ☁️ FOTOS EN LA NUBE (Supabase Storage) + diagnóstico de sync)

## 2026-07-24 (batch 6): cloud-first de verdad — fotos en Supabase Storage (visión de vender)
Roberto aclaró: **buena señal + 3 dispositivos + su visión es VENDER ShopFlow.** Con eso, offline-only
localStorage NO es el camino — es cloud-first como los grandes. Ya teníamos el backend Supabase (datos).
Faltaba: (a) las fotos (batch 5 las metió en IndexedDB LOCAL → dejaron de sincronizar entre equipos),
(b) el bug del iPhone que no baja datos. Clean slate (iPad+iPhone vacíos, 1 cuenta) = momento perfecto.
- **Backend (hecho por Claude vía Management API con el PAT de Roberto):** bucket **`fotos`** privado
  (3MB máx, jpeg/png/webp) + **4 políticas RLS** (select/insert/update/delete) que aíslan cada taller a
  su carpeta `{auth.uid()}/` → multi-tenant listo para vender. Verificado.
- **App (index.html):** nuevas funciones de fotos-nube: `photoDownload` (baja de Storage por sp),
  `photoResolve` (cache → IndexedDB local → Storage), `photoUploadPending`/`schedulePhotoUpload`
  (sube las fotos sin `sp` cuando hay sesión; corre tras capturar, tras syncPull y tras login),
  `photoDelCloud`, `dataURLToBlob`/`blobToDataURL`. El ref ahora es `{id,t,sp}` donde sp = ruta en la
  nube. `photoImg`/`fillPhotoImgs`/`hydratePhotos`/visor/dviPDF ahora resuelven vía `photoResolve`
  (bajan de la nube si no está local). **Offline-first intacto:** sin sesión = solo local, sube solo
  cuando vuelve la conexión.
- **Diagnóstico de sync (para cazar el bug del iPhone):** `syncPull` ahora registra `_lastPullAt` +
  `_lastSyncErr` y muestra en Ajustes→Sincronización "**última sync HH:MM:SS**" o el **error en rojo**
  (antes fallaba callado). Así en el iPhone se ve si está logueado y bajando, o qué falla.
- **SW CACHE_V v4→v5.**
- **PROBADO:** `test/photos-cloud.js` (round-trip real con usuario temporal): captura→sube a Storage→
  ref recibe sp→archivo existe en bucket→**borra copia local→BAJA de la nube→re-cachea** = TODO VERDE.
  Usuario temporal + su foto BORRADOS después (users=1, shops=1, bucket=0, limpio). diag+smoke+
  photos-idb siguen verdes, 0 page errors. **live==repo verificado.**
- 📌 **PENDIENTE ROBERTO:** (1) recargar la app en iPad **y** iPhone (SW v5) → login del taller
  (rjohn7148@gmail.com) en ambos → en Ajustes→Sincronización mirar "última sync" para confirmar que
  el iPhone SÍ baja ahora (el v5 + diagnóstico deben resolver/mostrar el bug viejo). (2) Probar:
  foto en iPad → aparece en iPhone. (3) SEGURIDAD: rotar el PAT de Supabase `sbp_c433...` (ya no se
  necesita, el setup terminó) + cambiar la contraseña de la cuenta Supabase (se pegó en chat).
- ⚠️ **TRADEOFF que cambia:** ahora las fotos SÍ van a la nube (Storage) — resuelve lo que batch 5
  dejó local. El respaldo GitHub sigue siendo datos+refs (no bytes). Storage = donde viven las fotos.

## Last updated: 2026-07-24 (batch 5: 🚨🚨 FOTOS A IndexedDB — fix "ALMACENAMIENTO LLENO")

## 2026-07-24 (batch 5): las FOTOS ya no llenan la memoria — se movieron a IndexedDB
🔴 **SÍNTOMA REAL (Roberto en el campo, 2do carro):** al darle Guardar salía "⚠️ ALMACENAMIENTO
LLENO — LOS DATOS NO SE GUARDARON" y perdió órdenes. Causa: las fotos se guardaban como base64
DENTRO de localStorage (~5MB tope de Safari). Una sola orden de **35 fotos** (vuelta redonda al
carro) llenaba los 5MB. Además el fallback `img.onerror` guardaba el ORIGINAL crudo sin comprimir.
Roberto pidió aguantar **mínimo 100 carros** — imposible en localStorage.
✅ **ARREGLO (root cause):** las fotos ahora viven en **IndexedDB** (la "caja grande", cientos de MB).
En la orden queda solo un ref `{id,t}`; localStorage guarda datos+firmas (chiquito). Verificado:
**35 fotos → 5KB de localStorage** (antes reventaba 5MB), 135 fotos → 17KB.
- **Módulo nuevo** (arriba de saveDB): `photoDBOpen/photoPut/photoGet/photoDel`, `_photoCache` (cache
  en memoria pa render síncrono), `storePhoto` (comprime→IDB→ref), `hydratePhotos`, `fillPhotoImgs`
  (rellena `<img data-fid>` async), `photoImg` (tag), `compressToDataURL` (baja calidad hasta ~110KB;
  probado 117KB→33KB), `fotoSrc/fotoTime/fotoIsRef` (soportan ref nuevo + legacy {d}/string).
- **Captura** (galería + cámara rápida + handlePhoto): comprimen y hacen `storePhoto`. El `onerror`
  YA NO guarda el original crudo (ese era el bug que llenaba todo).
- **Render** (grid, strip cámara, galería de detalle, visor, dviPDF): usan photoImg/hydrate. dviPDF
  hidrata las fotos desde IDB ANTES de armar el PDF (addImage es síncrono).
- **Migración al arrancar** (`migratePhotosToIDB`): mueve fotos viejas inline→IDB y libera localStorage.
  Solo commitea si TODOS los puts funcionan (si IDB falla, deja las fotos inline, no pierde nada).
  Skip en demo. + pide `navigator.storage.persist()` (que iOS no borre las fotos por presión).
- **Limpieza:** deletePhoto/deleteRO borran las fotos de IDB. Ajustes → card "Almacenamiento"
  (medidor localStorage/uso + botón "Liberar espacio" = borra restos de sf_v1_real viejo + fotos
  huérfanas de órdenes borradas).
- **SW CACHE_V v3→v4** (que el iPad purgue y baje la versión nueva al recargar online).
- **Test nuevo `test/photos-idb.js`** (13 checks, TODO VERDE): captura→ref, roundtrip IDB, compresión,
  35 y 135 fotos sin llenar LS, persistencia tras recargar, migración libera LS, dviPDF hidrata.
  diag.js (150 handlers) + smoke.js (36) siguen verdes, 0 page errors.
⚠️ **TRADEOFF:** el respaldo en la nube/JSON ahora lleva los DATOS + refs, NO los blobs de fotos
(280MB no caben en GitHub). Las fotos viven en IDB local + en los PDFs generados. Restaurar en otro
equipo trae órdenes/firmas completas pero las fotos saldrían en gris (aceptable; evidencia = local+PDF).
📌 **PENDIENTE Roberto:** recargar la app en el iPad (2 veces si hace falta, pa que el SW v4 entre) —
la migración corre sola y libera la memoria. Sus 2 órdenes actuales están a salvo.
🔮 **FUTURO opcional:** "exportar fotos" a un archivo/carpeta pa archivo externo si algún día quiere
respaldo de imágenes fuera del iPad.

## Last updated: 2026-07-23 (batch 4: 🚨 FIX BUG 409 RESPALDO — root cause del backup roto)

## 2026-07-24: INSPECCIÓN COMPLETA (Claude, mientras Roberto atendía cliente) — TODO VERDE
diag.js (150 handlers, 10 pantallas, PDF válido, cámara, RO en vivo, respaldo) + smoke.js (36 checks) = 0 errores de página.
Verificado que el fix del 409 (batch 4) está en código Y desplegado: sw.js v3 + bypass api.github.com (línea 29),
cloudBackup putOnce no-store + reintento 409, backupNow() en shareViaNative/sendWhatsAppPDF. **live == repo** (blob
index.html idéntico), todo pusheado (main==origin/main). Cuando el iPad recargue online purgará el caché con el sha malo.
⚠️ SIGUE PENDIENTE (tarea de Roberto): Ajustes→"Exportar respaldo" en el iPad pa recuperar la orden del primer cliente
(la nube estaba vacía). NO tocar "Restaurar" (borraría el iPad con la nube vacía).

## New 2026-07-23 (batch 4): 🚨 FIX del HTTP 409 que rompía TODO el respaldo en la nube
Roberto perdió su orden del primer cliente. Investigado: el respaldo en la nube (Robert30z/shopflow-backup)
tenía SOLO respaldos VACÍOS (07-11 setup + 07-23 14:35, ambos 0 órdenes). "Respaldar ahora" daba **HTTP 409**.
- **ROOT CAUSE:** el service worker cacheaba las llamadas a `api.github.com` (caían en el bucket
  "cache-first" del SW). El GET del `sha` devolvía uno VIEJO cacheado → el PUT con sha viejo = **409 Conflict**.
  Por eso el backup dejó de funcionar tras el primer push exitoso (07-11): quedó el sha cacheado.
  ⇒ La orden del cliente NUNCA llegó a la nube (probablemente SIGUE en el localStorage del iPad).
- **FIX (3 frentes):**
  1. `sw.js`: `if(url.hostname==='api.github.com'){e.respondWith(fetch(req));return;}` (red directa, nunca
     caché) + CACHE_V v2→v3 (para que el iPad purgue el caché viejo con el sha malo al recargar online).
  2. `cloudBackup`: GET/PUT con `cache:'no-store'` + **reintento 1 vez si da 409** (putOnce(retry) — GET
     sha fresco y reintenta). Probado con mock: GET→PUT(409)→GET→PUT(200)→✓.
  3. `restoreFromCloud` GET también `no-store`.
- **NUEVO: respalda al enviar el PDF** (pedido de Roberto): `backupNow()` helper (respalda si configurado
  y no-demo) llamado en `shareViaNative` + `sendWhatsAppPDF`. saveRO ya respaldaba.
- **RECUPERACIÓN orden perdida:** la nube está vacía → NO ayuda. Único chance = localStorage del iPad.
  Roberto debe usar Ajustes→**"Exportar respaldo (backup)"** (exportBackup = 100% local, sin GitHub, no
  puede dar 409) para bajar el .json y ver si la orden está. ⚠️ NO tocar "Restaurar" (bajaría la nube vacía
  y BORRARÍA el iPad). Pendiente: confirmar si el export local tiene la orden.
- Backup token (fine-grained PAT, solo shopflow-backup) sigue en project_shopflow.md — verifiqué el repo
  y el historial de commits con él (funciona).

## Last updated: 2026-07-23 (batch 3: MODO OSCURO + texto grande + reporte semanal + WhatsApp adjunto)

## New 2026-07-23 (batch 3): apariencia + reporte semanal + auto-adjunto WhatsApp ("añade todo")
Roberto: clientes mañana y sábado, necesita dark mode HOY. Todo hecho, verificado con screenshots, diag+smoke verde (147 handlers).
- **MODO OSCURO:** el CSS ya usaba variables → tema por override en `:root[data-theme="dark"]`.
  Truco clave: `--navy` se queda OSCURO (barras/botones se ven bien); los 17 textos `color:var(--navy)`
  se cambiaron por `color:var(--ink)` (nueva var: navy en claro, casi-blanco en oscuro) vía sed. También
  sed `background:#fff`→`var(--white)`. `applyTheme()` pone data-theme en <html> + meta theme-color;
  se llama en boot tras loadDB. Toggle en Ajustes (card "Apariencia", primero). Persiste en DB.settings.theme.
  ⚠️ BUG cazado con screenshot: `:root[data-theme="dark"] input` (esp. 0,2,1) pisaba `.tgl` → el switch salía
  oscuro. Fix: `input:not(.tgl)`. Switch ON verde #34C759 fijo, OFF gris.
- **TEXTO GRANDE:** `html.bigtext{zoom:1.15}` (zoom funciona en WebKit/iPad; inline px por todos lados hace
  que zoom sea la vía confiable). Toggle en Apariencia. DB.settings.bigText.
- **Switches tipo iOS:** clase `.tgl` (el global `appearance:none` mataba el look nativo → hechos a mano).
- **REPORTE SEMANAL:** botón verde arriba del P&L (Finanzas) → `reporteSemana()` (lunes-domingo actual):
  carros, facturado, cobrado, por cobrar semana, ticket prom, top 3 servicios, por cobrar TOTAL. Modal
  `#rep-ov` con Copiar/Compartir (navigator.share→WhatsApp). NOTA: push automático los domingos NO es
  posible offline sin backend — es on-demand. (Si Roberto quiere auto-domingo real = cloud agent aparte.)
- **WhatsApp auto-adjunto:** `sendWhatsAppPDF` ahora usa navigator.share con el PDF+mensaje (eliges
  WhatsApp y el PDF va PEGADO); fallback `waFallbackPDF` = descarga + wa.me con texto.
- Herramienta: screenshots de verificación en scratchpad (dark_home/estimado/inspeccion/ajustes/finanzas).

## Last updated: 2026-07-23 (batch 2: diagnóstico full-app + firma/inspección/bug PDF)

## New 2026-07-23 (batch 2): diagnóstico completo + firma más grande + notas inspección + bug PDF
Roberto pidió diagnóstico de TODA la app + 3 ajustes. Todo hecho, `test/diag.js` (nueva herramienta) + smoke = TODO VERDE, page errors none.
- **`test/diag.js` (NUEVA herramienta de diagnóstico full-app):** auditoría ESTÁTICA de cableado
  (regex saca todos los on* del HTML y confirma que cada función llamada existe — 141 handlers OK) +
  E2E: todas las pantallas, jsPDF/ZXing cargadas, PDF recibo/orden válidos (%PDF magic), _pdfCtx,
  botones del modal, fallback de descarga, cámara sin-cámara, RO en vivo, respaldo, reExportPDF no
  corrompe RO. Correr: `python -m http.server 8931` (raíz) + `cd test && node diag.js`.
- **BUG ENCONTRADO Y ARREGLADO (PDF):** `reExportPDF` restaura `RO` justo después de `exportPDF()`, pero
  los botones del modal (shareViaNative/sendWhatsAppPDF) leían `RO.*` al hacer clic → mensaje de WhatsApp
  con datos del RO equivocado al reenviar un recibo viejo desde historial. Fix: `_pdfCtx` congela
  {id,cliente,tel,total,tipo} al generar el PDF (en exportPDF Y workOrderPDF); share/WhatsApp usan _pdfCtx.
- **Firma más grande:** `.sig-pad` 170px→230px + los 3 canvas buffer 600×230 (sig-den era 90). Además
  arreglé `pos()` en initSP para escalar x/y por separado (scx/scy) — antes usaba solo el ancho para
  ambos ejes = firma distorsionada; ahora buffer 1:1 con display, tinta nítida.
- **Notas de inspección (campo aparte):** textarea `#insp-gen` → `RO.inspGeneral` al final del paso
  Inspección; se restaura en fillROInputs; sale en el PDF de inspección (dviPDF, sección NOTAS DE
  INSPECCIÓN arriba) y en el WhatsApp waDVI (línea 📝 Notas).
- **Blindaje:** roViewHTML ahora usa `vv=RO.vehiculo||{}` (no truena si falta el vehículo).

## New 2026-07-23 (primer cliente real de Pit Stop 🎉)

## New 2026-07-23: 4 arreglos pedidos tras el primer cliente real
Roberto atendió su primer cliente con ShopFlow y pidió 4 cosas. Todas hechas (smoke sigue verde, page errors none):
1. **Cámara rápida (varias fotos seguidas):** el input `multiple` ya existía pero en iPad la cámara nativa
   solo deja 1 foto y regresa. Nuevo overlay `#cam-ov` con getUserMedia (facingMode environment),
   botón obturador que NO cierra, contador + tira de últimas 6 + flash. `openCamera/snapPhoto/camUpdateCount/
   closeCamera` (_camStream). Cada disparo comprime a 1280px JPEG .72 y hace push a RO.fotos en vivo.
   Botón verde "Cámara rápida" en paso Fotos + se mantiene "Subir de la galería" (input multiple) como fallback.
3. **PDF no se enviaba:** el fallback viejo era `window.open(_pdfUrl)` = no-op en PWA instalada.
   `shareViaNative` reescrito: si canShare(files) comparte y en error (≠Abort) descarga + explica;
   si no, descarga garantizada + instrucción. Nuevo `sendWhatsAppPDF()` = descarga PDF + abre wa.me
   del cliente con mensaje (RO + total). Modal PDF: botón verde grande "Enviar por WhatsApp" arriba.
2+4. **Backup + pestaña RO en vivo:** botón "👁 Ver RO" en la barra del wizard (junto al RO-id) → overlay
   `#roview-ov` (showROView/roViewHTML): progreso con checks (cliente/veh/fotos/servicios/firmas/guardada),
   cliente+vehículo, servicios+total calculado, denegados, estado de guardado+respaldo, saltos rápidos a pasos.
   saveRO ahora dispara `cloudBackup(false)` inmediato (no espera 45s) + alert dice el estado del respaldo.
   ⚠️ **RIESGO DETECTADO:** órdenes guardadas en MODO DEMO se BORRAN al salir (sf_v1_real las sobrescribe).
   roViewHTML y saveRO ahora avisan en ROJO si DB._demo. Verificar que Roberto NO estaba en demo con su cliente.
   NOTA: no puedo ver su localStorage/GitHub reales — el path de guardado es correcto (upsertRO→saveDB), pero
   confirmar con él que Ajustes→Respaldo tiene repo+token (si no, los datos solo viven en el iPad).

## Last updated: 2026-07-18 (batch 3)

## New 2026-07-18 batch 3: $ por hora (Finanzas → Equipo)
buildEquipoStats now returns dolHora {horas, ventasHora, gananciaHora} for the selected period:
ventas sin IVU ÷ horas facturadas, ganancia = (sub − costo piezas) ÷ horas (Tekmetric gross $/hr +
GP/hr). Card under the period chips: 3 tiles (horas fact. / ventas-hora / ganancia-hora, green when
≥ laborRate) + meta note. Icon ti-cash (ti-clock-dollar not verified in loaded Tabler). Smoke 89
green (isolated mes-pasado order: sub 200, 2h, piezas $40 → $100/h y $80/h exact).

## New 2026-07-18 batch 2: Guión de video + búsqueda total + notas editables + recomendados por millaje
- **Guión de video** (Roberto: tech records walkaround video for customer): settings.videoIntro
  template (Ajustes card, {tecnico}/{taller}/{vehiculo}/{cliente} placeholders, default = Roberto's
  pitch in ES) + videoScript(roId) (intro + hallazgos from denegados w/ precio/urgencia/nota +
  "atender primero" urgente + cierre) + showVideoScript overlay (#vs-ov: copy btn via execCommand,
  "Abrir chat" wa.me/waNum — video itself attaches in WhatsApp, app only carries the script) +
  purple 🎥 button in RO detail. NOTE: videos can NOT be stored in the app (localStorage) — by design.
- **Búsqueda total**: renderOrdenes filter now matches cliente/RO/tag + VIN + make/model/year +
  empresa + techNotes + queja (joined haystack).
- **Notas editables en detalle**: read-only Notas card → always-present textarea #det-notas +
  saveNotasDetail (alert). Old smoke check updated to read textarea value.
- **Recomendados por millaje/años**: REC_MANT table (intervals 5k/10k/15k/25k/50k/100k, severe-PR;
  prices aligned to catalog) + recsMant(millas,anio) → nearest 5k bucket M, filter M%cada===0 +
  age-based avisos (batería 3 años PR, refrigerante 5 años). "🔧 50k mi" chip in wizard Servicios
  (activeCat '__recs', shown when odoIn≥4000) with tap-to-add via addSvcRO('rec-…'). 50k+2020 Tacoma
  → aceite, rotación, frenos traseros, transmisión, diferencial, inyectores/cámara, coolant, líq.
  frenos + aviso batería (matches Roberto's exact example).
- Smoke: 88 checks green local+live (4 new: búsqueda vin/nota/marca; detalle+notas persist; guión;
  recsMant math).

## New 2026-07-18: Asesores de servicio + Finanzas → Equipo (Roberto's direct request)
Roberto: "window to see how technicians are doing (tech A 130hr this week)" + "tab for how much
each service advisor sold — parts/labor/total, hours per job".
- **Asesores:** `DB.asesores` [{id:'ASE-n',nombre,activo,creado}] + `DB.aseCounter` (mirrors técnicos).
  Ajustes → "Asesores de servicio" card (add/edit/del); select in wizard cierre (RO.asesor, only when
  roster non-empty) + RO detail (asignarAse). aseName/aseOptionsHTML helpers.
- **Finanzas → Equipo tab (f-eq):** renderEquipo() with period chips (Esta semana lunes-domingo /
  Semana pasada / Este mes / Mes pasado, global EQ_PERIOD + eqRange()). `buildEquipoStats()` =
  testable core. Técnicos card: horas facturadas bar per tech (max-relative), órdenes, ventas $,
  horas de reloj (relojLog filtered by period via rl.out), eficiencia % = fact/real (>100% green).
  Asesores card: vendido $, PIEZAS $ (sellPrice×qty), LABOR $ (laborHours×rate), HRS/ORDEN,
  h labor vendidas, cierre % = (vendido/1.115)/(aprobado+denegados precio) — Tekmetric benchmark 50%+.
  "Cierre de hoy" card: carros/vendido/cobrado (pagadoFecha hoy)/por cobrar (ALL pendientes balance).
- **CSV contable:** +Asesor column (after Tecnico; TOTAL row shifted one comma).
- Demo seeds 2 asesores (Marta/Roberto) + o.asesor alternating on all orders.
- finTab ids array now includes 'f-eq' — keep order synced with #fin-tabs DOM.
- Smoke: 84 checks green (2 new: Asesores roster; Equipo stats math incl. close 75% case + CSV).
  Gotcha: earlier time-clock check leaves +65s on TEC-1 → hReal/eficiencia assertions use ranges.

## New 2026-07-15 (batch 2): Técnicos + trabajos guardados + IVU/CSV + recuperar denegados (fd35cc8)
Gap-analysis batch vs Tekmetric/Shopmonkey/AutoLeap/ARI. Roberto: "add everything, especially
technicians — usernames like numbers, roster menu, select técnico per job".
- **Técnicos:** `DB.tecnicos` [{id:'TEC-n',nombre,com,activo,creado}] + `DB.tecCounter` (usernames
  auto-assigned TEC-1, TEC-2…). Ajustes → "Técnicos del taller" card (add/edit ✏️/delete ✖).
  Select in wizard cierre pane (RO.tecnico) + RO detail "Técnico y tiempo" card (asignarTec).
  Reloj: iniciarReloj/detenerReloj → o.reloj (running) / o.relojSecs + o.relojLog [{tec,in,out,secs}];
  detail shows TIEMPO REAL vs FACTURADAS. P&L: per-tech month card (órdenes, ingresos, h reloj,
  comisión = subtotal-sin-IVU × com%).
- **Trabajos guardados:** `DB.jobsCustom` [{id,n,ep,laborHours,parts}]. ⭐ button on a configured
  service card in renderROSO saves template; "⭐ Guardados" chip in renderROSvcMenu (activeCat
  '__jobs') re-adds complete (jobTotal = ep + hrs×rate + parts sell); admin list in Ajustes→Catálogo.
- **Recuperar denegados:** "Cliente aprobó — mover a servicios" btn per denegado in detail
  (real index into o.denegados, skips auto&&!confirmed). apruebaDen: splice→push servicio→
  recalcROTotal (sub×(1-desc)×1.115); if estado was pagado → abonado=old total, estado pendiente.
  **Bug caught by smoke: abonado must be SET to old total, not +=** (double-counted with prior abonos).
- **Contable:** P&L row "IVU cobrado (11.5%)" (Σ total−total/1.115, skips abiertas) +
  buildContableCSV(ym)/exportContableCSV (BOM literal + comment, ORDENES w/ subtotal/IVU/total/técnico
  + GASTOS + TOTALs).
- **Seguimientos:** type 'den' (denegados precio>0 !auto||confirmed, 30-120d, !o.segDen → waDenied)
  + type 'cita' (mañana, !c.remAt, unshifted first → waCitaRem).
- Demo mode now seeds 3 técnicos (Luis 15%/Kevin 10%/Ángel) w/ o.tecnico + relojLog + 1 saved job.
- Smoke: 76 checks green local AND live.
Sales kit same day: **Flyer-ShopFlow.pdf** in Desktop\ShopFlow-Ventas (ES, QR→WhatsApp, prices,
fundadores; Roberto vetoed the word "gringo" — keep it out of all materials).

## New 2026-07-15: MODO DEMO para vender (e745778) + kit de ventas fuera del repo
Sales-support batch. In-app: **Modo demo** — Ajustes card toggles realistic sample data
(29 órdenes over 8 weeks w/ canvas-generated fotos/firmas, citas hoy, garage in all 3 states,
inventario w/ low-stock, gastos, seguimientos incl. winback, 1 orden abierta w/ inspección) so
the app looks alive in a pitch. Real data snapshots to localStorage `sf_v1_real` and restores
exactly on exit; floating red pill "MODO DEMO — toca para salir"; cloud backup HARD-PAUSED while
`DB._demo` (scheduleCloudBackup/cloudBackup/restoreFromCloud all guarded, exportBackup warns) so
demo data can never clobber the real GitHub backup. Smoke +3 checks (seed/pause/restore) = 69
green, verified local AND live. NOTE: `enterDemo()`/`exitDemo()` call location.reload — in tests
trigger via setTimeout outside the evaluate.
Outside the repo (Desktop\ShopFlow-Ventas\): **reporte-kpi\** (node reporte.js <backup.json>
[YYYY-MM] → branded Spanish monthly KPI PDF via ShopFlow/test playwright; gen_sample.js makes a
fake taller to show prospects — this IS the "Reporte KPI $15/mes" product) and **deploy-clientes\**
(nuevo-cliente.ps1 = org repos + push app + printed manual steps; actualizar-clientes.ps1 = fleet
update; CHECKLIST.md = full ES onboarding). Deploy scripts parse-checked; need the GitHub org +
Cloudflare account (one-time manual) before first real run.

## New 2026-07-12: Catálogo de servicios editable (admin) — for selling ShopFlow to other talleres
Roberto is selling ShopFlow to other shops; each shop offers services not in the built-in menu
(alineamiento, torneo de discos, etc.). Added a per-shop catalog editor:
- **Schema:** `DB.svcsCustom` [{id:'cs-<ts>',cat,n,p,c:0}] + `DB.catsCustom` [{id:'cc-<ts>',l}]
  (guarded in loadDB + seeded in the DB literal — backward compatible).
- **Single source of truth:** `allCats()` = MC + custom cats; `getSvcs(cat)` = MS[cat] + custom svcs.
  ALL catalog readers now use these (renderROSvcMenu, renderMenuCats, renderMenuSvcs) — grep
  confirmed no direct MS/MC readers remain. Custom services get the Piezas (serviceParts) button
  for free since menú cards key off s.id.
- **Admin UI:** Ajustes → "Catálogo de servicios" card (name, price, category select incl.
  "➕ Nueva categoría…" via prompt). List shows custom svcs w/ ✏️ edit (prompt) + ✖ delete
  (confirm; deleting the last service of a custom category removes the empty category).
- **Smoke suite +3 checks** (custom svc persists+merges; custom cat renders in admin; custom svc
  selectable in RO wizard step 2). Full suite PASSES locally, page errors: none.
- Also this session: full pre-sales inspection — live==repo (git blob hash match), all 3 CDNs 200,
  smoke suite PASSED against the LIVE GitHub Pages site too.

## Last updated: 2026-07-10

## New 2026-07-10: Customer status link + online approval (self-contained, no backend)
Turns ShopFlow from an internal-only tool into a customer-facing one — honors the single-file rule.
- **`shareStatus(roId)`**: builds a compact RO snapshot (shop name + phone, RO#, first name, vehicle,
  itemized servicios, denegados as "recomendado", total, and a progress step derived from the garage
  state working/ready/entregado or the RO estado). Base64url-encodes it into `#s=<snap>` on the app's
  own URL (`_b64e`/`_b64d`, unicode-safe). Shares via WhatsApp to the customer's `tel` (or native
  share / prompt fallback). NO photos in the snapshot (keeps the URL small — a few KB).
- **`renderCustomerStatus()`**: on boot, if `location.hash` starts with `#s=`, the app renders a
  read-only customer page instead of booting the app (boot is wrapped in `else`). Shows a 4-step
  progress tracker (Recibido→En proceso→Listo→Entregado), itemized services, optional recommendations,
  total, and an **"Aprobar presupuesto"** button → `wa.me/<shopPhone>` with an approval message
  (order # + total). Needs `settings.shopPhone` set in Ajustes for the approve button to appear.
- Button **"Compartir estado con cliente"** added to RO detail (before the PDF button).
- E2E verified via Playwright (seeded RO → share URL → customer view renders, approve links back to
  shop). Full smoke suite still PASSES (page errors: none). No schema change (snapshot is derived).
- **Note:** the boot only reads the hash at load, so a customer must open the link cold (correct for
  the use case). Roberto must set his shop phone in Ajustes for approvals to route back to him.

## New 2026-07-10 (3rd pass): FULL INSPECTION (Roberto promoting it — must be bug-free) + real bug fixed
Deep E2E inspection via Playwright. **REAL BUG FOUND + FIXED:** the Tabler icons CDN URL was wrong
(`.../3.19.0/tabler-icons.min.css` → 404), so EVERY `<i class="ti">` icon rendered blank the whole time.
Correct path = `.../3.19.0/dist/tabler-icons.min.css` (verified font+glyphs now load). Bumped SW
CACHE_V v1→v2 so installed iPads re-fetch. Commit 7a72e6e.
**Verified GREEN:** all 11 screens render (no errors); git clean + live==repo; smoke suite PASSES
(page errors none); **signatures: real canvas ink captured → sig1 freezes auth1(services+total)+terms →
both persist to localStorage → PDF embeds them (valid 807KB PDF, 4 image XObjects).** saveRO persists.
The scary "112 console errors" during testing were a SELF-INFLICTED bad monkey-patch of jsPDF in the
test harness, NOT an app bug (gone after reload). **App is client-ready/clean.**

## New 2026-07-10 (2nd pass): Route order + partial-payment balances — BOTH SHIPPED
- **Route order:** `rutaHoy()` opens Google Maps with today's `agendada` citas that have a `direccion`,
  chained as a driving route (last = destination, rest = waypoints, origin = tu ubicación). "Ruta de hoy
  (N paradas)" button in the citas screen (shown when today's citas have addresses). Each cita's address
  is now a tappable Google Maps search link. Uses the existing `direccion` field — no schema change.
- **Balances / partial payments:** new `o.abonado` (guard-free, `o.abonado||0` everywhere).
  `registrarAbono(roId)` records a partial payment; auto-marks PAGADO when abonado >= total. RO detail
  (pendiente) shows an Abonado/Balance box + "Registrar abono" button; "Marcar PAGADO" now shows the
  remaining balance. `markPaid` sets abonado=total. Receipt PDF prints "Abonado / BALANCE PENDIENTE"
  when partially paid (`abonado` added to the reExportPDF RO mapping).
- Verified E2E via Playwright (route URL built correctly; $80 abono on $200 → balance $120 pendiente →
  +$120 → pagado). Full smoke suite PASSES (page errors: none). **All 5 Pit Stop items now done.**

## Still open on Pit Stop (asked but not yet built — next session):
- (all 5 done) — Also live: public booking page (Desktop/PitStop-Web, artifact e4af4ab5) + fleet
  outreach playbook (Desktop/PitStop-Fleet-Outreach.md).

## Last updated: 2026-07-09

## New 2026-07-09: v1.4 — the "client-ready" feature pack (gap analysis vs Shopmonkey/Tekmetric/AutoLeap)
Six features added in one pass, all end-to-end tested + covered by new smoke checks (suite now 60):
- **Citas/Agenda**: new `citas` screen (create/confirm/complete/no-show/delete), `DB.citas`,
  home shows "Citas de hoy" + tile counter, WhatsApp confirmation (`waCita`), and
  **"Iniciar RO"** prefills the wizard from the cita (parses "2019 Honda Civic" → year/make/model)
  and marks the cita completada. `_citaPrefill` applied in `initRO`.
- **Seguimientos** (home queue, `getSeguimientos()`): 3-day post-service follow-up (`waFollowUp`,
  stamps `o.segFu`) → then Google-review request (`waReview`, needs `settings.reviewLink`,
  stamps `o.segRev`) → 6-month win-back per client (`waWinback`, stamps `c.winbackAt`, 90d cooldown).
- **DVI**: `waDVI(roId)` WhatsApp summary (verde count, amarillo/rojo lists w/ inspection notes +
  presupuesto from denegados) and `dviPDF(roId)` full inspection PDF (colored sections, photos ≤6,
  courtesy disclaimer) via `sharePDFDoc` (native sheet, falls back to download). Buttons in RO detail
  appear when the RO has inspection data.
- **Cobros/ATH Móvil**: Ajustes card "Cobros y reseñas" → `settings.athMovil` + `settings.reviewLink`.
  "Cobrar por WhatsApp" button on pendiente ROs (`waCobro`: total + ATH number). `markPaid` now
  prompts for the actual payment method (prefilled with RO's método).
- **KPIs**: new Finanzas tab (f-kpi): ticket promedio 90d, approval rate (aprobado$ vs denegado$),
  x cobrar, 8-week revenue bar chart (CSS only, single green hue), top 5 servicios by revenue,
  client retention (repeat %).
- **VIN decode**: `decodeVIN` now calls NHTSA vPIC (free, CORS-ok) at 17 chars (auto-fires from the
  VIN input), autofills empty año/marca/modelo + shows trim/engine; falls back to old WMI decode
  offline (`decodeVINLocal`). Verified against the real API (1HGCM82633A004352 → 2003 Honda Accord).
Schema adds (all backward-compatible, guarded in loadDB): `DB.citas`, `o.segFu/segRev`, `c.winbackAt`,
`settings.athMovil/reviewLink`. Also fixed favicon 404 (only console error found in the 07-09 diagnostic).


## New 2026-07-03 (later 4): Real intake flow + work order
- Wizard order now matches the shop: Cliente → Fotos → **Servicios → Estimado → FIRMA de
  autorización** → Inspección → Denegados → Firma final → Cierre. Services + prices exist BEFORE
  the customer signs (diag $80 case; oil+coolant upsell case).
- `RO.auth1` frozen at signature: itemized services (svc price, labor h × rate, parts) + total.
- `workOrderPDF()`: ORDEN DE TRABAJO with prices + embedded authorization signature — printer
  button in wizard nav + abierta detail. Paper copy for the car/técnico.
- `techNotes` prints on receipt (NOTAS), work order, and RO detail. "+ Servicio manual" button.
- Step-index hooks moved: buildEstSum n===3, renderAutoRecs/DenList n===6. saveRO redirect gotoStep(2).
- **Pages deploy note**: deploy-step failures were the ~10-deploys/hour Pages rate limit (build job
  was green). If deploy fails: wait for the hour window, next push retriggers. .nojekyll added anyway.
- Smoke = 49 checks.

## New 2026-07-03 (later 3): Offline PWA + WhatsApp + payment tracking
- **Offline**: sw.js (network-first shell, cache-first CDN/assets — bump CACHE_V on strategy change)
  + manifest.json + icons (180/192/512). App verified loading fully with network cut. Installable
  from Safari "Add to Home Screen". NOTE: single-file rule now has 3 sanctioned satellites
  (sw.js, manifest.json, icons) — no build step, still no npm deps.
- **WhatsApp** (wa.me deep links, no backend): "Enviar por WhatsApp" in RO detail (receipt summary;
  PDF still shared via native sheet), green "Recordar" button on home maintenance notifs
  (pre-written reminder). waNum() normalizes PR 10-digit → 1XXXXXXXXXX.
- **Payment tracking**: new ROs default estado 'pendiente' (select synced at pane build AND step 6,
  Pendiente first option); green "Marcar PAGADO" button in detail sets estado+pagadoFecha.
  "Hoy"/"Por cobrar" tiles now reflect reality.
- Smoke test now 44 checks + separate offline reload verification.

## New 2026-07-03 (later 2): Cloud backup + terms v3
- **Auto-backup to private GitHub repo**: every saveDB schedules a push (45s debounce) of the full
  DB (minus aiKey + backup token) to `shopflow_backup.json` in a user-owned PRIVATE repo via the
  GitHub contents API. Ajustes card: repo + fine-grained token (Contents R/W, single repo),
  status w/ last-backup time, "Respaldar ahora" and "Restaurar" (restore keeps local secrets).
  Git history of the backup repo = point-in-time recovery. NOT yet live-tested against the real
  GitHub API — Roberto must create repo + token and hit "Respaldar ahora" once to confirm.
- **TERMS_VERSION=3**: customer-supplied-parts jobs now carry NO warranty at all (parts or labor);
  30d/1,000mi warranty applies only when Pit Stop supplied the part. Old ROs keep their frozen v2.
- Smoke test now 37 checks.

## New 2026-07-03 (later): Terms version-stamping + 30-day warranty + photo evidence
- `TERMS_VERSION=2` / `TERMS_DATE` constants; DISC clause 2 now covers **mano de obra y piezas
  suplidas por Pit Stop, 30 días / 1,000 millas**, excludes customer parts / wear items / misuse.
- On first signature, the current terms text is FROZEN into `RO.terms` {v, fecha, text}. PDFs print
  the frozen text with "v2 — vigentes y aceptados al firmar (fecha)". Editing DISC later never
  changes what old ROs show. When editing terms in the future: bump TERMS_VERSION + TERMS_DATE.
- Photos are now `{d: dataURL, t: ISO}` (old string format still supported via fotoSrc/fotoTime).
  Capture timestamp shows on wizard grid, RO detail "Fotos de entrada" gallery, and the new
  full-screen viewer (tap thumbnail → prev/next + "Capturada: <fecha completa>").
- Smoke test now 34 checks.

## New 2026-07-03: Open RO (draft save) + real signature persistence — "the legal SAVE button"
- Signature pads now persist the actual ink (canvas → PNG dataURL in `RO.sigData`) plus signing
  timestamp (`RO.sigTimes`) the moment the customer lifts their finger. Survives app close.
- 💾 button in the wizard nav = `saveOpenRO()`: saves at ANY step (only requires client name),
  estado `'abierta'`, upserts by RO id. Blue "Abierta" badge in Órdenes/Historial/detail.
- RO detail for abiertas: shows stored signature images w/ timestamps + "Continuar orden" button
  → `continueRO()` reloads everything into the wizard (fields, inspection, photos, signatures re-drawn).
- Completing a resumed RO upserts (no duplicates), creates the garage entry once, estado from the
  Estimado select. PDFs now embed BOTH stored signatures with real signing timestamps (re-export
  works forever, no more "(Sin firma digital capturada)").
- Photos now compressed on capture (max 1280px, JPEG 72%) — protects localStorage quota.
- `saveDB()` failure is no longer silent: loud alert telling the user to export backup + free space.
- Smoke test extended to 29 checks covering the full draft lifecycle.

## Previous: 2026-07-02

## What's built and verified working
- 10 screens: home dashboard, RO wizard (9 steps), garage, órdenes, clientes, menú/POS,
  finanzas (P&L/suplidores/inventario/gastos), historial (día/todas/clientes), inventario, ajustes.
- Full RO lifecycle verified end-to-end with headless browser (2026-07-02): create → canvas
  signatures → 36-point inspection → services + IVU 11.5% math → save → garage
  working→ready→entregado → PDF generate/download/re-export → delete w/ confirm.
- Backup export/import, quick orders from menú, client auto-save, VIN scanner modal (needs camera).

## Fixed 2026-07-02 (full diagnostic + repair session)
1. AI features (diagnóstico, part suggest/describe, labor estimate): were calling the Anthropic API
   with no key/headers — never worked. Now: shared `aiFetch()` helper, user API key in Ajustes
   (localStorage only), correct headers incl. `anthropic-dangerous-direct-browser-access`,
   model `claude-opus-4-8`, graceful "configura tu key" message when unset.
2. `renderAutoRecs` was called but never defined (JS error on Denegados step; feature dead).
   Implemented: red inspection items now auto-appear in Denegados with price input + Registrar.
3. Inventario "Agregar" was dead (guard on nonexistent `#inv-form`). Removed — modal opens.
4. Órdenes cards had no tap handler. Now reuse `roCardHTML` → tap opens RO detail + PDF re-export.
5. Deleting an RO now removes its garage entry (was orphaned as "working"); garage entries carry
   `roId`. Totals rounded to 2 decimals on save.

## Next 3 things
1. Have Roberto add his Anthropic API key in Ajustes and confirm the 4 AI buttons live on the iPad.
2. Consider a "Pendiente"-first workflow: RO defaults to estado "pagado" — counts revenue before
   the customer pays. Maybe default "pendiente" + one-tap "marcar pagado" in RO detail.
3. SaaS groundwork: multi-shop data model (namespace localStorage key per shop / move to backend).

## Current known quirks (not bugs)
- VIN scanner requires camera permission; in-browser test environments show a harmless "Not supported".
- AI features require the user's own API key; keep it out of the repo (public!).

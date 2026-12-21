# Sistema Institucional de Matrícula CLM 2027, Prematrícula Técnica y Portal Web

Plataforma web oficial del **Centro Cultural y Politécnico José Coronel Urtecho — *"¡No Volverá el Pasado!"*** (**Tecnológico Nacional · INATEC**, Managua, Nicaragua).

Combina un **Portal Web Institucional público** de presentación del centro con un **Sistema Multiusuario de Gestión de Matrículas CLM 2027 y Prematrícula Técnica** en tiempo real, diseñado para alta disponibilidad, trabajo concurrente de 30+ usuarios simultáneos, contingencia sin Internet (PWA) y respaldo automático 3-2-1.

---

## Enlaces de Producción (Alta Disponibilidad)

Ambos enlaces están conectados en vivo a la **misma base de datos de Supabase**. El personal puede matricular desde cualquiera de los dos simultáneamente y todos los consecutivos, cupos, contadores y reportes se sincronizan en tiempo real:

| Entorno | Dirección | Función |
|---|---|---|
| **Principal (Cloudflare Workers)** | `https://matriculas.matriculasccypjcu-pages-dev.workers.dev/` | Portal público + acceso al sistema principal |
| **Espejo / Plan B (Vercel)** | `https://matriculas-mqnl.vercel.app/` | Respaldo instantáneo ante fallos de red/CDN |
| **Base de Datos Principal** | **Supabase** (PostgreSQL 17 · Auth · Realtime · RLS · Edge Functions) | Operación en vivo |
| **Base de Datos de Respaldo** | **Neon Postgres** (GitHub Actions nocturno 11:00 p. m. Nicaragua) | Respaldo diario automático (60 días) + *keep-alive* |

---

## Contenido

1. [Módulos y capacidades del sistema](#módulos-y-capacidades-del-sistema)
2. [Roles y matriz de permisos](#roles-y-matriz-de-permisos)
3. [Reglas institucionales de operación](#reglas-institucionales-de-operación)
4. [Estrategia de respaldo 3-2-1 y contingencia offline](#estrategia-de-respaldo-3-2-1-y-contingencia-offline)
5. [Seguridad en capas](#seguridad-en-capas)
6. [Estructura del proyecto](#estructura-del-proyecto)
7. [Instalación y ejecución local](#instalación-y-ejecución-local)
8. [Configuración en Supabase, Neon, Cloudflare y Vercel](#configuración-en-supabase-neon-cloudflare-y-vercel)
9. [Documentación adicional](#documentación-adicional)

---

## Módulos y capacidades del sistema

| Módulo | Archivo | Qué hace |
|---|---|---|
| **Portal Web Institucional** | `frontend/index.html` | Portada pública oficial del centro con logos oficiales (Gobierno e INATEC), carrusel automático de fotografías reales verificadas de `tecnacional.edu.ni`, cifras oficiales de infraestructura (`49` espacios didácticos, `32` aulas/salones, `14` laboratorios/talleres, `3` salas multiusos), 3 sectores formativos, galería interactiva con visor Lightbox, noticias verificadas de INATEC, teléfonos oficiales, enlaces legales discretos y botón único **`INICIAR SESIÓN`**. |
| **Marco Legal y Créditos** | `frontend/legal.html` | Página institucional limpia con **Política de Privacidad (Ley N.º 787 de Nicaragua)**, **Términos de Uso**, **Aviso Legal** y **Créditos del Sistema (`v2.7.0` — Oscar Elieser Chamorro Guzmán)**. |
| **Inicio de sesión** | `frontend/login.html` | Acceso institucional mediante correo electrónico o usuario corto (ej. `dfuente`, `cmurillo`), validación de cuenta activa y registro de último acceso. Al cerrar sesión desde cualquier módulo, regresa al Portal Institucional. |
| **Panel principal** | `frontend/panel.html` | Resumen ejecutivo en tiempo real de estudiantes registrados, matrículas realizadas, cursos disponibles y cupos disponibles, con accesos directos filtrados dinámicamente según los permisos de cada usuario. |
| **Matrículas CLM 2027** | `frontend/matriculas.html` | Ficha oficial editable (Secciones I–VI) con autocompletado inteligente por cédula, detección de conflictos de horario/duplicados, los 17 departamentos y 153 municipios de Nicaragua, validación de cupos en vivo, guardado automático al pulsar **`Imprimir carta`**, impresión ajustada a **1 sola hoja tamaño Carta (letra 12px)** y **código QR único** de verificación por matrícula. |
| **Prematrícula Técnica** | `frontend/prematriculas.html` | Módulo independiente para carreras técnicas (*Técnico General* y *Técnico Especialista* en *Comercio y Servicio* e *Industria y Construcción*), con consecutivo propio `PM-2027-0001`, ficha imprimible tamaño Carta con QR único, estados (`PENDIENTE`, `CONFIRMADA`, `NO CONTINÚA`, `ANULADA`), acciones rápidas **`✓ Confirmar`** y **`→ Pasar a CLM`** en 1 clic, y auditoría separada. |
| **Submódulos de Prematrícula** | `prematricula-dashboard.html`<br>`prematricula-registro.html`<br>`prematricula-anulaciones.html` | **Dashboard de Prematrícula** (conteo por especialidad, sector y turno separados: Matutino, Vespertino, Sábado y Domingo), **Registro general** (47 columnas, filtros, carga a ficha y exportación Excel/CSV) y **Anulaciones** (historial conservado con motivos y responsables). |
| **Estudiantes (Base 56 cols)** | `frontend/estudiantes.html` | Base de datos oficial sincronizada en tiempo real con las **56 columnas exactas** de la hoja de matrícula CLM. Permite vista completa o resumida, búsqueda/filtros por sector, turno, estado y responsable, y descarga directa en **Excel oficial (`.xls`)**. |
| **Cursos, Oferta y Metas** | `frontend/cursos.html` | Catálogo oficial de **106 cursos** (27 Arte y Cultura, 62 Comercio y Servicio, 17 Industria y Construcción), metas independientes por turno, edición manual rápida de becas/metas (`Enter` para guardar), botón **`🧹 Metas en 0`**, importación/exportación Excel y **Dashboard de Cursos** en tiempo real con semáforo de avance y control de cupos adicionales. |
| **Reportes de Dirección** | `frontend/reportes.html` | Consolidado gerencial en tiempo real por sector, curso, turno y rango de fechas, con opción de incluir listado detallado de estudiantes y exportación a Excel y PDF/impresión. |
| **Alertas en tiempo real (`🔔`)** | Global en barra superior | Notificaciones flotantes instantáneas tipo móvil (cerrables con `×`) con **bienvenida única por usuario** en su primer ingreso, avisos de cupos adicionales, comunicados oficiales y metas cumplidas, con historial aislado por cuenta en la campanita. |
| **🤖 Alertas Inteligentes CLM** | Dock flotante (`team-assistant.js`) | Monitoreo operativo en vivo: alerta cursos con **0 matrículas**, cursos en **últimos 3 cupos** y celebra **🏆 ¡Misión cumplida!** al llegar al 100%. Los datos globales de avance son visibles **exclusivamente para Dirección** (`ADMINISTRADOR` y `SUPERADMINISTRADOR`). |
| **💬 Mensajería del Equipo (estilo WhatsApp)** | Dock flotante (`team-assistant.js`) | **Chat Privado 1-a-1** estilo WhatsApp (lista de contactos con buscador, estado **en línea**, burbujas verdes con `✓✓`, minimizar `—`, vaciar chat `🧹` y eliminar mensaje propio `🗑`) blindado con RLS en PostgreSQL + pestaña **📢 Comunicados Oficiales** exclusiva para Administración/Superadministrador. |
| **Usuarios y Presencia en vivo** | `frontend/usuarios.html` | Creación y eliminación de cuentas vía Edge Functions seguras, asignación de roles y contraseñas (exclusivo Administración/Superadmin), activación/desactivación, último acceso real e indicador **`Conectados ahora`** en tiempo real (Supabase Realtime Presence). |
| **Permisos** | `frontend/permisos.html` | Control granular de módulos visibles y accesibles por cada usuario (bloqueando tanto el menú como la ruta directa) y autorizaciones puntuales sobre matrículas de terceros. |
| **Auditoría, Sesiones y Respaldos** | `frontend/auditoria.html` | Control de **Sesiones Activas 2027** (TTL 30 min y liberación manual), **Anulaciones 2027**, **Bitácora de Auditoría**, botón **`📊 Descargar Excel de cierre (Drive / OneDrive)`** y panel exclusivo de Superadministrador para **Respaldo `.json`, Restauración, Eliminación de respaldos, Reinicio a 0 y Restablecimiento de Fábrica a Cero** (con confirmación `FABRICA`). |
| **Guía de uso** | `frontend/guia-uso.html` | Manual operativo paso a paso integrado en el sistema e imprimible, cubriendo desde el acceso hasta respaldos de cierre y contingencia offline. |

---

## Roles y matriz de permisos

La autorización se aplica simultáneamente en la interfaz y en la base de datos mediante políticas **RLS (Row Level Security)** y Edge Functions verificadas en servidor:

| Funcionalidad | Superadministrador | Administrador | Colaborador | Auditor |
|---|:---:|:---:|:---:|:---:|
| Consultar matrículas y prematrículas | Sí | Sí | Sí | Sí |
| Registrar / editar / anular matrículas | Sí | Sí | Sí (propias o autorizadas) | No |
| Registrar / editar / anular prematrículas | Sí | Sí | Sí (propias o autorizadas) | No |
| Administrar catálogo, cursos, metas y cupos | Sí | Sí | No | No |
| Crear usuarios y cambiar contraseñas | Sí | Sí (sin tocar Superadmin) | No | No |
| Asignar roles y permisos de módulos | Todos | Admin / Collab / Auditor | No | No |
| Consultar reportes y dashboard | Sí | Sí | Según permiso | Sí |
| Consultar auditoría, sesiones y Excel de cierre | Sí | Sí | No | Sí |
| Respaldar, restaurar, eliminar respaldos o reiniciar a 0 | **Exclusivo** | No | No | No |

> **Reglas de seguridad de cuenta:** Anular un registro **nunca** lo elimina; conserva datos, motivo obligatorio, usuario responsable y fecha/hora. Por seguridad institucional, los colaboradores no pueden cambiar su propia contraseña ni la de terceros; únicamente **Superadministrador** y **Administrador** gestionan contraseñas.

---

## Reglas institucionales de operación

- **Consecutivos sin reutilización:** Los números de Matrícula CLM (`01`, `02`, `03`…) y Prematrícula Técnica (`PM-2027-0001`…) se asignan automáticamente en base de datos y nunca se reutilizan tras una anulación. Probado bajo carga real con **30 usuarios simultáneos** (`60/60` registros exitosos en < 1 segundo sin duplicados).
- **Sesión unificada por usuario:** Cada usuario recibe un código de hoja personal único compartido entre Matrículas CLM, Prematrícula Técnica y Sesiones Activas, manteniendo ambas bases separadas.
- **Nombre oficial en documentos:** En *Responsable que atiende*, *Firma y sello* y pie de impresión siempre aparece el **nombre completo oficial** del usuario activo.
- **Control de metas por turno y cupos adicionales:**
  - Los turnos de sábado (`Sábado Matutino`, `Sábado Vespertino`, `Sábado Todo el Día`) contabilizan en la meta de **Sabatino**; los de domingo en **Dominical**.
  - Al completarse la meta base de un curso/turno, el sistema dispara una **notificación global en tiempo real** habilitando **cupos adicionales fuera de sistema** (**+3** en Arte y Cultura; **+5** en Comercio e Industria) e inserta automáticamente el aviso oficial en *Observaciones*.
  - Los cupos adicionales no alteran las metas oficiales de Reportes; al agotarse, el sistema bloquea nuevas matrículas en ese turno.
- **Cierre automático por inactividad:** Tras 30 minutos sin actividad, la sesión se cierra de forma segura y redirige al Portal Institucional.

---

## Estrategia de respaldo 3-2-1 y contingencia offline

1. **Respaldo en vivo (Base Principal):** Supabase PostgreSQL 17 con transacciones atómicas y Realtime.
2. **Respaldo nocturno automático (Base Secundaria):** El flujo [`.github/workflows/daily-backup.yml`](.github/workflows/daily-backup.yml) ejecuta [`scripts/backup_to_neon.mjs`](scripts/backup_to_neon.mjs) todas las noches a las **11:00 p. m. hora Nicaragua (`05:00 UTC`)**, guardando una copia completa JSONB (`students`, `enrollments`, `technical_pre_enrollments`, `clm_catalog_offerings`, `profiles`) en **Neon Postgres** (`public.clm_daily_backups`, historial rotativo de 60 días) y manteniendo activa la instancia de Supabase.
3. **Respaldo manual de cierre de turno (Drive / OneDrive / USB):** En **Auditoría → Respaldo y Reinicio (0)**, el botón **`📊 Descargar Excel de cierre (Drive / OneDrive)`** exporta en 1 clic ambas bases con fecha y hora, y el respaldo `.json` permite restauración completa punto-a-punto.
4. **Contingencia sin Internet (PWA Offline):** El Service Worker (`frontend/public/sw.js`) mantiene el sistema operable y almacena en cola local cualquier registro capturado durante cortes breves de red, sincronizándolo automáticamente al volver la conexión.

---

## Seguridad en capas

- **Cabeceras de seguridad HTTP (`vercel.json`):** `Strict-Transport-Security (HSTS)`, `Content-Security-Policy (CSP)`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy` y `Cross-Origin-Resource-Policy`.
- **Row Level Security (RLS)** en todas las tablas de Supabase y validación estricta de permisos en **4 Edge Functions** (`admin-create-user`, `admin-reset-password`, `admin-delete-user`, `admin-system-reset`) con CORS restringido a los dominios oficiales de Cloudflare y Vercel.
- Ninguna clave privada (`service_role`, `DATABASE_URL`) ni respaldo personal (`RESPALDO_*.json`, `backup-artifacts/`) se sube al repositorio (protegido en `.gitignore`).

---

## Estructura del proyecto

```text
MATRICULAS-2027/
├── .github/workflows/
│   └── daily-backup.yml              # Respaldo nocturno automático Supabase -> Neon (11:00 p. m.)
├── scripts/
│   └── backup_to_neon.mjs            # Script de respaldo completo + keep-alive Supabase
├── frontend/
│   ├── assets/img/                   # Logotipos oficiales (INATEC, Gobierno, JCU)
│   ├── assets/portal/                # Fotografías reales verificadas del centro (tecnacional.edu.ni)
│   ├── css/                          # Estilos por módulo, portal.css, motion.css e impresión
│   ├── js/                           # Lógica modular (*-core.js, portal-core.js, smart-enhancements.js, team-assistant.js, qr-mini.js, motion.js)
│   ├── public/                       # Favicons INATEC, manifest.webmanifest, sw.js (PWA) y vendor/
│   ├── index.html                    # Portal Web Institucional público
│   ├── legal.html                    # Privacidad (Ley 787), Términos, Aviso Legal y Créditos
│   ├── login.html                    # Acceso institucional
│   ├── panel.html                    # Panel principal autenticado
│   ├── matriculas.html               # Ficha oficial de Matrículas CLM 2027
│   ├── prematriculas.html            # Ficha de Prematrícula Técnica
│   ├── prematricula-dashboard.html   # Dashboard de Prematrícula Técnica
│   ├── prematricula-registro.html    # Registro general de Prematrícula (47 cols)
│   ├── prematricula-anulaciones.html # Historial de anulaciones de Prematrícula
│   ├── estudiantes.html              # Base de datos oficial CLM (56 columnas)
│   ├── cursos.html                   # Cursos, Oferta, Metas y Dashboard de Cursos
│   ├── reportes.html                 # Reportes de Dirección (Excel y PDF)
│   ├── usuarios.html                 # Administración de usuarios, roles y presencia en vivo
│   ├── permisos.html                 # Permisos granulares por módulo y matrícula
│   ├── auditoria.html                # Sesiones activas, anulaciones, bitácora y respaldos
│   └── guia-uso.html                 # Manual operativo paso a paso integrado
├── supabase/
│   ├── migrations/                   # Migraciones SQL ordenadas (esquema, vistas, triggers, RLS)
│   └── functions/                    # Edge Functions (create, reset-password, delete, system-reset)
├── documentacion/
│   ├── FASES.md                      # Plan de fases e hitos del proyecto
│   └── SEGURIDAD.md                  # Arquitectura de seguridad, RLS y credenciales
├── vercel.json                       # Configuración Vercel + cabeceras de seguridad
├── wrangler.jsonc                    # Configuración Cloudflare Workers Assets
├── vite.config.js                    # Configuración multi-entrada Vite
└── .env.example                      # Plantilla de variables públicas de Supabase
```

---

## Instalación y ejecución local

### Requisitos previos
- **Node.js** 18 o superior y **npm**.

### Pasos
1. Clonar el repositorio e instalar dependencias:
   ```bash
   git clone https://github.com/byoscarelieser-coder/MATRICULAS.git
   cd MATRICULAS
   npm install
   ```
2. Configurar variables de entorno (opcional para modo Supabase):
   - Copiar `.env.example` como `.env.local` y completar `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
3. Ejecutar en desarrollo:
   ```bash
   npm run dev
   ```
4. Compilar para producción (`dist/`):
   ```bash
   npm run build
   ```
5. Vista previa de producción:
   ```bash
   npm run preview
   ```

> También funciona con **VS Code Live Server** abriendo `frontend/index.html` (Portal Institucional) o `frontend/login.html`.

---

## Configuración en Supabase, Neon, Cloudflare y Vercel

1. **Supabase:** aplicar las migraciones SQL de `supabase/migrations/` en orden y desplegar las 4 Edge Functions (`admin-create-user`, `admin-reset-password`, `admin-delete-user`, `admin-system-reset`).
2. **Cloudflare Workers y Vercel:** configurar las 2 variables públicas `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`; ambos despliegan automáticamente en cada `git push` a `main`.
3. **GitHub Actions (Respaldo automático a Neon):** agregar en *Settings → Secrets and variables → Actions* los secretos `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` y `DATABASE_URL_UNPOOLED` (o `NEON_DATABASE_URL`).

---

## Documentación adicional

- [Plan de fases del proyecto (`documentacion/FASES.md`)](documentacion/FASES.md)
- [Políticas de seguridad y arquitectura (`documentacion/SEGURIDAD.md`)](documentacion/SEGURIDAD.md)
- Manual operativo paso a paso integrado en el sistema: [`frontend/guia-uso.html`](frontend/guia-uso.html)

---

*Versión **v2.7.0 — Edición CLM 2027** · Autor y Desarrollo: **Oscar Elieser Chamorro Guzmán** · Centro Cultural y Politécnico José Coronel Urtecho — «¡No Volverá el Pasado!» · Tecnológico Nacional (INATEC) · Managua, Nicaragua*

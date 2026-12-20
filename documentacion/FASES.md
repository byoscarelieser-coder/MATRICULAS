# Auditoría y estado del proyecto

## Estructura existente auditada

- `frontend/login.html`, `frontend/index.html`, `frontend/usuarios.html` y sus hojas CSS son el prototipo institucional original. Se conservaron como base.
- Los archivos JS originales eran mayormente mensajes de demostración y validación local; acceso y panel ahora se conectan mediante el cliente Supabase en `frontend/js/supabase.js`.
- `backend/*.gs` están vacíos. `.clasp.json` sí contiene un identificador de proyecto Apps Script, por lo que no se ejecutó publicación con clasp.
- `documentacion/` no tenía guía de ejecución. La carpeta original no contiene `.git` ni remoto configurado.

## Estado por módulos

| Módulo | Estado | Pendiente |
|---|---|---|
| Acceso | Implementación frontend | Configurar Auth, SMTP, redirect URLs y probar sesión/recuperación. |
| Sesión y permisos | Parcial | Perfil consultado; validar migración en PostgreSQL y probar RLS por rol. |
| Panel | Parcial | Conteos reales implementados; tendencias y actividad reciente pendientes. |
| Usuarios | Parcial | Consulta/filtros/cambios sujetos a RLS e invitación vía Edge Function. Falta desplegar función y probar correos; último acceso no se obtiene del perfil. |
| Catálogos | Esquema PostgreSQL inicial | Falta UI CRUD y catálogos oficiales verificados. |
| Estudiantes | Esquema adaptado a Ficha 2027 | Secciones I y II completas integradas en `matriculas.html` (incluye búsqueda por cédula); pendiente módulo independiente de expedientes. |
| Matrículas | Ficha Oficial 2027 implementada | Migración `202612190002_ficha_matricula_2027.sql` (Secciones I–VI, RPCs atómicas y vista `enrollment_sheets_view`) + interfaz `frontend/matriculas.html` con captura, vista hoja oficial imprimible en Carta/PDF y listado con edición/anulación auditada. Pendiente pruebas concurrentes contra Supabase real. |
| Auditoría | Esquema inicial | Falta visor UI y revisión de eventos con datos de prueba. |
| Reportes | Parcial | `reportes.html` mantiene su resumen; el submenu Dashboard de Cursos usa la tabla de oferta existente, con filtros por indicador/sector/turno/estado y exportación. |
| Dashboard de Cursos | Implementado sobre `cursos.html` | Incluye metas por turno, total de becas, horario/fecha, matrículas, disponibles, estado de cupo y alta/edición. Eliminación reservada al superadministrador; migración 011 añade auditoría en DB. |
| Validación de compilación | Completada | `npm install` y `npm run build` completaron correctamente. No se ha aplicado la migración ni se han probado sesiones/RLS contra Supabase. |
| GitHub | Pendiente | La carpeta no tiene `.git`; verificar remoto oficial y estado antes de iniciar/clonar. |
| Publicación | No iniciada | No configurar dominio/hosting hasta completar pruebas y aprobación institucional. |

## Cambios hechos en esta fase

Se añadió configuración Vite en la raíz con `frontend/` como raíz de desarrollo, `.env.example`, cliente Supabase, autenticación real, consultas al panel, administración básica de perfiles, Edge Function de invitación y migración SQL. Se conservaron los archivos preexistentes; no se cargaron datos ficticios ni se ejecutó ningún cambio remoto.

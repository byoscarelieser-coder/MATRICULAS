# Seguridad y configuración

- El navegador recibe únicamente la URL y clave pública de Supabase desde `.env.local` (`VITE_*`). Nunca incluir `service_role` en frontend, repositorio o variables `VITE_*`.
- `supabase/functions/admin-create-user` requiere `SUPABASE_URL`, `SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY` como secretos de Edge Functions; configure también `INVITE_REDIRECT_URL`.
- Deshabilitar el registro público en Supabase Auth. La función de invitación valida el JWT, perfil activo y rol administrador antes de usar Auth Admin.
- Las tablas tienen RLS. El historial no admite escritura de cliente; sus eventos se generan con trigger. Las matrículas solo se crean, editan o anulan por RPC, que valida rol y motivo.
- Los catálogos se pueden insertar/actualizar para desactivar opciones, pero no borrar con cuentas de aplicación. Estudiantes y matrículas tampoco tienen DELETE accesible.
- La secuencia PostgreSQL genera números únicos de forma concurrente; la restricción `unique(student_id, offering_id)` previene duplicar una inscripción a la misma oferta.
- Las tres cuentas reservadas están protegidas contra degradación/inactivación en el trigger de perfil. No se aprovisionan automáticamente; compruebe titularidad antes de bootstrap en Supabase.
- Antes de producción: aplicar migración primero en desarrollo, probar RLS y Edge Function con cada rol, configurar Auth/SMTP/redirecciones, revisar logs, backups y recuperación, y resolver el bootstrap de superadministradores.

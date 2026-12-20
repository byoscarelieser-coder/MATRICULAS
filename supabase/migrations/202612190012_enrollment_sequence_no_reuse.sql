-- Sincroniza la secuencia de matrículas con registros existentes y su contador
-- histórico. Ejecutar una sola vez después de las migraciones anteriores.
-- El bloqueo evita que un alta concurrente obtenga un número durante el ajuste.
do $$
declare
  v_last_value bigint;
  v_is_called boolean;
  v_max_record bigint;
  v_last_issued bigint;
  v_safe_last bigint;
begin
  if to_regclass('public.enrollments') is null or to_regclass('public.enrollment_number_seq') is null then
    raise exception 'Falta el esquema base de matrículas y su secuencia';
  end if;

  lock table public.enrollments in access exclusive mode;

  select coalesce(max(enrollment_number), 0) into v_max_record from public.enrollments;
  select last_value, is_called into v_last_value, v_is_called from public.enrollment_number_seq;
  v_last_issued := case when v_is_called then v_last_value else v_last_value - 1 end;
  v_safe_last := greatest(v_max_record, v_last_issued, 0);

  if v_safe_last = 0 then
    perform setval('public.enrollment_number_seq', 1, false);
  else
    perform setval('public.enrollment_number_seq', v_safe_last, true);
  end if;
end $$;

comment on sequence public.enrollment_number_seq is
  'Números de matrícula globales. No se reciclan al anular registros; asignación atómica con nextval.';

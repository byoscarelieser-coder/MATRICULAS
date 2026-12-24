// ============================================================================
// MATRÍCULA CLM 2027 — MEJORAS INTELIGENTES 2026
// 1) Autocompletado por cédula + alerta de duplicados / choque de horario
// 2) Código QR SVG en ficha impresa + Envío directo por WhatsApp
// 3) Contingencia Offline (PWA + cola provisional + sincronización automática)
// 4) Respaldo automático diario silencioso (Superadministrador)
// ============================================================================
import { generateQrSvg } from './qr-mini.js';

(function () {
  if (window.__CLM_SMART_LOADED__) return;
  window.__CLM_SMART_LOADED__ = true;

  const OFFLINE_QUEUE_KEY = 'clm2027_offline_provisional_queue_v1';
  const TRANSFER_KEY = 'clm2027_transfer_from_pre';
  const AUTO_BACKUP_DATE_KEY = 'clm2027_last_auto_backup_date';

  const byId = id => document.getElementById(id);
  const normId = v => String(v || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const normTxt = v => String(v || '').trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();

  function getSupabase() {
    return window.__CLM_SUPABASE_CLIENT__ || window.__CLM_SUPABASE_BRIDGE__?.supabase || null;
  }

  window.CLMOffline = {
    key: OFFLINE_QUEUE_KEY,
    read() {
      try {
        const queue = JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || '[]');
        return Array.isArray(queue) ? queue : [];
      } catch {
        return [];
      }
    },
    enqueue(item) {
      const queue = this.read();
      queue.push({
        uid: item.uid || `off-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        created_at: item.created_at || new Date().toISOString(),
        ...item,
      });
      localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
      window.dispatchEvent(new Event('clm-offline-queue-change'));
      return queue.length;
    },
  };

  // ==========================================================================
  // 0. REGISTRAR PWA SERVICE WORKER (INSTALABLE + CACHÉ OFFLINE)
  // ==========================================================================
  function registerPwa() {
    if (!('serviceWorker' in navigator)) return;
    const isSecure = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
    if (!isSecure) return;
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }

  // ==========================================================================
  // 1. AUTOCOMPLETADO POR CÉDULA + ALERTA DUPLICADO / CHOQUE DE HORARIO
  // ==========================================================================
  function fillIfEmpty(id, value) {
    if (value === null || value === undefined || value === '') return;
    const el = byId(id);
    if (!el) return;
    if (el.type === 'checkbox') return;
    if (!String(el.value || '').trim()) {
      el.value = String(value);
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  function applyStudentAutofill(src) {
    if (!src) return;
    const map = {
      first_name: src.first_name,
      second_name: src.second_name,
      last_name: src.last_name,
      second_last_name: src.second_last_name,
      identification_type: src.identification_type,
      identity_number: src.identity_number,
      birth_date: src.birth_date,
      birth_place: src.birth_place,
      nationality: src.nationality,
      sex: src.sex,
      marital_status: src.marital_status,
      ethnicity: src.ethnicity,
      language: src.language,
      disability_condition: src.disability_condition,
      home_department: src.home_department,
      home_municipality: src.home_municipality,
      district: src.district,
      community_neighborhood: src.community_neighborhood,
      residence_area: src.residence_area,
      address: src.address,
      home_phone: src.home_phone,
      phone: src.phone,
      email: src.email,
      academic_level: src.academic_level,
      profession_occupation: src.profession_occupation,
      emergency_contact_name: src.emergency_contact_name,
      emergency_contact_relationship: src.emergency_contact_relationship,
      emergency_contact_phone: src.emergency_contact_phone,
      emergency_contact_address: src.emergency_contact_address,
    };
    for (const [field, val] of Object.entries(map)) fillIfEmpty(field, val);
  }

  function initSmartStudentLookup() {
    const idInput = byId('identity_number');
    const isSheet = Boolean(byId('enrollmentForm') || byId('preForm'));
    if (!idInput || !isSheet) return;

    // Si venimos de "Pasar a CLM" desde Prematrícula, prellenar automáticamente
    if (byId('enrollmentForm')) {
      try {
        const raw = sessionStorage.getItem(TRANSFER_KEY);
        if (raw) {
          sessionStorage.removeItem(TRANSFER_KEY);
          const preData = JSON.parse(raw);
          setTimeout(() => {
            applyStudentAutofill(preData);
            showSheetSmartBanner(
              `Datos cargados desde Prematrícula Técnica (${preData.first_name || ''} ${preData.last_name || ''}). Seleccione curso y turno CLM para guardar.`,
              'info'
            );
          }, 350);
        }
      } catch {}
    }

    let activeHistory = [];
    let lastChecked = '';

    function showSheetSmartBanner(msg, kind = 'info') {
      const panel = document.querySelector('.control-panel');
      if (!panel) return;
      let box = byId('clmSmartAlertBox');
      if (!box) {
        box = document.createElement('div');
        box.id = 'clmSmartAlertBox';
        box.style.cssText =
          'margin-top:8px;padding:9px 11px;border-radius:10px;font-size:11.5px;line-height:1.4;font-weight:600;border:1px solid;';
        panel.append(box);
      }
      const styles = {
        info: 'background:#eff6ff;border-color:#93c5fd;color:#1e3a8a;',
        warn: 'background:#fffbeb;border-color:#fcd34d;color:#92400e;',
        danger: 'background:#fef2f2;border-color:#fca5a5;color:#991b1b;',
      };
      box.style.cssText =
        'margin-top:8px;padding:9px 11px;border-radius:10px;font-size:11.5px;line-height:1.4;font-weight:600;border:1px solid;' +
        (styles[kind] || styles.info);
      box.textContent = msg;
      box.hidden = false;
    }

    function checkCourseAndShiftConflict() {
      if (!activeHistory.length) return;
      const curCourse = normTxt(byId('specialty_course')?.value);
      const curShift = normTxt(byId('shift_name')?.value);
      if (!curCourse && !curShift) return;

      const sameCourse = curCourse && activeHistory.find(r => normTxt(r.specialty_course) === curCourse);
      if (sameCourse) {
        showSheetSmartBanner(
          `⚠️ POSIBLE DUPLICADO: Esta cédula ya tiene matrícula ACTIVA en "${sameCourse.specialty_course}" (${sameCourse.shift_name || 'sin turno'}).`,
          'danger'
        );
        return;
      }
      const sameShift = curShift && activeHistory.find(r => normTxt(r.shift_name) === curShift);
      if (sameShift) {
        showSheetSmartBanner(
          `⚠️ CHOQUE DE HORARIO: El estudiante ya cursa "${sameShift.specialty_course}" en el mismo turno (${sameShift.shift_name}).`,
          'warn'
        );
      }
    }

    async function lookupByIdentity() {
      // Solo autocompletar cuando estamos en modo NUEVO (no editando)
      const editId = byId('enrollmentId')?.value?.trim() || '';
      if (editId) return;

      const raw = String(idInput.value || '').trim();
      const cleaned = normId(raw);
      if (cleaned.length < 6 || cleaned === lastChecked) return;
      lastChecked = cleaned;

      const sb = getSupabase();
      if (!sb || !navigator.onLine) return;

      try {
        const { data: clmRows } = await sb
          .from('enrollment_sheets_view')
          .select('*')
          .ilike('identity_number', `%${raw.slice(-8)}%`)
          .limit(15);

        const matches = (clmRows || []).filter(r => normId(r.identity_number) === cleaned);
        if (!matches.length) {
          activeHistory = [];
          const box = byId('clmSmartAlertBox');
          if (box) box.hidden = true;
          return;
        }

        // Autocompletar datos personales del registro más reciente
        applyStudentAutofill(matches[0]);
        activeHistory = matches.filter(r => (r.status || 'ACTIVA') === 'ACTIVA');

        if (activeHistory.length) {
          const list = activeHistory.map(r => `${r.specialty_course} (${r.shift_name || '—'})`).join(', ');
          showSheetSmartBanner(
            `✅ Estudiante encontrado: datos autocompletados. Cursos activos: ${list}.`,
            'info'
          );
          checkCourseAndShiftConflict();
        } else {
          showSheetSmartBanner('✅ Datos del estudiante autocompletados desde el historial.', 'info');
        }
      } catch {}
    }

    idInput.addEventListener('blur', lookupByIdentity);
    byId('specialty_course')?.addEventListener('change', checkCourseAndShiftConflict);
    byId('shift_name')?.addEventListener('change', checkCourseAndShiftConflict);
  }

  // ==========================================================================
  // 2. CÓDIGO QR VECTORIAL ÚNICO POR MATRÍCULA EN FICHA IMPRESA
  // ==========================================================================
  function initQrOnSheet() {
    const isClm = Boolean(byId('enrollmentForm'));
    const isPre = Boolean(byId('preForm'));
    if (!isClm && !isPre) return;

    const footer = byId(isClm ? 'sheetAuditFooter' : 'prePrintFooter');
    if (footer && !byId('clmQrWrap')) {
      const wrap = document.createElement('div');
      wrap.id = 'clmQrWrap';
      wrap.style.cssText =
        'display:flex;align-items:center;justify-content:center;gap:14px;width:100%;margin-top:6px;padding-top:6px;border-top:1px dashed #cbd5e1;font-style:normal;text-align:center;';
      wrap.innerHTML =
        '<div style="font-size:8.5px;color:#334155;line-height:1.35;">' +
          '<strong>VERIFICACIÓN OFICIAL INATEC · JCU 2027</strong><br>' +
          '<span id="clmQrCaption">Código QR único de esta matrícula para verificación institucional.</span>' +
        '</div>' +
        '<div id="clmQrBox" style="flex:0 0 auto;background:#fff;padding:4px;border:1px solid #e2e8f0;border-radius:4px;line-height:0;"></div>';
      footer.insertAdjacentElement('afterend', wrap);
    }

    function updateQr() {
      const box = byId('clmQrBox');
      if (!box) return;
      const cleanVal = v => String(v || '').replace(/\s+/g, ' ').trim();
      const num = cleanVal(isClm ? byId('enrollment_number_display')?.value : byId('prePrintCode')?.value) || 'PENDIENTE';
      const ced = cleanVal(byId('identity_number')?.value) || 'S/C';
      const nom = [
        byId('first_name')?.value,
        byId('second_name')?.value,
        byId('last_name')?.value,
        byId('second_last_name')?.value,
      ].map(cleanVal).filter(Boolean).join(' ') || 'PROTAGONISTA';
      const cur = cleanVal(byId('specialty_course')?.value) || 'SIN CURSO';
      const tur = cleanVal(byId('shift_name')?.value) || 'SIN TURNO';
      const ini = cleanVal(isClm ? byId('course_start_date')?.value : byId('tentative_start_date')?.value) || '2027';
      const payload = [
        `INATEC JCU ${isClm ? 'CLM 2027' : 'PRE 2027'}`,
        `Folio: ${num}`,
        `ID: ${ced}`,
        `Nombre: ${nom}`,
        `Curso: ${cur}`,
        `Turno: ${tur}`,
        `Inicio: ${ini}`,
      ].join('\n');
      box.innerHTML = generateQrSvg(payload, 108);
      const cap = byId('clmQrCaption');
      if (cap) {
        cap.textContent = `Matrícula N.° ${num} · ${nom} · ${cur} (${tur})`;
      }
    }

    updateQr();
    window.addEventListener('beforeprint', updateQr);
    ['enrollment_number_display', 'prePrintCode', 'identity_number', 'first_name', 'second_name', 'last_name', 'second_last_name', 'specialty_course', 'shift_name', 'course_start_date', 'tentative_start_date'].forEach(id => {
      byId(id)?.addEventListener('change', updateQr);
      byId(id)?.addEventListener('input', updateQr);
    });
    // Actualizar también si el código o formulario se rellenan programáticamente (ej. al guardar o recuperar)
    const numInput = byId(isClm ? 'enrollment_number_display' : 'prePrintCode');
    if (numInput) {
      let lastSig = '';
      setInterval(() => {
        const sig = `${numInput.value}|${byId('identity_number')?.value || ''}|${byId('specialty_course')?.value || ''}|${byId('shift_name')?.value || ''}`;
        if (sig !== lastSig) {
          lastSig = sig;
          updateQr();
        }
      }, 900);
    }
  }

  // ==========================================================================
  // 3. CONTINGENCIA OFFLINE (COLA PROVISIONAL + SINCRONIZACIÓN AUTOMÁTICA)
  // ==========================================================================
  function readQueue() {
    try {
      const q = JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || '[]');
      return Array.isArray(q) ? q : [];
    } catch {
      return [];
    }
  }
  function writeQueue(q) {
    try { localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(q)); } catch {}
  }

  function captureProvisionalForm() {
    const isClm = Boolean(byId('enrollmentForm'));
    const isPre = Boolean(byId('preForm'));
    if (!isClm && !isPre) return null;

    const val = id => String(byId(id)?.value || '').trim();
    if (!val('first_name') || !val('last_name') || !val('specialty_course')) {
      window.alert('Complete al menos Primer Nombre, Primer Apellido y Curso/Especialidad para guardar el registro provisional.');
      return null;
    }

    if (isClm) {
      return {
        uid: `off-clm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kind: 'CLM',
        created_at: new Date().toISOString(),
        student: {
          first_name: val('first_name'),
          second_name: val('second_name'),
          last_name: val('last_name'),
          second_last_name: val('second_last_name'),
          identification_type: val('identification_type') || 'Cédula',
          identity_number: val('identity_number'),
          birth_date: val('birth_date') || null,
          birth_place: val('birth_place'),
          nationality: val('nationality') || 'Nicaragüense',
          sex: val('sex'),
          marital_status: val('marital_status'),
          home_department: val('home_department'),
          home_municipality: val('home_municipality'),
          district: val('district'),
          community_neighborhood: val('community_neighborhood'),
          residence_area: val('residence_area'),
          address: val('address'),
          home_phone: val('home_phone'),
          phone: val('phone'),
          email: val('email'),
          academic_level: val('academic_level'),
          is_working: val('is_working') === 'SI',
          emergency_contact_name: val('emergency_contact_name'),
          emergency_contact_relationship: val('emergency_contact_relationship'),
          emergency_contact_phone: val('emergency_contact_phone'),
          emergency_contact_address: val('emergency_contact_address'),
        },
        enrollment: {
          offering_id: null,
          enrollment_date: val('enrollment_date') || new Date().toISOString().slice(0, 10),
          training_type: val('training_type') || 'CURSO LIBRE',
          specialty_course: val('specialty_course'),
          modality: val('modality') || 'PRESENCIAL',
          shift_name: val('shift_name'),
          course_start_date: val('course_start_date') || null,
          schedule_time: val('schedule_time'),
          sector_name: val('sector_name'),
          class_days: val('class_days'),
          scholarship_type: val('scholarship_type') || 'BECA NACIONAL',
          is_repeater: Boolean(byId('is_repeater')?.checked),
          enrollment_channel: val('enrollment_channel') || 'PRESENCIAL',
          management_status: 'MATRICULADO',
          attending_staff_name: val('attending_staff_name'),
          followup_contact_phone: val('followup_contact_phone'),
          observations: `[SINCRONIZADO DESDE MODO OFFLINE] ${val('observations')}`.trim(),
        },
      };
    }

    return {
      uid: `off-pre-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind: 'PRE',
      created_at: new Date().toISOString(),
      payload: {
        academic_year: 2027,
        application_date: val('application_date') || new Date().toISOString().slice(0, 10),
        first_name: val('first_name'),
        second_name: val('second_name'),
        last_name: val('last_name'),
        second_last_name: val('second_last_name'),
        identification_type: val('identification_type') || 'Cédula',
        identity_number: val('identity_number'),
        nationality: val('nationality') || 'Nicaragüense',
        sex: val('sex'),
        home_department: val('home_department'),
        home_municipality: val('home_municipality'),
        phone: val('phone'),
        training_type: val('training_type') || 'TÉCNICO GENERAL',
        technical_sector: val('technical_sector'),
        specialty_course: val('specialty_course'),
        modality: val('modality') || 'PRESENCIAL',
        shift_name: val('shift_name'),
        preferred_schedule: val('preferred_schedule'),
        class_days: val('class_days'),
        scholarship_type: val('scholarship_type') || 'BECA NACIONAL',
        enrollment_channel: val('enrollment_channel') || 'PRESENCIAL',
        status: 'PRE_MATRICULADO',
        attending_staff_name: val('attending_staff_name'),
        followup_contact_phone: val('followup_contact_phone'),
        observations: `[SINCRONIZADO DESDE MODO OFFLINE] ${val('observations')}`.trim(),
      },
    };
  }

  function initOfflineContingency() {
    let syncing = false;

    async function syncQueue() {
      const sb = getSupabase();
      const queue = readQueue();
      if (!navigator.onLine || !sb || !queue.length || syncing) {
        renderBar();
        return;
      }
      syncing = true;
      renderBar('Sincronizando registros provisionales con Supabase…');
      const remaining = [];
      let syncedCount = 0;

      for (const item of queue) {
        try {
          if (item.kind === 'CLM') {
            const { error } = await sb.rpc('register_enrollment_sheet', {
              p_student: item.student,
              p_enrollment: item.enrollment,
            });
            if (error) throw error;
          } else if (item.kind === 'CLM_CREATE') {
            const { error } = await sb.rpc('register_enrollment_sheet', {
              p_student: item.student,
              p_enrollment: item.enrollment,
            });
            if (error) throw error;
          } else if (item.kind === 'CLM_UPDATE') {
            const { error } = await sb.rpc('update_enrollment_sheet', {
              p_enrollment_id: item.enrollment_id,
              p_student: item.student,
              p_enrollment: item.enrollment,
              p_reason: item.reason,
            });
            if (error) throw error;
          } else if (item.kind === 'CLM_CANCEL') {
            const { error } = await sb.rpc('cancel_enrollment', {
              p_enrollment_id: item.enrollment_id,
              p_reason: item.reason,
            });
            if (error) throw error;
          } else if (item.kind === 'PRE') {
            const { error } = await sb.from('technical_pre_enrollments').insert(item.payload);
            if (error) throw error;
          } else if (item.kind === 'PRE_CREATE') {
            const { error } = await sb.from('technical_pre_enrollments').insert(item.payload);
            if (error) throw error;
          } else if (item.kind === 'PRE_UPDATE') {
            const { error } = await sb.from('technical_pre_enrollments')
              .update({ ...item.payload, last_change_reason: item.reason })
              .eq('id', item.id)
              .neq('status', 'ANULADA');
            if (error) throw error;
          } else if (item.kind === 'PRE_CANCEL') {
            const { error } = await sb.from('technical_pre_enrollments')
              .update({ status: 'ANULADA', cancellation_reason: item.reason })
              .eq('id', item.id)
              .neq('status', 'ANULADA');
            if (error) throw error;
          } else {
            const { error } = await sb.from('technical_pre_enrollments').insert(item.payload);
            if (error) throw error;
          }
          syncedCount++;
        } catch {
          remaining.push(item);
        }
      }
      writeQueue(remaining);
      syncing = false;
      renderBar(syncedCount > 0 ? `✅ ${syncedCount} registro(s) provisional(es) sincronizados con Supabase.` : '');
      if (syncedCount > 0 && remaining.length === 0) {
        setTimeout(() => {
          const bar = byId('clmOfflineBar');
          if (bar && navigator.onLine && readQueue().length === 0) bar.remove();
        }, 4500);
      }
    }

    function renderBar(customText = '') {
      const queue = readQueue();
      const offline = !navigator.onLine;
      let bar = byId('clmOfflineBar');

      if (!offline && !queue.length && !customText) {
        if (bar) bar.remove();
        return;
      }

      if (!bar) {
        bar = document.createElement('div');
        bar.id = 'clmOfflineBar';
        bar.className = 'clm-offline-bar no-print';
        document.body.append(bar);
      }
      bar.classList.toggle('is-offline', offline);

      const isFormPage = Boolean(byId('enrollmentForm') || byId('preForm'));
      bar.replaceChildren();

      const txt = document.createElement('span');
      txt.textContent = customText || (offline
        ? `⚠️ Sin internet — Contingencia activa (${queue.length} pendiente(s))`
        : `🔄 ${queue.length} registro(s) provisional(es) esperando sincronización`);
      bar.append(txt);

      if (offline && isFormPage) {
        const saveOffBtn = document.createElement('button');
        saveOffBtn.type = 'button';
        saveOffBtn.textContent = '💾 Guardar provisional';
        saveOffBtn.addEventListener('click', () => {
          const rec = captureProvisionalForm();
          if (!rec) return;
          const q = readQueue();
          q.push(rec);
          writeQueue(q);
          renderBar(`💾 Guardado provisional #${q.length} (se enviará al volver el internet).`);
        });
        bar.append(saveOffBtn);
      }

      if (!offline && queue.length) {
        const syncBtn = document.createElement('button');
        syncBtn.type = 'button';
        syncBtn.textContent = syncing ? 'Sincronizando…' : '🔄 Sincronizar ahora';
        syncBtn.disabled = syncing;
        syncBtn.addEventListener('click', syncQueue);
        bar.append(syncBtn);
      }
    }

    window.addEventListener('offline', () => renderBar());
    window.addEventListener('online', () => { renderBar(); syncQueue(); });
    renderBar();
    if (navigator.onLine && readQueue().length) setTimeout(syncQueue, 1800);
  }

  // ==========================================================================
  // 4. RESPALDO AUTOMÁTICO DIARIO SILENCIOSO (SOLO SUPERADMINISTRADOR)
  // ==========================================================================
  function initDailyAutoBackup() {
    if (!byId('adminSummarySection')) return; // Solo en Panel Principal
    const today = new Date().toISOString().slice(0, 10);
    try { if (localStorage.getItem(AUTO_BACKUP_DATE_KEY) === today) return; } catch {}

    setTimeout(async () => {
      const sb = getSupabase();
      if (!sb || !navigator.onLine) return;
      try {
        const { data: { session } } = await sb.auth.getSession();
        if (!session?.user?.id) return;
        const { data: prof } = await sb.from('profiles').select('role,active').eq('id', session.user.id).maybeSingle();
        if (!prof?.active || prof.role !== 'SUPERADMINISTRADOR') return;

        // Verificar si hay registros activos hoy antes de crear respaldo diario
        const [{ count: clmCount }, { count: preCount }] = await Promise.all([
          sb.from('enrollments').select('*', { count: 'exact', head: true }),
          sb.from('technical_pre_enrollments').select('*', { count: 'exact', head: true }),
        ]);
        if ((clmCount || 0) + (preCount || 0) === 0) {
          localStorage.setItem(AUTO_BACKUP_DATE_KEY, today);
          return;
        }

        const { data: existing } = await sb
          .from('system_backups')
          .select('id')
          .gte('created_at', `${today}T00:00:00Z`)
          .ilike('reason', 'Respaldo automático diario%')
          .limit(1);

        if (!existing?.length) {
          await sb.functions.invoke('admin-system-reset', {
            body: { action: 'backup_only', scope: 'AMBOS', reason: `Respaldo automático diario (${today})` },
          });
        }
        localStorage.setItem(AUTO_BACKUP_DATE_KEY, today);
      } catch {}
    }, 3500);
  }

  // ==========================================================================
  // 5. PRESENCIA EN TIEMPO REAL (USUARIOS CONECTADOS EN VIVO EN SUPABASE)
  // ==========================================================================
  function initGlobalOnlinePresence() {
    if (window.__CLM_PRESENCE_CHANNEL__) return;
    const isAuthPage = Boolean(byId('loginForm') || byId('recoveryForm'));
    if (isAuthPage) return;

    const start = async () => {
      const sb = getSupabase();
      if (!sb || !navigator.onLine) return;
      try {
        const { data: { session } } = await sb.auth.getSession();
        if (!session?.user?.id) return;

        const { data: prof } = await sb
          .from('profiles')
          .select('id,email,full_name,role')
          .eq('id', session.user.id)
          .maybeSingle();

        const me = {
          user_id: session.user.id,
          email: (prof?.email || session.user.email || '').toLowerCase(),
          full_name: prof?.full_name || session.user.email || 'Usuario',
          role: prof?.role || '',
          page: (window.location.pathname.split('/').pop() || 'panel.html').replace('.html', ''),
          online_at: new Date().toISOString(),
        };

        const channel = sb.channel('clm2027-online-presence', {
          config: { presence: { key: me.user_id } },
        });
        window.__CLM_PRESENCE_CHANNEL__ = channel;

        const emitState = () => {
          const raw = channel.presenceState() || {};
          const users = [];
          for (const [uid, metas] of Object.entries(raw)) {
            const first = Array.isArray(metas) && metas[0] ? metas[0] : {};
            users.push({
              user_id: uid,
              email: String(first.email || '').toLowerCase(),
              full_name: first.full_name || first.email || 'Usuario',
              role: first.role || '',
              page: first.page || '',
            });
          }
          window.__CLM_ONLINE_USERS__ = users;
          window.dispatchEvent(new CustomEvent('clm-presence-sync', { detail: users }));
        };

        channel
          .on('presence', { event: 'sync' }, emitState)
          .on('presence', { event: 'join' }, emitState)
          .on('presence', { event: 'leave' }, emitState)
          .subscribe(async status => {
            if (status === 'SUBSCRIBED') {
              await channel.track(me);
              emitState();
            }
          });

        window.addEventListener('beforeunload', () => {
          try { channel.untrack(); } catch {}
        });
      } catch {}
    };

    // Esperar brevemente a que el puente de Supabase inicialice la sesión
    setTimeout(start, 600);
  }

  // ==========================================================================
  // 6. CAMPANITA DE ALERTAS EN TIEMPO REAL + NOTIFICACIONES ESTILO TELÉFONO
  // Producción limpia (sin botones de prueba). Guarda historial por alerta.
  // ==========================================================================
  function initNotificationBell() {
    if (byId('clmNotifBellBtn')) return;
    const isAuthPage = Boolean(byId('loginForm') || byId('recoveryForm'));
    if (isAuthPage) return;

    const anchor =
      document.querySelector('.topbar-right') ||
      document.querySelector('header.topbar .user-area') ||
      document.querySelector('header.topbar .topbar-user') ||
      document.querySelector('nav.app-topbar .topbar-right');
    if (!anchor) return;

    const LEGACY_HISTORY_KEY = 'clm2027_bell_alerts_history_v1';
    let activeUserKey = '';

    const resolveSyncUserKey = () => {
      if (activeUserKey) return activeUserKey;
      const local = window.CLMAuth?.readLocalSession?.();
      if (local?.id || local?.email) {
        return String(local.id || local.email).trim().toLowerCase();
      }
      return '';
    };

    const getHistoryKey = () => {
      const k = resolveSyncUserKey();
      return k ? `clm2027_bell_alerts_history_v2_${k}` : '';
    };
    const getReadKey = () => {
      const k = resolveSyncUserKey();
      return k ? `clm2027_bell_alerts_read_v2_${k}` : '';
    };

    try { localStorage.removeItem(LEGACY_HISTORY_KEY); } catch {}

    const readJson = (k, fb) => {
      if (!k) return fb;
      try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? fb; } catch { return fb; }
    };
    const writeJson = (k, v) => {
      if (!k) return;
      try { localStorage.setItem(k, JSON.stringify(v)); } catch {}
    };

    const wrap = document.createElement('div');
    wrap.className = 'clm-bell-wrap no-print';
    wrap.innerHTML =
      '<button type="button" id="clmNotifBellBtn" class="clm-bell-btn" aria-label="Centro de alertas" title="Notificaciones y alertas en tiempo real">' +
        '<span class="clm-bell-ico" aria-hidden="true">🔔</span>' +
        '<span id="clmNotifBadge" class="clm-bell-badge" hidden>0</span>' +
      '</button>' +
      '<div id="clmNotifPanel" class="clm-bell-panel" hidden>' +
        '<div class="clm-bell-head">' +
          '<strong>🔔 Notificaciones en tiempo real</strong>' +
          '<button type="button" id="clmNotifClose" aria-label="Cerrar">×</button>' +
        '</div>' +
        '<div id="clmNotifList" class="clm-bell-list"></div>' +
        '<div class="clm-bell-foot">' +
          '<button type="button" id="clmNotifMarkReadBtn" class="clm-bell-test-btn">✓ Marcar leídas</button>' +
          '<button type="button" id="clmNotifReopenBtn" class="clm-bell-reopen-btn">↻ Mostrar alertas</button>' +
        '</div>' +
      '</div>';

    anchor.prepend(wrap);

    const btn = byId('clmNotifBellBtn');
    const badge = byId('clmNotifBadge');
    const panel = byId('clmNotifPanel');
    const listEl = byId('clmNotifList');

    function formatTimeShort(iso) {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return 'Ahora';
      return d.toLocaleTimeString('es-NI', { hour: '2-digit', minute: '2-digit' });
    }

    function showPhoneNotification(alertItem) {
      let stack = byId('clmPhoneToastStack');
      if (!stack) {
        stack = document.createElement('div');
        stack.id = 'clmPhoneToastStack';
        stack.className = 'clm-phone-toast-stack no-print';
        document.body.append(stack);
      }

      const isWelcome = alertItem.kind === 'welcome';
      const isCustom = alertItem.kind === 'custom';
      const customLevel = alertItem.level || 'info';
      const levelClass = isWelcome
        ? 'is-welcome'
        : isCustom
          ? (customLevel === 'danger' ? 'is-full' : customLevel === 'ok' ? 'is-mission' : customLevel === 'warning' ? 'is-extra' : 'is-welcome')
          : (alertItem.exhausted ? 'is-full' : 'is-extra');
      const toast = document.createElement('article');
      toast.className = `clm-phone-toast ${levelClass}`;
      toast.setAttribute('role', 'alert');

      const iconChar = alertItem.icon || (isWelcome
        ? '👋'
        : isCustom
          ? (customLevel === 'danger' ? '⛔' : customLevel === 'ok' ? '✅' : customLevel === 'warning' ? '⚠️' : 'ℹ️')
          : (alertItem.exhausted ? '⛔' : '⚠️'));
      const titleText = isWelcome
        ? (alertItem.title || '¡Bienvenido(a) al Sistema CLM 2027!')
        : isCustom
          ? (alertItem.title || 'Aviso del sistema')
          : (alertItem.exhausted ? 'Cupo agotado' : 'Meta cumplida · Cupos adicionales');
      const bodyText = (isWelcome || isCustom)
        ? (alertItem.message || '')
        : `${alertItem.course} (${alertItem.shift}) · Meta ${alertItem.regular}/${alertItem.meta} · Adic. ${alertItem.extra}/${alertItem.extraLimit}`;

      toast.innerHTML =
        '<div class="clm-pt-icon" aria-hidden="true"></div>' +
        '<div class="clm-pt-content">' +
          '<div class="clm-pt-top">' +
            '<span class="clm-pt-app">MATRÍCULA CLM 2027</span>' +
            '<span class="clm-pt-time">Ahora</span>' +
          '</div>' +
          '<strong class="clm-pt-title"></strong>' +
          '<p class="clm-pt-body"></p>' +
        '</div>' +
        '<button type="button" class="clm-pt-close" aria-label="Cerrar">×</button>';

      toast.querySelector('.clm-pt-icon').textContent = iconChar;
      toast.querySelector('.clm-pt-title').textContent = titleText;
      toast.querySelector('.clm-pt-body').textContent = bodyText;

      toast.querySelector('.clm-pt-close')?.addEventListener('click', () => toast.remove());
      stack.prepend(toast);

      // Vibración visual en la campanita
      btn.classList.remove('is-ringing');
      void btn.offsetWidth;
      btn.classList.add('is-ringing');

      // Ocultar el banner flotante tras 9-12s (permanece guardado en la campanita)
      setTimeout(() => {
        toast.classList.add('is-leaving');
        setTimeout(() => toast.remove(), 350);
      }, isWelcome ? 12000 : 9000);
    }

    function getLiveAlerts() {
      try {
        const res = window.CLMAuth?.evaluateCourseShiftQuotas?.();
        if (!res) return [];
        const all = [...(res.exhausted || []), ...(res.extraOpen || [])];
        return all.map(it => ({
          id: `${it.course}||${it.shift}||${it.exhausted ? 'FULL' : 'EXTRA'}`,
          course: it.course || 'Curso',
          shift: it.shift || 'General',
          regular: Number(it.regular || 0),
          meta: Number(it.meta || 0),
          extra: Number(it.extra || 0),
          extraLimit: Number(it.extraLimit || 0),
          exhausted: Boolean(it.exhausted),
        }));
      } catch {
        return [];
      }
    }

    function refreshBell(notifyNew = false) {
      const hKey = getHistoryKey();
      const rKey = getReadKey();
      const live = getLiveAlerts();
      const rawHistory = readJson(hKey, []);
      // Garantizar que jamás se muestren bienvenidas de otro usuario
      const myKey = resolveSyncUserKey();
      const history = rawHistory.filter(h => !String(h.id || '').startsWith('WELCOME||') || h.id === `WELCOME||${myKey}`);
      const readSet = new Set(readJson(rKey, []));
      const histById = new Map(history.map(h => [h.id, h]));

      let changed = history.length !== rawHistory.length;
      for (const item of live) {
        if (!histById.has(item.id)) {
          const entry = { ...item, at: new Date().toISOString() };
          history.unshift(entry);
          histById.set(item.id, entry);
          changed = true;
          if (notifyNew) showPhoneNotification(entry);
        } else {
          // Actualizar contadores en vivo del registro guardado
          const prev = histById.get(item.id);
          prev.regular = item.regular;
          prev.meta = item.meta;
          prev.extra = item.extra;
          prev.extraLimit = item.extraLimit;
        }
      }

      // Mantener las últimas 30 alertas guardadas
      const trimmed = history.slice(0, 30);
      if (changed) writeJson(hKey, trimmed);

      const unreadCount = trimmed.filter(h => !readSet.has(h.id)).length;
      badge.textContent = String(unreadCount > 0 ? unreadCount : live.length);
      badge.hidden = unreadCount === 0 && live.length === 0;
      btn.classList.toggle('has-alerts', unreadCount > 0 || live.length > 0);

      listEl.replaceChildren();
      if (!trimmed.length) {
        listEl.innerHTML =
          '<div class="clm-bell-empty">✅ Sin alertas por el momento.<br><small>Cuando un curso alcance su meta o habilite cupos adicionales, la notificación aparecerá en pantalla y quedará guardada aquí.</small></div>';
        return;
      }

      for (const item of trimmed) {
        const isUnread = !readSet.has(item.id);
        const isWelcome = item.kind === 'welcome';
        const isCustom = item.kind === 'custom';
        const customLevel = item.level || 'info';
        const rowClass = isWelcome
          ? 'is-welcome'
          : isCustom
            ? (customLevel === 'danger' ? 'is-full' : customLevel === 'ok' ? 'is-ok' : customLevel === 'warning' ? 'is-extra' : 'is-welcome')
            : (item.exhausted ? 'is-full' : 'is-extra');
        const row = document.createElement('div');
        row.className = `clm-bell-item ${rowClass}${isUnread ? ' is-unread' : ''}`;
        if (isWelcome) {
          const tagLabel = String(item.id || '').startsWith('BCAST||')
            ? '📢 COMUNICADO'
            : String(item.id || '').startsWith('MISSION||')
              ? '🏆 MISIÓN CUMPLIDA'
              : '👋 BIENVENIDA';
          row.innerHTML =
            `<div class="clm-bell-item-row"><span class="clm-bell-item-tag">${tagLabel}</span><span class="clm-bell-time">${formatTimeShort(item.at)}</span></div>` +
            '<strong class="clm-bell-title"></strong><span class="clm-bell-msg"></span>';
          row.querySelector('.clm-bell-title').textContent = item.title || '¡Bienvenido(a) al Sistema CLM 2027!';
          row.querySelector('.clm-bell-msg').textContent = item.message || '';
        } else if (isCustom) {
          row.innerHTML =
            '<div class="clm-bell-item-row"><span class="clm-bell-item-tag"></span><span class="clm-bell-time"></span></div>' +
            '<strong class="clm-bell-title"></strong><span class="clm-bell-msg"></span>';
          row.querySelector('.clm-bell-item-tag').textContent = item.tag || 'ℹ️ AVISO';
          row.querySelector('.clm-bell-time').textContent = formatTimeShort(item.at);
          row.querySelector('.clm-bell-title').textContent = item.title || 'Aviso del sistema';
          row.querySelector('.clm-bell-msg').textContent = item.message || '';
        } else {
          row.innerHTML =
            '<div class="clm-bell-item-row"><span class="clm-bell-item-tag"></span><span class="clm-bell-time"></span></div>' +
            '<strong class="clm-bell-title"></strong><span class="clm-bell-msg"></span>';
          row.querySelector('.clm-bell-item-tag').textContent = item.exhausted ? '⛔ CUPO AGOTADO' : '⚠️ CUPOS ADICIONALES';
          row.querySelector('.clm-bell-time').textContent = formatTimeShort(item.at);
          row.querySelector('.clm-bell-title').textContent = String(item.course || 'Curso');
          row.querySelector('.clm-bell-msg').textContent = `Turno: ${item.shift || 'General'} · Meta: ${Number(item.regular || 0)}/${Number(item.meta || 0)} · Adicionales: ${Number(item.extra || 0)}/${Number(item.extraLimit || 0)}`;
        }
        listEl.append(row);
      }
    }

    btn.addEventListener('click', e => {
      e.stopPropagation();
      refreshBell(false);
      panel.hidden = !panel.hidden;
    });
    byId('clmNotifClose')?.addEventListener('click', () => { panel.hidden = true; });
    document.addEventListener('click', e => {
      if (!panel.hidden && !wrap.contains(e.target)) panel.hidden = true;
    });

    byId('clmNotifMarkReadBtn')?.addEventListener('click', () => {
      const history = readJson(getHistoryKey(), []);
      writeJson(getReadKey(), history.map(h => h.id));
      refreshBell(false);
    });

    byId('clmNotifReopenBtn')?.addEventListener('click', () => {
      try { sessionStorage.removeItem('clm2027_dismissed_quota_alerts_v1'); } catch {}
      panel.hidden = true;
      window.CLMAuth?.renderGlobalQuotaAlert?.();
      refreshBell(false);
    });

    // Alerta de bienvenida única para nuevos ingresos (1 sola vez por usuario + guardada en la campanita)
    let welcomeChecked = false;
    async function checkFirstTimeWelcome() {
      if (welcomeChecked) return;
      try {
        let userKey = '';
        let fullName = '';
        let alreadySeenCloud = false;
        let sbClient = window.__CLM_SUPABASE_CLIENT__ || window.__CLM_SUPABASE_BRIDGE__?.supabase || null;

        if (sbClient) {
          const { data: { session } } = await sbClient.auth.getSession();
          if (session?.user) {
            userKey = session.user.id || (session.user.email || '').toLowerCase();
            alreadySeenCloud = Boolean(session.user.user_metadata?.clm_welcome_seen);
            fullName = (
              document.getElementById('currentUser')?.textContent ||
              document.getElementById('reportUserName')?.textContent ||
              session.user.user_metadata?.full_name ||
              session.user.email ||
              ''
            ).trim();
            if (/cargando/i.test(fullName)) {
              fullName = (session.user.user_metadata?.full_name || session.user.email || '').trim();
            }
          }
        }

        if (!userKey) {
          const local = window.CLMAuth?.readLocalSession?.();
          if (local?.email) {
            userKey = String(local.email).trim().toLowerCase();
            fullName = String(local.full_name || local.email).trim();
          }
        }

        if (!userKey) return;
        activeUserKey = String(userKey).trim().toLowerCase();
        window.__CLM_CURRENT_USER_KEY__ = activeUserKey;
        welcomeChecked = true;
        refreshBell(false);

        const seenKey = `clm2027_welcome_seen_${activeUserKey}`;
        let alreadySeenLocal = false;
        try { alreadySeenLocal = localStorage.getItem(seenKey) === '1'; } catch {}

        if (alreadySeenLocal || alreadySeenCloud) {
          try { localStorage.setItem(seenKey, '1'); } catch {}
          return;
        }

        // Marcar como vista de inmediato (local + nube) para que nunca vuelva a salir en el 2.º ingreso
        try { localStorage.setItem(seenKey, '1'); } catch {}
        if (sbClient) {
          sbClient.auth.updateUser({
            data: { clm_welcome_seen: true, clm_welcome_seen_at: new Date().toISOString() },
          }).catch(() => {});
        }

        const displayName = fullName || 'colaborador(a)';
        const welcomeEntry = {
          id: `WELCOME||${activeUserKey}`,
          kind: 'welcome',
          title: `¡Bienvenido(a), ${displayName}!`,
          message: 'Te damos la bienvenida al Sistema de Matrícula CLM 2027 del Centro Cultural y Politécnico José Coronel Urtecho «¡No Volverá el Pasado!». Puedes consultar la Guía de uso en el menú cuando lo necesites.',
          at: new Date().toISOString(),
        };

        const hKey = getHistoryKey();
        const history = readJson(hKey, []);
        if (!history.some(h => h.id === welcomeEntry.id)) {
          history.unshift(welcomeEntry);
          writeJson(hKey, history.slice(0, 30));
        }

        showPhoneNotification(welcomeEntry);
        refreshBell(false);
      } catch {}
    }

    // Puente global para enviar alertas a la campanita de Notificaciones y al panel de la IA
    if (!window.__CLM_FORM_ALERTS__) window.__CLM_FORM_ALERTS__ = {};
    window.CLMNotif = {
      push({ id, tag, title, message, level = 'info', icon, showToast = false, markUnread = true } = {}) {
        const entry = {
          id: String(id || `CUSTOM||${Date.now()}`),
          kind: 'custom',
          tag: tag || 'ℹ️ AVISO',
          title: title || 'Aviso del sistema',
          message: message || '',
          level,
          icon,
          at: new Date().toISOString(),
        };
        const hKey = getHistoryKey();
        const rKey = getReadKey();
        if (hKey) {
          const history = readJson(hKey, []);
          const idx = history.findIndex(h => h.id === entry.id);
          const changed = idx === -1 || history[idx].message !== entry.message || history[idx].level !== entry.level || history[idx].title !== entry.title;
          if (idx >= 0) history.splice(idx, 1);
          history.unshift(entry);
          writeJson(hKey, history.slice(0, 30));
          if (changed && markUnread && rKey) {
            const readList = readJson(rKey, []).filter(x => x !== entry.id);
            writeJson(rKey, readList);
          }
        }
        if (showToast) showPhoneNotification(entry);
        refreshBell(false);
      },
      setFormAlert(slot, alertObj) {
        if (!slot) return;
        if (!alertObj) {
          delete window.__CLM_FORM_ALERTS__[slot];
        } else {
          window.__CLM_FORM_ALERTS__[slot] = { ...alertObj, slot, at: new Date().toISOString() };
        }
        window.dispatchEvent(new CustomEvent('clm-form-alerts-changed'));
      },
      clearFormAlert(slot) {
        if (!slot) return;
        delete window.__CLM_FORM_ALERTS__[slot];
        window.dispatchEvent(new CustomEvent('clm-form-alerts-changed'));
      },
      getFormAlerts() {
        return Object.values(window.__CLM_FORM_ALERTS__ || {});
      },
      resetAllAlerts({ broadcast = true } = {}) {
        try {
          Object.keys(localStorage).forEach(k => {
            if (
              k.startsWith('clm2027_bell_alerts_') ||
              k === 'clm2027_ai_mission_celebrated_v1'
            ) {
              localStorage.removeItem(k);
            }
          });
        } catch {}
        try {
          sessionStorage.removeItem('clm2027_dismissed_quota_alerts_v1');
          sessionStorage.removeItem('clm2027_last_zero_alert_ts');
          sessionStorage.removeItem('clm2027_ai_review_cursor_v1');
        } catch {}
        window.__CLM_FORM_ALERTS__ = {};
        window.__CLM_LAST_REPORT_PROGRESS_KEY__ = '';
        byId('clmPhoneToastStack')?.replaceChildren();
        byId('clmGlobalQuotaAlertStack')?.remove();
        refreshBell(false);
        window.dispatchEvent(new CustomEvent('clm-form-alerts-changed'));
        window.dispatchEvent(new CustomEvent('clm-alerts-reset'));
        if (broadcast) {
          try {
            localStorage.setItem('clm2027_alerts_reset_at', String(Date.now()));
          } catch {}
        }
      },
    };
    window.dispatchEvent(new CustomEvent('clm-notif-ready'));
    window.addEventListener('storage', e => {
      if (e.key === 'clm2027_alerts_reset_at' && e.newValue) {
        window.CLMNotif?.resetAllAlerts?.({ broadcast: false });
      }
    });

    // Primera carga silenciosa, luego notifica estilo teléfono ante cualquier alerta nueva en vivo
    refreshBell(false);
    setTimeout(checkFirstTimeWelcome, 950);
    setTimeout(checkFirstTimeWelcome, 2500);
    setInterval(() => refreshBell(true), 6000);
    window.addEventListener('focus', () => refreshBell(true));
  }

  // ==========================================================================
  // 5. MAYÚSCULAS OBLIGATORIAS + ALERTA EN IA Y NOTIFICACIONES
  // ==========================================================================
  function initUppercaseEnforcement() {
    const form = byId('enrollmentForm') || byId('preForm');
    if (!form) return;

    // Retirar cualquier banner inline si existiera y registrar el aviso en la IA + Notificaciones
    byId('clmUppercaseNotice')?.remove();
    const upperMsg = 'Todos los datos de esta ficha deben llenarse en MAYÚSCULAS (excepto correo electrónico).';
    if (window.CLMNotif) {
      window.CLMNotif.setFormAlert('uppercase', {
        id: 'FORM||UPPERCASE_NOTICE',
        tag: '⚠️ AVISO DE LLENADO',
        title: 'Uso obligatorio de MAYÚSCULAS',
        message: upperMsg,
        level: 'warning',
      });
      window.CLMNotif.push({
        id: 'FORM||UPPERCASE_NOTICE',
        tag: '⚠️ AVISO DE LLENADO',
        title: 'Uso obligatorio de MAYÚSCULAS',
        message: upperMsg,
        level: 'warning',
        icon: '⚠️',
        showToast: false,
        markUnread: false,
      });
    }

    let lastToastAt = 0;
    function showUppercaseAlert() {
      const now = Date.now();
      if (now - lastToastAt < 3500) return;
      lastToastAt = now;

      if (window.CLMNotif) {
        window.CLMNotif.push({
          id: 'FORM||UPPERCASE_CONVERTED',
          tag: '⚠️ AVISO DE LLENADO',
          title: 'Texto convertido a MAYÚSCULAS',
          message: 'Solo se permiten MAYÚSCULAS en esta ficha (excepto correo electrónico).',
          level: 'warning',
          icon: '⚠️',
          showToast: true,
        });
      }
    }

    function shouldUppercase(el) {
      if (!el || el.disabled || el.readOnly) return false;
      const tag = el.tagName;
      if (tag === 'TEXTAREA') return true;
      if (tag !== 'INPUT') return false;
      const type = String(el.type || 'text').toLowerCase();
      if (type !== 'text' && type !== 'search') return false;
      if (el.id === 'email' || el.name === 'email') return false;
      return true;
    }

    form.addEventListener('input', e => {
      const el = e.target;
      if (!shouldUppercase(el)) return;
      const original = el.value;
      if (!original) return;
      const upper = original.toUpperCase();
      if (upper !== original) {
        const start = el.selectionStart;
        const end = el.selectionEnd;
        el.value = upper;
        if (typeof start === 'number' && typeof end === 'number') {
          try { el.setSelectionRange(start, end); } catch {}
        }
        if (e.isTrusted) showUppercaseAlert();
      }
    });

    // Normalizar también cualquier valor prellenado al guardar
    form.addEventListener('submit', () => {
      form.querySelectorAll('input, textarea').forEach(el => {
        if (!shouldUppercase(el)) return;
        const upper = String(el.value || '').toUpperCase();
        if (upper !== el.value) el.value = upper;
      });
    }, true);
  }

  function bootAll() {
    registerPwa();
    initSmartStudentLookup();
    initQrOnSheet();
    initNotificationBell();
    initUppercaseEnforcement();
    initOfflineContingency();
    initDailyAutoBackup();
    initGlobalOnlinePresence();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootAll, { once: true });
  } else {
    bootAll();
  }
})();

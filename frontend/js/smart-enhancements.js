// ============================================================================
// MATRÍCULA CLM 2027 — MEJORAS INTELIGENTES 2026
// 1) Autocompletado por cédula + alerta de duplicados / choque de horario
// 2) Código QR SVG en ficha impresa + Envío directo por WhatsApp
// 3) Contingencia Offline (PWA + cola provisional + sincronización automática)
// 4) Cambio de contraseña propia ("Mi clave") para cualquier usuario activo
// 5) Respaldo automático diario silencioso (Superadministrador)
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
  // 2. CÓDIGO QR VECTORIAL EN FICHA IMPRESA + BOTÓN WHATSAPP
  // ==========================================================================
  function initQrAndWhatsApp() {
    const isClm = Boolean(byId('enrollmentForm'));
    const isPre = Boolean(byId('preForm'));
    if (!isClm && !isPre) return;

    const footer = byId(isClm ? 'sheetAuditFooter' : 'prePrintFooter');
    if (footer && !byId('clmQrWrap')) {
      const wrap = document.createElement('div');
      wrap.id = 'clmQrWrap';
      wrap.style.cssText =
        'display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:6px;padding-top:6px;border-top:1px dashed #cbd5e1;';
      wrap.innerHTML =
        '<div style="font-size:8.5px;color:#334155;line-height:1.35;">' +
          '<strong>VERIFICACIÓN OFICIAL INATEC · JCU 2027</strong><br>' +
          '<span id="clmQrCaption">Comprobante digital verificable mediante código QR institucional.</span>' +
        '</div>' +
        '<div id="clmQrBox" style="flex:0 0 auto;border:1px solid #cbd5e1;padding:2px;background:#fff;border-radius:4px;"></div>';
      footer.append(wrap);
    }

    function updateQr() {
      const box = byId('clmQrBox');
      if (!box) return;
      const num = (isClm ? byId('enrollment_number_display')?.value : byId('prePrintCode')?.value) || 'PENDIENTE';
      const ced = byId('identity_number')?.value || 'S/C';
      const nom = [byId('first_name')?.value, byId('last_name')?.value].filter(Boolean).join(' ') || 'PROTAGONISTA';
      const cur = byId('specialty_course')?.value || 'SIN CURSO';
      const tur = byId('shift_name')?.value || 'SIN TURNO';
      const ini = (isClm ? byId('course_start_date')?.value : byId('tentative_start_date')?.value) || '2027';
      const payload = `${isClm ? 'CLM2027' : 'PRE2027'}|N:${num}|ID:${ced}|${nom}|${cur}|${tur}|${ini}`;
      box.innerHTML = generateQrSvg(payload, 58);
    }

    updateQr();
    window.addEventListener('beforeprint', updateQr);
    ['enrollment_number_display', 'prePrintCode', 'identity_number', 'first_name', 'last_name', 'specialty_course', 'shift_name'].forEach(id => {
      byId(id)?.addEventListener('change', updateQr);
      byId(id)?.addEventListener('input', updateQr);
    });

    // Botón WhatsApp en el panel lateral de la ficha
    const panel = document.querySelector('.control-panel');
    if (panel && !byId('btnSendWhatsApp')) {
      const waBtn = document.createElement('button');
      waBtn.type = 'button';
      waBtn.id = 'btnSendWhatsApp';
      waBtn.className = 'panel-btn no-print';
      waBtn.style.cssText = 'background:linear-gradient(135deg,#16a34a,#15803d);color:#fff;margin-top:6px;';
      waBtn.innerHTML = '<span class="btn-ico">📱</span><span>ENVIAR WHATSAPP</span>';
      waBtn.addEventListener('click', () => {
        const rawPhone = String(byId('phone')?.value || byId('home_phone')?.value || '').replace(/\D/g, '');
        if (rawPhone.length < 8) {
          window.alert('Ingrese un número de teléfono celular válido (8 dígitos) para enviar el comprobante por WhatsApp.');
          byId('phone')?.focus();
          return;
        }
        const phone505 = rawPhone.length === 8 ? `505${rawPhone}` : rawPhone;
        const nombre = [byId('first_name')?.value, byId('second_name')?.value, byId('last_name')?.value, byId('second_last_name')?.value]
          .filter(Boolean).join(' ') || 'Protagonista';
        const codigo = (isClm ? byId('enrollment_number_display')?.value : byId('prePrintCode')?.value) || 'En trámite';
        const curso = byId('specialty_course')?.value || 'Por confirmar';
        const turno = byId('shift_name')?.value || 'Por confirmar';
        const dias = byId('class_days')?.value || '';
        const horario = (isClm ? byId('schedule_time')?.value : byId('preferred_schedule')?.value) || '';
        const inicio = (isClm ? byId('course_start_date')?.value : byId('tentative_start_date')?.value) || '';

        const tipo = isClm ? 'MATRÍCULA CLM 2027' : 'PRE-MATRÍCULA TÉCNICA 2027';
        const msg =
          `✅ *COMPROBANTE OFICIAL — ${tipo}*\n` +
          `🏛️ *Centro Cultural y Politécnico José Coronel Urtecho (INATEC)*\n\n` +
          `👤 *Protagonista:* ${nombre}\n` +
          `🔢 *N.° Registro:* ${codigo}\n` +
          `📚 *Curso / Carrera:* ${curso}\n` +
          `⏰ *Turno:* ${turno}${dias ? ` (${dias})` : ''}\n` +
          (horario ? `🕒 *Horario:* ${horario}\n` : '') +
          (inicio ? `📅 *Inicio de clases:* ${inicio}\n` : '') +
          `\n¡Te esperamos puntualmente! Conserve este mensaje como comprobante.`;

        window.open(`https://wa.me/${phone505}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
      });

      const printBtn = byId('printButton') || byId('prePrintBtn');
      if (printBtn) printBtn.insertAdjacentElement('afterend', waBtn);
      else panel.append(waBtn);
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
  // 4. CAMBIO DE CONTRASEÑA PROPIA ("🔑 Mi clave") PARA CUALQUIER USUARIO
  // ==========================================================================
  function initSelfPasswordChange() {
    const logoutBtn = byId('logoutButton') || byId('preLogout');
    if (!logoutBtn || byId('btnSelfChangePass')) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'btnSelfChangePass';
    btn.className = 'action-btn no-print';
    btn.title = 'Cambiar mi contraseña personal';
    btn.style.cssText =
      'padding:7px 11px;border-radius:10px;border:1px solid #cbd5e1;background:#f8fafc;color:#15578c;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;';
    btn.textContent = '🔑 Mi clave';
    logoutBtn.insertAdjacentElement('beforebegin', btn);

    btn.addEventListener('click', () => {
      let modal = byId('clmSelfPassModal');
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'clmSelfPassModal';
        modal.className = 'db-modal-backdrop no-print';
        modal.style.cssText =
          'position:fixed;inset:0;z-index:10050;display:grid;place-items:center;background:rgba(15,23,42,.55);padding:16px;';
        modal.innerHTML =
          '<div class="db-modal" role="dialog" aria-modal="true" style="width:min(410px,95vw);background:#fff;border-radius:16px;padding:20px 22px;box-shadow:0 24px 60px rgba(0,0,0,.35);">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">' +
              '<h3 style="margin:0;font-size:16px;color:#0f172a;">🔑 Cambiar mi contraseña</h3>' +
              '<button type="button" id="closeSelfPass" style="border:0;background:transparent;font-size:20px;cursor:pointer;color:#64748b;">×</button>' +
            '</div>' +
            '<p style="margin:0 0 12px;font-size:12.5px;color:#475569;">Actualiza tu contraseña inicial por una clave personal segura (mínimo 8 caracteres).</p>' +
            '<form id="selfPassForm" style="display:grid;gap:10px;">' +
              '<label style="display:grid;gap:4px;font-size:12px;font-weight:700;color:#1e293b;">Nueva contraseña' +
                '<input type="password" id="spNew1" required minlength="8" maxlength="128" placeholder="Mínimo 8 caracteres" style="padding:9px 11px;border:1px solid #cbd5e1;border-radius:9px;">' +
              '</label>' +
              '<label style="display:grid;gap:4px;font-size:12px;font-weight:700;color:#1e293b;">Confirmar contraseña' +
                '<input type="password" id="spNew2" required minlength="8" maxlength="128" placeholder="Repite tu nueva contraseña" style="padding:9px 11px;border:1px solid #cbd5e1;border-radius:9px;">' +
              '</label>' +
              '<div id="spMsg" hidden style="padding:8px 10px;border-radius:8px;font-size:12px;font-weight:600;"></div>' +
              '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px;">' +
                '<button type="button" id="cancelSelfPass" style="padding:8px 14px;border-radius:9px;border:1px solid #cbd5e1;background:#f8fafc;cursor:pointer;font-weight:700;">Cancelar</button>' +
                '<button type="submit" id="submitSelfPass" style="padding:8px 16px;border-radius:9px;border:0;background:#00AEEF;color:#fff;cursor:pointer;font-weight:700;">Guardar contraseña</button>' +
              '</div>' +
            '</form>' +
          '</div>';
        document.body.append(modal);

        const close = () => { modal.hidden = true; modal.style.display = 'none'; };
        modal.querySelector('#closeSelfPass')?.addEventListener('click', close);
        modal.querySelector('#cancelSelfPass')?.addEventListener('click', close);
        modal.addEventListener('click', e => { if (e.target === modal) close(); });

        modal.querySelector('#selfPassForm')?.addEventListener('submit', async e => {
          e.preventDefault();
          const p1 = modal.querySelector('#spNew1').value;
          const p2 = modal.querySelector('#spNew2').value;
          const msg = modal.querySelector('#spMsg');
          const sub = modal.querySelector('#submitSelfPass');
          const show = (text, ok) => {
            msg.textContent = text;
            msg.style.background = ok ? '#dcfce7' : '#fee2e2';
            msg.style.color = ok ? '#166534' : '#991b1b';
            msg.hidden = false;
          };
          if (p1.length < 8) return show('La contraseña debe tener al menos 8 caracteres.', false);
          if (p1 !== p2) return show('Las contraseñas no coinciden.', false);
          const sb = getSupabase();
          if (!sb) return show('Requiere conexión activa a Supabase para actualizar tu contraseña.', false);

          sub.disabled = true;
          sub.textContent = 'Guardando…';
          const { error } = await sb.auth.updateUser({ password: p1 });
          sub.disabled = false;
          sub.textContent = 'Guardar contraseña';
          if (error) return show(`No se pudo actualizar: ${error.message}`, false);
          show('✅ Contraseña actualizada correctamente.', true);
          modal.querySelector('#selfPassForm').reset();
          setTimeout(close, 1600);
        });
      }
      modal.hidden = false;
      modal.style.display = 'grid';
      modal.querySelector('#spMsg').hidden = true;
      modal.querySelector('#spNew1')?.focus();
    });
  }

  // ==========================================================================
  // 5. RESPALDO AUTOMÁTICO DIARIO SILENCIOSO (SOLO SUPERADMINISTRADOR)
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

  function bootAll() {
    registerPwa();
    initSmartStudentLookup();
    initQrAndWhatsApp();
    initOfflineContingency();
    initSelfPasswordChange();
    initDailyAutoBackup();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootAll, { once: true });
  } else {
    bootAll();
  }
})();

// ============================================================================
// MATRÍCULAS CLM 2027 — AUDITORÍA, SESIONES ACTIVAS Y ANULACIONES
// Accesible para SUPERADMINISTRADOR, ADMINISTRADOR y AUDITOR.
// ============================================================================
(function () {
  if (window.__CLM_AUDIT_CORE_LOADED__) return;
  window.__CLM_AUDIT_CORE_LOADED__ = true;

  const LOCAL_ENROLLMENTS_KEY = 'clm2027_local_enrollments_v1';

  function formatDateTimeEs(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    const h24 = d.getHours();
    const period = h24 >= 12 ? 'p. m.' : 'a. m.';
    const h12 = String(h24 % 12 || 12).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    const sec = String(d.getSeconds()).padStart(2, '0');
    return `${dd}/${mm}/${yyyy} ${h12}:${min}:${sec} ${period}`;
  }

  function formatEnrollmentNumber(num) {
    if (num === null || num === undefined || num === '') return '—';
    const str = String(num).trim();
    return /^\d+$/.test(str) ? str.padStart(2, '0') : str;
  }

  function escapeHtml(v) {
    return String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  let uiInitialized = false;
  let bootedMode = null;
  let bootFn = null;

  function initAuditPage() {
    if (uiInitialized) return;
    uiInitialized = true;

    const byId = id => document.getElementById(id);
    if (!byId('sesionesTableBody')) return;

    const statusBadge = byId('auditConnectionStatus');
    const avatarEl = byId('auditUserAvatar');
    const nameEl = byId('auditUserName');
    const roleEl = byId('auditUserRole');
    const searchInput = byId('auditSearch');

    const tabs = [...document.querySelectorAll('.audit-tab')];
    const panels = {
      sesiones: byId('panelSesiones'),
      anulaciones: byId('panelAnulaciones'),
      bitacora: byId('panelBitacora'),
      reseteo: byId('panelReseteo'),
    };

    const state = {
      mode: 'local',
      supabase: null,
      profile: null,
      canRelease: false,
      isSuperAdmin: false,
      activeTab: 'sesiones',
      sessions: [],
      cancellations: [],
      auditRows: [],
      backups: [],
      pendingResetScope: null,
    };

    function setTab(tabKey) {
      state.activeTab = tabKey;
      tabs.forEach(btn => {
        const active = btn.dataset.tab === tabKey;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', String(active));
      });
      Object.entries(panels).forEach(([key, el]) => {
        if (el) el.hidden = key !== tabKey;
      });
    }

    tabs.forEach(btn => btn.addEventListener('click', () => setTab(btn.dataset.tab)));

    function renderAll() {
      const term = (searchInput.value || '').trim().toLowerCase();

      // 1. Sesiones activas
      const filteredSessions = state.sessions.filter(s => {
        const hay = `${s.full_name} ${s.email} ${s.role} ${s.sheet_code} ${s.enrollment_code} ${s.status} ${s.observation}`.toLowerCase();
        return !term || hay.includes(term);
      });
      const activeCount = state.sessions.filter(s => ['ACTIVA', 'EDITANDO'].includes(s.status)).length;
      byId('countSesiones').textContent = String(activeCount);

      const sesBody = byId('sesionesTableBody');
      sesBody.replaceChildren();
      if (!filteredSessions.length) {
        sesBody.innerHTML = '<tr><td colspan="9" class="empty-cell">No hay sesiones registradas.</td></tr>';
      } else {
        for (const s of filteredSessions) {
          const tr = document.createElement('tr');

          const tdUser = document.createElement('td');
          tdUser.className = 'audit-user-cell';
          const uName = document.createElement('strong');
          uName.textContent = s.full_name || s.email || '—';
          const uMail = document.createElement('small');
          uMail.textContent = s.email || '';
          tdUser.append(uName, uMail);
          tr.append(tdUser);

          const cells = [
            { text: s.role || '—', cls: 'audit-nowrap-cell' },
            { text: s.sheet_code || '—', cls: '' },
            { text: s.enrollment_code ? `N.° ${formatEnrollmentNumber(s.enrollment_code)}` : '—', cls: 'audit-nowrap-cell' },
            { text: s.mode || '—', cls: 'audit-nowrap-cell' },
            { text: s.status || '—', cls: 'audit-nowrap-cell', isStatus: true },
            { text: formatDateTimeEs(s.last_activity_at), cls: 'audit-nowrap-cell' },
            { text: s.observation || '—', cls: '' },
          ];
          cells.forEach(item => {
            const td = document.createElement('td');
            if (item.cls) td.className = item.cls;
            if (item.isStatus) {
              const badge = document.createElement('span');
              const st = String(item.text || '').toUpperCase();
              badge.className = `audit-status-pill is-${st.toLowerCase()}`;
              badge.textContent = st;
              td.append(badge);
            } else {
              td.textContent = item.text;
            }
            tr.append(td);
          });

          const tdAct = document.createElement('td');
          tdAct.className = 'no-print audit-action-cell';
          if (state.canRelease && ['ACTIVA', 'EDITANDO'].includes(s.status)) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'btn-release-session';
            btn.innerHTML = '<span aria-hidden="true">🔓</span><span>Liberar</span>';
            btn.title = 'Liberar sesión y desbloquear matrícula en edición';
            btn.addEventListener('click', async () => {
              if (state.mode === 'supabase' && state.supabase && s.id) {
                await state.supabase.from('active_sessions')
                  .update({ status: 'FINALIZADA', enrollment_code: null, observation: `Liberada por ${state.profile.full_name}` })
                  .eq('id', s.id);
              } else {
                window.CLMAuth.forceReleaseSession(s.session_key, state.profile);
              }
              await loadData();
            });
            tdAct.append(btn);
          } else {
            tdAct.textContent = '—';
          }
          tr.append(tdAct);
          sesBody.append(tr);
        }
      }

      // 2. Anulaciones 2027
      const filteredCancels = state.cancellations.filter(c => {
        const hay = `${c.enrollment_number} ${c.protagonist} ${c.course} ${c.shift} ${c.reason} ${c.cancelled_by}`.toLowerCase();
        return !term || hay.includes(term);
      });
      byId('countAnulaciones').textContent = String(state.cancellations.length);

      const canBody = byId('anulacionesTableBody');
      canBody.replaceChildren();
      if (!filteredCancels.length) {
        canBody.innerHTML = '<tr><td colspan="8" class="empty-cell">No hay matrículas anuladas registradas.</td></tr>';
      } else {
        for (const c of filteredCancels) {
          const tr = document.createElement('tr');
          [
            formatEnrollmentNumber(c.enrollment_number),
            c.protagonist,
            c.course || '—',
            c.shift || '—',
            formatDateTimeEs(c.cancelled_at),
            c.reason || '—',
            c.cancelled_by || '—',
          ].forEach(text => {
            const td = document.createElement('td');
            td.textContent = text;
            tr.append(td);
          });
          const actionCell = document.createElement('td');
          actionCell.className = 'no-print audit-action-cell';
          const detailButton = document.createElement('button');
          detailButton.type = 'button'; detailButton.className = 'audit-detail-button'; detailButton.textContent = 'Ver ficha';
          detailButton.addEventListener('click', () => showCancellationDetail(c));
          actionCell.append(detailButton); tr.append(actionCell);
          canBody.append(tr);
        }
      }

      // 3. Bitácora Auditoría
      const filteredAudit = state.auditRows.filter(a => {
        const hay = `${a.actor_name} ${a.actor_email} ${a.actor_role} ${a.action} ${a.code} ${a.detail}`.toLowerCase();
        return !term || hay.includes(term);
      });
      byId('countBitacora').textContent = String(state.auditRows.length);

      const bitBody = byId('bitacoraTableBody');
      bitBody.replaceChildren();
      if (!filteredAudit.length) {
        bitBody.innerHTML = '<tr><td colspan="6" class="empty-cell">No hay eventos registrados todavía.</td></tr>';
      } else {
        for (const a of filteredAudit) {
          const tr = document.createElement('tr');
          [
            formatDateTimeEs(a.occurred_at),
            a.actor_email ? `${a.actor_name} (${a.actor_email})` : a.actor_name,
            a.actor_role || '—',
            a.action || '—',
            a.code ? formatEnrollmentNumber(a.code) : '—',
            a.detail || '—',
          ].forEach(text => {
            const td = document.createElement('td');
            td.textContent = text;
            tr.append(td);
          });
          bitBody.append(tr);
        }
      }
    }

    function showCancellationDetail(c) {
      const modal = byId('cancellationDetailModal');
      const content = byId('cancellationDetailContent');
      const record = c.record || {};
      const labels = { enrollment_number:'Número de matrícula', status:'Estado', management_status:'Estado de gestión', cancellation_reason:'Motivo de anulación', cancelled_at:'Fecha y hora de anulación', cancelled_by_name:'Anulada por', cancelled_by:'ID responsable', first_name:'Primer nombre', second_name:'Segundo nombre', last_name:'Primer apellido', second_last_name:'Segundo apellido', identity_number:'Identificación', identification_type:'Tipo de identificación', specialty_course:'Curso / especialidad', training_type:'Tipo de formación', modality:'Modalidad', shift_name:'Turno', class_group:'Grupo', enrollment_date:'Fecha de matrícula', course_start_date:'Inicio del curso', schedule_time:'Horario', campus_classroom:'Centro / aula', scholarship_type:'Beca', is_repeater:'Repitente', sector_name:'Sector', phone:'Teléfono', home_phone:'Teléfono domicilio', address:'Dirección', email:'Correo', birth_date:'Fecha de nacimiento', sex:'Sexo', marital_status:'Estado civil', nationality:'Nacionalidad', ethnicity:'Etnia', language:'Idioma', disability_condition:'Discapacidad', home_department:'Departamento', home_municipality:'Municipio', district:'Distrito', community_neighborhood:'Comunidad / barrio', residence_area:'Área de residencia', academic_level:'Nivel académico', profession_occupation:'Profesión / ocupación', is_working:'Trabaja', household_members_count:'Personas en el hogar', emergency_contact_name:'Contacto de emergencia', emergency_contact_relationship:'Relación del contacto', emergency_contact_phone:'Teléfono de emergencia', emergency_contact_address:'Dirección de emergencia', enrollment_channel:'Canal', attending_staff_name:'Matriculador', followup_contact_phone:'Contacto de seguimiento', registered_by_email:'Registrada por', observations:'Observaciones', documents_presented:'Documentos presentados', created_at:'Creada', updated_at:'Última actualización' };
      content.replaceChildren();
      const grid = document.createElement('dl'); grid.className = 'audit-detail-grid';
      for (const [key, value] of Object.entries(record).filter(([key]) => labels[key] || !['id','student_id','offering_id','registered_by','updated_by'].includes(key))) {
        const item = document.createElement('div'); const term = document.createElement('dt'); term.textContent = labels[key] || key.replace(/_/g, ' ');
        const definition = document.createElement('dd'); definition.textContent = value === null || value === '' ? '—' : typeof value === 'object' ? JSON.stringify(value, null, 2) : String(value);
        item.append(term, definition); grid.append(item);
      }
      content.append(grid); modal.hidden = false; modal.setAttribute('aria-hidden','false'); byId('closeCancellationDetail').focus();
    }
    function closeCancellationDetail() { const modal = byId('cancellationDetailModal'); modal.hidden = true; modal.setAttribute('aria-hidden','true'); }
    byId('closeCancellationDetail')?.addEventListener('click', closeCancellationDetail);
    byId('cancellationDetailModal')?.addEventListener('click', e => { if (e.target === byId('cancellationDetailModal')) closeCancellationDetail(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !byId('cancellationDetailModal')?.hidden) closeCancellationDetail(); });
    async function loadData() {
      if (state.mode !== 'supabase' || !state.supabase) {
        state.sessions = window.CLMAuth.readActiveSessions();
        let localEnr = [];
        try {
          localEnr = JSON.parse(localStorage.getItem(LOCAL_ENROLLMENTS_KEY) || '[]');
        } catch {
          localEnr = [];
        }
        state.cancellations = localEnr
          .filter(r => r.status === 'ANULADA')
          .map(r => ({
            enrollment_number: r.enrollment_number,
            protagonist: [r.first_name, r.second_name, r.last_name, r.second_last_name].filter(Boolean).join(' '),
            course: r.specialty_course || '',
            shift: r.shift_name || '',
            cancelled_at: r.cancelled_at || r.updated_at,
            reason: r.cancellation_reason || '',
            cancelled_by: r.cancelled_by_name || r.attending_staff_name || '',
            record: r,
          }));
        state.auditRows = window.CLMAuth.readAuditLog();
        statusBadge.textContent = 'En tiempo real (Local)';
        renderAll();
        return;
      }

      if (!statusBadge.textContent.includes('En tiempo real')) statusBadge.textContent = 'Sincronizando auditoría…';
      try { await state.supabase.rpc('cleanup_expired_sessions'); } catch {}

      const buildCancelsQuery = () =>
        state.supabase.from('enrollment_sheets_view').select('*').eq('status', 'ANULADA').order('enrollment_number', { ascending: false });
      const [cancelsRes, auditRes, sessionsRes, profilesRes] = await Promise.all([
        window.CLMAuth?.fetchAllRows ? window.CLMAuth.fetchAllRows(buildCancelsQuery) : buildCancelsQuery(),
        state.supabase.from('audit_log').select('occurred_at,operation,table_name,record_id,reason,actor_id').order('occurred_at', { ascending: false }).limit(250),
        state.supabase.from('active_sessions').select('*').order('last_activity_at', { ascending: false }).limit(100),
        state.supabase.from('profiles').select('id,full_name,email,role'),
      ]);

      const profileById = new Map((profilesRes.data || []).map(p => [p.id, p]));

      state.cancellations = (cancelsRes.data || [])
        .map(r => ({
          enrollment_number: r.enrollment_number,
          protagonist: [r.first_name, r.second_name, r.last_name, r.second_last_name].filter(Boolean).join(' '),
          course: r.specialty_course || '',
          shift: r.shift_name || '',
          cancelled_at: r.cancelled_at,
          reason: r.cancellation_reason || '',
          cancelled_by: r.attending_staff_name || r.registered_by_email || '',
          record: r,
        }))
        .sort((a, b) => String(b.cancelled_at || '').localeCompare(String(a.cancelled_at || '')));

      state.auditRows = (auditRes.data || []).map(r => {
        const actor = profileById.get(r.actor_id);
        return {
          occurred_at: r.occurred_at,
          actor_name: actor?.full_name || 'Sistema',
          actor_email: actor?.email || '',
          actor_role: actor?.role || '',
          action: `${r.operation} (${r.table_name})`,
          code: r.record_id || '',
          detail: r.reason || '',
        };
      });

      state.sessions = !sessionsRes.error && Array.isArray(sessionsRes.data)
        ? sessionsRes.data
        : window.CLMAuth.readActiveSessions();

      statusBadge.textContent = 'En tiempo real';
      renderAll();
    }

    let realtimeChannel = null;
    function attachSupabaseRealtime() {
      if (!state.supabase || realtimeChannel) return;
      try {
        realtimeChannel = state.supabase
          .channel('clm2027-audit-live')
          .on('postgres_changes', { event: '*', schema: 'public', table: 'active_sessions' }, () => { loadData(); })
          .on('postgres_changes', { event: '*', schema: 'public', table: 'enrollments' }, () => { loadData(); })
          .on('postgres_changes', { event: '*', schema: 'public', table: 'audit_log' }, () => { loadData(); })
          .subscribe();
      } catch {
        // ignore
      }
    }

    function exportActiveTabExcel() {
      const panel = panels[state.activeTab];
      const table = panel?.querySelector('table');
      if (!table) return;
      const html = `
        <html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="UTF-8"><style>th,td{text-align:center;vertical-align:middle;}</style></head>
        <body style="font-family:Arial,sans-serif;text-align:center;">
          <h3 style="text-align:center;">CLM ${window.CLMYear?.academicYear() || 2027} — ${escapeHtml(state.activeTab.toUpperCase())}</h3>
          ${table.outerHTML}
        </body></html>
      `;
      const blob = new Blob(['\uFEFF', html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `CLM_${window.CLMYear?.academicYear() || 2027}_${state.activeTab}_${new Date().toISOString().slice(0, 10)}.xls`;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    // ========================================================================
    // ZONA EXCLUSIVA SUPERADMINISTRADOR: RESPALDO FECHADO, REINICIO EN 0 Y RECUPERACIÓN
    // ========================================================================
    const LOCAL_BACKUPS_KEY = 'clm2027_system_backups_local_v1';
    const LOCAL_SEQ_KEY = 'clm2027_local_seq_v1';
    const LOCAL_PRE_KEY = 'technical_pre_enrollments_local_v1';
    const LOCAL_PRE_AUDIT_KEY = 'technical_pre_enrollment_audit_local_v1';

    function showResetFeedback(el, msg, kind = '') {
      if (!el) return;
      el.hidden = !msg;
      el.textContent = msg || '';
      el.className = `reset-feedback${kind ? ` is-${kind}` : ''}`;
    }

    function fileStamp(iso) {
      const d = iso ? new Date(iso) : new Date();
      const pad = n => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}`;
    }

    function downloadBackupJson(payload, scope, isoDate) {
      const filename = `RESPALDO_${scope}_${fileStamp(isoDate)}.json`;
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return filename;
    }

    function scopeLabel(scope) {
      return ({
        CLM: 'Matrículas CLM 2027',
        PREMATRICULA: 'Prematrícula Técnica',
        AMBOS: 'CLM 2027 + Prematrícula Técnica',
      })[scope] || scope;
    }

    function readLocalBackups() {
      try {
        const parsed = JSON.parse(localStorage.getItem(LOCAL_BACKUPS_KEY) || '[]');
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    }

    function writeLocalBackups(list) {
      try {
        localStorage.setItem(LOCAL_BACKUPS_KEY, JSON.stringify((list || []).slice(0, 30)));
      } catch {}
    }

    function notifyAllTabsRefresh() {
      try {
        if (typeof BroadcastChannel !== 'undefined') {
          new BroadcastChannel('clm2027_live_sync').postMessage({ type: 'system_reset_or_restore' });
          new BroadcastChannel('technical_pre_enrollments_live_v1').postMessage({ type: 'refresh' });
        }
      } catch {}
    }

    async function loadBackups() {
      if (!state.isSuperAdmin) return;
      if (state.mode === 'supabase' && state.supabase) {
        const { data, error } = await state.supabase
          .from('system_backups')
          .select('id,scope,action_type,reason,clm_count,pre_count,created_by_name,created_by_email,created_at,restored_at,restored_by_name')
          .order('created_at', { ascending: false })
          .limit(40);
        if (!error && Array.isArray(data)) {
          state.backups = data;
        }
      } else {
        state.backups = readLocalBackups();
      }
      renderBackups();
    }

    function renderBackups() {
      const tbody = byId('backupsTableBody');
      if (!tbody) return;
      tbody.replaceChildren();
      if (!state.backups.length) {
        tbody.innerHTML = '<tr><td colspan="8" class="empty-cell">No hay respaldos registrados todavía.</td></tr>';
        return;
      }

      for (const b of state.backups) {
        const tr = document.createElement('tr');
        const countsText = `CLM: ${b.clm_count ?? 0} · Prematrícula: ${b.pre_count ?? 0}`;
        const statusText = b.restored_at
          ? `Restaurado el ${formatDateTimeEs(b.restored_at)}${b.restored_by_name ? ` por ${b.restored_by_name}` : ''}`
          : 'Disponible para recuperación';
        const vals = [
          formatDateTimeEs(b.created_at),
          scopeLabel(b.scope),
          b.action_type === 'RESET_BACKUP' ? 'Respaldo previo a reinicio' : 'Respaldo manual',
          countsText,
          b.created_by_name || b.created_by_email || '—',
          b.reason || '—',
          statusText,
        ];
        vals.forEach(text => {
          const td = document.createElement('td');
          td.textContent = text;
          tr.append(td);
        });

        const tdAct = document.createElement('td');
        tdAct.className = 'no-print';
        const wrap = document.createElement('div');
        wrap.className = 'backup-row-actions';

        const dlBtn = document.createElement('button');
        dlBtn.type = 'button';
        dlBtn.className = 'backup-action-btn';
        dlBtn.textContent = '⬇ Descargar .json';
        dlBtn.addEventListener('click', async () => {
          try {
            let payload = b.payload || null;
            if (!payload && state.mode === 'supabase' && state.supabase) {
              const { data, error } = await state.supabase
                .from('system_backups')
                .select('payload')
                .eq('id', b.id)
                .maybeSingle();
              if (error || !data?.payload) throw new Error(error?.message || 'No se pudo descargar el respaldo.');
              payload = data.payload;
            }
            if (!payload) throw new Error('Respaldo sin contenido descargable.');
            const name = downloadBackupJson(payload, b.scope, b.created_at);
            showResetFeedback(byId('resetFeedback'), `Respaldo descargado: ${name}`, 'success');
          } catch (err) {
            showResetFeedback(byId('resetFeedback'), err.message || 'No se pudo descargar el respaldo.', 'error');
          }
        });

        const restoreBtn = document.createElement('button');
        restoreBtn.type = 'button';
        restoreBtn.className = 'backup-action-btn is-restore';
        restoreBtn.textContent = '♻️ Restaurar';
        restoreBtn.addEventListener('click', async () => {
          const ok = window.confirm(
            `¿Desea restaurar el respaldo del ${formatDateTimeEs(b.created_at)} (${scopeLabel(b.scope)}: ${countsText})?\n\n` +
            'Los registros respaldados se volverán a cargar y los consecutivos se sincronizarán automáticamente.'
          );
          if (!ok) return;
          await executeRestore({ backupId: b.id, scope: b.scope, payload: b.payload || null });
        });

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'backup-action-btn is-delete';
        delBtn.textContent = '🗑 Eliminar';
        delBtn.addEventListener('click', async () => {
          const ok = window.confirm(
            `¿Desea ELIMINAR permanentemente el respaldo del ${formatDateTimeEs(b.created_at)} (${scopeLabel(b.scope)})?\n\n` +
            'Esta acción elimina solo este punto de respaldo del historial.'
          );
          if (!ok) return;
          delBtn.disabled = true;
          delBtn.textContent = 'Eliminando…';
          try {
            if (state.mode === 'supabase' && state.supabase) {
              const { data, error } = await state.supabase.functions.invoke('admin-system-reset', {
                body: { action: 'delete_backup', scope: b.scope || 'AMBOS', backupId: b.id },
              });
              if (error || data?.error) {
                let detail = data?.error || error?.message || 'No se pudo eliminar el respaldo.';
                try { const bodyErr = await error?.context?.json?.(); if (bodyErr?.error) detail = bodyErr.error; } catch {}
                throw new Error(detail);
              }
            } else {
              const list = readLocalBackups().filter(x => x.id !== b.id);
              writeLocalBackups(list);
              window.CLMAuth?.logAuditEvent?.({
                actor: state.profile,
                action: 'ELIMINAR RESPALDO',
                detail: `Respaldo eliminado (${formatDateTimeEs(b.created_at)} · ${scopeLabel(b.scope)})`,
              });
            }
            await loadBackups();
            showResetFeedback(byId('resetFeedback'), 'Respaldo eliminado del historial.', 'success');
          } catch (err) {
            showResetFeedback(byId('resetFeedback'), err.message || 'No se pudo eliminar el respaldo.', 'error');
            delBtn.disabled = false;
            delBtn.textContent = '🗑 Eliminar';
          }
        });

        wrap.append(dlBtn, restoreBtn, delBtn);
        tdAct.append(wrap);
        tr.append(tdAct);
        tbody.append(tr);
      }
    }

    async function executeBackupOrReset({ action, scope, reason }) {
      const fb = byId('resetFeedback');
      const modalFb = byId('resetModalFeedback');
      if (!state.isSuperAdmin) {
        showResetFeedback(fb, 'Acceso denegado. Operación exclusiva de SUPERADMINISTRADOR.', 'error');
        return false;
      }

      if (state.mode === 'supabase' && state.supabase) {
        const { data, error } = await state.supabase.functions.invoke('admin-system-reset', {
          body: { action, scope, reason },
        });
        if (error || data?.error) {
          let detail = data?.error || error?.message || 'No se pudo completar la operación en Supabase.';
          try { const bodyErr = await error?.context?.json?.(); if (bodyErr?.error) detail = bodyErr.error; } catch {}
          showResetFeedback(action === 'backup_and_reset' ? modalFb : fb, detail, 'error');
          return false;
        }
        const filename = data?.payload ? downloadBackupJson(data.payload, scope, data.backup?.created_at) : '';
        if (action === 'backup_and_reset') {
          window.CLMNotif?.resetAllAlerts?.();
        }
        notifyAllTabsRefresh();
        await Promise.all([loadBackups(), loadData()]);
        const msg = action === 'backup_and_reset'
          ? `✅ Respaldo descargado (${filename}) y ${scopeLabel(scope)} reiniciado a CERO (consecutivos reiniciados).`
          : `✅ Respaldo manual creado y descargado: ${filename}`;
        showResetFeedback(fb, msg, 'success');
        return true;
      }

      // Modo local: respaldar en historial local + descargar archivo .json con fecha/hora + limpiar si corresponde
      const createdAt = new Date().toISOString();
      const clmRows = (() => { try { return JSON.parse(localStorage.getItem(LOCAL_ENROLLMENTS_KEY) || '[]'); } catch { return []; } })();
      const preRows = (() => { try { return JSON.parse(localStorage.getItem(LOCAL_PRE_KEY) || '[]'); } catch { return []; } })();
      const snapClm = (scope === 'CLM' || scope === 'AMBOS') ? clmRows : [];
      const snapPre = (scope === 'PREMATRICULA' || scope === 'AMBOS') ? preRows : [];

      const payload = {
        format: 'CLM_2027_SYSTEM_BACKUP_V1',
        scope,
        created_at: createdAt,
        created_by_name: state.profile.full_name,
        created_by_email: state.profile.email,
        reason: reason || 'Respaldo preventivo manual',
        counts: { enrollments: snapClm.length, technical_pre_enrollments: snapPre.length },
        enrollments: snapClm,
        technical_pre_enrollments: snapPre,
      };

      const record = {
        id: (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : `bk-${Date.now()}`,
        scope,
        action_type: action === 'backup_and_reset' ? 'RESET_BACKUP' : 'MANUAL_BACKUP',
        reason: reason || 'Respaldo preventivo manual',
        clm_count: snapClm.length,
        pre_count: snapPre.length,
        created_by_name: state.profile.full_name,
        created_by_email: state.profile.email,
        created_at: createdAt,
        payload,
      };

      const existing = readLocalBackups();
      existing.unshift(record);
      writeLocalBackups(existing);
      const filename = downloadBackupJson(payload, scope, createdAt);

      if (action === 'backup_and_reset') {
        if (scope === 'CLM' || scope === 'AMBOS') {
          localStorage.setItem(LOCAL_ENROLLMENTS_KEY, '[]');
          localStorage.setItem(LOCAL_SEQ_KEY, '0');
        }
        if (scope === 'PREMATRICULA' || scope === 'AMBOS') {
          localStorage.setItem(LOCAL_PRE_KEY, '[]');
          localStorage.setItem(LOCAL_PRE_AUDIT_KEY, '[]');
        }
        window.CLMNotif?.resetAllAlerts?.();
        window.CLMAuth?.logAuditEvent?.({
          actor: state.profile,
          action: 'REINICIO DE DATOS A CERO',
          detail: `Alcance: ${scopeLabel(scope)} · Respaldo: ${filename} · Motivo: ${reason}`,
        });
      }

      notifyAllTabsRefresh();
      await Promise.all([loadBackups(), loadData()]);
      showResetFeedback(
        fb,
        action === 'backup_and_reset'
          ? `✅ Respaldo descargado (${filename}) y ${scopeLabel(scope)} reiniciado a CERO.`
          : `✅ Respaldo manual creado y descargado: ${filename}`,
        'success'
      );
      return true;
    }

    async function executeRestore({ backupId = null, scope = 'AMBOS', payload = null }) {
      const fb = byId('resetFeedback');
      if (!state.isSuperAdmin) {
        showResetFeedback(fb, 'Acceso denegado. Solo SUPERADMINISTRADOR puede restaurar respaldos.', 'error');
        return;
      }
      showResetFeedback(fb, 'Restaurando respaldo…', 'warning');

      if (state.mode === 'supabase' && state.supabase) {
        const { data, error } = await state.supabase.functions.invoke('admin-system-reset', {
          body: { action: 'restore_backup', backupId, scope, payload },
        });
        if (error || data?.error) {
          let detail = data?.error || error?.message || 'No se pudo restaurar el respaldo.';
          try { const bodyErr = await error?.context?.json?.(); if (bodyErr?.error) detail = bodyErr.error; } catch {}
          showResetFeedback(fb, detail, 'error');
          return;
        }
        notifyAllTabsRefresh();
        await Promise.all([loadBackups(), loadData()]);
        const r = data?.restored || {};
        showResetFeedback(
          fb,
          `✅ Respaldo restaurado en Supabase (CLM: ${r.clm_restored ?? 0}, Estudiantes: ${r.students_restored ?? 0}, Prematrícula: ${r.pre_restored ?? 0}).`,
          'success'
        );
        return;
      }

      // Modo local
      let snap = payload;
      if (!snap && backupId) {
        snap = readLocalBackups().find(b => b.id === backupId)?.payload || null;
      }
      if (!snap || typeof snap !== 'object') {
        showResetFeedback(fb, 'No se encontró contenido válido en el respaldo.', 'error');
        return;
      }
      const effScope = String(snap.scope || scope || 'AMBOS').toUpperCase();
      if ((effScope === 'CLM' || effScope === 'AMBOS') && Array.isArray(snap.enrollments)) {
        localStorage.setItem(LOCAL_ENROLLMENTS_KEY, JSON.stringify(snap.enrollments));
        const maxNum = snap.enrollments.reduce((m, it) => Math.max(m, Number(it.enrollment_number) || 0), 0);
        localStorage.setItem(LOCAL_SEQ_KEY, String(maxNum));
      }
      if ((effScope === 'PREMATRICULA' || effScope === 'AMBOS') && Array.isArray(snap.technical_pre_enrollments)) {
        localStorage.setItem(LOCAL_PRE_KEY, JSON.stringify(snap.technical_pre_enrollments));
      }
      if (backupId) {
        const list = readLocalBackups().map(b => b.id === backupId
          ? { ...b, restored_at: new Date().toISOString(), restored_by_name: state.profile.full_name }
          : b
        );
        writeLocalBackups(list);
      }
      notifyAllTabsRefresh();
      await Promise.all([loadBackups(), loadData()]);
      showResetFeedback(fb, '✅ Respaldo restaurado correctamente en el sistema.', 'success');
    }

    async function executeFactoryReset(reason) {
      const fb = byId('resetFeedback');
      if (!state.isSuperAdmin) {
        showResetFeedback(fb, 'Acceso denegado. Operación exclusiva de SUPERADMINISTRADOR.', 'error');
        return false;
      }

      if (state.mode === 'supabase' && state.supabase) {
        const { data, error } = await state.supabase.functions.invoke('admin-system-reset', {
          body: { action: 'factory_reset', scope: 'AMBOS', reason },
        });
        if (error || data?.error) {
          let detail = data?.error || error?.message || 'No se pudo completar el restablecimiento de fábrica.';
          try { const bodyErr = await error?.context?.json?.(); if (bodyErr?.error) detail = bodyErr.error; } catch {}
          showResetFeedback(fb, detail, 'error');
          return false;
        }
        const filename = data?.payload
          ? downloadBackupJson(data.payload, 'FABRICA', data.backup?.created_at || new Date().toISOString())
          : 'respaldo_fabrica.json';

        // Limpiar cachés locales de navegador (alertas, bienvenidas, metas, catálogo, cola local)
        window.CLMNotif?.resetAllAlerts?.();
        try {
          Object.keys(localStorage).forEach(k => {
            if (/^clm2027_(bell_alerts|welcome_seen|local_enrollments|local_prematriculas|offline_queue|course_metas|shift_metas|catalog_offerings)/i.test(k)) {
              localStorage.removeItem(k);
            }
          });
          localStorage.setItem(LOCAL_ENROLLMENTS_KEY, '[]');
          localStorage.setItem(LOCAL_SEQ_KEY, '0');
          localStorage.setItem(LOCAL_PRE_KEY, '[]');
          localStorage.setItem(LOCAL_PRE_AUDIT_KEY, '[]');
        } catch {}

        notifyAllTabsRefresh();
        await Promise.all([loadBackups(), loadData()]);
        const fr = data?.factoryReset || {};
        showResetFeedback(
          fb,
          `✅ Restablecimiento de fábrica completado. Respaldo descargado (${filename}). Todo el sistema (Matrículas, Prematrículas, Estudiantes, ${fr.catalog_zeroed ?? 0} metas/cupos de cursos, Dashboard, Reportes, Auditoría, Sesiones y ${fr.users_deleted ?? 0} usuarios) quedó en CERO.`,
          'success'
        );
        return true;
      }

      // Modo local
      const createdAt = new Date().toISOString();
      const clmRows = (() => { try { return JSON.parse(localStorage.getItem(LOCAL_ENROLLMENTS_KEY) || '[]'); } catch { return []; } })();
      const preRows = (() => { try { return JSON.parse(localStorage.getItem(LOCAL_PRE_KEY) || '[]'); } catch { return []; } })();
      const payload = {
        format: 'CLM_2027_SYSTEM_BACKUP_V1',
        scope: 'AMBOS',
        factory_reset: true,
        created_at: createdAt,
        created_by_name: state.profile.full_name,
        created_by_email: state.profile.email,
        reason,
        counts: { enrollments: clmRows.length, technical_pre_enrollments: preRows.length },
        enrollments: clmRows,
        technical_pre_enrollments: preRows,
      };
      const filename = downloadBackupJson(payload, 'FABRICA', createdAt);
      localStorage.setItem(LOCAL_ENROLLMENTS_KEY, '[]');
      localStorage.setItem(LOCAL_SEQ_KEY, '0');
      localStorage.setItem(LOCAL_PRE_KEY, '[]');
      localStorage.setItem(LOCAL_PRE_AUDIT_KEY, '[]');
      try {
        Object.keys(localStorage).forEach(k => {
          if (/^clm2027_(bell_alerts|welcome_seen|audit|sessions)/i.test(k)) localStorage.removeItem(k);
        });
      } catch {}
      notifyAllTabsRefresh();
      await Promise.all([loadBackups(), loadData()]);
      showResetFeedback(fb, `✅ Restablecimiento de fábrica local completado. Respaldo descargado (${filename}).`, 'success');
      return true;
    }

    function openResetModal(scope) {
      if (!state.isSuperAdmin) return;
      state.pendingResetScope = scope;
      const modal = byId('systemResetModal');
      if (!modal) return;
      const isFactory = scope === 'FABRICA';
      const titleEl = byId('systemResetModalTitle');
      const confirmLabel = byId('resetConfirmWord')?.previousElementSibling;
      const confirmInput = byId('resetConfirmWord');
      if (titleEl) {
        titleEl.textContent = isFactory
          ? '☢ Confirmar Restablecimiento de Fábrica (Sistema a 0)'
          : 'Confirmar reinicio de datos en cero';
      }
      byId('systemResetScopeDesc').textContent = isFactory
        ? 'Se respaldará y descargará TODO primero. Luego quedarán en CERO Matrículas, Prematrículas, Estudiantes, Metas, Cupos adicionales, Dashboard de Cursos, Auditoría, Sesiones, Permisos y los demás usuarios (conservando tu cuenta de Superadministrador).'
        : `Módulo seleccionado: ${scopeLabel(scope)}. Se creará un respaldo fechado antes de borrar.`;
      if (confirmLabel) {
        confirmLabel.innerHTML = isFactory
          ? 'Para confirmar, escriba exactamente la palabra <strong>FABRICA</strong> *'
          : 'Para confirmar, escriba exactamente la palabra <strong>REINICIAR</strong> *';
      }
      if (confirmInput) {
        confirmInput.placeholder = isFactory ? 'Escriba FABRICA' : 'Escriba REINICIAR';
        confirmInput.value = '';
      }
      byId('resetReasonInput').value = '';
      showResetFeedback(byId('resetModalFeedback'), '');
      modal.hidden = false;
      modal.setAttribute('aria-hidden', 'false');
    }

    function closeResetModal() {
      const modal = byId('systemResetModal');
      if (!modal) return;
      modal.hidden = true;
      modal.setAttribute('aria-hidden', 'true');
      state.pendingResetScope = null;
    }

    document.querySelectorAll('[data-reset-scope]').forEach(btn => {
      btn.addEventListener('click', () => openResetModal(btn.getAttribute('data-reset-scope')));
    });

    byId('closeSystemResetModal')?.addEventListener('click', closeResetModal);
    byId('cancelSystemResetBtn')?.addEventListener('click', closeResetModal);
    byId('systemResetModal')?.addEventListener('click', e => {
      if (e.target === byId('systemResetModal')) closeResetModal();
    });

    byId('systemResetForm')?.addEventListener('submit', async e => {
      e.preventDefault();
      const scope = state.pendingResetScope;
      const reason = (byId('resetReasonInput')?.value || '').trim();
      const word = (byId('resetConfirmWord')?.value || '').trim().toUpperCase();
      const modalFb = byId('resetModalFeedback');
      const isFactory = scope === 'FABRICA';
      const requiredWord = isFactory ? 'FABRICA' : 'REINICIAR';
      if (!scope) return;
      if (reason.length < 5) {
        showResetFeedback(modalFb, 'Debe escribir un motivo oficial de al menos 5 caracteres.', 'error');
        return;
      }
      if (word !== requiredWord) {
        showResetFeedback(modalFb, `Debe escribir exactamente la palabra ${requiredWord} para confirmar.`, 'error');
        return;
      }
      const btn = byId('confirmSystemResetBtn');
      btn.disabled = true;
      showResetFeedback(
        modalFb,
        isFactory
          ? 'Respaldando todo y restableciendo el sistema completo de fábrica…'
          : 'Generando respaldo con fecha/hora y reiniciando a cero…',
        'warning'
      );
      const ok = isFactory
        ? await executeFactoryReset(reason)
        : await executeBackupOrReset({ action: 'backup_and_reset', scope, reason });
      btn.disabled = false;
      if (ok) closeResetModal();
    });

    byId('btnManualBackup')?.addEventListener('click', async () => {
      const btn = byId('btnManualBackup');
      btn.disabled = true;
      showResetFeedback(byId('resetFeedback'), 'Creando y descargando respaldo con fecha y hora…', 'warning');
      await executeBackupOrReset({ action: 'backup_only', scope: 'AMBOS', reason: 'Respaldo preventivo manual' });
      btn.disabled = false;
    });

    byId('btnRefreshBackups')?.addEventListener('click', loadBackups);

    byId('btnShiftExcelBackup')?.addEventListener('click', async () => {
      const btn = byId('btnShiftExcelBackup');
      const fb = byId('resetFeedback');
      if (!state.isSuperAdmin) return;
      btn.disabled = true;
      btn.textContent = 'Generando Excel…';
      try {
        let clm = [];
        let pre = [];
        if (state.mode === 'supabase' && state.supabase) {
          const buildClm = () =>
            state.supabase.from('enrollment_sheets_view').select('*').order('enrollment_number', { ascending: true });
          const buildPre = () =>
            state.supabase.from('technical_pre_enrollments').select('*').order('sequence_number', { ascending: true }).order('id', { ascending: true });
          const [rClm, rPre] = await Promise.all([
            window.CLMAuth?.fetchAllRows ? window.CLMAuth.fetchAllRows(buildClm) : buildClm(),
            window.CLMAuth?.fetchAllRows ? window.CLMAuth.fetchAllRows(buildPre) : buildPre(),
          ]);
          if (rClm.error || rPre.error) throw (rClm.error || rPre.error);
          clm = rClm.data || [];
          pre = rPre.data || [];
        } else {
          try { clm = JSON.parse(localStorage.getItem(LOCAL_ENROLLMENTS_KEY) || '[]'); } catch {}
          try { pre = JSON.parse(localStorage.getItem(LOCAL_PRE_KEY) || '[]'); } catch {}
        }

        const esc = v => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        const td = v => `<td style="border:1px solid #cbd5e1;padding:4px 6px;text-align:center;">${esc(v || '—')}</td>`;
        const th = v => `<th style="background:#15578c;color:#fff;border:1px solid #0c355d;padding:5px 7px;text-align:center;">${esc(v)}</th>`;

        const clmRowsHtml = clm.map(r => `<tr>${
          td(formatEnrollmentCode(r.enrollment_number)) +
          td(r.enrollment_date) +
          td([r.first_name, r.second_name, r.last_name, r.second_last_name].filter(Boolean).join(' ')) +
          td(r.identity_number) +
          td(r.phone) +
          td(r.sector_name) +
          td(r.specialty_course) +
          td(r.shift_name) +
          td(r.status || 'ACTIVA') +
          td(r.attending_staff_name)
        }</tr>`).join('') || '<tr><td colspan="10">Sin matrículas CLM registradas.</td></tr>';

        const preRowsHtml = pre.map(r => `<tr>${
          td(`PM-${r.academic_year || 2027}-${String(r.sequence_number || 0).padStart(4, '0')}`) +
          td(r.application_date) +
          td([r.first_name, r.second_name, r.last_name, r.second_last_name].filter(Boolean).join(' ')) +
          td(r.identity_number) +
          td(r.phone) +
          td(r.technical_sector) +
          td(r.specialty_course) +
          td(r.shift_name) +
          td(r.status || 'PRE_MATRICULADO') +
          td(r.attending_staff_name)
        }</tr>`).join('') || '<tr><td colspan="10">Sin prematrículas registradas.</td></tr>';

        const stamp = new Date().toISOString().slice(0, 16).replace('T', '_').replace(':', '-');
        const html = `<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="UTF-8"><style>th,td{text-align:center;vertical-align:middle;}</style></head><body style="font-family:Arial,sans-serif;font-size:11px;text-align:center;">` +
          `<h3 style="text-align:center;">RESPALDO DE CIERRE — MATRÍCULAS CLM 2027 (${clm.length} registros)</h3>` +
          `<table><tr>${['N.°','FECHA','PROTAGONISTA','CÉDULA','TELÉFONO','SECTOR','CURSO','TURNO','ESTADO','RESPONSABLE'].map(th).join('')}</tr>${clmRowsHtml}</table>` +
          `<br><h3 style="text-align:center;">RESPALDO DE CIERRE — PREMATRÍCULA TÉCNICA 2027 (${pre.length} registros)</h3>` +
          `<table><tr>${['CÓDIGO','FECHA','ASPIRANTE','CÉDULA','TELÉFONO','SECTOR','CARRERA','TURNO','ESTADO','RESPONSABLE'].map(th).join('')}</tr>${preRowsHtml}</table>` +
          `</body></html>`;

        const blob = new Blob(['\uFEFF', html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `RESPALDO_CIERRE_CLM_PRE_${stamp}.xls`;
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        showResetFeedback(fb, `✅ Excel de cierre descargado (CLM: ${clm.length} · Prematrícula: ${pre.length}). Súbelo a tu carpeta de Google Drive / OneDrive.`, 'success');
      } catch (err) {
        showResetFeedback(fb, `No se pudo generar el Excel de cierre: ${err.message || err}`, 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = '📊 Descargar Excel de cierre (Drive / OneDrive)';
      }
    });

    byId('restoreBackupFileInput')?.addEventListener('change', async e => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        if (!parsed || typeof parsed !== 'object' || parsed.format !== 'CLM_2027_SYSTEM_BACKUP_V1') {
          showResetFeedback(byId('resetFeedback'), 'El archivo seleccionado no es un respaldo oficial CLM 2027 (.json).', 'error');
          return;
        }
        const ok = window.confirm(
          `¿Restaurar el archivo "${file.name}"?\n\n` +
          `Alcance: ${scopeLabel(parsed.scope || 'AMBOS')}\n` +
          `Fecha del respaldo: ${formatDateTimeEs(parsed.created_at)}\n` +
          `Matrículas CLM: ${parsed.enrollments?.length ?? 0} · Prematrículas: ${parsed.technical_pre_enrollments?.length ?? 0}`
        );
        if (!ok) return;
        await executeRestore({ scope: parsed.scope || 'AMBOS', payload: parsed });
      } catch (err) {
        showResetFeedback(byId('resetFeedback'), `No se pudo leer el archivo .json: ${err.message || err}`, 'error');
      }
    });

    searchInput?.addEventListener('input', renderAll);
    byId('btnRefreshAudit')?.addEventListener('click', loadData);
    byId('btnExportAuditExcel')?.addEventListener('click', exportActiveTabExcel);
    byId('btnPrintAudit')?.addEventListener('click', () => window.print());

    if (typeof BroadcastChannel !== 'undefined') {
      const liveChannel = new BroadcastChannel('clm2027_live_sync');
      liveChannel.addEventListener('message', () => { loadData(); });
    }
    window.addEventListener('storage', () => { if (state.mode === 'local') loadData(); });
    window.addEventListener('focus', () => { loadData(); });

    byId('logoutButton')?.addEventListener('click', async () => {
      if (state.mode === 'supabase' && state.supabase) {
        if (state.profile?.id) {
          try {
            await state.supabase.from('active_sessions')
              .update({
                status: 'FINALIZADA',
                enrollment_code: null,
                last_activity_at: new Date().toISOString(),
                observation: 'Cierre de sesión',
              })
              .eq('user_id', state.profile.id);
          } catch {}
        }
        await state.supabase.auth.signOut();
      } else {
        window.CLMAuth?.clearLocalSession();
      }
      window.location.replace('index.html');
    });

    function applyProfile(profile) {
      state.profile = profile;
      const perms = window.CLMAuth.getPermissions(profile);
      state.canRelease = Boolean(perms.manageUsers);
      state.isSuperAdmin = String(profile?.role || '').toUpperCase() === 'SUPERADMINISTRADOR';
      nameEl.textContent = profile.full_name;
      roleEl.textContent = profile.role;
      avatarEl.textContent = window.CLMAuth.getInitials(profile.full_name);

      const allowed = new Set(perms.nav || []);
      document.querySelectorAll('[data-module]').forEach(el => {
        el.hidden = !allowed.has(el.getAttribute('data-module'));
      });

      const tabReset = byId('tabResetSystem');
      if (tabReset) tabReset.hidden = !state.isSuperAdmin;
      if (!state.isSuperAdmin && panels.reseteo) panels.reseteo.hidden = true;
      if (state.isSuperAdmin) {
        loadBackups();
        if (window.location.hash === '#zona-reseteo') setTab('reseteo');
      }
    }

    bootFn = async function bootAudit() {
      const bridge = window.__CLM_SUPABASE_BRIDGE__;

      if (bridge && bridge.isSupabaseConfigured && bridge.supabase) {
        if (bootedMode === 'supabase') return;
        bootedMode = 'supabase';
        state.mode = 'supabase';
        state.supabase = bridge.supabase;

        const session = await bridge.requireSession();
        if (!session) return;

        const { data: profile, error } = await state.supabase
          .from('profiles')
          .select('id,email,full_name,role,active')
          .eq('id', session.user.id)
          .maybeSingle();

        if (profile?.active) {
          await window.CLMAuth?.syncUserPermissionsFromSupabase?.(state.supabase, profile);
        }
        const perms = window.CLMAuth?.getPermissions(profile);
        if (error || !profile?.active || !perms?.viewAudit || !perms?.nav?.includes('auditoria')) {
          window.location.replace('panel.html');
          return;
        }

        applyProfile(profile);
        try {
          const { data: existingSes } = await state.supabase
            .from('active_sessions')
            .select('status')
            .eq('user_id', profile.id)
            .maybeSingle();
          if (!existingSes || !['ACTIVA', 'EDITANDO'].includes(existingSes.status)) {
            await state.supabase.from('active_sessions').upsert({
              user_id: profile.id,
              email: profile.email,
              full_name: profile.full_name,
              role: profile.role,
              sheet_code: window.CLMAuth?.getUserSheetCode?.(profile) || 'SESIÓN WEB ACTIVA',
              enrollment_code: null,
              mode: 'ACTIVA',
              status: 'ACTIVA',
              last_activity_at: new Date().toISOString(),
              observation: 'Consultando Auditoría y Sesiones',
            }, { onConflict: 'user_id' });
          } else {
            await state.supabase.from('active_sessions')
              .update({ last_activity_at: new Date().toISOString() })
              .eq('user_id', profile.id);
          }
        } catch {}
        attachSupabaseRealtime();
        await loadData();
        return;
      }

      if (bootedMode === 'local') return;
      bootedMode = 'local';
      state.mode = 'local';

      const activeLocal = window.CLMAuth?.readLocalSession();
      if (!activeLocal) {
        window.location.replace('login.html');
        return;
      }

      const perms = window.CLMAuth.getPermissions(activeLocal);
      if (!perms.viewAudit || !perms.nav?.includes('auditoria')) {
        window.location.replace('panel.html');
        return;
      }

      applyProfile(activeLocal);
      await loadData();
    };

    bootFn();
  }

  window.__CLM_BOOT_AUDIT__ = () => {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initAuditPage, { once: true });
    } else {
      initAuditPage();
      if (bootFn) bootFn();
    }
  };

  const fallbackInitAudit = () => {
    if (!window.__CLM_SUPABASE_BRIDGE__) initAuditPage();
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => queueMicrotask(fallbackInitAudit), { once: true });
  } else {
    queueMicrotask(fallbackInitAudit);
  }
})();




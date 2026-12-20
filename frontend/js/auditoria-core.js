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
    };

    const state = {
      mode: 'local',
      supabase: null,
      profile: null,
      canRelease: false,
      activeTab: 'sesiones',
      sessions: [],
      cancellations: [],
      auditRows: [],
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

      statusBadge.textContent = 'Sincronizando auditoría…';
      try { await state.supabase.rpc('cleanup_expired_sessions'); } catch {}

      const [cancelsRes, auditRes, sessionsRes, profilesRes] = await Promise.all([
        state.supabase.from('enrollment_sheets_view').select('*').eq('status', 'ANULADA').order('cancelled_at', { ascending: false }),
        state.supabase.from('audit_log').select('occurred_at,operation,table_name,record_id,reason,actor_id').order('occurred_at', { ascending: false }).limit(250),
        state.supabase.from('active_sessions').select('*').order('last_activity_at', { ascending: false }).limit(100),
        state.supabase.from('profiles').select('id,full_name,email,role'),
      ]);

      const profileById = new Map((profilesRes.data || []).map(p => [p.id, p]));

      state.cancellations = (cancelsRes.data || []).map(r => ({
        enrollment_number: r.enrollment_number,
        protagonist: [r.first_name, r.second_name, r.last_name, r.second_last_name].filter(Boolean).join(' '),
        course: r.specialty_course || '',
        shift: r.shift_name || '',
        cancelled_at: r.cancelled_at,
        reason: r.cancellation_reason || '',
        cancelled_by: r.attending_staff_name || r.registered_by_email || '',
        record: r,
      }));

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

      statusBadge.textContent = 'En tiempo real (Supabase)';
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
        <html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="UTF-8"></head>
        <body style="font-family:Arial,sans-serif;">
          <h3>CLM ${window.CLMYear?.academicYear() || 2027} — ${escapeHtml(state.activeTab.toUpperCase())}</h3>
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
      window.location.replace('login.html');
    });

    function applyProfile(profile) {
      state.profile = profile;
      const perms = window.CLMAuth.getPermissions(profile);
      state.canRelease = Boolean(perms.manageUsers);
      nameEl.textContent = profile.full_name;
      roleEl.textContent = profile.role;
      avatarEl.textContent = window.CLMAuth.getInitials(profile.full_name);

      const allowed = new Set(perms.nav || []);
      document.querySelectorAll('[data-module]').forEach(el => {
        el.hidden = !allowed.has(el.getAttribute('data-module'));
      });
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
          window.location.replace('index.html');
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
        window.location.replace('index.html');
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




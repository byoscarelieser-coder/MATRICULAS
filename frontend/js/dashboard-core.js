// ============================================================================
// MATRÍCULAS CLM 2027 — PANEL PRINCIPAL CON MENÚS SEGÚN ROL
// Exige sesión iniciada desde login.html (en Supabase o en modo local).
// ============================================================================
(function () {
  if (window.__CLM_DASHBOARD_CORE_LOADED__) return;
  window.__CLM_DASHBOARD_CORE_LOADED__ = true;

  let uiInitialized = false;
  let bootedMode = null;
  let bootFn = null;

  const MODULE_PAGES = {
    matriculas: 'matriculas.html',
    prematriculas: 'prematriculas.html',
    estudiantes: 'estudiantes.html',
    cursos: 'cursos.html',
    reportes: 'reportes.html',
    documentos: 'guia-uso.html',
    usuarios: 'usuarios.html',
    permisos: 'permisos.html',
    auditoria: 'auditoria.html',
  };

  function applyRoleNavigation(profile) {
    const auth = window.CLMAuth;
    const perms = auth ? auth.getPermissions(profile) : { nav: ['inicio', 'matriculas'] };
    const allowed = new Set(perms.nav || []);

    // Si al usuario se le deshabilitó "Panel principal" en Permisos, enviarlo directo a su primer módulo activo
    if (!allowed.has('inicio')) {
      const firstMod = (perms.nav || []).find(mod => MODULE_PAGES[mod]);
      if (firstMod) {
        window.location.replace(MODULE_PAGES[firstMod]);
        return { redirected: true, isCollaborator: false, perms };
      }
    }

    document.querySelectorAll('[data-module]').forEach(el => {
      const mod = el.getAttribute('data-module');
      el.hidden = !allowed.has(mod);
    });

    // Vista limpia y enfocada para COLABORADOR: oculta indicadores ejecutivos y muestra solo sus módulos activos
    const isCollaborator = String(profile?.role || '').toUpperCase() === 'COLABORADOR';
    const adminSummary = document.getElementById('adminSummarySection');
    if (adminSummary) adminSummary.hidden = isCollaborator;

    if (isCollaborator) {
      const topH1 = document.querySelector('.topbar h1');
      if (topH1) topH1.textContent = 'Mi Espacio de Trabajo';
      const welcomeH2 = document.querySelector('.welcome h2');
      if (welcomeH2) welcomeH2.textContent = `Hola, ${profile.full_name || 'Colaborador'}`;
      const welcomeP = document.querySelector('.welcome p');
      const sheetCode = auth?.getUserSheetCode?.(profile) || '';
      if (welcomeP) {
        welcomeP.textContent = sheetCode
          ? `Sesión operativa activa · Hoja asignada: ${sheetCode}. Selecciona un módulo habilitado para comenzar.`
          : 'Selecciona uno de tus módulos habilitados para comenzar a trabajar.';
      }
      const modTitle = document.getElementById('modulesHeadingTitle');
      const modDesc = document.getElementById('modulesHeadingDesc');
      if (modTitle) modTitle.textContent = 'Tus módulos habilitados';
      if (modDesc) modDesc.textContent = 'Solo se muestran las áreas autorizadas para tu cuenta.';
    }

    return { redirected: false, isCollaborator, perms };
  }

  function initDashboard() {
    if (uiInitialized) return;
    uiInitialized = true;

    const currentUserEl = document.getElementById('currentUser');
    const currentRoleEl = document.getElementById('currentRole');
    const avatarEl = document.querySelector('.user-avatar');
    const logoutBtn = document.getElementById('logoutButton');
    const status = document.getElementById('dashboardStatus');
    const badge = document.querySelector('.connection-badge');

    const state = {
      mode: 'local',
      supabase: null,
    };

    logoutBtn?.addEventListener('click', async () => {
      if (state.mode === 'supabase' && state.supabase) {
        await state.supabase.auth.signOut();
      } else {
        window.CLMAuth?.clearLocalSession();
      }
      window.location.replace('index.html');
    });

    bootFn = async function bootDashboard() {
      const bridge = window.__CLM_SUPABASE_BRIDGE__;
      if (navigator.onLine && bridge && bridge.isSupabaseConfigured && bridge.supabase) {
        if (bootedMode === 'supabase') return;
        bootedMode = 'supabase';
        state.mode = 'supabase';
        state.supabase = bridge.supabase;

        const session = await bridge.requireSession();
        if (!session) return;

        const { data: profile, error: profileError } = await state.supabase
          .from('profiles')
          .select('id,full_name,email,role,active')
          .eq('id', session.user.id)
          .maybeSingle();

        if (profileError || !profile || !profile.active) {
          await state.supabase.auth.signOut();
          window.location.replace('login.html');
          return;
        }

        await window.CLMAuth?.syncUserPermissionsFromSupabase?.(state.supabase, profile);
        currentUserEl.textContent = profile.full_name;
        currentRoleEl.textContent = profile.role;
        if (avatarEl && window.CLMAuth) avatarEl.textContent = window.CLMAuth.getInitials(profile.full_name);
        const navState = applyRoleNavigation(profile);
        if (navState.redirected) return;

        if (navState.isCollaborator) {
          if (status) {
            status.querySelector('strong').textContent = `Sesión verificada · ${profile.full_name}`;
            status.querySelector('p').textContent = 'Tu acceso muestra únicamente los módulos asignados por Administración. Todas tus operaciones quedan sincronizadas en tiempo real.';
          }
          return;
        }

        const refreshSupabaseCounts = async () => {
          // Ruta rápida (~200 bytes): evita descargar miles de filas solo para contar KPIs
          const summaryRes = await state.supabase.rpc('get_dashboard_summary');
          let uniqueStudents = 0;
          let activeEnrCount = 0;
          let activeCoursesCount = 0;
          let availableSpots = 0;
          let technicalPrematriculas = 0;
          let technicalMatriculas = 0;
          let technicalMeta = 0;
          let technicalAvailableSpots = 0;

          if (!summaryRes.error && summaryRes.data && typeof summaryRes.data === 'object') {
            const s = summaryRes.data;
            uniqueStudents = Number(s.unique_students) || 0;
            activeEnrCount = Number(s.active_enrollments) || 0;
            activeCoursesCount = Number(s.active_courses) || 0;
            const totalBecas = Number(s.total_becas) || 0;
            const regularActive = Number(s.regular_active) || 0;
            availableSpots = Math.max(0, totalBecas - regularActive);
            technicalPrematriculas = Number(s.technical_prematriculas) || 0;
            technicalMatriculas = Number(s.technical_matriculas) || 0;
            technicalMeta = Number(s.technical_meta) || 0;
            technicalAvailableSpots = Number(s.technical_available);
            if (!Number.isFinite(technicalAvailableSpots)) {
              const occupancy = Number(s.technical_occupancy) || (technicalPrematriculas + technicalMatriculas);
              technicalAvailableSpots = Math.max(0, technicalMeta - occupancy);
            }
          } else {
            const fetchEnr = () =>
              window.CLMAuth?.fetchAllRows
                ? window.CLMAuth.fetchAllRows(() =>
                    state.supabase
                      .from('enrollments')
                      .select('id, student_id, is_extra_quota')
                      .eq('status', 'ACTIVA')
                      .order('id', { ascending: true })
                  )
                : state.supabase
                    .from('enrollments')
                    .select('id, student_id, is_extra_quota')
                    .eq('status', 'ACTIVA');
            const [enrRes, catRes, techPreRes] = await Promise.all([
              fetchEnr(),
              state.supabase
                .from('clm_catalog_offerings')
                .select('becas')
                .eq('active', true),
              window.CLMAuth?.fetchAllRows
                ? window.CLMAuth.fetchAllRows(() =>
              state.supabase
                .from('technical_pre_enrollments')
                .select('status')
                .eq('academic_year', window.CLMYear?.academicYear?.() || 2027)
                  )
                : state.supabase
              .from('technical_pre_enrollments')
              .select('status')
              .eq('academic_year', window.CLMYear?.academicYear?.() || 2027),
            ]);

            if (enrRes.error || catRes.error || techPreRes.error) {
              status.querySelector('strong').textContent = 'No se pudieron cargar los indicadores';
              status.querySelector('p').textContent = 'La conexión existe, pero las tablas o permisos RLS aún no están listos.';
              return false;
            }

            const activeEnr = Array.isArray(enrRes.data) ? enrRes.data : [];
            const activeCourses = Array.isArray(catRes.data) ? catRes.data : [];
            const technicalRows = Array.isArray(techPreRes.data) ? techPreRes.data : [];
            uniqueStudents = new Set(activeEnr.map(r => r.student_id).filter(Boolean)).size;
            activeEnrCount = activeEnr.length;
            activeCoursesCount = activeCourses.length;
            const totalBecas = activeCourses.reduce((sum, r) => sum + (Number(r.becas) || 0), 0);
            const regularActive = activeEnr.filter(r => !r.is_extra_quota).length;
            availableSpots = Math.max(0, totalBecas - regularActive);
            technicalPrematriculas = technicalRows.filter(r => r.status === 'PRE_MATRICULADO').length;
            technicalMatriculas = technicalRows.filter(r => r.status === 'CONFIRMADA').length;
          }

          if (!technicalMeta) {
            try {
              const technicalCatalog = JSON.parse(localStorage.getItem('technical_career_offer_catalog_v1') || '[]');
              if (Array.isArray(technicalCatalog)) {
                technicalMeta = technicalCatalog.reduce((sum, item) =>
                  sum
                  + (Number(item.meta_matutino) || 0)
                  + (Number(item.meta_vespertino) || 0)
                  + (Number(item.meta_sabado) || 0)
                  + (Number(item.meta_domingo) || 0),
                0);
              }
            } catch {}
            if (!technicalAvailableSpots) {
              technicalAvailableSpots = Math.max(0, technicalMeta - technicalPrematriculas - technicalMatriculas);
            }
          }

          const values = {
            studentCount: uniqueStudents.toLocaleString('es-ES'),
            enrollmentCount: activeEnrCount.toLocaleString('es-ES'),
            courseCount: activeCoursesCount.toLocaleString('es-ES'),
            offeringCount: availableSpots.toLocaleString('es-ES'),
            technicalPrematriculaCount: technicalPrematriculas.toLocaleString('es-ES'),
            technicalMatriculaCount: technicalMatriculas.toLocaleString('es-ES'),
            technicalAvailableSpots: technicalAvailableSpots.toLocaleString('es-ES'),
          };
          for (const [id, val] of Object.entries(values)) {
            const el = document.getElementById(id);
            if (el) el.textContent = val;
          }
          document.querySelectorAll('.stat-card small').forEach(label => { label.textContent = 'En tiempo real'; });
          return true;
        };

        const loadedOk = await refreshSupabaseCounts();
        if (!loadedOk) return;

        let rtTimer = null;
        const scheduleRefresh = () => {
          clearTimeout(rtTimer);
          rtTimer = setTimeout(() => { refreshSupabaseCounts(); }, 200);
        };
        try {
          state.supabase
            .channel('clm2027-dashboard-live')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'enrollments' }, scheduleRefresh)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'clm_catalog_offerings' }, scheduleRefresh)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'technical_pre_enrollments' }, scheduleRefresh)
            .subscribe();
        } catch {}
        window.addEventListener('focus', scheduleRefresh);

        if (badge) badge.textContent = '● Conectado';
        status.querySelector('strong').textContent = 'Sesión verificada';
        status.querySelector('p').textContent = `Sesión activa como ${profile.full_name} (${profile.role}). Los módulos visibles responden a su matriz de permisos.`;
        return;
      }

      if (bootedMode === 'local') return;
      bootedMode = 'local';
      state.mode = 'local';

      const profile = window.CLMAuth?.readLocalSession();
      if (!profile) {
        window.location.replace('login.html');
        return;
      }

      currentUserEl.textContent = profile.full_name;
      currentRoleEl.textContent = profile.role;
      if (avatarEl && window.CLMAuth) avatarEl.textContent = window.CLMAuth.getInitials(profile.full_name);
      const navState = applyRoleNavigation(profile);
      if (navState.redirected) return;

      if (navState.isCollaborator) {
        if (status) {
          status.querySelector('strong').textContent = `Espacio de trabajo activo: ${profile.full_name}`;
          status.querySelector('p').textContent = 'Solo se muestran los módulos habilitados para tu usuario.';
        }
        return;
      }

      // Mostrar conteo en tiempo real de matrículas activas locales
      const refreshLocalCounts = () => {
        let localEnrollments = [];
        try {
          localEnrollments = JSON.parse(localStorage.getItem('clm2027_local_enrollments_v1') || '[]');
        } catch {
          localEnrollments = [];
        }
        let technicalRows = [];
        try {
          technicalRows = JSON.parse(localStorage.getItem('technical_pre_enrollments_local_v1') || '[]');
        } catch {}
        const activeEnrollments = localEnrollments.filter(r => (r.status || 'ACTIVA') === 'ACTIVA');
        const uniqueStudents = new Set(
          activeEnrollments.map(r => (r.identity_number || `${r.first_name} ${r.last_name}`).toUpperCase())
        ).size;
        const technicalPrematriculas = technicalRows.filter(r => r.status === 'PRE_MATRICULADO').length;
        const technicalMatriculas = technicalRows.filter(r => r.status === 'CONFIRMADA').length;
        const technicalOccupancy = technicalPrematriculas + technicalMatriculas;
        let technicalMeta = 0;
        try {
          const technicalCatalog = JSON.parse(localStorage.getItem('technical_career_offer_catalog_v1') || '[]');
          if (Array.isArray(technicalCatalog)) {
            technicalMeta = technicalCatalog.reduce((sum, item) =>
              sum
              + (Number(item.meta_matutino) || 0)
              + (Number(item.meta_vespertino) || 0)
              + (Number(item.meta_sabado) || 0)
              + (Number(item.meta_domingo) || 0),
            0);
          }
        } catch {}

        const sEl = document.getElementById('studentCount');
        const eEl = document.getElementById('enrollmentCount');
        const cEl = document.getElementById('courseCount');
        const oEl = document.getElementById('offeringCount');
        const tpEl = document.getElementById('technicalPrematriculaCount');
        const tmEl = document.getElementById('technicalMatriculaCount');
        const tsEl = document.getElementById('technicalAvailableSpots');
        if (sEl) sEl.textContent = String(uniqueStudents);
        if (eEl) eEl.textContent = String(activeEnrollments.length);
        if (tpEl) tpEl.textContent = String(technicalPrematriculas);
        if (tmEl) tmEl.textContent = String(technicalMatriculas);
        if (tsEl) tsEl.textContent = String(Math.max(0, technicalMeta - technicalOccupancy));

        if (window.CLMCatalog?.readCatalog) {
          const cat = window.CLMCatalog.readCatalog().filter(i => i.active !== false);
          const totalBecas = cat.reduce((acc, it) => acc + (Number(it.becas) || 0), 0);
          const regularActive = activeEnrollments.filter(r => !r.is_extra_quota).length;
          const availableSpots = Math.max(0, totalBecas - regularActive);
          if (cEl) cEl.textContent = String(cat.length);
          if (oEl) oEl.textContent = availableSpots.toLocaleString('es-ES');
          document.querySelectorAll('.stat-card small').forEach(label => {
            label.textContent = 'Actualizado en tiempo real';
          });
        }
      };

      refreshLocalCounts();
      if (typeof BroadcastChannel !== 'undefined') {
        const liveChannel = new BroadcastChannel('clm2027_live_sync');
        liveChannel.addEventListener('message', refreshLocalCounts);
      }
      window.addEventListener('storage', e => {
        if (!e.key || ['clm2027_local_enrollments_v1', 'clm2027_offerings_catalog_v1', 'technical_pre_enrollments_local_v1', 'technical_career_offer_catalog_v1'].includes(e.key)) {
          refreshLocalCounts();
        }
      });
      window.addEventListener('focus', refreshLocalCounts);

      if (badge) badge.textContent = '● En tiempo real';
      if (!navigator.onLine && badge) badge.textContent = '● Sin internet · datos locales';
      if (status) {
        status.querySelector('strong').textContent = `Sesión activa: ${profile.full_name} (${profile.role})`;
        status.querySelector('p').textContent = navigator.onLine
          ? `Indicadores y accesos conectados en tiempo real según la matriz de roles CLM ${window.CLMYear?.academicYear() || 2027}.`
          : `Indicadores calculados con datos guardados en este dispositivo. Se actualizan entre pestañas; la sincronización con el servidor espera la conexión.`;
      }
    };

    bootFn();
  }

  window.__CLM_BOOT_DASHBOARD__ = () => {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initDashboard, { once: true });
    } else {
      initDashboard();
      if (bootFn) bootFn();
    }
  };

  const fallbackInitDashboard = () => {
    if (!window.__CLM_SUPABASE_BRIDGE__) initDashboard();
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => queueMicrotask(fallbackInitDashboard), { once: true });
  } else {
    queueMicrotask(fallbackInitDashboard);
  }
})();

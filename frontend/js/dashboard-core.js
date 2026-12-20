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

  function applyRoleNavigation(role) {
    const auth = window.CLMAuth;
    const perms = auth ? auth.getPermissions(role) : { nav: ['inicio', 'matriculas'] };
    const allowed = new Set(perms.nav || []);

    document.querySelectorAll('[data-module]').forEach(el => {
      const mod = el.getAttribute('data-module');
      el.hidden = !allowed.has(mod);
    });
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
      window.location.replace('login.html');
    });

    bootFn = async function bootDashboard() {
      const bridge = window.__CLM_SUPABASE_BRIDGE__;

      if (bridge && bridge.isSupabaseConfigured && bridge.supabase) {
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
        applyRoleNavigation(profile);

        const counts = await Promise.all([
          state.supabase.from('students').select('*', { count: 'exact', head: true }),
          state.supabase.from('enrollments').select('*', { count: 'exact', head: true }),
          state.supabase.from('clm_catalog_offerings').select('*', { count: 'exact', head: true }).eq('active', true),
          state.supabase.from('academic_offerings').select('*', { count: 'exact', head: true }).eq('active', true),
        ]);

        if (counts.some(r => r.error)) {
          status.querySelector('strong').textContent = 'No se pudieron cargar los indicadores';
          status.querySelector('p').textContent = 'La conexión existe, pero las tablas o permisos RLS aún no están listos.';
          return;
        }

        ['studentCount', 'enrollmentCount', 'courseCount', 'offeringCount'].forEach((id, index) => {
          const el = document.getElementById(id);
          if (el) el.textContent = String(counts[index].count ?? 0);
        });
        document.querySelectorAll('.stat-card small').forEach(label => { label.textContent = 'Dato real de Supabase'; });
        if (badge) badge.textContent = '● Conectado a Supabase';
        status.querySelector('strong').textContent = 'Sesión verificada en Supabase';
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
      applyRoleNavigation(profile);

      // Mostrar conteo en tiempo real de matrículas activas locales
      const refreshLocalCounts = () => {
        let localEnrollments = [];
        try {
          localEnrollments = JSON.parse(localStorage.getItem('clm2027_local_enrollments_v1') || '[]');
        } catch {
          localEnrollments = [];
        }
        const activeEnrollments = localEnrollments.filter(r => (r.status || 'ACTIVA') === 'ACTIVA');
        const uniqueStudents = new Set(
          activeEnrollments.map(r => (r.identity_number || `${r.first_name} ${r.last_name}`).toUpperCase())
        ).size;

        const sEl = document.getElementById('studentCount');
        const eEl = document.getElementById('enrollmentCount');
        const cEl = document.getElementById('courseCount');
        const oEl = document.getElementById('offeringCount');
        if (sEl) sEl.textContent = String(uniqueStudents);
        if (eEl) eEl.textContent = String(activeEnrollments.length);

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
        if (!e.key || ['clm2027_local_enrollments_v1', 'clm2027_offerings_catalog_v1'].includes(e.key)) {
          refreshLocalCounts();
        }
      });
      window.addEventListener('focus', refreshLocalCounts);

      if (badge) badge.textContent = '● En tiempo real';
      if (status) {
        status.querySelector('strong').textContent = `Sesión activa: ${profile.full_name} (${profile.role})`;
          status.querySelector('p').textContent = `Indicadores y accesos conectados en tiempo real según la matriz de roles CLM ${window.CLMYear?.academicYear() || 2027}.`;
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

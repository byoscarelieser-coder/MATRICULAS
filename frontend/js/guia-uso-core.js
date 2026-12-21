// ============================================================================
// MATRÍCULAS CLM 2027 — GUÍA DE USO (SOPORTE SUPABASE Y MODO LOCAL)
// Aplica sesión real, oculta módulos bloqueados en Permisos y protege el acceso.
// ============================================================================
(function () {
  if (window.__CLM_GUIA_CORE_LOADED__) return;
  window.__CLM_GUIA_CORE_LOADED__ = true;

  let bootedMode = null;

  function applyGuideProfile(profile, mode, supabaseClient) {
    const auth = window.CLMAuth;
    if (!auth || !profile) return;
    const permissions = auth.getPermissionsForUser(profile);
    const allowed = new Set(permissions?.nav || []);

    if (!allowed.has('documentos')) {
      window.location.replace('panel.html');
      return;
    }

    document.querySelectorAll('[data-module]').forEach(el => {
      const mod = el.getAttribute('data-module');
      el.hidden = !allowed.has(mod);
    });

    // Ocultar la sección de "ADMINISTRACIÓN" si el usuario no tiene módulos administrativos
    const hasAdminNav = allowed.has('usuarios') || allowed.has('permisos') || allowed.has('auditoria');
    const adminTitle = document.getElementById('guideAdminNavTitle');
    if (adminTitle) adminTitle.hidden = !hasAdminNav;

    const name = document.getElementById('reportUserName');
    const role = document.getElementById('reportUserRole');
    const avatar = document.getElementById('reportUserAvatar');
    const displayName = auth.resolveFullNameByIdentity
      ? auth.resolveFullNameByIdentity(profile.full_name, profile.email) || profile.full_name || profile.email
      : (profile.full_name || profile.email);

    if (name) name.textContent = displayName;
    if (role) role.textContent = permissions?.label || profile.role || 'Cuenta institucional';
    if (avatar) avatar.textContent = auth.getInitials(displayName);

    const logoutBtn = document.getElementById('logoutButton');
    if (logoutBtn && !logoutBtn.dataset.bound) {
      logoutBtn.dataset.bound = '1';
      logoutBtn.addEventListener('click', async () => {
        auth.releaseActiveSession?.(profile.email, 'Cierre de sesión');
        if (mode === 'supabase' && supabaseClient) {
          try { await supabaseClient.auth.signOut(); } catch {}
        }
        auth.clearLocalSession?.();
        window.location.replace('index.html');
      });
    }
  }

  async function bootGuide() {
    const auth = window.CLMAuth;
    if (!auth) return;

    const bridge = window.__CLM_SUPABASE_BRIDGE__;
    if (bridge && bridge.isSupabaseConfigured && bridge.supabase) {
      if (bootedMode === 'supabase') return;
      bootedMode = 'supabase';

      const session = await bridge.requireSession();
      if (!session) return;

      const { data: profile, error } = await bridge.supabase
        .from('profiles')
        .select('id,email,full_name,role,active')
        .eq('id', session.user.id)
        .maybeSingle();

      if (error || !profile || !profile.active) {
        await bridge.supabase.auth.signOut();
        window.location.replace('login.html');
        return;
      }

      await auth.syncUserPermissionsFromSupabase?.(bridge.supabase, profile);
      applyGuideProfile(profile, 'supabase', bridge.supabase);
      return;
    }

    if (bootedMode === 'local') return;
    bootedMode = 'local';

    const user = auth.readLocalSession?.();
    if (!user) {
      window.location.replace('login.html');
      return;
    }
    applyGuideProfile(user, 'local', null);
  }

  window.__CLM_BOOT_GUIDE__ = () => {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => { bootGuide(); }, { once: true });
    } else {
      bootGuide();
    }
  };

  const fallbackInitGuide = () => {
    if (!window.__CLM_SUPABASE_BRIDGE__) bootGuide();
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => queueMicrotask(fallbackInitGuide), { once: true });
  } else {
    queueMicrotask(fallbackInitGuide);
  }
})();

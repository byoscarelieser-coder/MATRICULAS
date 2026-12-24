// ============================================================================
// MATRÍCULAS CLM 2027 — PANTALLA PRINCIPAL DE ACCESO (LOGIN)
// Funciona con Supabase (producción) y en modo local (Live Server / pruebas).
// ============================================================================
(function () {
  if (window.__CLM_LOGIN_CORE_LOADED__) return;
  window.__CLM_LOGIN_CORE_LOADED__ = true;

  let uiInitialized = false;
  let bootedMode = null;
  let bootFn = null;

  function initLogin() {
    if (uiInitialized) return;
    uiInitialized = true;

    const form = document.getElementById('loginForm');
    if (!form) return;

    const emailInput = document.getElementById('username');
    const passwordInput = document.getElementById('password');
    const togglePassword = document.getElementById('togglePassword');
    const message = document.getElementById('loginMessage');
    const forgotPassword = document.getElementById('forgotPassword');
    const loginButton = document.getElementById('loginButton');
    const postLoginTarget = 'panel.html';
    const resolveLandingPage = profile => {
      const perms = window.CLMAuth?.getPermissionsForUser?.(profile);
      const nav = Array.isArray(perms?.nav) ? perms.nav : ['inicio', 'matriculas'];
      if (nav.includes('inicio')) return postLoginTarget;
      const map = {
        matriculas: 'matriculas.html',
        prematriculas: 'prematriculas.html',
        estudiantes: 'estudiantes.html',
        documentos: 'guia-uso.html',
      };
      const first = nav.find(m => map[m]);
      return first ? map[first] : postLoginTarget;
    };

    const state = {
      mode: 'local', // 'supabase' | 'local'
      supabase: null,
    };

    const showMessage = (text, type = 'error') => {
      message.textContent = text;
      message.dataset.type = type;
      message.hidden = false;
    };

    // Capa 6: Protección anti-fuerza bruta (límite progresivo de intentos fallidos)
    const GUARD_KEY = 'clm2027_login_guard_v1';
    const readGuard = () => {
      try {
        const g = JSON.parse(localStorage.getItem(GUARD_KEY) || '{}');
        return { fails: Number(g.fails) || 0, lockedUntil: Number(g.lockedUntil) || 0 };
      } catch {
        return { fails: 0, lockedUntil: 0 };
      }
    };
    const writeGuard = g => { try { localStorage.setItem(GUARD_KEY, JSON.stringify(g)); } catch {} };
    const resetGuard = () => { try { localStorage.removeItem(GUARD_KEY); } catch {} };
    const recordFailure = () => {
      const g = readGuard();
      g.fails += 1;
      if (g.fails >= 8) g.lockedUntil = Date.now() + 5 * 60 * 1000;
      else if (g.fails >= 5) g.lockedUntil = Date.now() + 60 * 1000;
      writeGuard(g);
      return g;
    };

    const params = new URLSearchParams(window.location.search);
    if (params.get('timeout') === '1') {
      showMessage('🔒 Su sesión se cerró automáticamente tras 30 minutos de inactividad para proteger la información.', 'warning');
    }

    togglePassword?.addEventListener('click', () => {
      const visible = passwordInput.type === 'text';
      passwordInput.type = visible ? 'password' : 'text';
      togglePassword.setAttribute('aria-label', visible ? 'Mostrar contraseña' : 'Ocultar contraseña');
      togglePassword.setAttribute('aria-pressed', String(!visible));
    });

    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (!form.reportValidity()) return;

      const guard = readGuard();
      if (guard.lockedUntil > Date.now()) {
        const secs = Math.ceil((guard.lockedUntil - Date.now()) / 1000);
        showMessage(`🛡️ Acceso bloqueado temporalmente por múltiples intentos fallidos. Intente nuevamente en ${secs} segundo(s).`, 'error');
        return;
      }

      const rawIdentifier = emailInput.value.trim().toLowerCase();
      const cleanUserHandle = window.CLMAuth?.normalizeUsername
        ? window.CLMAuth.normalizeUsername(rawIdentifier)
        : rawIdentifier.replace(/^@+/, '');
      const password = passwordInput.value;

      if (state.mode === 'supabase' && state.supabase) {
        loginButton.disabled = true;
        loginButton.querySelector('span').textContent = 'VERIFICANDO…';

        let resolvedEmail = rawIdentifier;
        if (!rawIdentifier.includes('@')) {
          const { data: emailFromUser } = await state.supabase.rpc('resolve_login_email', {
            p_identifier: cleanUserHandle,
          });
          resolvedEmail = emailFromUser ? String(emailFromUser).trim().toLowerCase() : '';
        }

        if (!resolvedEmail) {
          loginButton.disabled = false;
          loginButton.querySelector('span').textContent = 'INICIAR SESIÓN';
          const updated = recordFailure();
          showMessage(
            updated.lockedUntil > Date.now()
              ? '🛡️ Demasiados intentos fallidos. Acceso bloqueado temporalmente por seguridad.'
              : 'Credenciales inválidas. Revise su usuario/correo y contraseña o consulte al administrador.'
          );
          return;
        }

        const { error } = await state.supabase.auth.signInWithPassword({ email: resolvedEmail, password });
        loginButton.disabled = false;
        loginButton.querySelector('span').textContent = 'INICIAR SESIÓN';
        if (error) {
          const updated = recordFailure();
          showMessage(
            updated.lockedUntil > Date.now()
              ? '🛡️ Demasiados intentos fallidos. Acceso bloqueado temporalmente por seguridad.'
              : 'Credenciales inválidas. Revise su usuario/correo y contraseña o consulte al administrador.'
          );
        } else {
          resetGuard();
          try { await state.supabase.rpc('record_user_last_access'); } catch {}
          let targetUrl = postLoginTarget;
          try {
            const { data: { user } } = await state.supabase.auth.getUser();
            if (user?.id) {
              const { data: prof } = await state.supabase
                .from('profiles')
                .select('id,email,full_name,role')
                .eq('id', user.id)
                .maybeSingle();
              if (prof) {
                await window.CLMAuth?.syncUserPermissionsFromSupabase?.(state.supabase, prof);
                targetUrl = resolveLandingPage(prof);
                await state.supabase.from('active_sessions').upsert({
                  user_id: prof.id,
                  email: prof.email,
                  full_name: prof.full_name,
                  role: prof.role,
                  sheet_code: window.CLMAuth?.getUserSheetCode?.(prof) || 'SESIÓN WEB ACTIVA',
                  enrollment_code: null,
                  mode: 'ACTIVA',
                  status: 'ACTIVA',
                  last_activity_at: new Date().toISOString(),
                  observation: 'Inicio de sesión desde Login',
                }, { onConflict: 'user_id' });
              }
            }
          } catch {}
          window.location.replace(targetUrl);
        }
        return;
      }

      // Modo local (pruebas antes de conectar Supabase .env.local)
      const auth = window.CLMAuth;
      if (!auth) {
        showMessage('Error interno al cargar módulo de autenticación.', 'error');
        return;
      }

      const users = auth.readLocalUsers();
      const matched = users.find(u => {
        const uEmail = String(u.email || '').trim().toLowerCase();
        const uHandle = auth.normalizeUsername ? auth.normalizeUsername(u.username) : String(u.username || '').toLowerCase();
        return uEmail === rawIdentifier || (cleanUserHandle && uHandle === cleanUserHandle);
      });
      if (!matched) {
        recordFailure();
        showMessage('Credenciales inválidas. Revise su usuario/correo y contraseña o consulte al administrador.', 'error');
        return;
      }
      if (!matched.active) {
        showMessage('Esta cuenta se encuentra desactivada. Consulte al administrador.', 'error');
        return;
      }
      if (!password || password.trim().length < 4) {
        showMessage('Ingrese una contraseña válida.', 'warning');
        return;
      }

      if (matched.password_hash) {
        const valid = await auth.verifyLocalPassword(matched, password);
        if (!valid) {
          const updated = recordFailure();
          showMessage(
            updated.lockedUntil > Date.now()
              ? '🛡️ Demasiados intentos fallidos. Acceso bloqueado temporalmente por seguridad.'
              : 'Credenciales inválidas. Si requiere cambio, solicítelo al Administrador o Superadministrador.',
            'error'
          );
          return;
        }
      }

      resetGuard();

      auth.writeLocalSession(matched);
      auth.upsertActiveSession({
        profile: matched,
        sheetCode: auth.getUserSheetCode?.(matched) || 'SESIÓN WEB ACTIVA',
        enrollmentCode: '',
        mode: 'ACTIVA',
        status: 'ACTIVA',
        observation: 'Inicio de sesión desde Login',
      });
      auth.logAuditEvent({
        actor: matched,
        action: 'INICIO DE SESIÓN',
        detail: `Acceso concedido (${matched.role})`,
      });
      window.location.replace(resolveLandingPage(matched));
    });

    forgotPassword?.addEventListener('click', event => {
      event.preventDefault();
      showMessage(
        'Solo el Administrador o Superadministrador gestiona y restablece contraseñas. Solicite el cambio a administración.',
        'warning'
      );
    });

    bootFn = async function bootLogin() {
      const bridge = window.__CLM_SUPABASE_BRIDGE__;
      if (!navigator.onLine) {
        bootedMode = 'local';
        state.mode = 'local';
        const activeLocal = window.CLMAuth?.readLocalSession();
        if (activeLocal) window.location.replace('panel.html');
        return;
      }
      if (bridge && bridge.isSupabaseConfigured && bridge.supabase) {
        if (bootedMode === 'supabase') return;
        bootedMode = 'supabase';
        state.mode = 'supabase';
        state.supabase = bridge.supabase;
        const { data: { session } } = await state.supabase.auth.getSession();
        if (session) {
          const { data: prof } = await state.supabase
            .from('profiles')
            .select('id,active')
            .eq('id', session.user.id)
            .maybeSingle();
          if (prof?.active) {
            window.location.replace('panel.html');
          } else {
            await state.supabase.auth.signOut();
            window.CLMAuth?.clearLocalSession?.();
          }
        } else {
          window.CLMAuth?.clearLocalSession?.();
        }
        return;
      }

      if (bootedMode === 'local') return;
      bootedMode = 'local';
      state.mode = 'local';
      const activeLocal = window.CLMAuth?.readLocalSession();
      if (activeLocal) {
        window.location.replace('panel.html');
      }
    };

    bootFn();
  }

  window.__CLM_BOOT_LOGIN__ = () => {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initLogin, { once: true });
    } else {
      initLogin();
      if (bootFn) bootFn();
    }
  };

  const fallbackInitLogin = () => {
    if (!window.__CLM_SUPABASE_BRIDGE__) initLogin();
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => queueMicrotask(fallbackInitLogin), { once: true });
  } else {
    queueMicrotask(fallbackInitLogin);
  }
})();

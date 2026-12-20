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
    const postLoginTarget = 'index.html';

    const state = {
      mode: 'local', // 'supabase' | 'local'
      supabase: null,
    };

    const showMessage = (text, type = 'error') => {
      message.textContent = text;
      message.dataset.type = type;
      message.hidden = false;
    };

    togglePassword?.addEventListener('click', () => {
      const visible = passwordInput.type === 'text';
      passwordInput.type = visible ? 'password' : 'text';
      togglePassword.setAttribute('aria-label', visible ? 'Mostrar contraseña' : 'Ocultar contraseña');
      togglePassword.setAttribute('aria-pressed', String(!visible));
    });

    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (!form.reportValidity()) return;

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
          showMessage('Usuario o contraseña incorrectos. Revise sus credenciales o consulte al administrador.');
          return;
        }

        const { error } = await state.supabase.auth.signInWithPassword({ email: resolvedEmail, password });
        loginButton.disabled = false;
        loginButton.querySelector('span').textContent = 'INICIAR SESIÓN';
        if (error) {
          showMessage('No fue posible iniciar sesión. Revise sus credenciales o consulte al administrador.');
        } else {
          try { await state.supabase.rpc('record_user_last_access'); } catch {}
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
          window.location.replace(postLoginTarget);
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
        showMessage(
          'Usuario o correo no autorizado. Ej.: oscarelieser, admin, colaborador, auditor o su correo institucional.',
          'error'
        );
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
          showMessage('Contraseña incorrecta. Si requiere cambio, solicítelo al Administrador o Superadministrador.', 'error');
          return;
        }
      }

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
      window.location.replace(postLoginTarget);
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
            window.location.replace('index.html');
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
        window.location.replace('index.html');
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

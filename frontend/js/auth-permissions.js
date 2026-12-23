// ============================================================================
// MATRÍCULAS CLM 2027 — MATRIZ OFICIAL DE ROLES, PERMISOS Y SESIÓN
// ============================================================================
(function () {
  if (!window.CLMYear) {
    const FOUNDATION_YEAR = 2027;
    const getAcademicYear = () => Math.max(FOUNDATION_YEAR, new Date().getFullYear());
    const getCalendarYear = () => new Date().getFullYear();
    const replaceYear = value => {
      if (typeof value !== 'string' || !value.includes('2027')) return value;
      const preservedDates = [];
      const protectedValue = value.replace(/\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{4})\b/g, date => {
        const token = `__CLM_DATE_${preservedDates.length}__`;
        preservedDates.push(date);
        return token;
      });
      return protectedValue.replace(/\b2027\b/g, String(getAcademicYear()))
        .replace(/__CLM_DATE_(\d+)__/g, (_, index) => preservedDates[Number(index)]);
    };
    const updateText = node => {
      if (node.nodeType === Node.TEXT_NODE) {
        const next = replaceYear(node.nodeValue);
        if (next !== node.nodeValue) node.nodeValue = next;
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      for (const attr of ['title', 'placeholder', 'aria-label', 'alt', 'content', 'download']) {
        if (!node.hasAttribute(attr)) continue;
        const current = node.getAttribute(attr);
        const next = replaceYear(current);
        if (next !== current) node.setAttribute(attr, next);
      }
      node.childNodes.forEach(updateText);
    };
    const mountCopyright = () => {
      if (!document.body) return;
      let footer = document.getElementById('clmCopyrightFooter');
      const target = document.querySelector('.main-content, .control-panel, .workspace-shell') || document.body;
      if (!footer) {
        footer = document.createElement('footer');
        footer.id = 'clmCopyrightFooter';
        footer.className = 'clm-copyright-footer';
        target.appendChild(footer);
      } else if (footer.parentElement === target && footer.nextElementSibling) {
        target.appendChild(footer);
      }
      footer.textContent = `Copyright © ${getCalendarYear()} Production by OscarElieser. Todos los derechos reservados.`;
    };
    const initializeYearDisplay = () => {
      updateText(document.documentElement);
      mountCopyright();
      window.setInterval(mountCopyright, 60 * 1000);
      const observer = new MutationObserver(records => {
        for (const record of records) {
          if (record.type === 'characterData') updateText(record.target);
          else record.addedNodes.forEach(updateText);
        }
      });
      observer.observe(document.documentElement, { subtree: true, childList: true, characterData: true });
    };
    window.CLMYear = Object.freeze({ academicYear: getAcademicYear, calendarYear: getCalendarYear, replace: replaceYear });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initializeYearDisplay, { once: true });
    else initializeYearDisplay();
    const style = document.createElement('style');
    style.textContent = '.clm-copyright-footer{box-sizing:border-box;width:100%;margin-top:auto;padding:9px 14px;text-align:center;color:#64748b;font:11px/1.5 "Segoe UI",Arial,sans-serif;background:rgba(255,255,255,.86);border-top:1px solid #dfe6ef}.workspace-shell>.clm-copyright-footer{flex:0 0 100%}@media print{.clm-copyright-footer{display:none!important}}';
    (document.head || document.documentElement).appendChild(style);
  }
  if (window.CLMAuth) return;

  const RESERVED_SUPERADMINS = [
    'byoscarelieser@gmail.com',
    'oscarelieser@gmail.com',
    'oscarelieser.informatica.inatec@gmail.com',
  ];

  const LOCAL_USERS_KEY = 'clm2027_local_users_v1';
  const LOCAL_SESSION_KEY = 'clm2027_active_session_v1';
  const LOCAL_ACTIVE_SESSIONS_KEY = 'clm2027_active_sessions_v1';
  const LOCAL_AUDIT_LOG_KEY = 'clm2027_audit_log_v1';
  const SESSION_TTL_MS = 30 * 60 * 1000; // 30 minutos de inactividad

  const ROLE_PERMISSIONS = {
    SUPERADMINISTRADOR: {
      label: 'Superadministrador',
      consultEnrollments: true,
      registerEnrollments: true,
      editEnrollments: true,
      cancelEnrollments: true,
      manageUsers: true,
      assignRoles: ['SUPERADMINISTRADOR', 'ADMINISTRADOR', 'COLABORADOR', 'AUDITOR'],
      manageCatalog: true,
      manageQuotasAndShifts: true,
      viewAudit: true,
      generateReports: true,
      deleteData: true, // Control exclusivo
      canEditOthers: true,
      canCancelOthers: true,
      consultPreEnrollments: true,
      registerPreEnrollments: true,
      editPreEnrollments: true,
      cancelPreEnrollments: true,
      canEditOthersPre: true,
      canCancelOthersPre: true,
      viewPreEnrollmentAudit: true,
      nav: ['inicio', 'estudiantes', 'matriculas', 'prematriculas', 'cursos', 'reportes', 'documentos', 'usuarios', 'permisos', 'auditoria'],
    },
    ADMINISTRADOR: {
      label: 'Administrador',
      consultEnrollments: true,
      registerEnrollments: true,
      editEnrollments: true,
      cancelEnrollments: true,
      manageUsers: true,
      assignRoles: ['COLABORADOR', 'AUDITOR'], // Solo SUPERADMINISTRADOR puede crear o asignar ADMINISTRADOR / SUPERADMINISTRADOR
      manageCatalog: true,
      manageQuotasAndShifts: true,
      viewAudit: true,
      generateReports: true,
      deleteData: false, // No puede eliminar datos ni registros
      canEditOthers: true,
      canCancelOthers: true,
      consultPreEnrollments: true,
      registerPreEnrollments: true,
      editPreEnrollments: true,
      cancelPreEnrollments: true,
      canEditOthersPre: true,
      canCancelOthersPre: true,
      viewPreEnrollmentAudit: true,
      nav: ['inicio', 'estudiantes', 'matriculas', 'prematriculas', 'cursos', 'reportes', 'documentos', 'usuarios', 'permisos', 'auditoria'],
    },
    COLABORADOR: {
      label: 'Colaborador',
      consultEnrollments: true,
      registerEnrollments: true,
      editEnrollments: true,
      cancelEnrollments: true,
      manageUsers: false,
      assignRoles: [],
      manageCatalog: false,
      manageQuotasAndShifts: false,
      viewAudit: false,
      generateReports: false, // Según autorización
      deleteData: false,
      canEditOthers: false,
      canCancelOthers: false,
      consultPreEnrollments: true,
      registerPreEnrollments: true,
      editPreEnrollments: true,
      cancelPreEnrollments: true,
      canEditOthersPre: false,
      canCancelOthersPre: false,
      viewPreEnrollmentAudit: false,
      nav: ['inicio', 'estudiantes', 'matriculas', 'prematriculas', 'documentos'],
    },
    AUDITOR: {
      label: 'Auditor',
      consultEnrollments: true,
      registerEnrollments: false,
      editEnrollments: false,
      cancelEnrollments: false,
      manageUsers: false,
      assignRoles: [],
      manageCatalog: false,
      manageQuotasAndShifts: false,
      viewAudit: true,
      generateReports: true,
      deleteData: false,
      canEditOthers: false,
      canCancelOthers: false,
      consultPreEnrollments: true,
      registerPreEnrollments: false,
      editPreEnrollments: false,
      cancelPreEnrollments: false,
      canEditOthersPre: false,
      canCancelOthersPre: false,
      viewPreEnrollmentAudit: true,
      nav: ['inicio', 'estudiantes', 'matriculas', 'prematriculas', 'reportes', 'documentos', 'auditoria'],
    },
  };

  const LOCAL_USER_PERMS_KEY = 'clm2027_user_permissions_v1';
  const LOCAL_ENROLLMENT_PERMS_KEY = 'clm2027_enrollment_permissions_v1';

  const MODULE_CATALOG = [
    { key: 'inicio', label: 'Panel principal', file: 'panel.html', desc: 'Resumen e indicadores generales' },
    { key: 'matriculas', label: 'Matrículas (Ficha Oficial)', file: 'matriculas.html', desc: 'Captura, edición, impresión y anulación' },
    { key: 'prematriculas', label: 'Prematrícula Técnica', file: 'prematriculas.html', desc: 'Registro independiente de aspirantes a carreras técnicas' },
    { key: 'estudiantes', label: 'Estudiantes (Base 56 cols)', file: 'estudiantes.html', desc: 'Base de datos completa y exportación Excel' },
    { key: 'cursos', label: 'Cursos y Oferta', file: 'cursos.html', desc: 'Catálogo, becas, turnos, horarios e importación Excel', adminOnly: true },
    { key: 'reportes', label: 'Reportes de Dirección', file: 'reportes.html', desc: 'Avance por sector/curso, Excel y PDF' },
    { key: 'documentos', label: 'Guía de uso', file: 'guia-uso.html', desc: 'Instrucciones paso a paso para usar el sistema' },
    { key: 'usuarios', label: 'Usuarios', file: 'usuarios.html', desc: 'Crear cuentas, roles y contraseñas', adminOnly: true },
    { key: 'permisos', label: 'Permisos', file: 'permisos.html', desc: 'Control de hojas y autorizaciones', adminOnly: true },
    { key: 'auditoria', label: 'Auditoría y Sesiones', file: 'auditoria.html', desc: 'Sesiones activas, anulaciones y bitácora' },
  ];

  function readUserPermissionsMap() {
    try {
      const parsed = JSON.parse(localStorage.getItem(LOCAL_USER_PERMS_KEY) || '{}');
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }

  function writeUserPermissionsMap(map) {
    try {
      localStorage.setItem(LOCAL_USER_PERMS_KEY, JSON.stringify(map || {}));
    } catch {}
  }

  function readEnrollmentPermissions() {
    try {
      const parsed = JSON.parse(localStorage.getItem(LOCAL_ENROLLMENT_PERMS_KEY) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function writeEnrollmentPermissions(list) {
    try {
      localStorage.setItem(LOCAL_ENROLLMENT_PERMS_KEY, JSON.stringify(list || []));
    } catch {}
  }

  function getBasePermissions(role) {
    const key = String(role || '').trim().toUpperCase();
    const base = ROLE_PERMISSIONS[key] || ROLE_PERMISSIONS.AUDITOR;
    return { ...base, nav: [...base.nav], assignRoles: [...base.assignRoles] };
  }

  function getPermissionsForUser(profileOrRole) {
    const isObj = profileOrRole && typeof profileOrRole === 'object';
    const roleKey = String(isObj ? profileOrRole.role : profileOrRole || '').trim().toUpperCase();
    const base = getBasePermissions(roleKey);
    if (roleKey === 'SUPERADMINISTRADOR') return base;

    let emailKey = isObj ? String(profileOrRole.email || '').trim().toLowerCase() : '';
    if (!emailKey) {
      try {
        const activeSes = JSON.parse(sessionStorage.getItem(LOCAL_SESSION_KEY) || 'null');
        if (activeSes && String(activeSes.role || '').toUpperCase() === roleKey) {
          emailKey = String(activeSes.email || '').trim().toLowerCase();
        }
      } catch {}
    }

    if (!emailKey) return base;
    const overrides = readUserPermissionsMap()[emailKey];
    if (!overrides || typeof overrides !== 'object') return base;

    const merged = { ...base };
    const booleanKeys = [
      'consultEnrollments',
      'registerEnrollments',
      'editEnrollments',
      'cancelEnrollments',
      'consultPreEnrollments',
      'registerPreEnrollments',
      'editPreEnrollments',
      'cancelPreEnrollments',
      'canEditOthersPre',
      'canCancelOthersPre',
      'viewPreEnrollmentAudit',
      'canEditOthers',
      'canCancelOthers',
      'generateReports',
      'viewAudit',
      'manageQuotasAndShifts',
    ];

    for (const k of booleanKeys) {
      if (typeof overrides[k] === 'boolean') {
        // Regla de seguridad: AUDITOR nunca puede escribir ni modificar; solo lectura
      if (roleKey === 'AUDITOR' && ['registerEnrollments', 'editEnrollments', 'cancelEnrollments', 'canEditOthers', 'canCancelOthers', 'registerPreEnrollments', 'editPreEnrollments', 'cancelPreEnrollments', 'canEditOthersPre', 'canCancelOthersPre', 'manageQuotasAndShifts'].includes(k)) {
          continue;
        }
        merged[k] = overrides[k];
      }
    }

    if (Array.isArray(overrides.nav)) {
      const allowedModules = new Set(overrides.nav.map(m => String(m || '').trim()));
      allowedModules.add('inicio'); // Siempre acceso al panel principal
      if (roleKey !== 'ADMINISTRADOR') {
        allowedModules.delete('usuarios');
        allowedModules.delete('permisos');
      }
      if (merged.generateReports) allowedModules.add('reportes');
      if (merged.viewAudit) allowedModules.add('auditoria');
      merged.nav = [...allowedModules];
    }

    // Invariante de seguridad: solo SUPERADMINISTRADOR puede eliminar datos
    merged.deleteData = false;
    return merged;
  }

  function getPermissions(roleOrProfile) {
    return getPermissionsForUser(roleOrProfile);
  }

  async function syncUserPermissionsFromSupabase(supabaseClient, profile) {
    if (!supabaseClient || !profile?.id || !profile?.email) return null;
    try {
      const { data, error } = await supabaseClient
        .from('user_permissions')
        .select('email, allowed_modules, permissions_json')
        .eq('user_id', profile.id)
        .maybeSingle();
      if (error) return null;
      const emailKey = String(profile.email).trim().toLowerCase();
      const map = readUserPermissionsMap();
      if (data) {
        map[emailKey] = {
          ...(data.permissions_json && typeof data.permissions_json === 'object' ? data.permissions_json : {}),
          nav: Array.isArray(data.allowed_modules) ? data.allowed_modules : (data.permissions_json?.nav || ['inicio']),
        };
      } else {
        delete map[emailKey];
      }
      writeUserPermissionsMap(map);
      return map[emailKey] || null;
    } catch {
      return null;
    }
  }

  function saveUserPermissionsOverride(targetUser, override, actor) {
    if (!targetUser?.email) return;
    const emailKey = String(targetUser.email).trim().toLowerCase();
    const map = readUserPermissionsMap();
    if (!override) {
      delete map[emailKey];
    } else {
      map[emailKey] = {
        ...override,
        updated_at: new Date().toISOString(),
        updated_by: actor?.email || '',
      };
    }
    writeUserPermissionsMap(map);
    try {
      const ch = new BroadcastChannel('clm2027_live_sync');
      ch.postMessage({ type: 'PERMISSIONS_UPDATED', email: emailKey, at: Date.now() });
      ch.close();
    } catch {}
  }

  function canUserOperateOnEnrollment(profile, enrollment, action = 'EDITAR') {
    if (!profile || !enrollment) return { allowed: false, reason: 'Sesión o matrícula no válida.' };
    const role = String(profile.role || '').toUpperCase();
    const perms = getPermissionsForUser(profile);

    if (role === 'SUPERADMINISTRADOR') return { allowed: true };
    if (role === 'AUDITOR') {
      return { allowed: false, reason: 'El rol AUDITOR es de solo consulta y no puede editar ni anular matrículas.' };
    }

    const wantCancel = String(action).toUpperCase() === 'ANULAR';
    if (wantCancel && !perms.cancelEnrollments) {
      return { allowed: false, reason: 'Su cuenta no tiene permiso habilitado para anular matrículas.' };
    }
    if (!wantCancel && !perms.editEnrollments) {
      return { allowed: false, reason: 'Su cuenta no tiene permiso habilitado para editar matrículas.' };
    }

    if (role === 'ADMINISTRADOR') return { allowed: true };

    const myEmail = String(profile.email || '').trim().toLowerCase();
    const ownerEmails = [
      enrollment.created_by_email,
      enrollment.registered_by_email,
    ].map(e => String(e || '').trim().toLowerCase()).filter(Boolean);

    // Si es propietario o la matrícula no tiene dueño registrado, puede operar
    if (!ownerEmails.length || ownerEmails.includes(myEmail)) {
      return { allowed: true };
    }

    // Permiso global para matrículas ajenas
    if (wantCancel && perms.canCancelOthers) return { allowed: true };
    if (!wantCancel && perms.canEditOthers) return { allowed: true };

    // Permiso especial por código de matrícula (PERMISOS MATRÍCULA 2027)
    const codeNorm = String(enrollment.enrollment_number ?? '').replace(/^0+/, '') || '';
    const special = readEnrollmentPermissions().find(p => {
      if (!p.active) return false;
      const pCode = String(p.enrollment_code ?? '').replace(/^0+/, '');
      const pEmail = String(p.authorized_email || '').trim().toLowerCase();
      return pCode === codeNorm && pEmail === myEmail && (wantCancel ? p.can_cancel : p.can_edit);
    });

    if (special) return { allowed: true, specialPermission: special };

    const displayCode = String(enrollment.enrollment_number ?? '').padStart(2, '0');
    return {
      allowed: false,
      reason: `No tiene autorización para ${wantCancel ? 'anular' : 'editar'} la matrícula N.° ${displayCode} registrada por otro usuario (${ownerEmails[0]}). Solicite autorización en el módulo de Permisos.`,
    };
  }

  function isReservedSuperadmin(email) {
    return RESERVED_SUPERADMINS.includes(String(email || '').trim().toLowerCase());
  }

  const SUPERADMIN_LOCAL_HASH = '345984eaa0c9092e9b3d7497bb30390d5a4a454613b6c53a24c60a0f8f8dcd2b';
  const SUPERADMIN_LOCAL_FALLBACK_HASH = 'fnv-bd635752';

  function normalizeUsername(raw) {
    return String(raw || '')
      .trim()
      .replace(/^@+/, '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, '');
  }

  function suggestUsername(fullName) {
    const words = String(fullName || '')
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(Boolean);
    if (!words.length) return '';
    if (words.length === 1) return words[0].slice(0, 24);
    if (words.length === 2) return `${words[0][0]}${words[1]}`.slice(0, 24);
    // Para 3 o más palabras (ej. Ana María Murillo / Juan Carlos Toruño): inicial 1er nombre + 1er apellido
    return `${words[0][0]}${words[2]}`.slice(0, 24);
  }

  function resolveFullNameByIdentity(rawValue, fallbackEmail = '') {
    const cleanRaw = String(rawValue || '').trim();
    const cleanFallback = String(fallbackEmail || '').trim().toLowerCase();
    const users = readLocalUsers();

    // Si ya es un nombre completo válido (sin @ y no coincide con un username corto), devolverlo tal cual
    const looksLikeEmail = cleanRaw.includes('@');
    const normRawUser = normalizeUsername(cleanRaw);
    const matchedByRaw = cleanRaw
      ? users.find(u =>
          String(u.email || '').trim().toLowerCase() === cleanRaw.toLowerCase() ||
          (normRawUser && normalizeUsername(u.username) === normRawUser)
        )
      : null;

    if (matchedByRaw?.full_name) return matchedByRaw.full_name.trim();
    if (cleanRaw && !looksLikeEmail) return cleanRaw;

    if (cleanFallback) {
      const matchedByEmail = users.find(
        u => String(u.email || '').trim().toLowerCase() === cleanFallback
      );
      if (matchedByEmail?.full_name) return matchedByEmail.full_name.trim();
    }

    return looksLikeEmail ? '' : cleanRaw;
  }

  function getDefaultLocalUsers() {
    const now = new Date().toISOString();
    return [
      {
        id: 'local-super-1',
        full_name: 'OSCAR ELIESER CHAMORRO GUZMAN',
        username: 'oscarelieser',
        email: 'byoscarelieser@gmail.com',
        role: 'SUPERADMINISTRADOR',
        active: true,
        password_hash: SUPERADMIN_LOCAL_HASH,
        password_hash_fallback: SUPERADMIN_LOCAL_FALLBACK_HASH,
        created_at: now,
      },
      {
        id: 'local-admin-1',
        full_name: 'Administrador Académico',
        username: 'admin',
        email: 'admin@inatec.edu.ni',
        role: 'ADMINISTRADOR',
        active: true,
        created_at: now,
      },
      {
        id: 'local-collab-1',
        full_name: 'Colaborador de Matrícula',
        username: 'colaborador',
        email: 'colaborador@inatec.edu.ni',
        role: 'COLABORADOR',
        active: true,
        created_at: now,
      },
      {
        id: 'local-auditor-1',
        full_name: 'Auditor Institucional',
        username: 'auditor',
        email: 'auditor@inatec.edu.ni',
        role: 'AUDITOR',
        active: true,
        created_at: now,
      },
    ];
  }

  function readLocalUsers() {
    try {
      const parsed = JSON.parse(localStorage.getItem(LOCAL_USERS_KEY) || 'null');
      if (Array.isArray(parsed) && parsed.length) {
        let updated = false;
        const superUser = parsed.find(
          u => String(u.email || '').trim().toLowerCase() === 'byoscarelieser@gmail.com'
        );
        if (superUser) {
          if (!superUser.password_hash) {
            superUser.password_hash = SUPERADMIN_LOCAL_HASH;
            superUser.password_hash_fallback = SUPERADMIN_LOCAL_FALLBACK_HASH;
            updated = true;
          }
          if (!superUser.username) {
            superUser.username = 'oscarelieser';
            updated = true;
          }
          if (superUser.role !== 'SUPERADMINISTRADOR' || !superUser.active) {
            superUser.role = 'SUPERADMINISTRADOR';
            superUser.active = true;
            updated = true;
          }
        }
        for (const u of parsed) {
          if (!u.username) {
            const emailPrefix = String(u.email || '').split('@')[0];
            u.username = normalizeUsername(suggestUsername(u.full_name) || emailPrefix);
            updated = true;
          }
        }
        if (updated) writeLocalUsers(parsed);
        return parsed;
      }
    } catch {
      // ignore
    }
    const seed = getDefaultLocalUsers();
    writeLocalUsers(seed);
    return seed;
  }

  function writeLocalUsers(list) {
    try {
      localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(list));
    } catch {
      // ignore
    }
  }

  function recordLocalLastLogin(email) {
    const target = String(email || '').trim().toLowerCase();
    if (!target) return null;
    const nowIso = new Date().toISOString();
    const list = readLocalUsers();
    const idx = list.findIndex(u => String(u.email || '').trim().toLowerCase() === target);
    if (idx >= 0) {
      list[idx].last_sign_in_at = nowIso;
      writeLocalUsers(list);
      return nowIso;
    }
    return null;
  }

  function readLocalSession() {
    try {
      const raw = sessionStorage.getItem(LOCAL_SESSION_KEY);
      if (!raw) return null;
      const session = JSON.parse(raw);
      if (!session || !session.email) return null;
      const users = readLocalUsers();
      const fresh = users.find(
        u => String(u.email || '').toLowerCase() === String(session.email).toLowerCase()
      );
      if (!fresh || !fresh.active) {
        clearLocalSession();
        return null;
      }
      if (!fresh.last_sign_in_at) {
        fresh.last_sign_in_at = recordLocalLastLogin(fresh.email) || new Date().toISOString();
      }
      // Mantener registro real en Sesiones Activas si el usuario está autenticado
      const existingSessions = cleanExpiredSessions();
      const myKey = `EMAIL:${String(fresh.email).trim().toLowerCase()}`;
      const mySession = existingSessions.find(s => s.session_key === myKey && ['ACTIVA', 'EDITANDO'].includes(s.status));
      if (!mySession) {
        upsertActiveSession({
          profile: fresh,
          sheetCode: getUserSheetCode(fresh),
          enrollmentCode: '',
          mode: 'ACTIVA',
          status: 'ACTIVA',
          observation: 'Navegando en el sistema',
        });
      }
      return fresh;
    } catch {
      return null;
    }
  }

  function writeLocalSession(user) {
    try {
      if (!user) {
        sessionStorage.removeItem(LOCAL_SESSION_KEY);
        return;
      }
      const lastLogin = recordLocalLastLogin(user.email) || new Date().toISOString();
      sessionStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify({
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        role: user.role,
        active: Boolean(user.active),
        last_sign_in_at: lastLogin,
      }));
    } catch {
      // ignore
    }
  }

  function clearLocalSession() {
    try {
      sessionStorage.removeItem(LOCAL_SESSION_KEY);
    } catch {
      // ignore
    }
  }

  function canModifyTargetUser(actor, target) {
    if (!actor || !target) return false;
    const actorEmail = String(actor.email || '').toLowerCase();
    const targetEmail = String(target.email || '').toLowerCase();
    if (actor.id && target.id && actor.id === target.id) return false;
    if (actorEmail && targetEmail && actorEmail === targetEmail) return false;
    if (isReservedSuperadmin(targetEmail)) return false;
    if (actor.role === 'SUPERADMINISTRADOR') return true;
    if (actor.role === 'ADMINISTRADOR') {
      return target.role !== 'SUPERADMINISTRADOR';
    }
    return false;
  }

  function canDeleteTargetUser(actor, target) {
    if (!actor || actor.role !== 'SUPERADMINISTRADOR') return false;
    return canModifyTargetUser(actor, target);
  }

  function getInitials(fullName) {
    return String(fullName || 'US')
      .trim()
      .split(/\s+/)
      .map(part => part[0] || '')
      .slice(0, 2)
      .join('')
      .toUpperCase() || 'US';
  }

  function fallbackHashString(input) {
    let h = 2166136261;
    for (let i = 0; i < input.length; i += 1) {
      h ^= input.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return `fnv-${(h >>> 0).toString(16)}`;
  }

  function getUserSheetCode(profile) {
    const resolvedName = resolveFullNameByIdentity(profile?.full_name, profile?.email)
      || String(profile?.full_name || profile?.email || 'USUARIO').trim();
    const cleanHandle = resolvedName
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .replace(/[^A-Z0-9 ]/g, ' ')
      .trim()
      .replace(/\s+/g, ' ')
      .slice(0, 18) || 'USUARIO';

    const seed = profile?.email
      ? `EMAIL:${String(profile.email).trim().toLowerCase()}`
      : (profile?.id ? `ID:${String(profile.id).trim().toLowerCase()}` : `NAME:${cleanHandle}`);

    let h = 2166136261;
    for (let i = 0; i < seed.length; i += 1) {
      h ^= seed.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const hex = (h >>> 0).toString(16).toUpperCase().padStart(8, '0').slice(0, 6);
    return `CAPTURA - ${cleanHandle} - ${hex}`;
  }

  async function hashLocalPassword(email, password) {
    const input = `clm2027:${String(email || '').trim().toLowerCase()}:${String(password || '')}`;
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const data = new TextEncoder().encode(input);
      const digest = await crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(digest))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
    }
    return fallbackHashString(input);
  }

  async function verifyLocalPassword(user, password) {
    if (!user || !user.password_hash) return true;
    const computed = await hashLocalPassword(user.email, password);
    if (computed === user.password_hash) return true;
    if (user.password_hash_fallback) {
      const input = `clm2027:${String(user.email || '').trim().toLowerCase()}:${String(password || '')}`;
      if (fallbackHashString(input) === user.password_hash_fallback) return true;
    }
    return false;
  }

  // ==========================================================================
  // AUDITORÍA LOCAL Y SESIONES ACTIVAS 2027 (BLOQUEO LÓGICO + TTL 30 MIN)
  // ==========================================================================
  function readAuditLog() {
    try {
      const parsed = JSON.parse(localStorage.getItem(LOCAL_AUDIT_LOG_KEY) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function logAuditEvent({ actor, action, code = '', detail = '' }) {
    try {
      const list = readAuditLog();
      list.unshift({
        id: `aud-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
        occurred_at: new Date().toISOString(),
        actor_name: actor?.full_name || actor?.email || 'Sistema',
        actor_email: actor?.email || '',
        actor_role: actor?.role || '',
        action: String(action || '').toUpperCase(),
        code: String(code || ''),
        detail: String(detail || ''),
      });
      localStorage.setItem(LOCAL_AUDIT_LOG_KEY, JSON.stringify(list.slice(0, 1000)));
    } catch {
      // ignore
    }
  }

  function readActiveSessionsRaw() {
    try {
      const parsed = JSON.parse(localStorage.getItem(LOCAL_ACTIVE_SESSIONS_KEY) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function writeActiveSessionsRaw(list) {
    try {
      localStorage.setItem(LOCAL_ACTIVE_SESSIONS_KEY, JSON.stringify(list.slice(0, 200)));
    } catch {
      // ignore
    }
  }

  function cleanExpiredSessions() {
    const list = readActiveSessionsRaw();
    const now = Date.now();
    let changed = false;
    for (const ses of list) {
      if (['ACTIVA', 'EDITANDO'].includes(ses.status)) {
        const lastTs = new Date(ses.last_activity_at || ses.started_at || 0).getTime();
        if (lastTs && now - lastTs > SESSION_TTL_MS) {
          ses.status = 'VENCIDA';
          ses.enrollment_code = '';
          ses.observation = 'Liberada automáticamente por 30 minutos sin actividad';
          changed = true;
        }
      }
    }
    if (changed) writeActiveSessionsRaw(list);
    return list;
  }

  function readActiveSessions() {
    return cleanExpiredSessions();
  }

  function upsertActiveSession({ profile, sheetCode, enrollmentCode = '', mode = 'NUEVO', status = 'ACTIVA', observation = '' }) {
    if (!profile?.email) return null;
    const key = `EMAIL:${String(profile.email).trim().toLowerCase()}`;
    const list = cleanExpiredSessions();
    const nowIso = new Date().toISOString();
    const idx = list.findIndex(s => s.session_key === key);

    const record = {
      session_key: key,
      email: String(profile.email).trim().toLowerCase(),
      full_name: profile.full_name || profile.email,
      role: profile.role || 'COLABORADOR',
      sheet_code: sheetCode || (idx >= 0 ? list[idx].sheet_code : ''),
      enrollment_code: String(enrollmentCode || ''),
      mode: String(mode || 'NUEVO'),
      status: String(status || 'ACTIVA'),
      started_at: idx >= 0 && ['ACTIVA', 'EDITANDO'].includes(list[idx].status) ? list[idx].started_at : nowIso,
      last_activity_at: nowIso,
      observation: String(observation || ''),
    };

    if (idx >= 0) list[idx] = record;
    else list.unshift(record);
    writeActiveSessionsRaw(list);
    return record;
  }

  function releaseActiveSession(email, observation = 'Sesión finalizada manualmente') {
    if (!email) return;
    const key = `EMAIL:${String(email).trim().toLowerCase()}`;
    const list = cleanExpiredSessions();
    const idx = list.findIndex(s => s.session_key === key);
    if (idx >= 0) {
      list[idx].status = 'FINALIZADA';
      list[idx].enrollment_code = '';
      list[idx].last_activity_at = new Date().toISOString();
      list[idx].observation = observation;
      writeActiveSessionsRaw(list);
    }
  }

  function forceReleaseSession(sessionKey, actor) {
    const list = cleanExpiredSessions();
    const idx = list.findIndex(s => s.session_key === sessionKey);
    if (idx >= 0) {
      const prev = list[idx];
      list[idx].status = 'FINALIZADA';
      list[idx].enrollment_code = '';
      list[idx].last_activity_at = new Date().toISOString();
      list[idx].observation = `Liberada por ${actor?.full_name || 'Administración'}`;
      writeActiveSessionsRaw(list);
      logAuditEvent({
        actor,
        action: 'LIBERAR SESIÓN',
        code: prev.enrollment_code || '',
        detail: `Sesión liberada de ${prev.full_name} (${prev.email})`,
      });
    }
  }

  function findSessionLockOnCode(enrollmentCode, currentEmail) {
    const targetCode = String(enrollmentCode || '').replace(/^0+/, '') || '';
    if (!targetCode) return null;
    const myKey = `EMAIL:${String(currentEmail || '').trim().toLowerCase()}`;
    const list = cleanExpiredSessions();
    return list.find(s => {
      if (s.session_key === myKey) return false;
      if (!['ACTIVA', 'EDITANDO'].includes(s.status)) return false;
      const sesCode = String(s.enrollment_code || '').replace(/^0+/, '');
      return sesCode && sesCode === targetCode;
    }) || null;
  }

  // ==========================================================================
  // PANEL LATERAL COLAPSABLE (SIN SUPERPOSICIÓN, AJUSTE AUTOMÁTICO EN PANTALLA)
  // ==========================================================================
  const SIDEBAR_STATE_KEY = 'clm2027_sidebar_collapsed';

  function initCollapsibleSidebar() {
    if (window.__CLM_SIDEBAR_TOGGLE_INIT__) return;
    const sidebar = document.querySelector('aside.sidebar');
    const topbar = document.querySelector('header.topbar');
    if (!sidebar || !topbar) return;
    window.__CLM_SIDEBAR_TOGGLE_INIT__ = true;

    const iconOpen =
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<rect x="3" y="4" width="18" height="16" rx="2"/><line x1="9" y1="4" x2="9" y2="20"/><polyline points="15 9 12 12 15 15"/></svg>';
    const iconClosed =
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>';

    // Agrupar botón hamburguesa + título en el lado izquierdo del topbar
    const firstChild = topbar.firstElementChild;
    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'sidebar-toggle-btn no-print';
    toggleBtn.id = 'sidebarToggleBtn';

    if (firstChild && !firstChild.classList.contains('topbar-left')) {
      const leftWrap = document.createElement('div');
      leftWrap.className = 'topbar-left';
      topbar.insertBefore(leftWrap, firstChild);
      leftWrap.append(toggleBtn, firstChild);
    } else if (firstChild) {
      firstChild.prepend(toggleBtn);
    }

    // Botón de contraer dentro del encabezado del panel lateral oscuro
    const brandHeader = sidebar.querySelector('.sidebar-brand, .brand');
    let closeBtn = null;
    if (brandHeader && !brandHeader.querySelector('.sidebar-close-btn')) {
      closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'sidebar-close-btn no-print';
      closeBtn.setAttribute('aria-label', 'Ocultar panel lateral');
      closeBtn.title = 'Ocultar panel lateral';
      closeBtn.innerHTML = '«';
      brandHeader.append(closeBtn);
    }

    function applyState(collapsed, persist) {
      document.body.classList.toggle('sidebar-collapsed', collapsed);
      toggleBtn.innerHTML = collapsed ? iconClosed : iconOpen;
      toggleBtn.setAttribute('aria-expanded', String(!collapsed));
      toggleBtn.setAttribute('aria-label', collapsed ? 'Mostrar panel lateral' : 'Ocultar panel lateral');
      toggleBtn.title = collapsed ? 'Mostrar panel lateral' : 'Ocultar panel lateral';
      if (persist) {
        try {
          localStorage.setItem(SIDEBAR_STATE_KEY, collapsed ? '1' : '0');
        } catch {}
      }
    }

    // Estado inicial: recordar preferencia guardada o colapsar en pantallas muy pequeñas
    let saved = null;
    try { saved = localStorage.getItem(SIDEBAR_STATE_KEY); } catch {}
    const initialCollapsed = saved !== null ? saved === '1' : window.innerWidth < 820;
    applyState(initialCollapsed, false);

    toggleBtn.addEventListener('click', e => {
      e.stopPropagation();
      const next = !document.body.classList.contains('sidebar-collapsed');
      applyState(next, true);
    });

    closeBtn?.addEventListener('click', e => {
      e.stopPropagation();
      applyState(true, true);
    });

    // Al tocar el panel lateral (fuera de los enlaces de navegación), esconderlo suavemente
    sidebar.addEventListener('click', e => {
      if (e.target.closest('a.nav-link, button')) return;
      applyState(true, true);
    });

    // Asegurar submenú de Prematrícula Técnica en TODAS las páginas con barra lateral
    ensurePrematriculaSubmenu(sidebar);
  }

  function ensurePrematriculaSubmenu(sidebar) {
    const preLink = sidebar.querySelector('a.nav-link[href="prematriculas.html"]');
    if (!preLink) return;

    const currentPage = (window.location.pathname.split('/').pop() || 'panel.html').toLowerCase();
    const existingSub = [...sidebar.querySelectorAll('a.nav-link.pre-subnav')];
    let subLinks = existingSub;

    if (!subLinks.length) {
      const items = [
        { href: 'prematricula-dashboard.html', id: 'preDashboardNav', icon: '▦', label: 'Dashboard de Prematrícula' },
        { href: 'prematricula-registro.html', id: 'preRegistryNav', icon: '▤', label: 'Registro general' },
        { href: 'prematricula-anulaciones.html', id: 'preCancellationsNav', icon: '⊘', label: 'Anulaciones' },
      ];
      const useNavIcon = Boolean(preLink.querySelector('.nav-icon'));
      let anchor = preLink;
      subLinks = items.map(item => {
        const a = document.createElement('a');
        a.href = item.href;
        a.id = item.id;
        a.className = `nav-link pre-subnav${currentPage === item.href ? ' active' : ''}`;
        a.setAttribute('data-module', 'prematriculas');
        a.hidden = preLink.hidden;
        if (useNavIcon) {
          a.innerHTML = `<span class="nav-icon">${item.icon}</span><span>${item.label}</span>`;
        } else {
          a.innerHTML = `${item.icon} <span>${item.label}</span>`;
        }
        anchor.insertAdjacentElement('afterend', a);
        anchor = a;
        return a;
      });
    } else {
      subLinks.forEach(a => a.setAttribute('data-module', 'prematriculas'));
    }

    const syncSubVisibility = () => {
      subLinks.forEach(a => { a.hidden = preLink.hidden; });
    };
    syncSubVisibility();
    new MutationObserver(syncSubVisibility).observe(preLink, { attributes: true, attributeFilter: ['hidden'] });
  }

  // ==========================================================================
  // MOTOR GLOBAL DE METAS POR CURSO Y TURNO + ALERTA GENERAL EN TIEMPO REAL
  // ==========================================================================
  const LOCAL_ENROLLMENTS_STORAGE_KEY = 'clm2027_local_enrollments_v1';
  const LOCAL_COURSE_METAS_KEY = 'clm2027_course_metas_v1';
  const LOCAL_SHIFT_METAS_KEY = 'clm2027_shift_metas_v1';
  const DEFAULT_QUOTA_META = 40;

  function normQuotaKey(v) {
    return String(v || '')
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ')
      .toUpperCase();
  }

  function readJsonStorageMap(key) {
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || '{}');
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }

  function readLocalEnrollmentsForQuota() {
    try {
      const parsed = JSON.parse(localStorage.getItem(LOCAL_ENROLLMENTS_STORAGE_KEY) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function readShiftMetas() {
    return readJsonStorageMap(LOCAL_SHIFT_METAS_KEY);
  }

  function writeShiftMetas(map) {
    try {
      localStorage.setItem(LOCAL_SHIFT_METAS_KEY, JSON.stringify(map || {}));
    } catch {}
  }

  function makeShiftMetaKey(course, shift) {
    return `${normQuotaKey(course)}||${normQuotaKey(shift)}`;
  }

  function lookupCourseMeta(courseMetas, course, sector) {
    const cNorm = normQuotaKey(course);
    const sNorm = normQuotaKey(sector);
    if (!cNorm) return null;
    if (sNorm && courseMetas[`${sNorm}||${cNorm}`] !== undefined) {
      const n = Number(courseMetas[`${sNorm}||${cNorm}`]);
      if (Number.isFinite(n) && n > 0) return n;
    }
    for (const [k, rawVal] of Object.entries(courseMetas)) {
      const parts = k.split('||');
      const keyCourse = parts.length > 1 ? normQuotaKey(parts[1]) : normQuotaKey(parts[0]);
      if (keyCourse === cNorm) {
        const n = Number(rawVal);
        if (Number.isFinite(n) && n > 0) return n;
      }
    }
    if (window.CLMCatalog?.readCatalog) {
      const catMatches = window.CLMCatalog.readCatalog().filter(
        item => item.active !== false && normQuotaKey(item.curso) === cNorm
      );
      if (catMatches.length) {
        const sumBecas = catMatches.reduce((acc, it) => acc + (Number(it.becas) || 0), 0);
        if (sumBecas > 0) return sumBecas;
      }
    }
    return null;
  }

  // Agrupa Sábado (Matutino, Vespertino, Todo el día) en SABATINO
  // y Domingo (Matutino, Vespertino, Todo el día) en DOMINICAL.
  function resolveShiftBucketKey(rawShift) {
    const norm = normQuotaKey(rawShift);
    if (!norm) return '';
    if (norm.includes('SABAD')) return 'SABATINO';
    if (norm.includes('DOMING')) return 'DOMINICAL';
    if (norm.includes('VESPERTIN')) return 'VESPERTINO';
    if (norm.includes('MATUTIN') || norm.includes('DIURN')) return 'MATUTINO';
    return norm;
  }

  function lookupShiftMeta(shiftMetas, course, shift, offerings) {
    const cNorm = normQuotaKey(course);
    const shNorm = normQuotaKey(shift);
    const bucket = resolveShiftBucketKey(shift);
    if (!cNorm || !shNorm) return null;

    const exact = shiftMetas[`${cNorm}||${shNorm}`] ?? (bucket ? shiftMetas[`${cNorm}||${bucket}`] : undefined);
    if (exact !== undefined && Number.isFinite(Number(exact)) && Number(exact) >= 0) {
      return Number(exact);
    }

    if (window.CLMCatalog?.readCatalog) {
      const catMatches = window.CLMCatalog.readCatalog().filter(
        item => item.active !== false && normQuotaKey(item.curso) === cNorm
      );
      if (catMatches.length) {
        const sumShift = catMatches.reduce((acc, it) => acc + window.CLMCatalog.getShiftMetaForItem(it, shNorm), 0);
        const sumTotal = catMatches.reduce((acc, it) => acc + (Number(it.becas) || 0), 0);
        if (sumTotal > 0) return sumShift;
      }
    }

    if (Array.isArray(offerings)) {
      const matched = offerings.find(o =>
        normQuotaKey(o.course_name || o.specialty_course) === cNorm &&
        resolveShiftBucketKey(o.shift_name) === bucket
      );
      if (matched && Number(matched.capacity) > 0) return Number(matched.capacity);
    }
    return null;
  }

  const EXTRA_QUOTA_NOTICE =
    'CUPO ADICIONAL (FUERA DE SISTEMA): Usted se encuentra matriculado(a) en cupo adicional fuera de sistema; no obstante, deberá presentarse puntualmente a clases desde la fecha de inicio para conservar su cupo asignado.';

  function getExtraQuotaLimit(sectorOrIndicator) {
    const norm = normQuotaKey(sectorOrIndicator);
    if (norm.includes('ARTE') || norm.includes('CULTUR')) return 3;
    return 5; // COMERCIO Y SERVICIO / INDUSTRIA Y CONSTRUCCIÓN
  }

  function resolveCourseSectorForQuota(course, sector) {
    if (sector && normQuotaKey(sector)) return normQuotaKey(sector);
    if (window.CLMCatalog?.findCourseMatch) {
      const m = window.CLMCatalog.findCourseMatch(course);
      if (m) return window.CLMCatalog.resolveOfficialSector(m.indicador, m.sector);
    }
    return '';
  }

  function evaluateCourseShiftQuotas({ enrollments, offerings = [] } = {}) {
    const source = Array.isArray(enrollments) ? enrollments : readLocalEnrollmentsForQuota();
    const active = source.filter(r => (r.status || 'ACTIVA') === 'ACTIVA');
    const courseMetas = readJsonStorageMap(LOCAL_COURSE_METAS_KEY);
    const shiftMetas = readShiftMetas();

    const byCourseShift = new Map();
    const byCourse = new Map();

    for (const r of active) {
      const cLabel = String(r.specialty_course || '').trim().toUpperCase();
      const cNorm = normQuotaKey(cLabel);
      if (!cNorm) continue;
      const shLabel = String(r.shift_name || 'SIN TURNO').trim().toUpperCase();
      const shBucket = resolveShiftBucketKey(shLabel) || 'SIN TURNO';
      const secLabel = resolveCourseSectorForQuota(cLabel, r.sector_name);
      const hasAggregated = r.regular_count !== undefined || r.extra_count !== undefined;
      const addReg = hasAggregated ? (Number(r.regular_count) || 0) : (r.is_extra_quota ? 0 : 1);
      const addExtra = hasAggregated ? (Number(r.extra_count) || 0) : (r.is_extra_quota ? 1 : 0);

      if (!byCourse.has(cNorm)) {
        byCourse.set(cNorm, { course: cLabel, sector: secLabel, regular: 0, extra: 0 });
      }
      byCourse.get(cNorm).regular += addReg;
      byCourse.get(cNorm).extra += addExtra;

      const csKey = `${cNorm}||${shBucket}`;
      if (!byCourseShift.has(csKey)) {
        byCourseShift.set(csKey, { course: cLabel, shift: shBucket, sector: secLabel, regular: 0, extra: 0 });
      }
      byCourseShift.get(csKey).regular += addReg;
      byCourseShift.get(csKey).extra += addExtra;
    }

    const reachedList = []; // Completamente agotados (meta + adicionales)
    const extraAvailableList = []; // Meta cumplida pero aún hay cupos adicionales (3 Arte / 5 Comercio-Industria)

    // 1. Evaluar por cada CURSO + TURNO
    for (const [csKey, info] of byCourseShift.entries()) {
      const explicitShiftMeta = lookupShiftMeta(shiftMetas, info.course, info.shift, offerings);
      const courseMeta = lookupCourseMeta(courseMetas, info.course, info.sector);
      const effectiveShiftMeta = explicitShiftMeta ?? courseMeta ?? DEFAULT_QUOTA_META;
      const extraLimit = getExtraQuotaLimit(info.sector);

      if (effectiveShiftMeta > 0 && info.regular >= effectiveShiftMeta) {
        const extraRemaining = Math.max(0, extraLimit - info.extra);
        if (extraRemaining > 0) {
          extraAvailableList.push({
            key: csKey,
            course: info.course,
            shift: info.shift,
            sector: info.sector,
            enrolled: info.regular,
            meta: effectiveShiftMeta,
            extraUsed: info.extra,
            extraLimit,
            extraRemaining,
            scope: 'TURNO',
          });
        } else {
          reachedList.push({
            key: csKey,
            course: info.course,
            shift: info.shift,
            sector: info.sector,
            enrolled: info.regular,
            meta: effectiveShiftMeta,
            extraUsed: info.extra,
            extraLimit,
            scope: 'TURNO',
          });
        }
      }
    }

    function checkQuota(course, shift, sector = '', excludeEnrollmentId = null) {
      const cLabel = String(course || '').trim().toUpperCase();
      const cNorm = normQuotaKey(cLabel);
      if (!cNorm) {
        return { blocked: false, isExtraQuota: false, enrolled: 0, meta: 0, remaining: 0, extraLimit: 0, extraRemaining: 0, message: '' };
      }

      const shLabel = String(shift || '').trim().toUpperCase();
      const shBucket = resolveShiftBucketKey(shLabel);
      const resolvedSec = resolveCourseSectorForQuota(cLabel, sector);
      const extraLimit = getExtraQuotaLimit(resolvedSec);

      const activeFiltered = excludeEnrollmentId
        ? active.filter(r => r.enrollment_id !== excludeEnrollmentId && r.id !== excludeEnrollmentId)
        : active;

      const matching = shBucket
        ? activeFiltered.filter(r => normQuotaKey(r.specialty_course) === cNorm && resolveShiftBucketKey(r.shift_name) === shBucket)
        : activeFiltered.filter(r => normQuotaKey(r.specialty_course) === cNorm);

      const regularEnrolled = matching.filter(r => !r.is_extra_quota).length;
      const extraEnrolled = matching.filter(r => Boolean(r.is_extra_quota)).length;

      const explicitShiftMeta = shBucket ? lookupShiftMeta(shiftMetas, cLabel, shBucket, offerings) : null;
      const courseMeta = lookupCourseMeta(courseMetas, cLabel, resolvedSec);

      if (shBucket && explicitShiftMeta === 0) {
        return {
          blocked: true,
          isExtraQuota: false,
          scope: 'TURNO',
          course: cLabel,
          shift: shBucket,
          enrolled: regularEnrolled,
          meta: 0,
          remaining: 0,
          extraUsed: extraEnrolled,
          extraLimit,
          extraRemaining: 0,
          message: `TURNO SIN CUPO: El curso "${cLabel}" tiene 0 becas asignadas en el turno "${shBucket}". Seleccione otro turno habilitado o ajuste la meta en Cursos y Oferta.`,
        };
      }

      const effectiveMeta = shBucket
        ? (explicitShiftMeta ?? courseMeta ?? DEFAULT_QUOTA_META)
        : (courseMeta ?? DEFAULT_QUOTA_META);

      if (effectiveMeta > 0 && regularEnrolled >= effectiveMeta) {
        const extraRemaining = Math.max(0, extraLimit - extraEnrolled);
        if (extraRemaining > 0) {
          return {
            blocked: false,
            isExtraQuota: true,
            scope: shBucket ? 'TURNO' : 'GENERAL',
            course: cLabel,
            shift: shBucket || 'GENERAL',
            enrolled: regularEnrolled,
            meta: effectiveMeta,
            remaining: 0,
            extraUsed: extraEnrolled,
            extraLimit,
            extraRemaining,
            notice: EXTRA_QUOTA_NOTICE,
            message: `META CUMPLIDA (${regularEnrolled}/${effectiveMeta}) EN ${shBucket || 'ESTE CURSO'}. Aún quedan ${extraRemaining} de ${extraLimit} cupos adicionales fuera de sistema (no se suman a la meta real). Se agregará el aviso automático en Observaciones.`,
          };
        }
        return {
          blocked: true,
          isExtraQuota: false,
          scope: shBucket ? 'TURNO' : 'GENERAL',
          course: cLabel,
          shift: shBucket || 'GENERAL',
          enrolled: regularEnrolled,
          meta: effectiveMeta,
          remaining: 0,
          extraUsed: extraEnrolled,
          extraLimit,
          extraRemaining: 0,
          message: `META Y CUPOS ADICIONALES AGOTADOS: El curso "${cLabel}" en el turno "${shBucket || 'GENERAL'}" ya completó su meta (${regularEnrolled}/${effectiveMeta}) y sus ${extraLimit} cupos adicionales (${extraEnrolled}/${extraLimit}). No se podrá matricular en este curso y turno.`,
        };
      }

      const remaining = Math.max(0, effectiveMeta - regularEnrolled);
      return {
        blocked: false,
        isExtraQuota: false,
        scope: shBucket ? 'TURNO' : 'GENERAL',
        course: cLabel,
        shift: shBucket,
        enrolled: regularEnrolled,
        meta: effectiveMeta,
        remaining,
        extraUsed: extraEnrolled,
        extraLimit,
        extraRemaining: extraLimit,
        message: shBucket
          ? `Cupos disponibles en ${shBucket}: ${remaining} de ${effectiveMeta} (${regularEnrolled} matriculados · +${extraLimit} adicionales al llenarse)`
          : `Cupos disponibles en el curso: ${remaining} de ${effectiveMeta} (${regularEnrolled} matriculados)`,
      };
    }

    return { reachedList, extraAvailableList, checkQuota };
  }

  function ensureGlobalQuotaAlertStyle() {
    if (document.getElementById('clm-global-quota-alert-style')) return;
    const style = document.createElement('style');
    style.id = 'clm-global-quota-alert-style';
    style.textContent = `
      .clm-alert-stack {
        position: fixed;
        right: 18px;
        bottom: 18px;
        z-index: 99990;
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 10px;
        width: min(390px, calc(100vw - 24px));
        pointer-events: none;
        font-family: 'DM Sans', 'Segoe UI', Arial, sans-serif;
      }
      .clm-alert-window {
        width: 100%;
        border-radius: 12px;
        background: #ffffff;
        border: 1px solid #fecaca;
        box-shadow: 0 14px 36px rgba(15, 23, 42, 0.24), 0 2px 8px rgba(15, 23, 42, 0.1);
        overflow: hidden;
        pointer-events: auto;
        animation: clmAlertSlideIn 0.24s cubic-bezier(0.16, 1, 0.3, 1);
      }
      .clm-alert-window.is-extra {
        border-color: #fde68a;
      }
      @keyframes clmAlertSlideIn {
        from { opacity: 0; transform: translateY(14px) scale(0.97); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }
      .clm-aw-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 9px 12px;
        background: linear-gradient(90deg, #991b1b 0%, #b91c1c 100%);
        color: #ffffff;
      }
      .clm-alert-window.is-extra .clm-aw-header {
        background: linear-gradient(90deg, #b45309 0%, #d97706 100%);
      }
      .clm-aw-title-wrap {
        display: flex;
        align-items: center;
        gap: 7px;
        min-width: 0;
      }
      .clm-aw-title {
        font-size: 11px;
        font-weight: 800;
        letter-spacing: 0.4px;
        text-transform: uppercase;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .clm-aw-close {
        flex: 0 0 auto;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 24px;
        height: 24px;
        border: 1px solid rgba(255, 255, 255, 0.35);
        border-radius: 6px;
        background: rgba(255, 255, 255, 0.14);
        color: #ffffff;
        font-size: 15px;
        font-weight: 800;
        line-height: 1;
        cursor: pointer;
        transition: background 0.15s ease, transform 0.12s ease;
      }
      .clm-aw-close:hover {
        background: rgba(255, 255, 255, 0.28);
        transform: scale(1.05);
      }
      .clm-aw-body {
        padding: 11px 13px 12px;
        color: #1e293b;
        font-size: 12px;
        line-height: 1.42;
      }
      .clm-aw-course {
        display: block;
        margin-bottom: 4px;
        color: #0f172a;
        font-size: 12.5px;
        font-weight: 800;
      }
      .clm-aw-meta {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        margin-bottom: 6px;
        padding: 2px 8px;
        border-radius: 999px;
        background: #fef2f2;
        color: #991b1b;
        font-size: 11px;
        font-weight: 700;
      }
      .clm-alert-window.is-extra .clm-aw-meta {
        background: #fffbeb;
        color: #92400e;
      }
      .clm-aw-desc {
        margin: 0;
        color: #475569;
        font-size: 11.5px;
      }
      .clm-alert-controls {
        display: flex;
        align-items: center;
        gap: 8px;
        pointer-events: auto;
      }
      .clm-alert-reopen,
      .clm-alert-clear-all {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 7px 12px;
        border-radius: 999px;
        border: 1px solid rgba(15, 23, 42, 0.14);
        background: #10243d;
        color: #ffffff;
        font-size: 11.5px;
        font-weight: 700;
        cursor: pointer;
        box-shadow: 0 8px 20px rgba(15, 23, 42, 0.22);
      }
      .clm-alert-reopen.has-danger {
        background: #991b1b;
        border-color: #fca5a5;
      }
      .clm-alert-reopen.has-extra {
        background: #b45309;
        border-color: #fde68a;
      }
      .clm-alert-clear-all {
        background: #334155;
        font-size: 11px;
        padding: 5px 10px;
      }
      @media (max-width: 560px) {
        .clm-alert-stack {
          right: 10px;
          bottom: 10px;
          width: calc(100vw - 20px);
        }
      }
      @media print {
        .clm-alert-stack { display: none !important; }
      }
    `;
    document.head.append(style);
  }

  const DISMISSED_ALERTS_KEY = 'clm2027_dismissed_quota_alerts_v1';
  let lastExternalQuotaData = null;

  function readDismissedAlerts() {
    try {
      const parsed = JSON.parse(sessionStorage.getItem(DISMISSED_ALERTS_KEY) || '{}');
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  function writeDismissedAlerts(map) {
    try {
      sessionStorage.setItem(DISMISSED_ALERTS_KEY, JSON.stringify(map || {}));
    } catch {}
  }

  function makeAlertSignature(item, kind) {
    return `${kind}|${item.key}|${item.enrolled}/${item.meta}|${item.extraUsed || 0}/${item.extraLimit || 0}`;
  }

  function renderGlobalQuotaAlert(externalData) {
    if (externalData) lastExternalQuotaData = externalData;
    const anchor = document.querySelector('header.topbar, nav.app-topbar');
    if (!anchor) return; // No mostrar en login.html ni recuperar.html

    ensureGlobalQuotaAlertStyle();
    const { reachedList, extraAvailableList } = evaluateCourseShiftQuotas(lastExternalQuotaData || {});

    const oldBanner = document.getElementById('clmGlobalQuotaAlert');
    if (oldBanner) oldBanner.remove();

    let stack = document.getElementById('clmGlobalAlertStack');
    const allItems = [
      ...reachedList.map(item => ({ kind: 'full', item, sig: makeAlertSignature(item, 'full') })),
      ...extraAvailableList.map(item => ({ kind: 'extra', item, sig: makeAlertSignature(item, 'extra') })),
    ];

    if (!allItems.length) {
      if (stack) stack.remove();
      return;
    }

    if (!stack) {
      stack = document.createElement('div');
      stack.id = 'clmGlobalAlertStack';
      stack.className = 'clm-alert-stack no-print';
      stack.setAttribute('aria-live', 'polite');
      document.body.append(stack);
    }

    const dismissed = readDismissedAlerts();
    const visibleItems = allItems.filter(entry => !dismissed[entry.sig]);
    const hiddenCount = allItems.length - visibleItems.length;

    stack.replaceChildren();

    // Mostrar hasta 4 ventanitas visibles a la vez para no saturar la pantalla
    const maxVisible = 4;
    const toDisplay = visibleItems.slice(0, maxVisible);

    for (const entry of toDisplay) {
      const { kind, item, sig } = entry;
      const win = document.createElement('section');
      win.className = `clm-alert-window${kind === 'extra' ? ' is-extra' : ''}`;
      win.setAttribute('role', 'alert');

      const header = document.createElement('div');
      header.className = 'clm-aw-header';

      const titleWrap = document.createElement('div');
      titleWrap.className = 'clm-aw-title-wrap';
      const title = document.createElement('span');
      title.className = 'clm-aw-title';
      title.textContent = kind === 'extra'
        ? '⚠️ Meta cumplida · Cupos adicionales'
        : '⛔ Meta y cupos agotados';
      titleWrap.append(title);

      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'clm-aw-close';
      closeBtn.setAttribute('aria-label', 'Cerrar notificación');
      closeBtn.title = 'Cerrar notificación';
      closeBtn.textContent = '×';
      closeBtn.addEventListener('click', () => {
        const currentDismissed = readDismissedAlerts();
        currentDismissed[sig] = true;
        writeDismissedAlerts(currentDismissed);
        renderGlobalQuotaAlert();
      });

      header.append(titleWrap, closeBtn);

      const body = document.createElement('div');
      body.className = 'clm-aw-body';

      const courseEl = document.createElement('strong');
      courseEl.className = 'clm-aw-course';
      courseEl.textContent = `${item.course} · ${item.shift}`;

      const metaEl = document.createElement('span');
      metaEl.className = 'clm-aw-meta';
      metaEl.textContent = kind === 'extra'
        ? `Meta: ${item.enrolled}/${item.meta} · Quedan ${item.extraRemaining}/${item.extraLimit} adicionales`
        : `Meta: ${item.enrolled}/${item.meta} + Adicionales: ${item.extraUsed}/${item.extraLimit}`;

      const descEl = document.createElement('p');
      descEl.className = 'clm-aw-desc';
      descEl.textContent = kind === 'extra'
        ? 'Aún hay cupos adicionales fuera de sistema (no se suman a la meta real). Al matricular se agregará el aviso automático en Observaciones.'
        : 'Se ha cumplido la meta y los cupos adicionales en este turno. No se podrá matricular en este curso y turno.';

      body.append(courseEl, metaEl, descEl);
      win.append(header, body);
      stack.append(win);
    }

    const controls = document.createElement('div');
    controls.className = 'clm-alert-controls';

    if (visibleItems.length > 1) {
      const clearBtn = document.createElement('button');
      clearBtn.type = 'button';
      clearBtn.className = 'clm-alert-clear-all';
      clearBtn.textContent = `✕ Cerrar todas (${visibleItems.length})`;
      clearBtn.addEventListener('click', () => {
        const currentDismissed = readDismissedAlerts();
        for (const entry of visibleItems) currentDismissed[entry.sig] = true;
        writeDismissedAlerts(currentDismissed);
        renderGlobalQuotaAlert();
      });
      controls.append(clearBtn);
    }

    const overflowCount = Math.max(0, visibleItems.length - maxVisible);
    if (hiddenCount > 0 || overflowCount > 0) {
      const reopenBtn = document.createElement('button');
      reopenBtn.type = 'button';
      reopenBtn.className = `clm-alert-reopen ${reachedList.length ? 'has-danger' : 'has-extra'}`;
      reopenBtn.textContent = hiddenCount > 0
        ? `🔔 Ver alertas activas (${allItems.length})`
        : `🔔 +${overflowCount} alertas más (${allItems.length} total)`;
      reopenBtn.addEventListener('click', () => {
        writeDismissedAlerts({});
        renderGlobalQuotaAlert();
      });
      controls.append(reopenBtn);
    }

    if (controls.childElementCount > 0) {
      stack.append(controls);
    }
  }

  // Paginación determinista reutilizable para Supabase (PostgREST limita a 1,000 filas por consulta).
  // Soporta 8,000+ hasta 100,000 registros sin truncamiento silencioso.
  async function fetchAllRows(buildQuery, { pageSize = 1000, maxRows = 100000 } = {}) {
    if (typeof buildQuery !== 'function') {
      return { data: null, error: new Error('Invalid query builder') };
    }
    const rows = [];
    let from = 0;
    while (from < maxRows) {
      const q = buildQuery();
      const { data, error } = await q.range(from, from + pageSize - 1);
      if (error) return { data: null, error };
      if (!Array.isArray(data) || !data.length) break;
      rows.push(...data);
      if (data.length < pageSize) break;
      from += pageSize;
    }
    return { data: rows, error: null };
  }

  let supabaseQuotaSyncBound = false;
  let quotaRefreshTimer = null;
  let quotaRefreshInFlight = false;
  let quotaRefreshQueued = false;
  let lastCatalogSyncAt = 0;
  const CATALOG_SYNC_TTL_MS = 5 * 60 * 1000;

  async function refreshGlobalQuotaFromSupabase({ forceCatalog = false } = {}) {
    const sb = window.__CLM_SUPABASE_CLIENT__;
    if (!sb) return;
    if (quotaRefreshInFlight) {
      quotaRefreshQueued = true;
      return;
    }
    quotaRefreshInFlight = true;
    try {
      const { data: { session } } = await sb.auth.getSession();
      if (!session) return;
      const shouldSyncCatalog = forceCatalog || (Date.now() - lastCatalogSyncAt > CATALOG_SYNC_TTL_MS);

      const quotaPromise = sb.rpc('get_enrollment_quota_counts').then(res => {
        if (!res.error && Array.isArray(res.data)) return res;
        return fetchAllRows(() =>
          sb.from('enrollment_sheets_view')
            .select('enrollment_id, status, specialty_course, shift_name, sector_name, is_extra_quota')
            .eq('status', 'ACTIVA')
            .order('enrollment_id', { ascending: true })
        );
      });

      const [enrRes, catRes] = await Promise.all([
        quotaPromise,
        shouldSyncCatalog
          ? sb.from('clm_catalog_offerings').select('*').eq('active', true)
          : Promise.resolve({ data: null, error: null }),
      ]);
      if (!catRes.error && Array.isArray(catRes.data) && catRes.data.length && window.CLMCatalog?.sanitizeItem && window.CLMCatalog?.writeCatalog) {
        lastCatalogSyncAt = Date.now();
        const synced = catRes.data.map((row, idx) => window.CLMCatalog.sanitizeItem({
          id: row.external_id || row.id,
          indicador: row.indicador,
          sector: row.sector,
          curso: row.curso,
          meta_matutino: row.meta_matutino,
          meta_vespertino: row.meta_vespertino,
          meta_sabatino: row.meta_sabatino,
          meta_dominical: row.meta_dominical,
          meta_sab_matutino: row.meta_sab_matutino,
          meta_sab_vespertino: row.meta_sab_vespertino,
          meta_sab_todo: row.meta_sab_todo,
          meta_dom_matutino: row.meta_dom_matutino,
          meta_dom_vespertino: row.meta_dom_vespertino,
          meta_dom_todo: row.meta_dom_todo,
          extra_quota_limit: row.extra_quota_limit,
          becas: row.becas,
          turno: row.turno,
          dias: row.dias,
          fecha_inicio: row.fecha_inicio,
          horario: row.horario,
          active: row.active !== false,
          updated_at: row.updated_at,
        }, idx));
        window.CLMCatalog.writeCatalog(synced);
      }
      if (!enrRes.error && Array.isArray(enrRes.data)) {
        renderGlobalQuotaAlert({ enrollments: enrRes.data });
      }
    } catch {} finally {
      quotaRefreshInFlight = false;
      if (quotaRefreshQueued) {
        quotaRefreshQueued = false;
        scheduleQuotaRefresh(2500);
      }
    }
  }

  function scheduleQuotaRefresh(delayMs = 4000, forceCatalog = false) {
    if (quotaRefreshTimer) clearTimeout(quotaRefreshTimer);
    quotaRefreshTimer = setTimeout(() => {
      quotaRefreshTimer = null;
      if (!document.hidden) refreshGlobalQuotaFromSupabase({ forceCatalog });
    }, delayMs);
  }

  function bindSupabaseGlobalQuotaRealtime() {
    if (supabaseQuotaSyncBound) return;
    const sb = window.__CLM_SUPABASE_CLIENT__;
    if (!sb) return;
    supabaseQuotaSyncBound = true;

    refreshGlobalQuotaFromSupabase({ forceCatalog: true });
    try {
      sb.channel('clm-global-quota-notifications')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'enrollments' }, () => {
          scheduleQuotaRefresh(4000, false);
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'clm_catalog_offerings' }, () => {
          scheduleQuotaRefresh(1500, true);
        })
        .subscribe();
    } catch {}

    // Respaldo de sincronización cada 5 minutos (Realtime ya actualiza al instante)
    window.setInterval(() => {
      if (!document.hidden) refreshGlobalQuotaFromSupabase({ forceCatalog: false });
    }, 300000);
  }

  function initGlobalQuotaAlertWatcher() {
    if (window.__CLM_QUOTA_ALERT_WATCHER__) return;
    const anchor = document.querySelector('header.topbar, nav.app-topbar');
    if (!anchor) return;
    window.__CLM_QUOTA_ALERT_WATCHER__ = true;

    renderGlobalQuotaAlert();
    window.setTimeout(bindSupabaseGlobalQuotaRealtime, 400);
    window.setTimeout(bindSupabaseGlobalQuotaRealtime, 1500);

    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel('clm2027_live_sync');
      ch.addEventListener('message', () => {
        if (window.__CLM_SUPABASE_CLIENT__) refreshGlobalQuotaFromSupabase();
        else renderGlobalQuotaAlert();
      });
    }
    window.addEventListener('storage', e => {
      if (!e.key || [LOCAL_ENROLLMENTS_STORAGE_KEY, LOCAL_COURSE_METAS_KEY, LOCAL_SHIFT_METAS_KEY].includes(e.key)) {
        renderGlobalQuotaAlert();
      }
    });
    window.addEventListener('focus', () => {
      if (window.__CLM_SUPABASE_CLIENT__) refreshGlobalQuotaFromSupabase();
      else renderGlobalQuotaAlert();
    });
  }

  // ==========================================================================
  // CAPA 7 DE SEGURIDAD: CIERRE AUTOMÁTICO DE SESIÓN POR INACTIVIDAD (30 MIN)
  // ==========================================================================
  function initIdleSessionTimeoutGuard() {
    if (window.__CLM_IDLE_GUARD_INIT__) return;
    const anchor = document.querySelector('header.topbar, nav.app-topbar');
    if (!anchor) return; // No aplica en login.html ni recuperar.html
    window.__CLM_IDLE_GUARD_INIT__ = true;

    const IDLE_WARN_MS = 28 * 60 * 1000;
    const IDLE_LOCK_MS = 30 * 60 * 1000;
    let lastActivityAt = Date.now();
    let warnShown = false;

    const removeWarnToast = () => {
      const el = document.getElementById('clmIdleWarnWindow');
      if (el) el.remove();
      warnShown = false;
    };

    const bumpActivity = () => {
      lastActivityAt = Date.now();
      if (warnShown) removeWarnToast();
    };

    ['mousemove', 'keydown', 'mousedown', 'touchstart', 'scroll'].forEach(evt => {
      window.addEventListener(evt, bumpActivity, { passive: true });
    });

    async function forceIdleSignOut() {
      removeWarnToast();
      try {
        const local = readLocalSession();
        if (local?.email) releaseActiveSession(local.email, 'Cierre automático por inactividad (30 min)');
        const sb = window.__CLM_SUPABASE_CLIENT__;
        if (sb) {
          const { data: { session } } = await sb.auth.getSession();
          if (session?.user?.id) {
            await sb.from('active_sessions')
              .update({
                status: 'FINALIZADA',
                enrollment_code: null,
                last_activity_at: new Date().toISOString(),
                observation: 'Cierre automático por inactividad (30 min)',
              })
              .eq('user_id', session.user.id);
          }
          await sb.auth.signOut();
        }
      } catch {}
      clearLocalSession();
      try { sessionStorage.clear(); } catch {}
      window.location.replace('index.html');
    }

    window.setInterval(() => {
      const idleMs = Date.now() - lastActivityAt;
      if (idleMs >= IDLE_LOCK_MS) {
        forceIdleSignOut();
        return;
      }
      if (idleMs >= IDLE_WARN_MS && !warnShown) {
        warnShown = true;
        ensureGlobalQuotaAlertStyle();
        let stack = document.getElementById('clmGlobalAlertStack');
        if (!stack) {
          stack = document.createElement('div');
          stack.id = 'clmGlobalAlertStack';
          stack.className = 'clm-alert-stack no-print';
          document.body.append(stack);
        }
        const win = document.createElement('section');
        win.id = 'clmIdleWarnWindow';
        win.className = 'clm-alert-window is-extra';
        win.setAttribute('role', 'alert');
        win.innerHTML =
          '<div class="clm-aw-header">' +
            '<div class="clm-aw-title-wrap"><span class="clm-aw-title">🔒 Seguridad · Sesión por expirar</span></div>' +
            '<button type="button" class="clm-aw-close" aria-label="Seguir trabajando" title="Seguir trabajando">×</button>' +
          '</div>' +
          '<div class="clm-aw-body">' +
            '<strong class="clm-aw-course">Cierre automático en 2 minutos</strong>' +
            '<p class="clm-aw-desc">Por seguridad anti-robo, la sesión se cerrará tras 30 minutos sin actividad. Mueva el cursor o cierre este aviso para continuar.</p>' +
          '</div>';
        win.querySelector('.clm-aw-close')?.addEventListener('click', bumpActivity);
        stack.prepend(win);
      }
    }, 15000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCollapsibleSidebar, { once: true });
    document.addEventListener('DOMContentLoaded', initGlobalQuotaAlertWatcher, { once: true });
    document.addEventListener('DOMContentLoaded', initIdleSessionTimeoutGuard, { once: true });
  } else {
    initCollapsibleSidebar();
    initGlobalQuotaAlertWatcher();
    initIdleSessionTimeoutGuard();
  }

  window.CLMAuth = {
    ROLE_PERMISSIONS,
    MODULE_CATALOG,
    getBasePermissions,
    getPermissions,
    getPermissionsForUser,
    readUserPermissionsMap,
    writeUserPermissionsMap,
    saveUserPermissionsOverride,
    syncUserPermissionsFromSupabase,
    readEnrollmentPermissions,
    writeEnrollmentPermissions,
    canUserOperateOnEnrollment,
    isReservedSuperadmin,
    readLocalUsers,
    writeLocalUsers,
    readLocalSession,
    writeLocalSession,
    clearLocalSession,
    canModifyTargetUser,
    canDeleteTargetUser,
    getInitials,
    getUserSheetCode,
    hashLocalPassword,
    verifyLocalPassword,
    readAuditLog,
    logAuditEvent,
    readActiveSessions,
    cleanExpiredSessions,
    upsertActiveSession,
    releaseActiveSession,
    forceReleaseSession,
    findSessionLockOnCode,
    initCollapsibleSidebar,
    normalizeUsername,
    suggestUsername,
    resolveFullNameByIdentity,
    readShiftMetas,
    writeShiftMetas,
    makeShiftMetaKey,
    EXTRA_QUOTA_NOTICE,
    getExtraQuotaLimit,
    evaluateCourseShiftQuotas,
    renderGlobalQuotaAlert,
    fetchAllRows,
  };
})();

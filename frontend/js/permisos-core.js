// ============================================================================
// MATRÍCULAS CLM 2027 — GESTIÓN DE PERMISOS, HOJAS Y AUTORIZACIONES
// Exclusivo para SUPERADMINISTRADOR y ADMINISTRADOR (con límites de seguridad).
// ============================================================================
(function () {
  if (window.__CLM_PERMS_CORE_LOADED__) return;
  window.__CLM_PERMS_CORE_LOADED__ = true;

  const OPERATIVE_PERMS = [
    { key: 'consultPreEnrollments', label: 'Consultar prematrículas técnicas' },
    { key: 'registerPreEnrollments', label: 'Registrar prematrículas técnicas', writeOp: true },
    { key: 'editPreEnrollments', label: 'Editar prematrículas técnicas propias', writeOp: true },
    { key: 'canEditOthersPre', label: 'Editar prematrículas técnicas ajenas', writeOp: true },
    { key: 'cancelPreEnrollments', label: 'Anular prematrículas técnicas propias', writeOp: true },
    { key: 'canCancelOthersPre', label: 'Anular prematrículas técnicas ajenas', writeOp: true },
    { key: 'viewPreEnrollmentAudit', label: 'Consultar auditoría de prematrícula técnica' },
    { key: 'consultEnrollments', label: 'Consultar matrículas y Estudiantes' },
    { key: 'registerEnrollments', label: 'Registrar nuevas matrículas', writeOp: true },
    { key: 'editEnrollments', label: 'Editar sus propias matrículas', writeOp: true },
    { key: 'canEditOthers', label: 'Editar matrículas ajenas (global)', writeOp: true },
    { key: 'cancelEnrollments', label: 'Anular sus propias matrículas', writeOp: true },
    { key: 'canCancelOthers', label: 'Anular matrículas ajenas (global)', writeOp: true },
    { key: 'generateReports', label: 'Generar y exportar Reportes (Excel/PDF)' },
    { key: 'viewAudit', label: 'Consultar Auditoría y Sesiones Activas' },
    { key: 'manageQuotasAndShifts', label: 'Gestionar cupos, metas y turnos', writeOp: true },
  ];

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
    return `${dd}/${mm}/${yyyy} ${h12}:${min} ${period}`;
  }

  function formatEnrollmentCode(code) {
    const clean = String(code ?? '').trim();
    return /^\d+$/.test(clean) ? clean.padStart(2, '0') : clean.toUpperCase();
  }

  let uiInitialized = false;
  let bootedMode = null;
  let bootFn = null;

  function initPermsPage() {
    if (uiInitialized) return;
    uiInitialized = true;

    const byId = id => document.getElementById(id);
    if (!byId('panelUserPerms')) return;

    const statusBadge = byId('permsConnectionStatus');
    const avatarEl = byId('permsUserAvatar');
    const nameEl = byId('permsUserName');
    const roleEl = byId('permsUserRole');
    const searchInput = byId('permsSearch');
    const roleFilter = byId('permsRoleFilter');
    const userPermsFilters = byId('userPermsFilters');
    const cardsContainer = byId('panelUserPerms');
    const specialTableBody = byId('specialPermsTableBody');
    const specialUserSelect = byId('spAuthorizedUser');
    const specialMsg = byId('specialPermMessage');

    const tabs = [...document.querySelectorAll('.audit-tab')];
    const panels = {
      userPerms: byId('panelUserPerms'),
      enrollmentPerms: byId('panelEnrollmentPerms'),
      roleMatrix: byId('panelRoleMatrix'),
    };

    const state = {
      mode: 'local',
      supabase: null,
      actor: null,
      activeTab: 'userPerms',
      users: [],
      overridesMap: {},
      specialPerms: [],
      lastFeedbackByEmail: {},
    };

    function setTab(key) {
      state.activeTab = key;
      tabs.forEach(btn => {
        const active = btn.dataset.tab === key;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', String(active));
      });
      Object.entries(panels).forEach(([k, el]) => {
        if (el) el.hidden = k !== key;
      });
      if (userPermsFilters) userPermsFilters.hidden = key !== 'userPerms';
    }

    tabs.forEach(btn => btn.addEventListener('click', () => setTab(btn.dataset.tab)));

    function showSpecialMsg(text, type = 'success') {
      specialMsg.textContent = text;
      specialMsg.className = `perms-feedback is-${type}`;
      specialMsg.hidden = false;
    }

    function canEditUserPerms(targetUser) {
      if (!state.actor || !targetUser) return false;
      const actorRole = String(state.actor.role || '').toUpperCase();
      const targetRole = String(targetUser.role || '').toUpperCase();
      if (targetRole === 'SUPERADMINISTRADOR') return false; // Superadmin siempre tiene acceso total
      if (window.CLMAuth?.isReservedSuperadmin(targetUser.email)) return false;
      if (actorRole === 'SUPERADMINISTRADOR') return true;
      if (actorRole === 'ADMINISTRADOR') {
        if (targetUser.email?.toLowerCase() === state.actor.email?.toLowerCase()) return false;
        return ['ADMINISTRADOR', 'COLABORADOR', 'AUDITOR'].includes(targetRole);
      }
      return false;
    }

    function renderUserPermissionCards() {
      const auth = window.CLMAuth;
      const term = (searchInput.value || '').trim().toLowerCase();
      const roleVal = roleFilter.value;

      const filtered = state.users.filter(u => {
        const hay = `${u.full_name} ${u.username || ''} ${u.email} ${u.role}`.toLowerCase();
        if (term && !hay.includes(term)) return false;
        if (roleVal && u.role !== roleVal) return false;
        return true;
      });

      byId('countUsersPerms').textContent = String(state.users.length);
      cardsContainer.replaceChildren();

      if (!filtered.length) {
        cardsContainer.innerHTML = '<div class="report-sheet"><p class="empty-cell">No hay usuarios que coincidan con el filtro.</p></div>';
        return;
      }

      for (const user of filtered) {
        const emailKey = String(user.email || '').trim().toLowerCase();
        const roleKey = String(user.role || '').toUpperCase();
        const editable = canEditUserPerms(user);
        const hasCustom = Boolean(state.overridesMap[emailKey]);
        const effective = auth.getPermissionsForUser(user);
        const navSet = new Set(effective.nav || []);

        const card = document.createElement('article');
        card.className = `perm-user-card${!user.active ? ' is-inactive' : ''}`;

        // Header
        const header = document.createElement('div');
        header.className = 'perm-card-header';

        const userInfo = document.createElement('div');
        userInfo.className = 'perm-card-user';
        const av = document.createElement('div');
        av.className = 'perm-avatar';
        av.textContent = auth.getInitials(user.full_name);

        const meta = document.createElement('div');
        const strongName = document.createElement('strong');
        strongName.textContent = user.full_name;
        const subLine = document.createElement('span');
        subLine.textContent = user.username ? `@${user.username} · ${user.email}` : user.email;
        meta.append(strongName, subLine);
        userInfo.append(av, meta);

        const badges = document.createElement('div');
        badges.className = 'perm-card-badges';

        const roleBadge = document.createElement('span');
        roleBadge.className = `perm-role-badge${roleKey === 'SUPERADMINISTRADOR' ? ' is-super' : ''}`;
        roleBadge.textContent = roleKey;
        badges.append(roleBadge);

        const modeBadge = document.createElement('span');
        modeBadge.className = `perm-mode-badge ${roleKey === 'SUPERADMINISTRADOR' ? 'is-locked' : (hasCustom ? 'is-custom' : 'is-default')}`;
        modeBadge.textContent = roleKey === 'SUPERADMINISTRADOR'
          ? 'Control total protegido'
          : (hasCustom ? 'Permisos personalizados' : 'Estándar del rol');
        badges.append(modeBadge);

        header.append(userInfo, badges);
        card.append(header);

        // Body: 2 columns (Hojas / Módulos + Permisos operativos)
        const body = document.createElement('div');
        body.className = 'perm-card-body';

        // Column 1: Hojas / Módulos
        const modSection = document.createElement('div');
        modSection.className = 'perm-group';
        const modTitle = document.createElement('h3');
        modTitle.textContent = 'Hojas y módulos con acceso';
        modSection.append(modTitle);

        const modGrid = document.createElement('div');
        modGrid.className = 'perm-checks-grid';
        const modInputs = new Map();

        for (const mod of auth.MODULE_CATALOG) {
          const isAlwaysOn = mod.key === 'inicio';
          const isAdminRestricted = mod.adminOnly && !['SUPERADMINISTRADOR', 'ADMINISTRADOR'].includes(roleKey);
          const disabled = !editable || isAlwaysOn || isAdminRestricted;
          const checked = roleKey === 'SUPERADMINISTRADOR' ? true : (isAlwaysOn || navSet.has(mod.key));

          const lbl = document.createElement('label');
          lbl.className = `perm-check-item${disabled ? ' is-disabled' : ''}`;
          const cb = document.createElement('input');
          cb.type = 'checkbox';
          cb.checked = checked;
          cb.disabled = disabled;
          modInputs.set(mod.key, cb);

          const txtWrap = document.createElement('span');
          txtWrap.innerHTML = `<strong>${mod.label}</strong><small>${mod.desc}</small>`;
          lbl.append(cb, txtWrap);
          modGrid.append(lbl);
        }
        modSection.append(modGrid);

        // Column 2: Permisos operativos
        const opSection = document.createElement('div');
        opSection.className = 'perm-group';
        const opTitle = document.createElement('h3');
        opTitle.textContent = 'Permisos operativos en el sistema';
        opSection.append(opTitle);

        const opGrid = document.createElement('div');
        opGrid.className = 'perm-checks-grid';
        const opInputs = new Map();

        for (const op of OPERATIVE_PERMS) {
          const isAuditorBlocked = roleKey === 'AUDITOR' && op.writeOp;
          const disabled = !editable || isAuditorBlocked;
          const checked = roleKey === 'SUPERADMINISTRADOR' ? true : Boolean(effective[op.key]);

          const lbl = document.createElement('label');
          lbl.className = `perm-check-item${disabled ? ' is-disabled' : ''}`;
          const cb = document.createElement('input');
          cb.type = 'checkbox';
          cb.checked = checked;
          cb.disabled = disabled;
          opInputs.set(op.key, cb);

          // Sincronizar checkboxes relacionados entre permisos y hojas
          if (op.key === 'generateReports') {
            cb.addEventListener('change', () => {
              const repMod = modInputs.get('reportes');
              if (repMod && !repMod.disabled) repMod.checked = cb.checked;
            });
          }
          if (op.key === 'viewAudit') {
            cb.addEventListener('change', () => {
              const audMod = modInputs.get('auditoria');
              if (audMod && !audMod.disabled) audMod.checked = cb.checked;
            });
          }

          const txtWrap = document.createElement('span');
          txtWrap.innerHTML = `<strong>${op.label}</strong>`;
          lbl.append(cb, txtWrap);
          opGrid.append(lbl);
        }

        // Sincronizar checkboxes de hojas hacia permisos
        modInputs.get('reportes')?.addEventListener('change', e => {
          const op = opInputs.get('generateReports');
          if (op && !op.disabled) op.checked = e.target.checked;
        });
        modInputs.get('auditoria')?.addEventListener('change', e => {
          const op = opInputs.get('viewAudit');
          if (op && !op.disabled) op.checked = e.target.checked;
        });
        modInputs.get('prematriculas')?.addEventListener('change', e => {
          const on = e.target.checked;
          ['consultPreEnrollments', 'registerPreEnrollments', 'editPreEnrollments', 'cancelPreEnrollments'].forEach(k => {
            const op = opInputs.get(k);
            if (op && !op.disabled) op.checked = on;
          });
          if (!on) {
            ['canEditOthersPre', 'canCancelOthersPre', 'viewPreEnrollmentAudit'].forEach(k => {
              const op = opInputs.get(k);
              if (op && !op.disabled) op.checked = false;
            });
          }
        });
        opInputs.get('consultPreEnrollments')?.addEventListener('change', e => {
          const mod = modInputs.get('prematriculas');
          if (mod && !mod.disabled) mod.checked = e.target.checked;
        });

        // Indicador exclusivo de eliminación (solo Superadministrador)
        const delLock = document.createElement('div');
        delLock.className = `perm-exclusive-row${roleKey === 'SUPERADMINISTRADOR' ? ' is-super' : ''}`;
        delLock.textContent = roleKey === 'SUPERADMINISTRADOR'
          ? '🔒 Eliminar datos y registros: Habilitado (Control exclusivo de Superadministrador)'
          : '🔒 Eliminar datos y registros: Bloqueado (Control exclusivo de Superadministrador)';

        opSection.append(opGrid, delLock);
        body.append(modSection, opSection);
        card.append(body);

        // Footer de acciones
        const footer = document.createElement('div');
        footer.className = 'perm-card-footer';
        const feedback = document.createElement('span');
        feedback.className = 'perm-card-feedback';

        if (!editable) {
          feedback.textContent = roleKey === 'SUPERADMINISTRADOR'
            ? 'Cuenta Superadministrador: posee acceso total protegido en todas las hojas.'
            : 'No puede modificar sus propios permisos desde esta cuenta.';
          footer.append(feedback);
        } else {
          const emailKey = String(user.email || '').trim().toLowerCase();
          const lastFb = state.lastFeedbackByEmail[emailKey];
          if (lastFb) {
            feedback.textContent = lastFb.text;
            feedback.className = `perm-card-feedback ${lastFb.ok ? 'is-ok' : 'is-err'}`;
          }

          const btnReset = document.createElement('button');
          btnReset.type = 'button';
          btnReset.className = 'action-btn btn-refresh';
          btnReset.textContent = '↺ Restablecer por rol';
          btnReset.addEventListener('click', async () => {
            btnReset.disabled = true;
            btnReset.textContent = 'Restableciendo…';
            const res = await persistUserOverride(user, null);
            state.lastFeedbackByEmail[emailKey] = res.ok
              ? { ok: true, text: `✓ Permisos restablecidos al perfil estándar de ${roleKey}.` }
              : { ok: false, text: res.error || 'No se pudo restablecer en el servidor.' };
            renderUserPermissionCards();
          });

          const btnSave = document.createElement('button');
          btnSave.type = 'button';
          btnSave.className = 'action-btn btn-primary-link';
          btnSave.textContent = '✓ Guardar permisos';
          btnSave.addEventListener('click', async () => {
            const selectedNav = [];
            for (const [k, cb] of modInputs.entries()) {
              if (cb.checked) selectedNav.push(k);
            }
            const override = { nav: selectedNav };
            for (const [k, cb] of opInputs.entries()) {
              override[k] = Boolean(cb.checked);
            }
            btnSave.disabled = true;
            btnSave.textContent = 'Guardando…';
            const res = await persistUserOverride(user, override);
            state.lastFeedbackByEmail[emailKey] = res.ok
              ? { ok: true, text: `✓ Permisos guardados para ${user.full_name} (aplicados al instante).` }
              : { ok: false, text: res.error || 'No se pudo guardar en el servidor. Verifique la migración de permisos.' };
            renderUserPermissionCards();
          });

          const btnGroup = document.createElement('div');
          btnGroup.className = 'perm-card-btns';
          btnGroup.append(btnReset, btnSave);
          footer.append(feedback, btnGroup);
        }

        card.append(footer);
        cardsContainer.append(card);
      }
    }

    async function persistUserOverride(targetUser, override) {
      const emailKey = String(targetUser.email || '').trim().toLowerCase();

      if (state.mode === 'supabase' && state.supabase && targetUser.id) {
        if (!override) {
          const { error } = await state.supabase
            .from('user_permissions')
            .delete()
            .eq('user_id', targetUser.id);
          if (error) return { ok: false, error: `Error en Supabase: ${error.message}` };
        } else {
          const { error } = await state.supabase
            .from('user_permissions')
            .upsert({
              user_id: targetUser.id,
              email: emailKey,
              allowed_modules: override.nav || ['inicio', 'matriculas'],
              permissions_json: override,
              updated_by: state.actor?.id || null,
              updated_at: new Date().toISOString(),
            }, { onConflict: 'user_id' });
          if (error) return { ok: false, error: `Error en Supabase: ${error.message}` };
        }
      }

      window.CLMAuth.saveUserPermissionsOverride(targetUser, override, state.actor);
      state.overridesMap = window.CLMAuth.readUserPermissionsMap();

      const detail = override
        ? `Hojas: [${(override.nav || []).join(', ')}] · Reportes: ${override.generateReports ? 'SÍ' : 'NO'} · Editar ajenas: ${override.canEditOthers ? 'SÍ' : 'NO'} · Anular ajenas: ${override.canCancelOthers ? 'SÍ' : 'NO'}`
        : `Restablecidos al estándar del rol ${targetUser.role}`;

      window.CLMAuth.logAuditEvent({
        actor: state.actor,
        action: 'ACTUALIZAR PERMISOS',
        detail: `${targetUser.full_name} (${emailKey}) — ${detail}`,
      });

      return { ok: true };
    }

    function populateSpecialUserSelect() {
      const prev = specialUserSelect.value;
      specialUserSelect.replaceChildren();
      const placeholder = document.createElement('option');
      placeholder.value = '';
      placeholder.textContent = 'Seleccionar usuario…';
      specialUserSelect.append(placeholder);

      for (const u of state.users.filter(x => x.active && x.role !== 'AUDITOR')) {
        const opt = document.createElement('option');
        opt.value = u.email;
        opt.textContent = `${u.full_name}${u.username ? ` (@${u.username})` : ''} — ${u.role}`;
        specialUserSelect.append(opt);
      }
      if (prev) specialUserSelect.value = prev;
    }

    function renderSpecialPermissions() {
      const activeCount = state.specialPerms.filter(p => p.active).length;
      byId('countSpecialPerms').textContent = String(activeCount);
      specialTableBody.replaceChildren();

      if (!state.specialPerms.length) {
        specialTableBody.innerHTML = '<tr><td colspan="9" class="empty-cell">No hay permisos especiales por matrícula registrados.</td></tr>';
        return;
      }

      for (const p of state.specialPerms) {
        const tr = document.createElement('tr');
        const cells = [
          `N.° ${formatEnrollmentCode(p.enrollment_code)}`,
          p.authorized_name ? `${p.authorized_name} (${p.authorized_email})` : p.authorized_email,
          p.can_edit ? 'SÍ' : 'NO',
          p.can_cancel ? 'SÍ' : 'NO',
          p.granted_by_name || p.granted_by_email || '—',
          formatDateTimeEs(p.created_at),
          p.reason || '—',
        ];
        cells.forEach(txt => {
          const td = document.createElement('td');
          td.textContent = txt;
          tr.append(td);
        });

        const tdStatus = document.createElement('td');
        const badge = document.createElement('span');
        badge.className = `audit-status-pill ${p.active ? 'is-activa' : 'is-finalizada'}`;
        badge.textContent = p.active ? 'ACTIVO' : 'REVOCADO';
        tdStatus.append(badge);
        tr.append(tdStatus);

        const tdAct = document.createElement('td');
        tdAct.className = 'no-print audit-action-cell';
        if (p.active) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'btn-release-session';
          btn.textContent = 'Revocar';
          btn.addEventListener('click', () => revokeSpecialPerm(p));
          tdAct.append(btn);
        } else {
          tdAct.textContent = '—';
        }
        tr.append(tdAct);
        specialTableBody.append(tr);
      }
    }

    async function revokeSpecialPerm(perm) {
      if (state.mode === 'supabase' && state.supabase && perm.id) {
        await state.supabase
          .from('enrollment_permissions')
          .update({ active: false })
          .eq('id', perm.id);
      }
      const list = window.CLMAuth.readEnrollmentPermissions();
      const idx = list.findIndex(x => x.id === perm.id);
      if (idx >= 0) {
        list[idx].active = false;
        window.CLMAuth.writeEnrollmentPermissions(list);
      }
      window.CLMAuth.logAuditEvent({
        actor: state.actor,
        action: 'REVOCAR PERMISO MATRÍCULA',
        code: formatEnrollmentCode(perm.enrollment_code),
        detail: `Revocado permiso de ${perm.authorized_email}`,
      });
      await loadData();
    }

    byId('specialPermForm')?.addEventListener('submit', async e => {
      e.preventDefault();
      const code = formatEnrollmentCode(byId('spEnrollmentCode').value);
      const email = specialUserSelect.value.trim().toLowerCase();
      const canEdit = byId('spCanEdit').checked;
      const canCancel = byId('spCanCancel').checked;
      const reason = byId('spReason').value.trim();

      if (!code || !email) {
        showSpecialMsg('Indique el N.° de matrícula y el usuario autorizado.', 'err');
        return;
      }
      if (!canEdit && !canCancel) {
        showSpecialMsg('Seleccione al menos una acción permitida (Editar o Anular).', 'err');
        return;
      }

      const targetUser = state.users.find(u => String(u.email || '').toLowerCase() === email);
      const record = {
        id: (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : `ep-${Date.now()}`,
        enrollment_code: code,
        authorized_email: email,
        authorized_name: targetUser?.full_name || email,
        can_edit: canEdit,
        can_cancel: canCancel,
        granted_by_email: state.actor?.email || '',
        granted_by_name: state.actor?.full_name || '',
        reason,
        active: true,
        created_at: new Date().toISOString(),
      };

      if (state.mode === 'supabase' && state.supabase) {
        const { error } = await state.supabase.from('enrollment_permissions').insert({
          enrollment_code: code,
          authorized_user_id: targetUser?.id || null,
          authorized_email: email,
          can_edit: canEdit,
          can_cancel: canCancel,
          granted_by: state.actor?.id || null,
          reason,
          active: true,
        });
        if (error) {
          showSpecialMsg(`No se pudo registrar en Supabase: ${error.message}`, 'err');
          return;
        }
      }

      const list = window.CLMAuth.readEnrollmentPermissions();
      list.unshift(record);
      window.CLMAuth.writeEnrollmentPermissions(list);
      window.CLMAuth.logAuditEvent({
        actor: state.actor,
        action: 'OTORGAR PERMISO MATRÍCULA',
        code,
        detail: `${record.authorized_name} (${email}) · Editar: ${canEdit ? 'SÍ' : 'NO'} · Anular: ${canCancel ? 'SÍ' : 'NO'}${reason ? ` · ${reason}` : ''}`,
      });

      e.target.reset();
      byId('spCanEdit').checked = true;
      showSpecialMsg(`Permiso especial otorgado para Matrícula N.° ${code} a ${record.authorized_name}.`, 'ok');
      await loadData();
    });

    async function loadData() {
      if (state.mode !== 'supabase' || !state.supabase) {
        state.users = window.CLMAuth.readLocalUsers();
        state.overridesMap = window.CLMAuth.readUserPermissionsMap();
        state.specialPerms = window.CLMAuth.readEnrollmentPermissions();
        statusBadge.textContent = 'En tiempo real (Local)';
        populateSpecialUserSelect();
        renderUserPermissionCards();
        renderSpecialPermissions();
        return;
      }

      if (!statusBadge.textContent.includes('En tiempo real')) statusBadge.textContent = 'Sincronizando permisos…';
      let usersRes = await state.supabase
        .from('profiles')
        .select('id,email,username,full_name,role,active')
        .order('full_name');
      if (usersRes.error) {
        usersRes = await state.supabase
          .from('profiles')
          .select('id,email,full_name,role,active')
          .order('full_name');
      }
      state.users = usersRes.data || [];

      const [upRes, epRes] = await Promise.all([
        state.supabase.from('user_permissions').select('*'),
        state.supabase.from('enrollment_permissions').select('*').order('created_at', { ascending: false }).limit(200),
      ]);

      if (!upRes.error && Array.isArray(upRes.data)) {
        const syncedMap = {};
        for (const row of upRes.data) {
          const key = String(row.email || '').trim().toLowerCase();
          if (key) syncedMap[key] = row.permissions_json || { nav: row.allowed_modules };
        }
        window.CLMAuth.writeUserPermissionsMap(syncedMap);
        state.overridesMap = syncedMap;
      } else {
        state.overridesMap = window.CLMAuth.readUserPermissionsMap();
      }

      if (!epRes.error && Array.isArray(epRes.data)) {
        const userById = new Map(state.users.map(u => [u.id, u]));
        state.specialPerms = epRes.data.map(r => ({
          ...r,
          authorized_name: userById.get(r.authorized_user_id)?.full_name || r.authorized_email,
          granted_by_name: userById.get(r.granted_by)?.full_name || '',
        }));
      } else {
        state.specialPerms = window.CLMAuth.readEnrollmentPermissions();
      }

      statusBadge.textContent = 'En tiempo real (Supabase)';
      populateSpecialUserSelect();
      renderUserPermissionCards();
      renderSpecialPermissions();
    }

    searchInput?.addEventListener('input', renderUserPermissionCards);
    roleFilter?.addEventListener('change', renderUserPermissionCards);
    byId('btnRefreshPerms')?.addEventListener('click', loadData);

    byId('logoutButton')?.addEventListener('click', async () => {
      if (state.mode === 'supabase' && state.supabase) {
        await state.supabase.auth.signOut();
      } else {
        window.CLMAuth?.clearLocalSession();
      }
      window.location.replace('login.html');
    });

    function applyActor(profile) {
      state.actor = profile;
      const perms = window.CLMAuth.getPermissionsForUser(profile);
      nameEl.textContent = profile.full_name;
      roleEl.textContent = profile.role;
      avatarEl.textContent = window.CLMAuth.getInitials(profile.full_name);

      const allowed = new Set(perms.nav || []);
      document.querySelectorAll('[data-module]').forEach(el => {
        el.hidden = !allowed.has(el.getAttribute('data-module'));
      });
    }

    bootFn = async function bootPerms() {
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

        const perms = window.CLMAuth?.getPermissionsForUser(profile);
        if (error || !profile?.active || !perms?.manageUsers) {
          window.location.replace('index.html');
          return;
        }

        applyActor(profile);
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

      const perms = window.CLMAuth.getPermissionsForUser(activeLocal);
      if (!perms.manageUsers) {
        window.location.replace('index.html');
        return;
      }

      applyActor(activeLocal);
      await loadData();
    };

    bootFn();
  }

  window.__CLM_BOOT_PERMS__ = () => {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initPermsPage, { once: true });
    } else {
      initPermsPage();
      if (bootFn) bootFn();
    }
  };

  const fallbackInitPerms = () => {
    if (!window.__CLM_SUPABASE_BRIDGE__) initPermsPage();
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => queueMicrotask(fallbackInitPerms), { once: true });
  } else {
    queueMicrotask(fallbackInitPerms);
  }
})();

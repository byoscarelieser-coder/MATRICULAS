// ============================================================================
// MATRÍCULAS CLM 2027 — ADMINISTRACIÓN DE USUARIOS (MATRIZ DE ROLES ESTRICTA)
// Exige sesión iniciada desde login.html (SUPERADMINISTRADOR o ADMINISTRADOR).
// Eliminar es control exclusivo de SUPERADMINISTRADOR.
// ============================================================================
(function () {
  if (window.__CLM_USERS_CORE_LOADED__) return;
  window.__CLM_USERS_CORE_LOADED__ = true;

  let uiInitialized = false;
  let bootedMode = null;
  let bootSessionFn = null;

  function initUsersPage() {
    if (uiInitialized) return;
    uiInitialized = true;

    const byId = id => document.getElementById(id);
    const tbody = byId('usersTableBody');
    if (!tbody) return;

    const status = byId('usersConnectionStatus');
    const search = byId('userSearch');
    const roleFilter = byId('roleFilter');
    const statusFilter = byId('statusFilter');

    const createModal = byId('createUserModal');
    const openCreateBtn = byId('openCreateUserModal');
    const closeCreateBtn = byId('closeCreateUserModal');
    const cancelCreateBtn = byId('cancelCreateUser');
    const createUserForm = byId('createUserForm');
    const createUserMessage = byId('createUserMessage');
    const newUserRoleSelect = byId('newUserRole');

    const passwordModal = byId('passwordModal');
    const passwordResetForm = byId('passwordResetForm');
    const closePasswordBtn = byId('closePasswordModal');
    const cancelPasswordBtn = byId('cancelPasswordModal');
    const confirmPasswordResetBtn = byId('confirmPasswordReset');
    const passwordUserName = byId('passwordUserName');
    const passwordUsername = byId('passwordUsername');
    const passwordMessage = byId('passwordMessage');
    const resetNewPasswordInput = byId('resetNewPassword');
    const resetNewPasswordConfirmInput = byId('resetNewPasswordConfirm');

    const deleteModal = byId('deleteUserModal');
    const closeDeleteBtn = byId('closeDeleteUserModal');
    const cancelDeleteBtn = byId('cancelDeleteUserModal');
    const confirmDeleteBtn = byId('confirmDeleteUser');
    const deleteUserName = byId('deleteUserName');
    const deleteUserEmail = byId('deleteUserEmail');
    const deleteUserMessage = byId('deleteUserMessage');

    const state = {
      mode: 'local', // 'supabase' | 'local'
      supabase: null,
      actor: null,
      users: [],
      selectedResetUser: null,
      selectedDeleteUser: null,
    };

    const showMessage = (element, text, kind = 'warning') => {
      if (!element) return;
      element.textContent = text;
      element.className = `form-message ${kind}`;
      element.hidden = false;
    };

    const hideMessage = element => {
      if (!element) return;
      element.textContent = '';
      element.className = 'form-message';
      element.hidden = true;
    };

    const textCell = (row, text) => {
      const cell = document.createElement('td');
      cell.textContent = text;
      row.append(cell);
      return cell;
    };

    function formatDateTimeEs(iso) {
      if (!iso) return 'Sin accesos aún';
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return 'Sin accesos aún';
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

    function syncCreateRoleOptions() {
      if (!newUserRoleSelect || !state.actor || !window.CLMAuth) return;
      const perms = window.CLMAuth.getPermissions(state.actor);
      const allowedRoles = perms.assignRoles || [];
      newUserRoleSelect.replaceChildren();
      const placeholder = document.createElement('option');
      placeholder.value = '';
      placeholder.textContent = 'Seleccionar rol';
      newUserRoleSelect.append(placeholder);

      const labels = {
        SUPERADMINISTRADOR: 'Superadministrador',
        ADMINISTRADOR: 'Administrador',
        COLABORADOR: 'Colaborador',
        AUDITOR: 'Auditor',
      };
      for (const role of allowedRoles) {
        const opt = document.createElement('option');
        opt.value = role;
        opt.textContent = labels[role] || role;
        newUserRoleSelect.append(opt);
      }
    }

    // ========================================================================
    // MODALES
    // ========================================================================
    function openCreateModal() {
      createUserForm.reset();
      syncCreateRoleOptions();
      hideMessage(createUserMessage);
      createModal.hidden = false;
      createModal.setAttribute('aria-hidden', 'false');
      byId('newUserFullName')?.focus();
    }

    function closeCreateModal() {
      createModal.hidden = true;
      createModal.setAttribute('aria-hidden', 'true');
    }

    function openPasswordModal(user) {
      state.selectedResetUser = user || null;
      passwordUserName.textContent = user?.full_name || '—';
      passwordUsername.textContent = user?.email || '—';
      passwordResetForm?.reset();
      hideMessage(passwordMessage);
      confirmPasswordResetBtn.disabled = !user?.email;
      passwordModal.hidden = false;
      passwordModal.setAttribute('aria-hidden', 'false');
      resetNewPasswordInput?.focus();
    }

    function closePasswordModal() {
      passwordModal.hidden = true;
      passwordModal.setAttribute('aria-hidden', 'true');
      state.selectedResetUser = null;
      hideMessage(passwordMessage);
    }

    function openDeleteModal(user) {
      if (!window.CLMAuth?.canDeleteTargetUser(state.actor, user)) return;
      state.selectedDeleteUser = user || null;
      deleteUserName.textContent = user?.full_name || '—';
      deleteUserEmail.textContent = user?.email || '—';
      hideMessage(deleteUserMessage);
      confirmDeleteBtn.disabled = !user;
      deleteModal.hidden = false;
      deleteModal.setAttribute('aria-hidden', 'false');
    }

    function closeDeleteModal() {
      deleteModal.hidden = true;
      deleteModal.setAttribute('aria-hidden', 'true');
      state.selectedDeleteUser = null;
      hideMessage(deleteUserMessage);
    }

    openCreateBtn?.addEventListener('click', openCreateModal);
    closeCreateBtn?.addEventListener('click', closeCreateModal);
    cancelCreateBtn?.addEventListener('click', closeCreateModal);
    createModal?.addEventListener('click', event => {
      if (event.target === createModal) closeCreateModal();
    });

    closePasswordBtn?.addEventListener('click', closePasswordModal);
    cancelPasswordBtn?.addEventListener('click', closePasswordModal);
    passwordModal?.addEventListener('click', event => {
      if (event.target === passwordModal) closePasswordModal();
    });

    closeDeleteBtn?.addEventListener('click', closeDeleteModal);
    cancelDeleteBtn?.addEventListener('click', closeDeleteModal);
    deleteModal?.addEventListener('click', event => {
      if (event.target === deleteModal) closeDeleteModal();
    });

    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      if (!deleteModal.hidden) closeDeleteModal();
      if (!passwordModal.hidden) closePasswordModal();
      if (!createModal.hidden) closeCreateModal();
    });

    // Botones mostrar / ocultar contraseña en modales
    document.querySelectorAll('.toggle-pass-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const targetId = btn.getAttribute('data-toggle-target');
        const input = targetId ? byId(targetId) : null;
        if (!input) return;
        const isPassword = input.type === 'password';
        input.type = isPassword ? 'text' : 'password';
        btn.textContent = isPassword ? '🙈' : '👁';
      });
    });

    // CAMBIAR CONTRASEÑA (GESTIÓN EXCLUSIVA DE ADMINISTRADOR / SUPERADMINISTRADOR)
    passwordResetForm?.addEventListener('submit', async event => {
      event.preventDefault();
      const targetUser = state.selectedResetUser;
      if (!targetUser || !targetUser.email) {
        showMessage(passwordMessage, 'Seleccione un usuario de la tabla para cambiar la contraseña.', 'warning');
        return;
      }

      if (state.actor.role !== 'SUPERADMINISTRADOR' && targetUser.role === 'SUPERADMINISTRADOR') {
        showMessage(passwordMessage, 'Un Administrador no puede modificar la contraseña de un Superadministrador.', 'error');
        return;
      }

      const newPassword = resetNewPasswordInput.value;
      const confirmPassword = resetNewPasswordConfirmInput.value;

      if (newPassword.length < 8) {
        showMessage(passwordMessage, 'La nueva contraseña debe tener al menos 8 caracteres.', 'error');
        return;
      }
      if (newPassword !== confirmPassword) {
        showMessage(passwordMessage, 'Las contraseñas no coinciden.', 'error');
        return;
      }

      if (state.mode !== 'supabase' || !state.supabase) {
        const idx = state.users.findIndex(u => u.id === targetUser.id);
        if (idx === -1) {
          showMessage(passwordMessage, 'No se encontró el usuario seleccionado.', 'error');
          return;
        }
        const hash = await window.CLMAuth.hashLocalPassword(targetUser.email, newPassword);
        state.users[idx].password_hash = hash;
        delete state.users[idx].password_hash_fallback;
        window.CLMAuth.writeLocalUsers(state.users);
        window.CLMAuth.logAuditEvent({
          actor: state.actor,
          action: 'CAMBIO DE CONTRASEÑA',
          detail: `Contraseña actualizada para ${targetUser.full_name} (${targetUser.email})`,
        });
        passwordResetForm.reset();
        showMessage(
          passwordMessage,
          `Contraseña actualizada correctamente para ${targetUser.full_name}. Ya puede iniciar sesión con la nueva contraseña.`,
          'success'
        );
        return;
      }

      confirmPasswordResetBtn.disabled = true;
      showMessage(passwordMessage, 'Actualizando contraseña en el servidor…', 'warning');

      const { data: fnData, error } = await state.supabase.functions.invoke('admin-reset-password', {
        body: { userId: targetUser.id, email: targetUser.email, password: newPassword },
      });
      confirmPasswordResetBtn.disabled = false;

      if (error || fnData?.error) {
        let detail = fnData?.error || error?.message || '';
        try { const bodyErr = await error?.context?.json?.(); if (bodyErr?.error) detail = bodyErr.error; } catch {}
        showMessage(
          passwordMessage,
          detail ? `No se pudo actualizar la contraseña: ${detail}` : 'No se pudo actualizar la contraseña. Verifique la conexión con Supabase.',
          'error'
        );
        return;
      }

      passwordResetForm.reset();
      showMessage(passwordMessage, `Contraseña actualizada correctamente para ${targetUser.full_name}.`, 'success');
    });

    // ELIMINAR USUARIO (CONTROL EXCLUSIVO DE SUPERADMINISTRADOR)
    confirmDeleteBtn?.addEventListener('click', async () => {
      const targetUser = state.selectedDeleteUser;
      if (!targetUser || !window.CLMAuth?.canDeleteTargetUser(state.actor, targetUser)) {
        showMessage(deleteUserMessage, 'Operación denegada. Solo SUPERADMINISTRADOR puede eliminar cuentas no protegidas.', 'error');
        return;
      }

      if (state.mode !== 'supabase' || !state.supabase) {
        state.users = state.users.filter(u => u.id !== targetUser.id);
        window.CLMAuth.writeLocalUsers(state.users);
        window.CLMAuth.logAuditEvent({
          actor: state.actor,
          action: 'ELIMINAR USUARIO',
          detail: `Eliminó la cuenta de ${targetUser.full_name} (${targetUser.email})`,
        });
        render();
        closeDeleteModal();
        return;
      }

      confirmDeleteBtn.disabled = true;
      showMessage(deleteUserMessage, 'Eliminando cuenta de usuario…', 'warning');

      const { data: fnData, error } = await state.supabase.functions.invoke('admin-delete-user', {
        body: { userId: targetUser.id, email: targetUser.email },
      });
      confirmDeleteBtn.disabled = false;

      if (error || fnData?.error) {
        let detail = fnData?.error || error?.message || '';
        try { const bodyErr = await error?.context?.json?.(); if (bodyErr?.error) detail = bodyErr.error; } catch {}
        showMessage(
          deleteUserMessage,
          detail || 'No se pudo eliminar desde el servidor (si el usuario posee historial, use "Desactivar").',
          'error'
        );
        return;
      }

      closeDeleteModal();
      await loadUsers();
    });

    // AUTOSUGERENCIA DE NOMBRE DE USUARIO (EJ. "Ana Murillo" → "amurillo")
    const fullNameInput = byId('newUserFullName');
    const usernameInput = byId('newUserUsername');
    let usernameManuallyEdited = false;

    fullNameInput?.addEventListener('input', () => {
      if (usernameManuallyEdited || !usernameInput) return;
      usernameInput.value = window.CLMAuth?.suggestUsername(fullNameInput.value) || '';
    });

    usernameInput?.addEventListener('input', () => {
      usernameManuallyEdited = usernameInput.value.trim().length > 0;
      const clean = window.CLMAuth?.normalizeUsername(usernameInput.value) || '';
      if (usernameInput.value !== clean) usernameInput.value = clean;
    });

    // CREAR USUARIO (CON USUARIO CORTO + CONTRASEÑA ASIGNADA POR ADMIN / SUPERADMIN)
    createUserForm?.addEventListener('submit', async event => {
      event.preventDefault();
      const fullName = byId('newUserFullName').value.trim();
      const rawUsername = usernameInput?.value || window.CLMAuth?.suggestUsername(fullName) || '';
      const username = window.CLMAuth?.normalizeUsername(rawUsername) || '';
      const email = byId('newUserEmail').value.trim().toLowerCase();
      const role = newUserRoleSelect.value;
      const password = byId('newUserPassword').value;
      const passwordConfirm = byId('newUserPasswordConfirm').value;

      if (!fullName || !username || !email || !role || !password) {
        showMessage(createUserMessage, 'Complete todos los campos requeridos (incluido el nombre de usuario).', 'error');
        return;
      }
      if (username.length < 3 || username.length > 32) {
        showMessage(createUserMessage, 'El nombre de usuario debe tener entre 3 y 32 caracteres (sin espacios ni acentos).', 'error');
        return;
      }
      if (password.length < 8) {
        showMessage(createUserMessage, 'La contraseña debe tener al menos 8 caracteres.', 'error');
        return;
      }
      if (password !== passwordConfirm) {
        showMessage(createUserMessage, 'Las contraseñas no coinciden.', 'error');
        return;
      }

      const perms = window.CLMAuth.getPermissions(state.actor);
      if (!perms.assignRoles.includes(role)) {
        showMessage(createUserMessage, `Su rol (${state.actor?.role}) no está autorizado para asignar ${role}.`, 'error');
        return;
      }

      const button = byId('saveNewUser');

      if (state.mode !== 'supabase' || !state.supabase) {
        if (state.users.some(u => String(u.email || '').toLowerCase() === email)) {
          showMessage(createUserMessage, 'Ya existe un usuario registrado con ese correo electrónico.', 'error');
          return;
        }
        if (state.users.some(u => window.CLMAuth.normalizeUsername(u.username) === username)) {
          showMessage(createUserMessage, `El usuario "@${username}" ya está en uso. Elija otro nombre de usuario.`, 'error');
          return;
        }
        const passwordHash = await window.CLMAuth.hashLocalPassword(email, password);
        const newUser = {
          id: (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : `local-u-${Date.now()}`,
          full_name: fullName,
          username,
          email,
          role,
          active: true,
          password_hash: passwordHash,
          created_at: new Date().toISOString(),
        };
        state.users.push(newUser);
        state.users.sort((a, b) => a.full_name.localeCompare(b.full_name, 'es'));
        window.CLMAuth.writeLocalUsers(state.users);
        window.CLMAuth.logAuditEvent({
          actor: state.actor,
          action: 'CREAR USUARIO',
          detail: `${fullName} (@${username} · ${email}) — Rol: ${role}`,
        });
        render();
        showMessage(createUserMessage, `Usuario ${fullName} (@${username}) creado con rol ${role}. Ya puede iniciar sesión con su usuario o correo.`, 'success');
        createUserForm.reset();
        usernameManuallyEdited = false;
        return;
      }

      button.disabled = true;
      showMessage(createUserMessage, 'Creando usuario en Supabase…', 'warning');
      const { data: fnData, error } = await state.supabase.functions.invoke('admin-create-user', {
        body: { fullName, username, email, role, password },
      });
      button.disabled = false;

      if (error || fnData?.error) {
        let detail = fnData?.error || error?.message || '';
        try { const bodyErr = await error?.context?.json?.(); if (bodyErr?.error) detail = bodyErr.error; } catch {}
        showMessage(
          createUserMessage,
          detail ? `No se pudo crear la cuenta: ${detail}` : 'No se pudo crear la cuenta. Verifique que el usuario y correo no estén duplicados.',
          'error'
        );
        return;
      }

      showMessage(createUserMessage, `Usuario ${fullName} (@${username}) creado correctamente con la contraseña asignada.`, 'success');
      createUserForm.reset();
      usernameManuallyEdited = false;
      await loadUsers();
    });

    // ========================================================================
    // RENDERIZADO DE TABLA Y PERMISOS POR FILA
    // ========================================================================
    function render() {
      const auth = window.CLMAuth;
      const actorPerms = auth.getPermissions(state.actor);
      const term = search.value.trim().toLowerCase();
      const selectedRole = roleFilter.value;
      const selectedActive = statusFilter.value;

      const visible = state.users.filter(user => {
        const matchesText = `${user.full_name} ${user.username || ''} ${user.email}`.toLowerCase().includes(term);
        return (
          matchesText &&
          (!selectedRole || user.role === selectedRole) &&
          (selectedActive === '' || String(user.active) === selectedActive)
        );
      });

      tbody.replaceChildren();
      if (!visible.length) {
        const row = document.createElement('tr');
        const cell = document.createElement('td');
        cell.colSpan = 6;
        cell.className = 'empty-state';
        cell.textContent = state.users.length
          ? 'No hay usuarios que coincidan con los filtros.'
          : 'No hay perfiles institucionales registrados.';
        row.append(cell);
        tbody.append(row);
      }

      for (const user of visible) {
        const canModify = auth.canModifyTargetUser(state.actor, user);
        const canDelete = auth.canDeleteTargetUser(state.actor, user);

        const row = document.createElement('tr');
        row.dataset.userRow = '';
        row.dataset.role = user.role;
        row.dataset.status = String(user.active);

        const nameCell = textCell(row, '');
        const nameStrong = document.createElement('strong');
        nameStrong.style.display = 'block';
        nameStrong.textContent = user.full_name;
        nameCell.append(nameStrong);
        if (user.username) {
          const handleSpan = document.createElement('span');
          handleSpan.className = 'user-handle-chip';
          handleSpan.textContent = `@${user.username}`;
          nameCell.append(handleSpan);
        }
        textCell(row, user.email);

        const roleCell = textCell(row, '');
        const roleBadge = document.createElement('span');
        roleBadge.className = `role-pill${user.role === 'SUPERADMINISTRADOR' ? ' role-super' : ''}`;
        roleBadge.textContent = user.role;
        roleCell.append(roleBadge);

        const statusCell = textCell(row, '');
        const statusBadge = document.createElement('span');
        statusBadge.className = `status-pill ${user.active ? 'is-active' : 'is-inactive'}`;
        statusBadge.textContent = user.active ? 'Activo' : 'Inactivo';
        statusCell.append(statusBadge);

        const lastAccessCell = textCell(row, formatDateTimeEs(user.last_sign_in_at));
        lastAccessCell.style.whiteSpace = 'nowrap';

        const actions = textCell(row, '');
        const stack = document.createElement('div');
        stack.className = 'actions-stack';

        const roleRow = document.createElement('div');
        roleRow.className = 'actions-role-row';

        const roleSelect = document.createElement('select');
        roleSelect.className = 'table-role-select';
        roleSelect.setAttribute('aria-label', `Cambiar rol de ${user.full_name}`);

        const selectableRoles = actorPerms.assignRoles.includes(user.role)
          ? actorPerms.assignRoles
          : [user.role, ...actorPerms.assignRoles];

        for (const role of selectableRoles) {
          const option = document.createElement('option');
          option.value = role;
          option.textContent = role;
          option.selected = role === user.role;
          roleSelect.append(option);
        }

        roleSelect.disabled = !canModify;

        const saveRole = document.createElement('button');
        saveRole.type = 'button';
        saveRole.className = 'table-action-btn table-action-save';
        saveRole.textContent = '✓ Guardar rol';
        saveRole.disabled = !canModify;
        saveRole.addEventListener('click', async () => {
          const nextRole = roleSelect.value;
          if (!canModify || !actorPerms.assignRoles.includes(nextRole)) {
            alert('No tiene autorización para asignar este rol.');
            return;
          }
          if (state.mode !== 'supabase' || !state.supabase) {
            const prevRole = user.role;
            user.role = nextRole;
            roleBadge.textContent = user.role;
            auth.writeLocalUsers(state.users);
            auth.logAuditEvent({
              actor: state.actor,
              action: 'CAMBIAR ROL',
              detail: `${user.full_name} (${user.email}): ${prevRole} → ${nextRole}`,
            });
            render();
            return;
          }
          saveRole.disabled = true;
          const { error } = await state.supabase.from('profiles').update({ role: nextRole }).eq('id', user.id);
          if (error) alert('No se pudo cambiar el rol. La base de datos rechazó la operación.');
          else {
            user.role = nextRole;
            roleBadge.textContent = user.role;
            render();
          }
          saveRole.disabled = false;
        });

        roleRow.append(roleSelect, saveRole);

        const btnRow = document.createElement('div');
        btnRow.className = 'actions-btn-row';

        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.className = `table-action-btn ${user.active ? 'table-action-warn' : 'table-action-success'}`;
        toggle.textContent = user.active ? '⏸ Desactivar' : '▶ Activar';
        toggle.disabled = !canModify;
        toggle.addEventListener('click', async () => {
          if (!canModify) return;
          if (state.mode !== 'supabase' || !state.supabase) {
            user.active = !user.active;
            auth.writeLocalUsers(state.users);
            auth.logAuditEvent({
              actor: state.actor,
              action: user.active ? 'ACTIVAR USUARIO' : 'DESACTIVAR USUARIO',
              detail: `${user.full_name} (${user.email})`,
            });
            render();
            return;
          }
          toggle.disabled = true;
          const { error } = await state.supabase.from('profiles').update({ active: !user.active }).eq('id', user.id);
          if (error) alert('No se pudo cambiar el estado. La base de datos rechazó la operación.');
          else {
            user.active = !user.active;
            render();
          }
          toggle.disabled = false;
        });

        const reset = document.createElement('button');
        reset.type = 'button';
        reset.className = 'table-action-btn table-action-reset';
        reset.textContent = '🔑 Contraseña';
        reset.disabled = state.actor.role !== 'SUPERADMINISTRADOR' && user.role === 'SUPERADMINISTRADOR';
        reset.addEventListener('click', () => openPasswordModal(user));

        btnRow.append(toggle, reset);

        // Botón Eliminar EXCLUSIVO para SUPERADMINISTRADOR
        if (actorPerms.deleteData) {
          const delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'table-action-btn table-action-danger';
          delBtn.textContent = '🗑 Eliminar';
          delBtn.disabled = !canDelete;
          delBtn.addEventListener('click', () => openDeleteModal(user));
          btnRow.append(delBtn);
        }

        stack.append(roleRow, btnRow);
        actions.append(stack);
        tbody.append(row);
      }

      byId('usersCount').textContent = `${visible.length} de ${state.users.length} usuarios`;
      byId('totalUsers').textContent = String(state.users.length);
      byId('activeUsers').textContent = String(state.users.filter(u => u.active).length);
      byId('inactiveUsers').textContent = String(state.users.filter(u => !u.active).length);
      byId('adminUsers').textContent = String(
        state.users.filter(u => ['ADMINISTRADOR', 'SUPERADMINISTRADOR'].includes(u.role)).length
      );
      updateOnlineUsersCard(window.__CLM_ONLINE_USERS__ || []);
    }

    function updateOnlineUsersCard(onlineList) {
      const countEl = byId('onlineUsers');
      const detailEl = byId('onlineUsersDetail');
      if (!countEl) return;
      const list = Array.isArray(onlineList) ? onlineList : [];
      const count = list.length;
      countEl.textContent = String(count);
      if (detailEl) {
        if (!count) {
          detailEl.textContent = state.mode === 'supabase' ? 'En tiempo real (Supabase)' : 'Sesión local activa';
        } else {
          const names = list.slice(0, 2).map(u => String(u.full_name || u.email).split(' ')[0]);
          const extra = count > 2 ? ` +${count - 2}` : '';
          detailEl.textContent = `En línea: ${names.join(', ')}${extra}`;
          detailEl.title = list.map(u => `${u.full_name} (${u.page || 'sistema'})`).join(' · ');
        }
      }
    }

    window.addEventListener('clm-presence-sync', e => {
      updateOnlineUsersCard(e.detail || []);
    });

    async function loadUsers() {
      if (state.mode !== 'supabase' || !state.supabase) {
        state.users = window.CLMAuth.readLocalUsers();
        status.textContent = 'Sesión local verificada';
        render();
        return;
      }
      status.textContent = 'Consultando Supabase…';
      let res = await state.supabase
        .from('profiles')
        .select('id,email,username,full_name,role,active,created_at,last_sign_in_at')
        .order('full_name');
      if (res.error) {
        res = await state.supabase
          .from('profiles')
          .select('id,email,full_name,role,active,created_at')
          .order('full_name');
      }
      if (res.error) {
        status.textContent = 'Error de acceso a perfiles';
        tbody.replaceChildren();
        return;
      }
      state.users = res.data ?? [];
      status.textContent = 'Conectado a Supabase';
      render();
    }

    search?.addEventListener('input', render);
    roleFilter?.addEventListener('change', render);
    statusFilter?.addEventListener('change', render);

    byId('logoutButton')?.addEventListener('click', async () => {
      if (state.mode === 'supabase' && state.supabase) {
        await state.supabase.auth.signOut();
      } else {
        window.CLMAuth?.clearLocalSession();
      }
      window.location.replace('login.html');
    });

    closeCreateModal();
    closePasswordModal();
    closeDeleteModal();

    function applyActorHeader(actor) {
      state.actor = actor;
      byId('userManagerName').textContent = `${actor.full_name} (${actor.role})`;
      const avatar = document.querySelector('.user-avatar');
      if (avatar && window.CLMAuth) {
        avatar.textContent = window.CLMAuth.getInitials(actor.full_name);
      }
      syncCreateRoleOptions();
    }

    bootSessionFn = async function bootSession() {
      const bridge = window.__CLM_SUPABASE_BRIDGE__;

      if (bridge && bridge.isSupabaseConfigured && bridge.supabase) {
        if (bootedMode === 'supabase') return;
        bootedMode = 'supabase';
        state.mode = 'supabase';
        state.supabase = bridge.supabase;

        const session = await bridge.requireSession();
        if (!session) return;

        const { data: actor, error: actorError } = await state.supabase
          .from('profiles')
          .select('id,email,full_name,role,active')
          .eq('id', session.user.id)
          .maybeSingle();

        if (actor?.active) {
          await window.CLMAuth?.syncUserPermissionsFromSupabase?.(state.supabase, actor);
        }
        const perms = window.CLMAuth?.getPermissions(actor);
        if (actorError || !actor?.active || !perms?.manageUsers || !perms?.nav?.includes('usuarios')) {
          window.location.replace('index.html');
          return;
        }

        applyActorHeader(actor);
        await loadUsers();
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
      if (!perms.manageUsers || !perms.nav?.includes('usuarios')) {
        window.location.replace('index.html');
        return;
      }

      applyActorHeader(activeLocal);
      await loadUsers();
    };

    bootSessionFn();
  }

  window.__CLM_BOOT_USERS__ = () => {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initUsersPage, { once: true });
    } else {
      initUsersPage();
      if (bootSessionFn) bootSessionFn();
    }
  };

  const fallbackInitUsers = () => {
    if (!window.__CLM_SUPABASE_BRIDGE__) initUsersPage();
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => queueMicrotask(fallbackInitUsers), { once: true });
  } else {
    queueMicrotask(fallbackInitUsers);
  }
})();

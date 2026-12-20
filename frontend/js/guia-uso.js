(function () {
  function initGuide() {
    const auth = window.CLMAuth;
    if (!auth) return;
    const user = auth.readLocalSession();
    if (!user) {
      window.location.replace('login.html');
      return;
    }
    const permissions = auth.getPermissionsForUser(user);
    document.querySelectorAll('[data-module]').forEach(link => {
      const allowed = permissions?.nav?.includes(link.dataset.module);
      link.hidden = !allowed;
    });
    const name = document.getElementById('reportUserName');
    const role = document.getElementById('reportUserRole');
    const avatar = document.getElementById('reportUserAvatar');
    if (name) name.textContent = user.full_name || user.email;
    if (role) role.textContent = permissions?.label || user.role || 'Cuenta institucional';
    if (avatar) avatar.textContent = auth.getInitials(user.full_name || user.email);
    document.getElementById('logoutButton')?.addEventListener('click', () => {
      auth.clearLocalSession();
      window.location.replace('login.html');
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initGuide, { once: true });
  else initGuide();
})();

import { supabase } from './supabase.js';

document.addEventListener('DOMContentLoaded', async () => {
  const form = document.getElementById('recoveryForm');
  const message = document.getElementById('recoveryMessage');
  const button = document.getElementById('savePassword');
  const setMessage = (text, type = 'error') => {
    message.textContent = text; message.dataset.type = type; message.hidden = false;
  };
  if (!supabase) { setMessage('La conexión con Supabase no está configurada.', 'warning'); button.disabled = true; return; }
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) { setMessage('El enlace no es válido o ya venció. Solicite una nueva recuperación.', 'warning'); button.disabled = true; return; }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const password = document.getElementById('newPassword').value;
    if (password !== document.getElementById('confirmPassword').value) return setMessage('Las contraseñas no coinciden.');
    button.disabled = true;
    const { error } = await supabase.auth.updateUser({ password });
    button.disabled = false;
    if (error) setMessage('No se pudo actualizar la contraseña. Solicite un nuevo enlace.');
    else { setMessage('Contraseña actualizada. Ya puede iniciar sesión.', 'success'); form.reset(); }
  });
});

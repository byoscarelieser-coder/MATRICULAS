// ============================================================================
// MATRÍCULA CLM 2027 — MOVIMIENTO E INTERACTIVIDAD
// Solo agrega efectos visuales. No modifica datos, textos ni comportamiento.
// ============================================================================
(function () {
  if (window.__CLM_MOTION__) return;
  window.__CLM_MOTION__ = true;

  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const REVEAL_SELECTOR = [
    '.module-card',
    '.stat-card',
    '.guide-card',
    '.report-sheet',
    '.pre-section',
    '.pre-dashboard-block',
    '.enrollment-sector-card',
    '.enrollment-total-card',
    '.perm-user-card',
    '.official-sheet',
  ].join(',');

  const RIPPLE_SELECTOR = '.action-btn, .panel-btn, .pre-action, .logout-button, .btn-refresh, .btn-release-session, button[type="submit"]';

  const PULSE_SELECTOR = '.stat-card strong, .enrollment-sector-card header strong, .enrollment-total-card > strong, [data-live-value]';

  function stagger(root) {
    if (reduced) return;
    // Entrada escalonada por grupo de hermanos (máx. 12 pasos para que no se demore)
    const groups = new Map();
    root.querySelectorAll(REVEAL_SELECTOR).forEach(el => {
      if (el.dataset.clmRevealed) return;
      el.dataset.clmRevealed = '1';
      const parent = el.parentElement;
      const n = groups.get(parent) || 0;
      groups.set(parent, n + 1);
      el.style.setProperty('--clm-i', String(Math.min(n, 12)));
      el.classList.add('clm-reveal');
      el.addEventListener('animationend', () => el.classList.remove('clm-reveal'), { once: true });
    });
    root.querySelectorAll('.sidebar-nav .nav-link').forEach((el, i) => {
      el.style.setProperty('--clm-i', String(Math.min(i, 14)));
    });
  }

  function ripple(e) {
    if (reduced) return;
    const btn = e.target.closest(RIPPLE_SELECTOR);
    if (!btn || btn.disabled) return;
    const cs = getComputedStyle(btn);
    if (cs.position === 'static') btn.style.position = 'relative';
    btn.classList.add('clm-ripple-host');
    const rect = btn.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2.2;
    const span = document.createElement('span');
    span.className = 'clm-ripple';
    span.setAttribute('aria-hidden', 'true');
    span.style.width = span.style.height = `${size}px`;
    span.style.left = `${e.clientX - rect.left}px`;
    span.style.top = `${e.clientY - rect.top}px`;
    btn.appendChild(span);
    span.addEventListener('animationend', () => span.remove(), { once: true });
  }

  // Pulso cuando un indicador cambia en tiempo real (Supabase Realtime)
  const lastValues = new WeakMap();
  function watchValues(root) {
    root.querySelectorAll(PULSE_SELECTOR).forEach(el => {
      if (lastValues.has(el)) return;
      lastValues.set(el, el.textContent);
      new MutationObserver(() => {
        const prev = lastValues.get(el);
        const now = el.textContent;
        if (prev === now) return;
        lastValues.set(el, now);
        if (reduced) return;
        el.classList.remove('clm-value-pulse');
        void el.offsetWidth;
        el.classList.add('clm-value-pulse');
      }).observe(el, { childList: true, characterData: true, subtree: true });
    });
  }

  // Punto verde con latido cuando la conexión está activa
  function liveDot() {
    document.querySelectorAll('.connection-status, .conn-pill, #connectionPill').forEach(el => {
      const update = () => {
        const txt = (el.textContent || '').toLowerCase();
        const online = /conectad|tiempo real|en l[ií]nea|supabase/.test(txt) && !/conectando|sin conexi|local/.test(txt);
        const dot = el.querySelector('.clm-live-dot');
        if (online && !dot) {
          const d = document.createElement('span');
          d.className = 'clm-live-dot';
          d.setAttribute('aria-hidden', 'true');
          el.prepend(d);
        } else if (!online && dot) {
          dot.remove();
        }
      };
      update();
      if (!el.dataset.clmDotWatch) {
        el.dataset.clmDotWatch = '1';
        new MutationObserver(update).observe(el, { childList: true, characterData: true, subtree: true });
      }
    });
  }

  function init() {
    stagger(document);
    watchValues(document);
    liveDot();
    document.addEventListener('pointerdown', ripple, { passive: true });

    // Tarjetas y valores que se agregan después (datos cargados desde Supabase)
    let pending = false;
    new MutationObserver(() => {
      if (pending) return;
      pending = true;
      requestAnimationFrame(() => {
        pending = false;
        stagger(document);
        watchValues(document);
      });
    }).observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();

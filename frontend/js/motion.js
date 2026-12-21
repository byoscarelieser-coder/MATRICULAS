// ============================================================================
// MATRÍCULA CLM 2027 — MOVIMIENTO E INTERACTIVIDAD (INATEC EDITION)
// Solo agrega efectos visuales fluidos (orbes, spotlight, count-up, ripple).
// No modifica datos, textos ni comportamiento funcional.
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

  const RIPPLE_SELECTOR = '.action-btn, .panel-btn, .pre-action, .logout-button, .btn-refresh, .btn-release-session, .login-button, button[type="submit"], .nav-link';

  const PULSE_SELECTOR = '.stat-card strong, .enrollment-sector-card header strong, .enrollment-total-card > strong, [data-live-value]';

  // Orbes luminosos + parallax sutil con el mouse en el Login
  function enhanceLoginPanel() {
    if (reduced) return;
    const panel = document.querySelector('.brand-panel');
    if (!panel || panel.querySelector('.clm-login-orbs')) return;

    const orbs = document.createElement('div');
    orbs.className = 'clm-login-orbs';
    orbs.setAttribute('aria-hidden', 'true');
    orbs.innerHTML =
      '<span class="clm-login-orb is-cyan"></span>' +
      '<span class="clm-login-orb is-magenta"></span>' +
      '<span class="clm-login-orb is-green"></span>';
    panel.insertBefore(orbs, panel.querySelector('.brand-content'));

    const content = panel.querySelector('.brand-content');
    panel.addEventListener('pointermove', e => {
      const r = panel.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width - 0.5;
      const ny = (e.clientY - r.top) / r.height - 0.5;
      if (content) {
        content.style.transform = `translate3d(${(nx * -8).toFixed(1)}px, ${(ny * -6).toFixed(1)}px, 0)`;
        content.style.transition = 'transform 140ms ease-out';
      }
      orbs.style.transform = `translate3d(${(nx * 18).toFixed(1)}px, ${(ny * 14).toFixed(1)}px, 0)`;
      orbs.style.transition = 'transform 220ms ease-out';
    }, { passive: true });

    panel.addEventListener('pointerleave', () => {
      if (content) content.style.transform = '';
      orbs.style.transform = '';
    }, { passive: true });
  }

  // Luz interactiva (spotlight) siguiendo el cursor sobre tarjetas del panel
  function initCardSpotlight() {
    if (reduced) return;
    document.addEventListener('pointermove', e => {
      const card = e.target.closest?.('.module-card, .stat-card');
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - r.left}px`);
      card.style.setProperty('--my', `${e.clientY - r.top}px`);
    }, { passive: true });
  }

  function stagger(root) {
    if (reduced) return;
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
    root.querySelectorAll('.sidebar-nav .nav-link, .navigation .nav-link').forEach((el, i) => {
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

  // Conteo animado suave + pulso cuando un indicador cambia en tiempo real
  const lastValues = new WeakMap();
  const animating = new WeakSet();

  function animateNumber(el, targetNum, rawFinalText) {
    if (reduced || !Number.isFinite(targetNum) || targetNum <= 0) return;
    animating.add(el);
    const start = performance.now();
    const duration = Math.min(720, Math.max(320, 260 + Math.log10(targetNum + 1) * 140));
    const useLocale = /[.,]/.test(rawFinalText);
    const step = now => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      const val = Math.round(targetNum * eased);
      el.textContent = p >= 1 ? rawFinalText : (useLocale ? val.toLocaleString('es-ES') : String(val));
      if (p < 1) {
        requestAnimationFrame(step);
      } else {
        animating.delete(el);
        lastValues.set(el, rawFinalText);
      }
    };
    requestAnimationFrame(step);
  }

  function watchValues(root) {
    root.querySelectorAll(PULSE_SELECTOR).forEach(el => {
      if (lastValues.has(el)) return;
      lastValues.set(el, el.textContent);
      new MutationObserver(() => {
        if (animating.has(el)) return;
        const prev = lastValues.get(el);
        const now = (el.textContent || '').trim();
        if (prev === now) return;
        lastValues.set(el, now);
        if (reduced) return;

        el.classList.remove('clm-value-pulse');
        void el.offsetWidth;
        el.classList.add('clm-value-pulse');

        // Si pasó de "—" o "0" a un número real positivo, animar el conteo
        const cleanDigits = now.replace(/[.,\s]/g, '');
        if ((prev === '—' || prev === '0' || !prev) && /^\d+$/.test(cleanDigits)) {
          const num = Number(cleanDigits);
          if (num > 1) animateNumber(el, num, now);
        }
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
    enhanceLoginPanel();
    initCardSpotlight();
    stagger(document);
    watchValues(document);
    liveDot();
    document.addEventListener('pointerdown', ripple, { passive: true });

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

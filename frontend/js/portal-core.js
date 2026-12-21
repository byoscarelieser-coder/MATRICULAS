/**
 * Portal Web Institucional — Centro Cultural y Politécnico José Coronel Urtecho
 * «¡No Volverá el Pasado!»
 *
 * Configuración central de acceso:
 */
export const LOGIN_URL = 'login.html';

document.addEventListener('DOMContentLoaded', () => {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  // 1. Botón único de acceso: INICIAR SESIÓN
  const loginBtn = document.getElementById('btnPortalLogin');
  if (loginBtn) {
    if (LOGIN_URL && LOGIN_URL.trim()) {
      loginBtn.setAttribute('href', LOGIN_URL.trim());
    } else {
      loginBtn.setAttribute('href', '#');
      loginBtn.addEventListener('click', (e) => e.preventDefault());
    }
  }

  // 2. Barra de progreso de lectura + Parallax sutil
  const progressBar = document.getElementById('scrollProgress');
  const heroBg = document.getElementById('heroParallax');
  let ticking = false;

  const onScrollFrame = () => {
    const scrollTop = window.scrollY || 0;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    if (progressBar && docHeight > 0) {
      progressBar.style.width = `${Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)).toFixed(2)}%`;
    }
    if (heroBg && !prefersReducedMotion && scrollTop <= window.innerHeight) {
      heroBg.style.transform = `translate3d(0, ${(scrollTop * 0.14).toFixed(1)}px, 0)`;
    }
    ticking = false;
  };

  window.addEventListener('scroll', () => {
    if (!ticking) {
      window.requestAnimationFrame(onScrollFrame);
      ticking = true;
    }
  }, { passive: true });
  onScrollFrame();

  // 3. Reveal progresivo + conteo animado único
  const animateCounter = (el) => {
    const target = Number(el.dataset.count || 0);
    if (!target || el.dataset.counted === '1') return;
    el.dataset.counted = '1';
    if (prefersReducedMotion) {
      el.textContent = String(target);
      return;
    }
    const start = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - start) / 850);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = String(Math.max(1, Math.round(target * eased)));
      if (p < 1) requestAnimationFrame(step);
      else el.textContent = String(target);
    };
    requestAnimationFrame(step);
  };

  const revealEls = document.querySelectorAll('.reveal');
  const counterEls = document.querySelectorAll('[data-count]');

  if (prefersReducedMotion || !('IntersectionObserver' in window)) {
    revealEls.forEach((el) => el.classList.add('is-visible'));
    counterEls.forEach(animateCounter);
  } else {
    const revealObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            revealObs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -30px 0px' }
    );
    revealEls.forEach((el) => revealObs.observe(el));

    const counterObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            animateCounter(entry.target);
            counterObs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.3 }
    );
    counterEls.forEach((el) => counterObs.observe(el));
  }

  // 4. Tilt 3D suave en la tarjeta fotográfica del Hero
  if (finePointer && !prefersReducedMotion) {
    document.querySelectorAll('[data-tilt]').forEach((card) => {
      card.addEventListener('mousemove', (e) => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = `perspective(1000px) rotateX(${(-y * 4.5).toFixed(2)}deg) rotateY(${(x * 4.5).toFixed(2)}deg)`;
      });
      card.addEventListener('mouseleave', () => {
        card.style.transform = '';
      });
    });
  }

  // 5. Filtros y Lightbox interactivo
  const filterBtns = Array.from(document.querySelectorAll('.gallery-filter'));
  const galleryCards = Array.from(document.querySelectorAll('.gallery-card'));
  const lightbox = document.getElementById('portalLightbox');
  const lbImg = document.getElementById('lbImg');
  const lbTitle = document.getElementById('lbTitle');
  const lbCaption = document.getElementById('lbCaption');
  const lbClose = document.getElementById('lbClose');
  const lbPrev = document.getElementById('lbPrev');
  const lbNext = document.getElementById('lbNext');

  let visibleCards = galleryCards;
  let activeIdx = 0;

  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const category = btn.dataset.filter || 'todos';
      filterBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      galleryCards.forEach((card) => {
        card.classList.toggle('is-hidden', !(category === 'todos' || card.dataset.category === category));
      });
      visibleCards = galleryCards.filter((c) => !c.classList.contains('is-hidden'));
    });
  });

  function renderLightbox(index) {
    if (!visibleCards.length || !lbImg || !lbTitle || !lbCaption) return;
    activeIdx = (index + visibleCards.length) % visibleCards.length;
    const card = visibleCards[activeIdx];
    const img = card.querySelector('img');
    lbImg.src = img ? img.currentSrc || img.src : '';
    lbImg.alt = img ? img.alt : '';
    lbTitle.textContent = card.dataset.title || '';
    lbCaption.textContent = `${card.dataset.caption || ''} · Fuente: INATEC (${activeIdx + 1}/${visibleCards.length})`;
  }

  function openLightbox(card) {
    if (!lightbox) return;
    visibleCards = galleryCards.filter((c) => !c.classList.contains('is-hidden'));
    const idx = visibleCards.indexOf(card);
    renderLightbox(idx >= 0 ? idx : 0);
    lightbox.classList.add('is-open');
    lightbox.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    if (lbClose) lbClose.focus();
  }

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.classList.remove('is-open');
    lightbox.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  galleryCards.forEach((card) => card.addEventListener('click', () => openLightbox(card)));
  if (lbClose) lbClose.addEventListener('click', closeLightbox);
  if (lbPrev) lbPrev.addEventListener('click', () => renderLightbox(activeIdx - 1));
  if (lbNext) lbNext.addEventListener('click', () => renderLightbox(activeIdx + 1));
  if (lightbox) lightbox.addEventListener('click', (e) => { if (e.target === lightbox) closeLightbox(); });

  document.addEventListener('keydown', (e) => {
    if (!lightbox || !lightbox.classList.contains('is-open')) return;
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft') renderLightbox(activeIdx - 1);
    if (e.key === 'ArrowRight') renderLightbox(activeIdx + 1);
  });

  const yearEl = document.getElementById('portalYear');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
});

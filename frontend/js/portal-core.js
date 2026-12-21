/**
 * Portal Web Institucional — Centro Cultural y Politécnico José Coronel Urtecho
 * «¡No Volverá el Pasado!»
 *
 * Configuración central de acceso:
 * Modifique LOGIN_URL para apuntar a la ruta o dominio de inicio de sesión.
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
      loginBtn.addEventListener('click', (e) => {
        e.preventDefault();
        loginBtn.setAttribute('aria-disabled', 'true');
      });
    }
  }

  // 2. Carrusel cinematográfico automático en el fondo del Hero
  const heroSlides = Array.from(document.querySelectorAll('.hero__slide'));
  if (heroSlides.length > 1 && !prefersReducedMotion) {
    let slideIdx = 0;
    window.setInterval(() => {
      heroSlides[slideIdx].classList.remove('is-active');
      slideIdx = (slideIdx + 1) % heroSlides.length;
      heroSlides[slideIdx].classList.add('is-active');
    }, 6500);
  }

  // 3. Barra de progreso de lectura + Parallax moderado en portada
  const progressBar = document.getElementById('scrollProgress');
  const heroMedia = document.getElementById('heroParallax');
  let ticking = false;

  const onScrollFrame = () => {
    const scrollTop = window.scrollY || 0;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    if (progressBar && docHeight > 0) {
      const pct = Math.min(100, Math.max(0, (scrollTop / docHeight) * 100));
      progressBar.style.width = `${pct.toFixed(2)}%`;
    }
    if (heroMedia && !prefersReducedMotion && scrollTop <= window.innerHeight * 1.2) {
      const offset = scrollTop * 0.16;
      heroMedia.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0) scale(1.06)`;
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

  // 4. Animación progresiva (Reveal) + Conteo animado de indicadores verificados
  const animateCounter = (el) => {
    const target = Number(el.dataset.count || 0);
    if (!target || el.dataset.counted === '1') return;
    el.dataset.counted = '1';
    if (prefersReducedMotion) {
      el.textContent = String(target);
      return;
    }
    const duration = 950;
    const start = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - start) / duration);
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
      { threshold: 0.1, rootMargin: '0px 0px -36px 0px' }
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
      { threshold: 0.35 }
    );
    counterEls.forEach((el) => counterObs.observe(el));
  }

  // 5. Efecto 3D Tilt interactivo y Spotlight en tarjetas (solo escritorio)
  if (finePointer && !prefersReducedMotion) {
    document.querySelectorAll('[data-tilt]').forEach((card) => {
      card.addEventListener('mousemove', (e) => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = `perspective(1000px) rotateX(${(-y * 5).toFixed(2)}deg) rotateY(${(x * 5).toFixed(2)}deg) translateY(-4px)`;
      });
      card.addEventListener('mouseleave', () => {
        card.style.transform = '';
      });
    });

    document.querySelectorAll('.gallery-card').forEach((card) => {
      card.addEventListener('mousemove', (e) => {
        const r = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${e.clientX - r.left}px`);
        card.style.setProperty('--my', `${e.clientY - r.top}px`);
      });
    });
  }

  // 6. Filtros y Lightbox interactivo para la galería de infraestructura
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
        const match = category === 'todos' || card.dataset.category === category;
        card.classList.toggle('is-hidden', !match);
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
    lbCaption.textContent = `${card.dataset.caption || ''} · Fuente: Tecnológico Nacional (INATEC) (${activeIdx + 1}/${visibleCards.length})`;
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

  galleryCards.forEach((card) => {
    card.addEventListener('click', () => openLightbox(card));
  });

  if (lbClose) lbClose.addEventListener('click', closeLightbox);
  if (lbPrev) lbPrev.addEventListener('click', () => renderLightbox(activeIdx - 1));
  if (lbNext) lbNext.addEventListener('click', () => renderLightbox(activeIdx + 1));

  if (lightbox) {
    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox) closeLightbox();
    });
  }

  document.addEventListener('keydown', (e) => {
    if (!lightbox || !lightbox.classList.contains('is-open')) return;
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft') renderLightbox(activeIdx - 1);
    if (e.key === 'ArrowRight') renderLightbox(activeIdx + 1);
  });

  // 7. Año dinámico en el pie de página
  const yearEl = document.getElementById('portalYear');
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }
});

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

  // 2. Parallax moderado en portada (solo si el usuario permite movimiento)
  const heroMedia = document.getElementById('heroParallax');
  if (heroMedia && !prefersReducedMotion) {
    let ticking = false;
    const updateParallax = () => {
      const y = Math.min(window.scrollY, window.innerHeight);
      const offset = y * 0.16;
      heroMedia.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0) scale(1.06)`;
      ticking = false;
    };
    window.addEventListener('scroll', () => {
      if (!ticking) {
        window.requestAnimationFrame(updateParallax);
        ticking = true;
      }
    }, { passive: true });
  }

  // 3. Aparición progresiva de secciones y tarjetas
  const revealEls = document.querySelectorAll('.reveal');
  if (prefersReducedMotion || !('IntersectionObserver' in window)) {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  } else {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );
    revealEls.forEach((el) => observer.observe(el));
  }

  // 4. Filtros y Lightbox interactivo para la galería de infraestructura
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

  // 5. Año dinámico en el pie de página
  const yearEl = document.getElementById('portalYear');
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }
});

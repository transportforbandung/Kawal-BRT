/* =====================================================================
   KawalBRT — main.js
   Transport for Bandung
   ===================================================================== */

/* ── HTML include loader ─────────────────────────────────────────────
   Usage: <div data-include="header.html"></div>
   Fetches the file and replaces the placeholder element with its content.
   ===================================================================== */
async function loadIncludes() {
  const slots = document.querySelectorAll('[data-include]');
  await Promise.all([...slots].map(async slot => {
    const file = slot.getAttribute('data-include');
    try {
      const res = await fetch(file);
      if (!res.ok) throw new Error(`Could not load ${file}`);
      slot.outerHTML = await res.text();
    } catch (e) {
      console.warn(e);
    }
  }));
}

/* ── Navigation: hamburger + desktop dropdown ────────────────────────
   Called after includes are injected into the DOM.
   ===================================================================== */
function initNav() {

  /* ── Hamburger / mobile drawer ── */
  const hamburger = document.querySelector('.nav-hamburger');
  const mobileNav = document.querySelector('.nav-mobile');

  const closeMobileNav = () => {
    if (!hamburger || !mobileNav) return;
    mobileNav.classList.remove('open');
    hamburger.setAttribute('aria-expanded', false);
    hamburger.querySelector('.icon-menu').style.display = 'block';
    hamburger.querySelector('.icon-close').style.display = 'none';
    document.body.style.overflow = '';
  };

  if (hamburger && mobileNav) {
    hamburger.addEventListener('click', () => {
      const isOpen = mobileNav.classList.toggle('open');
      hamburger.setAttribute('aria-expanded', isOpen);
      hamburger.querySelector('.icon-menu').style.display  = isOpen ? 'none'  : 'block';
      hamburger.querySelector('.icon-close').style.display = isOpen ? 'block' : 'none';
      document.body.style.overflow = isOpen ? 'hidden' : '';
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth > 900) {
        closeMobileNav();
      }
    });
  }

  /* ── Mobile sub-section toggles ── */
  document.querySelectorAll('.nav-mobile-section-toggle').forEach(btn => {
    btn.addEventListener('click', () => {
      const sub = btn.nextElementSibling;
      const isOpen = sub.classList.toggle('open');
      btn.classList.toggle('open', isOpen);
      btn.setAttribute('aria-expanded', isOpen);
    });
  });

  /* Close the drawer after every mobile navigation, including same-page anchors. */
  document.querySelectorAll('.nav-mobile a').forEach(link => {
    link.addEventListener('click', (e) => {
      const href = link.getAttribute('href');
      if (!href) return;
      const url = new URL(href, location.href);
      const normalize = p => p.replace(/index\.html$/, '');
      // same origin and same normalized pathname → fragment navigation on same page
      if (url.origin === location.origin && normalize(url.pathname) === normalize(location.pathname)) {
        e.preventDefault();
        closeMobileNav();
        const id = url.hash.replace('#', '');
        if (id) {
          const target = document.getElementById(id) || document.querySelector(`[name="${id}"]`);
          if (target) {
            target.setAttribute('tabindex', '-1');
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            target.focus({ preventScroll: true });
          }
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        // update hash without reloading
        history.replaceState(null, '', url.hash || '#');
      } else {
        closeMobileNav();
      }
    });
  });

  /* ── Desktop dropdown ── */
  document.querySelectorAll('.nav-dropdown').forEach(dropdown => {
    const toggle = dropdown.querySelector('.nav-dropdown-toggle');
    const menu = dropdown.querySelector('.nav-dropdown-menu');

    toggle.addEventListener('click', e => {
      e.stopPropagation();
      const isOpen = dropdown.classList.toggle('open');
      toggle.setAttribute('aria-expanded', isOpen);
    });

    menu?.addEventListener('click', e => {
      const link = e.target.closest('a');
      if (link) {
        dropdown.classList.remove('open');
        toggle.setAttribute('aria-expanded', false);
      } else {
        e.stopPropagation();
      }
    });

    document.addEventListener('click', () => {
      dropdown.classList.remove('open');
      toggle.setAttribute('aria-expanded', false);
    });
  });
}

/* ── FAQ accordion ───────────────────────────────────────────────────
   Handles .faq-q click → toggles .faq-a visibility and ± chevron.
   Works on both index.html and any subpage that includes FAQ items.
   ===================================================================== */
function initFaq() {
  document.querySelectorAll('.faq-q').forEach(question => {
    question.addEventListener('click', () => {
      const answer  = question.nextElementSibling;
      const chevron = question.querySelector('.faq-chevron');
      const isOpen  = !answer.classList.contains('hidden');

      if (isOpen) {
        answer.classList.add('hidden');
        chevron.textContent = '+';
      } else {
        answer.classList.remove('hidden');
        chevron.textContent = '\u2212'; /* − */
      }
    });
  });
}

function initCarousels() {
  document.querySelectorAll('[data-carousel]').forEach(carousel => {
    const track = carousel.querySelector('[data-carousel-track]');
    const slides = [...carousel.querySelectorAll('[data-carousel-slide]')];
    const previous = carousel.querySelector('[data-carousel-prev]');
    const next = carousel.querySelector('[data-carousel-next]');
    const dots = [...carousel.querySelectorAll('[data-carousel-dot]')];
    const counter = carousel.querySelector('[data-carousel-counter]');
    const titleEl = carousel.querySelector('[data-carousel-title]');
    const zoomLink = carousel.querySelector('[data-carousel-zoom]');
    const linkedTable = carousel.id
      ? document.querySelector(`[data-carousel-table="${carousel.id}"]`)
      : null;
    const linkedRows = linkedTable
      ? [...linkedTable.querySelectorAll('[data-carousel-row]')]
      : [];

    if (!track || !slides.length || !previous || !next || dots.length !== slides.length) return;

    let activeIndex = 0;
    const updateControls = () => {
      previous.disabled = activeIndex === 0;
      next.disabled = activeIndex === slides.length - 1;
      dots.forEach((dot, index) => {
        if (index === activeIndex) {
          dot.setAttribute('aria-current', 'true');
        } else {
          dot.removeAttribute('aria-current');
        }
      });

      const activeSlide = slides[activeIndex];
      if (counter) {
        counter.textContent = `${activeIndex + 1} / ${slides.length}`;
      }
      if (titleEl && activeSlide) {
        const title = activeSlide.getAttribute('data-slide-title');
        if (title) titleEl.textContent = title;
      }
      if (zoomLink && activeSlide) {
        const fullUrl = activeSlide.getAttribute('data-slide-full');
        if (fullUrl) zoomLink.setAttribute('href', fullUrl);
      }
      if (linkedRows.length) {
        linkedRows.forEach(row => {
          const rowIndex = Number(row.getAttribute('data-carousel-row'));
          row.classList.toggle('is-active', rowIndex === activeIndex);
        });
      }
    };

    const showSlide = index => {
      activeIndex = Math.max(0, Math.min(index, slides.length - 1));
      track.scrollTo({ left: track.clientWidth * activeIndex, behavior: 'smooth' });
      updateControls();
    };

    previous.addEventListener('click', () => showSlide(activeIndex - 1));
    next.addEventListener('click', () => showSlide(activeIndex + 1));
    dots.forEach((dot, index) => {
      dot.addEventListener('click', () => showSlide(index));
    });

    if (linkedTable) {
      linkedTable.querySelectorAll('[data-carousel-jump]').forEach(btn => {
        btn.addEventListener('click', () => {
          const targetIndex = Number(btn.getAttribute('data-carousel-jump'));
          if (Number.isNaN(targetIndex)) return;
          showSlide(targetIndex);
          carousel.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
      });
    }

    track.addEventListener('keydown', event => {
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        showSlide(activeIndex - 1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        showSlide(activeIndex + 1);
      }
    });

    track.addEventListener('scroll', () => {
      if (!track.clientWidth) return;
      activeIndex = Math.min(
        slides.length - 1,
        Math.round(track.scrollLeft / track.clientWidth)
      );
      updateControls();
    }, { passive: true });

    updateControls();
  });
}

/* ── Long-form article reading progress & quick-nav ────────────────── */
function initArticleReadingUI() {
  const progressBar = document.querySelector('[data-article-progress]');
  const fab = document.querySelector('[data-article-fab]');
  const fabCurrent = document.querySelector('[data-article-current]');
  const sections = [...document.querySelectorAll('.article-section[id], [data-reading-section]')];
  const tocSection = document.getElementById('Daftar-Isi');

  if ((!progressBar && !fab) || !sections.length) return;

  const tocLabels = new Map();
  document.querySelectorAll('.toc-item[href^="#"]').forEach(link => {
    const id = link.getAttribute('href').slice(1);
    const num = link.querySelector('.toc-num')?.textContent.trim();
    const nameNode = link.querySelector('.toc-name')?.cloneNode(true);
    nameNode?.querySelectorAll('.toc-badge').forEach(badge => badge.remove());
    const name = nameNode?.textContent.trim();
    if (id && name) {
      tocLabels.set(id, num ? `${num} \u00B7 ${name}` : name);
    }
  });

  const updateReadingUI = () => {
    const scrollY = window.scrollY;
    const firstTop = sections[0].offsetTop;
    const lastSection = sections[sections.length - 1];
    const endPos = lastSection.offsetTop + lastSection.offsetHeight - window.innerHeight;
    const span = Math.max(1, endPos - firstTop);
    const pct = Math.max(0, Math.min(100, ((scrollY - firstTop) / span) * 100));

    if (progressBar) {
      progressBar.style.width = `${pct.toFixed(1)}%`;
    }

    if (fab) {
      const pastToc = tocSection
        ? tocSection.getBoundingClientRect().bottom < 80
        : scrollY > firstTop;
      fab.hidden = !pastToc;

      if (fabCurrent && pastToc) {
        let active = sections[0];
        for (const section of sections) {
          if (section.getBoundingClientRect().top <= 160) {
            active = section;
          }
        }
        const label =
          tocLabels.get(active.id) ||
          active.querySelector('.section-label')?.textContent.trim() ||
          active.querySelector('.section-title')?.textContent.trim() ||
          '';
        fabCurrent.textContent = label;
      }
    }
  };

  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      updateReadingUI();
      ticking = false;
    });
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  updateReadingUI();
}

/* ── Horizontal scroll indicator on wide article tables ────────────── */
function initScrollableTables() {
  const tables = [...document.querySelectorAll('.article-table')];
  if (!tables.length) return;

  const update = () => {
    tables.forEach(wrapper => {
      wrapper.classList.toggle('is-scrollable', wrapper.scrollWidth > wrapper.clientWidth + 2);
    });
  };

  window.addEventListener('resize', update, { passive: true });
  update();
}

/* ── Bootstrap ───────────────────────────────────────────────────────
   Load includes → wire nav, FAQ, carousels, and article helpers.
   ===================================================================== */
document.addEventListener('DOMContentLoaded', async () => {
  await loadIncludes();
  initNav();
  initFaq();
  initCarousels();
  initArticleReadingUI();
  initScrollableTables();
});
// Portfolio interactions: mobile menu, showcase tabs, work slider, reveal on scroll.
document.documentElement.classList.remove('no-js');

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// Mobile menu
const menuBtn = document.querySelector('.menu-btn');
const mobileMenu = document.getElementById('mobile-menu');
if (menuBtn && mobileMenu) {
  menuBtn.addEventListener('click', () => {
    const open = mobileMenu.classList.toggle('is-open');
    menuBtn.setAttribute('aria-expanded', String(open));
  });
  mobileMenu.addEventListener('click', (event) => {
    if (event.target.closest('a')) {
      mobileMenu.classList.remove('is-open');
      menuBtn.setAttribute('aria-expanded', 'false');
    }
  });
}

// Showcase tabs
const tabs = [...document.querySelectorAll('.tab')];
const panels = [...document.querySelectorAll('.panel')];
const pathLabel = document.getElementById('win-path');
const selectTab = (tab) => {
  tabs.forEach((t) => {
    const active = t === tab;
    t.classList.toggle('is-active', active);
    t.setAttribute('aria-selected', String(active));
    t.tabIndex = active ? 0 : -1;
  });
  panels.forEach((p) => p.classList.toggle('is-active', p.id === tab.getAttribute('aria-controls')));
  if (pathLabel) pathLabel.textContent = tab.dataset.path;
};
// Autoplay: cycles the tabs while the showcase is on screen; pauses on hover or focus, stops for good once a tab is chosen
const tablist = document.querySelector('.tabs');
const showcase = tablist && tablist.closest('.showcase');
const stopAutoplay = () => tablist && tablist.classList.remove('is-auto');
if (showcase && !window.matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
  tablist.classList.add('is-auto');
  showcase.classList.add('is-offscreen');
  const pause = (paused) => tablist.classList.toggle('is-paused', paused);
  showcase.addEventListener('mouseenter', () => pause(true));
  showcase.addEventListener('mouseleave', () => pause(showcase.contains(document.activeElement)));
  showcase.addEventListener('focusin', () => pause(true));
  showcase.addEventListener('focusout', (event) => pause(showcase.contains(event.relatedTarget) || showcase.matches(':hover')));
  new IntersectionObserver(([entry]) => showcase.classList.toggle('is-offscreen', !entry.isIntersecting), { threshold: 0.35 }).observe(showcase);
  tablist.addEventListener('animationend', (event) => {
    if (event.animationName !== 'tab-progress' || !tablist.classList.contains('is-auto')) return;
    const current = tabs.findIndex((t) => t.classList.contains('is-active'));
    selectTab(tabs[(current + 1) % tabs.length]);
  });
}
tabs.forEach((tab, i) => {
  tab.addEventListener('click', () => { stopAutoplay(); selectTab(tab); });
  tab.addEventListener('keydown', (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    const next = tabs[(i + step + tabs.length) % tabs.length];
    stopAutoplay();
    selectTab(next);
    next.focus();
  });
});

// Work filters: show only AI, full stack or data projects, renumber them and go back to the first card
const filterBtns = [...document.querySelectorAll('[data-filter]')];
const workSlider = document.querySelector('#work [data-slider]');
const workCards = [...document.querySelectorAll('#work .work-card')];
const workHint = document.querySelector('#work .slider-hint');
const applyFilter = (filter) => {
  const shown = workCards.filter((card) => filter === 'all' || card.dataset.cat.split(' ').includes(filter));
  workCards.forEach((card) => { card.hidden = !shown.includes(card); });
  shown.forEach((card, i) => {
    card.setAttribute('aria-label', `${i + 1} of ${shown.length}`);
    const tag = card.querySelector('.tag');
    if (tag) tag.textContent = `${i + 1}/${shown.length}`;
  });
  filterBtns.forEach((btn) => btn.setAttribute('aria-pressed', String(btn.dataset.filter === filter)));
  if (workHint) workHint.textContent = `${shown.length} project${shown.length === 1 ? '' : 's'} · scroll or use the arrows`;
  if (workSlider) {
    workSlider.scrollTo({ left: 0 });
    workSlider.dispatchEvent(new Event('scroll'));
  }
  document.dispatchEvent(new CustomEvent('work:filtered'));
};
filterBtns.forEach((btn) => btn.addEventListener('click', () => applyFilter(btn.dataset.filter)));

// Work cards: continuous auto-scroll. Copies of the shown cards are added at the end so the loop is seamless.
// Pauses on hover, focus, touch, off screen or in a background tab; off for reduced motion.
if (workSlider && !reduceMotion.matches) {
  const SPEED = window.matchMedia('(max-width: 720px)').matches ? 28 : 38; // pixels per second
  const pauseZone = [workSlider, ...document.querySelectorAll('#work [data-slide], #work .work-filters')];
  let copies = [];
  let loopWidth = 0;
  let pos = 0;
  let hovering = false;
  let touchUntil = 0;
  let visible = false;
  let last = 0;
  const shownCards = () => workCards.filter((card) => !card.hidden);
  const buildCopies = () => {
    copies.forEach((copy) => copy.remove());
    const shown = shownCards();
    copies = shown.length > 1 ? shown.map((card) => {
      const copy = card.cloneNode(true);
      copy.classList.add('work-copy');
      copy.setAttribute('aria-hidden', 'true');
      copy.removeAttribute('aria-label');
      copy.querySelectorAll('a, button').forEach((el) => el.setAttribute('tabindex', '-1'));
      copy.querySelectorAll('img').forEach((img) => { img.alt = ''; });
      return copy;
    }) : [];
    copies.forEach((copy) => workSlider.appendChild(copy));
    measure();
    pos = 0;
  };
  const measure = () => {
    const first = shownCards()[0];
    loopWidth = copies.length && first ? copies[0].offsetLeft - first.offsetLeft : 0;
  };
  const paused = () => hovering || Date.now() < touchUntil || workSlider.contains(document.activeElement) || !visible || document.hidden;
  pauseZone.forEach((el) => {
    el.addEventListener('mouseenter', () => { hovering = true; });
    el.addEventListener('mouseleave', () => { hovering = false; });
  });
  workSlider.addEventListener('touchstart', () => { touchUntil = Infinity; }, { passive: true });
  workSlider.addEventListener('touchend', () => { touchUntil = Date.now() + 4000; }, { passive: true });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }, { threshold: 0.25 }).observe(workSlider);
  } else {
    visible = true;
  }
  document.addEventListener('work:filtered', buildCopies);
  window.addEventListener('resize', measure);
  const tick = (now) => {
    const dt = last ? Math.min(now - last, 100) / 1000 : 0;
    last = now;
    if (paused() || loopWidth <= 0) {
      pos = workSlider.scrollLeft; // pick up wherever the visitor left it
    } else {
      if (Math.abs(workSlider.scrollLeft - pos) > 2) pos = workSlider.scrollLeft;
      pos += SPEED * dt;
      if (pos >= loopWidth) pos -= loopWidth;
      workSlider.scrollLeft = pos;
    }
    requestAnimationFrame(tick);
  };
  workSlider.classList.add('is-auto');
  buildCopies();
  requestAnimationFrame(tick);
}

// Sliders (work, recommendations): each section's arrows drive its own slider
document.querySelectorAll('[data-slider]').forEach((slider) => {
  const section = slider.closest('section');
  const prevBtn = section.querySelector('[data-slide="prev"]');
  const nextBtn = section.querySelector('[data-slide="next"]');
  if (!prevBtn || !nextBtn) return;
  const cardStep = () => {
    const card = slider.firstElementChild;
    const gap = parseFloat(getComputedStyle(slider).columnGap) || 24;
    return card ? card.getBoundingClientRect().width + gap : 400;
  };
  const updateButtons = () => {
    const max = slider.scrollWidth - slider.clientWidth - 2;
    prevBtn.disabled = slider.scrollLeft <= 2;
    nextBtn.disabled = slider.scrollLeft >= max;
  };
  const move = (dir) => slider.scrollBy({ left: dir * cardStep(), behavior: reduceMotion.matches ? 'auto' : 'smooth' });
  prevBtn.addEventListener('click', () => move(-1));
  nextBtn.addEventListener('click', () => move(1));
  slider.addEventListener('scroll', updateButtons, { passive: true });
  window.addEventListener('resize', updateButtons);
  updateButtons();

  // Autoplay: advance every few seconds, loop to the start at the end.
  // Pauses while hovered, focused, touched, off screen or in a background tab; off for reduced motion.
  const delay = Number(slider.dataset.autoplay);
  if (!delay || reduceMotion.matches) return;
  let paused = false;
  let visible = false;
  const pause = () => { paused = true; };
  const resume = () => { paused = false; };
  [slider, prevBtn, nextBtn].forEach((el) => {
    el.addEventListener('mouseenter', pause);
    el.addEventListener('mouseleave', resume);
    el.addEventListener('focusin', pause);
    el.addEventListener('focusout', resume);
  });
  slider.addEventListener('touchstart', pause, { passive: true });
  slider.addEventListener('touchend', () => setTimeout(resume, delay), { passive: true });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }, { threshold: 0.4 }).observe(slider);
  } else {
    visible = true;
  }
  setInterval(() => {
    if (paused || !visible || document.hidden) return;
    const atEnd = slider.scrollLeft >= slider.scrollWidth - slider.clientWidth - 2;
    if (atEnd) slider.scrollTo({ left: 0, behavior: 'smooth' });
    else move(1);
  }, delay);
});

// Reveal on scroll
const revealItems = document.querySelectorAll('.reveal');
if (reduceMotion.matches || !('IntersectionObserver' in window)) {
  revealItems.forEach((el) => el.classList.add('is-visible'));
} else {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-visible');
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  revealItems.forEach((el) => observer.observe(el));
}

// Lightbox for diagrams: opens the image full size; without JS the link opens it in a new tab
const lightbox = document.querySelector('.lightbox');
if (lightbox && typeof lightbox.showModal === 'function') {
  const lbImg = lightbox.querySelector('img');
  document.addEventListener('click', (event) => {
    const link = event.target.closest('[data-lightbox]');
    if (!link) return;
    event.preventDefault();
    const img = link.querySelector('img');
    lbImg.src = link.getAttribute('href');
    lbImg.alt = img ? img.alt : '';
    lightbox.showModal();
  });
  lightbox.querySelector('.lightbox-close').addEventListener('click', () => lightbox.close());
  lightbox.addEventListener('click', (event) => { if (event.target === lightbox) lightbox.close(); });
}

// Footer year
const year = document.getElementById('year');
if (year) year.textContent = new Date().getFullYear();

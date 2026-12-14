/*
 * Scroll choreography for everything below the 3D hero:
 * word reveals, scrubbed "reading light", reveals, counters, pinned service
 * frames, tilt cards, parallax, sheet entrances, header state, mobile menu, contact.
 */
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

// ---------------------------------------------------------------- word split
const scrubIds = new Set(['about__lead', 'statement']);
$$('[data-words]').forEach((el) => {
  const scrub = [...el.classList].some((c) => scrubIds.has(c));
  if (scrub) el.dataset.words = 'scrub';
  const words = el.textContent.trim().split(/\s+/);
  el.textContent = '';
  words.forEach((w, i) => {
    const outer = document.createElement('span');
    outer.className = 'w';
    const inner = document.createElement('i');
    inner.textContent = w;
    inner.style.setProperty('--i', i);
    outer.appendChild(inner);
    el.appendChild(outer);
    if (i < words.length - 1) el.appendChild(document.createTextNode(' '));
  });
  el.setAttribute('aria-label', words.join(' '));
});

// ---------------------------------------------------------------- reveals
const io = new IntersectionObserver(
  (entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('in');
      io.unobserve(e.target);
    });
  },
  { rootMargin: '0px 0px -12% 0px', threshold: 0.12 }
);
// stagger siblings that reveal together
$$('[data-reveal]').forEach((el) => {
  const sibs = [...el.parentElement.children].filter((c) => c.hasAttribute('data-reveal'));
  el.style.setProperty('--d', `${Math.min(sibs.indexOf(el), 6) * 90}ms`);
  io.observe(el);
});
$$('[data-words]:not([data-words="scrub"])').forEach((el) => io.observe(el));
$$('.pcard__media img').forEach((img, k) => img.style.setProperty('--k', k * 0.7));

// ---------------------------------------------------------------- counters
const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const countIO = new IntersectionObserver(
  (entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      countIO.unobserve(e.target);
      const el = e.target;
      const to = Number(el.dataset.count);
      const suffix = el.dataset.suffix || '';
      const from = el.dataset.format === 'year' ? 1990 : 0;
      const t0 = performance.now();
      const dur = 1600;
      const tick = (now) => {
        const p = Math.min(1, (now - t0) / dur);
        const e2 = 1 - Math.pow(1 - p, 4);
        const v = Math.round(from + (to - from) * e2);
        el.textContent = (el.dataset.format === 'year' ? String(v) : fmt(v)) + suffix;
        if (p < 1) requestAnimationFrame(tick);
      };
      if (!reduce) requestAnimationFrame(tick);
    });
  },
  { threshold: 0.6 }
);
$$('[data-count]').forEach((el) => countIO.observe(el));

// ---------------------------------------------------------------- services: pinned frame
const frames = $$('.stations__frame img');
const stations = $$('.station');

let activeStation = -1;
function setStation(i) {
  if (i === activeStation) return;
  activeStation = i;
  frames.forEach((f) => f.classList.toggle('is-on', Number(f.dataset.frame) === i));
  stations.forEach((s) => s.classList.toggle('is-on', Number(s.dataset.station) === i));
}
setStation(0);

// ---------------------------------------------------------------- tilt cards
if (!reduce && window.matchMedia('(hover: hover)').matches) {
  $$('.pcard').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      card.style.setProperty('--mx', `${x * 100}%`);
      card.style.setProperty('--my', `${y * 100}%`);
      card.style.setProperty('--ry', `${(x - 0.5) * 10}deg`);
      card.style.setProperty('--rx', `${(0.5 - y) * 8}deg`);
    });
    card.addEventListener('pointerleave', () => {
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
    });
  });
}

// ---------------------------------------------------------------- scroll loop
const nav = $('#nav');
const hero = $('.hero');
const sheets = $$('.sheet, .footer');
const scrubs = $$('[data-words="scrub"]');
const parallax = $$('[data-parallax]');
const navLinks = $$('.nav__links a');
const sections = navLinks.map((a) => $(a.getAttribute('href')));
const menuLinks = $$('#mobile-menu nav a');
let menuOpen = false;

// Phones/tablets: the sheet "rise" and the pinned services frame are switched off in
// CSS there, so skip the work that drives them.
const compact = window.matchMedia('(max-width: 900px), (pointer: coarse)');
// only touch the DOM when a value actually changes: a write, even of the same value,
// can invalidate style for the whole subtree
const last = new WeakMap();
function setVar(el, name, v) {
  let m = last.get(el);
  if (!m) last.set(el, (m = {}));
  if (m[name] === v) return;
  m[name] = v;
  el.style.setProperty(name, v);
}

function onScroll() {
  const vh = window.innerHeight;
  const y = window.scrollY;
  const small = compact.matches;

  // ---- read phase: every layout query first, so the browser lays out once per frame
  const probe = 34;
  let under = hero;
  for (const s of sheets) { const r = s.getBoundingClientRect(); if (r.top <= probe && r.bottom > probe) under = s; }
  const max = document.documentElement.scrollHeight - vh;
  const motion = !reduce;
  const sheetTops = motion && !small ? sheets.map((s) => s.getBoundingClientRect().top) : null;
  const scrubRects = motion ? scrubs.map((el) => el.getBoundingClientRect()) : null;
  const parRects = motion ? parallax.map((img) => img.parentElement.getBoundingClientRect()) : null;
  let best = activeStation;
  if (!small) {
    stations.forEach((s, i) => {
      const r = s.getBoundingClientRect();
      if (r.top < vh * 0.55 && r.bottom > vh * 0.45) best = i;
    });
  }
  let current = -1;
  sections.forEach((sec, i) => {
    if (sec && sec.getBoundingClientRect().top < vh * 0.45) current = i;
  });

  // ---- write phase
  nav.classList.toggle('scrolled', y > 24);
  nav.classList.toggle('on-light', under.classList.contains('sheet--light'));
  nav.classList.toggle('on-hero', under === hero);
  setVar(nav, '--p', max > 0 ? (y / max).toFixed(3) : '0');

  // hero hand-off (0 at top, 1 when fully covered)
  const hp = Math.min(1, Math.max(0, y / vh));
  setVar(hero, '--hp', hp.toFixed(3));
  hero.classList.toggle('leaving', hp > 0.001);
  window.__heroProgress = hp;

  navLinks.forEach((a, i) => a.classList.toggle('active', i === current));
  menuLinks.forEach((a, i) => a.classList.toggle('active', i === current));
  if (best >= 0) setStation(best);

  if (!motion) return;

  // sheets rise into place as their top edge enters (desktop only)
  if (sheetTops) {
    sheets.forEach((s, i) => {
      const p = Math.min(1, Math.max(0, (vh - sheetTops[i]) / (vh * 0.55)));
      setVar(s, '--in', p.toFixed(3));
    });
  }

  // reading light: words light up as the passage crosses the viewport
  scrubs.forEach((el, k) => {
    const r = scrubRects[k];
    // starts as soon as the passage enters the screen and is fully lit by the time its
    // middle reaches ~60% of the screen (tall passages on phones no longer need a long scroll)
    const p = Math.min(1, Math.max(0, (vh * 0.98 - r.top) / (r.height * 0.5 + vh * 0.32)));
    const words = el.children;
    const lit = Math.round(p * words.length * 1.05);
    if (el._lit === lit) return;
    el._lit = lit;
    for (let i = 0; i < words.length; i++) words[i].classList.toggle('lit', i < lit);
  });

  // parallax photos
  parallax.forEach((img, k) => {
    const r = parRects[k];
    if (r.bottom < 0 || r.top > vh) return;
    const c = (r.top + r.height / 2 - vh / 2) / vh;
    const t = `translateY(${(-c * Number(img.dataset.parallax) * 100).toFixed(1)}%) scale(1.18)`;
    if (img._t !== t) img.style.transform = img._t = t;
  });
}
let ticking = false;
window.addEventListener(
  'scroll',
  () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      onScroll();
      ticking = false;
    });
  },
  { passive: true }
);
window.addEventListener('resize', onScroll);
if (reduce) $$('[data-words="scrub"] .w').forEach((w) => w.classList.add('lit'));
onScroll();

// ---------------------------------------------------------------- mobile menu
const burger = $('#burger');
const menu = $('#mobile-menu');
function setMenu(open) {
  burger.setAttribute('aria-expanded', String(open));
  burger.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
  menu.hidden = !open;
  menuOpen = open;
  document.body.style.overflow = open ? 'hidden' : '';
}
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menuOpen) { setMenu(false); burger.focus(); } });
window.addEventListener('resize', () => { if (menuOpen && window.innerWidth > 1100) setMenu(false); });

// ---------------------------------------------------------------- back to top
function scrollToTop() {
  const from = window.scrollY;
  const root = document.documentElement;
  root.style.scrollBehavior = 'auto'; // CSS smooth scrolling would fight the per-frame steps
  if (reduce || from < 2) { window.scrollTo(0, 0); root.style.scrollBehavior = ''; return; }
  const dur = Math.min(1400, 500 + from * 0.08);
  const t0 = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - t0) / dur);
    const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    window.scrollTo(0, Math.round(from * (1 - e)));
    if (k < 1) requestAnimationFrame(step);
    else root.style.scrollBehavior = '';
  };
  requestAnimationFrame(step);
}
// The hero is position:sticky, so a plain #top anchor is already "in view" and does
// nothing: scroll the window itself.
$$('a[href="#top"]').forEach((a) => a.addEventListener('click', (e) => {
  e.preventDefault();
  setMenu(false);
  scrollToTop();
  history.replaceState(null, '', location.pathname + location.search);
}));
burger.addEventListener('click', () => setMenu(burger.getAttribute('aria-expanded') !== 'true'));
$$('a', menu).forEach((a) => a.addEventListener('click', () => setMenu(false)));

// ---------------------------------------------------------------- contact
// Static site: the form prepares an e-mail in the visitor's mail app.
const form = $('#contactForm');
const status = $('#formStatus');
const TO = 'contact@digiuslinkalgeria.com';
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  const bad = [];
  if (!data.name.trim()) bad.push('name');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())) bad.push('email');
  if (!data.message.trim()) bad.push('message');
  $$('.field', form).forEach((f) => f.classList.toggle('invalid', bad.includes(f.querySelector('input,textarea').name)));
  if (bad.length) {
    status.textContent = 'Veuillez remplir les champs obligatoires.';
    status.classList.add('err');
    return;
  }
  status.classList.remove('err');
  const subject = `Message du site de ${data.name.trim()}`;
  const body = `Nom : ${data.name.trim()}\nAdresse e-mail : ${data.email.trim()}\nNuméro de téléphone : ${data.phone.trim() || '-'}\n\n${data.message.trim()}`;
  window.location.href = `mailto:${TO}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  status.textContent = `Votre messagerie s’ouvre avec le message prêt à envoyer. Sinon, écrivez-nous à ${TO}.`;
});

// ---------------------------------------------------------------- 3D hero
// Loaded separately: if WebGL is missing or the scene fails, the rest of the page
// (reveals, scroll effects, menu, form) keeps working and the hero shows its copy
// on the plain background.
import('./main.js').catch((err) => {
  console.error('3D hero unavailable:', err);
  document.getElementById('loader')?.classList.add('done');
  document.body.classList.add('ready', 'no-webgl');
});

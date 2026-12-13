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

function onScroll() {
  const vh = window.innerHeight;
  const y = window.scrollY;
  nav.classList.toggle('scrolled', y > 24);
  // which layer sits under the bar? the last one (in stacking order) that spans its middle line
  const probe = 34;
  let under = hero;
  for (const s of sheets) { const r = s.getBoundingClientRect(); if (r.top <= probe && r.bottom > probe) under = s; }
  nav.classList.toggle('on-light', under.classList.contains('sheet--light'));
  nav.classList.toggle('on-hero', under === hero);
  const max = document.documentElement.scrollHeight - vh;
  nav.style.setProperty('--p', max > 0 ? (y / max).toFixed(4) : '0');

  // hero hand-off (0 at top, 1 when fully covered)
  const hp = Math.min(1, Math.max(0, y / vh));
  hero.style.setProperty('--hp', hp.toFixed(3));
  hero.classList.toggle('leaving', hp > 0.001);
  window.__heroProgress = hp;

  if (reduce) return;

  // sheets rise into place as their top edge enters
  sheets.forEach((s) => {
    const top = s.getBoundingClientRect().top;
    const p = Math.min(1, Math.max(0, (vh - top) / (vh * 0.55)));
    s.style.setProperty('--in', p.toFixed(3));
  });

  // reading light: words light up as the passage crosses the viewport
  scrubs.forEach((el) => {
    const r = el.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (r.height + vh * 0.35)));
    const words = el.children;
    const lit = Math.round(p * words.length * 1.05);
    for (let i = 0; i < words.length; i++) words[i].classList.toggle('lit', i < lit);
  });

  // parallax photos
  parallax.forEach((img) => {
    const r = img.parentElement.getBoundingClientRect();
    if (r.bottom < 0 || r.top > vh) return;
    const c = (r.top + r.height / 2 - vh / 2) / vh;
    img.style.transform = `translateY(${(-c * Number(img.dataset.parallax) * 100).toFixed(2)}%) scale(1.18)`;
  });

  // pinned services frame follows whichever article is crossing the middle
  let best = activeStation;
  stations.forEach((s, i) => {
    const r = s.getBoundingClientRect();
    if (r.top < vh * 0.55 && r.bottom > vh * 0.45) best = i;
  });
  if (best >= 0) setStation(best);

  // active nav link
  let current = -1;
  sections.forEach((sec, i) => {
    if (sec && sec.getBoundingClientRect().top < vh * 0.45) current = i;
  });
  navLinks.forEach((a, i) => a.classList.toggle('active', i === current));
  menuLinks.forEach((a, i) => a.classList.toggle('active', i === current));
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

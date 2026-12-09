// Helio Labs site: navigation, self-playing coverflow, hover tilt, library, charts and entrances.
const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
const reduced = () => reducedQuery.matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const arrowSvg = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>';
const esc = v => String(v).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
const words = name => esc(name).split(' ').map((w, i) => `<span class="w"><span style="--wi:${i}">${w}</span></span>`).join(' ');

// Contact dialog
const contact = $('.contact');
$('.contact-trigger')?.addEventListener('click', () => contact.showModal());
$('.contact-close')?.addEventListener('click', () => contact.close());
contact?.addEventListener('click', e => { if (e.target === contact) contact.close(); });

// Quick search: any game from any page. Ctrl/Cmd+K or the top-line button.
const qs = $('.qs');
if (qs) {
  const list = JSON.parse($('#qs-data').textContent), input = $('input', qs), out = $('.qs-list', qs), none = $('.qs-empty', qs);
  let hits = [], active = 0;
  const norm = s => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]/g, '');
  function render() {
    const term = norm(input.value.trim());
    hits = !term ? list : list.map(g => {
      const name = norm(g.name), all = norm(`${g.name} ${g.studio} ${g.line}`);
      const score = name.startsWith(term) ? 3 : name.includes(term) ? 2 : all.includes(term) ? 1 : 0;
      return [score, g];
    }).filter(([s]) => s).sort((a, b) => b[0] - a[0]).map(([, g]) => g);
    active = 0;
    out.innerHTML = hits.map((g, i) => `<li role="option" id="qs-${g.id}" aria-selected="${i === 0}" style="--tint:${g.tint};--k:${Math.min(i, 10)}"><a href="/game/${g.id}"><img src="${g.cover}" alt="" width="408" height="546" loading="lazy"><span class="qs-name">${esc(g.name)}</span><span class="qs-meta">${esc(g.studio)}${g.max ? ' · ' + esc(g.max) + ' max' : ''}</span><span class="qs-status ${g.status}">${g.status === 'live' ? 'Live' : 'Soon'}</span></a></li>`).join('');
    none.hidden = hits.length > 0;
    input.setAttribute('aria-activedescendant', hits[0] ? 'qs-' + hits[0].id : '');
  }
  function move(d) {
    const items = $('li', out);
    if (!items.length) return;
    active = (active + d + items.length) % items.length;
    items.forEach((li, i) => li.setAttribute('aria-selected', String(i === active)));
    items[active].scrollIntoView({block: 'nearest'});
    input.setAttribute('aria-activedescendant', items[active].id);
  }
  const open = () => { if (qs.open) return; qs.showModal(); input.value = ''; render(); input.focus(); };
  $('.search-trigger')?.addEventListener('click', open);
  if (/Mac|iPhone|iPad/.test(navigator.platform)) { const k = $('.search-trigger kbd'); if (k) k.textContent = '⌘K'; }
  addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); qs.open ? qs.close() : open(); } });
  input.addEventListener('input', render);
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
    else if (e.key === 'Enter' && hits[active]) { e.preventDefault(); location.href = '/game/' + hits[active].id; }
  });
  qs.addEventListener('click', e => { if (e.target === qs) qs.close(); });
}

// Drawer navigation on narrow screens
const rail = $('.rail'), menuButton = $('.menu-button');
const drawerMode = matchMedia('(max-width:900px)');
function menuState(open) {
  document.body.classList.toggle('menu-open', open);
  menuButton.setAttribute('aria-expanded', String(open));
  rail.inert = drawerMode.matches && !open;
  for (const el of $$('.page,.topline')) el.inert = drawerMode.matches && open;
  if (open) $('.close-menu').focus();
}
menuButton.addEventListener('click', () => menuState(true));
$('.close-menu').addEventListener('click', () => { menuState(false); menuButton.focus(); });
$('.rail-backdrop').addEventListener('click', () => menuState(false));
drawerMode.addEventListener('change', () => menuState(false));
addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('menu-open')) menuState(false); });
menuState(false);

// Nav: a marker sits on the current page, a softer one follows the pointer.
const nav = $('.rail nav');
const marker = Object.assign(document.createElement('span'), {className: 'nav-marker'});
const hover = Object.assign(document.createElement('span'), {className: 'nav-hover'});
marker.setAttribute('aria-hidden', 'true'); hover.setAttribute('aria-hidden', 'true');
nav.prepend(marker, hover);
const placeOn = (el, a) => { el.style.transform = `translateY(${a.offsetTop}px)`; el.style.height = a.offsetHeight + 'px'; el.style.opacity = '1'; };
function placeMarker() { const active = $('[aria-current]', nav); if (active) placeOn(marker, active); }
placeMarker(); addEventListener('resize', placeMarker);
$$('a', nav).forEach(a => a.addEventListener('pointerenter', () => { if (!a.hasAttribute('aria-current')) placeOn(hover, a); else hover.style.opacity = '0'; }));
nav.addEventListener('pointerleave', () => hover.style.opacity = '0');

// Studio intro: the traced flask and wordmark assemble. Once per visit, skippable, never with reduced motion.
const intro = $('.intro');
let introSeen = false;
try { introSeen = sessionStorage.getItem('helio-intro') === '1'; sessionStorage.setItem('helio-intro', '1'); } catch { introSeen = true; }
let introDone = Promise.resolve();
if (intro && !introSeen && !reduced() && !navigator.webdriver) {
  const ease = 'cubic-bezier(.16,1,.3,1)', spring = 'cubic-bezier(.2,.9,.25,1.12)';
  intro.hidden = false;
  document.documentElement.style.overflow = 'hidden';
  let done = false, resolveIntro;
  introDone = new Promise(r => resolveIntro = r);
  const finish = () => {
    if (done) return; done = true;
    intro.classList.add('is-done');
    document.documentElement.style.overflow = '';
    resolveIntro();
    setTimeout(() => intro.remove(), 800);
  };
  const part = id => intro.querySelector('#' + id);
  const play = (el, frames, opts) => el?.animate(frames, {fill: 'both', easing: ease, ...opts});
  play($('.intro-flask', intro), [{opacity: 0, transform: 'scale(.55) rotate(-12deg)'}, {opacity: 1, transform: 'none'}], {duration: 900, easing: spring});
  [['f-crystal-orange', -1], ['f-crystal-orange-facets', -1], ['f-crystal-cyan', 1], ['f-crystal-cyan-facets', 1]].forEach(([id, side]) =>
    play(part(id), [{opacity: 0, transform: `translate(${side * 60}%,20%) rotate(${side * 14}deg) scale(.6)`}, {opacity: 1, transform: 'none'}], {duration: 750, delay: 380, easing: spring}));
  const bolt = part('f-bolt-cream');
  if (bolt) { bolt.style.transformOrigin = '50% 0%'; play(bolt, [{transform: 'scaleY(0)', opacity: 0}, {transform: 'scaleY(1)', opacity: 1}], {duration: 260, delay: 900, easing: 'cubic-bezier(.7,0,.3,1)'}); }
  play($('.intro-flash', intro), [{opacity: 0, transform: 'translate(-50%,-50%) scale(.2)'}, {opacity: .9, transform: 'translate(-50%,-50%) scale(.9)', offset: .25}, {opacity: 0, transform: 'translate(-50%,-50%) scale(1.5)'}], {duration: 900, delay: 1000});
  play(part('f-ticks-cream'), [{opacity: 0}, {opacity: 1}], {duration: 400, delay: 650});
  play(part('f-highlights'), [{opacity: 0}, {opacity: 1}], {duration: 600, delay: 1200});
  play(part('w-outline-purple'), [{opacity: 0, transform: 'scaleX(.6)'}, {opacity: 1, transform: 'none'}], {duration: 700, delay: 1050});
  play(part('w-outline-dark'), [{opacity: 0, transform: 'scaleX(.7)'}, {opacity: 1, transform: 'none'}], {duration: 700, delay: 1100});
  $$('[id^="w-letters-cream-"],[id^="w-letters-orange-"]', intro).forEach((p, i) =>
    play(p, [{opacity: 0, transform: 'translateY(60%) scale(.8)'}, {opacity: 1, transform: 'none'}], {duration: 650, delay: 1150 + i * 38, easing: spring}));
  const bar = part('w-bar-cyan');
  if (bar) { bar.style.transformOrigin = '0% 50%'; play(bar, [{transform: 'scaleX(0)'}, {transform: 'none'}], {duration: 520, delay: 1750}); }
  $('.intro-skip', intro).addEventListener('click', finish);
  addEventListener('keydown', e => { if (e.key === 'Escape') finish(); }, {once: true});
  setTimeout(finish, 2900);
} else intro?.remove();

// Word-by-word title entrances
$$('.title-rise').forEach(h => $$('.w>span', h).forEach((s, i) => s.style.setProperty('--wi', i)));

// Featured coverflow: plays itself every few seconds, pauses on hover, drag or the pause button.
const hero = $('[data-hero]');
if (hero) {
  const INTERVAL = 2800;
  const data = JSON.parse($('#hero-data').textContent);
  const flow = $('.flow', hero), stage = $('.flow-stage', hero), cards = $$('.flow-card', hero), dots = $$('[data-dot]', hero);
  const title = $('[data-hero-title]', hero);
  const n = cards.length, mod = i => ((i % n) + n) % n;
  let index = 0, drag = 0, timer = 0, swapTimer = 0, userPaused = reduced(), held = false, inView = true, down = null, suppress = false;
  flow.style.setProperty('--interval', INTERVAL + 'ms');
  $$('.w>span', title).forEach((s, i) => s.style.setProperty('--wi', i));

  function layout() {
    const w = cards[0].offsetWidth, spread = Math.min(stage.clientWidth * .3, w * .8);
    cards.forEach((c, i) => {
      let d = i - index;
      if (d > n / 2) d -= n;
      if (d < -n / 2) d += n;
      d -= drag;
      const a = Math.abs(d), sign = Math.sign(d);
      const x = sign * (Math.min(a, 1) * spread + Math.max(0, a - 1) * spread * .55);
      const ry = -sign * Math.min(a, 1) * 36;
      c.style.transform = `translate(-50%,-50%) translateX(${x.toFixed(1)}px) translateZ(${(-a * 170).toFixed(1)}px) rotateY(${ry.toFixed(2)}deg) scale(${(1 - Math.min(a, 2.5) * .05).toFixed(3)})`;
      c.style.opacity = a > 2.45 ? '0' : '1';
      c.style.pointerEvents = a > 2.45 ? 'none' : '';
      c.style.setProperty('--shade', Math.min(a * .3, .7).toFixed(2));
      c.style.zIndex = String(100 - Math.round(a * 10));
    });
  }
  function copy(g) {
    hero.style.setProperty('--tint', g.tint);
    $('[data-hero-studio]', hero).textContent = g.studio;
    const status = $('[data-hero-status]', hero);
    status.textContent = g.status === 'live' ? 'Live now' : 'In the lab';
    status.className = 'chip ' + g.status;
    $('[data-hero-line]', hero).textContent = g.line;
    $('[data-hero-stats]', hero).innerHTML = g.stats.map(([k, v]) => `<div class="stat"><strong>${esc(v)}</strong><span>${esc(k)}</span></div>`).join('');
    $('[data-hero-link]', hero).href = '/game/' + g.id;
    const play = $('[data-hero-play]', hero);
    if (g.play) { play.href = g.play; play.rel = 'noopener'; play.innerHTML = 'Play now ' + arrowSvg; }
    else { play.href = '/#library'; play.removeAttribute('target'); play.removeAttribute('rel'); play.textContent = 'Browse the library'; }
  }
  function show(i) {
    const g = data[i];
    cards.forEach((c, k) => { c.classList.toggle('is-selected', k === i); c.setAttribute('aria-pressed', String(k === i)); c.tabIndex = k === i ? 0 : -1; });
    dots.forEach((d, k) => d.classList.toggle('on', k === i));
    clearTimeout(swapTimer);
    if (reduced()) { copy(g); title.innerHTML = words(g.name); return; }
    title.classList.remove('is-entering');
    title.classList.add('is-leaving');
    hero.classList.add('is-swapping');
    swapTimer = setTimeout(() => {
      copy(g);
      title.innerHTML = words(g.name);
      title.classList.remove('is-leaving');
      void title.offsetWidth;
      title.classList.add('is-entering');
      hero.classList.remove('is-swapping');
    }, 320);
  }
  function go(next) {
    const i = mod(next);
    if (i !== index) { index = i; show(i); }
    drag = 0; layout(); restart();
  }
  // Autoplay with a progress bar on the current dot. Holding pauses the countdown;
  // letting go resumes it from where it stopped. Only a new game starts it from zero.
  let remaining = INTERVAL, startedAt = 0;
  const blocked = () => userPaused || held || !inView || document.hidden || down?.moved;
  function restart() {
    clearTimeout(timer); timer = 0;
    remaining = INTERVAL;
    flow.classList.remove('is-playing');
    void flow.offsetWidth;
    schedule();
  }
  function schedule() {
    if (blocked()) {
      if (timer) remaining = Math.max(0, remaining - (performance.now() - startedAt));
      clearTimeout(timer); timer = 0;
      flow.classList.add('is-held');
      return;
    }
    if (timer) return;
    flow.classList.remove('is-held');
    flow.classList.add('is-playing');
    startedAt = performance.now();
    timer = setTimeout(() => { timer = 0; go(index + 1); }, remaining);
  }
  flow.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { held = true; schedule(); } });
  flow.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { held = false; schedule(); } });
  flow.addEventListener('focusin', () => { held = true; schedule(); });
  flow.addEventListener('focusout', e => { if (!flow.contains(e.relatedTarget)) { held = false; schedule(); } });
  document.addEventListener('visibilitychange', schedule);
  new IntersectionObserver(([e]) => { inView = e.isIntersecting; schedule(); }, {threshold: .25}).observe(stage);

  cards.forEach((c, i) => c.addEventListener('click', () => { if (suppress) return; if (i === index) location.href = '/game/' + data[i].id; else go(i); }));
  dots.forEach((d, i) => d.addEventListener('click', () => go(i)));
  $$('[data-step]', hero).forEach(b => b.addEventListener('click', () => go(index + Number(b.dataset.step))));
  stage.addEventListener('keydown', e => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault(); go(index + (e.key === 'ArrowRight' ? 1 : -1)); cards[index].focus({preventScroll: true});
  });
  // Drag: the covers follow the pointer, then settle on the nearest one.
  stage.addEventListener('pointerdown', e => { if (e.button === 0) { down = {id: e.pointerId, x: e.clientX, y: e.clientY, moved: false}; suppress = false; } });
  stage.addEventListener('pointermove', e => {
    if (!down || down.id !== e.pointerId) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (!down.moved && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) { down.moved = suppress = true; stage.setPointerCapture(e.pointerId); stage.classList.add('is-grabbed'); schedule(); }
    if (down.moved) { drag = -dx / Math.max(120, cards[0].offsetWidth * .8); layout(); }
  });
  function release() {
    if (!down) return;
    const moved = down.moved;
    if (stage.hasPointerCapture(down.id)) stage.releasePointerCapture(down.id);
    down = null; stage.classList.remove('is-grabbed');
    if (moved) {
      const step = Math.abs(drag) < .18 ? 0 : Math.sign(drag) * Math.max(1, Math.round(Math.abs(drag)));
      go(index + step);
      setTimeout(() => suppress = false, 0);
    }
  }
  stage.addEventListener('pointerup', release); stage.addEventListener('pointercancel', release);
  new ResizeObserver(layout).observe(stage);
  layout();
  introDone.then(() => { title.classList.add('is-entering'); restart(); });
}

// A click anywhere on a game tile opens the game (the link covers it, this is the fallback).
document.addEventListener('click', e => {
  if (e.defaultPrevented || e.button !== 0) return;
  const tile = e.target.closest('.card');
  if (!tile || e.target.closest('a,button,input,select')) return;
  const link = tile.querySelector('.card-link');
  if (!link) return;
  if (e.ctrlKey || e.metaKey) open(link.href, '_blank'); else location.href = link.href;
});

// Game cards and covers tilt toward the pointer; a light follows it.
if (finePointer.matches) for (const el of $$('[data-tilt]')) {
  const glare = $('.card-glare', el);
  let frame = 0;
  el.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || reduced()) return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      el.classList.add('is-tilting');
      el.style.transform = `perspective(900px) rotateX(${((.5 - py) * 9).toFixed(2)}deg) rotateY(${((px - .5) * 11).toFixed(2)}deg) translateY(-6px)`;
      if (glare) { glare.style.setProperty('--gx', (px * 100).toFixed(1) + '%'); glare.style.setProperty('--gy', (py * 100).toFixed(1) + '%'); }
    });
  });
  el.addEventListener('pointerleave', () => { cancelAnimationFrame(frame); el.classList.remove('is-tilting'); el.style.transform = ''; });
}

// Studio worlds: the painted scene and the cast drift apart with the pointer.
if (finePointer.matches) for (const scene of $$('[data-parallax]')) {
  const layers = $$('[data-depth]', scene);
  let frame = 0;
  scene.addEventListener('pointermove', e => {
    if (reduced()) return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const r = scene.getBoundingClientRect(), nx = (e.clientX - r.left) / r.width - .5, ny = (e.clientY - r.top) / r.height - .5;
      layers.forEach(l => { const d = Number(l.dataset.depth); l.style.translate = `${(nx * d * 26).toFixed(1)}px ${(ny * d * 14).toFixed(1)}px`; });
    });
  });
  scene.addEventListener('pointerleave', () => { cancelAnimationFrame(frame); layers.forEach(l => l.style.translate = ''); });
}

// The Ages: hovering or focusing a panel opens it.
const deck = $('[data-ages]');
if (deck) {
  const panels = $$('.age', deck);
  const open = p => { if (drawerMode.matches) return; panels.forEach(o => o.classList.toggle('is-open', o === p)); };
  panels.forEach(p => { p.addEventListener('pointerenter', () => open(p)); p.addEventListener('focus', () => open(p)); });
}

// Horizontal rails: arrow buttons and mouse drag.
for (const scroller of $$('[data-rail]')) {
  const head = scroller.previousElementSibling;
  $$('[data-rail-step]', head).forEach(b => b.addEventListener('click', () => scroller.scrollBy({left: Number(b.dataset.railStep) * scroller.clientWidth * .8, behavior: reduced() ? 'auto' : 'smooth'})));
  let grab = null, dragged = false;
  scroller.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button === 0) { grab = {x: e.clientX, left: scroller.scrollLeft}; dragged = false; } });
  addEventListener('pointermove', e => {
    if (!grab) return;
    const dx = e.clientX - grab.x;
    if (!dragged && Math.abs(dx) > 6) { dragged = true; scroller.classList.add('is-dragging'); }
    if (dragged) scroller.scrollLeft = grab.left - dx;
  });
  addEventListener('pointerup', () => { if (!grab) return; grab = null; scroller.classList.remove('is-dragging'); });
  scroller.addEventListener('click', e => { if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false; } }, true);
}

// Game library: status tabs, studio filter, search and sort. Newly shown tiles pop in.
for (const lib of $$('[data-catalogue]')) {
  const search = $('input', lib), grid = $('[data-grid]', lib), empty = $('.no-results', lib), sort = $('[data-sort]', lib);
  const tiles = $$('.card', grid);
  let tab = lib.dataset.tab ?? 'all';
  let provider = new URLSearchParams(location.search).get('studio') ?? 'all';
  if (!$(`[data-filter="${CSS.escape(provider)}"]`, lib)) provider = 'all';
  // A long library shows its first few tiles and a button for the rest.
  const limit = Number(lib.dataset.limit) || 0, phone = matchMedia('(max-width:620px)');
  let expanded = false, more = null;
  if (limit) {
    more = Object.assign(document.createElement('button'), {type: 'button', className: 'button ghost library-more'});
    grid.after(more);
    more.addEventListener('click', () => { expanded = true; apply(); });
    phone.addEventListener('change', () => apply(false));
  }
  function apply(animate = true) {
    const term = search.value.trim().toLowerCase();
    const key = sort?.value ?? 'order';
    const by = {max: (a, b) => b.dataset.max - a.dataset.max, played: (a, b) => b.dataset.played - a.dataset.played, new: (a, b) => b.dataset.released - a.dataset.released, name: (a, b) => a.dataset.name.localeCompare(b.dataset.name)}[key];
    const ordered = [...tiles].sort((a, b) => (by?.(a, b) || 0) || a.dataset.order - b.dataset.order);
    if (ordered.some((t, i) => grid.children[i] !== t)) grid.append(...ordered);
    let shown = 0, matches = 0;
    const cap = limit && !expanded && !term ? limit : Infinity;
    for (const t of ordered) {
      const match = (tab === 'all' || t.dataset.status === tab) && (provider === 'all' || t.dataset.provider === provider) && (!term || t.dataset.name.includes(term));
      if (match) matches++;
      const ok = match && shown < cap;
      t.hidden = !ok;
      if (!ok) continue;
      if (animate) t.classList.add('is-visible');
      if (animate && !reduced()) { t.classList.remove('is-filtered-in'); t.style.setProperty('--n', Math.min(shown, 12)); void t.offsetWidth; t.classList.add('is-filtered-in'); }
      shown++;
    }
    empty.hidden = shown > 0;
    if (more) { more.hidden = matches <= shown; more.textContent = `Show all ${matches} games`; }
    $$('[data-filter]', lib).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === provider)));
    $$('[data-tab]', lib).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tab === tab)));
  }
  $$('[data-filter]', lib).forEach(b => b.addEventListener('click', () => { provider = b.dataset.filter; apply(); }));
  $$('[data-tab]', lib).forEach(b => b.addEventListener('click', () => { tab = b.dataset.tab; apply(); }));
  sort?.addEventListener('change', () => apply());
  search.addEventListener('input', () => apply(false));
  $('[data-reset]', lib)?.addEventListener('click', () => { provider = 'all'; tab = 'all'; search.value = ''; if (sort) sort.value = 'order'; apply(); search.focus(); });
  addEventListener('keydown', e => { if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) { e.preventDefault(); search.focus(); } });
  grid.addEventListener('animationend', e => e.target.classList?.remove('is-filtered-in'));
  apply(false);
}

// Challenge studio filter
$$('[data-challenge-filter]').forEach(button => button.addEventListener('click', () => {
  const selected = button.dataset.challengeFilter;
  $$('[data-challenge-filter]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
  $$('[data-challenge-provider]').forEach(card => card.hidden = selected !== 'all' && card.dataset.challengeProvider !== selected);
}));

// Placeholder only: no network request, storage or verification.
$('.replay-form')?.addEventListener('submit', e => { e.preventDefault(); $('.replay-feedback').hidden = false; });
$$('a[href="#replay-link"]').forEach(a => a.addEventListener('click', () => requestAnimationFrame(() => $('#replay-link')?.focus())));

// Partner codes: a tap copies the code and confirms it on the button.
$$('[data-copy]').forEach(box => box.addEventListener('click', async () => {
  const label = $('[data-copy-label]', box);
  try { await navigator.clipboard.writeText(box.dataset.copy); label.textContent = 'Copied'; }
  catch { getSelection().selectAllChildren($('strong', box)); label.textContent = 'Selected'; }
  box.classList.add('is-copied');
  clearTimeout(box.t); box.t = setTimeout(() => { box.classList.remove('is-copied'); label.textContent = 'Copy'; }, 1800);
}));

// Game guide: highlight the section in view
const guideLinks = $$('.guide-nav a');
if (guideLinks.length) {
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) guideLinks.forEach(a => a.classList.toggle('is-active', a.getAttribute('href') === '#' + e.target.id));
  }), {rootMargin: '-40% 0px -55% 0px'});
  guideLinks.map(a => $(a.getAttribute('href'))).filter(Boolean).forEach(s => io.observe(s));
}

// Follow buttons: hearts burst on hover or focus.
for (const btn of $$('[data-hearts]')) {
  const pop = () => { if (reduced()) return; btn.classList.remove('is-bursting'); void btn.offsetWidth; btn.classList.add('is-bursting'); };
  btn.addEventListener('pointerenter', pop);
  btn.addEventListener('focus', pop);
}

// Captures come in a phone size (640 px) and a desktop size (1280 px).
const shotSrcset = src => `${src.replace('.webp', '-640.webp')} 640w, ${src} 1280w`;
// A frame waiting its turn holds its address in data-src; it downloads only when it is next.
const wake = img => { if (!img?.dataset.src) return; img.sizes = '(max-width:620px) 320px, 1280px'; img.srcset = shotSrcset(img.dataset.src); img.src = img.dataset.src; delete img.dataset.src; };
// On screen: real boards cycle on one screen; the list picks a game. Hover holds it.
for (const box of $$('[data-screen]')) {
  const frames = $$('[data-frame]', box), btns = $$('[data-screen-game]', box);
  const link = $('[data-screen-link]', box), name = $('[data-screen-name]', box);
  let at = 0, timer = 0, held = false, seen = false;
  const STEP = 2600;
  const show = n => {
    at = (n + frames.length) % frames.length;
    const f = frames[at], gi = +f.dataset.game, b = btns[gi];
    frames.forEach(x => x.classList.toggle('on', x === f));
    wake(f); if (seen) wake(frames[(at + 1) % frames.length]);
    btns.forEach(x => x.toggleAttribute('aria-current', x === b));
    if (b.getAttribute('aria-current') !== null) b.setAttribute('aria-current', 'true');
    link.href = b.dataset.href; link.style.setProperty('--tint', b.style.getPropertyValue('--tint'));
    if (name.textContent !== b.dataset.name) { name.textContent = b.dataset.name; name.classList.remove('is-in'); void name.offsetWidth; name.classList.add('is-in'); }
    box.style.setProperty('--step', STEP + 'ms');
    b.classList.remove('is-run'); void b.offsetWidth; if (!held && !reduced()) b.classList.add('is-run');
  };
  const tick = () => { clearTimeout(timer); if (held || !seen || reduced() || document.hidden) return; timer = setTimeout(() => { show(at + 1); tick(); }, STEP); };
  btns.forEach((b, gi) => b.addEventListener('click', () => { show(frames.findIndex(f => +f.dataset.game === gi)); tick(); }));
  box.addEventListener('pointerenter', () => { held = true; clearTimeout(timer); btns.forEach(b => b.classList.remove('is-run')); });
  box.addEventListener('pointerleave', () => { held = false; btns[+frames[at].dataset.game].classList.add('is-run'); tick(); });
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; tick(); }, {threshold: .25}).observe(box);
  document.addEventListener('visibilitychange', tick);
  show(0);
}

// Game page gallery: thumbnails swap the main capture.
for (const box of $$('[data-shots]')) {
  const main = $('[data-shot-main]', box);
  for (const b of $$('[data-shot]', box)) b.addEventListener('click', () => {
    $$('[data-shot]', box).forEach(x => x.toggleAttribute('aria-current', x === b));
    b.setAttribute('aria-current', 'true');
    main.classList.add('is-swap');
    setTimeout(() => { main.srcset = shotSrcset(b.dataset.shot); main.src = b.dataset.shot; main.classList.remove('is-swap'); }, reduced() ? 0 : 180);
  });
}

// Most played: 30 days or all time. Each switch re-ranks the games; the numbers come fresh from Engine.
for (const box of $$('[data-top]')) {
  const list = $('.tp-list', box), rows = $$('li', list), fmt = v => Number(v).toLocaleString('en-US');
  const subs = {'30d': 'Players in the last 30 days', all: 'Players since launch'};
  const fetched = {};
  let range = '30d';
  function render() {
    const p = r => Number(r.dataset['p' + range]) || 0;
    const ordered = [...rows].sort((a, b) => p(b) - p(a));
    const top = Math.max(1, p(ordered[0]));
    list.append(...ordered);
    ordered.forEach((r, i) => {
      r.hidden = i >= 5;
      if (!r.hidden) r.classList.add('is-visible');
      $('.tp-rank', r).textContent = i + 1;
      $('[data-tp-players]', r).textContent = fmt(p(r));
      $('[data-tp-spins]', r).textContent = fmt(r.dataset['s' + range]);
      $('.tp-bar', r).style.setProperty('--w', (p(r) / top * 100).toFixed(1) + '%');
    });
    $('[data-top-sub]', box).textContent = subs[range];
    const total = $('[data-top-total]', box);
    total.textContent = range === 'all' ? total.dataset.totalAll : total.dataset.totalMonth;
    $$('[data-range]', box).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.range === range)));
  }
  // Each studio's Engine page lists its games with players and spins for the range.
  function refresh(r) {
    if (fetched[r]) return;
    fetched[r] = true;
    const teams = box.dataset.teams.split(',');
    Promise.all(teams.map(t => fetch(`https://studio.engine.io/api/insights/publishers/${t}?range=${r}`).then(x => x.ok ? x.json() : null).catch(() => null))).then(data => {
      let changed = false;
      for (const t of data) for (const g of t?.games ?? []) {
        const row = rows.find(x => x.dataset.slug === g.game.slug);
        if (!row || !g.players) continue;
        row.dataset['p' + r] = g.players; row.dataset['s' + r] = g.bets; changed = true;
      }
      if (changed && r === range) render();
    });
  }
  $$('[data-range]', box).forEach(b => b.addEventListener('click', () => { range = b.dataset.range; render(); refresh(range); }));
  refresh('30d');
}

// Marquee only runs while it is on screen.
for (const m of $$('[data-marquee]')) new IntersectionObserver(([e]) => m.classList.toggle('is-off', !e.isIntersecting)).observe(m);

// Numbers count up once when they arrive.
function countUp(el) {
  const target = Number(el.dataset.count), suffix = el.dataset.suffix ?? '';
  if (reduced() || !target) return;
  const start = performance.now(), dur = 1300;
  const step = now => {
    const t = Math.min(1, (now - start) / dur), v = target * (1 - Math.pow(2, -10 * t));
    el.textContent = Math.round(t === 1 ? target : v) + suffix;
    if (t < 1) requestAnimationFrame(step);
  };
  el.textContent = '0' + suffix;
  requestAnimationFrame(step);
  setTimeout(() => el.textContent = target + suffix, dur + 200);
}

// Entrances: content rises in once as it reaches the screen.
const reveals = $$('.reveal'), counters = $$('[data-count]');
if (reduced() || navigator.webdriver || !('IntersectionObserver' in window)) reveals.forEach(el => el.classList.add('is-visible'));
else {
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('is-visible'); io.unobserve(e.target);
  }), {threshold: .12, rootMargin: '0px 0px -6% 0px'});
  reveals.forEach(el => io.observe(el));
  const co = new IntersectionObserver(entries => entries.forEach(e => { if (e.isIntersecting) { countUp(e.target); co.unobserve(e.target); } }), {threshold: .6});
  introDone.then(() => counters.forEach(el => co.observe(el)));
}

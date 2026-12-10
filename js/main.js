/* ==========================================================================
   BORN INTO INJUSTICE — scroll engine (vanilla JS, no dependencies)
   - Measures how far each pinned "stage" has travelled and writes that as
     CSS variables (--in, --hold, --out, --life, --film). All movement in
     css/style.css is a function of those variables.
   - Choreographs the opening title sequence from one scroll-progress value.
   - Splits long paragraphs into sentences so they surface as you scroll.
   ========================================================================== */
(() => {
  'use strict';

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ramp = (p, a, b) => clamp((p - a) / (b - a));
  const ease = t => t * t * (3 - 2 * t);
  const lerp = (a, b, t) => a + (b - a) * t;

  const main = document.getElementById('film');
  const blocks = Array.from(main.querySelectorAll(':scope > .pin, :scope > .sp'));

  /* the stage height the CSS uses (100svh) — measured so JS and CSS agree on phones */
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:100vh;height:100svh;visibility:hidden;pointer-events:none';
  document.body.appendChild(probe);
  let vh = probe.offsetHeight || window.innerHeight;
  let sticky = new Map();

  function measure() {
    vh = probe.offsetHeight || window.innerHeight;
    blocks.forEach(b => {
      const st = b.querySelector(':scope > .stage');
      sticky.set(b, !!st && getComputedStyle(st).position === 'sticky');
    });
  }

  /* ---------- sentence reveal ---------- */
  function splitSentences(el) {
    const parts = el.innerHTML.trim().split(/(?<=[.?!”])\s+(?=[A-Z“¿])/);
    if (parts.length < 2) return;
    el.innerHTML = parts.map((s, i) => `<span class="s" style="--k:${i};--n:${parts.length}">${s}</span>`).join(' ');
  }
  main.querySelectorAll('[data-reveal]').forEach(splitSentences);

  /* ---------- opening title sequence ---------- */
  const T = (() => {
    const root = document.getElementById('title');
    if (!root) return null;
    const q = s => root.querySelector(s);
    const f = { c: q('.face--child'), b: q('.face--boy'), m: q('.face--mother') };
    const im = { c: f.c.querySelector('img'), b: f.b.querySelector('img'), m: f.m.querySelector('img') };
    const cap = { c: q('.tcap--child'), b: q('.tcap--boy'), m: q('.tcap--mother') };
    const stage = q('.stage');
    return { root, f, im, cap, stage };
  })();

  let introStart = performance.now();
  function titleUpdate(p) {
    if (!T) return;
    const { f, im, cap, stage } = T;
    const intro = reduce ? 1 : ease(clamp((performance.now() - introStart - 250) / 1300));

    /* the three characters arrive one after another, like frames of film */
    const wipeB = ease(ramp(p, .16, .26));
    const wipeM = ease(ramp(p, .40, .50));
    f.b.style.clipPath = `inset(0 0 0 ${(1 - wipeB) * 100}%)`;
    f.m.style.clipPath = `inset(0 0 0 ${(1 - wipeM) * 100}%)`;

    /* slow push-ins so each face is never static */
    im.c.style.transform = `scale(${1 + .10 * ramp(p, 0, .20)})`;
    im.b.style.transform = `scale(${1.12 - .12 * ramp(p, .16, .45)})`;
    im.m.style.transform = `scale(${1.12 - .12 * ramp(p, .40, .62)})`;

    /* then the single wide frame divides into three */
    const t = ease(ramp(p, .60, .72));
    const w = lerp(100, 100 / 3, t);
    f.c.style.left = '0%';                       f.c.style.width = w + '%';
    f.b.style.left = lerp(0, 100 / 3, t) + '%';  f.b.style.width = w + '%';
    f.m.style.left = lerp(0, 200 / 3, t) + '%';  f.m.style.width = w + '%';

    /* captions */
    cap.c.style.setProperty('--o', (intro * (1 - ramp(p, .13, .19))).toFixed(3));
    cap.b.style.setProperty('--o', (ramp(p, .24, .29) * (1 - ramp(p, .37, .41))).toFixed(3));
    cap.m.style.setProperty('--o', (ramp(p, .48, .53) * (1 - ramp(p, .57, .61))).toFixed(3));

    root_cols().forEach((el, i) => el.style.setProperty('--tc-o', ease(ramp(p, .66 + i * .025, .74 + i * .025)).toFixed(3)));

    /* the question */
    stage.style.setProperty('--scrim', ramp(p, .70, .80).toFixed(3));
    const qo = ease(ramp(p, .72, .78)) * (1 - ease(ramp(p, .82, .86)));
    stage.style.setProperty('--tq-o', qo.toFixed(3));

    /* the title */
    const set = (k, a, b) => stage.style.setProperty(k, ease(ramp(p, a, b)).toFixed(3));
    set('--t1', .84, .87); set('--t2', .85, .89); set('--t2b', .87, .91); set('--t3', .90, .93); set('--t4', .92, .95);
    stage.style.setProperty('--hint', (1 - ramp(p, 0, .035)).toFixed(3));
  }
  let colsCache = null;
  function root_cols() { return colsCache || (colsCache = Array.from(document.querySelectorAll('#title .tc'))); }

  /* ---------- main loop ---------- */
  let ticking = false;
  function update() {
    ticking = false;
    const y = window.scrollY;
    const film = y * .5;
    neUpdate();
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      const r = b.getBoundingClientRect();
      if (!r.height || r.top > vh * 1.05 || r.bottom < -vh * .1) continue;
      const pinned = sticky.get(b);
      const span = Math.max(1, r.height - (pinned ? 2 : 1) * vh);
      const inn = clamp(1 - r.top / vh);
      const hold = clamp(-r.top / span);
      const out = pinned ? clamp(1 - (r.bottom - vh) / vh) : 0;
      const life = pinned ? clamp((vh - r.top) / r.height) : clamp((vh - r.top) / (r.height + vh));
      const s = b.style;
      s.setProperty('--in', inn.toFixed(4));
      s.setProperty('--hold', hold.toFixed(4));
      s.setProperty('--out', out.toFixed(4));
      s.setProperty('--life', life.toFixed(4));
      s.setProperty('--film', film.toFixed(1));
      /* sentence reveal progress */
      s.setProperty('--r', clamp((inn - .4) * 1.5 + hold * 1.2).toFixed(4));
      if (T && b === T.root) titleUpdate(hold);
    }
  }
  /* NO EXIT on the corridor wall: on stacked (phone) layouts the writing surfaces as the photograph itself travels up the screen */
  const corPhoto = document.querySelector('.sp--cor .cor-photo');
  const corBlock = corPhoto && corPhoto.closest('.sp--cor');
  const growBlock = document.querySelector('.sp--grow');
  const growText = growBlock && growBlock.querySelector('.sp-text .pc');
  const asks = Array.from(document.querySelectorAll('.p-ask'));
  function neUpdate() {
    if (corPhoto) {
      const r = corPhoto.getBoundingClientRect();
      corBlock.style.setProperty('--wr', clamp((vh * .8 - r.top) / (vh * .35)).toFixed(4));
    }
    if (growText) {   /* the frame opens to full width only once the paragraph has been read */
      const r = growText.getBoundingClientRect();
      growBlock.style.setProperty('--g', clamp((vh * .4 - r.bottom) / (vh * .55)).toFixed(4));
    }
    asks.forEach(a => {   /* the closing question rises into view slowly */
      const r = a.getBoundingClientRect();
      a.style.setProperty('--rise', reduce ? 1 : clamp((vh * .92 - r.top) / (vh * .38)).toFixed(4));
    });
  }
  function request() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }

  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener('resize', () => { measure(); request(); });
  window.addEventListener('orientationchange', () => setTimeout(() => { measure(); request(); }, 250));
  window.addEventListener('load', () => { measure(); request(); });

  measure();
  if (reduce) {
    blocks.forEach(b => { b.style.setProperty('--in', 1); b.style.setProperty('--hold', 1); b.style.setProperty('--r', 1); b.style.setProperty('--life', .5); });
    if (T) titleUpdate(1);
  } else {
    update();
    /* the first caption fades in on load without any scrolling */
    const t0 = performance.now();
    (function intro() { update(); if (performance.now() - t0 < 1800) requestAnimationFrame(intro); })();
  }
})();

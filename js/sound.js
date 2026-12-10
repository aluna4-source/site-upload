/* Born Into Injustice — optional background soundtrack.
   One continuous ambient recording for the whole page. OFF until the visitor presses the sound button.
   It fades in gently, keeps playing (never restarts, never changes track) while scrolling, loops by crossfade,
   and fades to complete silence during the final return to the child, before the closing question.
   Recording and licence: assets/audio/CREDITS.txt (also shown at the end of the page). */
(function () {
  'use strict';
  var btn = document.getElementById('snd');
  if (!btn) return;

  /* iOS Safari ignores audio.volume (it is read-only there). Where that is the case, each <audio> element is routed through a Web Audio
     GainNode, which does honour volume, so fades and the low level work on iPhone and iPad too. Elsewhere plain audio.volume is used. */
  var probe = new Audio(); probe.volume = 0.5;
  var viaGraph = probe.volume !== 0.5, AC = window.AudioContext || window.webkitAudioContext, ctx = null, gains = [];
  if (viaGraph && !AC) { btn.hidden = true; return; }   // no way to control volume at all: offer no sound rather than play it loudly

  var TRACK = { src: 'assets/audio/ambient.m4a', xf: 8, peak: 0.06 };   // peak = playback volume while reading (kept very low)

  /* Level 0..1 by position: section index in ORDER + progress through it. Full until the final return, then a slow fade to nothing.
     16 = final return (Los olvidados), where the child comes back; the closing question appears at its very end. */
  var ORDER = ['title', 'thesis', 's08', 's10', 's12', 's14', 's18', 's20', 's22', 's26', 's28', 's32', 's34', 's36', 's40', 's42', 's45', 'bibliography'];
  var SCORE = [[0, 1], [15.75, 1], [16.4, 0], [17, 0]];

  var master = 0, masterTarget = 0, on = false, timer = null, last = 0, vh = window.innerHeight, unlocked = false, level = 0, cur = 0, blocks = null, failed = false;
  var el = [];

  function mk() { var a = new Audio(TRACK.src); a.preload = 'auto'; a.loop = false; a.setAttribute('playsinline', ''); if (!viaGraph) a.volume = 0; a.addEventListener('error', function () { failed = true; }); return a; }
  function env(a) {                                  // equal-power fade at both ends of each pass, so the loop point is a crossfade
    var d = a.duration, t = a.currentTime;
    if (!isFinite(d) || d < TRACK.xf * 3) return 1;
    return Math.sqrt(Math.max(0, Math.min(1, t / TRACK.xf, (d - t) / TRACK.xf)));
  }
  function interp(pts, u) {
    if (u <= pts[0][0]) return pts[0][1];
    for (var i = 1; i < pts.length; i++) if (u <= pts[i][0]) { var a = pts[i - 1], b = pts[i]; return a[1] + (b[1] - a[1]) * (u - a[0]) / (b[0] - a[0]); }
    return pts[pts.length - 1][1];
  }
  function position() {
    if (!blocks) blocks = ORDER.map(function (id) { return document.getElementById(id); });
    var u = 0, mid = vh * 0.5;
    for (var i = 0; i < blocks.length; i++) {
      if (!blocks[i]) continue;
      var r = blocks[i].getBoundingClientRect();
      if (r.top <= mid) u = i + Math.max(0, Math.min(1, (mid - r.top) / Math.max(r.height, 1)));
    }
    return u;
  }
  function setVol(i, v) {
    var a = el[i];
    if (!viaGraph) { a.volume = v; return; }
    gains[i].gain.setTargetAtTime(v, ctx.currentTime, 0.08);
  }
  function pauseAll() { el.forEach(function (a, i) { a.pause(); setVol(i, 0); }); }
  function step() {
    var now = performance.now(), dt = Math.min(0.5, (now - last) / 1000); last = now;
    if (failed) { clearInterval(timer); timer = null; return; }
    master += (masterTarget - master) * (1 - Math.exp(-dt / (masterTarget ? 2.5 : 0.6)));   // slow fade in, quicker (still smooth) mute
    level += (interp(SCORE, position()) - level) * (1 - Math.exp(-dt / 1.5));
    var v = level * master * TRACK.peak, A = el[cur], B = el[1 - cur];
    if (v <= 0.0003) { if (!on && master < 0.002 || level < 0.002) pauseAll(); if (!on && master < 0.002) { clearInterval(timer); timer = null; } return; }
    if (A.paused) A.play().catch(function () {});
    var d = A.duration;
    if (isFinite(d) && d - A.currentTime <= TRACK.xf && B.paused) { B.currentTime = 0; B.play().catch(function () {}); }
    if (isFinite(d) && A.currentTime >= d - 0.05) { A.pause(); A.currentTime = 0; cur = 1 - cur; }
    el.forEach(function (a, i) { setVol(i, a.paused ? 0 : Math.max(0, Math.min(1, v * env(a)))); });
  }

  function setOn(v) {
    on = v; masterTarget = v ? 1 : 0;
    btn.setAttribute('aria-pressed', String(v)); btn.classList.toggle('is-on', v);
    btn.setAttribute('aria-label', v ? 'Mute sound' : 'Enable sound');
    var l = btn.querySelector('.snd-label'); if (l) l.textContent = v ? 'Sound on' : 'Enable sound';
    if (viaGraph && ctx && ctx.state === 'suspended') ctx.resume();
    if (!timer && unlocked) { last = performance.now(); timer = setInterval(step, 80); }
  }
  btn.addEventListener('click', function () {
    if (!unlocked) {                    // create the audio and unlock playback inside this click, as browsers require
      el = [mk(), mk()];
      if (viaGraph) {
        ctx = new AC(); ctx.resume();
        el.forEach(function (a) { var g = ctx.createGain(); g.gain.value = 0; ctx.createMediaElementSource(a).connect(g); g.connect(ctx.destination); gains.push(g); });
      }
      el.forEach(function (a) { var p = a.play(); if (p && p.then) p.then(function () { a.pause(); a.currentTime = 0; }).catch(function () {}); });
      unlocked = true;
    }
    setOn(!on); btn.classList.add('seen');
  });
  document.addEventListener('visibilitychange', function () {
    if (!unlocked) return;
    if (document.hidden) { clearInterval(timer); timer = null; pauseAll(); }
    else if (on && !timer) { if (viaGraph && ctx) ctx.resume(); last = performance.now(); timer = setInterval(step, 80); }
  });
  window.addEventListener('resize', function () { vh = window.innerHeight; });
  function intro() { btn.classList.toggle('snd--intro', window.scrollY < vh * 0.5 && !btn.classList.contains('seen')); }
  window.addEventListener('scroll', intro, { passive: true }); intro();
})();

/* Hibernian Recruitment: Navigation, Hero-Zeitraffer, Mailformular */
(function () {
  var top = document.querySelector('[data-top]');
  var burger = document.querySelector('[data-burger]');
  var nav = document.getElementById('nav');

  if (burger && nav) {
    burger.addEventListener('click', function () {
      var open = burger.getAttribute('aria-expanded') !== 'true';
      burger.setAttribute('aria-expanded', open);
      nav.classList.toggle('is-open', open);
      document.body.classList.toggle('nav-open', open);
    });
    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) { burger.setAttribute('aria-expanded', 'false'); nav.classList.remove('is-open'); document.body.classList.remove('nav-open'); }
    });
  }
  if (top) {
    var onScroll = function () { top.classList.toggle('is-scrolled', window.scrollY > 4); };
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  }

  /* Mailformular: baut eine Mail im eigenen Mailprogramm, ueberträgt nichts */
  var form = document.querySelector('[data-mailform]');
  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = form.elements;
      var subject = f.subject.value || 'Anfrage über die Website';
      var body = f.msg.value + '\n\n' + f.name.value + '\n' + f.mail.value;
      window.location.href = 'mailto:' + form.getAttribute('data-to') + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
    });
  }

  /* Hero: Zeitraffer am Friedensengel vom Nachmittag in die blaue Stunde, die Laternen gehen an.
     Bildfolge aus dem Higgsfield-Video (tools/build_frames.py), gezeichnet auf eine Leinwand.
     Desktop: Abschnitt bleibt stehen (GSAP ScrollTrigger, pin), bis der Zeitraffer durch ist und das
     Endbild kurz gestanden hat; Darstellung ist reine Funktion des Scrollfortschritts.
     Schmale Bildschirme: ruhiger automatischer Ablauf nach dem Laden.
     Touch: jedes 2. Bild, einmal entpackt und in Anzeigegröße vorgerendert (iOS wirft sonst entpackte Bilder weg). */
  var hero = document.querySelector('[data-hero]');
  if (!hero) return;
  var media = hero.querySelector('.hero__media');
  var canvas = hero.querySelector('[data-canvas]');
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  var N = +hero.getAttribute('data-n') || 1;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var touch = window.matchMedia('(pointer: coarse)').matches;
  var wideMQ = window.matchMedia('(min-width: 961px)');
  var STEP = touch ? 2 : 1, MEM = 140e6, FX = 0.78, FY = 0.4, F_END = 0.84;
  var set = wideMQ.matches ? 'd' : 'm';
  var list = [];
  for (var i = 0; i < N; i += STEP) list.push(i);
  if (list[list.length - 1] !== N - 1) list.push(N - 1);
  var n = list.length, frames = new Array(n);
  var cw = 0, ch = 0, dpr = 1, prog = reduce ? 1 : 0, dirty = true, lastKey = '';
  function src(k) { return hero.getAttribute('data-base') + set + '/f_' + ('00' + (list[k] + 1)).slice(-3) + '.webp'; }
  function clamp(v) { return Math.min(1, Math.max(0, v)); }
  function fit(iw, ih) {
    var s = Math.max(cw / iw, ch / ih), dw = iw * s, dh = ih * s;
    return { dw: dw, dh: dh, dx: (cw - dw) * FX, dy: (ch - dh) * FY };   /* wie object-position 78% 40% des Standbilds */
  }
  function resize() {
    var nd = Math.min(window.devicePixelRatio || 1, 2), nw = media.clientWidth, nh = media.clientHeight;
    if (nw === cw && nh === ch && nd === dpr) return;
    dpr = nd; cw = nw; ch = nh;
    canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
    lastKey = ''; dirty = true;
  }
  function prerender(img) {
    var iw = img.naturalWidth, ih = img.naturalHeight, w = Math.min(iw, Math.ceil(fit(iw, ih).dw * dpr)), max = MEM / 4 / n;
    if (w * (w * ih / iw) > max) w = Math.floor(Math.sqrt(max * iw / ih));
    var c = document.createElement('canvas'); c.width = w; c.height = Math.round(w * ih / iw);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c;
  }
  function load() {
    var order = [0, n - 1], next = 0;
    [8, 4, 2, 1].forEach(function (s) { for (var k = 0; k < n; k += s) if (order.indexOf(k) < 0) order.push(k); });
    function pump() {
      if (next >= order.length) return;
      var k = order[next++], img = new Image(), tries = 0;
      img.decoding = 'async';
      img.onload = function () {
        var done = function () {
          if (!cw) resize();
          frames[k] = touch ? prerender(img) : img;
          if (k === (reduce ? n - 1 : 0)) hero.classList.add('is-ready');
          dirty = true; pump();
        };
        if (touch && img.decode) img.decode().then(done, done); else done();
      };
      img.onerror = function () { if (++tries < 3) setTimeout(function () { img.src = src(k) + '?r=' + tries; }, 400 * tries); else pump(); };
      img.src = src(k);
    }
    for (var j = 0; j < 6; j++) pump();
  }
  function near(k) {
    if (frames[k]) return frames[k];
    for (var d = 1; d < n; d++) { if (frames[k - d]) return frames[k - d]; if (frames[k + d]) return frames[k + d]; }
    return null;
  }
  function W(img) { return img.naturalWidth || img.width; }
  function H(img) { return img.naturalHeight || img.height; }
  function draw() {
    var fi = clamp(prog / F_END) * (n - 1), i0 = Math.floor(fi), i1 = Math.min(n - 1, i0 + 1), t = fi - i0;
    var a = near(i0);
    if (!a || !cw) return;
    var b = (t > 0.02 && frames[i1]) ? frames[i1] : null;
    var key = i0 + '|' + (b ? t.toFixed(2) : 0) + '|' + cw + 'x' + ch + '|' + (a === frames[i0]);
    if (key === lastKey) return;
    var g = fit(W(a), H(a));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1; ctx.drawImage(a, g.dx, g.dy, g.dw, g.dh);
    /* Zeitraffer ohne schnelle Bewegung: weiches Überblenden zwischen Nachbarbildern */
    if (b) { ctx.globalAlpha = t; ctx.drawImage(b, g.dx, g.dy, g.dw, g.dh); ctx.globalAlpha = 1; }
    lastKey = key;
  }
  function render() { if (dirty) { dirty = false; draw(); } requestAnimationFrame(render); }
  window.addEventListener('resize', resize, { passive: true });
  window.__heroStats = function () { var f = frames.filter(Boolean); return { set: set, touch: touch, of: n, frames: f.length, prog: prog }; };
  resize(); load(); requestAnimationFrame(render);
  if (reduce) return;

  function init() {
    if (window.gsap && window.ScrollTrigger && wideMQ.matches) {
      gsap.registerPlugin(ScrollTrigger);
      var state = { p: 0 };
      gsap.to(state, { p: 1, ease: 'none', onUpdate: function () { prog = state.p; dirty = true; },
        scrollTrigger: { trigger: hero, start: 'top top+=' + (top ? top.offsetHeight : 0), end: '+=160%', pin: true, scrub: 0.6, anticipatePin: 1, invalidateOnRefresh: true } });
    } else {
      /* Autoplay: erst ruhig stehen, dann über 8 s in die blaue Stunde */
      var t0 = null, dur = 8000, delay = 1500;
      var go = function (ts) {
        if (!frames[n - 1] || !frames[0]) { requestAnimationFrame(go); return; }
        if (t0 === null) t0 = ts;
        var p = clamp((ts - t0 - delay) / dur);
        prog = p * F_END + (p >= 1 ? 1 - F_END : 0); dirty = true;
        if (p < 1) requestAnimationFrame(go);
      };
      requestAnimationFrame(go);
    }
  }
  if (document.readyState === 'complete') init(); else window.addEventListener('load', init);
})();

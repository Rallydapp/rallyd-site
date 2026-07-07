/* Rallyd marketing site — vanilla JS, no dependencies.
   Modules: theme, nav glass + orbs, reveals + count-ups, hero canvas rally,
   hero watch scorer, sticky steps. All motion respects prefers-reduced-motion. */
(function () {
  'use strict';

  var rmQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  function reducedMotion() { return rmQuery.matches; }

  /* ---------------- Theme ---------------- */
  var THEME_META = { carbon: '#0A0A0A', plasma: '#0A0612', clay: '#F1EAE0' };
  var themeButtons = document.querySelectorAll('[data-set-theme]');
  var metaTheme = document.getElementById('metaTheme');
  var themeListeners = [];

  function applyTheme(name) {
    document.documentElement.dataset.theme = name;
    if (metaTheme) metaTheme.setAttribute('content', THEME_META[name] || THEME_META.carbon);
    themeButtons.forEach(function (b) {
      b.setAttribute('aria-pressed', b.dataset.setTheme === name ? 'true' : 'false');
    });
    try { localStorage.setItem('rallyd-theme', name); } catch (e) { /* private mode */ }
    themeListeners.forEach(function (fn) { fn(); });
  }

  themeButtons.forEach(function (b) {
    b.addEventListener('click', function () { applyTheme(b.dataset.setTheme); });
  });
  // Sync button state with whatever the inline head script applied.
  (function () {
    var current = document.documentElement.dataset.theme || 'carbon';
    themeButtons.forEach(function (b) {
      b.setAttribute('aria-pressed', b.dataset.setTheme === current ? 'true' : 'false');
    });
    if (metaTheme) metaTheme.setAttribute('content', THEME_META[current] || THEME_META.carbon);
  })();

  /* ---------------- Nav glass + parallax orbs (one rAF scroll loop) ---------------- */
  var nav = document.getElementById('nav');
  var orb1 = document.querySelector('.orb--1');
  var orb2 = document.querySelector('.orb--2');
  var stepsSection = document.getElementById('watch');
  var demoStageEl = document.getElementById('demoStage');
  var scrollScheduled = false;

  function onScrollFrame() {
    scrollScheduled = false;
    var y = window.scrollY || 0;
    if (nav) nav.classList.toggle('scrolled', y > 8);
    if (!reducedMotion() && y < window.innerHeight * 1.6) {
      if (orb1) orb1.style.transform = 'translateY(' + (y * -0.08).toFixed(1) + 'px)';
      if (orb2) orb2.style.transform = 'translateY(' + (y * 0.05).toFixed(1) + 'px)';
    }
    // Geometry-driven score: numerals swell as you scroll through the steps,
    // like the app's scoring screen where the score fills the space it's given.
    if (!reducedMotion() && stepsSection && demoStageEl) {
      var rect = stepsSection.getBoundingClientRect();
      var span = rect.height - window.innerHeight;
      if (span > 0 && rect.top <= 0 && rect.bottom >= window.innerHeight) {
        var p = Math.min(1, Math.max(0, -rect.top / span));
        demoStageEl.style.setProperty('--score-grow', (1 + p * 0.2).toFixed(3));
      } else if (rect.top > 0) {
        demoStageEl.style.setProperty('--score-grow', '1');
      } else if (rect.bottom < window.innerHeight) {
        demoStageEl.style.setProperty('--score-grow', '1.2');
      }
    }
  }
  window.addEventListener('scroll', function () {
    if (!scrollScheduled) { scrollScheduled = true; requestAnimationFrame(onScrollFrame); }
  }, { passive: true });
  onScrollFrame();

  /* ---------------- Reveals + count-ups ---------------- */
  function countUp(el) {
    var target = parseInt(el.dataset.count, 10);
    if (isNaN(target)) return;
    var dur = Math.min(1800, 700 + target);
    var start = null;
    function frame(ts) {
      if (start === null) start = ts;
      var p = Math.min(1, (ts - start) / dur);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = String(Math.round(target * eased));
      if (p < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  var revealEls = document.querySelectorAll('.reveal, .stat-card');
  if ('IntersectionObserver' in window && !reducedMotion()) {
    // Zero the counters so they animate in (HTML ships final values for no-JS).
    document.querySelectorAll('[data-count]').forEach(function (el) { el.textContent = '0'; });
    var revealIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('in');
        entry.target.querySelectorAll('[data-count]').forEach(countUp);
        revealIO.unobserve(entry.target);
      });
    }, { threshold: 0.25, rootMargin: '0px 0px -8% 0px' });
    revealEls.forEach(function (el) { revealIO.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('in'); });
  }

  /* ---------------- Hero canvas: court grid + rally ---------------- */
  (function heroCanvas() {
    var cv = document.getElementById('court');
    var hero = document.getElementById('hero');
    if (!cv || !hero || !cv.getContext) return;
    var ctx = cv.getContext('2d');
    var W = 0, H = 0, dpr = 1, rafId = null, visible = false, lastTs = null;
    var accent = '#7CFC00', lineRGB = '250,250,250', accentRGB = '124,252,0';

    function hexToRgb(hex) {
      var m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex.trim());
      return m ? parseInt(m[1], 16) + ',' + parseInt(m[2], 16) + ',' + parseInt(m[3], 16) : null;
    }
    function readColors() {
      var cs = getComputedStyle(document.documentElement);
      var a = cs.getPropertyValue('--accent').trim() || '#7CFC00';
      accent = a;
      accentRGB = hexToRgb(a) || '124,252,0';
      var isLight = (document.documentElement.dataset.theme === 'clay');
      lineRGB = isLight ? '42,27,16' : '250,250,250';
    }

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = hero.clientWidth; H = hero.clientHeight;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    // Rally state: ball arcs left <-> right across a court drawn mid-canvas.
    var court = {};
    function layoutCourt() {
      var cw = Math.min(W * 0.86, 1400), ch = Math.min(H * 0.5, 460);
      court.x = (W - cw) / 2; court.y = (H - ch) / 2 + H * 0.06;
      court.w = cw; court.h = ch;
    }
    var ball = { t: 0, dur: 1300, from: null, to: null, arc: 120 };
    var trail = [];
    var flashes = [];

    function sideX(side) { return court.x + (side === 0 ? court.w * (0.06 + Math.random() * 0.16) : court.w * (0.78 + Math.random() * 0.16)); }
    function courtY() { return court.y + court.h * (0.2 + Math.random() * 0.6); }
    function newLeg(firstSide) {
      var side = ball.to ? (ball.to.side === 0 ? 1 : 0) : firstSide;
      ball.from = ball.to || { x: sideX(side === 0 ? 1 : 0), y: courtY(), side: side === 0 ? 1 : 0 };
      ball.to = { x: sideX(side), y: courtY(), side: side };
      ball.arc = court.h * (0.45 + Math.random() * 0.5);
      ball.dur = 1100 + Math.random() * 500;
      ball.t = 0;
    }
    function ballPos(t) {
      var x = ball.from.x + (ball.to.x - ball.from.x) * t;
      var y = ball.from.y + (ball.to.y - ball.from.y) * t - Math.sin(Math.PI * t) * ball.arc;
      return { x: x, y: y };
    }

    function drawCourt() {
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(' + lineRGB + ',0.10)';
      var x = court.x, y = court.y, w = court.w, h = court.h;
      ctx.strokeRect(x, y, w, h);                                    // baselines + sidelines
      line(x, y + h * 0.14, x + w, y + h * 0.14);                    // singles lines
      line(x, y + h * 0.86, x + w, y + h * 0.86);
      line(x + w * 0.27, y + h * 0.14, x + w * 0.27, y + h * 0.86);  // service lines
      line(x + w * 0.73, y + h * 0.14, x + w * 0.73, y + h * 0.86);
      line(x + w * 0.27, y + h * 0.5, x + w * 0.73, y + h * 0.5);    // centre service line
      ctx.strokeStyle = 'rgba(' + lineRGB + ',0.20)';
      ctx.lineWidth = 1.5;
      line(x + w / 2, y - h * 0.06, x + w / 2, y + h + h * 0.06);    // the net
    }
    function line(x1, y1, x2, y2) {
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      drawCourt();
      // trail
      for (var i = 0; i < trail.length; i++) {
        var p = trail[i];
        var k = (i + 1) / trail.length;
        ctx.beginPath();
        ctx.fillStyle = 'rgba(' + accentRGB + ',' + (0.38 * k * k).toFixed(3) + ')';
        ctx.arc(p.x, p.y, 1.2 + 3.4 * k, 0, Math.PI * 2);
        ctx.fill();
      }
      // bounce flashes
      for (var f = flashes.length - 1; f >= 0; f--) {
        var fl = flashes[f];
        fl.t += 0.045;
        if (fl.t >= 1) { flashes.splice(f, 1); continue; }
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(' + accentRGB + ',' + (0.5 * (1 - fl.t)).toFixed(3) + ')';
        ctx.lineWidth = 1.5;
        ctx.arc(fl.x, fl.y, 4 + fl.t * 26, 0, Math.PI * 2);
        ctx.stroke();
      }
      // ball
      var pos = ballPos(Math.min(ball.t, 1));
      ctx.save();
      ctx.shadowColor = accent;
      ctx.shadowBlur = 18;
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function tick(ts) {
      rafId = null;
      if (!visible) return;
      if (lastTs === null) lastTs = ts;
      var dt = Math.min(48, ts - lastTs);
      lastTs = ts;
      ball.t += dt / ball.dur;
      var pos = ballPos(Math.min(ball.t, 1));
      trail.push(pos);
      if (trail.length > 26) trail.shift();
      if (ball.t >= 1) {
        flashes.push({ x: ball.to.x, y: ball.to.y, t: 0 });
        newLeg(0);
      }
      draw();
      rafId = requestAnimationFrame(tick);
    }

    function staticFrame() {
      // One believable mid-rally frame for reduced motion / fallback.
      resize(); layoutCourt(); readColors();
      newLeg(0);
      ball.t = 0.55;
      trail = [];
      for (var i = 18; i >= 0; i--) trail.push(ballPos(Math.max(0, 0.55 - i * 0.025)));
      draw();
    }

    function start() {
      if (reducedMotion()) { staticFrame(); return; }
      if (rafId === null) { lastTs = null; rafId = requestAnimationFrame(tick); }
    }
    function stop() {
      if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
    }

    resize(); layoutCourt(); readColors(); newLeg(0);
    window.addEventListener('resize', function () { resize(); layoutCourt(); if (reducedMotion() || !visible) staticFrame(); });
    themeListeners.push(function () { readColors(); if (reducedMotion() || !visible) staticFrame(); });
    rmQuery.addEventListener && rmQuery.addEventListener('change', function () { stop(); visible ? start() : staticFrame(); });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          visible = e.isIntersecting;
          visible ? start() : stop();
        });
      }, { threshold: 0.05 }).observe(hero);
    } else {
      visible = true; start();
    }
    if (reducedMotion()) staticFrame();
  })();

  /* ---------------- Hero watch: live doubles scorer loop (~12s) ---------------- */
  (function heroWatch() {
    var watch = document.getElementById('heroWatch');
    if (!watch) return;
    var screen = document.getElementById('heroScreen');
    var score = document.getElementById('wScore');
    var games = document.getElementById('wGames');
    var banner = document.getElementById('wBanner');
    var serve = document.getElementById('wServe');
    var quads = { you: 'qYou', partner: 'qPartner', opp1: 'qOpp1', opp2: 'qOpp2' };

    // Tennis doubles, set 2, your pair 5-4 up, opponents serving: break to win.
    var SEQ = [
      { score: '0 – 0',    games: 'SET 2 · 5–4', banner: null,          serve: 'opp1' },
      { score: '15 – 0',   tap: 'you' },
      { score: '15 – 15',  tap: 'opp1' },
      { score: '30 – 15',  tap: 'partner' },
      { score: '40 – 15',  tap: 'you',     banner: 'MATCH POINT' },
      { score: '40 – 30',  tap: 'opp2',    banner: 'MATCH POINT' },
      { score: 'GAME',     tap: 'you',     banner: null, games: 'SET 2 · 6–4', win: true },
      { score: '6–4 · 6–4', banner: 'MATCH WON', win: true },
      { score: '6–4 · 6–4', banner: 'MATCH WON', win: true },
      { score: '0 – 0',    games: 'SET 2 · 5–4', banner: null,          serve: 'opp1' }
    ];
    var STEP_MS = 1200;
    var idx = 0, timer = null, visible = false;

    function ripple(name) {
      var q = document.getElementById(quads[name]);
      if (!q) return;
      q.classList.remove('is-tap');
      void q.offsetWidth; // restart animation
      q.classList.add('is-tap');
      setTimeout(function () { q.classList.remove('is-tap'); }, 650);
    }

    function applyStep(s) {
      if (s.score !== undefined) {
        score.textContent = s.score;
        score.classList.remove('tick');
        void score.offsetWidth;
        score.classList.add('tick');
      }
      if (s.games !== undefined) games.textContent = s.games;
      if (s.tap) ripple(s.tap);
      if (s.banner !== undefined) {
        if (s.banner) {
          banner.hidden = false;
          banner.textContent = s.banner;
          banner.classList.add('show');
        } else {
          banner.classList.remove('show');
        }
      }
      if (s.serve !== undefined) { serve.dataset.at = s.serve; serve.classList.remove('hide'); }
      screen.classList.toggle('win', !!s.win);
      serve.classList.toggle('hide', !!s.win);
    }

    function next() {
      applyStep(SEQ[idx]);
      idx = (idx + 1) % SEQ.length;
      timer = setTimeout(next, STEP_MS);
    }
    function start() {
      if (reducedMotion()) { staticFrame(); return; }
      if (timer === null) next();
    }
    function stop() {
      if (timer !== null) { clearTimeout(timer); timer = null; }
    }
    function staticFrame() {
      stop();
      score.textContent = '40 – 30';
      games.textContent = 'SET 2 · 5–4';
      banner.hidden = false;
      banner.textContent = 'MATCH POINT';
      banner.classList.add('show');
      serve.dataset.at = 'opp1';
      serve.classList.remove('hide');
      screen.classList.remove('win');
    }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          visible = e.isIntersecting;
          visible ? start() : stop();
        });
      }, { threshold: 0.2 }).observe(watch);
    } else {
      start();
    }
    rmQuery.addEventListener && rmQuery.addEventListener('change', function () {
      stop();
      reducedMotion() ? staticFrame() : (visible && start());
    });
    if (reducedMotion()) staticFrame();
  })();

  /* ---------------- Sticky steps: light up + switch the demo watch ---------------- */
  (function steps() {
    var stage = document.getElementById('demoStage');
    var stepEls = document.querySelectorAll('.step');
    if (!stage || !stepEls.length) return;
    if (!('IntersectionObserver' in window)) {
      stepEls.forEach(function (s) { s.classList.add('active'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var n = entry.target.dataset.step;
        stage.dataset.state = n;
        stepEls.forEach(function (s) { s.classList.toggle('active', s === entry.target); });
      });
    }, { rootMargin: '-42% 0px -42% 0px', threshold: 0 });
    stepEls.forEach(function (s) { io.observe(s); });
    if (reducedMotion()) stepEls.forEach(function (s) { s.classList.add('active'); });
  })();

})();

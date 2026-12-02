/* ============ VajraMesh — shared behavior ============
   Mesh engine (3D wireframe fabric), network topology,
   nav, meter, count-up, reveals. No dependencies. */
(function () {
  'use strict';
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var TAU = Math.PI * 2;

  /* ---------- theme (dark / light) ---------- */
  var MP = { line: '201,162,39', bright: '233,199,102', dot: '237,231,216', label: '169,162,146', bg: '10,12,18' };
  function hexRgb(hx) {
    var m = /^#?([0-9a-f]{6})$/i.exec(String(hx || '').trim());
    if (!m) return null;
    var n = parseInt(m[1], 16);
    return (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255);
  }
  var MESH_INSTANCES = [];
  function loadMeshPal() {
    try {
      var cs = getComputedStyle(document.documentElement);
      MP.line = cs.getPropertyValue('--mesh-line').trim() || MP.line;
      MP.bright = cs.getPropertyValue('--mesh-bright').trim() || MP.bright;
      MP.dot = cs.getPropertyValue('--mesh-dot').trim() || MP.dot;
      MP.label = cs.getPropertyValue('--mesh-label').trim() || MP.label;
      var bgr = hexRgb(cs.getPropertyValue('--bg'));
      if (bgr) MP.bg = bgr;
    } catch (e) {}
  }
  function themeName() {
    try { var s = localStorage.getItem('vm-theme'); if (s === 'light' || s === 'dark') return s; } catch (e) {}
    return (window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches) ? 'light' : 'dark';
  }
  function applyTheme(t, persist) {
    document.documentElement.setAttribute('data-theme', t);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t === 'light' ? '#F5F1E6' : '#0B0A08');
    // lockups (vector, brand/logo/): ink on light paper, reversed (cream) on dark
    var src = t === 'light' ? '/assets/logo-lockup.svg' : '/assets/logo-lockup-reversed.svg';
    Array.prototype.forEach.call(document.querySelectorAll('.brand img, .foot-brand img'), function (im) {
      if (im.getAttribute('src') !== src) im.src = src;
    });
    if (tbtn) tbtn.textContent = t === 'light' ? 'dark' : 'light';
    if (persist) { try { localStorage.setItem('vm-theme', t); } catch (e) {} }
    loadMeshPal();
    Array.prototype.forEach.call(MESH_INSTANCES, function (m) { if (m.retheme) m.retheme(); });
  }
  loadMeshPal();
  var tbtn = document.getElementById('theme-toggle');
  applyTheme(themeName(), false);
  if (tbtn) tbtn.addEventListener('click', function () {
    applyTheme(document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light', true);
  });

  /* ---------- header / progress / nav ---------- */
  var header = document.querySelector('header');
  var bar = document.getElementById('progress');
  function onScroll() {
    var y = window.scrollY || document.documentElement.scrollTop;
    if (header) header.classList.toggle('scrolled', y > 16);
    var h = document.documentElement.scrollHeight - window.innerHeight;
    if (bar) bar.style.width = (h > 0 ? (y / h) * 100 : 0) + '%';
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  var burger = document.querySelector('.burger');
  var nav = document.getElementById('nav');
  if (burger && nav) {
    burger.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    nav.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () { nav.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); });
    });
  }

  /* ---------- reveals ---------- */
  var revs = Array.prototype.slice.call(document.querySelectorAll('.reveal'));
  var forceAll = document.location.hash.indexOf('reveal') !== -1;
  revs.forEach(function (el, i) { el.style.transitionDelay = ((i % 5) * 55) + 'ms'; });
  if ('IntersectionObserver' in window && !reduce && !forceAll) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
    revs.forEach(function (el) { io.observe(el); });
  } else {
    revs.forEach(function (el) { el.classList.add('in'); });
  }

  /* ---------- stat count-up ---------- */
  function countUp(el) {
    var target = parseInt(el.getAttribute('data-count'), 10) || 0;
    var node = el.firstChild;
    if (reduce || !node) { if (node) node.nodeValue = String(target); return; }
    var dur = 1000, t0 = null;
    function step(t) {
      if (t0 === null) t0 = t;
      var p = Math.min(1, (t - t0) / dur);
      node.nodeValue = String(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  var statsRow = document.querySelector('.stats');
  if (statsRow) {
    if ('IntersectionObserver' in window && !reduce) {
      var cio = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (e.isIntersecting) { document.querySelectorAll('.stat .n').forEach(countUp); cio.unobserve(statsRow); }
        });
      }, { threshold: 0.35 });
      cio.observe(statsRow);
    } else {
      document.querySelectorAll('.stat .n').forEach(function (el) {
        if (el.firstChild) el.firstChild.nodeValue = el.getAttribute('data-count');
      });
    }
  }


  /* ---------- live meter (demo) ---------- */
  var mUptime = document.getElementById('m-uptime');
  var mSec = document.getElementById('m-sec');
  if (mUptime) {
    var t = 254, sec = 151;   // uptime · metered gpu-seconds
    function pad(n) { return n < 10 ? '0' + n : '' + n; }
    function fmt(s) { return pad(Math.floor(s / 60)) + ':' + pad(s % 60); }
    if (reduce) { mUptime.textContent = fmt(t); if (mSec) mSec.textContent = fmt(sec); }
    else setInterval(function () {
      t += 1; sec += 1;
      mUptime.textContent = fmt(t);
      if (mSec) mSec.textContent = fmt(sec);
    }, 1000);
  }
  var utilBar = document.getElementById('m-util');
  var utilPct = document.getElementById('m-util-pct');
  var mlog = document.getElementById('m-log');
  if (utilBar && !reduce) {
    var mReq = document.getElementById('m-req');
    setInterval(function () {
      var u = 58 + Math.round(Math.random() * 36);
      utilBar.style.width = u + '%';
      if (utilPct) utilPct.textContent = u;
      if (mReq) mReq.textContent = (1.1 + Math.random() * 0.7).toFixed(1) + 'k';
    }, 1800);
    if (mlog) {
      var logs = [
        'tenant-3 \u2192 claude \u00b7 2.1s',
        'tenant-1 \u2192 vllm/qwen3.8 \u00b7 4.7s',
        'notebook-2 \u2192 vllm/llama3 \u00b7 1.2s',
        'tenant-5 \u2192 claude \u00b7 0.8s',
        'tenant-8 \u2192 vllm/qwen3.8 \u00b7 3.3s'
      ];
      var li = 0;
      setInterval(function () {
        li = (li + 1) % logs.length;
        mlog.style.opacity = 0;
        setTimeout(function () { mlog.innerHTML = logs[li]; mlog.style.opacity = 1; }, 350);
      }, 2600);
    }
  }

  /* ================================================================
     MESH — a 3D wireframe fabric: a deforming grid plane in
     perspective, with traveling ripples from GPU hubs and traffic
     packets flowing to the near edge. This is the product, drawn.
     ================================================================ */
  function Mesh(canvas) {
    var hero = canvas.parentElement;
    var ctx = canvas.getContext('2d');
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = 0, h = 0;
    var mode = canvas.getAttribute('data-mode') || 'hero';
    var sub = mode !== 'hero';   // subpage header strip
    // per-page strip variants (inspired by CoreValley's per-page scenes,
    // grounded in VajraMesh's own metaphors — not copies of them):
    //  lost    404: the line goes quiet; the pointer re-traces the route
    //  chip    hardware: brighter "die" clusters on the field
    //  planes  platform: the terrain terraces into orchestration layers
    //  flow    how: requests stream left→right through a pipeline lane
    //  arrival contact: denser traffic, faster fronts — the mesh expects you
    var CFG = ({
      hero:    { band: 1,   bandRate: 0.166, packets: 0,   rip: 8,  jit: 6, alpha: 1 },
      sub:     { band: 1,   bandRate: 0.166, packets: 0,   rip: 10, jit: 6, alpha: 1 },
      lost:    { band: 0,   bandRate: 0,     packets: -1,  rip: 14, jit: 8, alpha: 0.55, scatter: 1.8, route: 1 },
      chip:    { band: 0,   bandRate: 0.166, packets: 0,   rip: 12, jit: 8, alpha: 1, cores: 1 },
      planes:  { band: 1,   bandRate: 0.166, packets: 0,   rip: 10, jit: 6, alpha: 1, shelves: 1 },
      flow:    { band: 0,   bandRate: 0,     packets: -2,  rip: 12, jit: 8, alpha: 0.9, lanes: 1 },
      arrival: { band: 1.5, bandRate: 0.25,  packets: 7,   rip: 5,  jit: 4, alpha: 1, hot: 1 }
    })[mode] || { band: 1, bandRate: 0.166, packets: 0, rip: 8, jit: 6, alpha: 1 };

    // plane parameters
    var ROWS = sub ? 30 : 60, COLS = sub ? 80 : 108; // dense fine dot field (trimmed for 60fps: flat projection spreads overdraw wider)
    var ZN = 20, DZ = 0.08;                           // FLAT perspective: near:far scale ~1.3× — no funnel/trapezoid (that read as a skew)
    var XW = 0;                                       // plane half-width, fit to canvas width in fitPlane()
    var AMP = sub ? 0.08 : 0.15;                     // down with tighter row spacing (no heat shimmer)
    var F0 = 1.18;                                    // focal length, × canvas height
    var scN = 0, scF = 0, CHS = 0, yBase = 0;        // plane fit, solved in resize()

    // GPU hubs (grid col, row) — where ripples are born (anchored to the 120×68 hero grid)
    var hubs = [
      { c: 24, r: 39, name: 'L4' },
      { c: 56, r: 23, name: 'H200' },
      { c: 80, r: 34, name: 'RTX PRO 6000' }
    ];

    var ripples = [];
    var packets = [];
    var nextRipple = 5;
    var streamR = 0, route = null, sweep = null, CORE = [];

    function wave(r, c, t) {
      var z = r * DZ, x = c * 0.34;
      // STATIC terrain: the relief is a fixed function of position, so the
      // dots never migrate (traveling phases read as "dots moving upward").
      // Life comes from a slow in-place breathing swell, not from drift.
      var v = Math.sin(x * 0.34) * 0.46
            + Math.sin(z * 0.30) * 0.50
            + Math.sin(x * 0.5 + z * 0.4) * 0.38
            + Math.sin(z * 0.21 + x * 0.12) * 0.5;
      v *= 0.85 + 0.15 * Math.sin(t * 0.3);
      for (var i = 0; i < ripples.length; i++) {
        var rp = ripples[i];
        var dc = c - rp.c, dr = r - rp.r;
        var d = Math.sqrt(dc * dc + dr * dr);
        var age = t - rp.t0;
        var front = age * 3.1;
        var g = (d - front) * 0.55;
        // smooth bump (a swell), not an oscillating ring — oscillation reads as water shimmer
        v += rp.amp * 0.5 * Math.exp(-g * g) * Math.exp(-age * 0.55);
      }
      v *= AMP;
      if (CFG.shelves) {
        // platform: quantize the terrain into terraced shelves — the
        // orchestration layers, drawn
        var step = AMP * 0.62;
        v = Math.round(v / step) * step;
      }
      return v;
    }

    function project(r, c, t, out) {
      var ji = r * (COLS + 1) + c;
      var rf = r + JZ[ji];
      var sc = (h * F0) / (ZN + rf * DZ);
      var near = (ROWS - r) / ROWS;   // 0 far → 1 near
      var xhalf = sc * XW;
      var cf = c + JX[ji];
      var sx = w * 0.5 + (cf / COLS - 0.5) * 2 * xhalf;
      var sy = yBase + sc * CHS - wave(r, c, t) * sc * 2.0;
      out.x = sx; out.y = sy; out.s = sc;
    }

    // Stable per-vertex jitter (CoreValley's trick: "a touch of jitter
    // breaks the moiré of a perfect grid in perspective") — precomputed,
    // so the fabric reads as woven, not graph paper
    var JX = [], JZ = [];
    (function () {
      function h2(a, b) { var s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); }
      for (var r2 = 0; r2 < ROWS; r2++) {
        for (var c2 = 0; c2 <= COLS; c2++) {
          JX.push((h2(c2 * 7.13, r2 * 3.71) - 0.5) * 0.62 * (CFG.scatter || 1));
          JZ.push((h2(r2 * 5.77 + 2.3, c2 * 9.31) - 0.5) * 0.46 * (CFG.scatter || 1));
        }
      }
    })();
    var P = [];
    var rowY = [];
    for (var r0 = 0; r0 < ROWS; r0++) { var row = []; for (var c0 = 0; c0 <= COLS; c0++) row.push({ x: 0, y: 0, s: 0 }); P.push(row); rowY.push(0); }

    // subpage strip: rescale hubs into the smaller grid
    if (sub) hubs = hubs.map(function (hb) {
      return { c: Math.max(-COLS, Math.min(COLS, Math.round(hb.c * COLS / 120))), r: Math.min(ROWS - 1, Math.round(hb.r * ROWS / 68)), name: hb.name };
    });

    // hardware: brighter "die" clusters on the field — the chip, drawn.
    // A small per-dot map: 1 = inside a die, that dot is brighter + larger.
    if (CFG.cores) {
      var spots = [[0.24, 0.52], [0.52, 0.30], [0.78, 0.62]];  // (colFrac, rowFrac; row 0 = far/top)
      CORE = new Array(ROWS);
      for (var cr = 0; cr < ROWS; cr++) CORE[cr] = new Array(COLS + 1).fill(0);
      for (var ci = 0; ci < spots.length; ci++) {
        var ac = Math.round(COLS * spots[ci][0]), ar = Math.round(ROWS * spots[ci][1]);
        for (var dr = -2; dr <= 2; dr++) {
          var rr2 = ar + dr;
          if (rr2 < 0 || rr2 >= ROWS) continue;
          for (var dc = -3; dc <= 3; dc++) {
            var cc = ac + dc;
            if (cc < 0 || cc > COLS) continue;
            CORE[rr2][cc] = 1;  // 5×7 cells — a die with a pin margin
          }
        }
      }
    }

    function spawnRipple(strength) {
      var hb = hubs[Math.floor(Math.random() * hubs.length)];
      var rc = Math.max(-COLS, Math.min(COLS, hb.c + (Math.random() * 4 - 2)));
      var rr = Math.min(ROWS - 1, Math.max(0, hb.r + (Math.random() * 2 - 1)));
      ripples.push({ c: rc, r: rr, t0: simT, amp: strength || (0.35 + Math.random() * 0.2) });
      if (ripples.length > 2) ripples.shift();
    }

    function seedPackets() {
      packets = [];
      if (CFG.lanes) {
        // how/flow: requests stream left→right through three pipeline lanes
        for (var i = 0; i < 3; i++) {
          packets.push({
            lane: Math.min(ROWS - 1, streamR + i * 2),
            c: Math.random() * COLS,
            speed: 7 + Math.random() * 6,   // cols / sec
            arrived: false
          });
        }
        return;
      }
      var n = 0;
      if (CFG.packets === -1) n = 0;                                  // lost: quiet line
      else if (CFG.packets > 0) n = w < 640 ? Math.ceil(CFG.packets / 2) : CFG.packets;  // arrival: denser traffic
      else n = w < 640 ? 3 : 5;                                         // default: a few, not a crowd
      for (var j = 0; j < n; j++) {
        packets.push({
          c: Math.floor(Math.random() * (COLS + 1)),
          r: Math.random() * ROWS,
          speed: 2.2 + Math.random() * 3.2,   // rows / sec
          arrived: false
        });
      }
    }

    var simT = 0, running = false, rafId = null, lastT = 0;

    function resize() {
      var rc = hero.getBoundingClientRect();
      w = Math.max(1, rc.width); h = Math.max(1, rc.height);
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      GR = sub ? 96 : Math.min(150, Math.max(90, w * 0.1));
      fitPlane();
      if (!sub) placeHubs();
      seedPackets();
      if (reduce) frameStatic();
    }

    // home hero: put the hubs on the OPEN field — never under the headline
    // or the meter card (a hub + label behind the H1 read as clutter).
    // Positions come from the live layout, then map back to grid cells.
    function placeHubs() {
      var copy = hero.querySelector('.hero-copy'), side = hero.querySelector('.hero-meter');
      if (!copy || !side) return;
      var hr = hero.getBoundingClientRect(), a = copy.getBoundingClientRect(), b = side.getBoundingClientRect();
      var cR = a.right - hr.left, mL = b.left - hr.left, mR = b.right - hr.left, mB = b.bottom - hr.top;
      var pts;
      if (mL - cR > 40) {
        // two columns: L4 in the right margin, H200 + RTX under the card
        // (narrow two-column widths with no margin: all three under the card)
        var cw = mR - mL;
        var lowY = Math.min(h * 0.9, mB + (h - mB) * 0.5);
        pts = w - mR > 90
          ? [[(mR + w) / 2, h * 0.3], [mL + cw * 0.22, lowY], [mL + cw * 0.72, lowY]]
          : [[mL + cw * 0.12, lowY], [mL + cw * 0.5, lowY], [mL + cw * 0.88, lowY]];
      } else {
        // stacked (mobile): labels are off below 860px anyway — keep them low
        pts = [[w * 0.2, h * 0.92], [w * 0.5, h * 0.9], [w * 0.8, h * 0.92]];
      }
      for (var i = 0; i < hubs.length; i++) {
        var g = gridAt(pts[i][0], pts[i][1]);
        hubs[i].c = g.c; hubs[i].r = Math.max(0, Math.min(ROWS - 1, g.r));
      }
    }

    // fit the fabric edge-to-edge (and past it): near row lands below the
    // canvas bottom, far row above the top — the plane fills the hero
    // completely; section edges are softened by the canvas mask
    function fitPlane() {
      var fx = h * F0;
      scN = fx / ZN;
      scF = fx / (ZN + ROWS * DZ);
      // fit the plane's half-width to the canvas so the field overflows the
      // left/right edges at EVERY depth — even coverage, no empty corners
      XW = 0.62 * w / scF;
      CHS = 1.09 * h / (scN - scF);
      yBase = 1.05 * h - scN * CHS;
      // row baseline y (wave≈0) — used for pointer → grid mapping
      for (var r = 0; r < ROWS; r++) rowY[r] = yBase + (fx / (ZN + r * DZ)) * CHS;
      // variant anchor rows: pick the grid row nearest a screen fraction
      function rowNear(fr) {
        var target = h * fr, bd = Infinity, best = 0;
        for (var rr = 0; rr < ROWS; rr++) {
          var dd = Math.abs(rowY[rr] - target);
          if (dd < bd) { bd = dd; best = rr; }
        }
        return best;
      }
      streamR = rowNear(0.55);
      if (CFG.route) {
        if (!route) route = { r: 0, lit: new Float32Array(COLS + 1), done: -1 };
        if (!sweep) sweep = { l: Infinity, r: -Infinity };
        route.r = rowNear(0.78);
      }
    }

    // traveling data band: one bright front sweeping far → near, looping —
    // in the dot field this is a light front (CoreValley's "power arrives")
    var RZ = ROWS * DZ;
    function bandAt(r, t) {
      if (!CFG.band) return 0;
      // ARRIVAL: far → near (top → bottom, toward the viewer) — matches the
      // packets and the meter's "requests arriving"; 6s loop, not a metronome
      var zb = (1 - ((t * CFG.bandRate) % 1)) * RZ;
      var d = (r * DZ - zb + RZ) % RZ;
      if (d > RZ / 2) d = RZ - d;
      var dr = d / DZ;  // in ROWS — sigma 4 rows: a thin crisp front (σ scales with DZ so the flat projection doesn't widen the swath)
      return Math.exp(-(dr * dr) / 16) * CFG.band;  // the field stays quiet between sweeps
    }

    // pointer light: damped position + presence (CoreValley's presence
    // easing); dots inside the reach are lifted and lit, with afterglow
    var gpx = 0, gpy = 0, gpT = 0, gp = 0;
    var GR = 140;
    var LIGHT_SKIP = '.meter,.meter-cta,a,button,.chip,input,textarea,select,summary';

    // DOT FIELD — no lines. ~3.2k depth-sized, depth-alpha'd dots on a
    // perspective plane, with light fronts running through them (the band,
    // hub/click ripples, the pointer). Quiet dots batch per-row into one
    // Path2D fill; lit dots batch into two alpha buckets — cheap enough
    // for Canvas2D at 60fps.
    function drawDots(t) {
      var r, c, p, near, band, a, sz, lit, glow, rl, i, rp, age, q, rx, ry2, rd, front, g, fg;
      var litSoft = new Path2D(), litStrong = new Path2D();
      for (r = 0; r < ROWS; r++) {
        near = (ROWS - r) / ROWS;
        band = bandAt(r, t);
        var quiet = new Path2D();
        var quietC = CORE.length ? new Path2D() : null;
        var quietDim = null;
        var isRoute = !!(route && r === route.r);
        var routeFlash = isRoute && route.done >= 0 && t - route.done < 1 ? 1 - (t - route.done) : 0;
        for (c = 0; c <= COLS; c++) {
          p = P[r][c];
          sz = 0.3 + 0.9 * near * near;
          var inCore = CORE.length ? CORE[r][c] : 0;
          if (inCore) sz += 0.35;
          if (isRoute) sz += 0.15;
          if (near < 0.1) {
            // far rows: tiny ghost dots, no light effects
            quiet.moveTo(p.x + sz, p.y);  // separate subpath — no implicit connector sliver
            quiet.arc(p.x, p.y, sz, 0, TAU);
            continue;
          }
          // pointer light — squared falloff + local ambient dimming below: the
          // spot must read as a defined pool of light even over bright
          // ambient (the unscrimmed right side) — otherwise it blends in
          glow = 0;
          if (gp > 0.02) {
            var dx = p.x - gpx, dy = p.y - gpy, d2 = dx * dx + dy * dy;
            if (d2 < GR * GR) {
              var fg = 1 - Math.sqrt(d2) / GR;
              glow = fg * fg * gp;
            }
          }
          // ripple fronts: rings of light running out from hubs/clicks
          rl = 0;
          for (i = 0; i < ripples.length; i++) {
            rp = ripples[i];
            age = t - rp.t0;
            if (age < 0 || age > 3) continue;
            q = P[rp.r] ? P[rp.r][rp.c] : null;
            if (!q) continue;
            rx = p.x - q.x; ry2 = p.y - q.y;
            rd = Math.sqrt(rx * rx + ry2 * ry2);
            front = age * 110;
            g = (rd - front) * 0.08;  // narrow light ring (σ ~12px)
            rl = Math.max(rl, Math.exp(-g * g) * rp.amp * (1 - age / 3));
          }
          lit = Math.min(1, band * 0.85 + glow * 1.5 + rl);
          if (isRoute) lit = Math.max(lit, Math.min(1, route.lit[c] * 0.9 + routeFlash * 0.9));
          if (lit > 0.12) {
            // lit dots: bigger, lifted off the surface, in the gold
            var sl = sz + 1.3 * lit;
            var ly = p.y - lit * 3.5 * near;
            // moveTo before each arc: separate subpaths — a Path2D filled from
            // consecutive arcs() implicitly connects the circles with straight
            // lines (fill slivers = wireframe regression); a moveTo breaks it
            if (lit > 0.5) { litStrong.moveTo(p.x + sl, ly); litStrong.arc(p.x, ly, sl, 0, TAU); }
            else { litSoft.moveTo(p.x + sl, ly); litSoft.arc(p.x, ly, sl, 0, TAU); }
          } else if (glow > 0.25) {
            // ambient under the spot dims → the pool reads as a spotlight
            if (!quietDim) quietDim = new Path2D();
            quietDim.moveTo(p.x + sz, p.y);
            quietDim.arc(p.x, p.y, sz, 0, TAU);
          } else {
            var bucket = inCore && quietC ? quietC : quiet;
            bucket.moveTo(p.x + sz, p.y);
            bucket.arc(p.x, p.y, sz, 0, TAU);
          }
        }
        // quiet dots: one fill per row (alpha = depth fade)
        a = (0.06 + near * near * 0.5) * CFG.alpha;
        if (isRoute) a = Math.min(1, a * 1.8 + 0.02);  // the route line reads as a line
        ctx.fillStyle = 'rgba(' + MP.dot + ',' + a.toFixed(3) + ')';
        ctx.fill(quiet);
        if (quietDim) {
          ctx.fillStyle = 'rgba(' + MP.dot + ',' + (a * 0.35).toFixed(3) + ')';
          ctx.fill(quietDim);
        }
        if (quietC) {
          ctx.fillStyle = 'rgba(' + MP.bright + ',' + Math.min(1, a * 1.9).toFixed(3) + ')';
          ctx.fill(quietC);
        }
      }
      // lit dots: two alpha buckets, additive-ish glow
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(' + MP.bright + ',0.26)';  // soft halo only — the core carries the front
      ctx.fill(litSoft);
      ctx.fillStyle = 'rgba(' + MP.bright + ',0.85)';
      ctx.fill(litStrong);
      ctx.globalCompositeOperation = 'source-over';
    }

    function drawHubs(t) {
      for (var i = 0; i < hubs.length; i++) {
        var hb = hubs[i];
        if (hb.r >= ROWS || hb.c < 0 || hb.c > COLS) continue;
        var p = P[hb.r][hb.c];
        if (!p) continue;
        var k = (ROWS - hb.r) / ROWS;   // nearness, for screen-space sizing
        var breathe = reduce ? 1 : (0.9 + 0.1 * Math.sin(t * 0.6 + i * 2.1));
        var glowR = (4 + 16 * k) * breathe;
        var g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, glowR);
        g.addColorStop(0, 'rgba(' + MP.bright + ',0.22)');
        g.addColorStop(1, 'rgba(' + MP.bright + ',0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(p.x, p.y, glowR, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(' + MP.bright + ',0.9)';
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.3, 1.3 + 2.2 * k), 0, TAU); ctx.fill();
        if (!sub && w > 860) {
          // label on a page-coloured plate — crisp, not scratched-on
          var ty = p.y + 12 + 7 * k;
          ctx.font = '500 9.5px "JetBrains Mono",monospace';
          var tw = ctx.measureText(hb.name).width;
          ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(' + MP.bg + ',0.55)';
          ctx.fillRect(p.x - tw / 2 - 5, ty - 9, tw + 10, 13);
          ctx.fillStyle = 'rgba(' + MP.label + ',0.92)';
          ctx.fillText(hb.name, p.x, ty + 2);
        }
      }
    }

    function drawPackets() {
      for (var i = 0; i < packets.length; i++) {
        var pk = packets[i];
        if (CFG.lanes) {
          // how/flow: requests stream left→right through the pipeline lanes
          var ll = Math.min(ROWS - 1, Math.floor(pk.lane));
          var lc = Math.floor(pk.c) % (COLS + 1);
          var p2 = P[ll] ? P[ll][lc] : null;
          if (!p2) continue;
          var k2 = (ROWS - ll) / ROWS;
          var tl = P[ll][Math.max(0, lc - 4)];
          if (tl && !reduce) {
            ctx.strokeStyle = 'rgba(' + MP.dot + ',' + (0.12 + 0.2 * k2).toFixed(2) + ')';
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(p2.x, p2.y); ctx.lineTo(tl.x, tl.y); ctx.stroke();
          }
          ctx.fillStyle = 'rgba(' + MP.bright + ',' + (0.45 + 0.45 * k2).toFixed(2) + ')';
          ctx.beginPath(); ctx.arc(p2.x, p2.y, Math.max(1.4, 1.2 + 2.4 * k2), 0, TAU); ctx.fill();
          continue;
        }
        var rr = Math.max(0, Math.min(ROWS - 1, Math.floor(pk.r)));
        var p = P[rr] ? P[rr][pk.c] : null;
        if (!p) continue;
        var k = (ROWS - rr) / ROWS;
        var sz = Math.max(1.0, 0.9 + 1.8 * k);
        // short trail toward the far side (packets travel near ← far)
        var tr = P[Math.min(ROWS - 1, rr + 4)] ? P[Math.min(ROWS - 1, rr + 4)][pk.c] : null;
        if (tr && !reduce) {
          ctx.strokeStyle = 'rgba(' + MP.dot + ',' + (0.05 + 0.12 * k).toFixed(2) + ')';
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(tr.x, tr.y); ctx.stroke();
        }
        ctx.fillStyle = 'rgba(' + MP.dot + ',' + (0.30 + 0.40 * k).toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(p.x, p.y, sz, 0, TAU); ctx.fill();
      }
    }

    // 404: after a full left→right pass, the line reads "route re-established",
    // then fades — the request made it after all
    function drawRouteLabel() {
      if (!route || route.done < 0) return;
      var age = simT - route.done;
      if (age < 0 || age > 2.4) return;
      var a = age < 0.3 ? age / 0.3 : age > 1.8 ? Math.max(0, (2.4 - age) / 0.6) : 1;
      var ty = rowY[route.r] - 12;
      ctx.font = '500 9.5px "JetBrains Mono",monospace';
      var tw = ctx.measureText('route re-established').width;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(' + MP.bg + ',' + (0.55 * a).toFixed(2) + ')';
      ctx.fillRect(w * 0.5 - tw / 2 - 5, ty - 9, tw + 10, 13);
      ctx.fillStyle = 'rgba(' + MP.bright + ',' + (0.92 * a).toFixed(2) + ')';
      ctx.fillText('route re-established', w * 0.5, ty + 2);
    }

    function frameStatic() {
      simT = 1.7;
      ripples = [
        { c: hubs[0].c, r: hubs[0].r, t0: 1.2, amp: 0.55 },
        { c: hubs[1].c, r: hubs[1].r, t0: 0.6, amp: 0.4 }
      ];
      if (route) { route.lit.fill(0.35); route.done = -1; }  // 404: the line, half-remembered
      for (var r = 0; r < ROWS; r++) for (var c = 0; c <= COLS; c++) project(r, c, simT, P[r][c]);
      ctx.clearRect(0, 0, w, h);
      drawDots(simT); drawHubs(simT); drawPackets();
    }

    function frame(now) {
      if (!running) return;
      var dt = Math.min(50, now - lastT) / 1000; lastT = now;
      simT += dt;
      // pointer light presence eases in/out (CoreValley-style)
      gp += (gpT - gp) * (1 - Math.exp(-5 * dt));
      // ripple scheduler (thunder)
      nextRipple -= dt;
      if (nextRipple <= 0) { spawnRipple(); nextRipple = CFG.rip + Math.random() * CFG.jit; }
      // prune ripples
      for (var i = ripples.length - 1; i >= 0; i--) if (simT - ripples[i].t0 > 7) ripples.splice(i, 1);
      // packets flow far → near (toward the viewer); arrival sparks a small ripple
      for (var j = 0; j < packets.length; j++) {
        var pk = packets[j];
        if (CFG.lanes) {
          pk.c += pk.speed * dt;
          if (pk.c > COLS) pk.c = 0;
          continue;
        }
        pk.r -= pk.speed * dt;
        if (pk.r <= 0.5) {
          pk.r = ROWS - 1 + Math.random();
          pk.c = Math.floor(Math.random() * (COLS + 1));
          ripples.push({ c: pk.c, r: ROWS - 2, t0: simT, amp: CFG.hot ? 0.32 : 0.2 });
          if (ripples.length > 3) ripples.shift();
        }
      }
      // 404 route: the pointer re-traces the line as it passes; a full
      // left→right pass re-establishes the route (flash + label, loopable)
      if (route) {
        if (gp > 0.03) {
          var rb = P[route.r];
          for (var ci2 = 0; ci2 <= COLS; ci2++) {
            var pd = rb[ci2];
            var dx2 = pd.x - gpx, dy2 = pd.y - gpy;
            if (dx2 * dx2 < 2116 && dy2 * dy2 < 4900) route.lit[ci2] = Math.min(1, route.lit[ci2] + dt * 2.5);  // 46×70 px
          }
          if (gpy > rowY[route.r] - 70 && gpy < rowY[route.r] + 70) {
            if (gpx < sweep.l) sweep.l = gpx;
            if (gpx > sweep.r) sweep.r = gpx;
          }
        }
        for (var ci3 = 0; ci3 <= COLS; ci3++) route.lit[ci3] = Math.max(0, route.lit[ci3] - dt * 0.3);
        if (sweep.l < w * 0.12 && sweep.r > w * 0.88 && simT - route.done > 4) {
          route.done = simT;
          sweep.l = Infinity; sweep.r = -Infinity;
        }
      }
      // project all vertices
      for (var r = 0; r < ROWS; r++) for (var c = 0; c <= COLS; c++) project(r, c, simT, P[r][c]);
      ctx.clearRect(0, 0, w, h);
      drawDots(simT); drawHubs(simT); drawPackets(); drawRouteLabel();
      rafId = requestAnimationFrame(frame);
    }

    function start() {
      if (running || reduce) return;
      running = true; lastT = performance.now();
      rafId = requestAnimationFrame(frame);
    }
    function stop() {
      running = false;
      if (rafId) cancelAnimationFrame(rafId); rafId = null;
    }

    // pointer → grid cell (approximate, via row baselines)
    function gridAt(sx, sy) {
      var best = 0, bd = Infinity, r;
      for (r = 0; r < ROWS; r++) { var d = Math.abs(rowY[r] - sy); if (d < bd) { bd = d; best = r; } }
      var sc = (h * F0) / (ZN + best * DZ);
      var c = Math.round(((sx - w * 0.5) / (2 * sc * XW) + 0.5) * COLS);
      return { r: best, c: Math.max(0, Math.min(COLS, c)) };
    }
    function wakeAt(e, amp) {
      var rc = hero.getBoundingClientRect();
      var g = gridAt(e.clientX - rc.left, e.clientY - rc.top);
      ripples.push({ c: g.c, r: g.r, t0: simT, amp: amp });
      if (ripples.length > 4) ripples.shift();
    }

    // pointer parallax + pointer light: dots lift and brighten under the
    // cursor, with afterglow; a click drops a ripple (desktop only)
    if (!reduce && window.matchMedia('(pointer: fine)').matches) {
      hero.addEventListener('pointermove', function (e) {
        var rc = hero.getBoundingClientRect();
        gpx = e.clientX - rc.left; gpy = e.clientY - rc.top;
        // the light lives on the open field only: over the meter card or a
        // control the pool would be hidden behind the content and peek out
        // at the card's edge — the "effect is somewhere else" bug
        gpT = (e.target.closest && e.target.closest(LIGHT_SKIP)) ? 0 : 1;
      });
      hero.addEventListener('pointerleave', function () { gpT = 0; });
      hero.addEventListener('click', function (e) {
        if (e.target.closest && e.target.closest('a,button,input,textarea,select,summary')) return;
        wakeAt(e, 0.9);
      });
    }

    if ('IntersectionObserver' in window && !reduce) {
      new IntersectionObserver(function (es) {
        es.forEach(function (e) { e.isIntersecting ? start() : stop(); });
      }, { rootMargin: '240px' }).observe(hero);
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop(); else start();
    });
    window.addEventListener('resize', resize);
    resize();
    if (!reduce) start();
    this.retheme = function () { if (reduce) frameStatic(); };
  }

  // WebGL2 field first (assets/meshgl.js); the Canvas2D engine is the fallback
  function makeField(el) {
    var f = null;
    var o = { pal: function () { return MP; }, reduce: reduce };
    // assets/mandala.js on every page (per-page data-mode); Canvas2D Mesh if WebGL2 is missing
    try {
      if (window.VMMandala) f = window.VMMandala(el, o);              // every page: the stack mandala, its own view of it
      if (!f && window.VMField) f = window.VMField(el, o);
    } catch (e) { console.warn('[mesh]', e); }
    return f || new Mesh(el);
  }
  var meshEl = document.getElementById('mesh');
  if (meshEl) MESH_INSTANCES.push(makeField(meshEl));
  // subpage hero strips reuse the same engine (skip if it's the same canvas)
  var pageMesh = document.querySelector('.pagehero canvas');
  if (pageMesh && pageMesh !== meshEl) { pageMesh.id = pageMesh.id || 'mesh'; MESH_INSTANCES.push(makeField(pageMesh)); }

  /* ================================================================
     NETWORK TOPOLOGY — the mesh, actually: tenants -> AI gateway
     -> GPU cards, with live traffic and per-card utilization.
     ================================================================ */
  function Topology(stage, vertical) {
    var NS = 'http://www.w3.org/2000/svg';
    // wide: tenants left → gateway → cards right. vertical (narrow containers,
    // phones/tablets): tenants on top in two columns → gateway → cards in a row,
    // so the whole mesh fits the width without sideways scrolling
    var W = vertical ? 360 : 1000, H = vertical ? 520 : 440;
    var gw = vertical ? { x: 140, y: 262 } : { x: 470, y: 200 };
    var tenants = [
      { id: 'tenant-01', who: 'fintech', share: 18 },
      { id: 'tenant-02', who: 'university', share: 12 },
      { id: 'tenant-03', who: 'media', share: 9 },
      { id: 'tenant-04', who: 'health', share: 14 },
      { id: 'tenant-05', who: 'gov', share: 11 },
      { id: 'tenant-06', who: 'saas', share: 16 },
      { id: 'tenant-07', who: 'research', share: 13 },
      { id: 'tenant-08', who: 'retail', share: 7 }
    ];
    var gpus = [
      { name: 'L4 \u00d7 2', sub: '24 GB \u00b7 HAMi shared', util: 92, base: 88 },
      { name: 'RTX PRO 6000', sub: '96 GB \u00b7 inference', util: 64, base: 61 },
      { name: 'H200', sub: '141 GB \u00b7 big-vram', util: 41, base: 38 }
    ];
    var TEN_X = 40, TEN_W = 10;
    var GPU_X = 800, GPU_W = 170, GPU_H = 74;
    var gpuY = [52, 188, 324];
    if (vertical) { GPU_W = 108; GPU_H = 92; }
    function tenPos(i) { return vertical ? { x: 14 + (i % 2) * 176, y: 14 + Math.floor(i / 2) * 44 } : { x: TEN_X, y: 24 + i * 50 }; }
    function gpuPos(i) { return vertical ? { x: 6 + i * 118, y: 410 } : { x: GPU_X, y: gpuY[i] }; }
    var BAR_W = vertical ? GPU_W - 28 : GPU_W - 84;

    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('class', 'topo-svg' + (vertical ? ' topo-v' : ''));
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Network topology: eight tenants route through the AI gateway to shared GPU cards');

    var gEdges = elNS('g'), gPkt = elNS('g'), gNodes = elNS('g');
    svg.appendChild(gEdges); svg.appendChild(gPkt); svg.appendChild(gNodes);

    function elNS(tag, attrs, text) {
      var n = document.createElementNS(NS, tag);
      if (attrs) for (var k in attrs) n.setAttribute(k, attrs[k]);
      if (text != null) n.textContent = text;
      return n;
    }

    // tenant edges + nodes
    var tPaths = [];
    tenants.forEach(function (tn, i) {
      var tp = tenPos(i), tx = tp.x, y = tp.y;
      var d = vertical
        ? 'M ' + (tx + 5) + ' ' + (y + TEN_W) + ' Q ' + (tx + 5) + ' ' + ((y + gw.y) / 2 + 30) + ' ' + (gw.x + (i - 3.5) * 4) + ' ' + (gw.y - 44)
        : 'M ' + (tx + TEN_W) + ' ' + (y + 5) + ' Q ' + ((tx + TEN_W + gw.x) / 2) + ' ' + (y + 5) + ' ' + (gw.x - 44) + ' ' + (gw.y + i * 2 - 4);
      var p = elNS('path', { d: d, 'class': 'edge' });
      gEdges.appendChild(p); tPaths.push(p);
      var g = elNS('g', { 'class': 'tnode', tabindex: '0' });
      g.appendChild(elNS('rect', { x: tx, y: y, width: TEN_W, height: TEN_W, rx: 2, 'class': 'node-t' }));
      g.appendChild(elNS('text', { x: tx + 18, y: y + 8, 'class': 'node-lbl' }, tn.id));
      g.appendChild(elNS('text', { x: tx + 18, y: y + 20, 'class': 'node-sub' }, tn.who + ' \u00b7 ' + tn.share + '% share'));
      gNodes.appendChild(g);
      g._tip = tn.id + ' \u00b7 ' + tn.who + '\nfair-share ' + tn.share + '% \u00b7 metered per second\nbilled per second, only while running';
      g._cx = tx + 60; g._cy = y + 12;
      bindTip(g);
    });

    // gateway node
    var gwG = elNS('g', { 'class': 'gw', tabindex: '0' });
    gwG.appendChild(elNS('rect', { x: gw.x - 40, y: gw.y - 40, width: 80, height: 80, 'class': 'gw-body', transform: 'rotate(45 ' + gw.x + ' ' + gw.y + ')' }));
    gwG.appendChild(elNS('text', { x: gw.x, y: gw.y + 7, 'class': 'gw-glyph', 'text-anchor': 'middle', 'font-size': '26' }, '\u2726'));
    gwG.appendChild(elNS('text', { x: gw.x, y: gw.y + 66, 'class': 'gw-lbl', 'text-anchor': 'middle' }, 'AI gateway'));
    gwG.appendChild(elNS('text', { x: gw.x, y: gw.y + 80, 'class': 'node-sub', 'text-anchor': 'middle' }, 'openai-compatible'));
    gNodes.appendChild(gwG);
    gwG._tip = 'one OpenAI-compatible URL\nopen models \u2192 local vLLM pods\nfrontier models \u2192 in-region relay\nper-token, in your currency';
    gwG._cx = gw.x; gwG._cy = gw.y;
    bindTip(gwG);

    // frontier relay (dashed): below the gateway (wide) or beside it (vertical)
    var frX = vertical ? 222 : gw.x - 86, frY = vertical ? gw.y - 17 : 404, frW = vertical ? 132 : 172, frH = vertical ? 34 : 30;
    var frP = elNS('path', { d: vertical ? 'M ' + (gw.x + 57) + ' ' + gw.y + ' L ' + frX + ' ' + gw.y : 'M ' + gw.x + ' ' + (gw.y + 40) + ' L ' + gw.x + ' ' + frY, 'class': 'edge', 'stroke-dasharray': '4 4', stroke: 'rgba(201,162,39,0.35)' });
    gEdges.appendChild(frP);
    var fr = elNS('g', { 'class': 'fr', tabindex: '0' });
    fr.appendChild(elNS('rect', { x: frX, y: frY, width: frW, height: frH, rx: 5, 'class': 'fr-body' }));
    fr.appendChild(elNS('text', { x: frX + frW / 2, y: frY + frH / 2 - 2, 'class': 'node-sub', 'text-anchor': 'middle' }, 'frontier relay \u00b7 claude'));
    fr.appendChild(elNS('text', { x: frX + frW / 2, y: frY + frH / 2 + 9, 'class': 'node-sub fr-sub', 'text-anchor': 'middle' }, 'via in-region egress'));
    gNodes.appendChild(fr);
    fr._tip = 'frontier models (Anthropic)\nrouted through the in-region relay\nno data settlement abroad';
    fr._cx = frX + frW / 2; fr._cy = frY + frH / 2;
    bindTip(fr);

    // GPU edges + nodes
    var gpuPaths = [];
    var gpuLabels = ['vllm \u00b7 qwen3.8', 'inference \u00b7 visual', 'big-vram \u00b7 fine-tune'];
    gpus.forEach(function (gp, i) {
      var gpp = gpuPos(i), gx = gpp.x, y = gpp.y;
      var d = vertical
        ? 'M ' + (gw.x + (i - 1) * 22) + ' ' + (gw.y + 44) + ' Q ' + (gw.x + (i - 1) * 22) + ' ' + ((gw.y + y) / 2 + 20) + ' ' + (gx + GPU_W / 2) + ' ' + y
        : 'M ' + (gw.x + 44) + ' ' + (gw.y + (i - 1) * 26) + ' Q ' + ((gw.x + GPU_X) / 2) + ' ' + (y + GPU_H / 2) + ' ' + GPU_X + ' ' + (y + GPU_H / 2);
      var p = elNS('path', { d: d, 'class': 'edge model' });
      gEdges.appendChild(p);
      var mp = elNS('path', { d: d, fill: 'none', stroke: 'none' });
      gEdges.appendChild(mp);
      gpuPaths.push(mp);
      if (!vertical) {
        var mx = (gw.x + GPU_X) / 2 + 30, my = (gw.y + (i - 1) * 26 + y + GPU_H / 2) / 2 - 6;
        gEdges.appendChild(elNS('text', { x: mx, y: my, 'class': 'lbl', 'text-anchor': 'middle' }, gpuLabels[i]));
      }
      var g = elNS('g', { 'class': 'gpu-node', tabindex: '0' });
      var px = vertical ? 10 : 14;
      g.appendChild(elNS('rect', { x: gx, y: y, width: GPU_W, height: GPU_H, rx: 8 }));
      g.appendChild(elNS('text', { x: gx + px, y: y + 24, 'class': 'gname' }, vertical ? gp.name.replace('RTX PRO ', 'RTX ') : gp.name));
      var subs = vertical ? gp.sub.split(' \u00b7 ') : [gp.sub];
      subs.forEach(function (sl, si) { g.appendChild(elNS('text', { x: gx + px, y: y + 38 + si * 12, 'class': 'gsub' }, sl)); });
      var by = vertical ? y + 66 : y + 48;
      g.appendChild(elNS('rect', { x: gx + px, y: by, width: BAR_W, height: 5, rx: 2.5, 'class': 'utilbg' }));
      g.appendChild(elNS('rect', { x: gx + px, y: by, width: BAR_W * gp.util / 100, height: 5, rx: 2.5, 'class': 'utilfg' }));
      g.appendChild(elNS('text', vertical ? { x: gx + px, y: by + 17, 'class': 'utiltxt' } : { x: gx + GPU_W - 14, y: y + 56, 'class': 'utiltxt', 'text-anchor': 'end' }, gp.util + '%'));
      gNodes.appendChild(g);
      g._gpu = gp; g._utilBar = g.querySelector('.utilfg'); g._utilTxt = g.querySelector('.utiltxt');
      g._tip = gp.name + '\n' + gp.util + '% util \u00b7 ' + (i === 0 ? 8 : 1) + (i === 0 ? ' tenants' : ' model') + '\n' + gp.sub + '\nHAMi fair-share \u00b7 metered per second';
      g._cx = gx + GPU_W / 2; g._cy = y + GPU_H / 2;
      bindTip(g);
    });

    stage.appendChild(svg);

    // tooltip
    var tip = document.createElement('div');
    tip.className = 'topo-tip';
    stage.appendChild(tip);
    function bindTip(node) {
      node.addEventListener('pointerenter', function (e) {
        tip.textContent = node._tip;
        var sr = svg.getBoundingClientRect();
        var k = sr.width / W;
        var left = Math.min(sr.width - 250, Math.max(4, node._cx * k - 120));
        var top = node._cy * k - 14;
        tip.style.left = left + 'px';
        tip.style.top = top + 'px';
        tip.classList.add('on');
      });
      node.addEventListener('pointerleave', function () { tip.classList.remove('on'); });
      node.addEventListener('focus', function () { tip.textContent = node._tip; tip.style.opacity = 0; });
    }

    // ---- traffic: tenant requests flow into the gateway, model
    // traffic flows out to the GPU cards (arrivals bump utilization)
    var pkts = [];
    var gpuGroups = Array.prototype.slice.call(gNodes.querySelectorAll('.gpu-node'));
    function mk(kind, path, gi) {
      var c = elNS('circle', { r: kind === 'serve' ? 2.6 : 2.2, 'class': 'pkt' + (kind === 'serve' ? ' model' : '') });
      gPkt.appendChild(c);
      return { kind: kind, gi: gi, path: path, len: path.getTotalLength(), p: 0, speed: 0.55 + Math.random() * 0.5, c: c };
    }
    function spawn() {
      var ti = Math.floor(Math.random() * tPaths.length);
      var gi = Math.floor(Math.random() * gpuPaths.length);
      pkts.push(mk('req', tPaths[ti], null));
      if (Math.random() < 0.5) pkts.push(mk('serve', gpuPaths[gi], gi));
    }
    function bump(gn) {
      if (!gn || !gn._gpu) return;
      gn._gpu.util = Math.min(99, gn._gpu.util + 1.5);
      gn._utilBar.setAttribute('width', BAR_W * gn._gpu.util / 100);
      gn._utilTxt.textContent = Math.round(gn._gpu.util) + '%';
    }
    function tick(now) {
      if (!running) return;
      var dt = Math.min(50, now - lastT) / 1000; lastT = now;
      spawnTimer -= dt;
      if (spawnTimer <= 0 && pkts.length < 16) { spawn(); spawnTimer = 0.5 + Math.random() * 0.7; }
      for (var i = pkts.length - 1; i >= 0; i--) {
        var pk = pkts[i];
        pk.p += pk.speed * dt;
        if (pk.p >= 1) {
          pk.c.remove();
          pkts.splice(i, 1);
          if (pk.kind === 'serve') bump(gpuGroups[pk.gi]);
          continue;
        }
        var pt = pk.path.getPointAtLength(pk.p * pk.len);
        pk.c.setAttribute('cx', pt.x);
        pk.c.setAttribute('cy', pt.y);
      }
      rafId = requestAnimationFrame(tick);
    }
    var spawnTimer = 0.3;

    // utilization drift
    var driftId = null;
    if (!reduce) {
      driftId = setInterval(function () {
        gNodes.querySelectorAll('.gpu-node').forEach(function (gn) {
          if (!gn._gpu) return;
          gn._gpu.util = Math.max(gn._gpu.base, Math.min(99, gn._gpu.base + (Math.random() * 10 - 5) + (gn._gpu.util - gn._gpu.base) * 0.6));
          gn._utilBar.setAttribute('width', BAR_W * gn._gpu.util / 100);
          gn._utilTxt.textContent = Math.round(gn._gpu.util) + '%';
        });
      }, 2200);
    }

    var running = false, rafId = null, lastT = 0;
    function start() {
      if (running || reduce) return;
      running = true; lastT = performance.now();
      for (var i = 0; i < 6; i++) spawn();
      rafId = requestAnimationFrame(tick);
    }
    function stopFn() {
      running = false;
      if (rafId) cancelAnimationFrame(rafId); rafId = null;
    }
    if (reduce) {
      // static scene: a few parked packets
      for (var s = 0; s < 10; s++) {
        var spk = (s % 2) ? mk('serve', gpuPaths[s % 3], s % 3) : mk('req', tPaths[s % 8], null);
        spk.p = 0.15 + Math.random() * 0.7;
        var spt = spk.path.getPointAtLength(spk.p * spk.len);
        spk.c.setAttribute('cx', spt.x); spk.c.setAttribute('cy', spt.y);
      }
    }
    var io = null, dead = false;
    if ('IntersectionObserver' in window && !reduce) {
      io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (!dead) { e.isIntersecting ? start() : stopFn(); } });
      }, { rootMargin: '200px' });
      io.observe(stage);
    }
    function onVis() { if (dead) return; if (document.hidden) stopFn(); else start(); }
    document.addEventListener('visibilitychange', onVis);
    // torn down when the layout flips between wide and vertical
    this.destroy = function () {
      dead = true; stopFn(); if (driftId) clearInterval(driftId); if (io) io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      stage.innerHTML = '';
    };
  }

  var topoStage = document.querySelector('.topo-stage');
  if (topoStage) {
    // narrow containers get the vertical layout; rebuild only when it flips
    var TOPO_V = 720, topoV = topoStage.clientWidth < TOPO_V, topo = new Topology(topoStage, topoV), topoT = null;
    window.addEventListener('resize', function () {
      clearTimeout(topoT);
      topoT = setTimeout(function () {
        var v = topoStage.clientWidth < TOPO_V;
        if (v !== topoV) { topoV = v; topo.destroy(); topo = new Topology(topoStage, v); }
      }, 150);
    });
  }

  /* ---------- mail copy button ---------- */
  var copyBtn = document.querySelector('.mailrow .copy');
  if (copyBtn) {
    copyBtn.addEventListener('click', function () {
      var mail = copyBtn.getAttribute('data-mail') || 'info@vajramesh.com';
      if (navigator.clipboard) navigator.clipboard.writeText(mail);
      copyBtn.textContent = 'copied';
      setTimeout(function () { copyBtn.textContent = 'copy'; }, 1600);
    });
  }
})();

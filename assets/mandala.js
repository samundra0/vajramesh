/* ============ VajraMesh — the stack mandala (WebGL2) ============
   The home hero: the real stack drawn as a mandala of dots, a stepped
   platform seen from above. Centre out:

     0 the GPU (a die: blocks of compute)
     1 HAMi          — the card cut into tenant slices (hard quotas)
     2 Kubernetes    — a seven-sided ring (schedules the work)
     3 KEDA          — replica blocks that grow and shrink (scale to zero)
     4 CRIU          — checkpoint ticks around the ring
     5 orchestration — the woven band: tenancy, quotas, metering (VajraMesh)
     6 AI gateway    — the routing ring, spokes inward (route + balance)
     7 tenants       — gates on the outer ring

   Story (once): the mandala is laid down from the GPU outward, then a
   request enters at a tenant gate and travels inward ring by ring to the
   card; its HAMi slice ticks up. Settled: a request now and then, slices
   breathing with load, KEDA blocks scaling, a slow checkpoint sweep.
   Static camera — nothing rotates, nothing follows the pointer but light.
   Pointer: a screen-space light + the ring under it lights up and names
   itself (HTML label). Click: send your own request from that angle.

   Page variations (canvas data-mode) — the same stack, seen differently:
     hero     (home)     top-down, beside the copy
     planes   (platform) the rings lifted apart: the stack as layers
     chip     (hardware) close over the card: die blocks + HAMi slices
     flow     (how)      the mandala unrolled into lanes (tenants left → GPU right): a request crosses them
     arrival  (contact)  from the tenant gates, looking in; requests often
     lost     (404)      a sector missing: requests aimed at it stop short

   window.VMMandala(canvas, {pal, reduce}) → instance or null (no WebGL2). */
(function () {
  'use strict';

  var LAYERS = [
    { name: 'GPU', what: 'the card — yours, never ours', r0: 0, r1: 1.0 },
    { name: 'HAMi', what: 'cuts the card into hard memory + core quotas', r0: 1.2, r1: 1.55 },
    { name: 'Kubernetes', what: 'schedules every workload', r0: 1.72, r1: 2.12 },
    { name: 'KEDA', what: 'scales to zero, and back, on demand', r0: 2.38, r1: 2.66 },
    { name: 'CRIU', what: 'checkpoints jobs so they pause and resume', r0: 2.92, r1: 3.05 },
    { name: 'Orchestration', what: 'VajraMesh: tenancy, quotas, metering', r0: 3.3, r1: 3.72 },
    { name: 'AI gateway', what: 'routes and balances every request', r0: 3.98, r1: 4.18 },
    { name: 'Tenants', what: 'many teams, one card', r0: 4.55, r1: 5.15 }
  ];
  var NL = LAYERS.length, SLICES = 6, KBLOCKS = 16, DASHES = 48, SPOKES = 32, GATES = 12;
  var TAU = Math.PI * 2;
  var UNROLL_W = 11, UNROLL_R = 2.6, UNROLL_X = 1.3;
  var MODES = {
    hero:    { eye: [0, 12.5, 9.0], at: [0, 0, 0.2], fov: 38, explode: 0, unroll: 0, every: [6, 4], px: 1,
               narrow: { eye: [0, 13.5, 9.5], fov: 44, band: 0.6 } },
    planes:  { eye: [0, 6.8, 19.5], at: [0, 1.1, 0], fov: 30, explode: 0.5, unroll: 0, every: [6, 3], px: 0.9,
               narrow: { eye: [0, 9.5, 34], fov: 30, band: 0.95 } },
    chip:    { eye: [0.2, 8.2, 3.3], at: [0, 0, 0], fov: 30, explode: 0, unroll: 0, every: [4, 2], px: 0.62,
               narrow: { eye: [0.2, 21, 9.0], fov: 34, band: 0.9 } },
    flow:    { eye: [0, 11.5, 9.5], at: [0, 0, -0.6], fov: 40, explode: 0, unroll: 1, every: [2, 1.5], px: 0.85,
               narrow: { eye: [0, 18, 15], fov: 36, band: 0.55 } },
    arrival: { eye: [0, 2.8, 9.4], at: [0, -0.2, 0.4], fov: 40, explode: 0, unroll: 0, every: [2.5, 1.5], px: 0.85, gate: Math.PI / 2,
               narrow: { eye: [0, 3.6, 14], fov: 40, band: 0.5 } },
    lost:    { eye: [0, 15.5, 11.0], at: [0, 0, 0.2], fov: 38, explode: 0, unroll: 0, every: [5, 3], px: 1, gap: -Math.PI * 0.32,
               narrow: { eye: [0, 19, 13], fov: 38, band: 0.75 } }
  };

  /* ---------- math ---------- */
  function norm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function perspective(fovy, a, n, f) { var t = 1 / Math.tan(fovy / 2), nf = 1 / (n - f); return [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) * nf, -1, 0, 0, 2 * f * n * nf, 0]; }
  function lookAt(e, c) {
    var z = norm(sub(e, c)), x = norm(cross([0, 1, 0], z)), y = cross(z, x);
    return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1];
  }
  function mul(a, b) { var o = new Array(16); for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; }
  function damp(a, b, half, dt) { return half <= 0 ? b : b + (a - b) * Math.pow(2, -dt / half); }
  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function rgb(s) { var p = String(s).split(','); return [(+p[0] || 0) / 255, (+p[1] || 0) / 255, (+p[2] || 0) / 255]; }
  function hash(a, b) { var s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); }

  // the platform steps up toward the centre (a low stepped mandala)
  function ringY(i) { return (NL - 1 - i) * 0.05; }

  /* ---------- sample the mandala (CPU, once) ----------
     per point: r, θ, y | layer, seed, f (radial fraction inside the band) */
  function sample(scale) {
    var out = [];
    function push(r, th, layer, f) { out.push(r, th, ringY(layer), layer, Math.random(), f); }
    function band(L, n, accept) {
      var lay = LAYERS[L], g = 0;
      while (n > 0 && g++ < n * 40) {
        var th = Math.random() * TAU;
        var f = Math.random();
        var r = Math.sqrt(lay.r0 * lay.r0 + f * (lay.r1 * lay.r1 - lay.r0 * lay.r0));   // even density by area
        f = (r - lay.r0) / (lay.r1 - lay.r0);
        if (accept && !accept(r, th, f)) continue;
        push(r, th, L, f); n--;
      }
    }
    var S = scale;
    // 0 GPU: a square die — an 8×8 grid of compute blocks with gutters
    var N0 = Math.round(170 * Math.sqrt(S));
    for (var i = 0; i < N0; i++) for (var j = 0; j < N0; j++) {
      var x = (i / (N0 - 1) - 0.5) * 1.36, z = (j / (N0 - 1) - 0.5) * 1.36;
      var bx = ((x / 1.36 + 0.5) * 8) % 1, bz = ((z / 1.36 + 0.5) * 8) % 1;
      if (bx < 0.14 || bz < 0.14) continue;                            // gutters between blocks
      if (Math.random() > 0.55) continue;
      x += (Math.random() - 0.5) * 0.006; z += (Math.random() - 0.5) * 0.006;
      push(Math.hypot(x, z), Math.atan2(z, x), 0, Math.max(Math.abs(x), Math.abs(z)) / 0.68);
    }
    // 1 HAMi: six tenant slices with gaps
    band(1, 14000 * S, function (r, th) { var u = (th / TAU * SLICES) % 1; return u > 0.035 && u < 0.965; });
    // 2 Kubernetes: a heptagon ring
    band(2, 9000 * S, function (r, th) {
      var seg = TAU / 7, a = ((th % seg) + seg) % seg - seg / 2;
      var rp = 2.04 * Math.cos(seg / 2) / Math.cos(a);   // a heptagon: 1.84 mid-edge … 2.04 at a vertex
      return Math.abs(r - rp) < 0.05;
    });
    // 3 KEDA: replica blocks
    band(3, 9000 * S, function (r, th) { var u = (th / TAU * KBLOCKS) % 1; return u > 0.12 && u < 0.88; });
    // 4 CRIU: checkpoint ticks
    band(4, 5000 * S, function (r, th) { var u = (th / TAU * DASHES) % 1; return u < 0.55; });
    // 5 orchestration: a woven band (concentric threads × radial threads)
    band(5, 16000 * S, function (r, th, f) {
      var rr = (f * 5) % 1, tt = (th / TAU * 120) % 1;
      return rr < 0.28 || tt < 0.16;
    });
    // 6 AI gateway: a thin ring + spokes reaching inward to orchestration
    band(6, 5000 * S, function (r, th, f) { return f > 0.55; });
    for (var s = 0; s < SPOKES; s++) {
      var th0 = (s + 0.5) / SPOKES * TAU;
      for (var k = 0; k < 140 * S; k++) {
        var rr2 = 3.74 + Math.random() * 0.3;
        push(rr2, th0 + (Math.random() - 0.5) * 0.012, 6, (rr2 - 3.74) / 0.44);
      }
    }
    // 7 tenants: gates on the outer ring
    band(7, 10000 * S, function (r, th, f) {
      var u = (th / TAU * GATES) % 1, c = Math.abs(u - 0.5);
      // a T-shaped gate: a wide lintel on the outside, a narrow post inward
      return f > 0.62 ? c < 0.3 : c < 0.1;
    });
    // faint dust under everything — the field the stack sits on
    for (var d = 0; d < 9000 * S; d++) {
      var rd = Math.sqrt(Math.random()) * 5.9;
      out.push(rd, Math.random() * TAU, -0.02, 8, Math.random(), 0);
    }
    return new Float32Array(out);
  }

  var VS = '#version 300 es\nprecision highp float;\n' +
    'layout(location=0) in vec3 a_p;\n' +   // r θ y
    'layout(location=1) in vec3 a_q;\n' +   // layer seed f
    'uniform mat4 u_vp; uniform float u_time, u_intro, u_px, u_maxPx, u_aspect, u_dark, u_hover;\n' +
    'uniform vec3 u_ptr; uniform vec3 u_req[3]; uniform vec3 u_cDot, u_cLit, u_cHot;\n' +
    'uniform float u_slice[6]; uniform float u_explode, u_unroll, u_gap, u_gapOn;\n' +
    'out vec3 v_col; out float v_a;\n' +
    'const float TAU=6.2831853;\n' +
    'float angd(float a,float b){ float d=mod(a-b+3.14159265,TAU)-3.14159265; return abs(d); }\n' +
    'void main(){\n' +
    '  float r=a_p.x, th=a_p.y, layer=a_q.x, seed=a_q.y, f=a_q.z;\n' +
    '  float dust=step(7.5,layer);\n' +
    // intro: laid down from the GPU outward
    '  float order=dust>0.5?1.0:layer/7.0;\n' +
    '  float k=clamp(u_intro*1.7-order*0.7-seed*0.12,0.0,1.0); k=k*k*(3.0-2.0*k);\n' +
    '  float rr=r*(0.55+0.45*k);\n' +
    '  float lift=dust>0.5?-0.3*u_explode:(7.0-layer)*u_explode;\n' +
    '  vec3 p=vec3(cos(th)*rr, a_p.z+lift+(1.0-k)*0.6, sin(th)*rr);\n' +
    // flow: the mandala unrolled — angle → x, radius → depth lanes (tenants far, GPU near)
    '  if(u_unroll>0.5){ float tw0=mod(th,TAU)/TAU-0.5; p=vec3((2.6-rr)*1.3, (1.0-k)*0.6, tw0*11.0); }\n' +
    // 404: a missing sector in the inner rings
    '  float gapA=angd(th,u_gap); float hole=u_gapOn*(1.0-dust)*step(layer,6.5)*step(0.5,layer)*(1.0-smoothstep(0.32,0.42,gapA));\n' +
    // requests: a front travelling inward from the tenant ring to the GPU
    '  float req=0.0, ringReq=0.0;\n' +
    '  for(int i=0;i<3;i++){ float pr=u_req[i].y; if(pr<0.0) continue;\n' +
    '    float front=7.4-pr; float lc=layer+0.5-f*0.6;\n' +   // continuous ring coordinate (outer edge of a band = larger)
    '    float g=exp(-pow((lc-front)/0.45,2.0))*u_req[i].z*(1.0-dust);\n' +
    '    float ang=exp(-pow(angd(th,u_req[i].x)/0.22,2.0));\n' +
    '    req=max(req,g*ang); ringReq=max(ringReq,g*0.22); }\n' +
    // settled life
    '  float live=0.0;\n' +
    '  if(layer<0.5){ live=0.18+0.14*sin(u_time*0.9+seed*30.0); }\n' +                                   // GPU blocks shimmer
    '  else if(layer<1.5){ int s=int(floor(mod(th/TAU*6.0,6.0))); float util=u_slice[s]; live=step(f,util)*0.42; }\n' + // HAMi: each slice filled to its load
    '  else if(layer<3.5 && layer>2.5){ float b=floor(mod(th/TAU*16.0,16.0)); float n=8.0+6.0*sin(u_time*0.21); live=step(b,n)*0.26; }\n' + // KEDA: replicas up to n
    '  else if(layer<4.5 && layer>3.5){ float dsh=floor(mod(th/TAU*48.0,48.0)); float head=mod(u_time*1.1,48.0); float age=mod(head-dsh+48.0,48.0); live=exp(-age*0.35)*0.9; }\n' + // CRIU: a slow checkpoint sweep
    '  else if(layer>6.5 && layer<7.5){ live=0.18+0.12*sin(u_time*0.5+floor(mod(th/TAU*12.0,12.0))*1.7); }\n' +
    // pointer: screen-space light + the hovered ring lifts
    '  vec4 clip=u_vp*vec4(p,1.0); vec2 ndc=clip.xy/clip.w;\n' +
    '  vec2 dv=(ndc-u_ptr.xy)*vec2(u_aspect,1.0); float glow=u_ptr.z*exp(-dot(dv,dv)/0.012)*(1.0-dust*0.7);\n' +
    '  float hov=(abs(layer-u_hover)<0.5)?1.0:0.0;\n' +
    '  float lit=clamp(live*0.8+req*1.2+ringReq+glow*0.85+hov*0.45,0.0,1.0);\n' +
    '  p.y+=req*0.08+glow*0.05+hov*0.04;\n' +
    '  clip=u_vp*vec4(p,1.0);\n' +
    '  float depth=max(clip.w,0.05);\n' +
    '  float base=(dust>0.5?0.08:(0.32+0.2*seed))*(u_dark>0.5?1.0:1.3);\n' +
    '  float size=(dust>0.5?0.5:0.75+0.35*seed)+1.1*lit+0.9*req;\n' +
    '  size*=u_px/depth; gl_PointSize=clamp(size,1.0,u_maxPx);\n' +
    '  vec3 col=mix(u_cDot,u_cLit,clamp(lit*1.2,0.0,1.0)); col+=u_cHot*req*0.8*u_dark;\n' +
    '  float a=clamp(base+lit*0.75+req,0.0,1.0)*k*(1.0-hole*0.94);\n' +
    '  v_col=col; v_a=a; gl_Position=clip;\n' +
    '}';
  var FS = '#version 300 es\nprecision mediump float;\nuniform highp float u_dark; in vec3 v_col; in float v_a; out vec4 o;\n' +
    'void main(){ float d=length(gl_PointCoord-0.5)*2.0;\n' +
    '  float shape=mix(1.0-smoothstep(0.55,0.9,d), smoothstep(1.0,0.5,d), u_dark);\n' +
    '  float a=shape*v_a; if(a<0.004) discard; o=vec4(v_col*a,a); }';

  function compile(gl, t, s) { var x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; }

  window.VMMandala = function (canvas, opts) {
    var gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    var reduce = !!opts.reduce, host = canvas.parentElement;
    var mode = canvas.getAttribute('data-mode') || 'hero', M = MODES[mode] || MODES.hero;
    var strip = mode !== 'hero';
    var program;
    try {
      program = gl.createProgram();
      gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VS));
      gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FS));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    } catch (e) { console.warn('[mandala]', e); return null; }
    var U = {};
    ['u_vp', 'u_time', 'u_intro', 'u_px', 'u_maxPx', 'u_aspect', 'u_dark', 'u_hover', 'u_ptr', 'u_req[0]', 'u_cDot', 'u_cLit', 'u_cHot', 'u_slice[0]', 'u_explode', 'u_unroll', 'u_gap', 'u_gapOn']
      .forEach(function (n) { U[n] = gl.getUniformLocation(program, n); });

    // quality tier
    var tier = 3, nav = navigator;
    if ((nav.deviceMemory || 8) <= 2 || (nav.hardwareConcurrency || 4) <= 2) tier = 1;
    else if (matchMedia('(pointer: coarse)').matches || (nav.deviceMemory || 8) <= 4 || (nav.hardwareConcurrency || 4) <= 4) tier = 2;
    try { var ri = gl.getExtension('WEBGL_debug_renderer_info'); if (ri && /swiftshader|llvmpipe|software/i.test(String(gl.getParameter(ri.UNMASKED_RENDERER_WEBGL)))) tier = 1; } catch (e) {}
    var qt = +(new URLSearchParams(location.search).get('tier') || 0); if (qt >= 1 && qt <= 3) tier = qt;
    var SCALE = { 1: 0.45, 2: 0.8, 3: 1.3 }, MAX_DPR = { 1: 1, 2: 1.5, 3: 2 };
    if (strip) SCALE = { 1: 0.35, 2: 0.6, 3: 1.0 };

    var vao = null, buf = null, count = 0;
    function build() {
      var d = sample(SCALE[tier]);
      if (buf) gl.deleteBuffer(buf); if (vao) gl.deleteVertexArray(vao);
      vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
      gl.bindVertexArray(null);
      count = d.length / 6;
    }
    build();

    // label: the ring under the pointer names itself
    var tip = document.createElement('div');
    tip.className = 'mandala-tip'; tip.setAttribute('aria-hidden', 'true');
    host.appendChild(tip);

    var pal = null;
    function readPal() {
      var P = opts.pal(), dark = document.documentElement.getAttribute('data-theme') !== 'light';
      var dot = rgb(P.dot), bright = rgb(P.bright), line = rgb(P.line);
      pal = dark ? { dark: 1, dot: dot.map(function (v) { return v * 0.5; }), lit: bright, hot: [0.35, 0.3, 0.2] }
                 : { dark: 0, dot: dot, lit: line, hot: [0, 0, 0] };
    }
    readPal();

    /* camera: static. The mandala sits right of the copy on wide screens
       (off-axis shift — the camera never turns), centred low on narrow ones. */
    var CAM = { eye: M.eye.slice(), at: M.at.slice(), fov: M.fov };
    var W = 1, H = 1, dpr = 1, aspect = 1, shiftX = 0, shiftY = 0, vp = null, eye = CAM.eye, at = CAM.at, fov = CAM.fov;
    function copyRight(r) {
      // right edge of the copy column (hero: .hero-copy; strips: the widest child of .wrap)
      var c = host.querySelector('.hero-copy');
      if (c) return c.getBoundingClientRect().right - r.left;
      // the eyebrow is a full-width flex row — measure the text blocks only
      var m = 0;
      // (the text's own extent, not the block box: an h1 with max-width:18ch is wider than its words)
      var rg = document.createRange();
      Array.prototype.forEach.call(host.querySelectorAll('.wrap h1, .wrap .lede, .wrap .cta-row'), function (k) { rg.selectNodeContents(k); m = Math.max(m, rg.getBoundingClientRect().right - r.left); });
      return m;
    }
    function copyBottom(r) {
      // bottom of the copy column (text extent), relative to the hero top
      var m = 0, rg = document.createRange();
      Array.prototype.forEach.call(host.querySelectorAll('.hero-copy > *, .wrap > *'), function (k) {
        if (k.offsetParent === null) return;
        rg.selectNodeContents(k); var b = rg.getBoundingClientRect();
        if (b.height) m = Math.max(m, b.bottom - r.top);
      });
      return m;
    }
    function layout() {
      var r = host.getBoundingClientRect();
      var wide = r.width > 900;
      at = CAM.at;
      if (wide) {
        var cx = (copyRight(r) + r.width) / 2;                      // centre of the space right of the copy
        shiftX = M.full ? 0.22 : (cx / r.width) * 2 - 1;
        shiftY = -0.02; eye = CAM.eye; fov = CAM.fov;
      } else {
        // narrow: the copy fills the width, so the scene gets the free band
        // BELOW the copy — measured, not guessed: centre the image in that
        // band and pull the camera back until the scene fits its height
        var cb = copyBottom(r), band = Math.max(150, r.height - cb - 12);
        var yc = Math.min(r.height - 75, cb + band / 2);
        shiftX = 0; shiftY = 1 - 2 * yc / r.height; fov = M.narrow.fov;
        var k = Math.max(0.85, Math.min(2.6, (M.narrow.band || 0.5) * r.height / band));
        var ne = M.narrow.eye;
        eye = [at[0] + (ne[0] - at[0]) * k, at[1] + (ne[1] - at[1]) * k, at[2] + (ne[2] - at[2]) * k];
      }
      aspect = W / H;
      var proj = perspective(fov * Math.PI / 180, aspect, 0.1, 80);
      proj[8] = -shiftX; proj[9] = -shiftY;                         // off-axis: move the image, not the camera
      vp = mul(proj, lookAt(eye, at));
    }
    function resize() {
      var r = host.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR[tier]);
      W = canvas.width = Math.max(1, Math.round(r.width * dpr)); H = canvas.height = Math.max(1, Math.round(r.height * dpr));
      gl.viewport(0, 0, W, H); layout(); wake();
    }

    // pointer → the ring under it (ray onto the mandala's plane)
    function ringAt(nx, ny) {
      var f = 1 / Math.tan(fov * Math.PI / 360);
      var back = norm(sub(eye, at)), right = norm(cross([0, 1, 0], back)), up = cross(back, right);
      var xe = (nx - shiftX) * aspect / f, ye = (ny - shiftY) / f;
      var dir = norm([right[0] * xe + up[0] * ye - back[0], right[1] * xe + up[1] * ye - back[1], right[2] * xe + up[2] * ye - back[2]]);
      if (dir[1] >= -1e-4) return null;
      var best = null;
      for (var i = 0; i < NL; i++) {
        var py = M.unroll ? 0 : ringY(i) + (7 - i) * M.explode;     // each ring's own plane (lifted apart on /platform)
        var t = (py - eye[1]) / dir[1]; if (t <= 0) continue;
        var x = eye[0] + dir[0] * t, z = eye[2] + dir[2] * t, r, th;
        if (M.unroll) { th = (z / UNROLL_W + 0.5) * TAU; r = UNROLL_R - x / UNROLL_X; if (Math.abs(z) > UNROLL_W / 2) continue; }
        else { r = Math.hypot(x, z); th = Math.atan2(z, x); }
        var L = LAYERS[i], pad = 0.12;
        if (r < L.r0 - pad || r > L.r1 + pad) continue;
        if (i === 0 && !M.unroll && (Math.abs(x) > 0.8 || Math.abs(z) > 0.8)) continue;
        if (!best || t < best.t) best = { layer: i, th: th, r: r, t: t };
      }
      return best;
    }

    var ptr = { x: 0, y: 0, p: 0 }, tgt = { x: 0, y: 0, in: false }, hover = -1, clock = 0;
    var SKIP = 'a,button,.chip,.meter,.meter-cta';
    function ndc(e) { var r = canvas.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2]; }
    host.addEventListener('pointermove', function (e) {
      var q = ndc(e), first = ptr.p < 0.02;
      tgt.x = q[0]; tgt.y = q[1];
      var over = !!(e.target.closest && e.target.closest(SKIP));
      tgt.in = !over;
      if (first) { ptr.x = tgt.x; ptr.y = tgt.y; }
      var g = over ? null : ringAt(q[0], q[1]);
      hover = g ? g.layer : -1;
      if (hover >= 0) {
        var hr = host.getBoundingClientRect();
        tip.innerHTML = '<b>' + LAYERS[hover].name + '</b>' + LAYERS[hover].what;
        tip.style.transform = 'translate(' + Math.round(e.clientX - hr.left + 16) + 'px,' + Math.round(e.clientY - hr.top + 14) + 'px)';
        tip.classList.add('on');
        host.style.cursor = 'pointer';
      } else { tip.classList.remove('on'); host.style.cursor = ''; }
      wake();
    });
    host.addEventListener('pointerleave', function () { tgt.in = false; hover = -1; tip.classList.remove('on'); wake(); });
    host.addEventListener('pointerdown', function (e) {
      if (e.target.closest && e.target.closest(SKIP)) return;
      var q = ndc(e), g = ringAt(q[0], q[1]);
      if (g && g.r < 6) sendRequest(g.th);
    });

    /* requests: 3 slots, inward from a tenant gate to the card */
    var reqs = [], nextAuto = 4.6;
    var slice = [0.42, 0.66, 0.3, 0.55, 0.74, 0.38], sliceT = slice.slice();
    function sendRequest(th) {
      if (th === undefined) {
        if (M.gap !== undefined && Math.random() < 0.6) th = M.gap + (Math.random() - 0.5) * 0.3;        // 404: most go for the missing sector
        else if (M.gate !== undefined) th = M.gate + (Math.floor(Math.random() * 3) - 1) * TAU / GATES;   // contact: the gates nearest the viewer
        else th = (Math.floor(Math.random() * GATES) + 0.5) / GATES * TAU;
      }
      reqs.push({ th: th, t0: clock }); if (reqs.length > 3) reqs.shift();
      wake();
    }

    var raf = 0, last = 0, frames = 0, slow = 0, visible = true, intro = reduce ? 1 : 0;
    function frame(now) {
      raf = 0;
      var raw = last ? (now - last) / 1000 : 1 / 60, dt = Math.min(0.05, raw); last = now; clock += dt;
      if (raw > 0.025 && !qt) { if (++slow > 90 && tier > 1) { tier--; slow = 0; build(); resize(); } } else slow = 0;
      if (intro < 1) intro = Math.min(1, intro + Math.min(0.5, raw) / 2.6);
      ptr.x = damp(ptr.x, tgt.x, reduce ? 0 : 0.035, dt); ptr.y = damp(ptr.y, tgt.y, reduce ? 0 : 0.035, dt);
      ptr.p = damp(ptr.p, tgt.in ? 1 : 0, 0.12, dt);

      // the first request right after the mandala is laid down, then now and then
      if (!reduce) { nextAuto -= dt; if (nextAuto <= 0) { sendRequest(); nextAuto = M.every[0] + Math.random() * M.every[1]; } }
      // slices breathe with load; a request that reaches the card bumps its slice
      for (var s = 0; s < SLICES; s++) {
        sliceT[s] = 0.35 + 0.3 * Math.sin(clock * 0.13 + s * 1.9) + 0.12 * Math.sin(clock * 0.31 + s * 4.1);
        slice[s] = damp(slice[s], sliceT[s], 1.2, dt);
      }
      var rq = new Float32Array(9).fill(-1), busyReq = false;
      reqs = reqs.filter(function (q) { return clock - q.t0 < 4.2; });
      reqs.forEach(function (q, i) {
        var age = clock - q.t0, pr = Math.min(7.6, age * 2.6);                // ~3s from gate to card
        // 404: a request into the missing sector stops at the gateway and fades — route not found
        var dead = M.gap !== undefined && Math.abs(((q.th - M.gap + Math.PI) % TAU + TAU) % TAU - Math.PI) < 0.38;
        if (dead) { pr = Math.min(pr, 1.2); if (age > 0.9) { rq[i * 3] = q.th; rq[i * 3 + 1] = pr; rq[i * 3 + 2] = Math.max(0, 1 - (age - 0.9) / 0.8) * (0.6 + 0.4 * Math.sin(age * 40)); busyReq = true; return; } }
        var str = age < 0.3 ? age / 0.3 : (pr >= 7.6 ? Math.max(0, 1 - (age - 7.6 / 2.6) / 1.0) : 1);
        if (pr >= 7.0 && !q.hit) {
          q.hit = true;
          var si = Math.floor((((q.th / TAU) % 1) + 1) % 1 * SLICES);
          slice[si] = Math.min(1, slice[si] + 0.22);
        }
        rq[i * 3] = q.th; rq[i * 3 + 1] = pr; rq[i * 3 + 2] = str; busyReq = true;
      });

      var busy = intro < 1 || busyReq || ptr.p > 0.01;
      frames++;
      if (!busy && frames % 2) { schedule(); return; }

      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND);
      if (pal.dark) gl.blendFunc(gl.ONE, gl.ONE); else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(program);
      gl.uniformMatrix4fv(U.u_vp, false, vp);
      gl.uniform1f(U.u_time, reduce ? clock / 3 : clock);
      gl.uniform1f(U.u_intro, intro);
      var scale = Math.max(0.8, Math.min(1.25, W / dpr / 1440));
      gl.uniform1f(U.u_px, 13.5 * M.px * dpr * scale / Math.sqrt(SCALE[tier] / 1.3));
      gl.uniform1f(U.u_maxPx, 5.5 * dpr);
      gl.uniform1f(U.u_aspect, aspect); gl.uniform1f(U.u_dark, pal.dark);
      gl.uniform1f(U.u_hover, hover);
      gl.uniform3f(U.u_ptr, ptr.x, ptr.y, ptr.p);
      gl.uniform3fv(U['u_req[0]'], rq);
      gl.uniform1fv(U['u_slice[0]'], slice);
      gl.uniform1f(U.u_explode, M.explode); gl.uniform1f(U.u_unroll, M.unroll);
      gl.uniform1f(U.u_gap, M.gap || 0); gl.uniform1f(U.u_gapOn, M.gap !== undefined ? 1 : 0);
      gl.uniform3fv(U.u_cDot, pal.dot); gl.uniform3fv(U.u_cLit, pal.lit); gl.uniform3fv(U.u_cHot, pal.hot);
      gl.bindVertexArray(vao); gl.drawArrays(gl.POINTS, 0, count); gl.bindVertexArray(null);
      schedule();
    }
    function schedule() { if (visible && !document.hidden && !raf) raf = requestAnimationFrame(frame); }
    function wake() { schedule(); }
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) { last = 0; schedule(); } }, { rootMargin: '120px' }).observe(host);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) { last = 0; schedule(); } });
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); visible = false; canvas.style.opacity = '0'; });
    window.addEventListener('resize', resize);
    resize();
    canvas.setAttribute('data-engine', 'mandala-' + mode);

    var api = {
      retheme: function () { readPal(); wake(); },
      send: sendRequest,
      cam: CAM,
      relayout: function () { layout(); wake(); },
      debug: function () { return { tier: tier, count: count, w: W, h: H, hover: hover, shiftX: shiftX, intro: intro }; }
    };
    (window.__vmf = window.__vmf || []).push(api);
    return api;
  };
})();

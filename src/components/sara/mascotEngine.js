/*
 * Sara, animated. One <canvas>, no dependencies.
 *
 *   const sara = new SaraMascot(canvas, layerUrls);
 *   await sara.ready;
 *   sara.play('hello');   // idle | hello | thinking | talking | delighted | waiter
 *   sara.poke(-1);        // a tap: -1 left edge .. 1 right edge
 *
 * The face is composed in 2D (eyes, lids and mouth are separate layers), then
 * drawn onto a soft mesh driven by springs, which is what makes her jelly.
 * All coordinates are pixels of the original 2000x2000 artwork.
 */
const root = globalThis;
const BODY = { x: 340, y: 440, w: 1320, h: 1120 };
const FLOOR = 1512, TOP = 490, CX = 1000;
const VIEW = { x: 230, y: 190, s: 1540 };
const SCALES = [0.09, 0.18, 0.35, 0.7]; // face resolution, picked to suit the size on screen
const INK = '#152621';
const EYES = {
  L: { box: [600, 880], c: [764, 1009], r: [107, 110], sc: [771.5, 1018], sr: [98, 101], side: -1 },
  R: { box: [1080, 880], c: [1236, 1009], r: [107, 110], sc: [1229, 1018], sr: [98, 101], side: 1 },
};
const NEUTRAL = { up: 1, low: -1, lx: 0, ly: 0, mw: 68, mc: 28, mo: 0, mx: 0, lean: 0, lift: 0, sq: 0 };
const POSE = {
  idle: {},
  hello: { mc: 34, mo: 0.75, mw: 74 },
  thinking: { lx: 0.75, ly: -1, mw: 34, mc: 7, mx: 20, lean: 46, up: 0.94 },
  talking: { mc: 28 },
  delighted: { mc: 36, mo: 1, mw: 80 },
  waiter: { mw: 46, mc: 15, lean: -44, ly: 0.12, up: 0.86 },
};
const LENGTH = { hello: 2.7, delighted: 2.3, waiter: 0, thinking: 0, talking: 0, idle: 0 };

const VS = `attribute vec2 p; attribute vec2 t; varying vec2 v;
  void main(){ v=t; gl_Position=vec4(p,0.,1.); }`;
const FS = `precision mediump float; varying vec2 v; uniform sampler2D s; uniform float mode; uniform float amt; uniform float sweep;
  void main(){
    if(mode>.5){ vec2 q=(v-.5)*2.; float d=dot(q,q); float a=amt*pow(max(0.,1.-d),1.6);
      gl_FragColor=vec4(vec3(.36,.68,.53)*a,a); return; }
    vec4 c=texture2D(s,v);
    float b=v.x+v.y*.35-sweep; float g=exp(-b*b*90.)*.17+exp(-(b-.13)*(b-.13)*900.)*.12;
    gl_FragColor=vec4(c.rgb+vec3(.92,1.,.95)*g*c.a*(1.-c.rgb*.4),c.a);
  }`;

const spring = (f, z) => ({ x: 0, v: 0, f, z });
function step(s, target, dt) {
  const w = 6.2832 * s.f;
  s.v += (w * w * (target - s.x) - 2 * s.z * w * s.v) * dt;
  s.x += s.v * dt;
}
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

export class SaraMascot {
  constructor(canvas, urls, opts = {}) {
    this.canvas = canvas;
    this.manual = !!opts.manual;
    this.shadow = opts.shadow !== false;
    this.onstate = opts.onstate || (() => {});
    this.calm = opts.calm ?? (root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
    this.t = 0; this.st = 0; this.state = 'idle'; this.cues = []; this.seed = opts.seed || 7;
    this.cur = { ...NEUTRAL }; this.over = {};
    this.s = { y: spring(1.5, 0.62), sq: spring(2.5, 0.17), l1: spring(1.7, 0.3), l2: spring(2.3, 0.13), fx: spring(1.9, 0.5), fy: spring(1.9, 0.5) };
    this.blinkAt = 1.6; this.blinkT = 9; this.glance = [0, 0]; this.glanceAt = 3.4; this.sweepT = 9; this.pokeT = 9;
    this.face = document.createElement('canvas');
    this.g = this.face.getContext('2d');
    this.ready = this.load(urls).then(() => { if (this.dead) return this; this.initGL(); this.render(); if (!this.manual) this.run(); return this; });
  }
  rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }

  async load(urls) {
    this.img = {};
    await Promise.all(Object.entries(urls).map(async ([k, u]) => {
      const i = new Image(); i.src = u; await i.decode(); this.img[k] = i;
    }));
  }

  /* ---------- states ---------- */
  play(state) {
    if (!POSE[state]) return;
    this.state = state; this.st = 0; this.over = {}; this.cues = []; this.glance = [0, 0];
    const s = this.s, at = (t, f) => this.cues.push([t, f]);
    if (!this.calm) {
      if (state === 'hello') {
        at(0, () => { this.over.sq = 0.13; });
        at(0.2, () => { this.over.sq = 0; this.over.lift = 150; s.sq.v -= 2.2; s.y.v += 700; });
        at(0.46, () => { this.over.lift = 0; });
        at(0.8, () => { s.sq.v += 2.4; });
        at(1.0, () => { this.over.lean = 42; });
        at(1.3, () => { this.over.lean = -36; });
        at(1.6, () => { this.over.lean = 20; });
        at(1.9, () => { this.over.lean = 0; this.blink(); });
      }
      if (state === 'delighted') {
        at(0, () => { this.over.sq = 0.1; });
        at(0.14, () => { this.over.sq = 0; this.over.up = this.over.low = 0.5; this.over.lift = 120; s.sq.v -= 2; s.y.v += 600; this.sweepT = 0; });
        at(0.38, () => { this.over.lift = 0; });
        at(0.68, () => { s.sq.v += 2.2; this.over.lift = 62; });
        at(0.88, () => { this.over.lift = 0; });
        at(1.12, () => { s.sq.v += 1.5; });
        at(1.55, () => { this.over.up = 1; this.over.low = -1; });
      }
      if (state === 'thinking') at(0, () => this.blink());
      if (state === 'waiter') { at(0.05, () => this.blink()); at(0.55, () => { s.sq.v += 1.1; }); }
    }
    this.onstate(state);
  }
  blink() { this.blinkT = 0; }
  /** A tap. It pushes the jelly itself, so it works in any mood and quick taps add up. */
  poke(side = 0) {
    this.pokeT = 0;
    if (this.calm) return;
    const s = this.s, k = clamp(side, -1, 1);
    s.sq.v = clamp(s.sq.v + 2.6, -3.4, 3.4);
    s.l1.v = clamp(s.l1.v - k * 1700, -1800, 1800);
    s.y.v = clamp(s.y.v + 260, -600, 600);
    this.sweepT = 0;
  }

  /* ---------- time ---------- */
  update(dt) {
    this.t += dt; this.st += dt;
    while (this.cues.length && this.cues[0][0] <= this.st) this.cues.shift()[1]();
    if (LENGTH[this.state] && this.st > LENGTH[this.state]) this.play('idle');

    this.blinkT += dt; this.blinkAt -= dt; this.glanceAt -= dt; this.sweepT += dt; this.pokeT += dt;
    if (this.blinkAt <= 0) { if (this.over.up === undefined || this.over.up === 1) this.blink(); this.blinkAt = this.rnd() < 0.18 ? 0.32 : 2.4 + this.rnd() * 2.6; }
    if (this.glanceAt <= 0) {
      const away = this.state === 'idle' && !this.glance[0] && this.rnd() < 0.7;
      this.glance = away ? [(this.rnd() < 0.5 ? -1 : 1) * 0.6, this.rnd() * 0.4 - 0.2] : [0, 0];
      this.glanceAt = away ? 0.9 + this.rnd() * 0.5 : 2.6 + this.rnd() * 2.4;
    }

    const goal = { ...NEUTRAL, ...POSE[this.state], ...this.over };
    if (this.state === 'idle') { goal.lx += this.glance[0]; goal.ly += this.glance[1]; }
    if (this.state === 'talking') {
      const syll = Math.abs(Math.sin(this.t * 8.6)) * (0.55 + 0.45 * Math.sin(this.t * 3.1 + 1)) * (Math.sin(this.t * 1.7) > -0.75 ? 1 : 0);
      goal.mo = 0.62 * syll; goal.mw = 60 + 8 * Math.sin(this.t * 5.3); goal.lean = 16 * Math.sin(this.t * 1.9);
    }
    if (this.pokeT < 0.75 && this.state !== 'waiter') { // a giggle: eyes squeezed shut, open smile
      goal.up = goal.low = 0.5; goal.mo = 0.85; goal.mc = 36; goal.mw = 76;
    }
    if (this.state === 'thinking' && !this.calm) goal.lean += 12 * Math.sin(this.t * 2);
    const c = this.cur;
    for (const k in c) {
      const rate = k === 'mo' ? 22 : k === 'up' || k === 'low' ? 24 : k === 'lx' || k === 'ly' ? 15 : 11;
      c[k] += (goal[k] - c[k]) * (1 - Math.exp(-rate * dt));
    }
    if (this.calm) return;
    const s = this.s, sub = Math.max(1, Math.ceil(dt / 0.004)), h = dt / sub;
    for (let i = 0; i < sub; i++) {
      step(s.y, goal.lift, h); step(s.sq, goal.sq, h);
      step(s.l1, goal.lean, h); step(s.l2, s.l1.x, h);
      step(s.fx, c.lx * 13 + s.l1.x * 0.1, h); step(s.fy, c.ly * 11, h);
    }
    s.sq.x = clamp(s.sq.x, -0.2, 0.22);
    s.l1.x = clamp(s.l1.x, -150, 150); s.l2.x = clamp(s.l2.x, -170, 170);
  }

  /* ---------- face ---------- */
  lids() {
    let { up, low } = this.cur;
    const T = 0.24, t = this.blinkT / T;
    if (t < 1) { // quick close, softer open
      const b = t < 0.38 ? Math.sin((t / 0.38) * 1.5708) : Math.cos(((t - 0.38) / 0.62) * 1.5708);
      up += (-0.42 - up) * b; low += (-0.42 - low) * b;
    }
    return [up, Math.min(low, up)];
  }
  drawEye(k, up, low) {
    const g = this.g, e = EYES[k], [cx, cy] = e.c, [rx, ry] = e.r, I = this.img, W = 320, H = 260;
    const lid = (q) => { // half ellipse, q=1 top edge, q=-1 bottom edge
      g.ellipse(cx, cy, rx, Math.max(0.01, Math.abs(q) * ry), 0, Math.PI, q >= 0 ? 2 * Math.PI : 0, q < 0);
    };
    const open = (up - low) / 2;
    if (open > 0.03) {
      g.save(); g.beginPath();
      lid(up);
      g.ellipse(cx, cy, rx, Math.max(0.01, Math.abs(low) * ry), 0, low >= 0 ? 2 * Math.PI : 0, Math.PI, low >= 0);
      g.closePath(); g.clip();
      g.drawImage(I['eye' + k], e.box[0], e.box[1], W, H);
      g.beginPath(); g.ellipse(e.sc[0], e.sc[1], e.sr[0], e.sr[1], 0, 0, 7); g.clip();
      g.drawImage(I['pupil' + k], e.box[0] + this.cur.lx * 15, e.box[1] + this.cur.ly * 13, W, H);
      g.restore();
    }
    const shut = clamp((1 - up) / 0.25, 0, 1), closed = clamp(1 - open / 0.5, 0, 1);
    if (shut > 0) {
      g.save(); g.globalAlpha = Math.min(1, shut * 1.6); g.strokeStyle = INK; g.lineCap = 'round'; g.lineWidth = 15 + 4 * closed;
      g.beginPath();
      const qy = Math.abs(up) * ry, a0 = Math.PI, dir = up < 0;
      g.ellipse(cx, cy, rx - 8, Math.max(0.01, qy - 4), 0, a0, dir ? 0 : 2 * Math.PI, dir); g.stroke(); g.restore();
    }
    // lashes ride the outer corner of the lid; drawn as strokes once it is shut
    const px = cx + e.side * rx * 0.9, py = cy - ry * 0.42, d = 1 - up, m = clamp((d - 0.22) / 0.2, 0, 1);
    if (m < 1) {
      g.save(); g.globalAlpha = 1 - m; g.translate(px, py + d * 42); g.rotate(e.side * d * 0.62); g.translate(-px, -py);
      g.drawImage(I['lash' + k], e.box[0], e.box[1], W, H); g.restore();
    }
    if (m > 0) {
      g.save(); g.globalAlpha = m; g.fillStyle = INK; g.translate(cx + e.side * (rx - 10), cy); g.scale(e.side, 1);
      for (const [y, ang, len] of up < 0 ? [[2, 0.15, 44], [24, 0.6, 40]] : [[-6, 0.1, 44], [-26, -0.5, 42]]) {
        g.save(); g.translate(up < 0 ? -y * 0.35 : y * 0.35, y); g.rotate(ang); g.beginPath(); g.moveTo(-4, -8);
        g.quadraticCurveTo(len * 0.55, -5, len, -13); g.quadraticCurveTo(len * 0.65, 9, -4, 8); g.closePath(); g.fill(); g.restore();
      }
      g.restore();
    }
  }
  drawFace(px) {
    const g = this.g, c = this.cur, s = this.s, K = SCALES.find((k) => k >= (px / VIEW.s) * 0.95) || 0.7;
    const fw = Math.round(BODY.w * K);
    if (this.face.width !== fw) { this.face.width = fw; this.face.height = Math.round(BODY.h * K); }
    g.imageSmoothingQuality = 'high';
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.face.width, this.face.height);
    g.setTransform(K, 0, 0, K, -BODY.x * K, -BODY.y * K);
    g.drawImage(this.img.body, BODY.x, BODY.y, BODY.w, BODY.h);
    g.translate(s.fx.x, s.fy.x);
    const [up, low] = this.lids();
    this.drawEye('L', up, low); this.drawEye('R', up, low);
    const x = 999 + c.mx, y = 1128, w = c.mw, q = c.mc * 2, o = c.mo;
    g.lineCap = g.lineJoin = 'round'; g.strokeStyle = g.fillStyle = INK; g.lineWidth = 20;
    g.beginPath(); g.moveTo(x - w, y);
    if (o > 0.04) {
      const top = y + q * 0.55 * (1 - o), bot = q + o * 86;
      g.quadraticCurveTo(x, top + 4, x + w, y);
      g.bezierCurveTo(x + w * 0.86, y + bot * 0.78, x - w * 0.86, y + bot * 0.78, x - w, y);
      g.closePath(); g.stroke(); g.fill();
      g.save(); g.clip(); g.fillStyle = '#EE8A82'; g.beginPath();
      g.ellipse(x, y + bot * 0.62, w * 0.56, 8 + 24 * o, 0, 0, 7); g.fill(); g.restore();
    } else { g.quadraticCurveTo(x, y + q, x + w, y); g.stroke(); }
  }

  /* ---------- body ---------- */
  initGL() {
    const gl = this.gl = this.canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true, preserveDrawingBuffer: this.manual });
    if (!gl) { this.flat = this.canvas.getContext('2d'); return; }
    const sh = (t, src) => { const x = gl.createShader(t); gl.shaderSource(x, src); gl.compileShader(x); return x; };
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(p); gl.useProgram(p);
    this.u = Object.fromEntries(['mode', 'amt', 'sweep'].map((n) => [n, gl.getUniformLocation(p, n)]));
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    const a = gl.getAttribLocation(p, 'p'), b = gl.getAttribLocation(p, 't');
    gl.enableVertexAttribArray(a); gl.enableVertexAttribArray(b);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 16, 0); gl.vertexAttribPointer(b, 2, gl.FLOAT, false, 16, 8);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  size() {
    const d = Math.min(root.devicePixelRatio || 1, 2), w = Math.round(this.canvas.clientWidth * d) || this.canvas.width;
    if (this.canvas.width !== w) this.canvas.width = this.canvas.height = w;
    return w;
  }
  render() {
    const w = this.size(), s = this.s;
    this.drawFace(w);
    const live = this.calm ? 0 : 1;
    const float = live * 15 * Math.sin(this.t * 1.9), breath = live * 0.011 * Math.sin(this.t * 1.9 + 1.1);
    const y0 = Math.max(-10, s.y.x) + float, sq = s.sq.x + breath;
    const gl = this.gl;
    if (!gl) { const k = w / VIEW.s; this.flat.clearRect(0, 0, w, w); this.flat.drawImage(this.face, (BODY.x - VIEW.x) * k, (BODY.y - VIEW.y - y0) * k, BODY.w * k, BODY.h * k); return; }
    const X = (x) => ((x - VIEW.x) / VIEW.s) * 2 - 1, Y = (y) => 1 - ((y - VIEW.y) / VIEW.s) * 2;
    gl.viewport(0, 0, w, w); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if (this.shadow) {
      const k = clamp(1 - y0 / 520, 0.5, 1.05) * (1 + sq * 0.5), hw = 610 * k, hh = 92 * k, yy = 1642;
      const q = [[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([a, b]) => [X(CX + s.l1.x * 0.15 + a * hw), Y(yy + b * hh), a * 0.5 + 0.5, b * 0.5 + 0.5]);
      gl.uniform1f(this.u.mode, 1); gl.uniform1f(this.u.amt, 0.42 * k);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(q), gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    const N = 26, M = 8, out = [];
    const at = (i, j) => {
      const u = j / M, v = i / N, x = BODY.x + u * BODY.w - CX, y = BODY.y + v * BODY.h;
      const h = clamp((FLOOR - y) / (FLOOR - TOP), -0.05, 1.05), hp = Math.max(0, h);
      const wide = 1 + sq * (0.95 - 0.55 * hp) + 0.05 * s.sq.v * 0.05 * Math.sin(hp * 3.14);
      const bend = s.l1.x * hp * 0.55 + (s.l2.x * 1.15 - s.l1.x * 0.25) * hp * hp;
      const tilt = (s.l2.x / 1000) * x * hp * 0.55;
      out.push(X(CX + x * wide + bend), Y(FLOOR - (FLOOR - y) * (1 - sq * 0.95) - y0 + tilt), u, v);
    };
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { at(i, j); at(i + 1, j); at(i, j + 1); at(i, j + 1); at(i + 1, j); at(i + 1, j + 1); }
    gl.uniform1f(this.u.mode, 0); gl.uniform1f(this.u.sweep, this.sweepT < 1.1 ? -0.4 + (this.sweepT / 1.1) * 2.2 : 9);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.face);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, out.length / 4);
  }
  run() {
    let last = 0;
    const tick = (now) => {
      if (this.dead) return;
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016); last = now;
      this.update(dt); this.render(); requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  /** Stops drawing and hands the graphics memory back. The canvas cannot be used again. */
  destroy() {
    if (this.dead) return;
    this.dead = true;
    this.gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
SaraMascot.STATES = Object.keys(POSE);

import type { Img, Theme } from './assets';
import { theme as pack } from './assets';
import { type Sim, dirOf } from './sim/sim';
import type { AbilityKind, Cell, Role } from './sim/types';
import { THROW } from './sim/sim';

/**
 * Dibuja la partida solo con drawImage: cada celda, personaje, objeto y marca es un sprite de /assets.
 * Los tamaños se expresan en celdas, así que se pueden reemplazar los PNG por otros de mayor resolución.
 */
const M = 9; // margen de árboles alrededor del mapa
export const EMO = { question: 0, exclamation: 1, sleeps: 2, heart: 3, music: 4, faceSad: 5, star: 6, swirl: 7, faceHappy: 8, idea: 9 } as const;
export interface View { selected: number; aim: AbilityKind | null; cursor: Cell | null; marker: Cell | null; dest: Cell | null; skins: Record<Role, string>; pet: boolean; still: boolean }
interface Fx { img: string; frames: number; x: number; y: number; t: number; dur: number; size: number; up: number }
interface Pop { emo: number; x: number; y: number; t: number }

export class Renderer {
  ctx: CanvasRenderingContext2D; tile = 32; camX = 0; camY = 0; wide = false; free = 0;
  private layer = document.createElement('canvas'); private sig = ''; protected time = 0; protected glow = new Map<number, [number, number]>();
  protected fx: Fx[] = []; protected pops: Pop[] = []; private pet = { x: -99, y: 0, dir: 3 }; protected snap = true;
  constructor(public canvas: HTMLCanvasElement, public sim: Sim, public th: Theme) { this.ctx = canvas.getContext('2d')!; }
  setSim(s: Sim) { this.sim = s; this.sig = ''; this.fx = []; this.pops = []; this.glow.clear(); this.snap = true; this.pet.x = -99; }
  setTheme(t: Theme) { this.th = t; this.sig = ''; }
  protected img(k: string): Img | undefined { return pack(this.th)?.[k]; }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), w = Math.max(1, Math.round(this.canvas.clientWidth * dpr)), h = Math.max(1, Math.round(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    const { w: mw, h: mh } = this.sim.s, near = Math.max(16, Math.floor(Math.min(w / 11, h / 9) / 16) * 16), fit = Math.max(8, Math.min(w / (mw + 1), (h - Math.min(150 * dpr, h * 0.22)) / mh));
    this.tile = this.wide ? Math.min(fit, near) : near;
  }
  toCell(px: number, py: number, _ground = false): Cell { const k = this.canvas.width / Math.max(1, this.canvas.clientWidth); return { x: Math.floor((px * k + this.camX) / this.tile), y: Math.floor((py * k + this.camY) / this.tile) }; }
  /** Centro de una celda en píxeles CSS (para ubicar carteles). */
  toScreen(x: number, y: number): Cell { const k = this.canvas.width / Math.max(1, this.canvas.clientWidth); return { x: ((x + 0.5) * this.tile - this.camX) / k, y: ((y + 0.5) * this.tile - this.camY) / k }; }
  pan(dx: number, dy: number) { const k = this.canvas.width / Math.max(1, this.canvas.clientWidth); this.camX -= dx * k; this.camY -= dy * k; this.free = 2.5; this.clampCam(); }
  private clampCam() {
    const W = this.canvas.width, H = this.canvas.height, mw = this.sim.s.w * this.tile, mh = this.sim.s.h * this.tile, m = this.tile * 1.5, k = W / Math.max(1, this.canvas.clientWidth);
    // Arriba y abajo se deja lugar para la botonera.
    const cl = (v: number, size: number, map: number, a: number, b: number) => (map + a + b <= size ? (map + b - a - size) / 2 : Math.min(map - size + b, Math.max(-a, v)));
    this.camX = cl(this.camX, W, mw, m, m); this.camY = cl(this.camY, H, mh, Math.max(m, Math.min(96 * k, H * 0.16)), Math.max(m, Math.min(100 * k, H * 0.2)));
  }
  pop(emo: keyof typeof EMO, x: number, y: number) { this.pops.push({ emo: EMO[emo], x, y, t: 0 }); }
  burst(img: 'smoke' | 'ring' | 'spark' | 'splash', x: number, y: number, size = 1.6) { const n = { smoke: 6, ring: 5, spark: 6, splash: 6 }[img]; this.fx.push({ img: 'f:' + img, frames: n, x, y, t: 0, dur: img === 'ring' ? 0.5 : 0.6, size, up: 0 }); }

  // ---------- capa fija ----------
  private rnd(x: number, y: number, n: number) { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return Math.floor((v - Math.floor(v)) * n); }
  private build() {
    const s = this.sim, st = s.s, sig = st.terrain.join('') + st.levers.map((l) => +l.on).join('') + this.th; if (sig === this.sig || !this.img('t:ground')) return; this.sig = sig;
    const nh = (k: string, n: number) => (this.img(k)?.naturalHeight ?? 0) / n;
    // Resolución de la capa fija: la del sprite más fino, para que sirva también con arte propio en alta.
    const B = Math.min(48, Math.max(16, nh('t:ground', 1), nh('t:wall', 3), nh('t:road', 3), nh('t:water', 3), nh('p:door', 1))), L = this.layer; L.width = (st.w + 2 * M) * B; L.height = (st.h + 2 * M) * B; const c = L.getContext('2d')!; c.imageSmoothingEnabled = false;
    const px = (v: number) => (v + M) * B, T = (x: number, y: number) => s.t(x, y);
    const each = (f: (x: number, y: number, t: string) => void) => { for (let y = -M; y < st.h + M; y++) for (let x = -M; x < st.w + M; x++) f(x, y, T(x, y)); };
    /** n de cols x rows cuadros dentro de la hoja. */
    const put = (k: string, cols: number, rows: number, cx: number, cy: number, x: number, y: number, w = 1, h = 1) => { const i = this.img(k); if (!i) return; const fw = i.naturalWidth / cols, fh = i.naturalHeight / rows; c.imageSmoothingEnabled = fw > w * B; c.drawImage(i, cx * fw, cy * fh, fw, fh, px(x), px(y), w * B, h * B); };
    /** Baldosa de 9 recortes armada por cuartos según los vecinos. */
    const nine = (k: string, x: number, y: number, same: (x: number, y: number) => boolean) => {
      const i = this.img(k); if (!i) return; const q = i.naturalWidth / 6;
      for (let qy = 0; qy < 2; qy++) for (let qx = 0; qx < 2; qx++) { const cx = same(x + (qx ? 1 : -1), y) ? 1 : qx * 2, cy = same(x, y + (qy ? 1 : -1)) ? 1 : qy * 2; c.drawImage(i, (cx * 2 + qx) * q, (cy * 2 + qy) * q, q, q, px(x + qx / 2), px(y + qy / 2), B / 2, B / 2); }
    };
    const wet = (x: number, y: number) => '~:;'.includes(T(x, y)), water = (x: number, y: number) => s.isWater(x, y);
    const beach = (x: number, y: number) => { if (wet(x, y)) return true; if (!'."'.includes(T(x, y))) return T(x, y) === ','; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (wet(x + i, y + j)) return true; return false; };
    each((x, y) => put('t:ground', 4, 1, this.rnd(x, y, 4), 0, x, y));
    each((x, y, t) => { if (beach(x, y)) nine('t:road', x, y, (a, b) => beach(a, b) || '#H'.includes(T(a, b))); else if (t === '.' && this.rnd(x + 9, y, this.th === 'princess' ? 14 : 9) === 0) put('t:deco', 4, 1, this.rnd(x, y + 5, 4), 0, x, y); });
    const inner = (x: number, y: number) => '_'.includes(T(x, y)) || ('DLKXb='.includes(T(x, y)) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => T(x + a, y + b) === '_'));
    each((x, y) => { if (inner(x, y)) put('t:floor', 4, 1, this.rnd(x, y, 4), 0, x, y); });
    each((x, y, t) => { if (water(x, y)) { nine('t:water', x, y, (a, b) => water(a, b) || (wet(a, b) && !water(a, b) ? false : '#'.includes(T(a, b)) && water(x, y) && Math.abs(a - x) === 1)); if (t !== '~' && wet(x, y)) put('t:water_deco', 4, 1, 3, 0, x, y); else if (this.rnd(x, y, 6) === 0 && t === '~' && water(x - 1, y) && water(x + 1, y) && water(x, y - 1) && water(x, y + 1)) put('t:water_deco', 4, 1, this.rnd(y, x, 3), 0, x, y); } });
    for (const [x, y] of s.def.plazas ?? []) put('p:plaza', 1, 1, 0, 0, x, y, 2, 2);
    for (const [x, y] of s.def.boats ?? []) put('p:boat', 1, 1, 0, 0, x, y, 2, 1);
    const W = (x: number, y: number) => T(x, y) === '#', F = (x: number, y: number) => '=#'.includes(T(x, y));
    for (let y = -M; y < st.h + M; y++) for (let x = -M; x < st.w + M; x++) {
      const t = T(x, y);
      if (t === '#') { const l = W(x - 1, y), r = W(x + 1, y), u = W(x, y - 1), d = W(x, y + 1); put('t:wall', 4, 3, !l && !r ? 0 : !l ? 1 : !r ? 3 : 2, !d ? 2 : !u ? 0 : 1, x, y); }
      else if (t === '=') { const l = F(x - 1, y), r = F(x + 1, y), u = F(x, y - 1), d = F(x, y + 1); put('t:lowwall', 8, 1, (u || d) && !l && !r ? 1 : (l || r) && !u && !d ? 0 : r && d ? 2 : l && d ? 3 : r && u ? 4 : l && u ? 5 : 7, 0, x, y); }
      else if (t === '"') put('p:hide', 1, 1, 0, 0, x, y); else if (t === 'b') put('p:barrel', 1, 1, 0, 0, x, y); else if (t === 'o') put('p:rock', 1, 1, 0, 0, x, y);
      else if (t === 'D') put('p:door', 1, 1, 0, 0, x, y); else if (t === 'X') put('p:barricade', 1, 1, 0, 0, x, y);
      else if (t === 'T') { if ((x + y) % 2 === 0 || !(T(x - 1, y) === 'T' && T(x + 1, y) === 'T' && T(x, y - 1) === 'T' && T(x, y + 1) === 'T')) put('t:trees', 2, 1, this.rnd(x, y, 2), 0, x - 0.35, y - 0.7, 1.7, 1.7); }
      else if (t === 'L') { const l = st.levers.find((q) => q.x === x && q.y === y); put('p:lever', 2, 1, l?.on ? 1 : 0, 0, x, y); }
    }
    for (const [x, y] of s.def.houses ?? []) put('p:house', 1, 1, 0, 0, x, y, 4, 3);
  }

  // ---------- cuadro ----------
  draw(dt: number, v: View) {
    this.time += dt; this.resize(); this.build(); const c = this.ctx, s = this.sim, st = s.s, T = this.tile; c.imageSmoothingEnabled = false;
    const sel = st.specs[v.selected]; this.free = Math.max(0, this.free - dt);
    const fo = v.aim && v.cursor ? { x: v.cursor.x, y: v.cursor.y } : v.marker && v.still ? v.marker : sel ? (sel.inVehicle && st.vehicle ? { x: st.vehicle.x + 0.5, y: st.vehicle.y + 0.5 } : sel) : { x: st.w / 2, y: st.h / 2 };
    if (this.free <= 0 || this.wide) {
      const tx = (fo.x + 0.5) * T - this.canvas.width / 2, ty = (fo.y + 0.5) * T - this.canvas.height / 2, k = this.snap ? 1 : 1 - Math.exp(-dt * 6);
      this.camX += (tx - this.camX) * k; this.camY += (ty - this.camY) * k; this.snap = false;
    }
    this.clampCam(); const ox = Math.round(this.camX), oy = Math.round(this.camY);
    c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (!this.layer.width) return; const lb = this.layer.width / (st.w + 2 * M);
    const x0 = Math.max(-M, ox / T), y0 = Math.max(-M, oy / T), x1 = Math.min(st.w + M, (ox + this.canvas.width) / T), y1 = Math.min(st.h + M, (oy + this.canvas.height) / T);
    if (x1 > x0 && y1 > y0) c.drawImage(this.layer, (x0 + M) * lb, (y0 + M) * lb, (x1 - x0) * lb, (y1 - y0) * lb, x0 * T - ox, y0 * T - oy, (x1 - x0) * T, (y1 - y0) * T);
    const sp = (k: string, cols: number, rows: number, cx: number, cy: number, x: number, y: number, w: number, a = 1, hRatio?: number) => {
      const i = this.img(k); if (!i) return; const fw = i.naturalWidth / cols, fh = i.naturalHeight / rows, h = hRatio ?? (w * fh) / fw; if (a < 1) c.globalAlpha = a; c.imageSmoothingEnabled = fw > w * T;
      c.drawImage(i, Math.floor(cx) * fw, Math.floor(cy) * fh, fw, fh, Math.round(x * T - ox), Math.round(y * T - oy), Math.round(w * T), Math.round(h * T)); if (a < 1) c.globalAlpha = 1;
    };
    const wob = Math.sin(this.time * 5);

    // Conos de visión: una baldosa de luz por celda visible, con fundido suave.
    const want = new Map<number, [number, number]>();
    for (const g of st.guards) { const lv = g.state === 'alert' ? 2 : g.state === 'suspect' || g.detect > 0.05 ? 1 : 0, R = s.rangeOf(g); for (const q of s.vision(g)) { const k = q.y * st.w + q.x, a = 0.72 - 0.3 * Math.min(1, Math.hypot(q.x - g.x, q.y - g.y) / R), o = want.get(k); if (!o || lv > o[1] || (lv === o[1] && a > o[0])) want.set(k, [a, lv]); } }
    const f = Math.min(1, dt * 12);
    for (const [k, [a, lv]] of want) { const o = this.glow.get(k); this.glow.set(k, o ? [o[0] + (a - o[0]) * f, lv] : [a * f, lv]); }
    for (const [k, o] of this.glow) { if (!want.has(k)) { o[0] -= dt * 4; if (o[0] <= 0.02) { this.glow.delete(k); continue; } } sp(['f:cell_green', 'f:cell_yellow', 'f:cell_red'][o[1]], 1, 1, 0, 0, (k % st.w) + 0.04, Math.floor(k / st.w) + 0.04, 0.92, o[0]); }

    // Salida
    const [ex, ey, ew, eh] = s.def.exit, go = s.readyToLeave; for (let y = 0; y < eh; y++) for (let x = 0; x < ew; x++) sp(go ? 'f:cell_yellow' : 'f:cell_white', 1, 1, 0, 0, ex + x + 0.04, ey + y + 0.04, 0.92, go ? 0.4 + 0.2 * wob : 0.22);
    // Puntería
    if (v.aim && sel) {
      const R = Math.ceil(THROW[v.aim]); for (let y = Math.round(sel.y) - R; y <= sel.y + R; y++) for (let x = Math.round(sel.x) - R; x <= sel.x + R; x++) if (s.canThrow(v.selected, v.aim, x, y)) sp('f:cell_blue', 1, 1, 0, 0, x + 0.04, y + 0.04, 0.92, 0.42);
      if (v.cursor) { const r = v.aim === 'smoke' ? 1 : 0; sp('f:select', 1, 1, 0, 0, v.cursor.x - r, v.cursor.y - r, 1 + 2 * r); }
    }
    if (v.dest && !v.aim) sp('f:select', 1, 1, 0, 0, v.dest.x + 0.1, v.dest.y + 0.1, 0.8, 0.55 + 0.25 * wob);
    if (v.marker) sp('f:cell_yellow', 1, 1, 0, 0, v.marker.x + 0.04, v.marker.y + 0.04, 0.92, 0.55 + 0.25 * wob);

    for (const n of st.nets) sp('p:net', 1, 1, 0, 0, n.x, n.y, 1);
    for (const k of st.checkpoints) sp('p:flag', 4, 1, k.on ? (this.time * 6) % 4 : 0, 0, k.x, k.y - 0.1, 1, k.on ? 1 : 0.65);

    // Todo lo que está parado, ordenado por profundidad
    const list: [number, () => void][] = []; const add = (y: number, d: () => void) => list.push([y, d]);
    const shadow = (x: number, y: number) => sp('f:shadow', 1, 1, 0, 0, x + 0.14, y + 0.62, 0.72, 0.35);
    const char = (name: string, x: number, y: number, col: number, row: number, a = 1) => { const i = this.img('c:' + name); if (!i) return; const w = 1, h = (i.naturalHeight / 7) / (i.naturalWidth / 4); sp('c:' + name, 4, 7, col, row, x, y + 0.94 - h, w, a); };
    const walk = (m: boolean, step: number) => (m ? 1 + 2 * (Math.floor(step * 1.6) % 2) : 0);
    const dog = (x: number, y: number, dir: number, m: boolean, step: number) => { const i = this.img('c:mascota'); if (!i) return; const flip = dir === 2 || dir === 0, fr = m ? Math.floor(step * 3) % 2 : 0, fw = i.naturalWidth / 2; c.save(); c.translate(Math.round((x + 0.5) * T - ox), Math.round(y * T - oy)); if (flip) c.scale(-1, 1); c.drawImage(i, fr * fw, 0, fw, i.naturalHeight, Math.round(-T / 2), 0, T, T); c.restore(); };
    for (const g of st.gems) if (!g.got) add(g.y, () => { sp('p:gem', 1, 1, 0, 0, g.x + 0.29, g.y + 0.2 + 0.06 * Math.sin(this.time * 3 + g.x), 0.42); });
    for (const a of st.artifacts) if (!a.got) add(a.y, () => { sp('f:cell_yellow', 1, 1, 0, 0, a.x + 0.04, a.y + 0.04, 0.92, 0.3 + 0.15 * wob); sp('p:artifact', 1, 1, 0, 0, a.x + 0.08, a.y + 0.14 + 0.05 * wob, 0.84); });
    add(ey + eh - 0.5, () => sp('p:flag', 4, 1, (this.time * 7) % 4, 0, ex + ew - 1, ey - 0.25, 1.2));
    st.allies.forEach((a, i) => { const pet = a.id === 'mascota';
      if (!a.freed) add(a.y, () => { if (pet) dog(a.x, a.y, 2, false, 0); else char(a.id, a.x, a.y, 0, 0); sp('p:bars', 1, 1, 0, 0, a.x, a.y, 1, 0.95); });
      else { const L = st.specs[a.leader]; if (!L.inVehicle && L.caughtT <= 0) add(a.y - 0.01 * i, () => { shadow(a.x, a.y); if (pet) dog(a.x, a.y, a.dir, a.moving, a.step); else char(a.id, a.x, a.y, a.dir, walk(a.moving, a.step)); }); } });
    st.specs.forEach((p, i) => {
      if (p.inVehicle) return; const x = Math.round(p.x), y = Math.round(p.y), swim = s.isWater(x, y), bush = s.t(x, y) === '"', caught = p.caughtT > 0;
      add(p.y + 0.01, () => {
        if (i === v.selected) sp('f:select', 1, 1, 0, 0, p.x - 0.04, p.y - 0.02, 1.08, 0.9); if (!swim) shadow(p.x, p.y);
        const nm = v.skins[p.role], row = caught ? 6 : p.busy ? 4 : walk(p.moving, p.step), col = caught ? 0 : p.dir, a = caught ? Math.min(1, p.caughtT) : bush ? 0.75 : 1;
        if (swim) { const im = this.img('c:' + nm); if (im) { const fw = im.naturalWidth / 4, fh = im.naturalHeight / 7, h = fh / fw; c.globalAlpha = 0.85; c.drawImage(im, col * fw, row * fh, fw, fh * 0.7, Math.round(p.x * T - ox), Math.round((p.y + 1.06 - h + 0.05 * wob) * T - oy), T, Math.round(h * 0.7 * T)); c.globalAlpha = 1; } }
        else char(nm, p.x, p.y - (s.t(x, y) === '=' ? 0.25 : 0), col, row, a);
        if (bush) sp('p:hide', 1, 1, 0, 0, x, y + 0.12, 1);
        if (p.busy) { const k = p.busy.t / p.busy.total; for (let q = 0; q < 4; q++) sp(k * 4 > q ? 'f:cell_yellow' : 'f:cell_white', 1, 1, 0, 0, p.x + q * 0.25, p.y - 0.55, 0.23, k * 4 > q ? 1 : 0.6); }
      });
    });
    if (v.pet && sel && !st.allies.some((a) => a.id === 'mascota')) {
      const q = this.pet, to = sel.trail[2] ?? sel.trail[sel.trail.length - 1] ?? sel; if (q.x < -50 || Math.hypot(q.x - to.x, q.y - to.y) > 7) { q.x = to.x; q.y = to.y; }
      const dx = to.x - q.x, dy = to.y - q.y, d = Math.hypot(dx, dy), mv = d > 0.05; if (mv) { const m = Math.min(d, dt * 4); q.x += (dx / d) * m; q.y += (dy / d) * m; if (Math.abs(dx) > 0.02) q.dir = dirOf(dx, 0); }
      if (!sel.inVehicle && !s.isWater(Math.round(q.x), Math.round(q.y))) add(q.y - 0.02, () => { shadow(q.x, q.y); dog(q.x, q.y, q.dir, mv, this.time * 2); });
    }
    st.guards.forEach((g) => add(g.y, () => {
      const jump = g.hop ? Math.sin(Math.min(1, g.hop.t) * Math.PI) * 1.2 : 0; shadow(g.x, g.y);
      if (g.state === 'asleep') { char(g.kind, g.x, g.y, 0, 6); if (g.netted) sp('p:net', 1, 1, 0, 0, g.x - 0.05, g.y - 0.05, 1.1); }
      else char(g.kind, g.x, g.y - jump, g.dir, g.hop ? 5 : walk(g.moving, g.step));
      const e = g.state === 'asleep' ? (g.dizzy ? EMO.swirl : EMO.sleeps) : g.state === 'alert' ? EMO.exclamation : g.state === 'suspect' ? EMO.question : g.state === 'investigate' ? EMO.music : g.detect > 0.05 ? EMO.question : -1;
      if (e >= 0) { const low = g.state === 'asleep' && g.sleepT < 5; sp('f:emotes', 10, 1, e, 0, g.x + 0.12, g.y - 0.72 - jump + 0.04 * wob, 0.8, low ? 0.45 + 0.4 * Math.abs(Math.sin(this.time * 6)) : 1); }
    }));
    if (st.vehicle) { const V = st.vehicle; add(V.y + 0.8, () => { const i = this.img('p:vehicle'); if (!i) return; const w = 2.5 * T, h = (w * i.naturalHeight) / i.naturalWidth; c.save(); c.translate(Math.round((V.x + 1) * T - ox), Math.round((V.y + 1 + (V.moving ? 0.02 * Math.sin(this.time * 30) : 0)) * T - oy)); c.rotate([0, Math.PI, Math.PI / 2, -Math.PI / 2][V.dir]); c.drawImage(i, Math.round(-w / 2), Math.round(-h / 2), Math.round(w), Math.round(h)); c.restore(); if (V.inside.includes(v.selected)) sp('f:arrow', 1, 1, 0, 0, V.x + 0.7, V.y - 1 + 0.1 * wob, 0.6); }); }
    if (st.decoy) { const d = st.decoy, k = d.fly > 0 ? 1 - d.fly / 0.45 : 1, x = d.fx + (d.x - d.fx) * k, y = d.fy + (d.y - d.fy) * k - Math.sin(k * Math.PI) * 1.5; add(d.y + 0.1, () => { sp('p:decoy', 1, 1, 0, 0, x + (k >= 1 ? 0.04 * Math.sin(this.time * 40) : 0), y, 1); if (k >= 1) sp('f:emotes', 10, 1, EMO.music, 0, x + 0.1, y - 0.75 + 0.05 * wob, 0.8); }); }
    list.sort((a, b) => a[0] - b[0]).forEach((q) => q[1]());

    for (const k of st.smokes) {
      if (k.fly > 0) { const q = 1 - k.fly / 0.45; sp('p:smokebomb', 1, 1, 0, 0, k.fx + (k.x - k.fx) * q + 0.2, k.fy + (k.y - k.fy) * q - Math.sin(q * Math.PI) * 1.5 + 0.2, 0.6); continue; }
      const a = Math.min(1, k.t) * 0.9; for (let q = 0; q < 9; q++) { const w = (q * 137.5 * Math.PI) / 180, r = q === 0 ? 0 : 0.95 + 0.12 * Math.sin(this.time * 1.5 + q), fr = 2 + (Math.floor(this.time * 3 + q) % 2); sp('f:smoke', 6, 1, fr, 0, k.x + 0.5 + Math.cos(w) * r - 0.95, k.y + 0.45 + Math.sin(w) * r - 0.95, 1.9, a); }
    }
    // Flechas sobre lo que se puede hacer
    if (sel && sel.caughtT <= 0) {
      const at = (x: number, y: number) => sp('f:arrow', 1, 1, 0, 0, x + 0.22, y - 0.75 + 0.1 * wob, 0.56);
      st.allies.forEach((a) => { if (!a.freed) at(a.x, a.y); }); st.artifacts.forEach((a) => { if (!a.got) at(a.x, a.y); });
      if (sel.role === 'buzo') st.levers.forEach((l) => { if (!l.on) at(l.x, l.y); });
      if (sel.role === 'artificiero') for (let y = 0; y < st.h; y++) for (let x = 0; x < st.w; x++) if (s.t(x, y) === 'D') at(x, y);
      if (st.vehicle && !sel.inVehicle && (sel.role === 'conductor' || st.vehicle.driver >= 0)) at(st.vehicle.x + 0.5, st.vehicle.y - 0.4);
      if (go) at(ex + (ew - 1) / 2, ey);
    }
    if (v.marker) sp('f:arrow', 1, 1, 0, 0, v.marker.x + 0.15, v.marker.y - 0.8 + 0.12 * wob, 0.7);
    this.fx = this.fx.filter((e) => { e.t += dt; if (e.t >= e.dur) return false; sp(e.img, e.frames, 1, (e.t / e.dur) * e.frames, 0, e.x + 0.5 - e.size / 2, e.y + 0.5 - e.size / 2, e.size); return true; });
    this.pops = this.pops.filter((e) => { e.t += dt; if (e.t > 1.2) return false; sp('f:emotes', 10, 1, e.emo, 0, e.x + 0.1, e.y - 0.7 - e.t * 0.5, 0.8, Math.min(1, (1.2 - e.t) * 3)); return true; });
  }
}

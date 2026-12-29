import { Renderer, EMO, type View } from './render';
import { type Sim, THROW, dirOf } from './sim/sim';
import type { Cell } from './sim/types';

/**
 * Vista en diagonal (isométrica) con el arte 3D de /assets/normal/iso. La simulación sigue siendo la
 * misma grilla: acá solo se proyecta. Todo se dibuja con drawImage.
 */
const M = 10;       // margen de selva alrededor del mapa
const CW = 96;      // ancho del rombo en la capa fija del piso
const COLS = 8;     // cuadros por fila en las hojas de personajes
const TEX = 8;      // celdas que cubre una textura de piso antes de repetirse
/** Alto de la figura de pie dentro de su cuadro y margen bajo los pies (los fija tools/build_iso.py). */
const STAND = 240, FOOT = 12;
const HEIGHT: Record<string, number> = { boina: 1.12, buzo: 1.12, artificiero: 1.22, conductor: 1.02, guardia: 1.04, jefe: 1.16, aliado1: 0.96, aliado2: 0.94, aliado3: 0.98, perro: 0.55 };
/** Icono para cada gesto del render original (mismo orden que EMO). */
const ICONS = ['question', 'alert', 'sleep', 'heart', 'note', 'sad', 'star', 'star', 'heart', 'alert'] as const;
const F = { idle: 0, walk: [1, 2, 3, 4], crouch: 5, act: 6, extra: 7 } as const;

/** Objetos: ancho en rombos y cuánto baja la base respecto del centro de la celda (en altos de rombo). */
const PROP = {
  wall: [1.02, 0.5], sandbag: [0.98, 0.46], pine: [1.15, 0.3], tree: [1.5, 0.35], bush: [0.9, 0.4],
  barrel: [0.56, 0.3], rock: [0.82, 0.36], cage: [0.95, 0.46], flag: [0.6, 0.15], medal: [0.34, -0.25], clock: [0.34, 0.15], crates: [0.78, 0.42],
  door: [1.02, 0.5], barricade: [0.98, 0.42], lever0: [0.55, 0.3], lever1: [0.55, 0.3], boat: [1.7, 0.6], house: [3.3, 1.75], reeds: [0.6, 0.3],
} as const;
type PropName = keyof typeof PROP;

export class IsoRenderer extends Renderer {
  private ground = document.createElement('canvas'); private built = ''; private th2 = 32; private buddy = { x: -99, y: 0, dir: 3 };

  setSim(s: Sim) { super.setSim(s); this.built = ''; this.buddy.x = -99; }
  private get hw() { return this.tile / 2; }
  private get hh() { return this.th2 / 2; }
  /** Centro de la celda (x, y) en píxeles del mundo. */
  private sx(x: number, y: number) { return (x - y) * this.hw; }
  private sy(x: number, y: number) { return (x + y) * this.hh; }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), w = Math.max(1, Math.round(this.canvas.clientWidth * dpr)), h = Math.max(1, Math.round(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    const { w: mw, h: mh } = this.sim.s, span = (mw + mh) / 2;
    const near = Math.round(Math.max(64, w < h ? w / 6 : h / 6)), fit = Math.min(w / (span + 1), (h * 0.8) / (span / 2 + 1));
    this.tile = this.wide ? Math.round(Math.min(near, Math.max(28, fit))) : near; this.th2 = this.tile / 2;
  }

  private cssK() { return this.canvas.width / Math.max(1, this.canvas.clientWidth); }
  toScreen(x: number, y: number): Cell { const k = this.cssK(); return { x: (this.sx(x, y) - this.camX) / k, y: (this.sy(x, y) - this.camY) / k }; }
  /** Celda tocada. Si no se está apuntando, tocar el cuerpo de un guardia o del perro cuenta como tocarlo. */
  toCell(px: number, py: number, ground = false): Cell {
    const k = this.cssK(), wx = px * k + this.camX, wy = py * k + this.camY, T = this.tile;
    if (!ground) {
      const hit = (x: number, y: number, h: number) => Math.abs(wx - this.sx(x, y)) < T * 0.3 && wy > this.sy(x, y) - T * h && wy < this.sy(x, y) + this.th2 * 0.25;
      const st = this.sim.s;
      for (const g of st.guards) if (g.state !== 'asleep' && hit(g.x, g.y, HEIGHT[g.kind] ?? 1)) return { x: Math.round(g.x), y: Math.round(g.y) };
      for (const a of st.allies) if (!a.freed && hit(a.x, a.y, 0.9)) return { x: a.x, y: a.y };
      const car = st.vehicle;
      if (car && Math.abs(wx - this.sx(car.x + 0.5, car.y + 0.5)) < T * 0.9 && wy > this.sy(car.x + 0.5, car.y + 0.5) - T * 0.9 && wy < this.sy(car.x + 0.5, car.y + 0.5) + this.th2 * 0.7) return { x: Math.round(car.x), y: Math.round(car.y) };
      for (let y = 0; y < st.h; y++) for (let x = 0; x < st.w; x++) if (this.sim.t(x, y) === 'D' && hit(x, y, 0.75)) return { x, y };
    }
    const u = wx / this.hw, v = wy / this.hh; return { x: Math.round((u + v) / 2), y: Math.round((v - u) / 2) };
  }
  pan(dx: number, dy: number) { const k = this.cssK(); this.camX -= dx * k; this.camY -= dy * k; this.free = 2.5; this.clamp(); }
  /** La cámara puede moverse mientras su centro siga sobre el mapa. */
  private clamp() {
    const { w, h } = this.sim.s, cx = this.camX + this.canvas.width / 2, cy = this.camY + this.canvas.height / 2;
    const u = cx / this.hw, v = cy / this.hh, x = Math.max(1, Math.min(w - 2, (u + v) / 2)), y = Math.max(1, Math.min(h - 2, (v - u) / 2));
    this.camX = this.sx(x, y) - this.canvas.width / 2; this.camY = this.sy(x, y) - this.canvas.height / 2;
  }

  // ---------- piso ----------
  private noise(x: number, y: number) { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); }
  private buildGround() {
    const s = this.sim, st = s.s, sig = st.terrain.join('') + st.levers.map((l) => +l.on).join('') + this.th; if (sig === this.built) return;
    const grass = this.img('i:grass'), dirt = this.img('i:dirt'), water = this.img('i:water'), road = this.img('i:road'), stone = this.img('i:stone'), sand = this.img('i:sand'), shore = this.img('i:shore');
    if (!grass || !dirt || !water || !road || !stone || !sand || !shore) return; this.built = sig;
    const n = st.w + st.h + 4 * M, L = this.ground; L.width = (n * CW) / 2; L.height = (n * CW) / 4;
    const c = L.getContext('2d')!, hw = CW / 2, hh = CW / 4, ox = (st.h + 2 * M) * hw, oy = (2 * M + 1) * hh;
    c.setTransform(hw, hh, -hw, hh, ox, oy);
    const mod = (v: number) => ((v % TEX) + TEX) % TEX;
    /** Una celda de una textura que se repite cada TEX celdas. */
    const tile = (i: HTMLImageElement, x: number, y: number) => { const tw = i.naturalWidth / TEX; c.drawImage(i, mod(x) * tw, mod(y) * tw, tw, tw, x - 0.5, y - 0.5, 1.015, 1.015); };
    const t = (x: number, y: number) => (x >= 0 && y >= 0 && x < st.w && y < st.h ? s.t(x, y) : 'T');
    const each = (f: (x: number, y: number, ch: string) => void) => { for (let y = -M; y < st.h + M; y++) for (let x = -M; x < st.w + M; x++) f(x, y, t(x, y)); };
    const wet = (ch: string) => ch === '~' || ch === ':' || ch === ';';
    each((x, y) => tile(grass, x, y));
    // Senderos de tierra por donde patrullan los guardias y hasta la salida.
    const spots = new Map<string, [number, number]>(); const mark = (x: number, y: number) => spots.set(x + ',' + y, [x, y]);
    const line = ([ax, ay]: readonly [number, number], [bx, by]: readonly [number, number]) => { const d = Math.max(Math.abs(bx - ax), Math.abs(by - ay)); for (let i = 0; i <= d; i++) mark(Math.round(ax + ((bx - ax) * i) / (d || 1)), Math.round(ay + ((by - ay) * i) / (d || 1))); };
    for (const g of this.sim.def.guards) g.path.forEach((p, i) => line(p, g.path[(i + 1) % g.path.length]));
    const [ex, ey, ew, eh] = this.sim.def.exit; for (let y = 0; y < eh; y++) for (let x = 0; x < ew; x++) mark(ex + x, ey + y);
    for (const [x, y] of spots.values()) { if (wet(t(x, y)) || t(x, y) === ',') continue; const k = 1.7 + 0.4 * this.noise(x, y); c.drawImage(dirt, x - k / 2, y - k / 2, k, k); }
    // Camino para vehículos y piso de la fortaleza.
    const inner = (x: number, y: number) => t(x, y) === '_' || ('DLKXb='.includes(t(x, y)) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => t(x + a, y + b) === '_'));
    each((x, y, ch) => { if (inner(x, y)) tile(stone, x, y); else if (ch === ',') tile(road, x, y); });
    // Orillas de arena alrededor del agua.
    each((x, y, ch) => { if (wet(ch) || inner(x, y) || '#H,'.includes(ch)) return; let near = false; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (wet(t(x + i, y + j))) near = true; if (near) { const k = 1.55 + 0.35 * this.noise(y, x); c.drawImage(shore, x - k / 2, y - k / 2, k, k); } });
    // Agua; lo que secó una compuerta queda como arena.
    each((x, y, ch) => { if (!wet(ch)) return; tile(s.isWater(x, y) ? water : sand, x, y); });
    c.setTransform(1, 0, 0, 1, 0, 0);
  }

  // ---------- cuadro ----------
  draw(dt: number, v: View) {
    this.time += dt; this.resize(); this.buildGround(); const c = this.ctx, s = this.sim, st = s.s, T = this.tile, H = this.th2; c.imageSmoothingEnabled = true;
    const sel = st.specs[v.selected]; this.free = Math.max(0, this.free - dt);
    const car = st.vehicle, fo = v.aim && v.cursor ? v.cursor : v.marker && v.still ? v.marker : sel ? (sel.inVehicle && car ? { x: car.x + 0.5, y: car.y + 0.5 } : sel) : { x: st.w / 2, y: st.h / 2 };
    if (this.free <= 0 || this.wide) {
      const to = this.wide ? { x: (st.w - 1) / 2, y: (st.h - 1) / 2 } : fo;
      const tx = this.sx(to.x, to.y) - this.canvas.width / 2, ty = this.sy(to.x, to.y) - this.canvas.height / 2 - (this.wide ? 0 : T * 0.3), k = this.snap ? 1 : 1 - Math.exp(-dt * 6);
      this.camX += (tx - this.camX) * k; this.camY += (ty - this.camY) * k; this.snap = false;
    }
    if (!this.wide) this.clamp(); const ox = Math.round(this.camX), oy = Math.round(this.camY), W = this.canvas.width, Hc = this.canvas.height;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, Hc);
    if (!this.ground.width || !this.built) return;
    { const k = T / CW, gx = -(st.h + 2 * M) * this.hw, gy = -(2 * M + 1) * this.hh; c.drawImage(this.ground, gx - ox, gy - oy, this.ground.width * k, this.ground.height * k); }

    /** Dibuja sobre el piso: coordenadas en celdas. */
    const flat = (k: string, x: number, y: number, size: number, a = 1) => {
      const i = this.img(k); if (!i) return; c.setTransform(this.hw, this.hh, -this.hw, this.hh, -ox, -oy); c.globalAlpha = a; c.imageSmoothingEnabled = false;
      c.drawImage(i, x - size / 2, y - size / 2, size, size); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.imageSmoothingEnabled = true;
    };
    /** Sprite parado: (x, y) en celdas; la base queda `drop` píxeles bajo el centro de la celda. */
    const stand = (i: CanvasImageSource, iw: number, ih: number, x: number, y: number, w: number, drop: number, a = 1) => {
      const h = (w * ih) / iw, px = this.sx(x, y) - ox - w / 2, py = this.sy(x, y) - oy + drop - h; if (px > W || py > Hc || px + w < 0 || py + h < 0) return;
      c.globalAlpha = a; c.drawImage(i, px, py, w, h); c.globalAlpha = 1;
    };
    const prop = (n: PropName, x: number, y: number, a = 1, scale = 1, lift = 0) => { const i = this.img('i:' + n); if (!i) return; const [w, d] = PROP[n]; stand(i, i.naturalWidth, i.naturalHeight, x, y, w * T * scale, d * H - lift, a); };
    /** Cuadro de una hoja de 8 x 2. dir: 0 abajo, 1 arriba, 2 izquierda, 3 derecha (en la grilla). */
    const actor = (name: string, x: number, y: number, dir: number, frame: number, a = 1, lift = 0, show = 1) => {
      const i = this.img('i:' + name); if (!i) return; const fw = i.naturalWidth / COLS, fh = i.naturalHeight / 2, k = (HEIGHT[name] * T) / STAND;
      const row = dir === 1 || dir === 2 ? 1 : 0, mirror = dir === 0 || dir === 2, w = fw * k, h = fh * k;
      c.save(); c.globalAlpha = a; c.translate(this.sx(x, y) - ox, this.sy(x, y) - oy + H * 0.12 - lift); if (mirror) c.scale(-1, 1);
      // Nadando se dibuja solo la parte de arriba, apoyada en la superficie del agua.
      c.drawImage(i, frame * fw, row * fh, fw, fh * show, -w / 2, -h * show + (show < 1 ? 0 : FOOT * k), w, h * show); c.restore();
    };
    const wob = Math.sin(this.time * 5);
    /** Icono flotante: (x, y) en celdas, `up` en rombos sobre el piso, `size` en rombos. */
    const icon = (n: string, x: number, y: number, size: number, up: number, a = 1, dx = 0) => {
      const i = this.img('i:ic_' + n); if (!i) return; const k = (size * T) / Math.max(i.naturalWidth, i.naturalHeight), w = i.naturalWidth * k, h = i.naturalHeight * k;
      c.globalAlpha = a; c.drawImage(i, this.sx(x, y) - ox - w / 2 + dx * T, this.sy(x, y) - oy - up * T - h / 2, w, h); c.globalAlpha = 1;
    };

    // Conos de visión
    const want = new Map<number, [number, number]>();
    for (const g of st.guards) { const lv = g.state === 'alert' ? 2 : g.state === 'suspect' || g.detect > 0.05 ? 1 : 0, R = s.rangeOf(g); for (const q of s.vision(g)) { const k = q.y * st.w + q.x, a = 0.6 - 0.25 * Math.min(1, Math.hypot(q.x - g.x, q.y - g.y) / R), o = want.get(k); if (!o || lv > o[1] || (lv === o[1] && a > o[0])) want.set(k, [a, lv]); } }
    const f = Math.min(1, dt * 12);
    for (const [k, [a, lv]] of want) { const o = this.glow.get(k); this.glow.set(k, o ? [o[0] + (a - o[0]) * f, lv] : [a * f, lv]); }
    for (const [k, o] of this.glow) { if (!want.has(k)) { o[0] -= dt * 4; if (o[0] <= 0.02) { this.glow.delete(k); continue; } } flat(['f:cell_green', 'f:cell_yellow', 'f:cell_red'][o[1]], k % st.w, Math.floor(k / st.w), 0.94, o[0]); }

    const [ex, ey, ew, eh] = s.def.exit, go = s.readyToLeave;
    for (let y = 0; y < eh; y++) for (let x = 0; x < ew; x++) flat(go ? 'f:cell_yellow' : 'f:cell_white', ex + x, ey + y, 0.94, go ? 0.4 + 0.2 * wob : 0.22);
    if (v.aim && sel) {
      const R = Math.ceil(THROW[v.aim]); for (let y = Math.round(sel.y) - R; y <= sel.y + R; y++) for (let x = Math.round(sel.x) - R; x <= sel.x + R; x++) if (s.canThrow(v.selected, v.aim, x, y)) flat('f:cell_blue', x, y, 0.94, 0.4);
      if (v.cursor) flat('f:cell_yellow', v.cursor.x, v.cursor.y, v.aim === 'smoke' ? 3 : 1, v.aim === 'smoke' ? 0.55 : 0.85);
    }
    if (v.dest && !v.aim) flat('f:cell_white', v.dest.x, v.dest.y, 0.6, 0.45 + 0.2 * wob);
    if (v.marker) flat('f:cell_yellow', v.marker.x, v.marker.y, 0.94, 0.55 + 0.25 * wob);
    for (const p of st.specs) if (!p.inVehicle) { flat('f:shadow', p.x, p.y, 0.75, 0.45); if (p === sel) flat('f:cell_white', p.x, p.y, 0.9, 0.3 + 0.1 * wob); }
    for (const g of st.guards) flat('f:shadow', g.x, g.y, 0.75, 0.45);

    // Todo lo que está parado, ordenado por profundidad (x + y)
    const list: [number, () => void][] = []; const add = (d: number, f2: () => void) => list.push([d, f2]);
    /** Lo que queda por delante de un personaje y lo taparía se vuelve translúcido. */
    const [vx, vy, vw, vh] = s.def.exit;
    const watch: { x: number; y: number }[] = [...st.specs, ...st.guards, { x: vx + (vw - 1) / 2, y: vy + (vh - 1) / 2 }, ...(s.def.boats ?? []).map(([x, y]) => ({ x, y }))];
    const veil = (x: number, y: number) => (watch.some((q) => { const d = x + y - q.x - q.y; return d > 0.4 && d < 3.2 && Math.abs(x - y - (q.x - q.y)) < 1.4; }) ? 0.4 : 1);
    const x0 = Math.floor(ox / this.hw), x1 = Math.ceil((ox + W) / this.hw), y0 = Math.floor(oy / this.hh), y1 = Math.ceil((oy + Hc) / this.hh);
    for (let d = y0 - 2; d <= y1 + 5; d++) for (let e = x0 - 2; e <= x1 + 2; e++) {
      if ((d + e) & 1) continue; const x = (d + e) / 2, y = (d - e) / 2; if (x < -M || y < -M || x >= st.w + M || y >= st.h + M) continue;
      const inside = x >= 0 && y >= 0 && x < st.w && y < st.h, t = inside ? s.t(x, y) : 'T';
      if (t === 'T') { const n = this.noise(x, y); if (inside ? (x > 0 && y > 0 && x < st.w - 1 && y < st.h - 1) || (x + y) % 2 === 0 || n > 0.45 : (x + 2 * y) % 3 === 0 || n > 0.85) add(d, () => prop(n < 0.5 ? 'pine' : 'tree', x, y, veil(x, y), 0.72 + 0.22 * this.noise(y, x))); }
      else if (t === '#') add(d, () => prop('wall', x, y, veil(x, y) < 1 ? 0.55 : 1));
      else if (t === '=') add(d, () => prop('sandbag', x, y));
      else if (t === '"') add(d + 0.05, () => prop('bush', x, y, watch.some((q) => Math.round(q.x) === x && Math.round(q.y) === y) ? 0.7 : 1));
      else if (t === 'b') add(d, () => prop('barrel', x, y)); else if (t === 'o') add(d, () => prop('rock', x, y));
      else if (t === 'D') add(d, () => { // La puerta mira hacia el lado por donde se pasa.
        const alongX = '#D'.includes(s.t(x - 1, y)) && '#D'.includes(s.t(x + 1, y)), a = veil(x, y) < 1 ? 0.6 : 1;
        if (!alongX) { prop('door', x, y, a); return; }
        c.save(); c.translate(this.sx(x, y) - ox, 0); c.scale(-1, 1); c.translate(-(this.sx(x, y) - ox), 0); prop('door', x, y, a); c.restore();
      }); else if (t === 'X') add(d, () => prop('barricade', x, y));
      else if (t === 'L') add(d, () => prop(st.levers.find((q) => q.x === x && q.y === y)?.on ? 'lever1' : 'lever0', x, y));
      else if (t === '~' && this.noise(x + 3, y) > 0.93 && s.t(x - 1, y) === '~' && s.t(x + 1, y) === '~') add(d - 0.4, () => prop('reeds', x, y, 0.95));
    }
    for (const [hx, hy] of s.def.houses ?? []) add(hx + hy + 3.5, () => prop('house', hx + 1.5, hy + 1, watch.some((q) => q.x >= hx - 2 && q.x < hx + 3 && q.y >= hy - 2 && q.y < hy + 2 && q.x + q.y < hx + hy + 3) ? 0.45 : 1));
    for (const [bx, by] of s.def.boats ?? []) add(bx + by - 0.3, () => prop('boat', bx + 0.5, by, 1, 1, -0.03 * T * wob));
    /** Objeto centrado sobre una celda (redes, humo, bomba). */
    const blob = (n: string, x: number, y: number, size: number, up: number, a = 1) => { const i = this.img('i:' + n); if (!i) return; const w = size * T, h = (w * i.naturalHeight) / i.naturalWidth; c.globalAlpha = a; c.drawImage(i, this.sx(x, y) - ox - w / 2, this.sy(x, y) - oy - up * T - h / 2, w, h); c.globalAlpha = 1; };
    for (const n of st.nets) add(n.x + n.y - 0.3, () => blob('net', n.x, n.y, 0.9, 0));
    if (car) add(car.x + car.y + 1.6, () => {
      const front = car.dir === 0 || car.dir === 3, i = this.img(front ? 'i:jeepf' : 'i:jeepb'); if (!i) return; const w = 2.1 * T, h = (w * i.naturalHeight) / i.naturalWidth;
      c.save(); c.translate(this.sx(car.x + 0.5, car.y + 0.5) - ox, this.sy(car.x + 0.5, car.y + 0.5) - oy + H * 0.75 - (car.moving ? Math.abs(Math.sin(this.time * 18)) * H * 0.05 : 0));
      if (car.dir === 0 || car.dir === 2) c.scale(-1, 1); c.drawImage(i, -w / 2, -h, w, h); c.restore();
      if (car.inside.includes(v.selected)) icon('arrow', car.x + 0.5, car.y + 0.5, 0.32, 1.2 + 0.05 * wob);
    });
    for (const g of st.gems) if (!g.got) add(g.x + g.y, () => { flat('f:cell_yellow', g.x, g.y, 0.55, 0.35); prop('medal', g.x, g.y, 1, 1, H * (0.15 + 0.12 * Math.sin(this.time * 3 + g.x))); });
    for (const a of st.artifacts) if (!a.got) add(a.x + a.y, () => { flat('f:cell_yellow', a.x, a.y, 0.9, 0.35 + 0.15 * wob); prop('medal', a.x, a.y, 1, 1.4); });
    for (const k of st.checkpoints) add(k.x + k.y - 0.1, () => prop('flag', k.x, k.y, k.on ? 1 : 0.6, 0.85));
    add(ex + ew - 1 + ey + 0.6, () => prop('flag', ex + ew - 1, ey, 1, 1.5));
    /** Fotograma de caminata y rebote según la distancia recorrida. */
    const gait = (step: number) => { const ph = step * 2.2; return { frame: F.walk[Math.floor(ph) % 4], bob: Math.abs(Math.sin((ph * Math.PI) / 2)) * H * 0.09 }; };
    st.allies.forEach((a, i) => {
      const pet = a.id === 'mascota', name = pet ? 'perro' : a.id;
      if (!a.freed) add(a.x + a.y, () => { actor(name, a.x, a.y, 0, F.idle); prop('cage', a.x, a.y, 0.92, pet ? 1 : 1.15); });
      else { const L = st.specs[a.leader]; if (!L.inVehicle && L.caughtT <= 0) add(a.x + a.y - 0.01 * i, () => { flat('f:shadow', a.x, a.y, 0.5, 0.4); const g = gait(a.step); actor(name, a.x, a.y, a.dir, a.moving ? g.frame : F.idle, 1, a.moving ? g.bob : 0); }); }
    });
    st.specs.forEach((p) => {
      if (p.inVehicle) return; const cx = Math.round(p.x), cy = Math.round(p.y), tr = s.t(cx, cy), caught = p.caughtT > 0, swim = s.isWater(cx, cy);
      add(p.x + p.y + 0.02, () => {
        const g = gait(p.step), frame = st.done ? F.extra : caught ? F.extra : p.busy ? F.act : p.moving ? g.frame : tr === '"' || tr === '=' ? F.crouch : F.idle;
        const lift = tr === '=' ? H * 0.5 : swim ? H * 0.08 * wob : p.moving ? g.bob : 0;
        if (swim) flat('f:cell_white', p.x, p.y, 0.8, 0.25);
        // Atrapado usa el cuadro de sorpresa (fila de frente); al ganar, el de festejo (fila de espaldas).
        actor(p.role, p.x, p.y, st.done ? 1 : caught ? 3 : p.dir, frame, caught ? Math.min(1, p.caughtT) : 1, lift, swim ? 0.6 : 1);
        if (p.busy) { const k = p.busy.t / p.busy.total; // barra de progreso
           for (let q = 0; q < 4; q++) icon('star', p.x, p.y, 0.13, 1.4, k * 4 > q ? 1 : 0.3, (q - 1.5) * 0.14); }
      });
    });
    if (v.pet && sel && !st.allies.some((a) => a.id === 'mascota')) {
      const q = this.buddy, to = sel.trail[2] ?? sel.trail[sel.trail.length - 1] ?? sel; if (q.x < -50 || Math.hypot(q.x - to.x, q.y - to.y) > 7) { q.x = to.x; q.y = to.y; }
      const dx = to.x - q.x, dy = to.y - q.y, d = Math.hypot(dx, dy), mv = d > 0.05; if (mv) { const m = Math.min(d, dt * 4); q.x += (dx / d) * m; q.y += (dy / d) * m; if (Math.abs(dx) > 0.02 || Math.abs(dy) > 0.02) q.dir = dirOf(dx, dy); }
      if (!sel.inVehicle && !s.isWater(Math.round(q.x), Math.round(q.y))) add(q.x + q.y - 0.02, () => { flat('f:shadow', q.x, q.y, 0.5, 0.4); actor('perro', q.x, q.y, q.dir, mv ? F.walk[Math.floor(this.time * 8) % 4] : F.idle); });
    }
    st.guards.forEach((g) => add(g.x + g.y, () => {
      const jump = g.hop ? Math.sin(Math.min(1, g.hop.t) * Math.PI) * T * 0.8 : 0;
      if (g.state === 'asleep') { actor(g.kind, g.x, g.y, 3, F.extra); if (g.netted) blob('net', g.x, g.y, 1.05, 0.18, 0.9); }
      else { const w = gait(g.step); actor(g.kind, g.x, g.y, g.dir, g.hop ? F.act : g.state === 'alert' && !g.moving ? F.act : g.moving ? w.frame : F.idle, 1, jump || (g.moving ? w.bob : 0)); }
      const e = g.state === 'asleep' ? (g.dizzy ? EMO.swirl : EMO.sleeps) : g.state === 'alert' ? EMO.exclamation : g.state === 'suspect' ? EMO.question : g.state === 'investigate' ? EMO.music : g.detect > 0.05 ? EMO.question : -1;
      if (e >= 0) { const low = g.state === 'asleep' && g.sleepT < 5; icon(ICONS[e as number]!, g.x, g.y, 0.34, (g.state === 'asleep' ? 0.75 : 1.22) + 0.02 * wob + jump / T, low ? 0.45 + 0.4 * Math.abs(Math.sin(this.time * 6)) : 1); }
    }));
    if (st.decoy) {
      const d = st.decoy, k = d.fly > 0 ? 1 - d.fly / 0.45 : 1, x = d.fx + (d.x - d.fx) * k, y = d.fy + (d.y - d.fy) * k;
      add(d.x + d.y + 0.1, () => { prop('clock', x + (k >= 1 ? 0.03 * Math.sin(this.time * 40) : 0), y, 1, 1, Math.sin(k * Math.PI) * T * 0.9); if (k >= 1) icon('note', x, y, 0.3, 0.6 + 0.03 * wob); });
    }
    list.sort((a, b) => a[0] - b[0]).forEach((q) => q[1]());

    for (const k of st.smokes) {
      if (k.fly > 0) { const q = 1 - k.fly / 0.45; blob('bomb', k.fx + (k.x - k.fx) * q, k.fy + (k.y - k.fy) * q, 0.34, Math.sin(q * Math.PI) * 0.9 + 0.25); continue; }
      const a = Math.min(1, k.t) * 0.9;
      for (let q = 0; q < 9; q++) { const w = (q * 137.5 * Math.PI) / 180, r = q === 0 ? 0 : 0.95 + 0.12 * Math.sin(this.time * 1.5 + q); blob('cloud', k.x + Math.cos(w) * r, k.y + Math.sin(w) * r, 1.25 + 0.1 * Math.sin(this.time * 2 + q), 0.35, a); }
    }
    // Flechas sobre lo que se puede hacer
    const arrow = (x: number, y: number, up: number) => icon('arrow', x, y, 0.32, up + 0.05 * wob);
    if (sel && sel.caughtT <= 0) {
      st.allies.forEach((a) => { if (!a.freed) arrow(a.x, a.y, 1.3); }); st.artifacts.forEach((a) => { if (!a.got) arrow(a.x, a.y, 1.1); });
      if (sel.role === 'buzo') st.levers.forEach((l) => { if (!l.on) arrow(l.x, l.y, 0.8); });
      if (sel.role === 'artificiero') for (let y = 0; y < st.h; y++) for (let x = 0; x < st.w; x++) if (s.t(x, y) === 'D') arrow(x, y, 1.0);
      if (car && !sel.inVehicle && (sel.role === 'conductor' || car.driver >= 0)) arrow(car.x + 0.5, car.y + 0.5, 1.5);
      if (go) arrow(ex + (ew - 1) / 2, ey, 0.9);
    }
    if (v.marker) arrow(v.marker.x, v.marker.y, 1.0);
    this.fx = this.fx.filter((e) => {
      e.t += dt; if (e.t >= e.dur) return false; const q = e.t / e.dur;
      for (let n = 0; n < 5; n++) { const g = (n * Math.PI * 2) / 5 - Math.PI / 2; icon('star', e.x, e.y, 0.18 * (1 - q * 0.5), 0.45 - Math.sin(g) * q * 0.55, 1 - q, Math.cos(g) * q * 0.55); }
      return true;
    });
    this.pops = this.pops.filter((e) => { e.t += dt; if (e.t > 1.2) return false; icon(ICONS[e.emo]!, e.x, e.y, 0.34, 1.25 + e.t * 0.4, Math.min(1, (1.2 - e.t) * 3)); return true; });
  }
}

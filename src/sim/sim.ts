import {
  type AbilityKind, type ActionKind, type Ally, type Cell, type ContextAction, DIFF, type DiffCfg, type Difficulty, type Guard,
  type MissionDef, type Role, type SimEvent, type Specialist, type Vehicle,
} from './types';

export const SPEED: Record<Role, number> = { boina: 3.7, buzo: 3.1, artificiero: 3.1, conductor: 3.1 };
export const ABILITIES: Record<Role, AbilityKind[]> = { boina: ['decoy'], buzo: [], artificiero: ['net', 'smoke'], conductor: ['horn'] };
export const COOLDOWN: Record<AbilityKind, number> = { decoy: 8, net: 3, smoke: 11, horn: 6 };
export const THROW: Record<AbilityKind, number> = { decoy: 6.5, net: 1.5, smoke: 5.5, horn: 0 };
const BUSY: Record<ActionKind, number> = { sleep: 0.35, rescue: 1.1, door: 1.3, lever: 0.9, board: 0.25, exit: 0.1 };
const SMOKE_T = 9, DECOY_T = 6.5, DECOY_R = 8, HORN_R = 7, MAX_NETS = 2;
const V_SPEED = 5;
const WALK = '.,_"', TALL = '#THD', WATER = '~:;';
const D4: Cell[] = [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0, y: -1 }];
const RAD = Math.PI / 180;
const angDiff = (a: number, b: number) => { let d = (a - b) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };
/** Columna de la hoja de sprites: 0 abajo, 1 arriba, 2 izquierda, 3 derecha. */
export const dirOf = (dx: number, dy: number) => (Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 2 : 3) : dy < 0 ? 1 : 0);
const rnd = (v: number) => Math.round(v);

export interface SimState {
  w: number; h: number; terrain: string[]; time: number;
  specs: Specialist[]; guards: Guard[]; allies: Ally[]; vehicle: Vehicle | null;
  gems: { x: number; y: number; got: boolean }[]; artifacts: { x: number; y: number; got: boolean }[];
  levers: { x: number; y: number; region: string; on: boolean }[]; checkpoints: { x: number; y: number; on: boolean }[];
  decoy: { x: number; y: number; t: number; fly: number; fx: number; fy: number } | null;
  smokes: { x: number; y: number; t: number; fly: number; fx: number; fy: number }[];
  nets: { x: number; y: number }[];
  hearts: number; alerts: number; suspects: number; captures: number; done: boolean; failed: boolean; objectives: boolean[];
}
export interface Objective { kind: 'rescue' | 'artifact' | 'exit'; id: number; ally?: string }

export class Sim {
  s: SimState;
  cfg: DiffCfg;
  def: MissionDef;
  objectives: Objective[] = [];
  events: SimEvent[] = [];
  /** Multiplicador de velocidad del equipo (premio "Botas veloces"). */
  boost = 1;

  constructor(def: MissionDef, diff: Difficulty, state?: SimState) {
    this.def = def; this.cfg = DIFF[diff];
    this.s = state ?? this.build();
    this.s.artifacts.forEach((_, i) => this.objectives.push({ kind: 'artifact', id: i }));
    this.s.allies.forEach((a, i) => this.objectives.push({ kind: 'rescue', id: i, ally: a.id }));
    this.objectives.push({ kind: 'exit', id: 0 });
    if (!state) this.s.objectives = this.objectives.map(() => false);
  }
  clone(diff: Difficulty): Sim { return new Sim(this.def, diff, structuredClone(this.s)); }

  private build(): SimState {
    const m = this.def.map, h = m.length, w = Math.max(...m.map((r) => r.length));
    const terrain: string[] = []; const marks: { c: string; x: number; y: number }[] = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = m[y][x] ?? 'T';
      if ('.,_"=~:;#THDboX'.includes(c)) terrain.push(c);
      else { terrain.push('?'); marks.push({ c, x, y }); }
    }
    const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 'T' : terrain[y * w + x]);
    // El piso debajo de una marca es el más común entre sus vecinos.
    for (const k of marks) {
      const n: Record<string, number> = {};
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const t = at(k.x + dx, k.y + dy); if ('.,_'.includes(t)) n[t] = (n[t] || 0) + 3 - Math.max(Math.abs(dx), Math.abs(dy)); }
      k.c === 'V' ? (terrain[k.y * w + k.x] = ',') : (terrain[k.y * w + k.x] = Object.keys(n).sort((a, b) => n[b] - n[a])[0] || '.');
    }
    const s: SimState = {
      w, h, terrain, time: 0, specs: [], guards: [], allies: [], vehicle: null, gems: [], artifacts: [], levers: [], checkpoints: [],
      decoy: null, smokes: [], nets: [], hearts: this.cfg.hearts, alerts: 0, suspects: 0, captures: 0, done: false, failed: false, objectives: [],
    };
    const roles: Role[] = ['boina', 'buzo', 'artificiero', 'conductor'];
    for (const { c, x, y } of marks) {
      if ('1234'.includes(c)) {
        const role = roles[+c - 1];
        if (this.def.roles.includes(role)) s.specs.push({ role, x, y, path: [], dir: 0, moving: false, step: 0, respawn: { x, y }, caughtT: 0, inVehicle: false, cd: {}, busy: null, intent: null, repath: 0, wait: 0, trail: [] });
      } else if (c === '*') s.gems.push({ x, y, got: false });
      else if (c === '!') s.artifacts.push({ x, y, got: false });
      else if (c === 'P') s.checkpoints.push({ x, y, on: false });
      else if (c === 'L' || c === 'M') { s.levers.push({ x, y, region: c === 'L' ? ':' : ';', on: false }); terrain[y * w + x] = 'L'; }
      else if ('ade'.includes(c)) { const i = 'ade'.indexOf(c); s.allies.push({ id: this.def.allies?.[i] ?? 'aliado1', x, y, freed: false, leader: -1, dir: 0, moving: false, step: i } as Ally); terrain[y * w + x] = 'K'; }
      else if (c === 'V' && !s.vehicle) s.vehicle = { x, y, dir: 3, path: [], driver: -1, inside: [], moving: false, honk: 0 };
    }
    s.specs.sort((a, b) => roles.indexOf(a.role) - roles.indexOf(b.role));
    for (const g of this.def.guards) {
      const [x, y] = g.path[0]; let f = 0;
      if (g.path.length > 1) f = Math.atan2(g.path[1][1] - y, g.path[1][0] - x); else f = (g.look?.[0] ?? 0) * RAD;
      s.guards.push({
        kind: g.kind ?? 'guardia', x, y, def: g, wp: 0, back: 1, waitT: g.wait ?? 1.2, lookI: 0, facing: f, want: f, state: 'patrol', detect: 0, sleepT: 0, netted: false, dizzy: false,
        path: [], target: null, timer: 0, seen: -1, hold: 0, dir: dirOf(Math.cos(f), Math.sin(f)), moving: false, step: 0, hop: null,
      });
    }
    return s;
  }

  // ---------- mapa ----------
  t(x: number, y: number): string { const s = this.s; return x < 0 || y < 0 || x >= s.w || y >= s.h ? 'T' : s.terrain[y * s.w + x]; }
  private setT(x: number, y: number, c: string) { this.s.terrain[y * this.s.w + x] = c; }
  isDry(c: string): boolean { return this.s.levers.some((l) => l.region === c && l.on); }
  isWater(x: number, y: number): boolean { const c = this.t(x, y); return c === '~' || ((c === ':' || c === ';') && !this.isDry(c)); }
  walkable(role: Role | null, x: number, y: number): boolean {
    const c = this.t(x, y);
    if (this.s.vehicle && this.inFootprint(x, y)) return false;
    if (WALK.includes(c)) return true;
    if ((c === ':' || c === ';') && this.isDry(c)) return true;
    if (c === '=') return role === 'boina';
    if (WATER.includes(c)) return role === 'buzo';
    return false;
  }
  inFootprint(x: number, y: number): boolean { const v = this.s.vehicle; return !!v && x > v.x - 0.6 && x < v.x + 1.6 && y > v.y - 0.6 && y < v.y + 1.6; }
  private blocksSight(x: number, y: number): boolean {
    if (TALL.includes(this.t(x, y))) return true;
    for (const k of this.s.smokes) if (k.fly <= 0 && Math.abs(k.x - x) <= 1 && Math.abs(k.y - y) <= 1) return true;
    return false;
  }
  los(ax: number, ay: number, bx: number, by: number): boolean {
    const n = Math.ceil(Math.hypot(bx - ax, by - ay) * 4), ox = rnd(ax), oy = rnd(ay), ex = rnd(bx), ey = rnd(by);
    for (let i = 1; i < n; i++) {
      const x = rnd(ax + ((bx - ax) * i) / n), y = rnd(ay + ((by - ay) * i) / n);
      if ((x === ox && y === oy) || (x === ex && y === ey)) continue;
      if (this.blocksSight(x, y)) return false;
    }
    return true;
  }
  rangeOf(g: Guard): number { return this.cfg.range + (g.kind === 'jefe' ? 1 : 0); }
  sees(g: Guard, x: number, y: number): boolean {
    if (g.state === 'asleep' || g.hop) return false;
    const dx = x - g.x, dy = y - g.y, d = Math.hypot(dx, dy);
    if (d > this.rangeOf(g) + 0.3) return false;
    if (d < 0.3) return true;
    if (Math.abs(angDiff(Math.atan2(dy, dx), g.facing)) > this.cfg.half * RAD) return false;
    if (this.s.smokes.some((k) => k.fly <= 0 && Math.abs(k.x - x) <= 1.4 && Math.abs(k.y - y) <= 1.4)) return false;
    return this.los(g.x, g.y, x, y);
  }
  /** Celdas que ve un guardia (para dibujar el cono). */
  vision(g: Guard): Cell[] {
    const out: Cell[] = []; if (g.state === 'asleep' || g.hop) return out;
    const R = Math.ceil(this.rangeOf(g)), cx = rnd(g.x), cy = rnd(g.y);
    for (let y = cy - R; y <= cy + R; y++) for (let x = cx - R; x <= cx + R; x++) {
      if (x === cx && y === cy) continue;
      if (TALL.includes(this.t(x, y))) continue;
      if (this.sees(g, x, y)) out.push({ x, y });
    }
    return out;
  }
  hidden(p: Specialist, from?: Guard): boolean {
    if (p.inVehicle || p.caughtT > 0) return true;
    const x = rnd(p.x), y = rnd(p.y);
    if (p.role === 'buzo' && this.isWater(x, y)) return true;
    if (this.t(x, y) === '"') return !from || Math.hypot(from.x - p.x, from.y - p.y) > 1.3;
    return false;
  }

  // ---------- caminos ----------
  findPath(from: Cell, to: Cell, ok: (x: number, y: number) => boolean, cost?: (x: number, y: number) => number): Cell[] | null {
    const { w, h } = this.s, S = from.y * w + from.x, E = to.y * w + to.x;
    if (S === E) return [];
    const dist = new Float64Array(w * h).fill(Infinity), prev = new Int32Array(w * h).fill(-1), done = new Uint8Array(w * h);
    dist[S] = 0; const open: number[] = [S];
    while (open.length) {
      let bi = 0; for (let i = 1; i < open.length; i++) if (dist[open[i]] < dist[open[bi]]) bi = i;
      const c = open.splice(bi, 1)[0]; if (done[c]) continue; done[c] = 1; if (c === E) break;
      const cx = c % w, cy = (c - cx) / w;
      for (const d of D4) {
        const x = cx + d.x, y = cy + d.y; if (x < 0 || y < 0 || x >= w || y >= h) continue;
        const n = y * w + x; if (done[n] || !ok(x, y)) continue;
        const nd = dist[c] + 1 + (cost ? cost(x, y) : 0);
        // Desempate suave para que los caminos no zigzagueen.
        const turn = prev[c] >= 0 && (cx - (prev[c] % w) !== d.x || cy - Math.floor(prev[c] / w) !== d.y) ? 0.01 : 0;
        if (nd + turn < dist[n]) { dist[n] = nd + turn; prev[n] = c; open.push(n); }
      }
    }
    if (dist[E] === Infinity) return null;
    const out: Cell[] = []; for (let c = E; c !== S; c = prev[c]) out.push({ x: c % w, y: Math.floor(c / w) });
    return out.reverse();
  }
  private guardAt(x: number, y: number): boolean { return this.s.guards.some((g) => Math.abs(g.x - x) < 0.6 && Math.abs(g.y - y) < 0.6); }
  specOk(p: Specialist) { return (x: number, y: number) => this.walkable(p.role, x, y) && !this.guardAt(x, y); }
  private specCost = (x: number, y: number) => (this.t(x, y) === '=' ? 1.5 : 0);
  private nextCell(p: { x: number; y: number; path: Cell[] }): Cell { return p.path.length && (p.x !== rnd(p.x) || p.y !== rnd(p.y)) ? p.path[0] : { x: rnd(p.x), y: rnd(p.y) }; }

  /** Manda al especialista a una celda; si no se puede llegar, va a la más cercana posible. */
  moveTo(i: number, x: number, y: number): boolean {
    const p = this.s.specs[i]; if (!p || p.caughtT > 0 || p.busy) return false;
    p.intent = null;
    if (p.inVehicle) return this.s.vehicle!.driver === i ? this.drive(x, y) : false;
    const st = this.nextCell(p), ok = this.specOk(p);
    let to = { x, y };
    if (!ok(x, y)) {
      const reach = this.reachable(st, ok); let best = Infinity, b: Cell | null = null;
      for (const c of reach) { const d = Math.hypot(c.x - x, c.y - y); if (d < best) { best = d; b = c; } }
      if (!b || best > 2.3) { this.events.push({ t: 'deny' }); return false; }
      to = b;
    }
    const path = this.findPath(st, to, ok, this.specCost);
    if (!path) { this.events.push({ t: 'deny' }); return false; }
    p.path = st.x !== rnd(p.x) || st.y !== rnd(p.y) || p.x !== st.x || p.y !== st.y ? [st, ...path] : path;
    return true;
  }
  reachable(from: Cell, ok: (x: number, y: number) => boolean): Cell[] {
    const seen = new Set<number>([from.y * this.s.w + from.x]), q = [from];
    for (let i = 0; i < q.length; i++) for (const d of D4) {
      const x = q[i].x + d.x, y = q[i].y + d.y, k = y * this.s.w + x;
      if (x < 0 || y < 0 || x >= this.s.w || y >= this.s.h || seen.has(k) || !ok(x, y)) continue; seen.add(k); q.push({ x, y });
    }
    return q;
  }
  /** Paso con flechas: avanza una celda en esa dirección. */
  nudge(i: number, dx: number, dy: number): boolean {
    const p = this.s.specs[i]; if (!p || p.caughtT > 0 || p.busy) return false; p.intent = null;
    if (p.inVehicle) {
      const v = this.s.vehicle!; if (v.driver !== i || v.path.length > 1) return false; const st = v.path[0] ?? { x: rnd(v.x), y: rnd(v.y) }, n = { x: st.x + dx, y: st.y + dy };
      if (!this.vehicleOk(n.x, n.y)) { v.path = v.path.slice(0, 1); return false; } v.path = [...v.path.slice(0, 1), n]; return true;
    }
    if (p.path.length > 1) p.path = p.path.slice(0, 1);
    const st = this.nextCell(p), n = { x: st.x + dx, y: st.y + dy }; if (!this.specOk(p)(n.x, n.y)) { p.path = p.path.slice(0, 1); if (!p.path.length) p.dir = dirOf(dx, dy); return false; }
    p.path = p.x !== st.x || p.y !== st.y ? [st, n] : [n]; return true;
  }
  stop(i: number) { const p = this.s.specs[i]; if (p) { p.path = p.path.slice(0, p.x !== rnd(p.x) || p.y !== rnd(p.y) ? 1 : 0); p.intent = null; } }

  // ---------- acciones ----------
  private behind(g: Guard, x: number, y: number): boolean { return Math.abs(angDiff(Math.atan2(y - g.y, x - g.x), g.facing)) > 95 * RAD; }
  private near(p: Specialist, x: number, y: number, r = 1.2) { return Math.abs(p.x - x) + Math.abs(p.y - y) <= r; }
  private canSleep(p: Specialist, g: Guard) { return p.role === 'boina' && g.state !== 'asleep' && g.state !== 'alert' && !g.hop && Math.hypot(p.x - g.x, p.y - g.y) <= 1.55 && this.behind(g, p.x, p.y) && this.los(p.x, p.y, g.x, g.y); }
  can(i: number, a: ContextAction): boolean {
    const s = this.s, p = s.specs[i]; if (!p || p.caughtT > 0) return false;
    if (a.kind === 'exit') return p.inVehicle && !s.vehicle!.moving;
    if (p.inVehicle) return false;
    switch (a.kind) {
      case 'sleep': return !!s.guards[a.id] && this.canSleep(p, s.guards[a.id]);
      case 'rescue': { const k = s.allies[a.id]; return !!k && !k.freed && this.near(p, k.x, k.y); }
      case 'door': return p.role === 'artificiero' && this.t(a.id % s.w, Math.floor(a.id / s.w)) === 'D' && this.near(p, a.id % s.w, Math.floor(a.id / s.w));
      case 'lever': { const l = s.levers[a.id]; return p.role === 'buzo' && !!l && !l.on && this.near(p, l.x, l.y); }
      case 'board': { const v = s.vehicle; return !!v && !v.moving && p.x > v.x - 1.7 && p.x < v.x + 2.7 && p.y > v.y - 1.7 && p.y < v.y + 2.7; }
    }
  }
  contexts(i: number): ContextAction[] {
    const s = this.s, out: ContextAction[] = [], add = (kind: ActionKind, id: number) => { const a = { kind, id }; if (this.can(i, a)) out.push(a); };
    const p = s.specs[i]; if (!p) return out;
    if (p.inVehicle) { add('exit', 0); return out; }
    s.guards.forEach((_, k) => add('sleep', k)); s.allies.forEach((_, k) => add('rescue', k)); s.levers.forEach((_, k) => add('lever', k));
    const x = rnd(p.x), y = rnd(p.y); for (const d of D4) add('door', (y + d.y) * s.w + x + d.x);
    add('board', 0); return out;
  }
  act(i: number, a: ContextAction): boolean {
    const p = this.s.specs[i]; if (!p || p.busy || !this.can(i, a)) return false;
    p.path = p.path.slice(0, 0); p.x = rnd(p.x); p.y = rnd(p.y); p.intent = null;
    p.busy = { kind: a.kind, id: a.id, t: 0, total: BUSY[a.kind] };
    const g = a.kind === 'sleep' ? this.s.guards[a.id] : null; if (g) { p.dir = dirOf(g.x - p.x, g.y - p.y); g.hold = BUSY.sleep + 0.1; }
    return true;
  }
  /** Ir hasta algo y usarlo apenas se pueda. */
  interact(i: number, a: ContextAction): boolean {
    const p = this.s.specs[i]; if (!p || p.caughtT > 0 || p.busy) return false;
    if (this.can(i, a)) return this.act(i, a);
    if (!this.pathToTarget(i, a)) { this.events.push({ t: 'deny' }); return false; }
    p.intent = a; p.repath = 0.3; p.wait = 0; return true;
  }
  private pathToTarget(i: number, a: ContextAction): boolean {
    const s = this.s, p = s.specs[i]; let cells: Cell[] = [];
    const ring = (x: number, y: number) => D4.map((d) => ({ x: x + d.x, y: y + d.y }));
    if (a.kind === 'sleep') { const g = s.guards[a.id]; if (p.role !== 'boina' || g.state === 'asleep') return false; cells = [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => ({ x: rnd(g.x) + dx, y: rnd(g.y) + dy }))).filter((c) => this.behind(g, c.x, c.y) && this.los(c.x, c.y, g.x, g.y)); }
    else if (a.kind === 'rescue') cells = ring(s.allies[a.id].x, s.allies[a.id].y);
    else if (a.kind === 'lever') { if (p.role !== 'buzo') return false; cells = ring(s.levers[a.id].x, s.levers[a.id].y); }
    else if (a.kind === 'door') { if (p.role !== 'artificiero') return false; cells = ring(a.id % s.w, Math.floor(a.id / s.w)); }
    else if (a.kind === 'board' && s.vehicle) { const v = s.vehicle; for (let dy = -1; dy <= 2; dy++) for (let dx = -1; dx <= 2; dx++) cells.push({ x: rnd(v.x) + dx, y: rnd(v.y) + dy }); }
    const st = this.nextCell(p), ok = this.specOk(p); let best: Cell[] | null = null, bs = Infinity; const g = a.kind === 'sleep' ? s.guards[a.id] : null;
    // Para dormir a un guardia que camina conviene la celda más pegada a su espalda; para lo demás, la más cercana.
    for (const c of cells) { if (!ok(c.x, c.y) && !(c.x === st.x && c.y === st.y)) continue; const q = this.findPath(st, c, ok, this.specCost), k = q ? q.length + (g ? 4 * Math.hypot(c.x - g.x, c.y - g.y) : 0) : Infinity; if (q && k < bs) { bs = k; best = q; } }
    if (!best) return false;
    p.path = p.x !== st.x || p.y !== st.y ? [st, ...best] : best; return true;
  }
  canThrow(i: number, k: AbilityKind, x: number, y: number): boolean {
    const p = this.s.specs[i]; if (!p || p.inVehicle) return false;
    if (Math.hypot(p.x - x, p.y - y) > THROW[k]) return false;
    const c = this.t(x, y); return WALK.includes(c) || ((c === ':' || c === ';') && this.isDry(c));
  }
  ready(i: number, k: AbilityKind): boolean { const p = this.s.specs[i]; return !!p && ABILITIES[p.role].includes(k) && !(p.cd[k]! > 0) && p.caughtT <= 0 && !p.busy && (k === 'horn' || !p.inVehicle); }
  use(i: number, k: AbilityKind, x: number, y: number): boolean {
    const s = this.s, p = s.specs[i]; if (!this.ready(i, k)) { this.events.push({ t: 'deny' }); return false; }
    if (k !== 'horn' && !this.canThrow(i, k, x, y)) { this.events.push({ t: 'deny' }); return false; }
    p.cd[k] = COOLDOWN[k];
    if (k !== 'horn') p.dir = dirOf(x - p.x, y - p.y);
    if (k === 'decoy') { s.decoy = { x, y, t: DECOY_T, fly: 0.45, fx: p.x, fy: p.y }; this.events.push({ t: 'throw', x, y }); }
    else if (k === 'smoke') { s.smokes.push({ x, y, t: SMOKE_T, fly: 0.45, fx: p.x, fy: p.y }); this.events.push({ t: 'throw', x, y }); }
    else if (k === 'net') { s.nets = s.nets.filter((n) => n.x !== x || n.y !== y); s.nets.push({ x, y }); if (s.nets.length > MAX_NETS) s.nets.shift(); this.events.push({ t: 'net', x, y }); }
    else { const c = p.inVehicle ? { x: s.vehicle!.x + 0.5, y: s.vehicle!.y + 0.5 } : { x: p.x, y: p.y }; this.events.push({ t: 'horn', ...c }); this.noise({ x: rnd(c.x), y: rnd(c.y) }, HORN_R, true); }
    return true;
  }
  private noise(c: Cell, r: number, lookOnly = false) {
    for (const g of this.s.guards) {
      if (g.state === 'asleep' || g.state === 'alert' || g.hop || Math.hypot(g.x - c.x, g.y - c.y) > r) continue;
      if (lookOnly) { g.state = 'suspect'; g.target = c; g.timer = -2; g.path = this.trim(g); continue; }
      const st = this.nextCell(g); const near = this.reachable(st, (x, y) => this.walkable(null, x, y)).sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0];
      g.state = 'investigate'; g.target = c; g.timer = 0; this.guardGo(g, near);
    }
  }
  private trim(g: Guard) { return g.x !== rnd(g.x) || g.y !== rnd(g.y) ? g.path.slice(0, 1) : []; }
  private guardGo(g: Guard, to: Cell): boolean {
    const st = this.nextCell(g), q = this.findPath(st, to, (x, y) => this.walkable(null, x, y), (x, y) => (this.t(x, y) === '"' ? 2 : 0));
    if (!q) return false; g.path = g.x !== st.x || g.y !== st.y ? [st, ...q] : q; return true;
  }

  // ---------- vehículo ----------
  vehicleOk = (x: number, y: number): boolean => { for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) { const c = this.t(x + dx, y + dy); if (!',X'.includes(c) && !this.isDry(c)) return false; } return true; };
  private drive(x: number, y: number): boolean {
    const v = this.s.vehicle!, st = v.path.length ? v.path[0] : { x: rnd(v.x), y: rnd(v.y) }; let best = Infinity, to: Cell | null = null;
    for (const c of this.reachable(st, this.vehicleOk)) { const d = Math.hypot(c.x + 0.5 - x, c.y + 0.5 - y); if (d < best) { best = d; to = c; } }
    if (!to) return false; const q = this.findPath(st, to, this.vehicleOk); if (!q) return false;
    v.path = v.path.length ? [st, ...q] : q; return true;
  }

  // ---------- tiempo ----------
  step(dt: number) {
    const s = this.s; if (s.done || s.failed) return; s.time += dt;
    if (s.decoy) { const d = s.decoy; if (d.fly > 0) { d.fly -= dt; if (d.fly <= 0) { this.events.push({ t: 'decoy', x: d.x, y: d.y }); this.noise({ x: d.x, y: d.y }, DECOY_R); } } else if ((d.t -= dt) <= 0) s.decoy = null; }
    for (const k of s.smokes) { if (k.fly > 0) { k.fly -= dt; if (k.fly <= 0) this.events.push({ t: 'smoke', x: k.x, y: k.y }); } else k.t -= dt; }
    s.smokes = s.smokes.filter((k) => k.t > 0);
    s.specs.forEach((p, i) => this.stepSpec(p, i, dt));
    if (s.vehicle) this.stepVehicle(s.vehicle, dt);
    for (const g of s.guards) this.stepGuard(g, dt);
    this.stepAllies(dt);
    this.checkGoals();
  }
  private advance(e: { x: number; y: number; path: Cell[]; dir: number; step: number }, dist: number): boolean {
    let moved = false;
    while (dist > 1e-9 && e.path.length) {
      const n = e.path[0], dx = n.x - e.x, dy = n.y - e.y, d = Math.hypot(dx, dy);
      if (d > 1e-9) { e.dir = dirOf(dx, dy); moved = true; }
      if (d <= dist + 1e-9) { e.x = n.x; e.y = n.y; e.path.shift(); dist -= d; e.step += d; } else { e.x += (dx / d) * dist; e.y += (dy / d) * dist; e.step += dist; dist = 0; }
    }
    return moved;
  }
  private stepSpec(p: Specialist, i: number, dt: number) {
    const s = this.s; for (const k of Object.keys(p.cd) as AbilityKind[]) if (p.cd[k]! > 0) p.cd[k] = Math.max(0, p.cd[k]! - dt);
    if (p.caughtT > 0) { p.caughtT -= dt; if (p.caughtT <= 0) { p.caughtT = 0; p.x = p.respawn.x; p.y = p.respawn.y; p.trail = []; } return; }
    if (p.inVehicle) { p.x = s.vehicle!.x + 0.5; p.y = s.vehicle!.y + 0.5; p.moving = false; }
    if (p.busy) { p.moving = false; p.busy.t += dt; if (p.busy.t >= p.busy.total) { const b = p.busy; p.busy = null; this.finish(p, i, b.kind, b.id); } return; }
    if (p.inVehicle) return;
    if (p.intent) {
      if (this.can(i, p.intent)) { this.act(i, p.intent); return; }
      if ((p.repath -= dt) <= 0) { p.repath = 0.3; if ((p.intent.kind === 'sleep' || !p.path.length) && !this.pathToTarget(i, p.intent)) { if (p.intent.kind !== 'sleep' || this.s.guards[p.intent.id].state === 'asleep' || (p.wait += 0.3) > 6) p.intent = null; } }
    }
    const nx = p.path[0]; if (nx && this.guardAt(nx.x, nx.y) && (rnd(p.x) !== nx.x || rnd(p.y) !== nx.y)) { if (p.x === rnd(p.x) && p.y === rnd(p.y)) { p.moving = false; if (!p.intent) p.path = []; return; } }
    const px = rnd(p.x), py = rnd(p.y), low = this.t(px, py) === '=' || (nx && this.t(nx.x, nx.y) === '='), wet = this.isWater(px, py), st = Math.floor(p.step * 1.6);
    p.moving = this.advance(p, this.boost * SPEED[p.role] * (low ? 0.5 : wet ? 0.85 : 1) * dt);
    const cx = rnd(p.x), cy = rnd(p.y);
    if (cx !== px || cy !== py) {
      if (this.t(cx, cy) === '=') this.events.push({ t: 'climb', x: cx, y: cy });
      if (this.isWater(cx, cy) !== wet) this.events.push({ t: 'splash', x: cx, y: cy });
      p.trail.unshift({ x: px, y: py }); if (p.trail.length > 8) p.trail.pop();
      for (const c of s.checkpoints) if (Math.abs(c.x - cx) + Math.abs(c.y - cy) <= 1) { const f = !c.on; c.on = true; p.respawn = { x: cx, y: cy }; if (f) this.events.push({ t: 'checkpoint', x: c.x, y: c.y }); }
    }
    if (p.moving && Math.floor(p.step * 1.6) !== st) this.events.push({ t: 'step', x: cx, y: cy });
    for (const g of s.gems) if (!g.got && Math.abs(g.x - p.x) + Math.abs(g.y - p.y) < 0.6) { g.got = true; this.events.push({ t: 'gem', x: g.x, y: g.y }); }
    s.artifacts.forEach((a, k) => { if (!a.got && Math.abs(a.x - p.x) + Math.abs(a.y - p.y) < 0.6) { a.got = true; this.events.push({ t: 'artifact', x: a.x, y: a.y, id: k }); this.complete('artifact', k); } });
  }
  private complete(kind: Objective['kind'], id: number) { const k = this.objectives.findIndex((o) => o.kind === kind && o.id === id); if (k >= 0 && !this.s.objectives[k]) { this.s.objectives[k] = true; this.events.push({ t: 'objective', id: k }); } }
  private finish(p: Specialist, i: number, kind: ActionKind, id: number) {
    const s = this.s;
    if (kind === 'sleep') { const g = s.guards[id]; if (g.state !== 'asleep' && g.state !== 'alert' && !g.hop && Math.hypot(p.x - g.x, p.y - g.y) < 2.3) this.knock(g, 'sleep'); }
    else if (kind === 'rescue') { const a = s.allies[id]; if (!a.freed) { a.freed = true; a.leader = i; this.setT(a.x, a.y, this.floorNear(a.x, a.y)); this.events.push({ t: 'rescue', x: a.x, y: a.y, id }); this.complete('rescue', id); } }
    else if (kind === 'door') { const x = id % s.w, y = Math.floor(id / s.w); if (this.t(x, y) === 'D') { this.setT(x, y, this.floorNear(x, y)); this.events.push({ t: 'door', x, y }); } }
    else if (kind === 'lever') { const l = s.levers[id]; if (!l.on) { l.on = true; this.events.push({ t: 'lever', x: l.x, y: l.y, id }); } }
    else if (kind === 'board' && s.vehicle) { const v = s.vehicle; p.inVehicle = true; p.path = []; v.inside.push(i); if (p.role === 'conductor') v.driver = i; this.events.push({ t: 'board', x: v.x, y: v.y }); }
    else if (kind === 'exit' && s.vehicle) {
      const v = s.vehicle, free: Cell[] = []; for (let dy = -1; dy <= 2; dy++) for (let dx = -1; dx <= 2; dx++) if (dx < 0 || dy < 0 || dx > 1 || dy > 1) free.push({ x: rnd(v.x) + dx, y: rnd(v.y) + dy });
      const c = free.find((f) => this.walkable(p.role, f.x, f.y) && !this.guardAt(f.x, f.y) && !s.specs.some((q) => q !== p && !q.inVehicle && q.x === f.x && q.y === f.y));
      if (c) { p.inVehicle = false; p.x = c.x; p.y = c.y; p.trail = []; v.inside = v.inside.filter((k) => k !== i); if (v.driver === i) v.driver = -1; this.events.push({ t: 'exit', x: c.x, y: c.y }); } else this.events.push({ t: 'deny' });
    }
  }
  private floorNear(x: number, y: number): string { const n: Record<string, number> = {}; for (const d of D4) { const c = this.t(x + d.x, y + d.y); if ('.,_'.includes(c)) n[c] = (n[c] || 0) + 1; } return Object.keys(n).sort((a, b) => n[b] - n[a])[0] || '_'; }
  private knock(g: Guard, why: 'sleep' | 'net' | 'dizzy') {
    g.state = 'asleep'; g.sleepT = why === 'dizzy' ? 8 : this.cfg.sleep; g.netted = why === 'net'; g.dizzy = why === 'dizzy'; g.detect = 0; g.path = []; g.moving = false; g.x = rnd(g.x); g.y = rnd(g.y);
    this.events.push({ t: why === 'net' ? 'netted' : why === 'dizzy' ? 'dizzy' : 'sleep', x: g.x, y: g.y });
  }
  private stepVehicle(v: Vehicle, dt: number) {
    const s = this.s; v.honk = Math.max(0, v.honk - dt); v.moving = false; if (!v.path.length) return;
    const n = v.path[0];
    // Los guardias saltan a un costado: nadie sale lastimado, solo quedan mareados.
    for (const g of s.guards) if (!g.hop && g.x > n.x - 0.9 && g.x < n.x + 1.9 && g.y > n.y - 0.9 && g.y < n.y + 1.9) {
      const ok = (x: number, y: number) => WALK.includes(this.t(x, y)) && !(x >= n.x - 1 && x <= n.x + 2 && y >= n.y - 1 && y <= n.y + 2) && !this.inFootprint(x, y);
      let b: Cell | null = null, bd = Infinity; for (let y = rnd(g.y) - 5; y <= rnd(g.y) + 5; y++) for (let x = rnd(g.x) - 5; x <= rnd(g.x) + 5; x++) if (ok(x, y) && (this.t(x, y) !== ',' ? 0 : 3) + Math.hypot(x - g.x, y - g.y) < bd) { bd = (this.t(x, y) !== ',' ? 0 : 3) + Math.hypot(x - g.x, y - g.y); b = { x, y }; }
      if (b) { g.hop = { fx: g.x, fy: g.y, tx: b.x, ty: b.y, t: 0 }; g.detect = 0; g.path = []; }
      if (v.honk <= 0) { v.honk = 1.2; this.events.push({ t: 'horn', x: v.x, y: v.y }); }
    }
    const dx = n.x - v.x, dy = n.y - v.y, d = Math.hypot(dx, dy), m = V_SPEED * dt; v.moving = true;
    if (d > 1e-9) v.dir = dirOf(dx, dy);
    for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) if (this.t(n.x + x, n.y + y) === 'X') this.smash(n.x + x, n.y + y);
    if (d <= m) { v.x = n.x; v.y = n.y; v.path.shift(); if (!v.path.length) v.moving = false; } else { v.x += (dx / d) * m; v.y += (dy / d) * m; }
    for (const g of s.gems) if (!g.got && g.x > v.x - 0.6 && g.x < v.x + 1.6 && g.y > v.y - 0.6 && g.y < v.y + 1.6) { g.got = true; this.events.push({ t: 'gem', x: g.x, y: g.y }); }
  }
  private smash(x: number, y: number) { if (this.t(x, y) !== 'X') return; this.setT(x, y, ','); this.events.push({ t: 'crash', x, y }); for (const d of D4) this.smash(x + d.x, y + d.y); }

  private stepGuard(g: Guard, dt: number) {
    const s = this.s, cfg = this.cfg; g.moving = false;
    if (g.hop) { g.hop.t += dt * 2.2; const k = Math.min(1, g.hop.t); g.x = g.hop.fx + (g.hop.tx - g.hop.fx) * k; g.y = g.hop.fy + (g.hop.ty - g.hop.fy) * k; if (k >= 1) { g.hop = null; this.knock(g, 'dizzy'); } return; }
    if (g.state === 'asleep') { g.sleepT -= dt; if (g.sleepT <= 0) { g.netted = g.dizzy = false; g.state = 'return'; g.path = []; this.events.push({ t: 'wake', x: g.x, y: g.y }); } return; }
    if (g.hold > 0) { g.hold -= dt; return; } // lo están haciendo dormir
    // ¿a quién ve?
    let see = -1, sd = Infinity;
    s.specs.forEach((p, i) => { if (this.hidden(p, g)) return; const d = Math.hypot(p.x - g.x, p.y - g.y); if (d < sd && this.sees(g, p.x, p.y)) { see = i; sd = d; } });
    const R = this.rangeOf(g);
    if (see >= 0) { const near = 1 - Math.min(1, Math.max(0, (sd - 1) / (R - 1))); g.detect = Math.min(1, g.detect + dt * cfg.rate * (0.55 + near * near * 3.2)); g.seen = see; } else g.detect = Math.max(0, g.detect - dt * 0.4);
    const seen = see >= 0 ? s.specs[see] : null;
    if (seen && g.state !== 'alert') {
      if (g.detect >= 1) { g.state = 'alert'; g.timer = 0; g.path = this.trim(g); s.alerts++; this.events.push({ t: 'alert', x: g.x, y: g.y }); }
      else if (g.state !== 'suspect' && g.detect > 0.28) { g.state = 'suspect'; g.timer = 0; g.path = this.trim(g); s.suspects++; this.events.push({ t: 'suspect', x: g.x, y: g.y }); }
    }
    let speed = 1.45;
    switch (g.state) {
      case 'patrol': this.patrol(g, dt); break;
      case 'suspect':
        if (seen) { g.target = { x: seen.x, y: seen.y }; g.timer = Math.min(g.timer, 0); }
        if (g.target) g.want = Math.atan2(g.target.y - g.y, g.target.x - g.x);
        if ((g.timer += dt) > 1.8) { g.state = 'return'; g.path = this.trim(g); }
        break;
      case 'investigate':
        speed = 1.9;
        if (!g.path.length) { g.timer += dt; if (g.target && g.timer < 1 && (Math.abs(g.target.x - g.x) > 0.2 || Math.abs(g.target.y - g.y) > 0.2)) g.want = Math.atan2(g.target.y - g.y, g.target.x - g.x); if (g.timer > 4.5) { g.state = 'return'; } }
        break;
      case 'alert': {
        speed = cfg.chase;
        if (seen) { g.timer = 0; g.target = { x: rnd(seen.x), y: rnd(seen.y) }; g.want = Math.atan2(seen.y - g.y, seen.x - g.x); } else g.timer += dt;
        if (g.target && (g.x === rnd(g.x) && g.y === rnd(g.y))) { let to = g.target; if (!this.walkable(null, to.x, to.y)) { const r = this.reachable({ x: g.x, y: g.y }, (x, y) => this.walkable(null, x, y)); to = r.reduce((a, b) => (Math.hypot(a.x - to.x, a.y - to.y) <= Math.hypot(b.x - to.x, b.y - to.y) ? a : b)); } this.guardGo(g, to); }
        for (let i = 0; i < s.specs.length; i++) { const p = s.specs[i]; if (!this.hidden(p, g) && Math.hypot(p.x - g.x, p.y - g.y) < 0.75) { this.capture(i); g.state = 'return'; g.detect = 0; g.path = this.trim(g); break; } }
        if (g.timer > 3) { g.state = 'return'; g.detect = 0; g.path = this.trim(g); }
        break;
      }
      case 'return': {
        const w = g.def.path[g.wp];
        if (g.x === w[0] && g.y === w[1]) { g.state = 'patrol'; g.waitT = g.def.wait ?? 1.2; g.path = []; } else if (!g.path.length && !this.guardGo(g, { x: w[0], y: w[1] })) { g.x = w[0]; g.y = w[1]; }
        break;
      }
    }
    const nx = g.path[0]; if (nx && !(g.state === 'alert' && seen)) { const dx = nx.x - g.x, dy = nx.y - g.y; if (Math.abs(dx) + Math.abs(dy) > 1e-6) g.want = Math.atan2(dy, dx); }
    const turn = angDiff(g.want, g.facing), mx = (g.state === 'patrol' ? 3.2 : 5) * dt; g.facing = Math.abs(turn) <= mx ? g.want : g.facing + Math.sign(turn) * mx;
    if (g.path.length && (Math.abs(angDiff(g.want, g.facing)) < 0.9 || g.state === 'alert')) g.moving = this.advance(g, speed * dt);
    g.dir = dirOf(Math.cos(g.facing), Math.sin(g.facing));
    const cx = rnd(g.x), cy = rnd(g.y), n = s.nets.findIndex((k) => k.x === cx && k.y === cy && Math.abs(g.x - cx) + Math.abs(g.y - cy) < 0.35);
    if (n >= 0) { s.nets.splice(n, 1); this.knock(g, 'net'); }
  }
  private patrol(g: Guard, dt: number) {
    const P = g.def.path, wait = g.def.wait ?? 1.2;
    if (g.path.length) return;
    if (P.length === 1) { const L = g.def.look ?? [0]; g.want = L[g.lookI % L.length] * RAD; if (L.length > 1 && (g.waitT -= dt) <= 0) { g.lookI = (g.lookI + 1) % L.length; g.waitT = wait; } return; }
    // En un circuito cerrado (último punto = primero) da vueltas; si no, va y vuelve.
    if ((g.waitT -= dt) > 0) { return; }
    const loop = P[0][0] === P[P.length - 1][0] && P[0][1] === P[P.length - 1][1];
    let n = g.wp + g.back; if (loop) n = g.wp + 1 >= P.length ? 1 : g.wp + 1; else if (n < 0 || n >= P.length) { g.back = -g.back; n = g.wp + g.back; }
    g.wp = n; g.waitT = wait; if (!this.guardGo(g, { x: P[n][0], y: P[n][1] })) g.waitT = 1;
  }
  private capture(i: number) {
    const s = this.s, p = s.specs[i]; if (p.caughtT > 0) return; p.caughtT = 1.6; p.path = []; p.busy = null; p.intent = null; p.moving = false; s.captures++; s.hearts--;
    this.events.push({ t: 'caught', x: p.x, y: p.y, id: i });
    for (const g of s.guards) if (g.state === 'alert' || g.state === 'suspect') { g.state = 'return'; g.detect = 0; g.path = this.trim(g); }
    if (s.hearts <= 0) { s.failed = true; this.events.push({ t: 'fail' }); }
  }
  private stepAllies(dt: number) {
    const s = this.s, n: Record<number, number> = {};
    for (const a of s.allies) {
      if (!a.freed) continue; const L = s.specs[a.leader], k = (n[a.leader] = (n[a.leader] ?? -1) + 1); a.moving = false;
      if (L.inVehicle || L.caughtT > 0) { a.x = L.x; a.y = L.y; continue; }
      const to = L.trail[k] ?? L.trail[L.trail.length - 1]; if (!to) { if (Math.hypot(a.x - L.x, a.y - L.y) > 3) { a.x = L.x; a.y = L.y; } continue; }
      const dx = to.x - a.x, dy = to.y - a.y, d = Math.hypot(dx, dy), m = dt * (d > 1.5 ? 5.5 : 3.6); if (d < 0.02) continue;
      a.moving = true; a.dir = dirOf(dx, dy); if (d > 6 || d <= m) { a.x = to.x; a.y = to.y; } else { a.x += (dx / d) * m; a.y += (dy / d) * m; } a.step += m;
    }
  }
  inExit(x: number, y: number): boolean { const [ex, ey, ew, eh] = this.def.exit; return x > ex - 0.6 && y > ey - 0.6 && x < ex + ew - 0.4 && y < ey + eh - 0.4; }
  /** Objetivos previos a la salida ya cumplidos. */
  get readyToLeave(): boolean { return this.s.objectives.slice(0, -1).every(Boolean); }
  private checkGoals() {
    const s = this.s; if (!this.readyToLeave) return; const v = s.vehicle;
    const all = s.specs.every((p) => p.caughtT <= 0 && (p.inVehicle ? !!v && this.inExit(v.x + 0.5, v.y + 0.5) : !this.def.vehicleExit && this.inExit(p.x, p.y)));
    if (all) { s.done = true; s.objectives[s.objectives.length - 1] = true; this.events.push({ t: 'win' }); }
  }
}

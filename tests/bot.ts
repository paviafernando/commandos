import { Sim, SPEED } from '../src/sim/sim';
import type { AbilityKind, Cell, ContextAction, Role } from '../src/sim/types';

const DT = 1 / 30, TICK = 3, D4 = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const rnd = Math.round;

/** Bot que busca caminos en el espacio-tiempo sin pisar nunca un cono de visión. */
export class Bot {
  private parking = false;
  constructor(public sim: Sim, public horizon = 700) {}
  i(r: Role) { return this.sim.s.specs.findIndex((p) => p.role === r); }
  p(r: Role) { return this.sim.s.specs[this.i(r)]; }
  tick(n = 1) { for (let k = 0; k < n * TICK; k++) this.sim.step(DT); this.sim.events.length = 0; }
  wait(sec: number) { this.tick(rnd(sec * 10)); }
  private forecast(n: number, open = -1) {
    const g = new Sim(this.sim.def, 'normal', structuredClone(this.sim.s)); g.cfg = this.sim.cfg; g.s.done = false; if (open >= 0) g.s.terrain[open] = '_';
    for (const p of g.s.specs) { p.caughtT = 1e9; p.path = []; }
    const seen: Uint8Array[] = [], guards: { x: number; y: number; facing: number; state: string }[][] = [];
    for (let k = 0; k <= n; k++) {
      const v = new Uint8Array(g.s.w * g.s.h); for (const q of g.s.guards) { for (const c of g.vision(q)) v[c.y * g.s.w + c.x] = 1; if (q.state !== 'asleep') v[rnd(q.y) * g.s.w + rnd(q.x)] = 1; }
      seen.push(v); guards.push(g.s.guards.map((q) => ({ x: q.x, y: q.y, facing: q.facing, state: q.state })));
      for (let j = 0; j < TICK; j++) g.step(DT);
    }
    return { seen, guards };
  }
  /** Lleva a `r` a una celda que cumpla `goal` en el instante de llegada. */
  go(r: Role, goal: (x: number, y: number, tick: number, g: { x: number; y: number; facing: number; state: string }[][]) => boolean, hold = 0, open = -1, depth = 0): boolean {
    const s = this.sim, w = s.s.w, i = this.i(r), p = s.s.specs[i], N = this.horizon, f = this.forecast(N + 320, open);
    p.x = rnd(p.x); p.y = rnd(p.y); p.path = [];
    const safeCell = (x: number, y: number, t: number) => { if (!f.seen[t][y * w + x]) return true; if (r === 'buzo' && s.isWater(x, y)) return true; if (s.t(x, y) === '"') return f.guards[t].every((g) => g.state === 'asleep' || Math.hypot(g.x - x, g.y - y) > 1.6); return false; };
    const free = (x: number, y: number, t: number) => f.guards[t].every((g) => Math.abs(g.x - x) >= 0.95 || Math.abs(g.y - y) >= 0.95);
    const start = p.y * w + p.x, prev = new Map<number, number>(), key = (c: number, t: number) => t * 4096 + c; const layers: number[][] = Array.from({ length: N + 2 }, () => []); layers[0].push(start); prev.set(key(start, 0), -1);
    let end = -1;
    for (let t = 0; t <= N && end < 0; t++) for (const c of layers[t]) {
      const x = c % w, y = (c - x) / w; let ok = goal(x, y, t, f.guards); const H = hold < 0 ? N + 318 - t : hold; for (let h = 0; ok && h <= H; h++) ok = safeCell(x, y, t + h);
      if (ok) { end = key(c, t); break; }
      const push = (nx: number, ny: number, d: number) => { if (t + d > N) return; const n = ny * w + nx, k = key(n, t + d); if (prev.has(k)) return; for (let q = 0; q <= d; q++) if (!safeCell(nx, ny, t + q) && q * 2 >= d) return; else if (!safeCell(x, y, t + q) && q * 2 <= d) return; else if (!free(nx, ny, t + q)) return; prev.set(k, key(c, t)); layers[t + d].push(n); };
      push(x, y, 1);
      for (const [dx, dy] of D4) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= s.s.h || !s.walkable(r, nx, ny)) continue; const slow = s.t(nx, ny) === '=' || s.t(x, y) === '=' ? 0.5 : s.isWater(x, y) || s.isWater(nx, ny) ? 0.85 : 1; push(nx, ny, Math.ceil((10 / (SPEED[r] * slow)) + 0.15)); }
    }
    if (end < 0) return false;
    // Antes de moverse, esconde a cualquier compañero que quedaría a la vista mientras tanto.
    const L = Math.min(N, Math.floor(end / 4096) + Math.max(0, hold) + 6);
    if (!this.parking) for (const q of s.s.specs) {
      if (q === p || q.inVehicle || (q.role === 'buzo' && s.isWater(rnd(q.x), rnd(q.y)))) continue;
      const c = rnd(q.y) * w + rnd(q.x), bush = s.t(rnd(q.x), rnd(q.y)) === '"'; let bad = false; for (let t = 0; t <= L && !bad; t++) bad = bush ? f.guards[t].some((g) => g.state !== 'asleep' && Math.hypot(g.x - q.x, g.y - q.y) <= 1.6) : !!f.seen[t][c];
      if (!bad) continue;
      this.parking = true; let ok = false; for (const h of [-1, 300, 200, 120, 60]) if ((ok = this.go(q.role, () => true, h, open))) break; this.parking = false;
      if (!ok) throw new Error(`${q.role} no encuentra dónde esconderse`);
      if (depth > 5) throw new Error(`${r}: no hay momento seguro para todos`);
      return this.go(r, goal, hold, open, depth + 1);
    }
    const steps: [number, number][] = []; for (let k = end; k !== -1; k = prev.get(k)!) steps.push([Math.floor(k / 4096), k % 4096]); steps.reverse();
    for (let q = 1; q < steps.length; q++) { const [t, c] = steps[q], x = c % w, y = Math.floor(c / w); if (x !== rnd(p.x) || y !== rnd(p.y)) p.path = [{ x, y }]; this.tick(t - steps[q - 1][0]); }
    return true;
  }
  to(r: Role, x: number, y: number) { if (!this.go(r, (a, b) => a === x && b === y, 12) && !this.go(r, (a, b) => a === x && b === y)) throw new Error(`${r} no llega a ${x},${y} (t=${this.sim.s.time.toFixed(1)}, está en ${this.p(r).x},${this.p(r).y})`); }
  private do(r: Role, a: ContextAction, cells: Cell[], hold: number) {
    if (!this.go(r, (x, y) => cells.some((c) => c.x === x && c.y === y), hold, a.kind === 'door' ? a.id : -1)) throw new Error(`${r} no puede ${a.kind} ${a.id} (t=${this.sim.s.time.toFixed(1)})`);
    if (!this.sim.act(this.i(r), a)) throw new Error(`${r} no pudo ${a.kind} ${a.id}`); this.tick(hold);
  }
  private ring(x: number, y: number) { return D4.map(([dx, dy]) => ({ x: x + dx, y: y + dy })); }
  door(x: number, y: number) { this.do('artificiero', { kind: 'door', id: y * this.sim.s.w + x }, this.ring(x, y), 45); }
  lever(k: number) { const l = this.sim.s.levers[k]; this.do('buzo', { kind: 'lever', id: k }, this.ring(l.x, l.y), 11); }
  rescue(r: Role, k: number) { const a = this.sim.s.allies[k]; this.do(r, { kind: 'rescue', id: k }, this.ring(a.x, a.y), 13); }
  board(r: Role) { const v = this.sim.s.vehicle!; const c: Cell[] = []; for (let y = -1; y <= 2; y++) for (let x = -1; x <= 2; x++) c.push({ x: rnd(v.x) + x, y: rnd(v.y) + y }); this.do(r, { kind: 'board', id: 0 }, c, 4); }
  /** Lo duerme solo si ya se despertó (o está por despertarse). */
  doze(k: number) { const g = this.sim.s.guards[k]; if (g.state === 'asleep' && g.sleepT > 8) return; for (let n = 0; g.state === 'asleep' && n < 100; n++) this.tick(); this.sleep(k); }
  sleep(k: number) {
    const ang = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
    const ok = this.go('boina', (x, y, t, g) => { for (const q of [t, t + 2, t + 4, t + 5]) { const e = g[q][k]; const d = Math.hypot(e.x - x, e.y - y); if (e.state === 'asleep' || d > 1.45 || d < 0.6 || ang(Math.atan2(y - e.y, x - e.x), e.facing) < 1.75) return false; } return this.sim.los(x, y, g[t][k].x, g[t][k].y); }, 5);
    if (!ok) throw new Error(`boina no puede dormir al guardia ${k} (t=${this.sim.s.time.toFixed(1)})`);
    if (!this.sim.act(this.i('boina'), { kind: 'sleep', id: k })) throw new Error(`dormir ${k} falló`); this.tick(5);
    if (this.sim.s.guards[k].state !== 'asleep') throw new Error(`guardia ${k} no se durmió`);
  }
  use(r: Role, k: AbilityKind, x: number, y: number) { let n = 0; while (!this.sim.ready(this.i(r), k) && n++ < 200) this.tick(); if (!this.sim.use(this.i(r), k, x, y)) throw new Error(`${r} no puede usar ${k} en ${x},${y}`); this.tick(5); }
  drive(x: number, y: number) { this.cover(90); const v = this.sim.s.vehicle!; this.sim.moveTo(this.i('conductor'), x, y); let n = 0; while (v.path.length && n++ < 400) this.tick(); if (!this.sim.s.done && (v.path.length || Math.hypot(v.x + 0.5 - x, v.y + 0.5 - y) > 1.8)) throw new Error(`el vehículo quedó en ${v.x},${v.y} y no llegó a ${x},${y}`); }
  /** Esconde a quien vaya a quedar a la vista en los próximos `L` ticks. */
  cover(L: number, except?: Role) {
    for (const q of this.sim.s.specs) {
      if (q.inVehicle || q.role === except || (q.role === 'buzo' && this.sim.isWater(rnd(q.x), rnd(q.y)))) continue;
      const f = this.forecast(L), c = rnd(q.y) * this.sim.s.w + rnd(q.x); if (f.seen.every((v) => !v[c])) continue;
      this.parking = true; for (const h of [-1, 300, 200, 120, 60]) if (this.go(q.role, () => true, h)) break; this.parking = false;
    }
  }
  /** Baja del vehículo en un momento en que nadie mira alrededor. */
  alight(r: Role) {
    const v = this.sim.s.vehicle!, w = this.sim.s.w;
    for (let k = 0; k < 80; k++) {
      if (k % 5 === 0) this.cover(60);
      const f = this.forecast(14); let ok = true; for (let y = -1; y <= 2; y++) for (let x = -1; x <= 2; x++) for (let t = 0; t <= 14; t++) if (f.seen[t][(rnd(v.y) + y) * w + rnd(v.x) + x]) ok = false;
      if (ok) { if (!this.sim.act(this.i(r), { kind: 'exit', id: 0 })) throw new Error('no pudo bajar'); this.tick(2); return; } this.tick(3);
    }
    throw new Error(`${r} no encuentra momento para bajar en ${v.x},${v.y}`);
  }
  exitCell(r: Role) { if (!this.go(r, (x, y) => this.sim.inExit(x, y))) throw new Error(`${r} no llega a la salida`); }
}

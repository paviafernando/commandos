import { type Theme, face } from './assets';
import { duck, sfx, voice } from './audio';
import { type Key, esc, t, th } from './i18n';
import { Renderer } from './render';
import { IsoRenderer } from './renderIso';
import { MISSIONS } from './sim/missions';
import { ABILITIES, COOLDOWN, Sim } from './sim/sim';
import type { AbilityKind, ActionKind, Cell, ContextAction, Difficulty, Role } from './sim/types';
import { type Player, skin, store, using } from './store';
import { $, KEY, mmss, toast } from './ui';

export interface Result { won: boolean; time: number; par: number; stars: number; alerts: number; ghost: boolean; gems: number; gemsAll: number; points: number; contrib: number[] }
export interface GameOpts { mission: number; diff: Difficulty; players: Player[]; player: number; mode: 'mission' | 'spec'; onEnd: (r: Result) => void; onPause: () => void }
export const parFor = (m: number, d: Difficulty) => Math.round(MISSIONS[m].par * (d === 'easy' ? 1.5 : 1));
const ACT: Record<ActionKind, [Key, string]> = { sleep: ['aSleep', 'fx/emotes'], rescue: ['aRescue', ''], door: ['aDoor', 'door'], lever: ['aLever', 'lever'], board: ['aBoard', 'vehicle'], exit: ['aExit', 'vehicle'] };
const ICON: Record<AbilityKind, string> = { decoy: 'decoy', net: 'net', smoke: 'smokebomb', horn: 'vehicle' };

/** Pasos del tutorial de la primera misión. */
const TUTO: { k: Key; at?: [number, number]; done: (s: Sim) => boolean }[] = [
  { k: 't0', at: [8, 4], done: (s) => s.s.specs[0].x >= 7.5 },
  { k: 't1', at: [10, 4], done: (s) => s.t(Math.round(s.s.specs[0].x), Math.round(s.s.specs[0].y)) === '"' || s.s.guards[0].state === 'asleep' || s.s.specs[0].x >= 14 },
  { k: 't2', done: (s) => s.s.guards[0].state === 'asleep' || s.s.specs[0].x >= 14.5 },
  { k: 't3', at: [16, 4], done: (s) => s.s.guards[1].state !== 'patrol' || s.s.specs[0].x > 19 },
  { k: 't4', done: (s) => s.s.guards[1].state === 'asleep' || s.s.specs[0].x > 22.5 },
  { k: 't5', at: [27, 3], done: (s) => s.s.allies[0].freed },
  { k: 't6', at: [29, 8], done: (s) => s.s.done },
];

export class Game {
  sim: Sim; view: Renderer; el: HTMLElement; sel = 0; paused = false; ended = false;
  private aim: AbilityKind | null = null; private cursor: Cell | null = null; private dest: Cell | null = null; private raf = 0; private last = 0; private acc = 0; private held: { d: [number, number]; id: string }[] = [];
  private owner: number[][] = []; private ownerAt: number[] = []; private current: number; private contrib: number[]; private step = 0; private hud: Record<string, string> = {}; private aimT = 0; private abort = new AbortController();
  private skins(): Record<Role, string> { return { boina: skin('boina'), buzo: skin('buzo'), artificiero: skin('artificiero'), conductor: skin('conductor') }; }

  constructor(host: HTMLElement, public o: GameOpts) {
    const def = MISSIONS[o.mission]; this.sim = new Sim(def, o.diff); if (using('fast')) this.sim.boost = 1.2; this.el = host; host.innerHTML = `
      <canvas id="cv"></canvas>
      <div class="hud-top"><button class="ib" data-act="pause" aria-label="Pausa">⏸</button><span class="chip" id="hLives"></span><span class="chip" id="hGems"></span><span class="chip" id="hTime"></span></div>
      <div class="hud-obj" id="hObj"></div>
      <div class="hud-turn" id="hTurn"></div>
      <div class="hud-squad" id="hSquad"></div>
      <div class="hud-act" id="hAct"></div>
      <button class="ib hud-zoom" data-act="zoom" aria-label="Mapa">🔍</button>
      <div class="tuto" id="tuto"></div>`;
    this.view = this.makeView($('#cv', host) as HTMLCanvasElement); this.contrib = o.players.map(() => 0); this.current = o.player;
    if (o.mode === 'spec') { const k = def.roles.length; this.owner = def.roles.map((_, i) => o.players.map((_, p) => p).filter((p) => p % k === i % Math.min(k, o.players.length))); this.ownerAt = def.roles.map(() => 0); this.current = this.owner[0][0] ?? 0; }
    this.bind(); this.last = performance.now(); this.loop(this.last); this.tip();
  }
  /** La misión 1 en estética normal ya usa la vista en diagonal; el resto, la vista de arriba. */
  private makeView(cv: HTMLCanvasElement): Renderer { const R = store.d.theme === 'normal' ? IsoRenderer : Renderer; return new R(cv, this.sim, store.d.theme as Theme); }
  destroy() { cancelAnimationFrame(this.raf); this.abort.abort(); this.el.innerHTML = ''; }
  restart() { this.sim = new Sim(MISSIONS[this.o.mission], this.o.diff); if (using('fast')) this.sim.boost = 1.2; this.view.setSim(this.sim); this.sel = 0; this.aim = null; this.dest = null; this.ended = false; this.step = 0; this.held = []; this.contrib = this.o.players.map(() => 0); this.hud = {}; if (this.o.mode === 'spec') { this.ownerAt.fill(0); this.current = this.owner[0][0]; } this.setPaused(false); this.tip(); }
  setPaused(p: boolean) { this.paused = p; duck(p); this.held = []; if (!p) this.last = performance.now(); }
  /** Cambió el idioma o la estética: se redibuja la interfaz sin tocar la partida. */
  refresh() { this.hud = {}; const wide = this.view.wide; this.view = this.makeView(this.view.canvas); this.view.wide = wide; this.view.setTheme(store.d.theme as Theme); this.el.classList.toggle('aiming', !!this.aim); }
  private tip() { const m = this.o.mission; if (m === 0) return; const k = ('tip' + (m + 1)) as Key; this.say(k, face(store.d.theme, skin(MISSIONS[m].roles[Math.min(m, 3)])), 12000); }
  private tipK: { k: Key; until: number } | null = null;
  private say(k: Key, _f: string, ms: number) { this.tipK = { k, until: performance.now() + ms }; }

  // ---------- bucle ----------
  private loop = (now: number) => {
    this.raf = requestAnimationFrame(this.loop); const dt = Math.min(0.1, (now - this.last) / 1000); this.last = now;
    if (!this.paused && !this.ended) {
      this.acc += dt; const S = 1 / 60; let n = 0; while (this.acc >= S && n++ < 8) { this.acc -= S; const h = this.held[this.held.length - 1]; if (h && !this.aim) { this.sim.nudge(this.sel, h.d[0], h.d[1]); this.dest = null; this.view.free = 0; } this.sim.step(S); } if (n >= 8) this.acc = 0;
      this.drain();
    }
    const p = this.sim.s.specs[this.sel]; if (this.dest && p && !p.inVehicle && Math.abs(p.x - this.dest.x) + Math.abs(p.y - this.dest.y) < 0.1) this.dest = null; if (this.dest && p && !p.path.length && !p.inVehicle && !p.intent) this.dest = null; if (this.dest && p?.inVehicle && !this.sim.s.vehicle!.path.length) this.dest = null;
    const tu = this.tuto(); this.view.draw(this.paused ? 0 : dt, { selected: this.sel, aim: this.aim, cursor: this.cursor, marker: tu?.at ? { x: tu.at[0], y: tu.at[1] } : null, dest: this.dest, skins: this.skins(), pet: using('pet') && this.o.mission !== 0, still: false });
    this.paint();
  };
  private tuto() { if (this.o.mission !== 0) return null; while (this.step < TUTO.length && TUTO[this.step].done(this.sim)) { this.step++; if (this.step < TUTO.length) sfx('star'); } return TUTO[this.step] ?? null; }

  private score(n: number) { this.contrib[this.current] = (this.contrib[this.current] ?? 0) + n; }
  private drain() {
    const V = this.view, s = this.sim.s;
    for (const e of this.sim.events.splice(0)) switch (e.t) {
      case 'step': sfx(Math.random() < 0.5 ? 'step1' : 'step2'); break;
      case 'suspect': sfx('suspect'); break;
      case 'alert': sfx('alert'); voice('war_look_out'); toast('👀 ' + th('alert'), 2200, 'bad'); break;
      case 'sleep': sfx('sleep'); V.burst('ring', e.x, e.y); this.score(50); this.rotate(); break;
      case 'netted': sfx('net'); V.burst('ring', e.x, e.y); this.score(50); break;
      case 'dizzy': sfx('crash', 0.5); V.burst('smoke', e.x, e.y); break;
      case 'wake': V.pop('faceSad', e.x, e.y); break;
      case 'gem': sfx('gem'); V.burst('spark', e.x, e.y, 1.8); this.score(100); break;
      case 'artifact': sfx('artifact'); V.burst('spark', e.x, e.y, 2.4); this.score(200); break;
      case 'rescue': sfx('rescue'); V.pop('heart', e.x, e.y); V.burst('spark', e.x, e.y, 2.4); this.score(200); break;
      case 'door': sfx('door'); V.burst('ring', e.x, e.y); this.score(80); break;
      case 'lever': sfx('lever'); sfx('splash'); V.burst('splash', e.x, e.y, 2); toast('💧 ' + th('drained'), 3000); this.score(80); break;
      case 'crash': sfx('crash'); V.burst('smoke', e.x, e.y, 2); break;
      case 'checkpoint': sfx('star'); toast('🚩 ' + th('checkpoint'), 1500); break;
      case 'decoy': sfx('decoy'); V.burst('ring', e.x, e.y, 2.4); break;
      case 'smoke': sfx('smoke'); break; case 'throw': sfx('throw'); break; case 'net': sfx('net'); break;
      case 'horn': sfx('decoy', 0.8); V.pop('exclamation', e.x, e.y); break;
      case 'climb': sfx('climb'); break; case 'splash': sfx('splash', 0.6); V.burst('splash', e.x, e.y); break;
      case 'board': case 'exit': sfx('lock'); break;
      case 'caught': sfx('caught'); V.burst('smoke', e.x, e.y, 2); if (!s.failed) toast('🙈 ' + th('caught'), 2600, 'bad'); this.dest = null; if (!s.failed) this.rotate(); break;
      case 'objective': if (e.id < this.sim.objectives.length - 1) { voice('objective_achieved'); toast('⭐ ' + th(this.sim.readyToLeave ? (this.sim.def.vehicleExit ? 'goCar' : 'goExit') : 'gotObjective'), 2800, 'good'); this.rotate(); } break;
      case 'deny': sfx('deny'); break;
      case 'win': this.finish(true); break; case 'fail': this.finish(false); break;
    }
  }
  private finish(won: boolean) {
    if (this.ended) return; this.ended = true; this.aim = null; const s = this.sim.s, par = parFor(this.o.mission, this.o.diff), got = s.gems.filter((g) => g.got).length;
    sfx(won ? 'win' : 'fail'); voice(won ? 'mission_completed' : 'mission_failed');
    const fast = s.time <= par, stars = won ? 1 + (s.alerts === 0 ? 1 : 0) + (fast ? 1 : 0) : 0, mult = { easy: 1, normal: 1.25, hard: 1.5 }[this.o.diff];
    const points = won ? Math.round((1000 + (s.alerts === 0 ? 500 : Math.max(0, 200 - 50 * s.alerts)) + (s.suspects === 0 ? 500 : 0) + (fast ? 300 + Math.round(((par - s.time) / par) * 200) : Math.max(0, 300 - Math.round((s.time - par) * 3))) + got * 100) * mult) : got * 50;
    const r: Result = { won, time: s.time, par, stars, alerts: s.alerts, ghost: won && s.suspects === 0 && s.alerts === 0, gems: got, gemsAll: s.gems.length, points, contrib: this.contrib };
    if (won) s.specs.forEach((p) => { if (!p.inVehicle) this.view.pop('star', p.x, p.y); }); window.setTimeout(() => this.o.onEnd(r), won ? 1100 : 900);
  }

  // ---------- turnos por especialista ----------
  private handOver(next: number, i: number) {
    if (next === this.current || this.o.players.length < 2) { this.current = next; return; } this.current = next; this.setPaused(true); this.aim = null; sfx('turn');
    const P = this.o.players[next], d = document.createElement('div'); d.className = 'ov show turn'; const paint = () => { d.innerHTML = `<div class="panel small"><img class="big-face" src="${face(store.d.theme, P.av)}" alt=""><h2>${th('passTo', P.name)}</h2><p>${th('controls', t(this.sim.s.specs[i].role))}</p><button class="btn primary" data-act="go">${th('ready')}</button></div>`; };
    paint(); this.el.appendChild(d); (d.querySelector('.primary') as HTMLElement).focus(); d.addEventListener('click', (e) => { if (!(e.target as HTMLElement).closest('[data-act=go]')) return; d.remove(); this.setPaused(false); sfx('select'); });
  }
  get overlayTurn(): HTMLElement | null { return this.el.querySelector<HTMLElement>('.ov.turn'); }
  private rotate() { if (this.o.mode !== 'spec') return; const q = this.owner[this.sel]; if (q.length < 2) return; this.ownerAt[this.sel] = (this.ownerAt[this.sel] + 1) % q.length; this.handOver(q[this.ownerAt[this.sel]], this.sel); }
  select(i: number) {
    if (i < 0 || i >= this.sim.s.specs.length || this.ended) return; this.view.free = 0; this.cancelAim(); if (i === this.sel) return; this.sel = i; this.dest = null; this.held = []; sfx('select'); if (this.o.mode === 'spec') { const q = this.owner[i]; this.handOver(q[this.ownerAt[i]] ?? this.current, i); }
  }

  // ---------- órdenes ----------
  private cancelAim() { this.aim = null; this.cursor = null; this.el.classList.remove('aiming'); }
  ability(k: number) {
    if (this.paused || this.ended) return; const p = this.sim.s.specs[this.sel], a = ABILITIES[p.role][k]; if (!a) return; if (this.aim === a) { this.cancelAim(); return; }
    if (!this.sim.ready(this.sel, a)) { sfx('deny'); return; }
    if (a === 'horn') { this.sim.use(this.sel, a, 0, 0); return; }
    if (a === 'net') { const x = Math.round(p.x), y = Math.round(p.y); if (!this.sim.canThrow(this.sel, a, x, y)) { sfx('deny'); return; } this.sim.stop(this.sel); this.sim.use(this.sel, a, x, y); return; }
    this.aim = a; this.aimT = performance.now(); this.cursor = { x: Math.round(p.x), y: Math.round(p.y) }; this.el.classList.add('aiming'); sfx('select'); toast('🎯 ' + th('aim'), 1800);
  }
  /** Botón de acción (OK / Enter). */
  action() {
    if (this.paused || this.ended) return; if (this.aim) { this.fire(this.cursor!); return; } const c = this.sim.contexts(this.sel)[0]; if (c) this.sim.act(this.sel, c); else sfx('deny');
  }
  private fire(c: Cell) { if (!this.aim) return; if (this.sim.canThrow(this.sel, this.aim, c.x, c.y)) { this.sim.stop(this.sel); if (this.sim.use(this.sel, this.aim, c.x, c.y)) this.cancelAim(); } else { sfx('deny'); toast(th('aim'), 1200); } }
  tap(c: Cell) {
    if (this.paused || this.ended) return; const s = this.sim.s, p = s.specs[this.sel]; this.view.free = 0; if (this.aim) { this.fire(c); return; }
    const near = (x: number, y: number, r = 0.8) => Math.abs(x - c.x) < r && Math.abs(y - c.y) < r;
    const go = (a: ContextAction) => { if (this.sim.interact(this.sel, a)) this.dest = c; };
    if (!p.inVehicle) {
      const g = s.guards.findIndex((q) => near(q.x, q.y) && q.state !== 'asleep'); if (g >= 0) { if (p.role === 'boina') go({ kind: 'sleep', id: g }); else toast('🤫 ' + th('needBoina')); return; }
      const tr = this.sim.t(c.x, c.y);
      const a = s.allies.findIndex((q) => !q.freed && q.x === c.x && q.y === c.y); if (a >= 0) { go({ kind: 'rescue', id: a }); return; }
      if (tr === 'D') { if (p.role === 'artificiero') go({ kind: 'door', id: c.y * s.w + c.x }); else toast('🔑 ' + th('needArt')); return; }
      const l = s.levers.findIndex((q) => q.x === c.x && q.y === c.y); if (l >= 0 && !s.levers[l].on) { if (p.role === 'buzo') go({ kind: 'lever', id: l }); else toast('💧 ' + th('needBuzo')); return; }
      if (s.vehicle && this.sim.inFootprint(c.x, c.y)) { go({ kind: 'board', id: 0 }); return; }
    } else if (s.vehicle!.driver !== this.sel) { toast('🚗 ' + th('needDriver')); return; } else if (this.sim.inFootprint(c.x, c.y)) return;
    const o = s.specs.findIndex((q, i) => i !== this.sel && !q.inVehicle && q.caughtT <= 0 && near(q.x, q.y, 0.6)); if (o >= 0 && !p.inVehicle) { this.select(o); return; }
    if (this.sim.moveTo(this.sel, c.x, c.y)) this.dest = c;
  }
  key(e: KeyboardEvent, down: boolean): boolean {
    const d = KEY.dir(e) ?? KEY.wasd(e), id = e.key.toLowerCase();
    if (!down) { const n = this.held.length; this.held = this.held.filter((h) => h.id !== id); if (n && !this.held.length) this.sim.stop(this.sel); return !!d; }
    if (d) {
      if (this.aim) { if (!e.repeat || performance.now() - this.aimT > 90) { this.aimT = performance.now(); const p = this.sim.s.specs[this.sel], n = { x: this.cursor!.x + d[0], y: this.cursor!.y + d[1] }; if (Math.hypot(n.x - p.x, n.y - p.y) <= 7) this.cursor = n; } return true; }
      if (!this.held.some((h) => h.id === id)) this.held.push({ d, id }); return true;
    }
    if (e.repeat) return false; if (KEY.ok(e)) { this.action(); return true; }
    const n = KEY.digit(e); if (n >= 1 && n <= 4) { this.select(n - 1); return true; } if (n === 5 || id === 'q') { this.ability(0); return true; } if (n === 6 || id === 'e') { this.ability(1); return true; } if (n === 7 || id === 'm') { this.zoom(); return true; } if (n === 0) { this.o.onPause(); return true; }
    if (e.key === 'Tab') { this.select((this.sel + 1) % this.sim.s.specs.length); return true; } if (id === 'p') { this.o.onPause(); return true; }
    if (KEY.back(e)) { if (this.aim) this.cancelAim(); else this.o.onPause(); return true; } return false;
  }
  zoom() { this.view.wide = !this.view.wide; this.view.free = 0; sfx('select'); }
  private bind() {
    const c = this.view.canvas, sig = { signal: this.abort.signal }; const pts = new Map<number, { x: number; y: number; sx: number; sy: number; drag: boolean }>(); let pinch = 0;
    c.addEventListener('pointerdown', (e) => { const r = c.getBoundingClientRect(); pts.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX - r.left, sy: e.clientY - r.top, drag: false }); try { c.setPointerCapture(e.pointerId); } catch { /* opcional */ } if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); } }, sig);
    c.addEventListener('pointermove', (e) => {
      const p = pts.get(e.pointerId), r = c.getBoundingClientRect(); if (!p) { if (e.pointerType === 'mouse' && this.aim) this.cursor = this.view.toCell(e.clientX - r.left, e.clientY - r.top, true); return; }
      const dx = e.clientX - p.x, dy = e.clientY - p.y; if (pts.size === 2) { p.x = e.clientX; p.y = e.clientY; p.drag = true; const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch && d / pinch < 0.75 && !this.view.wide) { this.zoom(); pinch = d; } else if (pinch && d / pinch > 1.3 && this.view.wide) { this.zoom(); pinch = d; } return; }
      if (!p.drag && Math.hypot(e.clientX - r.left - p.sx, e.clientY - r.top - p.sy) > 14) p.drag = true; if (p.drag) { this.view.pan(dx, dy); } p.x = e.clientX; p.y = e.clientY;
    }, sig);
    const up = (e: PointerEvent) => { const p = pts.get(e.pointerId); pts.delete(e.pointerId); if (!p || p.drag || e.type === 'pointercancel') return; const c2 = this.view.toCell(p.sx, p.sy, !!this.aim); if (this.aim) this.cursor = c2; this.tap(c2); };
    c.addEventListener('pointerup', up, sig); c.addEventListener('pointercancel', up, sig);
    c.addEventListener('wheel', (e) => { e.preventDefault(); if ((e.deltaY > 0) !== this.view.wide) this.zoom(); }, { passive: false, signal: this.abort.signal }); c.addEventListener('contextmenu', (e) => { e.preventDefault(); this.cancelAim(); }, sig);
    this.el.addEventListener('click', this.click, sig);
  }
  private click = (e: Event) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-act]'); if (!b) return; b.blur(); const d = b.dataset; if (d.act === 'pause') this.o.onPause(); else if (d.act === 'zoom') this.zoom(); else if (d.act === 'sel') this.select(+d.i!); else if (d.act === 'ab') this.ability(+d.i!); else if (d.act === 'ctx') this.action();
  };

  // ---------- interfaz ----------
  private put(id: string, html: string) { if (this.hud[id] === html) return; this.hud[id] = html; const e = this.el.querySelector<HTMLElement>('#' + id); if (e) { e.innerHTML = html; e.classList.toggle('empty', !html); } }
  private paint() {
    const s = this.sim.s, thm = store.d.theme, P = `/assets/${thm}/props/`; const iso: Record<string, string> = this.view instanceof IsoRenderer ? { gem: 'medal', decoy: 'clock', flag: 'flag', artifact: 'medal', net: 'net', smokebomb: 'bomb', vehicle: 'jeepf', door: 'door', lever: 'lever1' } : {};
    const spr = (n: string, frames = 1) => `<i class="spr${frames > 1 && !iso[n] ? ' f' + frames : ''}${iso[n] ? ' art' : ''}" style="background-image:url(${iso[n] ? `/assets/normal/iso/${iso[n]}.webp` : `${P}${n}.png`})"></i>`;
    this.put('hLives', this.sim.cfg.hearts > 9 ? '❤️ ∞' : '❤️'.repeat(Math.max(0, s.hearts)) || '💔'); this.put('hGems', `${spr('gem')} ${s.gems.filter((g) => g.got).length}/${s.gems.length}`); this.put('hTime', `⏱ ${mmss(s.time)}`);
    this.put('hObj', this.sim.objectives.map((o, i) => `<span class="ob${s.objectives[i] ? ' ok' : ''}">${o.kind === 'rescue' ? `<img src="${face(thm, o.ally!)}" alt="${esc(t(o.ally as Key))}">` : o.kind === 'artifact' ? spr('artifact') : this.view instanceof IsoRenderer ? spr('flag') : spr('flag', 4)}</span>`).join(''));
    const multi = this.o.players.length > 1; this.put('hTurn', multi ? `<img src="${face(thm, this.o.players[this.current].av)}" alt=""><b>${esc(t('turnOf', this.o.players[this.current].name))}</b>` : '');
    const sk = this.skins(); this.put('hSquad', s.specs.length > 1 || true ? s.specs.map((p, i) => `<button class="sq${i === this.sel ? ' on' : ''}${p.caughtT > 0 ? ' out' : ''}" data-act="sel" data-i="${i}" aria-label="${esc(t(p.role))}"><img src="${face(thm, sk[p.role])}" alt=""><b>${i + 1}</b>${p.inVehicle ? '<em>🚗</em>' : ''}</button>`).join('') + `<span class="sq-name">${esc(t(s.specs[this.sel].role))}</span>` : '');
    const p = s.specs[this.sel], ctx = this.sim.contexts(this.sel)[0], ab = ABILITIES[p.role].map((a, i) => { const cd = p.cd[a] ?? 0; return `<button class="ab${this.aim === a ? ' on' : ''}${cd > 0 ? ' cd' : ''}" data-act="ab" data-i="${i}">${spr(ICON[a])}<span>${esc(this.aim === a ? t('cancel') : t(a))}</span>${cd > 0 ? `<u style="height:${Math.round((cd / COOLDOWN[a]) * 20) * 5}%"></u>` : `<kbd>${i + 5}</kbd>`}</button>`; }).join('');
    const cx = p.busy ? '' : ctx ? `<button class="ab go" data-act="ctx">${ctx.kind === 'sleep' ? '<i class="spr zz"></i>' : ctx.kind === 'rescue' ? `<img src="${face(thm, s.allies[ctx.id].id)}" alt="">` : spr(ACT[ctx.kind][1], ctx.kind === 'lever' ? 2 : 1)}<span>${esc(t(ACT[ctx.kind][0]))}</span><kbd>OK</kbd></button>` : '';
    this.put('hAct', ab + cx);
    const tu = this.o.mission === 0 ? TUTO[this.step] : null, now = performance.now(); if (this.tipK && now > this.tipK.until) this.tipK = null; const k = tu?.k ?? this.tipK?.k;
    this.put('tuto', k && !this.ended ? `<img src="${face(thm, sk[MISSIONS[this.o.mission].roles[Math.min(this.o.mission, 3)] ?? 'boina'])}" alt=""><p>${th(k)}</p>` : '');
  }
}

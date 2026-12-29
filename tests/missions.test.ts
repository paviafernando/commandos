import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/sim/missions';
import { Sim } from '../src/sim/sim';
import type { Difficulty } from '../src/sim/types';
import { Bot } from './bot';

const SCRIPT: Record<string, (b: Bot) => void> = {
  m1: (b) => { b.to('boina', 2, 7); b.to('boina', 10, 2); b.sleep(0); b.to('boina', 16, 4); b.use('boina', 'decoy', 20, 8); b.sleep(1); b.rescue('boina', 0); b.to('boina', 30, 1); b.exitCell('boina'); },
  m2: (b) => {
    b.to('buzo', 6, 10); b.to('buzo', 12, 13); b.to('buzo', 13, 12); b.lever(0); b.sleep(0); b.sleep(1); b.sleep(2); b.rescue('boina', 0); b.to('boina', 29, 1); b.exitCell('boina'); b.exitCell('buzo');
  },
  m3: (b) => {
    b.to('boina', 3, 10); b.to('buzo', 10, 13); b.lever(0); b.door(7, 8); b.sleep(0); b.to('artificiero', 14, 11); b.sleep(0); b.to('artificiero', 15, 8);
    b.use('artificiero', 'smoke', 20, 8); b.to('artificiero', 22, 7); b.to('boina', 17, 12); b.use('artificiero', 'smoke', 20, 8); b.to('boina', 20, 6); b.sleep(2); b.to('boina', 16, 5);
    b.use('artificiero', 'smoke', 24, 8); b.to('artificiero', 24, 7); b.sleep(1); b.to('buzo', 24, 9); b.door(27, 6); b.sleep(3); b.rescue('boina', 0); b.to('boina', 29, 2);
    b.sleep(4); b.exitCell('boina'); b.exitCell('artificiero'); b.exitCell('buzo');
  },
  m4: (b) => {
    b.to('buzo', 2, 15); b.lever(0); b.sleep(0); b.door(8, 4); b.board('conductor'); b.board('artificiero'); b.sleep(1); b.rescue('boina', 0); b.to('boina', 24, 4); b.to('boina', 24, 8);
    b.drive(24, 9); b.board('boina'); b.drive(33, 9); b.board('buzo'); b.drive(36, 9);
    b.alight('boina'); b.sleep(4); b.sleep(3); b.to('boina', 35, 1); b.rescue('boina', 1); b.board('boina'); b.drive(36, 16);
  },
  m5: (b) => {
    b.to('boina', 3, 2); b.lever(0); b.sleep(0); b.door(9, 11); b.sleep(1); b.to('boina', 18, 10); b.to('conductor', 20, 18); b.sleep(3); b.to('boina', 23, 19); b.sleep(2); b.door(19, 6); b.rescue('boina', 0);
    b.to('artificiero', 21, 18); b.lever(1); b.sleep(3); b.door(16, 18); b.board('conductor'); b.board('artificiero'); b.board('boina'); b.drive(30, 14);
    b.alight('boina'); b.sleep(5); b.sleep(4); b.to('boina', 37, 18); b.sleep(4);
    b.alight('artificiero'); b.door(33, 6); b.sleep(6); b.to('boina', 31, 4); b.rescue('boina', 1); b.to('boina', 38, 5); b.board('boina'); b.board('artificiero'); b.board('buzo'); b.drive(40, 14);
  },
};

describe.each(MISSIONS)('misión $id', (def) => {
  it('el mapa es rectangular y tiene todo lo necesario', () => {
    expect(new Set(def.map.map((r) => r.length)).size).toBe(1);
    const s = new Sim(def, 'normal').s; expect(s.specs.map((p) => p.role)).toEqual(def.roles); expect(s.gems.length).toBeGreaterThan(1);
    for (const g of def.guards) for (const [x, y] of g.path) expect('.,_', `guardia en ${x},${y}`).toContain(s.terrain[y * s.w + x]);
  });
  it.each<Difficulty>(['easy', 'normal', 'hard'])('se gana en sigilo perfecto con todas las gemas (%s)', (diff) => {
    // Es una prueba de existencia: si el bot llega a destiempo, arranca unos segundos después y vuelve a probar.
    let sim = new Sim(def, diff), b = new Bot(sim), fail = '';
    for (let k = 0; k < 12; k++) {
      sim = new Sim(def, diff); b = new Bot(sim); fail = ''; b.wait(k * 1.3);
      try { SCRIPT[def.id](b); } catch (e) { const s = sim.s; fail = `${(e as Error).message} | alertas ${s.alerts} sospechas ${s.suspects} | guardias ${s.guards.map((g) => `${g.state}@${g.x.toFixed(1)},${g.y.toFixed(1)}`).join(' ')} | ${s.specs.map((p) => `${p.role}@${p.x},${p.y}`).join(' ')}`; }
      if (!fail && sim.s.done && !sim.s.suspects) break;
    }
    if (fail) throw new Error(fail);
    b.tick(5); const s = sim.s; process.stdout.write(`${def.id} ${diff}: ${s.time.toFixed(0)} s (par ${def.par}), alertas ${s.alerts}, sospechas ${s.suspects}` + "\n");
    expect(s.done, 'terminada').toBe(true); expect(s.alerts).toBe(0); expect(s.suspects).toBe(0); expect(s.gems.every((g) => g.got), 'gemas').toBe(true);
  }, 120000);
});

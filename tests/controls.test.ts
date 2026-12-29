import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/sim/missions';
import { Sim } from '../src/sim/sim';

const run = (s: Sim, sec: number, until?: () => boolean) => { for (let k = 0; k < sec * 60 && !until?.(); k++) s.step(1 / 60); };
describe('controles', () => {
  it('tocar a un guardia que camina de espaldas lo alcanza y lo duerme', () => {
    const s = new Sim(MISSIONS[0], 'easy'), p = s.s.specs[0], g = s.s.guards[0]; p.x = 10; p.y = 4; run(s, 30, () => g.dir === 0 && g.y > 4.5);
    expect(s.interact(0, { kind: 'sleep', id: 0 })).toBe(true); run(s, 8, () => g.state === 'asleep'); expect(g.state).toBe('asleep'); expect(s.s.alerts).toBe(0);
  });
  it('si el guardia te ve de frente, te atrapa y volvés al inicio sin perder el progreso', () => {
    const s = new Sim(MISSIONS[0], 'normal'), p = s.s.specs[0]; p.x = 13; p.y = 5; s.s.gems[0].got = true; run(s, 12, () => s.s.captures > 0); expect(s.s.alerts).toBeGreaterThan(0); run(s, 3); expect([p.x, p.y]).toEqual([p.respawn.x, p.respawn.y]); expect(s.s.gems[0].got).toBe(true); expect(s.s.hearts).toBe(2);
  });
  it('el pasto alto esconde', () => { const s = new Sim(MISSIONS[0], 'hard'), p = s.s.specs[0]; p.x = 10; p.y = 5; run(s, 40); expect(s.s.suspects).toBe(0); });
  it('el señuelo atrae al guardia quieto', () => { const s = new Sim(MISSIONS[0], 'normal'), p = s.s.specs[0], g = s.s.guards[1]; p.x = 16; p.y = 4; expect(s.use(0, 'decoy', 20, 8)).toBe(true); run(s, 8, () => Math.hypot(g.x - 20, g.y - 8) < 1.1); expect(g.state).toBe('investigate'); });
  it('la red atrapa al guardia que patrulla', () => { const s = new Sim(MISSIONS[2], 'normal'), g = s.s.guards[0]; s.s.specs.forEach((p) => { p.caughtT = 1e9; }); s.s.nets.push({ x: 14, y: 8 }); run(s, 10, () => g.state === 'asleep'); expect(g.netted).toBe(true); });
  it('el humo tapa la vista', () => { const s = new Sim(MISSIONS[2], 'normal'), g = s.s.guards[1]; expect(s.sees(g, 21, 8)).toBe(true); s.s.smokes.push({ x: 23, y: 8, t: 9, fly: 0, fx: 0, fy: 0 }); expect(s.sees(g, 21, 8)).toBe(false); });
  it('solo Boina Verde trepa, solo el Buzo nada, solo el Artificiero abre', () => {
    const s = new Sim(MISSIONS[1], 'normal'); expect(s.walkable('boina', 23, 4)).toBe(true); expect(s.walkable('buzo', 23, 4)).toBe(false); expect(s.walkable('buzo', 10, 2)).toBe(true); expect(s.walkable('boina', 10, 2)).toBe(false); expect(s.walkable('boina', 10, 5)).toBe(false);
    s.s.levers[0].on = true; expect(s.walkable('boina', 10, 5)).toBe(true); const d = new Sim(MISSIONS[2], 'normal'); expect(d.interact(0, { kind: 'door', id: 8 * d.s.w + 7 })).toBe(false); expect(d.interact(2, { kind: 'door', id: 8 * d.s.w + 7 })).toBe(true);
  });
  it('las flechas mueven de a una celda y soltar frena en la grilla', () => { const s = new Sim(MISSIONS[0], 'normal'), p = s.s.specs[0]; for (let k = 0; k < 40; k++) { s.nudge(0, 1, 0); s.step(1 / 60); } s.stop(0); run(s, 1); expect(Number.isInteger(p.x)).toBe(true); expect(p.x).toBeGreaterThan(4); expect(p.y).toBe(2); });
  it('el auto rompe las cajas y los guardias saltan a un costado', () => {
    const s = new Sim(MISSIONS[3], 'normal'), v = s.s.vehicle!, g = s.s.guards[0]; s.s.specs.forEach((p, i) => { p.inVehicle = true; v.inside.push(i); }); v.driver = 3; g.x = 11; g.y = 9; g.path = []; g.state = 'asleep'; g.sleepT = 99;
    expect(s.moveTo(3, 12, 10)).toBe(true); run(s, 6); expect(s.t(11, 6)).toBe(','); expect(v.y).toBeGreaterThan(7); expect(g.dizzy || g.state !== 'asleep').toBe(true); expect(s.inFootprint(g.x, g.y)).toBe(false);
  });
});

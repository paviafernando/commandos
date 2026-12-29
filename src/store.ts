import type { Difficulty, Role } from './sim/types';

export interface Player { name: string; av: string }
export interface Best { stars: number; ghost: boolean; gems: boolean; points: number; time: number }
export interface Save {
  theme: 'normal' | 'princess'; diff: Difficulty; music: boolean; sfx: boolean; mode: 'mission' | 'spec'; players: Player[];
  best: Record<string, Best>; use: string[]; seen: string[]; tips: string[];
}
const KEY = 'comando-sigilo-v1';
const raw = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
const setRaw = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento: se juega igual */ } };
const DEF: Save = { theme: 'normal', diff: 'easy', music: true, sfx: true, mode: 'mission', players: [{ name: '', av: 'boina' }], best: {}, use: [], seen: [], tips: [] };
let data: Save = { ...DEF };
try { const j = JSON.parse(raw(KEY) || 'null'); if (j && typeof j === 'object') data = { ...DEF, ...j }; } catch { /* guardado roto: arranca de cero */ }
if (!Array.isArray(data.players) || !data.players.length) data.players = DEF.players;

export const store = {
  raw, setRaw,
  get d(): Save { return data; },
  save() { setRaw(KEY, JSON.stringify(data)); },
  set<K extends keyof Save>(k: K, v: Save[K]) { data[k] = v; this.save(); },
  /** Estrellas (hasta 3 por misión) + medallas (hasta 2 por misión). */
  get stars(): number { return Object.values(data.best).reduce((n, b) => n + b.stars + (b.ghost ? 1 : 0) + (b.gems ? 1 : 0), 0); },
};

export interface Reward { id: string; need: number; key: 'rwPet' | 'rwBoina' | 'rwBuzo' | 'rwArt' | 'rwCon' | 'rwFast' | 'rwCrown'; face: string; role?: Role }
export const REWARDS: Reward[] = [
  { id: 'pet', need: 2, key: 'rwPet', face: 'mascota' },
  { id: 'boina', need: 5, key: 'rwBoina', face: 'boina_x', role: 'boina' },
  { id: 'buzo', need: 8, key: 'rwBuzo', face: 'buzo_x', role: 'buzo' },
  { id: 'artificiero', need: 11, key: 'rwArt', face: 'artificiero_x', role: 'artificiero' },
  { id: 'conductor', need: 14, key: 'rwCon', face: 'conductor_x', role: 'conductor' },
  { id: 'fast', need: 18, key: 'rwFast', face: 'aliado3' },
  { id: 'crown', need: 25, key: 'rwCrown', face: 'aliado1' },
];
export const unlocked = (id: string) => store.stars >= (REWARDS.find((r) => r.id === id)?.need ?? 99);
export const using = (id: string) => unlocked(id) && data.use.includes(id);
export const skin = (r: Role) => (using(r) ? `${r}_x` : r);

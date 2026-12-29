export type Role = 'boina' | 'buzo' | 'artificiero' | 'conductor';
export const ROLES: Role[] = ['boina', 'buzo', 'artificiero', 'conductor'];
export type Difficulty = 'easy' | 'normal' | 'hard';

export interface Cell { x: number; y: number }

/**
 * Terreno (un caracter por celda):
 *  .  césped      ,  camino (transitable en vehículo)   _  piso de fortaleza
 *  "  pasto alto (esconde)      =  muro bajo (solo Boina Verde)
 *  ~  agua (solo Buzo)          : ;  agua que se seca con la compuerta 0 / 1
 *  #  muralla   T  árbol   H  casa   D  puerta cerrada     (tapan la vista)
 *  b  barril   o  roca   X  barricada   K  jaula   L  palanca   (no tapan la vista)
 */
export type Terrain = string;

export interface GuardDef {
  /** Puntos de patrulla. Con un solo punto, el guardia queda quieto mirando según `look`. */
  path: [number, number][];
  /** Segundos de espera en cada punto. */
  wait?: number;
  /** Direcciones (en grados: 0 derecha, 90 abajo, 180 izquierda, 270 arriba) para guardias quietos. */
  look?: number[];
  kind?: 'guardia' | 'jefe';
}

export interface MissionDef {
  id: string;
  map: string[];
  guards: GuardDef[];
  /** Segundos para la medalla de tiempo. */
  par: number;
  roles: Role[];
  /** Rectángulo de salida: x, y, ancho, alto. */
  exit: [number, number, number, number];
  /** Aliados en el orden en que aparecen en el mapa (a, d, e). */
  allies?: string[];
  /** Si es true hay que salir arriba del vehículo. */
  vehicleExit?: boolean;
  houses?: [number, number][];
  castles?: [number, number][];
  plazas?: [number, number][];
  boats?: [number, number][];
}

export type GuardState = 'patrol' | 'suspect' | 'investigate' | 'alert' | 'return' | 'asleep';
export type ActionKind = 'sleep' | 'rescue' | 'door' | 'lever' | 'board' | 'exit';
export type AbilityKind = 'decoy' | 'net' | 'smoke' | 'horn';

export interface ContextAction { kind: ActionKind; id: number }

export interface Specialist {
  role: Role; x: number; y: number; path: Cell[]; dir: number; moving: boolean; step: number;
  respawn: Cell; caughtT: number; inVehicle: boolean;
  cd: Partial<Record<AbilityKind, number>>;
  busy: { kind: ActionKind; id: number; t: number; total: number } | null;
  intent: ContextAction | null; repath: number; wait: number;
  trail: Cell[];
}
export interface Guard {
  kind: 'guardia' | 'jefe'; x: number; y: number; def: GuardDef; wp: number; back: number; waitT: number; lookI: number;
  facing: number; want: number; state: GuardState; detect: number; sleepT: number; netted: boolean; dizzy: boolean;
  path: Cell[]; target: Cell | null; timer: number; seen: number; hold: number; dir: number; moving: boolean; step: number; hop: { fx: number; fy: number; tx: number; ty: number; t: number } | null;
}
export interface Ally { id: string; x: number; y: number; freed: boolean; leader: number; dir: number; moving: boolean; step: number }
export interface Vehicle { x: number; y: number; dir: number; path: Cell[]; driver: number; inside: number[]; moving: boolean; honk: number }

export type SimEvent =
  | { t: 'suspect' | 'alert' | 'wake' | 'sleep' | 'netted' | 'dizzy'; x: number; y: number }
  | { t: 'gem' | 'artifact' | 'rescue' | 'door' | 'lever' | 'crash' | 'checkpoint'; x: number; y: number; id?: number }
  | { t: 'decoy' | 'smoke' | 'net' | 'horn' | 'throw' | 'climb' | 'splash' | 'step' | 'board' | 'exit'; x: number; y: number }
  | { t: 'caught'; x: number; y: number; id: number }
  | { t: 'objective'; id: number } | { t: 'deny' } | { t: 'win' } | { t: 'fail' };

export interface DiffCfg { range: number; half: number; rate: number; sleep: number; hearts: number; chase: number }
export const DIFF: Record<Difficulty, DiffCfg> = {
  easy: { range: 4, half: 27, rate: 0.6, sleep: 40, hearts: 99, chase: 2.3 },
  normal: { range: 5, half: 31, rate: 1.05, sleep: 25, hearts: 3, chase: 2.9 },
  hard: { range: 6, half: 35, rate: 1.7, sleep: 16, hearts: 2, chase: 3.4 },
};

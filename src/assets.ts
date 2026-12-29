export type Theme = 'normal' | 'princess';
export const CHARS = ['boina', 'buzo', 'artificiero', 'conductor', 'boina_x', 'buzo_x', 'artificiero_x', 'conductor_x', 'guardia', 'jefe', 'aliado1', 'aliado2', 'aliado3', 'mascota'] as const;
export const TILES = ['ground', 'deco', 'road', 'water', 'water_deco', 'wall', 'floor', 'lowwall', 'trees'] as const;
export const PROPS = ['hide', 'barrel', 'rock', 'pot', 'door', 'barricade', 'lever', 'bars', 'house', 'flag', 'gem', 'chest', 'artifact', 'decoy', 'net', 'smokebomb', 'vehicle', 'boat', 'castle', 'plaza'] as const;
export const FX = ['smoke', 'ring', 'spark', 'splash', 'shadow', 'emotes', 'cell_green', 'cell_yellow', 'cell_red', 'cell_blue', 'cell_white', 'select', 'arrow'] as const;
/** Arte 3D en diagonal (estética normal). */
export const ISO = ['boina', 'guardia', 'perro', 'grass', 'dirt', 'wall', 'sandbag', 'pine', 'tree', 'bush', 'barrel', 'rock', 'cage', 'flag', 'medal', 'clock', 'crates', 'ic_alert', 'ic_question', 'ic_sleep', 'ic_note', 'ic_arrow', 'ic_heart', 'ic_star', 'ic_sad',
  'buzo', 'artificiero', 'conductor', 'jefe', 'aliado1', 'aliado2', 'aliado3', 'door', 'barricade', 'lever0', 'lever1', 'boat', 'house', 'net', 'cloud', 'bomb', 'jeepf', 'jeepb', 'reeds', 'water', 'road', 'stone', 'sand', 'shore'] as const;
export type Img = HTMLImageElement;
type Pack = Record<string, Img>;
const packs: Partial<Record<Theme, Promise<Pack>>> = {}; const ready: Partial<Record<Theme, Pack>> = {};
const load = (src: string) => new Promise<Img>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('No se pudo cargar ' + src)); i.src = src; });

export function loadTheme(th: Theme): Promise<Pack> {
  return (packs[th] ??= (async () => {
    const list: [string, string][] = [
      ...CHARS.map((n) => ['c:' + n, `/assets/${th}/chars/${n}.png`] as [string, string]), ...TILES.map((n) => ['t:' + n, `/assets/${th}/tiles/${n}.png`] as [string, string]),
      ...PROPS.map((n) => ['p:' + n, `/assets/${th}/props/${n}.png`] as [string, string]), ...FX.map((n) => ['f:' + n, `/assets/fx/${n}.png`] as [string, string]),
      ...(th === 'normal' ? ISO.map((n) => ['i:' + n, `/assets/normal/iso/${n}.webp`] as [string, string]) : []),
    ];
    const out: Pack = {}; await Promise.all(list.map(async ([k, s]) => { out[k] = await load(s); })); ready[th] = out; return out;
  })().catch((e) => { delete packs[th]; throw e; }));
}
export const theme = (th: Theme): Pack | undefined => ready[th];
export const face = (th: Theme, n: string) => `/assets/${th}/faces/${n}.png`;

import { getLang } from './i18n';
import { store } from './store';

const SFX = ['click', 'select', 'back', 'deny', 'suspect', 'alert', 'caught', 'fail', 'gem', 'artifact', 'rescue', 'win', 'unlock', 'decoy', 'sleep', 'smoke', 'throw', 'net', 'door', 'lock', 'lever', 'creak', 'climb', 'crash', 'turn', 'star', 'step1', 'step2', 'splash'] as const;
export type Sfx = (typeof SFX)[number];
const VOL: Partial<Record<Sfx, number>> = { step1: 0.12, step2: 0.12, click: 0.5, select: 0.5, alert: 0.7, deny: 0.35 };
let ctx: AudioContext | null = null; const buf = new Map<string, Promise<AudioBuffer | null>>();
let musicNode: AudioBufferSourceNode | null = null, musicGain: GainNode | null = null, wanted = '', playing = '';

function get(name: string): Promise<AudioBuffer | null> {
  let b = buf.get(name);
  if (!b) { b = fetch(`/assets/audio/${name}.mp3`).then((r) => r.arrayBuffer()).then((a) => new Promise<AudioBuffer | null>((ok) => ctx!.decodeAudioData(a, ok, () => ok(null)))).catch(() => null); buf.set(name, b); b.then((v) => { if (!v) buf.delete(name); }); }
  return b;
}
/** Los navegadores solo dejan sonar después de un toque o una tecla. */
export function unlock() {
  try {
    if (!ctx) { const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext; if (!C) return; ctx = new C(); SFX.forEach((s) => get('sfx/' + s)); }
    if (ctx.state === 'suspended') void ctx.resume(); if (wanted && playing !== wanted) music(wanted);
  } catch { /* sin audio se juega igual */ }
}
async function play(name: string, vol: number, rate = 1) { if (!ctx) return; const b = await get(name); if (!b || !ctx) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g); g.connect(ctx.destination); s.start(); }
export function sfx(n: Sfx, vol = 1) { if (store.d.sfx) void play('sfx/' + n, (VOL[n] ?? 0.6) * vol, n.startsWith('step') ? 0.9 + Math.random() * 0.2 : 1); }
/** Voces humanas grabadas (Kenney). Están en inglés, así que solo suenan en EN o en los dos idiomas. */
export function voice(n: string) { if (store.d.sfx && getLang() !== 'es') void play(`voice/${store.d.theme === 'princess' ? 'f' : 'm'}_${n}`, 0.8); }
export async function music(name: string) {
  wanted = name; if (!ctx) return; if (!store.d.music || !name) { stop(); return; } if (playing === name) return;
  const b = await get('music/' + name); if (!b || !ctx || wanted !== name || playing === name) return; stop();
  musicNode = ctx.createBufferSource(); musicGain = ctx.createGain(); musicNode.buffer = b; musicNode.loop = true; musicGain.gain.value = 0.28; musicNode.connect(musicGain); musicGain.connect(ctx.destination); musicNode.start(); playing = name;
}
function stop() { try { musicNode?.stop(); } catch { /* ya estaba parada */ } musicNode = null; playing = ''; }
export function refreshMusic() { if (store.d.music) void music(wanted); else stop(); }
export function duck(on: boolean) { if (musicGain) musicGain.gain.value = on ? 0.1 : 0.28; }

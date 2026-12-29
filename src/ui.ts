import { sfx, unlock } from './audio';

export const $ = <T extends HTMLElement = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s)!;
export const $$ = <T extends HTMLElement = HTMLElement>(s: string, r: ParentNode = document) => Array.from(r.querySelectorAll<T>(s));
export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

let toastT = 0;
export function toast(html: string, ms = 2400, cls = '') { const t = $('#toast'); t.innerHTML = html; t.className = 'show ' + cls; clearTimeout(toastT); toastT = window.setTimeout(() => (t.className = ''), ms); }

// ---------- pantalla completa ----------
const doc = document as Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => void };
const root = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
export const canFull = () => !!(root.requestFullscreen || root.webkitRequestFullscreen);
export const isFull = () => !!(document.fullscreenElement || doc.webkitFullscreenElement);
export function toggleFull(): boolean {
  if (!canFull()) return false;
  try { if (isFull()) (document.exitFullscreen ? document.exitFullscreen() : doc.webkitExitFullscreen?.()); else { const p = root.requestFullscreen ? root.requestFullscreen() : root.webkitRequestFullscreen!(); (p as Promise<void> | undefined)?.catch?.(() => {}); } } catch { /* el navegador no dejó */ }
  return true;
}

// ---------- navegación con flechas / control remoto ----------
export const KEY = {
  dir(e: KeyboardEvent): [number, number] | null { const m: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }; return m[e.key] ?? ({ 38: [0, -1], 40: [0, 1], 37: [-1, 0], 39: [1, 0] } as Record<number, [number, number]>)[e.keyCode] ?? null; },
  wasd(e: KeyboardEvent): [number, number] | null { return ({ w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] } as Record<string, [number, number]>)[e.key.toLowerCase()] ?? null; },
  digit(e: KeyboardEvent): number { return /^[0-9]$/.test(e.key) ? +e.key : e.keyCode >= 48 && e.keyCode <= 57 ? e.keyCode - 48 : e.keyCode >= 96 && e.keyCode <= 105 ? e.keyCode - 96 : -1; },
  back(e: KeyboardEvent): boolean { return e.key === 'Escape' || e.key === 'GoBack' || e.key === 'BrowserBack' || e.keyCode === 461 || e.keyCode === 10009 || (e.key === 'Backspace' && !(e.target instanceof HTMLInputElement)); },
  ok(e: KeyboardEvent): boolean { return e.key === 'Enter' || e.key === ' ' || e.keyCode === 13; },
};
export function moveFocus(scope: ParentNode, dx: number, dy: number) {
  const els = $$('button,a[href],input', scope).filter((e) => e.offsetParent && !(e as HTMLButtonElement).disabled); if (!els.length) return;
  const cur = els.includes(document.activeElement as HTMLElement) ? (document.activeElement as HTMLElement) : null; if (!cur) { (scope as HTMLElement).querySelector<HTMLElement>('.primary')?.focus() ?? els[0].focus(); return; }
  const r = cur.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let best: HTMLElement | null = null, bs = Infinity;
  for (const e of els) { if (e === cur) continue; const b = e.getBoundingClientRect(), x = b.left + b.width / 2 - cx, y = b.top + b.height / 2 - cy, main = x * dx + y * dy; if (main <= 4) continue; const sc = main + Math.abs(dx ? y : x) * 2.2; if (sc < bs) { bs = sc; best = e; } }
  if (best) { best.focus(); best.scrollIntoView?.({ block: 'nearest' }); sfx('click', 0.5); }
}
/** Click en cualquier [data-act] dentro de `el`. */
export function actions(el: HTMLElement, map: Record<string, (d: DOMStringMap, b: HTMLElement) => void>) {
  el.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-act]'); if (!b || !el.contains(b)) return; const f = map[b.dataset.act!]; if (!f) return; unlock(); if (!b.dataset.quiet) sfx('click'); f(b.dataset, b); });
}

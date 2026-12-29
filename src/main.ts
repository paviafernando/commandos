import './style.css';
import { type Theme, face, loadTheme } from './assets';
import { duck, music, refreshMusic, sfx, unlock, voice } from './audio';
import { Game, type Result, parFor } from './game';
import { type Key, type Lang, esc, getLang, langUrl, onLang, setLang, setPrincess, t, th } from './i18n';
import { MISSIONS } from './sim/missions';
import type { Difficulty } from './sim/types';
import { REWARDS, type Player, skin, store, unlocked, using } from './store';
import { $, $$, KEY, actions, canFull, isFull, mmss, moveFocus, toast, toggleFull } from './ui';

const HUB = new URLSearchParams(location.search).get('hub');
const HUB_URL = 'https://pf-juegos.vercel.app/?tv', DONATE = 'https://link.mercadopago.com.ar/paviafernando';
const FACES = ['boina', 'buzo', 'artificiero', 'conductor', 'aliado1', 'aliado2', 'aliado3', 'mascota', 'guardia', 'jefe'];
const app = $('#app'), host = $('#game'), ov = $('#ov'), bar = $('#bar');
type Screen = 'title' | 'players' | 'missions' | 'brief' | 'game' | 'rewards' | 'help' | 'credits';
let screen: Screen = 'title', game: Game | null = null, mission = 0, turn = 0, swReady = false, repaintOv: (() => void) | null = null;
let round: { i: number; r: Result }[] = []; const totals: number[] = [];
const img = (n: string, c = '') => `<img class="${c}" src="${face(store.d.theme, n)}" alt="">`;
const names = (): Player[] => store.d.players.map((p, i) => ({ av: p.av, name: p.name || t('player', i + 1) }));
const DIFFS: [Difficulty, string, Key, Key][] = [['easy', '🐣', 'easy', 'easyD'], ['normal', '⭐', 'normalD', 'normalDD'], ['hard', '🔥', 'hard', 'hardD']];
const open = (i: number) => i === 0 || !!store.d.best[MISSIONS[i - 1].id];
const stars = (n: number) => [1, 2, 3].map((k) => `<i class="st${n >= k ? ' on' : ''}">★</i>`).join('');

// ---------- barra fija: Princesa, idioma y pantalla completa siempre a mano ----------
function paintBar() {
  const L = getLang(), pr = store.d.theme === 'princess', seg = (l: Lang, x: string, k: string) => `<button class="sg${L === l ? ' on' : ''}" data-act="lang" data-l="${l}" aria-label="${l}">${x}<s style="background:${k}"></s></button>`;
  bar.innerHTML = `<button class="ib${pr ? ' on' : ''}" data-act="theme" aria-label="${esc(t(pr ? 'normal' : 'princess'))}" title="${esc(t(pr ? 'normal' : 'princess'))}">👑</button><span class="seg">${seg('es', 'ES', '#e53935')}${seg('en', 'EN', '#43a047')}${seg('both', '🔁', '#fdd835')}</span><button class="ib" data-act="full" aria-label="${esc(t('fullscreen'))}" title="${esc(t('fullscreen'))}">${isFull() ? '🗗' : '⛶'}</button>`;
}
actions(bar, {
  lang: (d) => setLang(d.l as Lang), theme: () => setTheme(store.d.theme === 'princess' ? 'normal' : 'princess'),
  full: () => { if (!toggleFull()) toast(th('fsIos'), 5000); },
});
bar.addEventListener('click', () => (document.activeElement as HTMLElement | null)?.blur());
document.addEventListener('fullscreenchange', paintBar); document.addEventListener('webkitfullscreenchange', paintBar);

async function setTheme(x: Theme) {
  store.set('theme', x); setPrincess(x === 'princess'); document.body.classList.toggle('princess', x === 'princess'); $('meta[name=theme-color]').setAttribute('content', x === 'princess' ? '#7a3b7d' : '#1f3324');
  paintBar(); if (screen !== 'game') render(); try { await loadTheme(x); } catch { toast('⚠️'); } game?.refresh(); repaintOv?.(); if (game) music(x);
}
onLang(() => { paintBar(); if (screen !== 'game') render(); game?.refresh(); repaintOv?.(); toast(getLang() === 'es' ? '🇦🇷 Español' : getLang() === 'en' ? '🇬🇧 English' : '🔁 Español + English', 1200); });

// ---------- pantallas ----------
function show(s: Screen) { screen = s; if (s !== 'game') { closeOv(); game?.destroy(); game = null; music('menu'); } document.body.dataset.screen = s; render(true); }
const head = (k: Key, back: Screen | 'hub' = 'title') => `<header class="hd"><button class="btn ghost" data-act="go" data-s="${back}">← ${esc(t('back'))}</button><h1>${esc(t(k))}</h1></header>`;
function render(focus = false) {
  const keep = !focus && document.activeElement instanceof HTMLElement ? $$('button,a,input', app).indexOf(document.activeElement) : -1, top = app.scrollTop;
  const V: Record<Screen, () => string> = {
    title: () => `<div class="title"><div class="crew">${['boina', 'buzo', 'artificiero', 'conductor'].map((r) => img(skin(r as 'boina'))).join('')}</div><h1 class="logo">${esc(t('title'))}</h1><p class="tag">${th('tagline')}</p>
      <button class="btn primary big" data-act="play">▶ ${esc(t('play'))}</button>
      <button class="btn theme" data-act="theme">👑 ${esc(t(store.d.theme === 'princess' ? 'normal' : 'princess'))}</button>
      <div class="row"><button class="btn" data-act="go" data-s="rewards">🏅 ${esc(t('rewards'))} <b class="cnt">${store.stars}</b></button><button class="btn" data-act="go" data-s="help">❔ ${esc(t('help'))}</button><button class="btn" data-act="go" data-s="credits">ℹ️ ${esc(t('credits'))}</button>${HUB ? `<button class="btn" data-act="hub">🏠 ${esc(t('allGames'))}</button>` : ''}</div>
      <p class="foot">${swReady ? `<span class="okoff">✅ ${esc(t('offlineOk'))}</span>` : ''}<a class="don" href="${DONATE}" target="_blank" rel="noopener">☕ ${esc(t('donate'))}</a></p></div>`,
    players: () => { const P = names(); return `${head('who')}<div class="body"><div class="players">${P.map((p, i) => `<div class="pl"><button class="av" data-act="face" data-i="${i}" aria-label="${esc(t('changeFace'))}">${img(p.av)}</button><input data-i="${i}" maxlength="12" value="${esc(store.d.players[i].name)}" placeholder="${esc(t('player', i + 1))}" aria-label="${esc(t('name'))}" autocomplete="off">${P.length > 1 ? `<button class="ib" data-act="del" data-i="${i}" aria-label="${esc(t('remove'))}">✕</button>` : ''}</div>`).join('')}${P.length < 8 ? `<button class="btn add" data-act="add">＋ ${esc(t('addPlayer'))}</button>` : ''}</div>
      ${P.length > 1 ? `<h2>${th('mode')}</h2><div class="opts">${(['mission', 'spec'] as const).map((m) => `<button class="opt${store.d.mode === m ? ' on' : ''}" data-act="mode" data-m="${m}"><b>${m === 'mission' ? '🔁' : '🤝'} ${esc(t(m === 'mission' ? 'modeMission' : 'modeSpec'))}</b><small>${th(m === 'mission' ? 'modeMissionD' : 'modeSpecD')}</small></button>`).join('')}</div>` : ''}
      <h2>${th('diff')}</h2><div class="opts three">${DIFFS.map(([d, e, k, x]) => `<button class="opt${store.d.diff === d ? ' on' : ''}" data-act="diff" data-d="${d}"><b>${e} ${esc(t(k))}</b><small>${th(x)}</small></button>`).join('')}</div>
      <div class="cta"><button class="btn primary big" data-act="go" data-s="missions">${esc(t('next'))} →</button></div></div>`; },
    missions: () => { const P = names(); return `${head('missions', 'players')}<div class="body">${P.length > 1 ? `<div class="score">${P.map((p, i) => `<span>${img(p.av)}<b>${esc(p.name)}</b> ${totals[i] ?? 0}</span>`).join('')}</div>` : ''}<div class="mis">${MISSIONS.map((m, i) => { const b = store.d.best[m.id], o = open(i); return `<button class="mc${o ? '' : ' lock'}${i === mission && o ? ' primary' : ''}" data-act="mission" data-i="${i}"><span class="n">${o ? i + 1 : '🔒'}</span><span class="mt"><b>${esc(t(m.id as Key))}</b><small>${o ? m.roles.map((r) => img(skin(r))).join('') : esc(t('locked'))}</small></span><span class="ms">${b ? `<span class="sts">${stars(b.stars)}</span><small>${b.ghost ? '👻' : ''}${b.gems ? '💎' : ''} ${b.points} ${esc(t('pts'))}</small>` : ''}</span></button>`; }).join('')}</div></div>`; },
    brief: () => { const m = MISSIONS[mission], P = names(); return `${head(m.id as Key, 'missions')}<div class="body brief">${P.length > 1 && store.d.mode === 'mission' ? `<p class="turnp">${img(P[turn].av)} <b>${esc(t('turnOf', P[turn].name))}</b></p>` : ''}<p class="lead">${th((m.id + 'd') as Key)}</p>
      <h2>${th('objectives')}</h2><ul class="obs">${[...(m.map.join('').includes('!') ? [`🎯 ${th('oArtifact')}`] : []), ...(m.allies ?? []).map((a) => `🔓 ${th('oRescue', t(a as Key))}`), `🚩 ${th(m.vehicleExit ? 'oCar' : 'oExit')}`].map((x) => `<li>${x}</li>`).join('')}</ul>
      <h2>${th('squad')}</h2><div class="team">${m.roles.map((r, i) => `<div>${img(skin(r))}<span><b>${i + 1} · ${esc(t(r))}</b><small>${th((r + 'D') as Key)}</small></span></div>`).join('')}</div>
      <h2>${th('medals')}</h2><ul class="obs two"><li>★ ${th('st1')}</li><li>★ ${th('st2')}</li><li>★ ${th('st3', mmss(parFor(mission, store.d.diff)))}</li><li>👻 ${th('md1')}</li><li>💎 ${th('md2')}</li></ul>
      <div class="cta"><button class="btn primary big" data-act="start">▶ ${esc(t('start'))}</button></div></div>`; },
    rewards: () => `${head('rwTitle')}<div class="body"><p class="lead">${th('rwHint')} <b class="cnt">★ ${store.stars} / 25</b></p><div class="rws">${REWARDS.map((r) => { const u = unlocked(r.id), on = using(r.id); return `<button class="rw${u ? '' : ' lock'}${on ? ' on' : ''}" data-act="use" data-id="${r.id}">${r.id === 'crown' ? '<img src="/assets/ui/medal8.png" alt="" class="md">' : r.id === 'fast' ? '<span class="emo">⚡</span>' : img(r.face)}<b>${esc(t(r.key))}</b><small>${u ? (r.id === 'crown' ? '🏆' : esc(t(on ? 'rwOn' : 'rwOff'))) : '🔒 ' + esc(t('rwNeed', r.need - store.stars))}</small></button>`; }).join('')}</div></div>`,
    help: () => `${head('help')}<div class="body"><ul class="help"><li><i class="cel g"></i><i class="cel y"></i><i class="cel r"></i>${th('h2')}</li><li>👆 ${th('h1')}</li><li>🌿 ${th('h3')}</li><li>${img('boina')} ${th('h4')}</li><li>⌨️ ${th('h5')}</li><li>📺 ${th('h6')}</li></ul></div>`,
    credits: () => `${head('credits')}<div class="body"><p class="lead">${th('crBy')}</p><p>${th('crArt')}</p><div class="row"><a class="btn" href="${DONATE}" target="_blank" rel="noopener">☕ ${esc(t('donate'))}</a><button class="btn" data-act="hub">🏠 ${esc(t('allGames'))}</button></div></div>`,
    game: () => '',
  };
  app.innerHTML = V[screen](); app.scrollTop = focus ? 0 : top; host.classList.toggle('show', screen === 'game'); app.classList.toggle('hide', screen === 'game');
  if (focus) ($('.primary', app) ?? $('button', app))?.focus({ preventScroll: true }); else if (keep >= 0) $$('button,a,input', app)[keep]?.focus({ preventScroll: true });
}
actions(app, {
  go: (d) => show(d.s as Screen), play: () => { const k = MISSIONS.findIndex((m) => !store.d.best[m.id]); mission = k < 0 ? 0 : k; show('players'); }, theme: () => void setTheme(store.d.theme === 'princess' ? 'normal' : 'princess'), hub: () => { location.href = langUrl(HUB_URL); },
  add: () => { const used = store.d.players.map((p) => p.av); store.d.players.push({ name: '', av: FACES.find((f) => !used.includes(f)) ?? 'boina' }); store.save(); render(); $$('.pl input', app).pop()?.focus(); },
  del: (d) => { store.d.players.splice(+d.i!, 1); totals.splice(+d.i!, 1); store.save(); render(); },
  face: (d) => { const p = store.d.players[+d.i!]; p.av = FACES[(FACES.indexOf(p.av) + 1) % FACES.length]; store.save(); render(); },
  mode: (d) => { store.set('mode', d.m as 'mission' | 'spec'); render(); }, diff: (d) => { store.set('diff', d.d as Difficulty); render(); },
  mission: (d) => { if (!open(+d.i!)) { sfx('deny'); toast('🔒 ' + th('locked')); return; } mission = +d.i!; turn = 0; round = []; show('brief'); }, start: () => void start(),
  use: (d) => { if (!unlocked(d.id!) || d.id === 'crown') { sfx('deny'); return; } store.set('use', store.d.use.includes(d.id!) ? store.d.use.filter((x) => x !== d.id) : [...store.d.use, d.id!]); sfx('select'); render(); },
});
app.addEventListener('input', (e) => { const i = e.target as HTMLInputElement; if (i.dataset.i) { store.d.players[+i.dataset.i].name = i.value.trim().slice(0, 12); store.save(); } });

// ---------- partida ----------
async function start() {
  try { await loadTheme(store.d.theme); } catch { toast('⚠️ assets'); return; }
  game?.destroy(); show('game'); music(store.d.theme); voice('go'); (document.activeElement as HTMLElement | null)?.blur();
  game = new Game(host, { mission, diff: store.d.diff, players: names(), player: turn, mode: names().length > 1 ? store.d.mode : 'mission', onEnd: end, onPause: pause });
  if (import.meta.env.DEV || location.hash === '#test') (window as unknown as { __game: Game }).__game = game;
}
function openOv(paint: () => string) { repaintOv = () => { const i = $$('button', ov).indexOf(document.activeElement as HTMLElement); ov.innerHTML = paint(); (i >= 0 ? $$('button', ov)[i] : $('.primary', ov))?.focus(); }; ov.className = 'ov show'; repaintOv(); }
function closeOv() { ov.className = 'ov'; ov.innerHTML = ''; repaintOv = null; }
function pause() {
  if (!game || game.ended || ov.classList.contains('show') || game.overlayTurn) return; game.setPaused(true); sfx('back');
  openOv(() => `<div class="panel small"><h2>⏸ ${esc(t('pause'))}</h2><button class="btn primary" data-act="resume">▶ ${esc(t('resume'))}</button><button class="btn" data-act="restart">↺ ${esc(t('restart'))}</button><div class="row"><button class="btn${store.d.music ? ' on' : ''}" data-act="music">🎵 ${esc(t('music'))}</button><button class="btn${store.d.sfx ? ' on' : ''}" data-act="sfx">🔊 ${esc(t('sfx'))}</button></div><button class="btn ghost" data-act="quit">🚪 ${esc(t('quit'))}</button></div>`);
}
function end(r: Result) {
  const id = MISSIONS[mission].id, P = names(), multi = P.length > 1, per = multi && store.d.mode === 'mission', before = store.stars; let record = false;
  if (r.won) {
    const b = store.d.best[id]; record = !!b && r.points > b.points;
    store.d.best[id] = { stars: Math.max(b?.stars ?? 0, r.stars), ghost: r.ghost || !!b?.ghost, gems: r.gems === r.gemsAll || !!b?.gems, points: Math.max(b?.points ?? 0, r.points), time: Math.min(b?.time ?? 1e9, r.time) }; store.save();
  }
  if (per) { round.push({ i: turn, r }); totals[turn] = (totals[turn] ?? 0) + r.points; }
  else if (multi && r.won) { const sum = r.contrib.reduce((a, b) => a + b, 0); P.forEach((_, i) => { totals[i] = (totals[i] ?? 0) + Math.round(sum ? (r.points * (r.contrib[i] ?? 0)) / sum : r.points / P.length); }); }
  const news = REWARDS.filter((w) => before < w.need && store.stars >= w.need); if (news.length) { sfx('unlock'); store.d.use = [...new Set([...store.d.use, ...news.map((n) => n.id).filter((n) => n !== 'crown')])]; store.save(); }
  if (record) voice('new_highscore'); if (r.won) for (let i = 0; i < r.stars; i++) window.setTimeout(() => sfx('star'), 350 + i * 280);
  const more = per && turn < P.length - 1, li = (ok: boolean, x: string) => `<li class="${ok ? 'ok' : 'no'}">${x}</li>`;
  openOv(() => `<div class="panel">${per ? `<p class="turnp">${img(P[turn].av)} <b>${esc(P[turn].name)}</b></p>` : ''}<h2>${esc(t(r.won ? 'win' : 'fail'))}</h2>${r.won ? `<div class="bigst">${stars(r.stars)}</div><ul class="obs two">${li(true, '★ ' + th('st1'))}${li(r.alerts === 0, '★ ' + th('st2'))}${li(r.time <= r.par, '★ ' + th('st3', mmss(r.par)) + ` (${mmss(r.time)})`)}${li(r.ghost, '👻 ' + th('md1'))}${li(r.gems === r.gemsAll, `💎 ${th('md2')} (${r.gems}/${r.gemsAll})`)}</ul><p class="pt">${r.points} <small>${esc(t('pts'))}</small> ${record ? `<em>${esc(t('newRecord'))}</em>` : ''}</p>` : `<p class="lead">${th(per ? 'failP' : 'failD')}</p>`}
    ${multi && !per && r.won ? `<h3>${esc(t('teamwork'))}</h3><div class="score">${P.map((p, i) => `<span>${img(p.av)}<b>${esc(p.name)}</b> ${r.contrib[i] ?? 0}</span>`).join('')}</div>` : ''}
    ${news.map((n) => `<p class="new">🎁 ${esc(t('unlocked'))} <b>${esc(t(n.key))}</b></p>`).join('')}
    <div class="row">${more ? `<button class="btn primary" data-act="nextp">${esc(t('nextPlayer', P[turn + 1].name))} →</button>` : per ? `<button class="btn primary" data-act="podium">🏆 ${esc(t('podium'))}</button>` : r.won && mission < MISSIONS.length - 1 ? `<button class="btn primary" data-act="nextm">${esc(t('nextMission'))} →</button>` : r.won ? `<button class="btn primary" data-act="allm">🏆 ${esc(t('allDone'))}</button>` : ''}${per ? '' : `<button class="btn${r.won ? '' : ' primary'}" data-act="restart">↺ ${esc(t('retry'))}</button>`}<button class="btn ghost" data-act="quit">${esc(t('toMissions'))}</button></div></div>`);
}
function podium() {
  const P = names(), o = round.slice().sort((a, b) => b.r.points - a.r.points); voice('congratulations'); sfx('win');
  openOv(() => `<div class="panel"><h2>🏆 ${esc(t('podium'))}</h2><ol class="pod">${o.map((x, k) => `<li>${k < 3 ? `<img class="md" src="/assets/ui/medal${[4, 3, 2][k]}.png" alt="">` : `<b>${k + 1}</b>`}${img(P[x.i].av)}<b>${esc(P[x.i].name)}</b><span>${x.r.won ? stars(x.r.stars) : '—'}</span><span class="pt">${x.r.points}</span></li>`).join('')}</ol><div class="row">${mission < MISSIONS.length - 1 && open(mission + 1) ? `<button class="btn primary" data-act="nextm">${esc(t('nextMission'))} →</button>` : ''}<button class="btn" data-act="again">↺ ${esc(t('retry'))}</button><button class="btn ghost" data-act="quit">${esc(t('toMissions'))}</button></div></div>`);
}
actions(ov, {
  resume: () => { closeOv(); game?.setPaused(false); }, restart: () => { closeOv(); game?.restart(); },
  music: () => { store.set('music', !store.d.music); refreshMusic(); repaintOv?.(); }, sfx: () => { store.set('sfx', !store.d.sfx); repaintOv?.(); },
  quit: () => { duck(false); show('missions'); }, nextp: () => { turn++; show('brief'); }, podium, again: () => { turn = 0; round = []; show('brief'); },
  nextm: () => { mission++; turn = 0; round = []; show('brief'); }, allm: () => show('rewards'),
});

// ---------- teclado, control remoto y joystick ----------
window.addEventListener('keydown', (e) => {
  unlock(); const c = e.keyCode; if (c === 403 || c === 404 || c === 405) { e.preventDefault(); document.body.classList.add('tv'); setLang(c === 403 ? 'es' : c === 404 ? 'en' : 'both'); return; }
  const typing = e.target instanceof HTMLInputElement; if (!typing && !e.repeat && e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.metaKey) { if (canFull()) toggleFull(); return; } if (e.ctrlKey || e.metaKey || e.altKey) return;
  const layer = game?.overlayTurn ?? (ov.classList.contains('show') ? ov : null); if (screen === 'game' && game && !layer) { if (bar.contains(document.activeElement)) (document.activeElement as HTMLElement).blur(); if (game.key(e, true)) e.preventDefault(); return; }
  const d = KEY.dir(e); if (d && !(typing && d[0])) { e.preventDefault(); moveFocus(layer ?? document, d[0], d[1]); return; }
  if (KEY.back(e)) { e.preventDefault(); if (layer === ov && $('[data-act=resume]', ov)) { closeOv(); game?.setPaused(false); } else if (!layer) { const b = $('.hd [data-act=go]', app); if (b) b.click(); else if (HUB) location.href = langUrl(HUB_URL); } return; }
  const n = KEY.digit(e); if (!typing && screen === 'missions' && n >= 1 && n <= MISSIONS.length) $$('.mc', app)[n - 1].click(); if (typing && e.key === 'Enter') moveFocus(app, 0, 1);
});
window.addEventListener('keyup', (e) => { if (screen === 'game' && game && !ov.classList.contains('show')) game.key(e, false); });
window.addEventListener('blur', () => pause()); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }); window.addEventListener('pointerdown', unlock);
let padPrev: boolean[] = []; let padT = 0;
function pollPad(now: number) {
  requestAnimationFrame(pollPad); const g = navigator.getGamepads ? Array.from(navigator.getGamepads()).find(Boolean) : null; if (!g) return;
  const b = g.buttons.map((x) => x.pressed), ax = g.axes, dirs: [string, boolean][] = [['ArrowUp', b[12] || ax[1] < -0.5], ['ArrowDown', b[13] || ax[1] > 0.5], ['ArrowLeft', b[14] || ax[0] < -0.5], ['ArrowRight', b[15] || ax[0] > 0.5]];
  const cur = [...dirs.map((x) => !!x[1]), b[0], b[1], b[2], b[3], b[4] || b[5], b[9], b[8]], K = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'Escape', '5', '6', 'Tab', 'p', '7'];
  cur.forEach((v, i) => { if (v && (!padPrev[i] || (i < 4 && screen !== 'game' && now - padT > 220))) { padT = now; const el = document.activeElement as HTMLElement | null; const ev = new KeyboardEvent('keydown', { key: K[i], bubbles: true }); if (K[i] === 'Enter' && el && el.matches('button,a')) el.click(); else window.dispatchEvent(ev); } else if (!v && padPrev[i]) window.dispatchEvent(new KeyboardEvent('keyup', { key: K[i] })); }); padPrev = cur;
}
requestAnimationFrame(pollPad);

// ---------- arranque ----------
if (HUB && !matchMedia('(pointer:coarse)').matches) document.body.classList.add('tv');
setPrincess(store.d.theme === 'princess'); document.body.classList.toggle('princess', store.d.theme === 'princess'); paintBar(); show('title'); void loadTheme(store.d.theme);
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register('/sw.js').catch(() => {}); navigator.serviceWorker.ready.then(() => { swReady = true; if (screen === 'title') render(); }).catch(() => {});
}

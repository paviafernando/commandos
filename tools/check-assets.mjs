// Verifica el build: que existan todos los assets usados, que nada dependa de otros sitios y que se respeten las reglas de arte y voz.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
const err = []; const need = (p) => { const f = join('dist', p); if (!existsSync(f) || !statSync(f).size) err.push('falta ' + p); };
const src = readFileSync('src/assets.ts', 'utf8'); const list = (n) => [...src.match(new RegExp(`${n} = \\[([^\\]]+)\\]`))[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
for (const th of ['normal', 'princess']) { for (const c of list('CHARS')) { need(`assets/${th}/chars/${c}.png`); need(`assets/${th}/faces/${c}.png`); } for (const c of list('TILES')) need(`assets/${th}/tiles/${c}.png`); for (const c of list('PROPS')) need(`assets/${th}/props/${c}.png`); }
for (const c of list('FX')) need(`assets/fx/${c}.png`);
for (const c of list('ISO')) need(`assets/normal/iso/${c}.webp`);
const audio = readFileSync('src/audio.ts', 'utf8'); for (const m of audio.match(/SFX = \[([^\]]+)\]/)[1].matchAll(/'([^']+)'/g)) need(`assets/audio/sfx/${m[1]}.mp3`); for (const m of ['menu', 'normal', 'princess']) need(`assets/audio/music/${m}.mp3`);
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
for (const f of walk('src')) { const t = readFileSync(f, 'utf8'); for (const v of t.matchAll(/voice\('([^']+)'\)/g)) for (const w of ['m', 'f']) need(`assets/audio/voice/${w}_${v[1]}.mp3`); if (/speechSynthesis|SpeechSynthesis/.test(t)) err.push(`${f}: usa voz robótica`); const g = t.match(/\.(fillRect|strokeRect|arc|ellipse|lineTo|fill|stroke|fillText)\(/); if (g && !/Array|Float64|ownerAt/.test(t.slice(g.index - 24, g.index))) err.push(`${f}: dibuja con ${g[1]}()`); }
for (const f of walk('dist').filter((x) => /\.(js|css|html|webmanifest)$/.test(x))) for (const m of readFileSync(f, 'utf8').matchAll(/(?:src|href|url|fetch|import)\s*[=(]\s*["'`]?(https?:\/\/[^"'`)\s]+)/g)) if (!/mercadopago\.com|pf-juegos\.vercel\.app/.test(m[1])) err.push(`${f}: depende de ${m[1]}`);
const css = walk('dist').filter((x) => x.endsWith('.css')).map((f) => readFileSync(f, 'utf8')).join(''); for (const m of css.matchAll(/url\(["']?(\/[^"')]+)/g)) need(m[1]);
const sw = readFileSync('dist/sw.js', 'utf8'); const files = JSON.parse(sw.match(/FILES = (\[.*?\]);/s)[1]); for (const f of files) if (f !== '/') need(f);
if (err.length) { console.error('✗ ' + err.join('\n✗ ')); process.exit(1); }
console.log(`✓ ${files.length} archivos guardados para jugar sin internet, sin dependencias externas ni assets rotos`);

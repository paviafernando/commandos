import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { type Plugin, defineConfig } from 'vite';

/** Escribe sw.js con la lista completa de archivos: el juego entero queda guardado para jugar sin internet. */
function offline(): Plugin {
  let out = 'dist';
  return {
    name: 'pf-offline', apply: 'build', configResolved(c) { out = c.build.outDir; },
    closeBundle() {
      const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
      const files = walk(out).filter((f) => !/(sw\.js|\.map|\.txt)$/.test(f)).sort(), h = createHash('sha1'); files.forEach((f) => h.update(f).update(readFileSync(f)));
      const list = ['/', ...files.map((f) => '/' + relative(out, f).replace(/\\/g, '/')).filter((f) => f !== '/index.html')];
      writeFileSync(join(out, 'sw.js'), readFileSync('src/sw.template.js', 'utf8').replace('__VERSION__', h.digest('hex').slice(0, 10)).replace('__FILES__', JSON.stringify(list)));
    },
  };
}
export default defineConfig({ plugins: [offline()], build: { target: 'es2017', cssTarget: 'chrome64', assetsDir: 'js', assetsInlineLimit: 0, modulePreload: { polyfill: false } }, test: { testTimeout: 120000 } } as Parameters<typeof defineConfig>[0]);

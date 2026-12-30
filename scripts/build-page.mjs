// Packs the whole game into ONE html file (site/page/index.html), for a private playable page.
// Such a page cannot reach the feedback form, so the feedback button is left out.
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';

const OUT = 'site/page';
const built = new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--base=./', '--outDir', OUT, '--emptyOutDir'],
  { stdio: 'inherit', env: { ...process.env, VITE_NO_FEEDBACK: '1', VITE_CHANNEL: 'CRAZY ONE-SHOT', VITE_BUILT: built } });
const js = readdirSync(`${OUT}/assets`).filter((f) => f.endsWith('.js'));
if (js.length !== 1) throw new Error('expected one script, got ' + js.join(', '));
const code = readFileSync(`${OUT}/assets/${js[0]}`, 'utf8').replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const about = 'A desktop browser game played with keyboard and mouse: a pixel-art, top-down action roguelike. Thrown out of a casino, you climb back up floor by floor, fight odd guests and bosses, and play full-screen slot machines to build your guns.';
const html = readFileSync(`${OUT}/index.html`, 'utf8')
  .replace(/\s*<script type="module"[^>]*><\/script>/, '')
  .replace('</title>', `</title>\n    <meta name="claude:search" content="${about}" />`)
  .replace('</body>', () => `  <script type="module">${code}</script>\n  </body>`);
writeFileSync(`${OUT}/index.html`, html);
rmSync(`${OUT}/assets`, { recursive: true });
console.log(`${OUT}/index.html ready (${(html.length / 1e6).toFixed(1)} MB)`);

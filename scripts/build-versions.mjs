// Adds the frozen versions listed in versions.json to the built site, each in its own folder
// (dist/v1, dist/v2, ...), plus a page that lists them (dist/versions/).
// Run after `npm run build`.  Finished builds are kept in .version-cache so each is only built once.
import { execSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const SITE = '/loot-loot-spinn/';
const root = resolve('.');
const { versions } = JSON.parse(readFileSync('versions.json', 'utf8'));
if (!existsSync('dist/index.html')) { console.error('Run "npm run build" first.'); process.exit(1); }
const run = (cmd, cwd) => execSync(cmd, { cwd, stdio: 'inherit' });

for (const v of versions) {
  if (!/^[a-z0-9-]+$/.test(v.id) || !/^[0-9a-f]{7,40}$/.test(v.commit)) throw new Error(`Bad entry in versions.json: ${JSON.stringify(v)}`);
  const cache = join(root, '.version-cache', `${v.id}-${v.commit}`);
  if (!existsSync(join(cache, 'index.html'))) {
    const work = join(tmpdir(), `lls-build-${v.id}-${process.pid}`);
    console.log(`Building ${v.id} from ${v.commit}...`);
    run(`git worktree add --detach "${work}" ${v.commit}`, root);
    try {
      run('npm ci --no-audit --no-fund', work);
      run(`npx vite build --base=${SITE}${v.id}/`, work);
      rmSync(cache, { recursive: true, force: true });
      mkdirSync(cache, { recursive: true });
      cpSync(join(work, 'dist'), cache, { recursive: true });
    } finally {
      try { run(`git worktree remove --force "${work}"`, root); } catch { /* cleaned up next time */ }
    }
  }
  rmSync(join('dist', v.id), { recursive: true, force: true });
  cpSync(cache, join('dist', v.id), { recursive: true });
  console.log(`${v.id} ready at ${SITE}${v.id}/`);
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const card = (href, tag, name, notes) => `<a class="card" href="${href}"><span class="tag">${esc(tag)}</span><b>${esc(name)}</b><p>${esc(notes)}</p></a>`;
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>LOOT LOOT SPINN - versions</title>
<style>
body{margin:0;background:#0a0710;color:#e8dcff;font-family:"Courier New",monospace;padding:40px 20px}
main{max-width:720px;margin:0 auto}
h1{color:#ffd23f;letter-spacing:2px;margin:0 0 6px}
.sub{color:#a898c8;margin:0 0 28px}
.card{display:block;border:2px solid #4a3a6a;padding:16px 18px;margin:0 0 14px;color:inherit;text-decoration:none;background:#140e20}
.card:hover,.card:focus{border-color:#2ee6d6;outline:none}
.card.latest{border-color:#ffd23f}
.card b{font-size:19px;color:#fff}
.card p{margin:8px 0 0;color:#c8b8e0;line-height:1.45}
.tag{float:right;color:#2ee6d6}
</style></head><body><main>
<h1>LOOT LOOT SPINN</h1>
<p class="sub">Pick a version to play. Frozen versions never change.</p>
${card(SITE, 'always the newest', 'Latest', 'Whatever was published most recently. This link changes every time the game is updated.').replace('class="card"', 'class="card latest"')}
${versions.map((v) => card(`${SITE}${v.id}/`, `${v.id} - ${v.date}`, v.name, v.notes)).join('\n')}
</main></body></html>
`;
mkdirSync('dist/versions', { recursive: true });
writeFileSync('dist/versions/index.html', html);
console.log(`Versions page ready at ${SITE}versions/`);

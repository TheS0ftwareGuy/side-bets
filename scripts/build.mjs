// Builds the static site into dist/: one JS bundle, one stylesheet, fonts, icons and the HTML shell.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, rmSync, copyFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = f => readFileSync(join(root, 'src', f), 'utf8');
const out = join(root, 'dist');
const short = s => createHash('sha256').update(s).digest('hex').slice(0, 10);

const site = (process.env.SITE_URL || 'https://thes0ftwareguy.github.io/side-bets/').replace(/\/?$/, '/');
const supaUrl = (src('config.js').match(/SUPA_URL = '([^']+)'/) || [])[1] || '';

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'assets', 'fonts'), { recursive: true });

// fonts, self-hosted so the page makes no third-party requests
const fontDir = join(root, 'node_modules', '@fontsource-variable', 'plus-jakarta-sans', 'files');
copyFileSync(join(fontDir, 'plus-jakarta-sans-latin-wght-normal.woff2'), join(out, 'assets', 'fonts', 'jakarta-latin.woff2'));
copyFileSync(join(fontDir, 'plus-jakarta-sans-latin-ext-wght-normal.woff2'), join(out, 'assets', 'fonts', 'jakarta-latin-ext.woff2'));

// styles
const css = src('shell.css') + '\n' + src('visuals.css') + '\n' + src('web.css');
const cssName = `app-${short(css)}.css`;
writeFileSync(join(out, 'assets', cssName), css);

// app: the source files share one scope, in this order
const order = ['visuals.js', 'config.js', 'core.js', 'cloud.js', 'views.js', 'guide.js', 'rl.js', 'rlrank.js', 'rlui.js', 'pool.js', 'footy.js', 'vinnie.js', 'footyui.js', 'survivor.js', 'rlrankui.js', 'gate.js', 'group.js'];
const entry = "import { createClient } from '@supabase/supabase-js';\n" + order.map(f => `// ===== ${f} =====\n${src(f)}`).join('\n') + "\nif (/^(localhost|127\\.0\\.0\\.1)$/.test(location.hostname)) Object.assign(window, { S, act, supa, setAvatar, signOut, P, stats, schedule, bump, render, rlState, rlCheck, rlUpcoming, RL, whenWord, greeting, needs, pool, poolNet, mstatus: status, result, poolCap, playAs, openCreate, isGlobal, fxM, fxState, fxLive, fxResult, fxStats, fxRoom, fxBank, fxOutcome, fxFit, fxClock, fxList, fxInGroup, fxOnChange, fxSimSkip, vMood, vGameMood, vPop, fxBurst, vGal: m => vinnieSVG(m, 190), svState, svRuns, svPersist, svAuto, svSurvived, svCanStart, fxMyPred, fxExactHits, fxTeamRecords, rkTeams, rkCtx, rkTeam, rkForm, rkNow, rkRingTier, rkRoom, rkBankSince, rkPctsFrom, RK, RK_AT, memoReset: () => { memo = {}; } });\nboot();\n";
const res = await build({
  stdin: { contents: entry, resolveDir: root, sourcefile: 'side-bets.js', loader: 'js' },
  bundle: true, format: 'iife', target: ['es2020', 'safari15'], minify: true, legalComments: 'none',
  sourcemap: false, write: false, logLevel: 'warning', define: { 'process.env.NODE_ENV': '"production"' }
});
const js = res.outputFiles[0].text;
const jsName = `app-${short(js)}.js`;
writeFileSync(join(out, 'assets', jsName), js);

// theme script: runs before paint so dark/light never flashes; also refuses to run inside someone else's frame
const theme = `if(window.top!==window.self){document.documentElement.style.display='none';try{window.top.location=window.self.location}catch(e){}}try{var m=JSON.parse(localStorage.getItem("sb:mode")||'"auto"');if(m==="light"||m==="dark")document.documentElement.setAttribute("data-mode",m)}catch(e){}`;
const themeName = `theme-${short(theme)}.js`;
writeFileSync(join(out, 'assets', themeName), theme);

const supaHost = supaUrl.replace(/^https:\/\//, '');
const csp = [
  "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "font-src 'self'",
  `img-src 'self' data: blob: ${supaUrl}`, `connect-src 'self' ${supaUrl} wss://${supaHost}`,
  "manifest-src 'self'", "worker-src 'self'", "object-src 'none'", "base-uri 'none'", "form-action 'self'"
].join('; ');
const html = src('shell.html')
  .replace('%CSP%', csp).replaceAll('%SITE%', site)
  .replace('%FONT%', 'assets/fonts/jakarta-latin.woff2').replace('%THEME%', 'assets/' + themeName)
  .replace('%CSS%', 'assets/' + cssName).replace('%JS%', 'assets/' + jsName);
if (/%[A-Z]+%/.test(html)) throw new Error('unfilled placeholder in shell.html');
writeFileSync(join(out, 'index.html'), html);

// static files: icons, manifest, robots, and a 404 that sends people home
for (const f of ['icon.svg', 'favicon-32.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'og.png']) {
  const p = join(root, 'public', f); if (existsSync(p)) copyFileSync(p, join(out, f));
}
writeFileSync(join(out, 'manifest.webmanifest'), JSON.stringify({
  name: 'Side Bets', short_name: 'Side Bets', description: 'Private prediction markets for you and your friends.',
  start_url: './#markets', scope: './', display: 'standalone', background_color: '#0a0f1c', theme_color: '#0a0f1c',
  icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }, { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' }]
}, null, 2));
writeFileSync(join(out, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
writeFileSync(join(out, '404.html'), `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0; url=${site}"><title>Side Bets</title></head><body><p><a href="${site}">Go to Side Bets</a></p></body></html>`);
writeFileSync(join(out, '.nojekyll'), '');
console.log(`built dist/: ${jsName} ${(js.length / 1024).toFixed(0)} KB, ${cssName} ${(css.length / 1024).toFixed(0)} KB`);

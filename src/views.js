// ---------- small UI pieces ----------
function toast(msg, cls = '', html = '') {
  const el = document.createElement('div');
  el.className = 'toast ' + cls;
  if (html) el.innerHTML = html; else el.textContent = msg;
  $('#toasts').appendChild(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, cls ? 4200 : 3200);
}
function region(el, sig, html, after) {
  if (!el) return false;
  const h = hash(sig);
  if (el.dataset.sig === h) return false;
  el.dataset.sig = h; el.innerHTML = html;
  if (after) after(el);
  return true;
}
const counts = new Map();
function animateCounts(root) {
  for (const el of $$('[data-count]', root)) {
    const k = el.dataset.key || '', to = +el.dataset.count, fmt = el.dataset.fmt === 's' ? sgn : fmtC;
    const from = counts.has(k) ? counts.get(k) : 0;
    counts.set(k, to);
    if (SB.countUp && from !== to) SB.countUp(el, to, { from, dur: 900, fmt }); else el.textContent = fmt(to);
  }
}
const paint = r => { const min = +r.min || 0, max = +r.max || 100; r.style.setProperty('--pct', ((r.value - min) / (max - min) * 100) + '%'); };
const catChip = c => `<span class="cat" style="--tc:${CATS[c] || '#8a94a3'}"><i></i>${esc(c || 'Other')}</span>`;
const FLAME = '<svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1.5 4 6 6 6 11a6 6 0 0 1-12 0c0-3 1.6-4.8 3-6 0 2.5 1.2 4 3 4 0-4-1.5-5.5 0-9z" fill="#fff"/></svg>';
const SNOW = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7"/></svg>';
const BOLT = '<svg class="bolt" data-bolt viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 2L4 14h7l-1.5 8L20 9.5h-7z" fill="#ffd66b" stroke="#fff3cf" stroke-width="1" stroke-linejoin="round"/></svg>';
// 1,000 punchlines: every setup pairs with every kicker (40 x 25). Each day shows its own 50, in the same order for everyone.
const SETUPS = ['Talk is cheap.', 'Hot takes cool fast.', 'Confidence is free.', 'Vibes are not evidence.', 'Every take has a price.', 'The market has spoken.', 'Hope is not a strategy.', 'Your gut has opinions.', 'Bold call.', 'Big talk tonight.', 'Doubters welcome.', 'The odds just moved.', 'Nobody knows for sure.', 'History favours the brave.', 'Fortune is fickle.', 'The chart looks spicy.', 'Someone is overconfident.', 'Feelings are not facts.', 'The line is open.', 'Fresh odds on the board.', 'Calm down, prophet.', 'Nice prediction.', "That's a brave number.", 'Certainty is suspicious.', "Somebody's bluffing.", 'The vibes are shifting.', 'Gut feeling detected.', 'Long shots exist for a reason.', 'Even oracles miss.', 'The house is watching.', 'Zero percent is a strong claim.', 'A hundred percent? Really?', 'The underdog is hungry.', 'Favourites lose too.', "It's never a sure thing.", "Trust nobody's odds.", 'Somebody called it early.', 'The clock is ticking.', 'Settle day is coming.', 'Big moves only.'];
const KICKERS = ['Put coins on it.', 'Receipts last forever.', 'Prove it.', 'The ledger remembers.', "Someone's buying ice cream.", 'Lock it in.', 'Shake on it.', 'Name your price.', 'Make it official.', 'Stake something real.', 'The bank is watching.', "Monday's allowance won't save you.", 'Fortune favours the bold.', 'Bet small, gloat big.', 'Seal a forecast.', 'The chart never lies.', 'Loser buys dinner.', 'Winner gets bragging rights.', '{op} is sweating.', '{me} can smell blood.', "{op} won't like this.", 'Ask {op} for a counter.', 'Screenshot the slip.', 'Trash talk is free.', 'Bailouts available, shame included.'];
const PUNCH_PERM = (() => { const n = SETUPS.length * KICKERS.length, a = Array.from({ length: n }, (_, i) => i); let s = 20261203; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; })();
function todaysLines() {
  const d = new Date(), day = Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / DAY);
  const per = 50, rounds = PUNCH_PERM.length / per, start = (((day % rounds) + rounds) % rounds) * per;
  return PUNCH_PERM.slice(start, start + per);
}
function punchline(k) {
  const id = todaysLines()[((k % 50) + 50) % 50], s = SETUPS[Math.floor(id / KICKERS.length)], kk = KICKERS[id % KICKERS.length];
  const os = others(), o = os.includes(F.opp) ? F.opp : os[0];
  const opn = o ? pname(o) : '', men = P(S.me) ? pname(S.me) : '';
  const fill = (t, key, name, fb) => t.replace(new RegExp('^\\{' + key + '\\}'), name || fb.charAt(0).toUpperCase() + fb.slice(1)).replace(new RegExp('\\{' + key + '\\}', 'g'), name || fb);
  return s + ' ' + fill(fill(kk, 'op', opn, 'your friend'), 'me', men, 'somebody');
}
const punchIndex = () => Math.floor(Date.now() / 6000) % 50;
const TAUNTS = ["Say something you'll regret", 'Talk your talk', 'Enjoy buying me lunch', 'Cope, seethe, or bet more', 'Receipts go here', 'Tell them why they\'re wrong'];
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function curStreak(seq) { if (!seq.length) return 0; const w = seq[seq.length - 1].won; let c = 0; for (let i = seq.length - 1; i >= 0 && seq[i].won === w; i--) c++; return w ? c : -c; }
function rankTitle(u) {
  const s = stats(u), n = s.w + s.l;
  if (s.debt > 0) return 'In debt to the bank';
  if (isOracle(u)) return 'Oracle';
  if (!n) return s.ts.length ? 'Fresh blood' : 'Rookie';
  const wr = s.w / n;
  if (n >= 3 && wr >= 0.7) return 'Shark';
  if (s.realized <= -500) return 'Generous donor';
  return wr >= 0.5 ? 'Contender' : 'Underdog';
}
function stamp(text, color) {
  const el = document.createElement('div');
  el.className = 'stamp'; el.textContent = text; el.style.color = color || 'var(--yes)';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2000);
}
function coinBurst(from, n = 14) {
  if (reduced()) return;
  const pill = $('.pill.bal'); if (!pill) return;
  const t = pill.querySelector('.coin').getBoundingClientRect();
  const f = from && from.getBoundingClientRect ? from.getBoundingClientRect() : { left: innerWidth / 2 - 9, top: innerHeight * 0.45, width: 18, height: 18 };
  const fx = f.left + f.width / 2 - 9, fy = f.top + f.height / 2 - 9;
  for (let i = 0; i < n; i++) {
    const c = document.createElement('div'); c.className = 'flycoin'; c.style.left = fx + 'px'; c.style.top = fy + 'px';
    document.body.appendChild(c);
    const sx = (Math.random() - 0.5) * 220, sy = -60 - Math.random() * 140;
    const a = c.animate([{ transform: 'translate(0,0) scale(.4)', opacity: 0 }, { offset: 0.3, transform: `translate(${sx}px,${sy}px) scale(1.1)`, opacity: 1 }, { transform: `translate(${t.left - fx}px,${t.top - fy}px) scale(.55)`, opacity: 0.9 }], { duration: 850 + i * 45, easing: 'cubic-bezier(.5,0,.25,1)', fill: 'forwards' });
    a.onfinish = () => { c.remove(); if (i === n - 1) { pill.classList.remove('bump'); void pill.offsetWidth; pill.classList.add('bump'); } };
  }
}
function floatEmoji(btn, e) {
  if (reduced() || !btn) return;
  const r = btn.getBoundingClientRect();
  for (let i = 0; i < 5; i++) {
    const s = document.createElement('span'); s.className = 'floatemo'; s.textContent = e;
    s.style.left = (r.left + r.width / 2 - 11) + 'px'; s.style.top = (r.top - 6) + 'px';
    document.body.appendChild(s);
    const dx = (Math.random() - 0.5) * 70, dy = -70 - Math.random() * 60;
    s.animate([{ transform: 'translate(0,0) scale(.6)', opacity: 1 }, { transform: `translate(${dx}px,${dy}px) scale(${1.2 + Math.random() * 0.6}) rotate(${(Math.random() - 0.5) * 50}deg)`, opacity: 0 }], { duration: 800 + i * 90, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' }).onfinish = () => s.remove();
  }
}
const stChip = m => { const s = status(m); return `<span class="st ${s}">${ST_LABEL[s]}</span>`; };
const scopeChip = m => isPool(m) ? `<span class="scope g">${GLOBE(11)}Pool</span>` : isGlobal(m) ? `<span class="scope g">${GLOBE(11)}Everyone</span>` : `<span class="scope d">${SWORDS(11)}1v1</span>`;
const vsLine = m => { if (isGlobal(m)) { const ps = parties(m); return `<span class="vsline">${ps.slice(0, 4).map(u => avatar(u, 'sm')).join('')}<span>${ps.length > 1 ? ps.length + ' players in' : 'Open to everyone'}</span></span>`; } const ps = m.parties || []; return `<span class="vsline">${avatar(ps[0], 'sm')}${ps[1] ? avatar(ps[1], 'sm') : ''}<span>${esc(pname(ps[0]))} vs ${ps[1] ? esc(pname(ps[1])) : 'open challenge'}</span></span>`; };
const pct = v => Math.round(v ?? 0) + '%';
function chgHTML(m, oid) {
  const pp = prevProbs(m), c = curProbs(m)[oid];
  if (!pp || pp[oid] == null || c == null) return '';
  const d = Math.round(c - pp[oid]);
  if (!d) return '<div class="cchg muted">No change</div>';
  return `<div class="cchg ${d > 0 ? 'up' : 'dn'}">${d > 0 ? '▲' : '▼'} ${Math.abs(d)} since last move</div>`;
}
const GLYPH = {
  promoted: '<path d="M6 14l6-5 6 5M6 19l6-5 6 5M12 3.5l1.2 2.4 2.6.4-1.9 1.8.5 2.6L12 9.5l-2.4 1.2.5-2.6-1.9-1.8 2.6-.4z" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  diamond: '<path d="M7 4h10l3.5 5L12 20.5 3.5 9zM3.5 9h17M9.5 4 8 9l4 11.5M14.5 4 16 9l-4 11.5" stroke-width="1.9" stroke-linejoin="round"/>',
  vault: '<rect x="3.5" y="4" width="17" height="15" rx="2.5" stroke-width="2"/><circle cx="12" cy="11.5" r="3.6" stroke-width="2"/><path d="M12 8v1.2M12 13.8V15M8.4 11.5h1.2M14.4 11.5h1.2M6.5 19v2M17.5 19v2" stroke-width="2" stroke-linecap="round"/>',
  experts: '<path d="M9 18.5h6M10 21h4M12 3.2a5.6 5.6 0 0 0-3.4 10c.9.7 1.4 1.6 1.4 2.6h4c0-1 .5-1.9 1.4-2.6A5.6 5.6 0 0 0 12 3.2z" stroke-width="2" stroke-linejoin="round"/>',
  nostra: '<circle cx="12" cy="10.5" r="6.2" stroke-width="2"/><path d="M7.5 20h9M9 17.6l-1 2.4M15 17.6l1 2.4" stroke-width="2" stroke-linecap="round"/><path d="M9.6 8.2a3 3 0 0 1 2.6-1.6" stroke-width="1.8" stroke-linecap="round"/>',
  standing: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5.5a2.5 2.5 0 0 0 2.6 3.6M16 6h2.5a2.5 2.5 0 0 1-2.6 3.6M12 13v3.5M8.5 20h7l-1-3.5h-5z" stroke-width="2" stroke-linejoin="round"/>',
  shook: '<path d="M7 12.5l3.2 3.2L17 9" stroke-width="2.6"/>',
  first: '<path d="M10 8.5l2.5-1.5V17M9.5 17h6" stroke-width="2.4"/>',
  heater: '<path d="M12 5.5c1 3 4.2 4.6 4.2 8.2a4.2 4.2 0 0 1-8.4 0c0-2 1-3.2 2-4.2 0 2 1 3 2 3 0-3-1-4 .2-7z" fill="#fff" stroke="none"/>',
  called: '<circle cx="12" cy="12" r="5.8" stroke-width="2"/><circle cx="12" cy="12" r="2.1" fill="#fff" stroke="none"/>',
  dog: '<path d="M12 17V7M7.5 11.5L12 7l4.5 4.5" stroke-width="2.6"/>',
  whale: '<ellipse cx="12" cy="8.5" rx="5" ry="2" stroke-width="2"/><path d="M7 8.5v3c0 1.1 2.2 2 5 2s5-.9 5-2v-3M7 11.5v3c0 1.1 2.2 2 5 2s5-.9 5-2v-3" stroke-width="2"/>',
  degen: '<rect x="6.5" y="6.5" width="11" height="11" rx="2.8" stroke-width="2"/><circle cx="9.6" cy="9.6" r="1.3" fill="#fff" stroke="none"/><circle cx="12" cy="12" r="1.3" fill="#fff" stroke="none"/><circle cx="14.4" cy="14.4" r="1.3" fill="#fff" stroke="none"/>',
  maker: '<path d="M6 16.5l3.8-4.3 3.1 2.6L18 8" stroke-width="2.4"/>',
  haggler: '<path d="M6.5 9.5h10l-2.6-2.6M17.5 14.5h-10l2.6 2.6" stroke-width="2.2"/>',
  oracle: '<path d="M5 12s2.6-4.6 7-4.6 7 4.6 7 4.6-2.6 4.6-7 4.6S5 12 5 12z" stroke-width="2"/><circle cx="12" cy="12" r="2.1" fill="#fff" stroke="none"/>',
  good: '<path d="M8 6h8v12l-2-1.4-2 1.4-2-1.4L8 18z" stroke-width="2"/><path d="M10 11.6l1.5 1.5 2.6-3" stroke-width="2"/>',
  mouth: '<path d="M6 8h12v6.5h-6.5L8.4 17v-2.5H6z" stroke-width="2"/>',
  wolf: '<path d="M6 5.5l3.2 3.6h5.6L18 5.5v7.2l-2.6 3.6L12 18.6l-3.4-2.3L6 12.7z" stroke-width="2" stroke-linejoin="round"/><circle cx="10" cy="12" r="1.1" fill="#fff" stroke="none"/><circle cx="14" cy="12" r="1.1" fill="#fff" stroke="none"/>',
  bailout: '<circle cx="12" cy="12" r="6.2" stroke-width="2"/><circle cx="12" cy="12" r="2.6" stroke-width="2"/><path d="M7.6 7.6l2.6 2.6M16.4 7.6l-2.6 2.6M7.6 16.4l2.6-2.6M16.4 16.4l-2.6-2.6" stroke-width="2"/>'
};
function medal(k, on) {
  const g = 'mg-' + k + (on ? '1' : '0');
  return `<svg viewBox="0 0 72 72" aria-hidden="true"><defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${on ? '#ffd66b' : '#cfd5db'}"/><stop offset="1" stop-color="${on ? '#d38600' : '#8b949e'}"/></linearGradient></defs><path d="M23 3h10l7 20H30z" fill="${on ? '#e0245e' : '#9aa3ad'}"/><path d="M49 3H39l-7 20h10z" fill="${on ? '#3d6bff' : '#b6bdc5'}"/><circle cx="36" cy="44" r="24" fill="url(#${g})"/><circle cx="36" cy="44" r="18.5" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.5"/><path d="M18 38a19 19 0 0 1 28-13" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="3" stroke-linecap="round"/><g transform="translate(24 32)" fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round">${GLYPH[k] || ''}</g></svg>`;
}

// ---------- sheets ----------
let sheetClose = null;
function sheet(title, body, mount) {
  if (sheetClose) sheetClose();
  const s = document.createElement('div');
  s.className = 'scrim';
  s.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="sh"><h2>${esc(title)}</h2><button class="x" data-close aria-label="Close">×</button></div><div class="sb">${body}</div></div>`;
  document.body.appendChild(s);
  const prev = document.activeElement;
  const key = e => { if (e.key === 'Escape') close(); };
  const close = () => { s.remove(); document.removeEventListener('keydown', key); sheetClose = null; if (prev && prev.focus) prev.focus(); };
  document.addEventListener('keydown', key);
  s.addEventListener('click', e => { if (e.target === s || e.target.closest('[data-close]')) close(); });
  sheetClose = close;
  const b = s.querySelector('.sb');
  for (const r of $$('input[type=range]', b)) paint(r);
  if (mount) mount(b, close);
  setTimeout(() => { const f = s.querySelector('[autofocus],input:not([type=range]),textarea'); if (f) f.focus(); }, 60);
  return close;
}
function confirmSheet(title, msg, ok, fn, danger) {
  sheet(title, `<p style="margin:0">${esc(msg)}</p><div class="row2"><button class="btn" data-close>Cancel</button><button class="btn ${danger ? 'solid-no' : 'pri'}" id="cfOk">${esc(ok)}</button></div>`, (b, close) => {
    b.querySelector('#cfOk').onclick = async () => { close(); try { await fn(); } catch (e) { /* toast already shown */ } };
  });
}
function oddsEditor(m, probs) {
  return outs(m).map((o, i) => {
    const v = Math.round(probs?.[o.id] ?? 50), c = m.type === 'multi' ? OCOLORS[i % OCOLORS.length] : 'var(--yes)';
    return `<div class="fld"><div class="price"><span class="lbl">${m.type === 'multi' ? esc(o.label) : 'Chance of Yes'}</span><span class="pv num" data-pv="${esc(o.id)}" ${m.type === 'multi' ? 'style="font-size:22px"' : ''}>${v}<small>%</small></span></div><input type="range" min="0" max="100" step="1" value="${v}" data-o="${esc(o.id)}" style="--fill:${c}" aria-label="${esc(m.type === 'multi' ? o.label : 'Chance of Yes')}"></div>`;
  }).join('');
}
function wireOdds(root) {
  root.addEventListener('input', e => {
    const r = e.target.closest('input[type=range][data-o]'); if (!r) return;
    paint(r);
    const pv = root.querySelector(`[data-pv="${CSS.escape(r.dataset.o)}"]`);
    if (pv) pv.firstChild.textContent = r.value;
  });
}
const readOdds = root => Object.fromEntries($$('input[type=range][data-o]', root).map(r => [r.dataset.o, +r.value]));
const CRIT = [
  ['News report', 'Resolves Yes if a major news outlet reports it happened on or before the settle date. Otherwise No.'],
  ['Official result', 'Resolves Yes if the official source confirms it on or before the settle date. Otherwise No.'],
  ['We both agree', 'Resolves Yes if we both agree it happened by the settle date. If we can\'t agree, a neutral friend decides.'],
  ['Proof required', 'Resolves Yes only with photo or screenshot proof posted in the trash-talk thread before the settle date.']
];
const others = () => memo.os || (memo.os = Object.keys(S.players).filter(x => x !== S.me && !P(x).gone).sort((a, b) => (lastTouch(b) - lastTouch(a)) || pname(a).localeCompare(pname(b))));
// most recent bet between you and someone, so the people you play most come first
const lastTouch = u => { memo.lt = memo.lt || (() => { const o = {}; for (const t of Object.values(S.trades)) { if (!t) continue; const at = t.matchedAt || t.at || 0, x = t.yes === S.me ? t.no : t.no === S.me ? t.yes : null; if (x && at > (o[x] || 0)) o[x] = at; } return o; })(); return memo.lt[u] || 0; };

const whenFields = (k, date, time, min = true) => `<div class="row2 when"><div class="fld"><label for="${k}D">Settles by</label><input id="${k}D" type="date" class="inp" value="${esc(date || '')}"${min ? ` min="${localISO(now())}"` : ''}></div><div class="fld"><label for="${k}T">Time <span class="muted">(optional)</span></label><input id="${k}T" type="time" class="inp" value="${esc(time || '')}"></div></div><p class="note" style="margin:-6px 0 0">Leave the time empty to settle at the end of that day (11:59 PM). Times are in your time zone; your friend sees the same moment in theirs.</p>`;
function readWhen(b, k) {
  const s = mkSettle(b.querySelector('#' + k + 'D').value, b.querySelector('#' + k + 'T').value);
  if (!s) { toast('Pick a settle date.'); return null; }
  if (s.settleTs <= now()) { toast('Pick a settle time in the future.'); return null; }
  return s;
}
const testTag = u => P(u) && P(u).test ? '<span class="ttag">Test</span>' : '';
function confirmGlobal(m, accepting, onOk) {
  const all = Object.keys(S.players).filter(u => !P(u).gone), cp = curProbs(m);
  const odds = m.type === 'multi' ? outs(m).map(o => esc(o.label) + ' ' + Math.round(cp[o.id] ?? 0) + '%').join(' · ') : 'At ' + Math.round(cp.y ?? 0) + '%';
  const nT = tradesOf(m.id).filter(t => t.status === 'matched').length, nC = Math.max(m._cc || 0, (commentIdx()[m.id] || []).length);
  const sc = document.createElement('div');
  sc.className = 'scrim confirm-scrim';
  sc.innerHTML = `<div class="sheet cpost g" role="alertdialog" aria-modal="true" aria-label="Make this bet global"><div class="sb">
    <div class="cfaces">${all.slice(0, 7).map(u => avatar(u, 'lg')).join('')}</div>
    <span class="cbadge">1v1 → Pool</span>
    <h2>${accepting ? `Agree to take this global?` : `Ask ${esc(oppName(m))} to make this global?`}</h2>
    <p class="note" style="margin:0;font-size:15px">All ${all.length} players will see it, plus its ${nT === 1 ? 'bet' : nT + ' bets'}${nC ? ` and ${nC === 1 ? 'comment' : nC + ' comments'}` : ''}, and anyone can join. ${accepting ? 'This' : 'Once ' + esc(oppName(m)) + ' agrees, this'} can't be undone.</p>
    <p class="note cgpool" style="margin:0">${POOL_GLOBE} It becomes a pool. ${seedLine(m)} Then anyone can join either side, and the money sets the odds. Any open offers are cancelled.</p>
    <div class="csum"><b>${esc(m.title)}</b><span>${odds} · settles ${esc(settleStr(m))}</span></div>
    ${accepting ? '' : '<div class="fld cgnote"><label for="cgNote">Note <span class="muted">(optional)</span></label><input id="cgNote" class="inp" maxlength="140" placeholder="Let everyone get in on this"></div>'}
    <div class="row2"><button class="btn" id="cpBack">Go back</button><button class="btn pri cgo" id="cpOk" disabled><i></i><span>Confirm in 5</span></button></div>
  </div></div>`;
  document.body.appendChild(sc);
  const ok = sc.querySelector('#cpOk'), lab = ok.querySelector('span');
  let left = 5;
  const tick = setInterval(() => { left--; if (left > 0) lab.textContent = 'Confirm in ' + left; else { clearInterval(tick); ok.disabled = false; lab.textContent = accepting ? 'Yes, make it global' : 'Send the request'; ok.classList.add('ready'); } }, 1000);
  const close = () => { clearInterval(tick); sc.remove(); document.removeEventListener('keydown', key, true); };
  const key = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  document.addEventListener('keydown', key, true);
  sc.querySelector('#cpBack').onclick = close;
  sc.addEventListener('click', e => { if (e.target === sc) close(); });
  ok.onclick = () => { if (ok.disabled) return; const n = sc.querySelector('#cgNote'); const note = n ? n.value.trim() : ''; close(); onOk(note); };
}
function confirmPost(d, onOk) {
  const os = others(), oppU = d.opp, all = Object.keys(S.players);
  const g = d.scope === 'global';
  const faces = g ? all.slice(0, 7).map(u => avatar(u, 'lg')).join('') : `${avatar(S.me, 'lg')}<span class="cvs">vs</span>${oppU ? avatar(oppU, 'lg') : '<span class="av lg" style="background:var(--panel);color:var(--muted)">?</span>'}`;
  const head = g ? 'Post this for everyone?' : oppU ? `Post this as a private 1v1 with ${esc(pname(oppU))}?` : 'Post this as an open 1v1 challenge?';
  const sub = g ? `All ${all.length} players will see it, and anyone can bet against anyone.` : oppU ? `Only you and ${esc(pname(oppU))} will see it. Nobody else in the group can.` : 'Only you and whoever accepts first will be in it. Until then, anyone can see the challenge.';
  const pd = d.pool, sideL = pd ? (d.type === 'multi' ? (d.outcomes.find(o => o.id === pd.side) || {}).label : pd.side === 'y' ? 'Yes' : 'No') : '';
  const odds = pd ? (pd.hosted ? `No bet from you · betting closes ${esc(dayStr(pd.closeAt))}` : `You put <b class="num">${fmtC(pd.amount)}</b> on <b>${esc(sideL)}</b> · betting closes ${esc(dayStr(pd.closeAt))}`) : d.type === 'multi' ? d.outcomes.map(o => esc(o.label) + ' ' + Math.round(d.probs[o.id]) + '%').join(' · ') : 'Opening at ' + Math.round(d.probs.y) + '%';
  const sc = document.createElement('div');
  sc.className = 'scrim confirm-scrim';
  sc.innerHTML = `<div class="sheet cpost ${g ? 'g' : 'd'}" role="alertdialog" aria-modal="true" aria-label="${esc(head)}"><div class="sb">
    <div class="cfaces">${faces}</div>
    <span class="cbadge">${g ? 'Pool' : '1v1'}</span>
    <h2>${head}</h2><p class="note" style="margin:0;font-size:15px">${pd ? (pd.hosted ? `All ${all.length} players will see it. Nobody can bet until someone accepts the terms. Then anyone can bet on any side, you included.` : `All ${all.length} players will see it. The first person in has to bet against you, then anyone can join either side. Your coins are held until it settles.`) : sub}</p>
    <div class="csum"><b>${esc(d.title)}</b><span>${odds} · settles ${esc(settleStr(d.settle))}</span></div>
    <div class="row2"><button class="btn" id="cpBack">Go back</button><button class="btn pri cgo" id="cpOk" disabled><i></i><span>Confirm in 5</span></button></div>
  </div></div>`;
  document.body.appendChild(sc);
  const ok = sc.querySelector('#cpOk'), lab = ok.querySelector('span');
  let left = 5;
  const tick = setInterval(() => { left--; if (left > 0) lab.textContent = 'Confirm in ' + left; else { clearInterval(tick); ok.disabled = false; lab.textContent = g ? 'Yes, post for everyone' : 'Yes, post the 1v1'; ok.classList.add('ready'); } }, 1000);
  const close = () => { clearInterval(tick); sc.remove(); document.removeEventListener('keydown', key, true); };
  const key = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  document.addEventListener('keydown', key, true);
  sc.querySelector('#cpBack').onclick = close;
  sc.addEventListener('click', e => { if (e.target === sc) close(); });
  ok.onclick = () => { if (ok.disabled) return; close(); onOk(); };
  setTimeout(() => sc.querySelector('#cpBack').focus(), 50);
}
// two kinds of bet, one icon each: crossed swords for a 1v1, a globe for a pool
const SWORDS = (n = 16) => `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 17.5 3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2M9.5 17.5 21 6V3h-3L6.5 14.5M11 19l-6-6M8 16l-4 4M5 21l-2-2"/></svg>`;
const GLOBE = (n = 16) => `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>`;
// how each kind plays out, in three steps
function flowHTML(k, opp, host) {
  const st = k === 'pool' && host
    ? [['You post the question', 'No coins from you'], ['Someone accepts the terms', 'That opens betting'], ['Everyone bets', 'Any side, you included']]
    : k === 'pool'
    ? [['You put coins on a side', 'Yes, No, or one of the options'], ['Someone bets against you', 'The first person in takes another side'], ['Everyone piles in', 'Every coin moves the odds']]
    : [['You set the opening odds', 'And when and how it settles'], [`${opp ? esc(pname(opp)) : 'Your friend'} says yes or counters`, 'Nothing is live until you agree'], ['Bet head to head', 'Only you two see it']];
  return st.map(([b, s], i) => `<li style="--i:${i}"><span class="nf-n">${i + 1}</span><span><b>${b}</b><small>${s}</small></span></li>`).join('');
}
function openCreate(preset = {}) {
  if (!guard()) return;
  const os = others();
  const pick = (k, label, sub, av) => `<button type="button" class="tgt" data-k="${esc(k)}" aria-pressed="false">${av}<span><b>${label}</b><small>${sub}</small></span></button>`;
  const openAv = '<span class="av" style="background:var(--panel);color:var(--muted);box-shadow:inset 0 0 0 2px var(--line)">?</span>';
  const kind0 = preset.kind || (preset.target === 'global' ? 'pool' : preset.target ? 'duel' : '');
  const kinds = `<div class="nk${kind0 ? ' picked' : ''}" id="nKind" role="group" aria-label="What kind of bet?">
    <button type="button" class="nk-t k-duel" data-kind="duel" aria-pressed="${kind0 === 'duel'}"><span class="nk-art" aria-hidden="true"><span class="nk-vs">${avatar(S.me, 'sm')}<i>VS</i><span class="av sm nk-q">?</span></span></span><span class="nk-tx"><b>${SWORDS(15)}1v1</b><small>You vs one friend</small><span class="nk-d">Agree on the odds, then bet head to head.</span></span></button>
    <button type="button" class="nk-t k-pool" data-kind="pool" aria-pressed="${kind0 === 'pool'}"><span class="nk-art" aria-hidden="true"><span class="nk-bar"><i></i><i></i></span></span><span class="nk-tx"><b>${GLOBE(15)}Pool</b><small>The whole group</small><span class="nk-d">Put coins on a side. The money sets the odds.</span></span></button>
    <button type="button" class="nk-t k-rl" data-act="rl-new"><span class="nk-art" aria-hidden="true">${RL_ICON(24)}</span><span class="nk-tx"><b>Rocket League</b><small>Your squad's run</small><span class="nk-d">Pick how far you get. The jackpot rolls over.</span></span></button>
  </div>`;
  const whoField = `<div class="fld" id="nWho"${kind0 === 'duel' ? '' : ' hidden'}><span class="lbl">Who are you up against?</span>${os.length > 6 ? `<label class="sbox tsearch"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input id="nFind" type="search" placeholder="Find a friend" aria-label="Find a friend" autocomplete="off"></label>` : ''}<div class="tgts${os.length > 6 ? ' many' : ''}" id="nTgt">${os.map(u => pick('u:' + u, esc(pname(u)) + testTag(u), 'Only you two see it', avatar(u))).join('')}${pick('open', 'Open challenge', 'First friend to accept', openAv)}</div><p class="fhint tgthint" id="nTgtHint" aria-live="polite"></p></div>`;
  const def = localISO(now() + 90 * DAY);
  sheet('New market', `
    <p class="nk-q-h">What kind of bet?</p>
    ${kinds}
    <div class="nform" id="nForm" data-kind="${kind0}"${kind0 ? '' : ' hidden'}>
    <ol class="nflow" id="nFlow">${kind0 ? flowHTML(kind0) : ''}</ol>
    <div class="fld"><label for="nTitle">The question</label><input id="nTitle" class="inp" maxlength="120" placeholder="Will it snow 30 cm in one storm this winter?"></div>
    ${whoField}
    <div class="fld"><span class="lbl">Type</span><div class="seg" id="nType"><button type="button" data-t="binary" aria-pressed="true">Yes / No</button><button type="button" data-t="multi" aria-pressed="false">Multiple outcomes</button></div></div>
    ${poolFormHTML()}
    <div id="nBin"><div class="fld"><div class="price"><span class="lbl">Opening odds: chance of Yes</span><span class="pv num" id="nPv">50<small>%</small></span></div><input type="range" id="nP" min="0" max="100" value="50" aria-label="Opening odds"></div></div>
    <div id="nMulti" hidden><div class="fld"><span class="lbl" id="nMultiL">Outcomes and opening odds</span><div class="olist" id="nOuts"></div><button type="button" class="btn sm" id="nAdd" style="justify-self:start">Add outcome</button></div></div>
    ${whenFields('nW', def, '')}
    <div class="fld"><label for="nCrit">Resolves when</label><textarea id="nCrit" class="inp" maxlength="1200" placeholder="Spell out exactly what counts as Yes, and who checks."></textarea><div class="quick" id="nTpl">${CRIT.map((c, i) => `<button type="button" data-i="${i}">${c[0]}</button>`).join('')}</div></div>
    <div class="fld"><span class="lbl">Category</span><div class="quick" id="nCat">${Object.keys(CATS).map((c, i) => `<button type="button" data-c="${c}" aria-pressed="${i === 0}">${c}</button>`).join('')}</div></div>
    <details class="nmore"><summary>Add context or a note <span class="muted">(optional)</span></summary><div class="nmore-b">
      <div class="fld"><label for="nDesc">Context <span class="muted">(shows on the bet slip)</span></label><input id="nDesc" class="inp" maxlength="300" placeholder="Background, links, why you think you're right"></div>
      <div class="fld"><label for="nNote"><span id="nNoteL">Note to your friend</span></label><input id="nNote" class="inp" maxlength="140" placeholder="Easy money for one of us"></div>
    </div></details>
    <div class="nprev" id="nPrev" aria-live="polite"></div>
    <button class="btn pri" id="nGo">Propose market</button>
    </div>
    <p class="nk-hint" id="nKindHint"${kind0 ? ' hidden' : ''}>Not sure? A <b>1v1</b> is you against one friend. A <b>pool</b> is open to the whole group. <button type="button" class="lnk" data-act="guide" data-step="kinds">See the difference</button></p>`, (b, close) => {
    let type = 'binary', cat = 'World', kind = kind0, target = preset.target && preset.target !== 'global' ? preset.target : '';
    const outsEl = b.querySelector('#nOuts'), PF = wirePoolForm(b, outsEl, () => mode()), form = b.querySelector('#nForm'), prevEl = b.querySelector('#nPrev');
    // a live preview of what you're about to post, so the difference between a 1v1 and a pool is obvious
    const preview = () => {
      if (!kind) return;
      const title = b.querySelector('#nTitle').value.trim() || 'Your question shows here';
      const rows = [...outsEl.children].map((r, i) => ({ id: 'o' + (i + 1), label: r.children[1].value.trim() || 'Outcome ' + (i + 1), p: +r.children[2].value || 0, c: OCOLORS[i % OCOLORS.length] }));
      if (kind === 'pool') {
        const ps = PF.state(), keys = type === 'multi' ? rows.map(r => r.id) : ['y', 'n'];
        if (ps.host) {
          const segs = keys.map(k => `<i class="pb-seg ghost" style="--c:${type === 'multi' ? (rows.find(r => r.id === k) || {}).c : k === 'y' ? 'var(--yes)' : 'var(--no)'};width:${100 / keys.length}%"><span class="pb-in">${esc(ptrunc(type === 'multi' ? (rows.find(r => r.id === k) || {}).label : k === 'y' ? 'Yes' : 'No', 12))}?</span></i>`).join('');
          prevEl.innerHTML = `<span class="np-k">${GLOBE(13)}Preview: a pool, no bet from you</span><b class="np-t">${esc(title)}</b><div class="pbar md waiting${keys.length > 2 ? ' multi' : ''}"><div class="pb-track">${segs}</div></div><div class="np-line"><span>${avatar(S.me, 'sm')}No bets yet</span><span class="muted">Waiting for someone to accept the terms</span></div>`;
          return;
        }
        const lab = k => type === 'multi' ? (rows.find(r => r.id === k) || {}).label : k === 'y' ? 'Yes' : 'No';
        const col = k => type === 'multi' ? (rows.find(r => r.id === k) || {}).c : k === 'y' ? 'var(--yes)' : 'var(--no)';
        const mine = type === 'multi' ? (rows[ps.pick] || rows[0]).id : ps.side;
        const segs = keys.map(k => `<i class="pb-seg${k === mine ? '' : ' ghost'}" style="--c:${col(k)};width:${100 / keys.length}%">${k === mine ? `<span class="pb-in"><b>${esc(ptrunc(lab(k), 12))}</b></span>` : `<span class="pb-in">${keys.length > 2 ? '?' : 'Take ' + esc(lab(k)) + '?'}</span>`}</i>`).join('');
        prevEl.innerHTML = `<span class="np-k">${GLOBE(13)}Preview: a pool</span><b class="np-t">${esc(title)}</b><div class="pbar md waiting${keys.length > 2 ? ' multi' : ''}"><div class="pb-track">${segs}</div></div><div class="np-line"><span>${avatar(S.me, 'sm')}You put <b class="num">${fmtC(ps.amt)}</b> on <b style="color:${col(mine)}">${esc(lab(mine))}</b></span><span class="muted">Waiting for someone to bet against you</span></div>`;
      } else {
        const opp = target.startsWith('u:') ? target.slice(2) : null;
        const them = opp ? `${avatar(opp, 'sm')}<b>${esc(pname(opp))}</b>` : `<span class="av sm nk-q">?</span><b>${target === 'open' ? 'First to accept' : 'Pick a friend'}</b>`;
        const p = +b.querySelector('#nP').value;
        const odds = type === 'multi' ? rows.filter((r, i) => outsEl.children[i].children[1].value.trim()).slice(0, 3).map(r => `<span style="--c:${r.c}"><i></i>${esc(ptrunc(r.label, 14))} <b class="num">${Math.round(r.p)}%</b></span>`).join('') || '<span class="muted">Name your outcomes</span>'
          : `<span style="--c:var(--yes)"><i></i>Yes <b class="num">${p}%</b></span><span style="--c:var(--no)"><i></i>No <b class="num">${100 - p}%</b></span>`;
        prevEl.innerHTML = `<span class="np-k">${SWORDS(13)}Preview: a 1v1</span><b class="np-t">${esc(title)}</b><div class="np-vs">${avatar(S.me, 'sm')}<b>You</b><i>VS</i>${them}</div><div class="np-odds">${odds}</div>`;
      }
    };
    form.addEventListener('input', preview); form.addEventListener('click', () => setTimeout(preview, 0));
    // a pool has no opening odds: your side and coins instead
    const mode = () => {
      const g = kind === 'pool', host = g && PF.state().host, fl = b.querySelector('#nFlow'), fk = kind + '|' + target + '|' + host;
      form.dataset.kind = kind;
      b.querySelector('#nWho').hidden = kind !== 'duel';
      if (fl.dataset.k !== fk) { fl.dataset.k = fk; fl.innerHTML = kind ? flowHTML(kind, target.startsWith('u:') ? target.slice(2) : null, host) : ''; }
      b.querySelector('#nPool').hidden = !g; b.querySelector('#nBin').hidden = g || type !== 'binary'; b.querySelector('#nMulti').hidden = type !== 'multi';
      b.querySelector('#nMulti').classList.toggle('poolmode', g); b.querySelector('#nMultiL').textContent = g ? 'Outcomes' : 'Outcomes and opening odds';
      b.querySelector('#nNoteL').textContent = g ? 'Trash talk' : 'Note to your friend'; const nn = b.querySelector('#nNote'); nn.maxLength = g ? 80 : 140; nn.placeholder = g ? 'Shows next to your bet' : 'Easy money for one of us';
      b.querySelector('#nGo').textContent = host ? 'Post without a bet' : g ? 'Post the pool' : target === 'open' ? 'Post the open challenge' : target ? 'Send to ' + pname(target.slice(2)) : 'Propose market';
      PF.show(type); preview();
    };
    const setKind = k => {
      kind = k; form.hidden = false; b.querySelector('#nKind').classList.add('picked'); b.querySelector('#nKindHint').hidden = true;
      $$('#nKind [data-kind]', b).forEach(x => x.setAttribute('aria-pressed', String(x.dataset.kind === k)));
      mode();
      setTimeout(() => b.querySelector('#nTitle').focus({ preventScroll: true }), 60);
    };
    b.querySelector('#nKind').onclick = e => { const t = e.target.closest('[data-kind]'); if (t) setKind(t.dataset.kind); };
    const setTarget = k => { target = k; $$('#nTgt [data-k]', b).forEach(x => x.setAttribute('aria-pressed', x.dataset.k === k)); const h = b.querySelector('#nTgtHint'); if (h && k) h.innerHTML = tgtHint(k); mode(); };
    if (target) setTarget(target); else if (kind) mode();
    b.querySelector('#nTgt').onclick = e => { const t = e.target.closest('[data-k]'); if (t) setTarget(t.dataset.k); };
    const nf = b.querySelector('#nFind');
    if (nf) nf.oninput = () => { const q = nf.value.trim().toLowerCase(); $$('#nTgt [data-k^="u:"]', b).forEach(x => { x.hidden = !!q && !x.textContent.toLowerCase().includes(q); }); };
    if (target && target.startsWith('u:')) setTimeout(() => b.querySelector(`#nTgt [data-k="${CSS.escape(target)}"]`)?.scrollIntoView({ block: 'nearest' }), 80);
    const addOut = (label = '', p = 25) => {
      const n = outsEl.children.length; if (n >= 8) return;
      const row = document.createElement('div'); row.className = 'oedit';
      row.innerHTML = `<i style="background:${OCOLORS[n % OCOLORS.length]}"></i><input class="inp" maxlength="40" placeholder="Outcome ${n + 1}" aria-label="Outcome ${n + 1}"><input class="inp num" type="number" min="0" max="100" value="${p}" aria-label="Opening odds %"><button type="button" class="x" aria-label="Remove">×</button>`;
      row.children[1].value = label;
      row.querySelector('.x').onclick = () => { if (outsEl.children.length > 2) row.remove(); };
      outsEl.appendChild(row);
    };
    addOut('', 40); addOut('', 35); addOut('Anything else', 25);
    b.querySelector('#nAdd').onclick = () => addOut('', 10);
    b.querySelector('#nType').onclick = e => {
      const t = e.target.closest('[data-t]'); if (!t) return; type = t.dataset.t;
      $$('[data-t]', b).forEach(x => x.setAttribute('aria-pressed', x === t));
      mode();
    };
    b.querySelector('#nCat').onclick = e => { const t = e.target.closest('[data-c]'); if (!t) return; cat = t.dataset.c; $$('#nCat [data-c]', b).forEach(x => x.setAttribute('aria-pressed', x === t)); };
    b.querySelector('#nTpl').onclick = e => { const t = e.target.closest('[data-i]'); if (!t) return; b.querySelector('#nCrit').value = CRIT[+t.dataset.i][1]; };
    const pr = b.querySelector('#nP'); paint(pr);
    pr.oninput = () => { paint(pr); b.querySelector('#nPv').firstChild.textContent = pr.value; };
    b.querySelector('#nGo').onclick = async () => {
      const title = b.querySelector('#nTitle').value.trim(), criteria = b.querySelector('#nCrit').value.trim();
      if (!title) return toast('Give the market a question first.');
      if (!criteria) return toast('Add how it resolves, so nobody can weasel out.');
      const settle = readWhen(b, 'nW'); if (!settle) return;
      let outcomes = [], probs = {};
      if (type === 'multi') {
        outcomes = [...outsEl.children].map((r, i) => ({ id: 'o' + (i + 1), label: r.children[1].value.trim(), p: clamp(+r.children[2].value || 0, 0, 100) })).filter(o => o.label);
        if (outcomes.length < 2) return toast('Name at least two outcomes.');
        outcomes.forEach(o => { probs[o.id] = o.p; delete o.p; });
      } else probs = { y: +pr.value };
      if (kind === 'duel' && !target) { toast("Pick who you're up against: a friend, or an open challenge."); b.querySelector('#nTgt').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
      const scope = kind === 'pool' ? 'global' : 'duel', opp = target.startsWith('u:') ? target.slice(2) : null;
      if (scope === 'global') {
        const rawIds = [...outsEl.children].map((r, i) => r.children[1].value.trim() ? 'o' + (i + 1) : null);
        const pd = PF.read(type, settle, outcomes, rawIds); if (!pd) return;
        const note = b.querySelector('#nNote').value.trim().slice(0, 80);
        const goPool = async () => {
          try {
            const id = await act.createPool({ title, criteria, settle, cat, type, outcomes, desc: b.querySelector('#nDesc').value.trim(), note, ...pd });
            close(); toast(pd.hosted ? 'Posted without a bet. Once someone accepts the terms, betting opens.' : `Posted. You're on ${type === 'multi' ? (outcomes.find(o => o.id === pd.side) || {}).label : pd.side === 'y' ? 'Yes' : 'No'} with ${fmtC(pd.amount)}. Now someone has to bet against you.`);
            location.hash = 'm-' + id;
          } catch (e) { /* toast shown */ }
        };
        return confirmPost({ scope, opp, title, settle, type, probs, outcomes, pool: pd }, goPool);
      }
      const go = async () => {
        try {
          const id = await act.createMarket({ title, criteria, settle, cat, type, outcomes, probs, desc: b.querySelector('#nDesc').value.trim(), note: b.querySelector('#nNote').value.trim(), opp, scope });
          close(); toast(scope === 'global' ? 'Posted for everyone. The first friend to accept the terms makes it live.' : opp ? 'Sent to ' + pname(opp) + ' for approval.' : 'Posted as an open challenge.');
          location.hash = 'm-' + id;
        } catch (e) { /* toast shown */ }
      };
      confirmPost({ scope, opp, title, settle, type, probs, outcomes }, go);
    };
  });
}

function openCounterPending(m) {
  const p = m.pending, mine = p.by === S.me;
  const isCreate = p.kind === 'create', isDate = p.kind === 'date';
  sheet(mine ? 'Edit your proposal' : (isCreate ? 'Counter the terms' : isDate ? 'Suggest another date' : 'Counter the line'), `
    ${isDate ? `${whenFields('cW', p.settleBy, p.settleTime)}<p class="note" style="margin:0">Currently ${settleStr(m)}.</p>` : oddsEditor(m, p.probs)}
    ${isCreate ? `${whenFields('cW', p.settleBy || m.settleBy, p.settleBy ? p.settleTime : m.settleTime)}
    <div class="fld"><label for="cCrit">Resolves when</label><textarea id="cCrit" class="inp" maxlength="1200"></textarea></div>` : ''}
    <div class="fld"><label for="cNote">Note <span class="muted">(optional)</span></label><input id="cNote" class="inp" maxlength="140" placeholder="${isCreate ? 'Fair odds or no deal' : 'Here is why'}"></div>
    <button class="btn pri" id="cGo">${mine ? 'Update proposal' : 'Send counter'}</button>`, (b, close) => {
    wireOdds(b);
    if (isCreate) b.querySelector('#cCrit').value = p.criteria || m.criteria || '';
    b.querySelector('#cGo').onclick = async () => {
      const d = { probs: isDate ? null : readOdds(b), note: b.querySelector('#cNote').value.trim() };
      if (isDate || isCreate) { d.settle = readWhen(b, 'cW'); if (!d.settle) return; }
      if (isCreate) d.criteria = b.querySelector('#cCrit').value.trim() || m.criteria;
      try { await act.counterPending(m, d); close(); } catch (e) { /* shown */ }
    };
  });
}

const canRename = m => !S.readOnly && !!P(S.me) && (isParty(m) || m.createdBy === S.me);
const canMoveDate = m => m.accepted && !m.declined && isParty(m) && !Object.values(m.votes || {}).some(v => v && v.res);
function openRename(m) {
  const cats = Object.keys(CATS).concat(CATS[m.cat] || !m.cat ? [] : [m.cat]);
  sheet('Edit this bet', `
    <div class="fld"><label for="rnT">Name</label><input id="rnT" class="inp" maxlength="120" autofocus></div>
    <div class="fld"><label for="rnD">Context <span class="muted">(shows on the bet slip)</span></label><textarea id="rnD" class="inp" maxlength="300" style="min-height:76px" placeholder="Background, links, why you think you're right"></textarea></div>
    <div class="fld"><span class="lbl">Topic</span><div class="quick" id="rnC">${cats.map(c => `<button type="button" data-c="${esc(c)}" aria-pressed="${c === m.cat}">${esc(c)}</button>`).join('')}</div></div>
    ${canMoveDate(m) ? `${whenFields('rnW', m.settleBy, m.settleTime, false)}<p class="note" style="margin:-6px 0 0"><b>${parties(m).length >= 2 ? 'A new date or time goes to ' + esc(oppName(m)) + ' to accept, since it changes the bet.' : 'Changes right away.'}</b></p>` : ''}
    <p class="note" style="margin:0">Only the name, context and topic change. Odds, terms, bets and history stay as they are, and ${esc(oppName(m))} sees what it used to be called.</p>
    <button class="btn pri" id="rnGo">Save</button>`, (b, close) => {
    const inp = b.querySelector('#rnT'); inp.value = m.title;
    const dsc = b.querySelector('#rnD'); dsc.value = m.desc || '';
    let cat = m.cat;
    b.querySelector('#rnC').onclick = e => { const t = e.target.closest('[data-c]'); if (!t) return; cat = t.dataset.c; $$('#rnC [data-c]', b).forEach(x => x.setAttribute('aria-pressed', x === t)); };
    setTimeout(() => inp.select(), 80);
    const go = async () => {
      const t = inp.value.trim().replace(/\s+/g, ' ');
      if (!t) return toast('The bet needs a name.');
      const ds = dsc.value.trim(), hasW = !!b.querySelector('#rnWD');
      const nd = hasW ? b.querySelector('#rnWD').value : m.settleBy, nt = hasW ? b.querySelector('#rnWT').value : (m.settleTime || '');
      const metaChanged = t !== m.title || cat !== m.cat || ds !== (m.desc || ''), dateChanged = hasW && (nd !== m.settleBy || nt !== (m.settleTime || ''));
      let sd = null;
      if (dateChanged) { sd = readWhen(b, 'rnW'); if (!sd) return; }
      if (!metaChanged && !dateChanged) return close();
      if (dateChanged && m.pending) return toast('Finish the open proposal on this bet first, then change the date.');
      try {
        if (metaChanged) await act.editMeta(m, t, cat, ds);
        if (dateChanged) await act.proposeDate(m, sd); else toast('Saved.');
        close();
      } catch (e) { /* shown */ }
    };
    b.querySelector('#rnGo').onclick = go;
    inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go(); } };
  });
}

function openCounterTrade(t) {
  const m = S.markets[t.marketId]; if (!m) return;
  const side = t.yes === S.me ? 'y' : 'n', my = side === 'y' ? t.price : 100 - t.price;
  const lab = m.type === 'multi' ? olabel(m, t.oid) + ' ' : '';
  sheet('Counter the offer', `
    <p class="note" style="margin:0">You'd hold <b class="${side === 'y' ? 'side-y' : 'side-n'}">${side === 'y' ? 'Yes' : 'No'}</b> on ${esc(lab)}<b>${esc(m.title)}</b>.</p>
    <div class="fld"><div class="price"><span class="lbl">Your price</span><span class="pv num" id="kPv">${my}<small>¢</small></span></div><input type="range" id="kP" min="1" max="99" value="${my}" style="--fill:${side === 'y' ? 'var(--yes)' : 'var(--no)'}" aria-label="Your price"></div>
    <div class="fld"><label for="kQ">Contracts</label><input id="kQ" class="inp num" inputmode="numeric" value="${t.qty}"></div>
    <div class="fld"><label for="kI">Real-life stake <span class="muted">(optional)</span></label><input id="kI" class="inp" maxlength="60"></div>
    <div class="sum" id="kSum"></div>
    <button class="btn pri" id="kGo">Send counter</button>`, (b, close) => {
    b.querySelector('#kI').value = t.iou || '';
    const upd = () => { const p = +b.querySelector('#kP').value, q = Math.max(0, Math.floor(+b.querySelector('#kQ').value || 0)); b.querySelector('#kPv').firstChild.textContent = p; paint(b.querySelector('#kP')); b.querySelector('#kSum').innerHTML = `<div><span>You risk</span><b class="num">${fmtC(p * q)}</b></div><div><span>${esc(pname(t.yes === S.me ? t.no : t.yes))} risks</span><b class="num">${fmtC((100 - p) * q)}</b></div>`; };
    b.addEventListener('input', upd); upd();
    b.querySelector('#kGo').onclick = async () => {
      const p = +b.querySelector('#kP').value, q = Math.max(0, Math.floor(+b.querySelector('#kQ').value || 0)), iou = b.querySelector('#kI').value.trim();
      if (!q && !iou) return toast('Put something on it: coins or a real-life stake.');
      try { await act.counterTrade(t, { price: side === 'y' ? p : 100 - p, qty: q, iou }); close(); } catch (e) { /* shown */ }
    };
  });
}

function testSection() {
  const ts = Object.keys(S.players).filter(u => P(u).test);
  if (!ts.length && !S.as) return '';
  return `<div class="tsec"><h3>Test players</h3><p class="note" style="margin:0 0 10px">Play as a test player to try 1v1s and Everyone markets from the other side. Anything you do is saved as them.</p><div class="tlist">${ts.map(u => `<button class="tgt" data-act="playas" data-uid="${esc(u)}" aria-pressed="${S.as === u}">${avatar(u)}<span><b>${esc(pname(u))}</b><small>${S.as === u ? 'Playing as them now' : 'Play as ' + esc(pname(u))}</small></span></button>`).join('')}${S.as ? `<button class="tgt" data-act="playas" data-uid="">${avatar(S.realMe)}<span><b>Back to me</b><small>Stop playing as ${esc(pname(S.as))}</small></span></button>` : ''}</div></div>`;
}
function openOnboard() {
  const me = P(S.me), used = new Set(Object.values(S.players).map(p => p.color));
  const col0 = me?.color || PCOLORS.find(c => !used.has(c)) || PCOLORS[0];
  const pfp = () => `<div class="pfpav">${me ? avatar(S.me, 'xl') : '<span class="av xl" style="background:' + col0 + '">?</span>'}<label class="pfcam" for="oFile" aria-label="Change photo"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg></label></div><div class="pfpt"><b>Profile photo</b><small>${S.as ? 'For ' + esc(pname(S.as)) + ', the test player.' : 'Shows on the scoreboard, cards and chat.'}</small><div class="row"><label class="btn sm" for="oFile">${avUrl(S.me) ? 'Change' : 'Upload'}</label>${avUrl(S.me) ? '<button type="button" class="btn sm ghost" id="oRm">Remove</button>' : ''}</div></div>`;
  const account = S.live ? `<div class="tsec acct"><h3>Account</h3><p class="note" style="margin:0 0 10px">Signed in as <b>${esc(S.email)}</b>${keepLoggedIn() ? '' : ' until you close this tab'}.</p>
      <details class="pwchg"><summary>Change password</summary><div class="fld"><label for="oPw">New password</label><input id="oPw" class="inp" type="password" autocomplete="new-password" minlength="8"></div><button type="button" class="btn sm" id="oPwGo">Save password</button></details>
      <button type="button" class="btn wide" data-act="guide" data-close>How Side Bets works</button>
      <div class="row2"><a class="btn" href="#group" data-close>Group settings</a><button type="button" class="btn ghost" data-act="signout">Sign out</button></div>
      <button type="button" class="lnk danger" id="oDel">Delete my account</button></div>`
    : `<div class="tsec acct"><h3>This is the demo</h3><p class="note" style="margin:0 0 10px">Nothing here is saved. Make an account to bet with your real friends.</p><button type="button" class="btn pri" data-act="exit-demo">Make an account</button></div>`;
  sheet(me ? (S.as ? pname(S.as) + "'s profile" : 'Your profile') : 'Claim your seat', `
    <div class="pfp" id="oPfp">${pfp()}</div><input type="file" id="oFile" accept="image/*" hidden>
    <div class="fld"><label for="oName">Display name</label><input id="oName" class="inp" maxlength="24" placeholder="Your name"></div>
    <div class="fld"><span class="lbl">Your colour</span><div class="sw" id="oCol">${PCOLORS.map(c => `<button type="button" data-c="${c}" style="background:${c}" aria-label="Colour ${c}" aria-pressed="${c === col0}"></button>`).join('')}</div></div>
    <button class="btn pri" id="oGo">${me ? 'Save' : 'Take my seat'}</button>
    ${me ? testSection() : ''}
    ${S.as ? '' : account}`, (b, close) => {
    b.querySelector('#oName').value = me?.name || S.myName || '';
    let col = col0;
    b.querySelector('#oCol').onclick = e => { const t = e.target.closest('[data-c]'); if (!t) return; col = t.dataset.c; $$('#oCol [data-c]', b).forEach(x => x.setAttribute('aria-pressed', x === t)); const av = $('.pfpav .av', b); if (av) av.style.background = col; };
    b.querySelector('#oGo').onclick = async () => {
      const n = b.querySelector('#oName').value.trim(); if (!n) return toast('Pick a name.');
      try { await act.savePlayer(n, col); close(); if (!me) { toast('Welcome to the table, ' + n + '.'); SB.confetti && SB.confetti({ colors: [col, '#ffc43d', '#00a368'] }); } else toast('Saved.'); } catch (e) { /* shown */ }
    };
    const file = b.querySelector('#oFile'), box = b.querySelector('#oPfp');
    const wire = () => { const rm = b.querySelector('#oRm'); if (rm) rm.onclick = async () => { try { await setAvatar(S.me, null); box.innerHTML = pfp(); wire(); toast('Photo removed.'); } catch (e) { toast(e.message || "Couldn't remove it."); } }; };
    wire();
    file.onchange = async () => {
      const f = file.files[0]; file.value = ''; if (!f) return;
      box.classList.add('busy');
      try { await setAvatar(S.me, f); box.innerHTML = pfp(); wire(); const av = $('.pfpav .av', box); if (av) { av.classList.add('pop'); } toast('Looking good.'); }
      catch (e) { toast((e && e.message) || "Couldn't upload that photo."); }
      finally { box.classList.remove('busy'); }
    };
    const pwGo = b.querySelector('#oPwGo');
    if (pwGo) pwGo.onclick = async () => { const p = b.querySelector('#oPw').value; if (p.length < 8) return toast('Use at least 8 characters.'); pwGo.disabled = true; const { error } = await supa.auth.updateUser({ password: p }); pwGo.disabled = false; if (error) toast(authMsg(error)); else { b.querySelector('#oPw').value = ''; b.querySelector('.pwchg').open = false; toast('Password changed.'); } };
    const del = b.querySelector('#oDel');
    if (del) del.onclick = () => sheet('Delete your account?', `<p style="margin:0">Your login is deleted and you leave every group you're in. Your past bets stay on each group's record under your old name. This can't be undone.</p><div class="fld"><label for="dAc">Type DELETE to confirm</label><input id="dAc" class="inp" autocomplete="off"></div><button class="btn solid-no" id="dAcGo" disabled>Delete my account</button>`, (b2, close2) => {
      const i = b2.querySelector('#dAc'), go = b2.querySelector('#dAcGo'); i.oninput = () => { go.disabled = i.value.trim() !== 'DELETE'; };
      go.onclick = async () => { go.disabled = true; try { await deleteAccount(); close2(); } catch (e) { go.disabled = false; toast((e && e.message) || "Couldn't delete it."); } };
    });
  });
}

function openPaid(i) {
  sheet('Mark as paid', `
    <p style="margin:0"><b>${esc(pname(i.debtor))}</b> owes <b>${esc(pname(i.creditor))}</b>: ${esc(i.what)}</p>
    <div class="fld"><label for="pNote">Note <span class="muted">(optional)</span></label><input id="pNote" class="inp" maxlength="140" placeholder="Double scoop, pistachio"></div>
    ${assets ? '<div class="fld"><label for="pImg">Photo proof <span class="muted">(optional)</span></label><input id="pImg" type="file" accept="image/png,image/jpeg,image/webp,image/gif" class="inp"><img id="pPrev" alt="" hidden style="border-radius:12px;max-height:220px;object-fit:cover"></div>' : ''}
    <button class="btn pri" id="pGo">Mark paid</button>`, (b, close) => {
    const f = b.querySelector('#pImg');
    if (f) f.onchange = () => { const im = b.querySelector('#pPrev'); if (f.files[0]) { im.src = URL.createObjectURL(f.files[0]); im.hidden = false; } };
    b.querySelector('#pGo').onclick = async e => {
      const btn = e.currentTarget; btn.disabled = true; btn.textContent = 'Saving…';
      try {
        let proof = null;
        if (f && f.files[0] && assets) { const r = await assets.upload(f.files[0]); proof = r.id; }
        await act.markPaid(i, b.querySelector('#pNote').value.trim(), proof);
        close(); toast('Paid in full. Respect.'); SB.confetti && SB.confetti();
      } catch (err) { btn.disabled = false; btn.textContent = 'Mark paid'; if (!err || !err.code || err.code !== 'invalid_argument') toast("Couldn't upload that photo. Try a smaller one."); }
    };
  });
}

async function openSlip(m) {
  const ts = tradesOf(m.id).filter(t => t.status === 'matched' || t.status === 'offered');
  const build = t => {
    const st = status(m), r = result(m), cp = curProbs(m);
    const lead = m.type === 'multi' ? outs(m).slice().sort((a, b) => (cp[b.id] ?? 0) - (cp[a.id] ?? 0))[0] : null;
    return {
      title: m.title, category: m.cat || 'Other',
      outcome: t ? olabel(m, t.oid) : (lead ? lead.label : 'Yes'),
      side: t ? 'YES' : null, price: t ? t.price : null, qty: t ? t.qty : 0, iou: t ? (t.iou || '') : '',
      odds: Math.round(lead ? (cp[lead.id] ?? 0) : (cp.y ?? 0)),
      parties: t ? [{ name: pname(t.yes), color: pcolor(t.yes), side: 'YES', risk: risk(t, t.yes) }, { name: pname(t.no), color: pcolor(t.no), side: 'NO', risk: risk(t, t.no) }]
        : (m.parties || []).filter(Boolean).map(p => ({ name: pname(p), color: pcolor(p), side: '', risk: null })),
      settleBy: settleStr(m), criteria: m.criteria || '', context: m.desc || '',
      status: r ? 'Settled: ' + resLabel(m, r) : (t && t.status === 'offered' ? 'Offer pending' : ST_LABEL[st]),
      stamp: dayStr(now())
    };
  };
  const txt = t => { const d = build(t); return `${d.title}${d.context ? '\nContext: ' + d.context : ''}\n${d.parties.map(p => p.name + (p.side ? ' ' + p.side : '') + (p.risk != null ? ' risks ' + fmtC(p.risk) : '')).join(' vs ')}${d.price != null ? '\nPrice: ' + d.price + '¢ ×' + d.qty : '\nOdds: ' + d.odds + '%'}${d.iou ? '\nLoser buys: ' + d.iou : ''}\nSettles by ${d.settleBy}\nResolves when: ${d.criteria}`; };
  let cur = ts[0] || null, url = null, blob = null, story = null, storyUrl = null, view = 'slip', gen = 0;
  const slug = d => String(d.title || 'slip').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'slip';
  const KICK = ["Receipts don't lie.", 'Locked in. No take-backs.', 'Screenshot this. We\'ll talk later.', 'The odds are set. Now we wait.', 'Calling it now.'];
  const priv = !isGlobal(m) && (m.parties || []).filter(Boolean).length === 2;
  const IG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>';
  sheet('Bet slip', `
    ${ts.length ? `<div class="fld"><label for="slSel">Slip for</label><select id="slSel" class="inp"><option value="">The market</option>${ts.map((t, i) => `<option value="${esc(t.id)}" ${i === 0 ? 'selected' : ''}>${esc(pname(t.yes))} Yes vs ${esc(pname(t.no))} No @ ${t.price}¢</option>`).join('')}</select></div>` : ''}
    <div class="seg slview" id="slView" role="group" aria-label="Preview"><button type="button" data-v="slip" aria-pressed="true">Slip</button><button type="button" data-v="story" aria-pressed="false">Story</button></div>
    <div class="lock" id="slWait">Printing your slip…</div>
    <img class="slipimg" id="slImg" alt="Bet slip for ${esc(m.title)}" hidden>
    <div class="slipacts">${downloads ? '<button class="btn pri" id="slDl">Download PDF</button>' : ''}<button class="btn ig" id="slIg">${IG}<span>Instagram story</span></button><button class="btn ghost" id="slCp">Copy as text</button></div>
    <p class="note" style="margin:0" id="slNote">${matchMedia('(pointer: coarse)').matches ? 'Story opens your share sheet: pick Instagram, then Story. The site link gets copied so you can add it with the Link sticker.' : 'On a computer, Story saves a phone-sized image you can send to your phone and post.'}${priv ? ` This is a private 1v1, so check ${esc(oppName(m))} is fine with it going public.` : ''}</p>`, (b) => {
    const show = () => { const im = b.querySelector('#slImg'), u = view === 'story' ? storyUrl : url; if (u) { im.src = u; im.hidden = false; im.classList.toggle('story', view === 'story'); b.querySelector('#slWait').hidden = true; } else { im.hidden = true; b.querySelector('#slWait').hidden = false; } };
    const draw = async () => {
      const my = ++gen;
      b.querySelector('#slWait').hidden = false; b.querySelector('#slWait').textContent = 'Printing your slip…';
      try {
        const d = build(cur);
        blob = await SB.slip(d);
        if (my !== gen) return;
        if (url) URL.revokeObjectURL(url);
        url = URL.createObjectURL(blob);
        show();
        // draw the story version too, so tapping Share opens the share sheet straight away
        story = null;
        const sb = await SB.story(d, { kicker: KICK[Math.abs(+hash(m.id + (cur ? cur.id : ''))) % KICK.length], cta: 'Think you know better?', url: SITE.replace(/^https?:\/\//, '').replace(/\/$/, '') });
        if (my !== gen) return;
        story = new File([sb], 'side-bets-' + slug(d) + '-story.png', { type: 'image/png' });
        if (storyUrl) URL.revokeObjectURL(storyUrl);
        storyUrl = URL.createObjectURL(sb);
        show();
      } catch (e) { b.querySelector('#slWait').textContent = "Couldn't draw the slip here."; }
    };
    b.querySelector('#slView').onclick = e => { const t = e.target.closest('[data-v]'); if (!t) return; view = t.dataset.v; $$('#slView [data-v]', b).forEach(x => x.setAttribute('aria-pressed', x === t)); show(); };
    const ig = b.querySelector('#slIg');
    ig.onclick = async () => {
      try { navigator.clipboard && navigator.clipboard.writeText(SITE).catch(() => {}); } catch (e) { /* clipboard blocked */ }
      if (!story) { toast('Still drawing your story. Tap again in a second.'); return; }
      const files = [story], phone = matchMedia('(pointer: coarse)').matches;
      if (phone && navigator.canShare && navigator.canShare({ files })) {
        toast('Pick Instagram, then Story. Link copied for the Link sticker.');
        try { await navigator.share({ files }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
      }
      const a = document.createElement('a'); a.href = storyUrl; a.download = story.name; document.body.appendChild(a); a.click(); a.remove();
      toast(phone ? 'Story image saved to your downloads. Post it from Instagram.' : 'Story image saved. Send it to your phone and post it to your story.');
    };
    const sel = b.querySelector('#slSel');
    if (sel) sel.onchange = () => { cur = ts.find(t => t.id === sel.value) || null; draw(); };
    const dl = b.querySelector('#slDl');
    if (dl) dl.onclick = async () => { if (!blob) return; dl.disabled = true; dl.classList.add('busy'); try { const d = build(cur), name = 'side-bets-' + slug(d) + '.pdf'; await downloads.save({ filename: name, data: await SB.slipPdf(d) }); toast('Saved.'); } catch (e) { if (e && e.code === 'rate_limited') toast('One sec, a save is already open.'); else if (e && e.code !== 'declined') toast("Couldn't make the PDF here. Right-click the image to save it instead."); } finally { dl.disabled = false; dl.classList.remove('busy'); } };
    b.querySelector('#slCp').onclick = async () => { try { await navigator.clipboard.writeText(txt(cur)); toast('Copied.'); } catch (e) { toast("Your browser blocked copying here."); } };
    draw();
  });
}

function guard() {
  if (loading() || (S.live && !S.ready)) { toast('Still loading your bets…'); return false; }
  if (S.readOnly) { toast("You can't change things in this group right now."); return false; }
  if (!P(S.me)) { openOnboard(); return false; }
  return true;
}

// ---------- nav, ticker ----------
function renderNav() {
  for (const a of $$('[data-tab]')) { if (a.dataset.tab === (route.v === 'market' || route.v === 'rl' ? 'markets' : route.v === 'fx' || route.v === 'sv' ? 'footy' : route.v)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
  const n = needs().length;
  const bn = $('#bellN'); if (bn.textContent !== (n ? String(n) : '')) bn.textContent = n ? String(n) : '';
  const me = S.me && P(S.me);
  const bal = me ? stats(S.me).bal : START;
  const nb = $('#navBal');
  if (+nb.dataset.v !== bal) { if (SB.countUp) SB.countUp(nb, bal, { fmt: fmtC }); else nb.textContent = fmtC(bal); nb.dataset.v = bal; const cn = nb.parentElement.querySelector('.coin'); cn.classList.remove('spin'); void cn.offsetWidth; cn.classList.add('spin'); }
  $('#bell').classList.toggle('ring', n > 0);
  if (me) nb.parentElement.title = 'Balance ' + fmtC(bal) + ' · ' + fmtC(Math.max(0, stats(S.me).avail)) + ' free to bet';
  region($('#navAv'), (me ? me.name + me.color : 'x'), me ? avatar(S.me) : '<span class="av" style="background:#8a94a3">?</span>');
  $('#demo').hidden = S.live || !S.ready;
  const pb = $('#playas'); pb.hidden = !S.as; if (S.as) region(pb, S.as + (P(S.as) && P(S.as).name), `<div class="wrap"><span>${avatar(S.as, 'sm')} Playing as <b>${esc(pname(S.as))}</b>, a test player. Everything you do is saved as them.</span><button class="btn sm" data-act="playas" data-uid="">Back to ${esc(S.realMe && P(S.realMe) ? pname(S.realMe) : 'me')}</button></div>`);
}
function renderTape() {
  const items = [], trunc = (s, n) => s.length > n ? s.slice(0, n - 1) + '…' : s;
  for (const m of mlist()) {
    if (m.declined || !canSee(m)) continue;
    const tc = CATS[m.cat] || '#8a94a3', cp = curProbs(m), st = status(m), r = result(m), href = `#m-${esc(m.id)}`;
    const head = `<i class="d" style="--tc:${tc}"></i><span class="tt">${esc(trunc(m.title, 42))}</span>`;
    if (isPool(m)) { if (m.declined) continue; const lf = pool(m).feed.slice(-1)[0]; items.push({ at: lf ? lf.at : m.createdAt, html: poolTickHTML(m, head, href) }); continue; }
    if (!m.accepted) { items.push({ at: (m.pending && m.pending.at) || m.createdAt, html: `<a class="tk" href="${href}">${head}<b class="tag new">New</b>${m.type === 'multi' ? '' : `<b class="num">${pct(cp.y)}</b>`}</a>` }); continue; }
    let o = outs(m)[0];
    if (m.type === 'multi') o = outs(m).slice().sort((a, b) => (cp[b.id] ?? 0) - (cp[a.id] ?? 0))[0];
    if (!o) continue;
    const pp = prevProbs(m), v0 = cp[o.id], d = pp && pp[o.id] != null ? Math.round(v0 - pp[o.id]) : 0;
    const last = hist(m).slice(-1)[0];
    const pts = hist(m).map(h => ({ t: h.t, v: (h.probs && h.probs[o.id]) ?? 0 }));
    const soon = st === 'open' && settleT(m) - now() < 2 * DAY;
    const tail = r ? `<b class="tag win">Settled ${esc(resLabel(m, r))}</b>`
      : st === 'disputed' ? '<b class="tag hot">Disputed</b>'
      : st === 'due' || st === 'resolving' ? '<b class="tag soon">Settle it</b>'
      : `<b class="num">${m.type === 'multi' ? esc(trunc(o.label, 16)) + ' ' : ''}${pct(v0)}</b>${d ? `<span class="${d > 0 ? 'up' : 'dn'} num">${d > 0 ? '▲' : '▼'}${Math.abs(d)}</span>` : ''}${SB.spark && pts.length > 1 ? SB.spark(pts, '#2fd18f', 44, 16) : ''}${soon ? `<b class="tag soon">${esc(until(settleT(m)).split(':').slice(0, 2).join(':'))} left</b>` : ''}`;
    items.push({ at: last ? last.t : m.createdAt, html: `<a class="tk" href="${href}">${head}${tail}</a>` });
  }
  for (const t of Object.values(S.trades)) {
    const m = t && S.markets[t.marketId];
    if (!m || t.status !== 'matched' || !canSee(m)) continue;
    items.push({ at: t.matchedAt, html: `<a class="tk trade" href="#m-${esc(m.id)}"><span class="zap">${FLAME}</span><b style="color:${pcolor(t.yes)}">${esc(pname(t.yes))}</b><span>took ${m.type === 'multi' ? esc(trunc(olabel(m, t.oid), 18)) + ' ' : ''}Yes @ <b class="num">${t.price}¢</b> ×${t.qty} vs</span><b style="color:${pcolor(t.no)}">${esc(pname(t.no))}</b>${t.iou ? `<span class="muted2">+ ${esc(trunc(t.iou, 20))}</span>` : ''}</a>` });
  }
  items.push(...fxTapeItems());
  items.sort((a, b) => b.at - a.at);
  const list = items.slice(0, 22).map(i => i.html).join('');
  const html = list ? `<div class="tseg">${list}</div><div class="tseg" aria-hidden="true">${list}</div>` : '<div class="tseg"><a class="tk" href="#markets"><span class="tt">No markets yet.</span><b>Post the first one and get your friend on the hook.</b></a></div>';
  if (region($('#tape'), html, html)) $('#tape').style.animationDuration = Math.max(28, Math.min(items.length, 22) * 6) + 's';
}

// ---------- home ----------
const F = Object.assign({ st: 'all', cat: 'all', q: '', sort: 'soon', opp: '', kind: 'all' }, ls.get('filters', {}));
const saveF = () => ls.set('filters', { st: F.st, cat: F.cat, sort: F.sort, opp: F.opp, kind: F.kind });
function ranking() {
  return Object.keys(S.players).filter(u => !P(u).gone || u === S.me).map(u => ({ u, s: stats(u) })).sort((a, b) => (b.s.realized - a.s.realized) || (b.s.w - a.s.w) || (b.s.bal - a.s.bal)).map((x, i) => ({ ...x, rank: i + 1 }));
}
const CROWN = '<svg class="crown" viewBox="0 0 40 26" aria-hidden="true"><path d="M3 22 L6 6 L14 14 L20 2 L26 14 L34 6 L37 22 Z" fill="#ffd66b" stroke="#fff3cf" stroke-width="1.5" stroke-linejoin="round"/><circle cx="6" cy="6" r="2.4" fill="#fff3cf"/><circle cx="20" cy="2.6" r="2.4" fill="#fff3cf"/><circle cx="34" cy="6" r="2.4" fill="#fff3cf"/></svg>';
function arenaHTML() {
  const rk = ranking(), top = rk.slice(0, 3), maxAbs = Math.max(1, ...rk.map(x => Math.abs(x.s.realized)));
  const flair = s => { const k = curStreak(s.seq); return k >= 2 ? `<span class="flair hot">${FLAME}${k}</span>` : k <= -2 ? `<span class="flair cold">${SNOW}${-k}</span>` : ''; };
  const pod = (x, place) => x ? `<div class="pod p${place}" style="--glow:${pcolor(x.u)}"><div class="pav">${place === 1 ? CROWN : ''}${avatar(x.u, 'lg').replace('<span class="av', '<span data-strike class="av')}</div><b class="pn">${esc(pname(x.u))}${testTag(x.u)}</b><span class="pp num ${x.s.realized > 0 ? 'up' : x.s.realized < 0 ? 'dn' : ''}" data-count="${x.s.realized}" data-fmt="s" data-key="pod-${esc(x.u)}">${sgn(x.s.realized)}</span><div class="step"><span>${place}</span></div></div>` : '';
  const live = Object.values(S.trades).filter(t => t && t.status === 'matched' && !isPool(S.markets[t.marketId]) && !tradeWinner(t)).length
    + mlist().filter(m => isPool(m) && !poolDead(m) && !result(m)).reduce((a, m) => a + pool(m).rows.length, 0);
  const gl = mlist().filter(m => isGlobal(m) && !m.declined).length;
  return `<div class="arena">
    <div class="podwrap">${BOLT}<div class="podium">${pod(top[1], 2)}${pod(top[0], 1)}${pod(top[2], 3)}</div><div class="tagline" id="tagline">${esc(punchline(punchIndex()))}</div></div>
    <div class="ranks${rk.length > 8 ? ' many' : ''}"><div class="rkh"><b>Global rankings</b><span>by bet profit</span></div>${rk.map((x, i) => `<div class="rkr${x.u === S.me ? ' me' : ''}" style="--c:${pcolor(x.u)};animation-delay:${Math.min(i, 10) * 70}ms"><span class="rkn">${x.rank}</span>${avatar(x.u, 'sm')}<span class="rkm"><b>${esc(pname(x.u))}${x.u === S.me ? ' <em>you</em>' : ''}${testTag(x.u)}</b><small>${esc(rankTitle(x.u))} · ${x.s.w}–${x.s.l}${flair(x.s)}</small></span><span class="rkbar"><i style="width:${Math.abs(x.s.realized) / maxAbs * 100}%;background:${x.s.realized >= 0 ? '#5ff0b0' : '#ff8fae'}"></i></span><b class="num rkp ${x.s.realized > 0 ? 'up' : x.s.realized < 0 ? 'dn' : ''}">${sgn(x.s.realized)}</b></div>`).join('')}</div>
    <div class="bstats"><span><b>${rk.length}</b> players</span><span><b>${live}</b> bets live</span><span><b>${gl}</b> markets for everyone</span></div>
  </div>`;
}
function playAs(uid) {
  if (uid && !(P(uid) && P(uid).test)) return;
  S.as = uid; S.me = uid || S.realMe; VP = null; mounted = null; F.opp = '';
  memo = {}; render();
  toast(uid ? 'Playing as ' + pname(uid) + '. Everything you do now is saved as them.' : 'Back to being you.');
  if (sheetClose) sheetClose();
}
function renderDuels(v) {
  if (mounted !== 'duels') {
    mounted = 'duels'; if (chartI) { chartI.destroy(); chartI = null; }
    v.innerHTML = `<div class="wrap sec"><div class="sech"><h2 style="font-size:clamp(28px,4vw,40px)">Your 1v1s</h2><button class="btn pri" data-act="new">New 1v1</button></div><p class="muted" style="margin:-4px 0 18px;font-weight:600">Private bets between you and one friend. Nobody else in the group sees these.</p><div id="duelGrid"></div></div>`;
  }
  const me = S.me, os = others();
  const mine = mlist().filter(m => !isGlobal(m) && !m.declined && (m.parties || []).includes(me));
  const openCh = mlist().filter(m => !isGlobal(m) && !m.declined && !m.accepted && !(m.parties || [])[1] && m.createdBy !== me);
  const byOpp = {};
  for (const m of mine) { const o = opp(m) || '_open'; (byOpp[o] = byOpp[o] || []).push(m); }
  const order = [...os.filter(u => byOpp[u]), ...os.filter(u => !byOpp[u])];
  const ns = needsIds();
  const sect = u => {
    const ms = (byOpp[u] || []).slice().sort((a, b) => { const r = x => ({ open: 0, due: 0, resolving: 0, disputed: 0, proposed: 1, settled: 2 }[status(x)] ?? 3); return r(a) - r(b) || settleT(a) - settleT(b); });
    const h = h2h(me, u), live = ms.filter(m => status(m) !== 'settled'), done = ms.filter(m => status(m) === 'settled');
    const net = pairTrades(me, u).reduce((a, t) => a + pnl(t, me), 0);
    return `<section class="duel" style="--c:${pcolor(u)}"><div class="duelh">${avatar(me)}<span class="dvs">vs</span>${avatar(u, 'lg')}<div class="dmeta2"><h3>${esc(pname(u))}${testTag(u)}</h3><span>${esc(rankTitle(u))}</span></div><div class="drec"><b class="num">${h.aw}–${h.bw}</b><span>your record</span></div><div class="drec"><b class="num ${net > 0 ? 'up' : net < 0 ? 'dn' : ''}">${sgn(net)}</b><span>net vs them</span></div><button class="btn" data-act="challenge" data-uid="${esc(u)}">Challenge</button></div>
      ${live.length ? `<div class="grid">${live.map((m, i) => cardHTML(m, ns, i)).join('')}</div>` : `<div class="empty" style="padding:22px">No live 1v1s with ${esc(pname(u))}. Start one.</div>`}
      ${done.length ? `<div class="rlist" style="margin-top:14px">${done.map(receiptHTML).join('')}</div>` : ''}</section>`;
  };
  const html = (openCh.length ? `<section class="duel" style="--c:#8a94a3"><div class="duelh"><div class="dmeta2"><h3>Open challenges</h3><span>Anyone can accept these</span></div></div><div class="grid">${openCh.map((m, i) => cardHTML(m, ns, i)).join('')}</div></section>` : '')
    + (byOpp._open ? `<section class="duel" style="--c:#8a94a3"><div class="duelh"><div class="dmeta2"><h3>Your open challenges</h3><span>Waiting for someone to accept</span></div></div><div class="grid">${byOpp._open.map((m, i) => cardHTML(m, ns, i)).join('')}</div></section>` : '')
    + (order.length ? order.filter(u => byOpp[u]).map(sect).join('') + (order.some(u => !byOpp[u]) ? `<section class="duel fresh" style="--c:#8a94a3"><div class="duelh"><div class="dmeta2"><h3>${order.some(u => byOpp[u]) ? 'Challenge someone new' : 'Start your first 1v1'}</h3><span>${order.filter(u => !byOpp[u]).length} ${order.filter(u => !byOpp[u]).length === 1 ? 'person' : 'people'} you haven't bet against yet</span></div></div><div class="newopps">${order.filter(u => !byOpp[u]).map(u => `<button class="nop" data-act="challenge" data-uid="${esc(u)}" style="--c:${pcolor(u)}">${avatar(u)}<span><b>${esc(pname(u))}</b>${testTag(u)}<small>${esc(rankTitle(u))}</small></span><i aria-hidden="true">${BOLT}</i></button>`).join('')}</div></section>` : '') : `<div class="empty"><h3>No friends here yet</h3>${S.role === 'admin' ? 'Invite someone from the <a href="#group">Group page</a> to start a 1v1.' : 'Ask your group admin for an invite link.'}</div>`);
  region($('#duelGrid'), JSON.stringify([me, S.vx.markets, S.vx.trades, S.vx.players, [...ns]]), html, animateCounts);
}
function boardHTML() {
  const me = S.me;
  if (loading() || (S.live && !S.ready)) return `<div style="grid-column:1/-1;text-align:center;color:#cdeee0;padding:30px 0">Loading your bets…</div>`;
  if (!P(me)) return S.readOnly ? `<div class="invite"><b>You're viewing these bets.</b> To join in, ask the owner to share this page with you as an <b>Editor</b>, then reload.</div>` : `<div class="invite"><b>Grab your seat at the table.</b> Pick a name and colour to start betting. <button class="btn sm" data-act="claim" style="margin-left:8px">Claim seat</button></div>`;
  const os = others();
  const rivals = os.length ? `<div class="rivals${os.length > 5 ? ' many' : ''}" role="group" aria-label="Scoreboard view"><span class="rl">Scoreboard</span>${os.length > 1 ? `<button class="rv glob" data-act="opp" data-uid="global" aria-pressed="${F.opp === 'global'}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3a3 3 0 0 1-3 4M7 5H4a3 3 0 0 0 3 4"/></svg><span>Global rankings</span></button>` : ''}${os.map(u => `<button class="rv" data-act="opp" data-uid="${esc(u)}" aria-pressed="${F.opp !== 'global' && (F.opp === u || (!os.includes(F.opp) && u === os[0]))}">${avatar(u, 'sm')}<span>vs ${esc(pname(u))}</span>${testTag(u)}</button>`).join('')}</div>` : '';
  if (F.opp === 'global' && os.length > 1) return rivals + arenaHTML();
  const o = os.includes(F.opp) ? F.opp : os[0];
  const sm = stats(me), so = o ? stats(o) : null, hh = o ? h2h(me, o) : { aw: 0, bw: 0, open: 0, settled: 0 };
  const flair = s => { const k = curStreak(s.seq); return k >= 2 ? `<span class="flair hot">${FLAME}On fire · ${k}</span>` : k <= -2 ? `<span class="flair cold">${SNOW}Ice cold · ${-k}</span>` : ''; };
  const side = (u, s, cls) => `<div class="side ${cls}" style="--glow:${pcolor(u)}">${avatar(u, 'lg').replace('<span class="av', '<span data-strike class="av')}<div><h2>${esc(pname(u))}</h2><div><span class="ttl">${esc(rankTitle(u))}</span>${flair(s)}</div><div class="rec">${s.w}–${s.l} overall${s.v ? ' · ' + s.v + ' void' : ''}</div><div class="bal"><span class="num ${s.realized > 0 ? 'up' : s.realized < 0 ? 'dn' : ''}" data-count="${s.realized}" data-fmt="s" data-key="pl-${esc(u)}">${sgn(s.realized)}</span><small style="color:#b9c6e4">bet profit</small></div><div class="rec">Balance ${fmtC(s.bal)}${s.debt ? ' · owes the bank ' + fmtC(s.debt) : ''}</div></div></div>`;
  const tot = hh.aw + hh.bw;
  const owedMe = iouList().filter(i => i.creditor === me && !i.paid && (!o || i.debtor === o)).length;
  const iOwe = iouList().filter(i => i.debtor === me && !i.paid && (!o || i.creditor === o)).length;
  const bail = canBail(me) ? `<div class="invite"><b>You're broke.</b> Take a ${fmtC(LOAN)}-coin bailout from the bank: half of each future win goes to paying back ${fmtC(LOAN_OWE)}. <button class="btn sm" data-act="bailout" style="margin-left:8px">Take bailout</button></div>` : '';
  return `${rivals}${side(me, sm, '')}
    <div class="vs">${BOLT}<div class="big"><span data-count="${hh.aw}" data-key="aw">${hh.aw}</span><i>–</i><span data-count="${hh.bw}" data-key="bw">${hh.bw}</span></div><div class="cap">${o ? 'Head to head' : 'Waiting for a rival'}</div><div class="tagline" id="tagline">${esc(punchline(punchIndex()))}</div></div>
    ${o ? side(o, so, 'r') : `<div class="side r"><span class="av lg" style="background:rgba(255,255,255,.15)">?</span><div><h2>Your friend</h2><div class="rec">Seat open</div></div></div>`}
    <div class="tug" aria-hidden="true"><span style="width:${tot ? hh.aw / tot * 100 : 50}%;background:${pcolor(me)}"></span><span style="width:${tot ? hh.bw / tot * 100 : 50}%;background:${o ? pcolor(o) : 'rgba(255,255,255,.2)'}"></span></div>
    <div class="bstats"><span><b>${hh.open}</b> bets live</span><span><b>${hh.settled}</b> settled</span><span><b>${owedMe}</b> IOUs owed to you</span><span><b>${iOwe}</b> you owe</span></div>
    ${bail}
    ${o ? '' : `<div class="invite"><b>Invite your friends.</b> ${S.live ? (S.role === 'admin' ? 'Make an invite link on the Group page and send it to them. They make an account and land right here.' : 'Ask your group admin for an invite link.') : 'Create an account to invite real friends.'} ${S.live && S.role === 'admin' ? '<a class="btn sm" href="#group" style="margin-left:8px">Invite friends</a>' : ''}</div>`}`;
}
function inboxRow(n) {
  if (n.k.startsWith('rl')) return rlInboxRow(n);
  if (n.k.startsWith('sv')) return svInboxRow(n);
  if (n.k === 'poolnew') return poolInboxRow(n);
  const m = n.m, me = S.me;
  let what = '', acts = '';
  if (n.k === 'pend') {
    const p = m.pending, who = esc(pname(p.by));
    if (p.kind === 'create') { what = `<b>${who}</b> ${m.createdBy === p.by ? 'proposed' : 'countered'} <b>${esc(m.title)}</b> at ${esc(fcPct(m, p.probs))}<div class="note">Settles ${settleStr(p.settleBy ? p : m)}${p.note ? ' · “' + esc(p.note) + '”' : ''}</div>${m.desc ? `<div class="note clamp2">${esc(m.desc)}</div>` : ''}`; acts = `<a class="btn sm" href="#m-${esc(m.id)}">Review terms</a><button class="btn sm solid-yes" data-act="accept-p" data-mid="${esc(m.id)}">Accept</button>`; }
    else if (p.kind === 'scope') { what = `<b>${who}</b> wants to make <b>${esc(m.title)}</b> global so the whole group can see it and bet${p.note ? '<div class="note">“' + esc(p.note) + '”</div>' : ''}`; acts = `<button class="btn sm solid-yes" data-act="accept-p" data-mid="${esc(m.id)}">Accept</button><a class="btn sm" href="#m-${esc(m.id)}">Look first</a><button class="btn sm ghost" data-act="decline-p" data-mid="${esc(m.id)}">Decline</button>`; }
    else if (p.kind === 'date') { what = `<b>${who}</b> wants to change when <b>${esc(m.title)}</b> settles: <s class="muted">${settleStr(m)}</s> → <b>${settleStr(p)}</b>${p.note ? '<div class="note">“' + esc(p.note) + '”</div>' : ''}`; acts = `<button class="btn sm solid-yes" data-act="accept-p" data-mid="${esc(m.id)}">Accept</button><button class="btn sm" data-act="counter-p" data-mid="${esc(m.id)}">Other date</button><button class="btn sm ghost" data-act="decline-p" data-mid="${esc(m.id)}">Decline</button>`; }
    else { what = `<b>${who}</b> wants to move <b>${esc(m.title)}</b> to ${esc(fcPct(m, p.probs))}${p.note ? '<div class="note">“' + esc(p.note) + '”</div>' : ''}`; acts = `<button class="btn sm solid-yes" data-act="accept-p" data-mid="${esc(m.id)}">Accept</button><button class="btn sm" data-act="counter-p" data-mid="${esc(m.id)}">Counter</button><button class="btn sm ghost" data-act="decline-p" data-mid="${esc(m.id)}">Decline</button>`; }
  } else if (n.k === 'trade') {
    const t = n.t, side = mySide(t) === 'y' ? 'Yes' : 'No', my = side === 'Yes' ? t.price : 100 - t.price;
    what = `<b>${esc(pname(t.by))}</b> ${t.open ? 'has an open offer: take' : 'offers you'} <b class="${side === 'Yes' ? 'side-y' : 'side-n'}">${side}</b>${m.type === 'multi' ? ' on ' + esc(olabel(m, t.oid)) : ''} in <b>${esc(m.title)}</b> at ${my}¢ ×${t.qty}<div class="note">You risk ${fmtC(myRiskIfTaken(t))} to win ${fmtC(risk(t, t.by))}${t.iou ? ' · loser buys ' + esc(t.iou) : ''}</div>`;
    acts = `<button class="btn sm solid-yes" data-act="accept-t" data-tid="${esc(t.id)}">Accept</button><button class="btn sm" data-act="counter-t" data-tid="${esc(t.id)}">Counter</button>${t.open ? '' : `<button class="btn sm ghost" data-act="decline-t" data-tid="${esc(t.id)}">Decline</button>`}`;
  } else if (n.k === 'settle') {
    const ou = parties(m).find(u => u !== me && m.votes && m.votes[u] && m.votes[u].res), ov = ou ? m.votes[ou] : null;
    what = n.st === 'disputed' ? `<b>${esc(m.title)}</b> is disputed.${ov ? ' ' + esc(pname(ou)) + ' says ' + esc(resLabel(m, ov.res)) + '.' : ''}` : ov && ov.res ? `<b>${esc(pname(ou))}</b> says <b>${esc(m.title)}</b> resolved <b>${esc(resLabel(m, ov.res))}</b>. Your call.` : `<b>${esc(m.title)}</b> hit its settle date. Time to call it.`;
    acts = `<a class="btn sm pri" href="#m-${esc(m.id)}">Settle</a>`;
  } else if (n.k === 'iou') {
    const i = n.i;
    what = `You owe <b>${esc(pname(i.creditor))}</b> <b>${esc(i.what)}</b><div class="note">Lost on ${esc(i.m ? i.m.title : 'a market')}</div>`;
    acts = `<button class="btn sm pri" data-act="paid" data-iou="${esc(i.id)}">Mark paid</button>`;
  }
  return `<div class="inrow ${n.k}"><span class="dot"></span><div class="what">${what}</div><div class="acts">${acts}</div></div>`;
}
function sparkPts(m, oid) {
  const r = result(m), pts = hist(m).map(h => ({ t: h.t, v: (h.probs && h.probs[oid]) ?? 0 }));
  if (r) pts.push({ t: settledAt(m), v: r === oid ? 100 : 0 });
  return pts;
}
function chgChip(m, oid) {
  const pp = prevProbs(m), c = curProbs(m)[oid];
  if (!pp || pp[oid] == null || c == null) return '';
  const d = Math.round(c - pp[oid]);
  return d ? `<span class="chg ${d > 0 ? 'up' : 'dn'} num">${d > 0 ? '▲' : '▼'} ${Math.abs(d)}</span>` : '';
}
function cardHTML(m, needSet, idx = 0) {
  if (isPool(m)) return poolCardHTML(m, needSet, idx);
  const st = status(m), cp = curProbs(m), r = result(m), id = esc(m.id), tc = CATS[m.cat] || '#8a94a3';
  const soon = st === 'open' && settleT(m) - now() < 7 * DAY;
  const hot = st === 'open' && (tradesOf(m.id).some(t => t.status === 'matched' && now() - t.matchedAt < 2 * DAY) || tradesOf(m.id).filter(t => t.status === 'matched').length >= 3);
  const right = needSet.has(m.id) ? '<span class="ymove">Your move</span>'
    : st === 'open' ? `<span class="cd${soon ? ' soon' : ''}" data-until="${settleT(m)}">${until(settleT(m))}</span>` : stChip(m);
  let mid = '', btns = '';
  if (m.type === 'multi') {
    const all = outs(m).map((o, i) => ({ ...o, i, v: cp[o.id] ?? 0 })).sort((a, b) => b.v - a.v), os = all.slice(0, 3);
    mid = `<div class="outs">${os.map(o => `<div class="orow"><i class="bar" style="width:${clamp(o.v, 0, 100)}%;background:${OCOLORS[o.i % OCOLORS.length]}"></i><span>${esc(o.label)}${r === o.id ? ' ✓' : ''}</span><b class="num">${pct(o.v)}</b></div>`).join('')}</div>`;
    btns = st === 'open' && inMarket(m) ? `<a class="btn tradeall" href="#m-${id}">Trade ${all.length} outcomes<span aria-hidden="true">→</span></a>` : (all.length > 3 ? `<div class="note">+${all.length - 3} more outcome${all.length - 3 === 1 ? '' : 's'}</div>` : '');
  } else {
    const p = Math.round(cp.y ?? 0), yp = clamp(p, 1, 99);
    mid = `<div class="codds"><div class="cbig num" data-flash="${id}">${r ? esc(resLabel(m, r)) : p + '%'}<small>${r ? 'resolved' : 'chance'}</small>${r ? '' : chgChip(m, 'y')}</div><div class="csp">${SB.spark ? SB.spark(sparkPts(m, 'y'), r === 'n' ? 'var(--no)' : 'var(--yes)', 160, 40) : ''}</div></div>`;
    if (st === 'open' && inMarket(m)) btns = `<div class="cbtns"><button class="btn yes" data-act="trade" data-mid="${id}" data-side="y" data-oid="y">Yes <span class="num">${yp}¢</span></button><button class="btn no" data-act="trade" data-mid="${id}" data-side="n" data-oid="y">No <span class="num">${100 - yp}¢</span></button></div>`;
  }
  if (st === 'proposed') btns = `<div class="note">${m.pending && m.pending.by === S.me ? 'Waiting for ' + esc(isGlobal(m) ? 'someone' : oppName(m)) + ' to accept' : 'Terms on the table: accept or counter'}</div>`;
  const nT = tradesOf(m.id).filter(t => t.status === 'matched').length, nC = Math.max(m._cc || 0, (commentIdx()[m.id] || []).length);
  return `<article class="card" data-mid="${id}" style="--tc:${tc};--i:${Math.min(idx, 12)}"><div class="ctop"><span class="cl">${catChip(m.cat)}${scopeChip(m)}</span><span class="cr">${hot ? `<span class="hotc">${FLAME}Hot</span>` : ''}${right}</span></div><div class="cbody"><a class="ctitle" href="#m-${id}">${esc(m.title)}</a>${m.desc ? `<p class="cctx">${esc(m.desc)}</p>` : ''}</div>${mid}${btns}<div class="cfoot">${vsLine(m)}<span class="num">${nT} bet${nT === 1 ? '' : 's'}${nC ? ` · ${nC} 💬` : ''}</span></div></article>`;
}
function spotHTML(m) {
  if (isPool(m)) return poolSpotHTML(m);
  const st = status(m), cp = curProbs(m), id = esc(m.id), tc = CATS[m.cat] || '#8a94a3';
  const nT = tradesOf(m.id).filter(t => t.status === 'matched').length;
  const last = hist(m).slice(-1)[0];
  let right;
  if (m.type === 'multi') {
    const os = outs(m).map((o, i) => ({ ...o, i, v: cp[o.id] ?? 0 })).sort((a, b) => b.v - a.v).slice(0, 4);
    right = `<div class="outs">${os.map(o => `<div class="orow"><i class="bar" style="width:${clamp(o.v, 0, 100)}%;background:${OCOLORS[o.i % OCOLORS.length]}"></i><span>${esc(o.label)}</span><b class="num">${pct(o.v)}</b></div>`).join('')}</div><a class="btn tradeall" href="#m-${id}">Trade outcomes<span aria-hidden="true">→</span></a>`;
  } else {
    const p = Math.round(cp.y ?? 0), yp = clamp(p, 1, 99);
    right = `<div class="sbig num" data-flash="${id}">${p}%<small>chance</small>${chgChip(m, 'y')}</div><div class="sspark">${SB.spark ? SB.spark(sparkPts(m, 'y'), 'var(--yes)', 320, 80) : ''}</div>${st === 'open' && inMarket(m) ? `<div class="cbtns"><button class="btn solid-yes" data-act="trade" data-mid="${id}" data-side="y" data-oid="y">Buy Yes ${yp}¢</button><button class="btn solid-no" data-act="trade" data-mid="${id}" data-side="n" data-oid="y">Buy No ${100 - yp}¢</button></div>` : ''}`;
  }
  return `<article class="card spot" data-mid="${id}" style="--tc:${tc}"><div class="spl"><div class="ctop"><span class="spk">${FLAME}Spotlight</span>${catChip(m.cat)}${scopeChip(m)}</div><a class="stitle" href="#m-${id}">${esc(m.title)}</a>${m.desc ? `<p class="sctx">${esc(m.desc)}</p>` : ''}<div class="smeta">${vsLine(m)}<span>${nT} bet${nT === 1 ? '' : 's'}</span>${last ? `<span>moved ${ago(last.t)}</span>` : ''}${st === 'open' ? `<span>settles in <b class="cd" data-until="${settleT(m)}">${until(settleT(m))}</b></span>` : ''}</div></div><div class="spr">${right}</div></article>`;
}
function receiptHTML(m) {
  const r = result(m), p = mPnl(m, S.me), tc = CATS[m.cat] || '#8a94a3';
  return `<a class="rrow" href="#m-${esc(m.id)}" style="--tc:${tc}"><i class="d"></i><span class="rt">${esc(m.title)}</span><span class="rres">${esc(resLabel(m, r))}</span><b class="num ${p > 0 ? 'up' : p < 0 ? 'dn' : 'muted'}">${p ? sgn(p) : '±0'}</b><span class="rdate num">${shortDay(settledAt(m))}</span></a>`;
}
function filtered() {
  const ns = needsIds();
  let list = mlist().filter(m => canSee(m));
  const kcnt = { all: 0, duel: 0, pool: 0 };
  for (const m of list) if (status(m) !== 'declined') { kcnt.all++; kcnt[isGlobal(m) ? 'pool' : 'duel']++; }
  if (F.kind !== 'all') list = list.filter(m => F.kind === 'pool' ? isGlobal(m) : !isGlobal(m));
  const grp = m => { const s = status(m); return s === 'due' || s === 'resolving' || s === 'disputed' ? 'settling' : s; };
  const cnt = { all: 0, needs: 0, open: 0, settling: 0, proposed: 0, settled: 0, declined: 0 };
  for (const m of list) { const g = grp(m); cnt[g]++; if (g !== 'declined') cnt.all++; if (ns.has(m.id)) cnt.needs++; }
  list = list.filter(m => F.st === 'all' ? grp(m) !== 'declined' : F.st === 'needs' ? ns.has(m.id) : grp(m) === F.st);
  if (F.cat !== 'all') list = list.filter(m => m.cat === F.cat);
  if (F.q) { const q = F.q.toLowerCase(); list = list.filter(m => (m.title + ' ' + (m.criteria || '') + ' ' + (m.desc || '')).toLowerCase().includes(q)); }
  const act2 = m => Math.max(m.createdAt || 0, ...(hist(m).map(h => h.t)));
  const rank = m => ({ open: 0, settling: 0, proposed: 1, settled: 2, declined: 3 }[grp(m)]);
  list.sort((a, b) => F.sort === 'new' ? b.createdAt - a.createdAt : F.sort === 'action' ? (tradesOf(b.id).length - tradesOf(a.id).length) || act2(b) - act2(a) : (rank(a) - rank(b)) || (rank(a) === 2 ? settledAt(b) - settledAt(a) : settleT(a) - settleT(b)));
  return { list, cnt, ns, kcnt };
}
function renderHome(v) {
  if (mounted !== 'home') {
    mounted = 'home';
    v.innerHTML = `<div class="wrap"><section class="fxvsec" id="fxLive" hidden></section><section class="rlvsec" id="rlLive" hidden></section></div><section class="board"><canvas class="bfx" aria-hidden="true"></canvas><div class="wrap" id="board"></div></section>
      <div class="below"><div class="wrap"><div class="loadnote" id="note"></div>
      <div class="hello" id="hello"></div>
      <section class="sec" id="inboxSec" hidden></section>
      <section class="sec rlsec" id="rlSec" hidden></section>
      <section class="sec mk">
        <div class="startbar" id="startbar"></div>
        <div class="mkhead"><h2>Markets <span class="cnt num" id="mkCnt"></span></h2><div class="tools"><label class="sbox"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input id="q" type="search" placeholder="Search" aria-label="Search markets"></label><select class="sortsel" id="sort" aria-label="Sort"><option value="soon">Ending soon</option><option value="new">Newest</option><option value="action">Most bets</option></select></div></div>
        <div class="kseg" id="kseg" role="group" aria-label="Kind of bet"></div>
        <div class="tabs2" id="stf"></div>
        <div class="cats" id="catf"></div>
        <div id="grid"></div>
      </section></div></div>`;
    const q = $('#q'); q.value = F.q; q.oninput = () => { F.q = q.value.trim(); render(); };
    const so = $('#sort'); so.value = F.sort; so.onchange = () => { F.sort = so.value; saveF(); render(); };
    mountStorm();
  }
  region($('#board'), JSON.stringify([S.vx.players, S.vx.trades, S.vx.markets, S.vx.ious, F.opp, S.ready, S.me]), boardHTML(), animateCounts);
  $('#note').textContent = S.slow && !S.ready ? "Can't reach your saved bets yet. Showing what's loaded so far; it'll catch up." : '';
  const ns = needs(), ib = $('#inboxSec');
  const rk = F.opp === 'global' ? ranking() : null;
  const bsec = $('#board').parentElement, mc = rk ? pcolor(rk[0] ? rk[0].u : S.me) : pcolor(S.me), oc = rk ? (rk[1] ? pcolor(rk[1].u) : '#9b51e0') : (() => { const os = others(); const o = os.includes(F.opp) ? F.opp : os[0]; return o ? pcolor(o) : '#5b6470'; })();
  bsec.style.setProperty('--me', mc); bsec.style.setProperty('--op', oc);
  const gr = greeting();
  region($('#hello'), JSON.stringify([P(S.me) && P(S.me).name, ns.length, gr, loading()]), P(S.me) && !loading() ? `<div><h2><span class="wave" aria-hidden="true">👋</span> ${gr}, <span class="nm" style="--me-c:${mc}">${esc(pname(S.me))}</span>.</h2><p>${ns.length ? ns.length + (ns.length === 1 ? ' thing needs' : ' things need') + ' you.' : 'Nothing needs you right now. Start some trouble?'} Next +${ALLOW} coins lands in <span class="cd num" data-until="${nextAllowance()}">${until(nextAllowance())}</span>.</p></div>${ns.length ? '' : '<button class="btn pri" data-act="new">New market</button>'}` : '');
  ib.hidden = !ns.length;
  region(ib, JSON.stringify(ns.map(n => [n.k, n.m && n.m.id, n.t && n.t.id, n.i && n.i.id, n.cc && n.cc.id, n.at])) + JSON.stringify([S.vx.players, inboxAll]), ns.length ? `<div class="sech"><h2>Your move</h2><span class="muted">${ns.length} waiting on you</span></div><div class="inbox">${(inboxAll ? ns : ns.slice(0, 8)).map(inboxRow).join('')}</div>${ns.length > 8 && !inboxAll ? `<button class="btn sm ghost more" data-act="inbox-all">Show all ${ns.length}</button>` : ''}` : '');
  const fv = $('#fxLive'), fh = fxBannerHTML(); fv.hidden = !fh;
  region(fv, fxBannerSig(), fh);
  const lv = $('#rlLive'), lh = rlLiveBannerHTML(); lv.hidden = !lh;
  region(lv, rlLiveSig(), lh);
  const rs = $('#rlSec'), rh = rlHomeHTML(); rs.hidden = !rh;
  region(rs, JSON.stringify([RL_T.map(k => S.vx[k]), S.vx.players, Math.floor(now() / 30000), S.me]), rh);
  const { list, cnt, ns: nset, kcnt } = filtered();
  const canMake = !!P(S.me) && !S.readOnly && !loading();
  region($('#startbar'), JSON.stringify([canMake, fxList().filter(m => fxState(m) === 'live' && fxInGroup(m.id)).length]), canMake ? `<button type="button" class="sb-t k-duel" data-act="new-kind" data-v="duel"><span class="sb-i">${SWORDS(19)}</span><span><b>Challenge a friend</b><small>1v1 · you set the odds</small></span></button><button type="button" class="sb-t k-pool" data-act="new-kind" data-v="pool"><span class="sb-i">${GLOBE(19)}</span><span><b>Start a pool</b><small>The whole group piles in</small></span></button><button type="button" class="sb-t k-rl" data-act="rl-new"><span class="sb-i">${RL_ICON(19)}</span><span><b>Rocket League night</b><small>Bet on your squad's run</small></span></button><a class="sb-t k-fx" href="#footy"><span class="sb-i">${BALL(20)}</span><span><b>Matchday</b><small>${(() => { const n = fxList().filter(m => fxState(m) === 'live' && fxInGroup(m.id)).length; return n ? n + ' of our games live now' : 'Premier League &amp; UCL vs the bank'; })()}</small></span></a>` : '');
  region($('#kseg'), JSON.stringify([kcnt, F.kind]), [['all', 'All bets', ''], ['duel', '1v1s', SWORDS(14)], ['pool', 'Pools', GLOBE(14)]].map(([k, l, ic]) => `<button type="button" class="k-${k}" data-act="f-kind" data-v="${k}" aria-pressed="${F.kind === k}">${ic}${l}<b class="num">${kcnt[k]}</b></button>`).join(''));
  $('#mkCnt').textContent = cnt.all ? String(cnt.all) : '';
  const tabs = [['all', 'All'], ['needs', 'Your move'], ['open', 'Open'], ['settling', 'Settling'], ['proposed', 'Proposed'], ['settled', 'Settled'], ['declined', 'Declined']].filter(([k]) => k === 'all' || cnt[k] || F.st === k);
  region($('#stf'), JSON.stringify([cnt, F.st]), tabs.map(([k, l]) => `<button class="${k === 'needs' ? 'alert' : ''}" data-act="f-st" data-v="${k}" aria-pressed="${F.st === k}">${l}<b class="num">${cnt[k]}</b></button>`).join(''));
  const cats = [...new Set(mlist().filter(m => !m.declined && canSee(m)).map(m => m.cat).filter(Boolean))];
  region($('#catf'), JSON.stringify([cats, F.cat]), cats.length > 1 ? ['all', ...cats].map(c => `<button class="tchip${c === 'all' ? ' tall' : ''}" data-act="f-cat" data-v="${esc(c)}" aria-pressed="${F.cat === c}" style="--tc:${c === 'all' ? 'var(--ink)' : CATS[c] || '#8a94a3'}">${c === 'all' ? 'All topics' : `<i></i>${esc(c)}`}</button>`).join('') : '');
  let gh;
  const grp = m => { const s = status(m); return s === 'settled' ? 'settled' : s === 'proposed' ? 'proposed' : 'live'; };
  if (loading()) gh = `<div class="grid">${Array.from({ length: 3 }, () => '<article class="card" style="min-height:230px;opacity:.5"></article>').join('')}</div>`;
  else if (!list.length) gh = mlist().some(m => canSee(m)) ? `<div class="empty"><h3>Nothing here</h3>No markets match this filter.</div>` : `<div class="empty"><h3>No markets yet</h3>Post a question, set the odds, and send it to your friend to accept or counter.<div class="tpls"><button class="btn pri" data-act="new">New market</button></div></div>`;
  else if (F.st === 'settled') gh = `<div class="rlist">${list.map(receiptHTML).join('')}</div>`;
  else if (F.st !== 'all') gh = `<div class="grid">${list.slice(0, liveShow).map((m, i) => cardHTML(m, nset, i)).join('')}</div>${list.length > liveShow ? `<button class="btn sm ghost more" data-act="more-live">Show ${Math.min(list.length - liveShow, 24)} more</button>` : ''}`;
  else {
    const live = list.filter(m => grp(m) === 'live'), prop = list.filter(m => grp(m) === 'proposed'), done = list.filter(m => grp(m) === 'settled');
    const act3 = m => Math.max(m.createdAt || 0, ...(hist(m).map(h => h.t)), ...tradesOf(m.id).map(t => t.matchedAt || 0));
    const spot = !F.q && F.cat === 'all' && live.length >= 3 ? live.filter(m => status(m) === 'open').sort((a, b) => act3(b) - act3(a))[0] : null;
    const rest = live.filter(m => m !== spot);
    let k = 0;
    gh = (spot ? spotHTML(spot) : '')
      + (rest.length ? `<div class="grp"><div class="grph"><h3><span class="pulse"></span>Live</h3><span class="num">${rest.length}</span></div><div class="grid">${rest.slice(0, liveShow).map(m => cardHTML(m, nset, k++)).join('')}</div>${rest.length > liveShow ? `<button class="btn sm ghost more" data-act="more-live">Show ${Math.min(rest.length - liveShow, 24)} more</button>` : ''}</div>` : '')
      + (prop.length ? `<div class="grp"><div class="grph"><h3>Waiting to start</h3><span class="num">${prop.length}</span></div><div class="grid">${prop.map(m => cardHTML(m, nset, k++)).join('')}</div></div>` : '')
      + (done.length ? `<div class="grp"><div class="grph"><h3>Settled</h3><span class="num">${done.length}</span></div><div class="rlist">${done.slice(0, 8).map(receiptHTML).join('')}</div>${done.length > 8 ? `<button class="btn sm ghost" data-act="f-st" data-v="settled" style="margin-top:8px">See all ${done.length} settled</button>` : ''}</div>` : '');
  }
  const gEl = $('#grid');
  if (!introDone && list.length && !loading()) { introDone = true; gEl.classList.add('intro'); setTimeout(() => gEl.classList.remove('intro'), 1800); }
  region(gEl, JSON.stringify([list.map(m => m.id), F.st, F.cat, !!F.q, S.vx.markets, S.vx.trades, S.vx.comments, S.vx.players, [...nset], S.loaded, liveShow]), gh);
  flashOdds();
}
const lastOdds = {};
function flashOdds() {
  for (const el of $$('[data-flash]')) {
    const m = S.markets[el.dataset.flash]; if (!m) continue;
    const v = curProbs(m)[m.type === 'multi' ? outs(m)[0]?.id : 'y'];
    const k = el.dataset.flash;
    if (lastOdds[k] != null && v != null && v !== lastOdds[k] && SB.flash) SB.flash(el, v > lastOdds[k] ? 'up' : 'down');
    lastOdds[k] = v;
  }
}

// ---------- market detail ----------
let chartI = null, T = null, R = { range: 'all' }, fcEdit = false, pendingTicket = null, threadShow = 80, liveShow = 24, inboxAll = false;
function chartOpts(m) {
  const h0 = hist(m), r = result(m), endT = r ? settledAt(m) : now();
  const h = isPool(m) ? h0.slice(pool(m).liveIdx) : h0;
  if (isPool(m)) {
    const series = outs(m).map((o, i) => {
      const pts = h.filter(e => e.probs && e.probs[o.id] != null).map(e => ({ t: e.t, v: e.probs[o.id] }));
      if (pts.length) pts.push({ t: endT, v: r && r !== 'void' ? (r === o.id ? 100 : 0) : pts[pts.length - 1].v });
      return { id: o.id, label: m.type === 'multi' ? o.label : 'Yes', color: m.type === 'multi' ? OCOLORS[i % OCOLORS.length] : 'var(--yes)', points: pts };
    });
    const sh = (pr, s) => m.type === 'multi' ? pr[s] ?? 0 : pr.y ?? 0;
    const markers = pool(m).feed.slice(pool(m).liveIdx).map((f, i) => ({ t: f.at, v: sh(h[i].probs, m.type === 'multi' ? f.side : 'y'), seriesId: m.type === 'multi' ? f.side : 'y', color: pcolor(f.u), label: `${pname(f.u)} +${fmtC(f.a)} on ${sideLabel(m, f.side)}${f.note ? ': “' + f.note + '”' : ''}` }));
    return { series, markers, range: R.range, endT, mode: 'pct', animate: true };
  }
  const series = outs(m).map((o, i) => {
    const pts = h.filter(e => e.probs && e.probs[o.id] != null).map(e => ({ t: e.t, v: e.probs[o.id] }));
    if (r && pts.length) pts.push({ t: endT, v: r === o.id ? 100 : (r === 'void' ? pts[pts.length - 1].v : 0) });
    return { id: o.id, label: m.type === 'multi' ? o.label : 'Yes', color: m.type === 'multi' ? OCOLORS[i % OCOLORS.length] : 'var(--yes)', points: pts };
  });
  const markers = tradesOf(m.id).filter(t => t.status === 'matched').map(t => ({ t: t.matchedAt, v: t.price, seriesId: t.oid, color: pcolor(t.by), label: `${pname(t.yes)} Yes vs ${pname(t.no)} No @ ${t.price}¢ ×${t.qty}${t.iou ? ' + ' + t.iou : ''}` }));
  return { series, markers, range: R.range, endT, mode: 'pct', animate: true };
}
function ticketDefaults(m, side = 'y', oid) {
  const o = oid && outs(m).some(x => x.id === oid) ? oid : outs(m)[0]?.id;
  const p = clamp(Math.round(curProbs(m)[o] ?? 50), 1, 99);
  return { mid: m.id, side, oid: o, price: side === 'y' ? p : 100 - p, qty: 10, iou: '' };
}
function mountMarket(v, m) {
  mounted = 'm:' + m.id; fcEdit = false; R.range = 'all'; threadShow = 80; fetchThread(m.id);
  if (chartI) { chartI.destroy(); chartI = null; }
  T = pendingTicket && pendingTicket.mid === m.id ? ticketDefaults(m, pendingTicket.side, pendingTicket.oid) : ticketDefaults(m);
  pendingTicket = null;
  v.innerHTML = `<div class="wrap"><a class="back" href="#markets">← All markets</a>
    <div class="dgrid"><div class="dmain">
      <div id="dHead"></div><div id="dPend"></div><div id="dOdds"></div>
      <div class="chartbox"><div class="fig" id="fig"></div><div class="ranges" id="ranges">${[['1w', '1W'], ['1m', '1M'], ['3m', '3M'], ['all', 'All']].map(([k, l]) => `<button data-r="${k}" aria-pressed="${k === 'all'}">${l}</button>`).join('')}</div></div>
      <div id="dOuts"></div>
      <div class="mbar" id="mbar"></div>
      <section class="blk"><h2>Resolves when</h2><div class="box" id="dTerms"></div></section>
      <section class="blk"><h2 id="dTapeH">${isPool(m) ? "Who's in" : 'Bets'}</h2><div id="dTape"></div></section>
      <section class="blk"><h2>Trash talk</h2><div class="thread" id="dThread"></div>
        <form class="compose" id="compose"><input class="inp" id="cIn" maxlength="600" placeholder="${esc(TAUNTS[Math.floor(Math.random() * TAUNTS.length)])}" aria-label="Message" autocomplete="off"><button class="btn pri" type="submit">Send</button></form></section>
    </div>
    <aside class="dside"><div id="dHow"></div><div id="dTicket"></div><div id="dSettle"></div><div id="dFc"></div><div id="dLine"></div><div id="dSlip"></div><div id="dScope"></div></aside></div></div>`;
  chartI = SB.chart ? SB.chart($('#fig'), chartOpts(m)) : null;
  $('#ranges').onclick = e => { const b = e.target.closest('[data-r]'); if (!b) return; R.range = b.dataset.r; $$('#ranges [data-r]').forEach(x => x.setAttribute('aria-pressed', x === b)); const mm = S.markets[m.id]; if (chartI && mm) chartI.set(chartOpts(mm)); };
  $('#compose').onsubmit = async e => {
    e.preventDefault(); const inp = $('#cIn'), t = inp.value.trim(); if (!t) return;
    if (!guard()) return;
    inp.value = '';
    try { await act.comment(m.id, t); } catch (err) { inp.value = t; }
  };
  const tk = $('#dTicket');
  tk.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || !T) return;
    const mm = S.markets[T.mid]; if (!mm || isPool(mm)) return;
    if (b.dataset.side) { if (b.dataset.side !== T.side) { T = { ...T, side: b.dataset.side, price: 100 - T.price }; renderMarket($('#view')); } return; }
    const q = b.dataset.q;
    if (q === 'mkt') { const p = clamp(Math.round(curProbs(mm)[T.oid] ?? 50), 1, 99); T.price = T.side === 'y' ? p : 100 - p; }
    else if (q === '-5' || q === '+5') T.price = clamp(T.price + +q, 1, 99);
    else if (q === 'dec') T.qty = Math.max(0, T.qty - 1);
    else if (q === 'inc') T.qty = Math.min(10000, T.qty + 1);
    else if (b.dataset.n) T.qty = +b.dataset.n;
    else if (b.dataset.iou != null) T.iou = T.iou === b.dataset.iou ? '' : b.dataset.iou;
    else if (b.id === 'tGo') return sendOffer(mm, b);
    syncTicket();
  });
  tk.addEventListener('input', e => {
    if (!T || isPool(S.markets[T.mid])) return;
    if (e.target.id === 'tPrice') T.price = +e.target.value;
    if (e.target.id === 'tQty') T.qty = clamp(Math.floor(+e.target.value.replace(/\D/g, '') || 0), 0, 10000);
    if (e.target.id === 'tIou') T.iou = e.target.value.slice(0, 60);
    syncTicket(e.target.id);
  });
  tk.addEventListener('change', e => { if (e.target.id === 'tTo' && T) { T.to = e.target.value || ''; renderMarket($('#view')); return; } if (e.target.id === 'tOut' && T) { const mm = S.markets[T.mid]; T = ticketDefaults(mm, T.side, e.target.value); T.qty = T.qty || 10; renderMarket($('#view')); } });
  for (const id of ['dFc', 'dLine']) wireOdds($('#' + id));
  window.scrollTo(0, 0);
}
function ticketHTML(m) {
  const st = status(m), o = opp(m);
  if (st === 'settled') {
    const r = result(m), mine = tradesOf(m.id).filter(t => t.status === 'matched').reduce((a, t) => a + pnl(t, S.me), 0);
    return `<div class="result"><div class="note" style="color:inherit;opacity:.7">Resolved</div><div class="big">${esc(resLabel(m, r))}</div>${isParty(m) ? `<div>You ${mine >= 0 ? 'won' : 'lost'} <b class="num">${fmtC(Math.abs(mine))}</b> coins on this market</div>` : ''}</div>`;
  }
  if (st === 'declined') return `<div class="box lock">This market was declined, so nothing is riding on it.</div>`;
  if (st === 'proposed') return `<div class="box lock"><b>Trading opens once the terms are agreed.</b>${m.pending && m.pending.by === S.me ? 'Waiting on ' + esc(isGlobal(m) ? 'someone to accept' : oppName(m)) + '.' : 'Accept or counter above.'}</div>`;
  if (isGlobal(m) && others().length < 1) return `<div class="box lock">Nobody else has joined yet, so there's no one to bet against.</div>`;
  if (!inMarket(m)) return `<div class="box lock">Only ${esc(pname(parties(m)[0]))} and ${esc(pname(parties(m)[1]))} can bet on this one.</div>`;
  if (S.readOnly) return `<div class="box lock">View only. Ask the owner to share this page with you as an Editor to place bets.</div>`;
  if (st !== 'open') return `<div class="box lock"><b>Betting is closed.</b>Time to settle it below.</div>`;
  const cp = curProbs(m), yp = clamp(Math.round(cp[T.oid] ?? 50), 1, 99);
  const multi = m.type === 'multi';
  return `<div class="box ticket">
    <div class="tside"><button class="y" data-side="y" aria-pressed="${T.side === 'y'}">Buy Yes <span class="num">${yp}¢</span></button><button class="n" data-side="n" aria-pressed="${T.side === 'n'}">Buy No <span class="num">${100 - yp}¢</span></button></div>
    <div class="tbody">
      ${multi ? `<div class="fld"><label for="tOut">Outcome</label><select id="tOut" class="inp">${outs(m).map(x => `<option value="${esc(x.id)}" ${x.id === T.oid ? 'selected' : ''}>${esc(x.label)} · ${pct(cp[x.id])}</option>`).join('')}</select></div>` : ''}
      ${isGlobal(m) ? `<div class="fld"><label for="tTo">Bet against</label><select id="tTo" class="inp"><option value="">Anyone (open offer)</option>${others().map(u => `<option value="${esc(u)}" ${u === T.to ? 'selected' : ''}>${esc(pname(u))}</option>`).join('')}</select><small class="fhint">Each bet is you against one person. Pick someone, or leave it open for whoever takes it first.</small></div>` : ''}
      <div class="fld"><div class="price"><span class="lbl">Your price</span><span class="pv num" id="tPv">${T.price}<small>¢</small></span></div><input type="range" id="tPrice" min="1" max="99" value="${T.price}" style="--fill:${T.side === 'y' ? 'var(--yes)' : 'var(--no)'}" aria-label="Your price in cents"><div class="quick"><button data-q="mkt">Current odds</button><button data-q="-5">−5¢</button><button data-q="+5">+5¢</button></div></div>
      <div class="fld"><label for="tQty">Contracts <span class="muted">· each pays the winner 100 coins</span></label><div class="stepper"><button data-q="dec" aria-label="One fewer">−</button><input id="tQty" class="inp num" inputmode="numeric" value="${T.qty}"><button data-q="inc" aria-label="One more">+</button></div><div class="quick">${[0, 1, 5, 10, 25, 50].map(n => `<button data-n="${n}" aria-pressed="${T.qty === n}">${n || 'None'}</button>`).join('')}</div></div>
      <div class="fld"><label for="tIou">Real-life stake <span class="muted">· optional</span></label><input id="tIou" class="inp" maxlength="60" placeholder="Loser buys…"><div class="quick" id="tIouQ">${IOU_PRESETS.map(p => `<button data-iou="${esc(p)}" aria-pressed="${T.iou === p}">${esc(p)}</button>`).join('')}</div></div>
      <div class="sum" id="tSum"></div>
      <button class="btn ${T.side === 'y' ? 'solid-yes' : 'solid-no'}" id="tGo">${isGlobal(m) && !T.to ? 'Post open offer' : 'Send offer to ' + esc(pname(isGlobal(m) ? T.to : o))}</button>
      <p class="note" style="margin:0">${isGlobal(m) && !T.to ? 'Any friend can take it. The first to accept gets the other side.' : esc(pname(isGlobal(m) ? T.to : o)) + ' has to accept before it counts, and can counter.'}</p>
    </div></div>`;
}
function syncTicket(from) {
  const m = T && S.markets[T.mid]; if (!m) return;
  const pr = $('#tPrice'); if (!pr) return;
  if (from !== 'tPrice') pr.value = T.price;
  paint(pr);
  $('#tPv').firstChild.textContent = T.price;
  const qi = $('#tQty'); if (from !== 'tQty') qi.value = T.qty;
  const ii = $('#tIou'); if (from !== 'tIou') ii.value = T.iou;
  $$('#dTicket [data-n]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.n === T.qty));
  $$('#dTicket [data-iou]').forEach(b => b.setAttribute('aria-pressed', b.dataset.iou === T.iou));
  const o = isGlobal(m) ? T.to : opp(m), mine = T.price * T.qty, theirs = (100 - T.price) * T.qty, avail = stats(S.me).avail, short = mine > avail;
  const lab = m.type === 'multi' ? esc(olabel(m, T.oid)) : '';
  const cond = T.side === 'y' ? (lab ? lab + ' wins' : 'it resolves Yes') : (lab ? lab + " doesn't win" : 'it resolves No');
  $('#tSum').innerHTML = `<div><span>You risk</span><b class="num">${fmtC(mine)}</b></div><div><span>${o ? esc(pname(o)) : 'Whoever takes it'} risks</span><b class="num">${fmtC(theirs)}</b></div><div><span>If ${cond}</span><b class="num win">+${fmtC(theirs)}</b></div><div><span>If not</span><b class="num lose">−${fmtC(mine)}</b></div>${T.iou ? `<div><span>Loser also buys</span><b>${esc(T.iou)}</b></div>` : ''}<div class="note">A good bet if you think the chance ${cond} is above <b>${T.price}%</b>. <button type="button" class="lnk" data-act="guide" data-step="calc">How betting works</button></div>`;
  $('#tSum').insertAdjacentHTML('beforeend', `<div class="${short ? 'dn' : 'muted'}" style="font-size:13.5px"><span>Free to bet</span><b class="num">${fmtC(Math.max(0, avail))}</b></div>${short ? `<div class="note dn">Not enough free coins. ${canBail(S.me) ? 'Take a bailout in your Ledger, wait for' : 'Wait for'} Monday's +${ALLOW}, or bet smaller.</div>` : ''}`);
  const go = $('#tGo'); go.disabled = (!T.qty && !T.iou) || short;
}
async function sendOffer(m, btn) {
  if (!guard()) return;
  if (!T.qty && !T.iou) return toast('Put something on it: coins or a real-life stake.');
  btn.disabled = true;
  try { await act.offer(m, { side: T.side, oid: T.oid, price: T.price, qty: T.qty, iou: T.iou.trim(), to: T.to || null }); T.iou = ''; syncTicket(); } catch (e) { /* shown */ }
  btn.disabled = false;
}
function pendHTML(m) {
  const me = S.me, out = [], o = opp(m);
  const p = m.pending;
  if (p && !m.declined) {
    const mine = p.by === me;
    const canAct = !mine && (inMarket(m) || (p.kind === 'create' && !(m.parties || [])[1]));
    const cur = curProbs(m);
    const diff = p.kind === 'scope' ? `<span><b>1v1</b> → <b>Pool</b></span><span>${Object.keys(S.players).filter(u => !P(u).gone).length} players will see it and can bet</span>` : p.kind === 'date' ? `<span>Settles <s>${settleStr(m)}</s> → <b>${settleStr(p)}</b></span>` : outs(m).map(x => { const a = p.kind === 'odds' ? cur[x.id] : null, b = (p.probs || {})[x.id]; return `<span>${m.type === 'multi' ? esc(x.label) + ' ' : 'Yes '}${a != null && a !== b ? `<s>${pct(a)}</s> → ` : ''}<b>${pct(b)}</b></span>`; }).join('');
    const title = p.kind === 'scope' ? (mine ? `Waiting for ${esc(pname(o))} to agree to make this global` : `${esc(pname(p.by))} wants to make this bet global`) : p.kind === 'create' ? (mine ? `Waiting for ${esc(isGlobal(m) ? 'someone' : oppName(m))} to accept your terms` : `${esc(pname(p.by))} ${m.createdBy === p.by ? 'proposed' : 'countered with'} these terms`) : p.kind === 'date' ? (mine ? `Waiting for ${esc(pname(o))} to accept the new settle date` : `${esc(pname(p.by))} wants to change the settle date`) : (mine ? `Waiting for ${esc(pname(o))} to accept your line move` : `${esc(pname(p.by))} wants to move the line`);
    const acts = canAct && !S.readOnly ? `<button class="btn solid-yes" data-act="accept-p" data-mid="${esc(m.id)}">Accept</button>${p.kind === 'scope' ? '' : `<button class="btn" data-act="counter-p" data-mid="${esc(m.id)}">Counter</button>`}<button class="btn ghost" data-act="decline-p" data-mid="${esc(m.id)}">Decline</button>`
      : mine && !S.readOnly ? `${p.kind === 'scope' ? '' : `<button class="btn" data-act="counter-p" data-mid="${esc(m.id)}">Edit</button>`}<button class="btn ghost" data-act="withdraw-p" data-mid="${esc(m.id)}">Withdraw</button>` : '';
    out.push(`<div class="pend"><h3>${title}</h3><div class="diff">${diff}${p.kind === 'create' ? `<span>Settles <b>${settleStr(p.settleBy ? p : m)}</b></span>` : ''}</div>${p.kind === 'create' && p.criteria && p.criteria !== m.criteria ? `<div class="note">Edited terms: ${esc(p.criteria)}</div>` : ''}${p.note ? `<div class="note">“${esc(p.note)}”</div>` : ''}${p.kind === 'create' && canAct ? `<div class="note pexp">Accepting agrees on the question, the odds, the date and how it's decided. No coins move yet: those only move when someone's bet is accepted.</div>` : ''}<div class="acts">${acts}</div></div>`);
  }
  for (const t of tradesOf(m.id).filter(t => t.status === 'offered' && (t.yes === me || t.no === me || (t.open && inMarket(m))) && status(m) === 'open')) {
    const side = mySide(t) === 'y' ? 'Yes' : 'No', my = side === 'Yes' ? t.price : 100 - t.price, theirs = t.by === me ? (side === 'Yes' ? t.no : t.yes) : t.by;
    if (t.open && t.by === me) { out.push(`<div class="pend" style="background:var(--panel);border-color:var(--line)"><h3>Your open offer: <span class="${side === 'Yes' ? 'side-y' : 'side-n'}">${side}</span>${m.type === 'multi' ? ' on ' + esc(olabel(m, t.oid)) : ''} at ${my}¢ ×${t.qty}${t.iou ? ' + ' + esc(t.iou) : ''}</h3><div class="note">Waiting for any friend to take it.</div><div class="acts"><button class="btn sm ghost" data-act="cancel-t" data-tid="${esc(t.id)}">Cancel offer</button></div></div>`); continue; }
    const lab = m.type === 'multi' ? ' on ' + esc(olabel(m, t.oid)) : '';
    if (t.turn === me || (t.open && t.by !== me)) out.push(`<div class="pend"><h3>${esc(pname(t.by))} ${t.open ? 'has an open offer: take' : 'offers you'} <span class="${side === 'Yes' ? 'side-y' : 'side-n'}">${side}</span>${lab} at ${my}¢ ×${t.qty}</h3><div class="diff"><span>You risk <b>${fmtC(myRiskIfTaken(t))}</b></span><span>${esc(pname(theirs))} risks <b>${fmtC(risk(t, theirs))}</b></span>${t.iou ? `<span>Loser buys <b>${esc(t.iou)}</b></span>` : ''}</div><div class="note pexp">Accept and you're on <b>${side}</b>${lab}: if it goes your way you win <b class="num">+${fmtC(risk(t, theirs))}</b>, if not you lose <b class="num">${fmtC(myRiskIfTaken(t))}</b>. Your coins are held until it settles.</div><div class="acts"><button class="btn solid-yes" data-act="accept-t" data-tid="${esc(t.id)}">Accept bet</button><button class="btn" data-act="counter-t" data-tid="${esc(t.id)}">Counter</button>${t.open ? '' : `<button class="btn ghost" data-act="decline-t" data-tid="${esc(t.id)}">Decline</button>`}</div></div>`);
    else out.push(`<div class="pend" style="background:var(--panel);border-color:var(--line)"><h3>Your offer: <span class="${side === 'Yes' ? 'side-y' : 'side-n'}">${side}</span>${lab} at ${my}¢ ×${t.qty}${t.iou ? ' + ' + esc(t.iou) : ''}</h3><div class="note">Waiting on ${esc(pname(theirs))}.</div><div class="acts"><button class="btn sm ghost" data-act="cancel-t" data-tid="${esc(t.id)}">Cancel offer</button></div></div>`);
  }
  if (status(m) === 'disputed') {
    const v = m.votes || {};
    out.push(`<div class="pend disp"><h3>Disputed</h3><div class="diff">${parties(m).map(u => `<span>${esc(pname(u))} says <b>${esc(resLabel(m, v[u].res))}</b></span>`).join('')}</div><div class="note">Talk it out in the thread, then change your vote below. If you still can't agree, call it void.</div></div>`);
  }
  return out.join('');
}
function settleHTML(m) {
  const st = status(m);
  if (!m.accepted || m.declined) return '';
  const party = isParty(m) && !S.readOnly, v = m.votes || {};
  const opts = (m.type === 'multi' ? outs(m).map(o => [o.id, o.label]) : [['y', 'Yes'], ['n', 'No']]).concat([['void', 'Void']]);
  const btns = party ? `<div class="res">${opts.map(([k, l]) => `<button class="btn sm ${k === 'y' ? 'yes' : k === 'n' ? 'no' : ''}" data-act="vote" data-mid="${esc(m.id)}" data-res="${esc(k)}" aria-pressed="${v[S.me] && v[S.me].res === k}" ${v[S.me] && v[S.me].res === k ? 'style="outline:2px solid var(--ink)"' : ''}>${esc(l)}</button>`).join('')}</div>` : '';
  const votes = `<div class="votes">${parties(m).map(u => `<div class="vote"><span class="who">${avatar(u, 'sm')}${esc(pname(u))}</span>${v[u] && v[u].res ? `<b>${esc(resLabel(m, v[u].res))}</b>` : '<span class="muted">No call yet</span>'}</div>`).join('')}</div>`;
  if (st === 'settled') {
    const rows = parties(m).map(u => { const p = mPnl(m, u); return `<div class="vote"><span class="who">${avatar(u, 'sm')}${esc(pname(u))}</span><b class="num ${p > 0 ? 'up' : p < 0 ? 'dn' : ''}">${sgn(p)}</b></div>`; }).join('');
    return `<div class="box"><h3>Final score</h3><div class="votes">${rows}</div>${party ? `<p class="note" style="margin:10px 0 0">Made a mistake? <button class="btn sm ghost" data-act="unvote" data-mid="${esc(m.id)}">Take back my call</button></p>` : ''}</div>`;
  }
  if (st === 'open') return party ? `<details class="box"><summary style="cursor:pointer;font-weight:700">Already happened? Settle early</summary><div style="display:grid;gap:12px;margin-top:12px"><p class="note" style="margin:0">Both of you have to make the same call for it to settle.</p>${btns}${votes}</div></details>` : '';
  return `<div class="box"><h3>${st === 'disputed' ? 'Change your call?' : st === 'resolving' ? 'Settling' : 'Time to settle'}</h3><p class="note" style="margin:0 0 12px">${isGlobal(m) ? 'Everyone with a bet on it calls the outcome. When all the calls match, it settles.' : 'Both of you call the outcome. Same call and it settles; different calls and it\'s disputed.'}</p>${btns}<div style="margin-top:12px">${votes}</div></div>`;
}
function fcHTML(m) {
  if (!P(S.me) || m.declined) return '';
  if (S.as) return `<div class="box"><h3>Secret forecast</h3><p class="note" style="margin:0">Test players can't seal forecasts. Switch back to yourself to seal one.</p></div>`;
  const st = status(m), fc = S.myFc[m.id];
  const seals = Object.values(S.seals).filter(s => s && s.marketId === m.id && s.uid !== S.me);
  const lockIcon = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  const sealList = seals.length ? seals.map(s => `<div class="seal">${lockIcon}<span><b>${esc(pname(s.uid))}</b> sealed a forecast ${ago(s.at)}</span></div>`).join('') : `<p class="note" style="margin:0">No one else has sealed a forecast yet.</p>`;
  if (st === 'settled') {
    const rv = Object.values(S.reveals).filter(r => r && r.marketId === m.id);
    const rows = rv.map(r => { const s = brier(m, r.probs); return `<div class="vote"><span class="who">${avatar(r.uid, 'sm')}${esc(pname(r.uid))}</span><span>${esc(fcPct(m, r.probs))} · <b class="num">${s == null ? '–' : s.toFixed(1)}</b></span></div>`; }).join('');
    return `<div class="box"><h3>Secret forecasts revealed</h3>${rows ? `<div class="votes">${rows}</div><p class="note" style="margin:10px 0 0">Score out of 100. Higher is sharper.</p>` : '<p class="note" style="margin:0">Nobody sealed a forecast on this one.</p>'}</div>`;
  }
  const locked = Object.values(m.votes || {}).some(v => v && v.res);
  if (locked) return `<div class="box"><h3>Secret forecasts</h3><p class="note" style="margin:0 0 10px">Locked while it settles. Revealed and scored once it's final.</p>${fc ? `<div class="seal">${lockIcon}<span>Yours: <b>${esc(fcPct(m, fc.probs))}</b></span></div>` : ''}${sealList}</div>`;
  const edit = fcEdit || !fc;
  return `<div class="box"><h3>Secret forecast</h3><p class="note" style="margin:0 0 12px">What do you really think? Only you see it until the market settles, then it's scored.</p>
    ${fc && !edit ? `<div class="seal">${lockIcon}<span>Sealed at <b>${esc(fcPct(m, fc.probs))}</b> · ${ago(fc.at)}</span><button class="btn sm ghost" data-act="fc-edit" style="margin-left:auto">Change</button></div>` : ''}
    ${edit ? `<div style="display:grid;gap:10px">${oddsEditor(m, fc ? fc.probs : curProbs(m))}<button class="btn pri" data-act="seal" data-mid="${esc(m.id)}">${fc ? 'Reseal' : 'Seal my forecast'}</button></div>` : ''}
    <div style="display:grid;gap:8px;margin-top:12px">${sealList}</div></div>`;
}
function lineHTML(m) {
  if (!tradable(m) || m.pending) return '';
  return `<details class="box"><summary style="cursor:pointer;font-weight:700">Move the line</summary><div style="display:grid;gap:10px;margin-top:12px"><p class="note" style="margin:0">Agreed new odds in real life? Propose them and ${esc(pname(opp(m)))} confirms.</p>${oddsEditor(m, curProbs(m))}<input class="inp" id="lNote" maxlength="140" placeholder="Why it moved (optional)" aria-label="Why it moved"><button class="btn pri" data-act="line" data-mid="${esc(m.id)}">Propose new odds</button></div></details>`;
}
const whoCell = u => u ? `<span class="who">${avatar(u, 'sm')}${esc(pname(u))}</span>` : '<span class="muted">Open seat</span>';
function tapeHTML(m) {
  const ts = tradesOf(m.id).filter(t => t.status === 'matched' || t.status === 'offered');
  if (!ts.length) return `<div class="empty" style="padding:22px">No bets yet. ${tradable(m) ? 'Make the first offer.' : ''}</div>`;
  const multi = m.type === 'multi';
  return `<div class="scroll"><table class="stack"><thead><tr><th>When</th><th>Yes</th><th>No</th>${multi ? '<th>Outcome</th>' : ''}<th class="r">Price</th><th class="r">Contracts</th><th>Stakes</th><th>Status</th></tr></thead><tbody>${ts.map(t => {
    const w = tradeWinner(t);
    const stx = t.status === 'offered' ? `<span class="st proposed">${t.open ? 'Open to anyone' : 'Waiting on ' + esc(pname(t.turn))}</span>` : w === 'void' ? '<span class="st">Void</span>' : w ? `<span class="who">${avatar(w, 'sm')}won ${fmtC(risk(t, w === t.yes ? t.no : t.yes))}</span>` : '<span class="st open">Live</span>';
    return `<tr${t.matchedAt && now() - t.matchedAt < 8000 ? ' class="new"' : ''}><td data-l="When" class="num">${ago(t.matchedAt || t.at)}</td><td data-l="Yes">${whoCell(t.yes)}</td><td data-l="No">${whoCell(t.no)}</td>${multi ? `<td data-l="Outcome">${esc(olabel(m, t.oid))}</td>` : ''}<td data-l="Price" class="r num">${t.price}¢</td><td data-l="Contracts" class="r num">${t.qty}</td><td data-l="Stakes"><span><span class="num">${fmtC(risk(t, t.yes))} vs ${fmtC(risk(t, t.no))}</span>${t.iou ? ' + ' + esc(t.iou) : ''}</span></td><td data-l="Status">${stx}</td></tr>`;
  }).join('')}</tbody></table></div>`;
}
function threadHTML(m) {
  const all = (commentIdx()[m.id] || []).slice().sort((a, b) => a.at - b.at);
  if (!all.length) return `<p class="note" style="margin:0">Quiet in here. Start the trash talk.</p>`;
  const cs = all.slice(-threadShow), more = all.length - cs.length;
  return (more > 0 ? `<button class="btn sm ghost more" data-act="more-thread">Show ${Math.min(more, 80)} earlier</button>` : '') + cs.map(c => {
    const re = c.react || {};
    const btn = e => { const n = (re[e] || []).length, on = (re[e] || []).includes(S.me); return `<button class="${n ? '' : 'add'}" data-act="react" data-cid="${esc(c.id)}" data-e="${e}" aria-pressed="${on}" aria-label="React ${e}">${e}${n ? ' <span class="num">' + n + '</span>' : ''}</button>`; };
    return `<div class="cmt ${c.by === S.me ? 'me' : ''}">${avatar(c.by)}<div><div class="meta">${esc(pname(c.by))} · ${ago(c.at)}${c.by === S.me ? ` · <button class="btn ghost sm" style="min-height:24px;padding:0 4px;font-size:12px" data-act="delc" data-cid="${esc(c.id)}">delete</button>` : ''}</div><div class="bub">${esc(c.text)}</div><div class="reacts">${REACTS.map(btn).join('')}</div></div></div>`;
  }).join('');
}
function renderMarket(v) {
  const m0 = S.markets[route.id], m = m0 && canSee(m0) ? m0 : null;
  if (m0 && !m) { mounted = 'priv:' + m0.id; v.innerHTML = `<div class="wrap sec"><a class="back" href="#markets">← All markets</a><div class="empty"><h3>This one's a private 1v1</h3>Only the two players in it can see it.</div></div>`; return; }
  if (!m) {
    if (mounted !== 'nf:' + route.id) { mounted = 'nf:' + route.id; if (chartI) { chartI.destroy(); chartI = null; } }
    v.innerHTML = `<div class="wrap sec"><a class="back" href="#markets">← All markets</a><div class="empty"><h3>${loading() ? 'Loading…' : 'Market not found'}</h3>${loading() ? '' : 'It may have been deleted.'}</div></div>`;
    return;
  }
  if (mounted !== 'm:' + m.id) mountMarket(v, m);
  const st = status(m), cp = curProbs(m), r = result(m);
  const rn = (m.renames || []).slice(-1)[0];
  region($('#dHead'), JSON.stringify([parties(m), m.scope, m.dates, m.scopes, m.title, m.desc, m.cat, st, m.parties, m.settleBy, m.settleTs, S.vx.players, m.createdBy, m.renames, S.readOnly]), `<div class="dhero" style="--tc:${CATS[m.cat] || '#8a94a3'}"><div class="dhead">${catChip(m.cat)}${scopeChip(m)}${stChip(m)}${canRename(m) ? `<button class="btn sm ghost rnbtn" data-act="rename" data-mid="${esc(m.id)}"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>Edit</button>` : ''}</div><h1 class="dtitle">${esc(m.title)}</h1>${m.desc ? `<p class="dctx">${esc(m.desc)}</p>` : ''}<div class="dmeta">${vsLine(m)}<span>Settles <b>${settleStr(m)}</b>${st === 'open' ? ` · <span class="cd" data-until="${settleT(m)}">${until(settleT(m))}</span>` : ''}</span>${rn ? `<span>Renamed by ${esc(pname(rn.by))} ${ago(rn.at)} · was “${esc(rn.from)}”</span>` : ''}${(m.scopes || []).length ? `<span>Went global ${ago(m.scopes[m.scopes.length - 1].at)}: ${esc(pname(m.scopes[m.scopes.length - 1].by))} asked, ${esc(pname(m.scopes[m.scopes.length - 1].ok))} agreed</span>` : ''}${(m.dates || []).length ? `<span>Date moved from ${esc(/^\d{4}-\d\d-\d\d$/.test(m.dates[m.dates.length - 1].from) ? dayStr(parseDay(m.dates[m.dates.length - 1].from)) : m.dates[m.dates.length - 1].from)}</span>` : ''}</div></div>`);
  const pl = isPool(m);
  if (pl) {
    const p = pool(m);
    region($('#dPend'), JSON.stringify([m.votes, m.declined, st, p.rows.map(x => [x.member, x.amount]), S.vx.players, S.readOnly, r, bettingOpen(m), m.accepted, m.note]), poolPendHTML(m));
    region($('#dOdds'), JSON.stringify(['pool', p.sides, p.rows.map(x => x.member), st, r, bettingOpen(m), p.closeAt, S.vx.players, m.accepted]), poolTopHTML(m), el => { animateCounts(el); poolBarsGo(el); });
  } else region($('#dPend'), JSON.stringify([m.pending, m.votes, m.declined, tradesOf(m.id).filter(t => t.status === 'offered'), st, S.vx.players, S.readOnly]), pendHTML(m));
  const tapeH = $('#dTapeH'); if (tapeH) tapeH.textContent = pl ? "Who's in" : 'Bets';
  const oddsSig = JSON.stringify([cp, st, r, m.type]);
  if (!pl) region($('#dOdds'), oddsSig, m.type === 'multi'
    ? `<div class="oddhead" style="margin-bottom:10px"><div class="legend">${outs(m).map((o, i) => `<span><i style="background:${OCOLORS[i % OCOLORS.length]}"></i>${esc(o.label)} <b class="num">${pct(cp[o.id])}</b>${r === o.id ? ' ✓' : ''}</span>`).join('')}</div></div>`
    : `<div class="oddhead"><div class="oddbig num" data-flash="${esc(m.id)}">${r ? esc(resLabel(m, r)) : `<span data-count="${Math.round(cp.y ?? 0)}" data-key="odds-${esc(m.id)}">${Math.round(cp.y ?? 0)}</span>%`}<small>${r ? 'resolved' : 'chance'}</small></div>${r ? '' : chgHTML(m, 'y')}</div>`);
  if (!pl) animateCounts($('#dOdds'));
  flashOdds();
  $('.chartbox').hidden = pl ? !pool(m).twoSided : !m.accepted;
  const cs = JSON.stringify([hist(m), tradesOf(m.id).filter(t => t.status === 'matched').map(t => [t.id, t.matchedAt]), r, S.vx.players]);
  if (chartI && $('#fig').dataset.sig !== hash(cs)) { $('#fig').dataset.sig = hash(cs); chartI.set(chartOpts(m)); }
  region($('#dOuts'), JSON.stringify([m.type, cp, st, pl]), m.type === 'multi' && !pl ? `<div class="blk" style="margin-top:16px"><div class="scroll"><table><thead><tr><th>Outcome</th><th class="r">Chance</th><th></th></tr></thead><tbody>${outs(m).map((o, i) => { const p = clamp(Math.round(cp[o.id] ?? 0), 1, 99); return `<tr><td><span class="who"><i style="width:10px;height:10px;border-radius:50%;background:${OCOLORS[i % OCOLORS.length]};display:inline-block"></i>${esc(o.label)}</span></td><td class="r num" style="font-weight:800;font-size:18px">${pct(cp[o.id])}</td><td class="r">${tradable(m) ? `<span style="display:inline-flex;gap:6px"><button class="btn sm yes" data-act="trade" data-mid="${esc(m.id)}" data-side="y" data-oid="${esc(o.id)}">Yes ${p}¢</button><button class="btn sm no" data-act="trade" data-mid="${esc(m.id)}" data-side="n" data-oid="${esc(o.id)}">No ${100 - p}¢</button></span>` : ''}</td></tr>`; }).join('')}</tbody></table></div></div>` : '');
  if (pl && awaitingAccept(m)) region($('#mbar'), JSON.stringify(['pool-acc', m.createdBy === S.me, S.readOnly]), m.createdBy !== S.me && P(S.me) && !S.readOnly ? `<button class="btn pri" data-act="pool-accept" data-mid="${esc(m.id)}">Accept the terms</button>` : '');
  else if (pl) region($('#mbar'), JSON.stringify(['pool', bettingOpen(m), pool(m).live, cp, !!pool(m).by[S.me], S.readOnly]), bettingOpen(m) && P(S.me) && !S.readOnly && (pool(m).live || m.createdBy !== S.me) ? (pool(m).by[S.me] ? `<button class="btn pri" data-act="pool-join" data-mid="${esc(m.id)}">Add to your bet</button>` : m.type === 'multi' || !pool(m).live ? `<button class="btn pri" data-act="pool-join" data-mid="${esc(m.id)}" data-side="${esc(otherSide(m))}">${pool(m).live ? 'Join the pool' : 'Bet against ' + esc(pname(m.createdBy))}</button>` : ['y', 'n'].map(k => `<button class="btn ${k === 'y' ? 'solid-yes' : 'solid-no'}" data-act="pool-join" data-mid="${esc(m.id)}" data-side="${k}">Join ${k === 'y' ? 'Yes' : 'No'} ${Math.round(poolShare(m, k) * 100)}%</button>`).join('')) : '');
  else region($('#mbar'), JSON.stringify([tradable(m), cp]), tradable(m) && m.type !== 'multi' ? `<button class="btn solid-yes" data-act="trade" data-mid="${esc(m.id)}" data-side="y" data-oid="y">Buy Yes ${clamp(Math.round(cp.y ?? 50), 1, 99)}¢</button><button class="btn solid-no" data-act="trade" data-mid="${esc(m.id)}" data-side="n" data-oid="y">Buy No ${100 - clamp(Math.round(cp.y ?? 50), 1, 99)}¢</button>` : '');
  region($('#dTerms'), JSON.stringify([m.criteria, m.desc, m.settleBy, m.settleTs, m.createdAt, m.createdBy, S.vx.players, m.type, m.outcomes]), `<div class="terms">${esc(m.criteria || 'No resolution terms written yet.')}</div><div class="kv"><div>Settles by<b>${settleStr(m)}</b></div><div>Proposed by<b>${esc(pname(m.createdBy))}</b></div><div>Opened<b>${dayStr(m.createdAt || now())}</b></div><div>Market type<b>${m.type === 'multi' ? outs(m).length + ' outcomes' : 'Yes / No'}</b></div></div>`);
  if (pl) region($('#dTape'), JSON.stringify(['pool', pool(m).feed, S.vx.players, Math.floor(now() / 60000)]), poolFeedHTML(m));
  else region($('#dTape'), JSON.stringify([tradesOf(m.id), r, S.vx.players]), tapeHTML(m));
  region($('#dThread'), JSON.stringify([(commentIdx()[m.id] || []).map(c => [c.id, c.react, c.text]), S.vx.players, threadShow]), threadHTML(m));
  if (pl) { if (region($('#dTicket'), JSON.stringify(['pool', m.id, PT && PT.mid === m.id ? PT.side : '', st, bettingOpen(m), pool(m).sides, pool(m).by[S.me], pool(m).live, stats(S.me).bal, stats(S.me).avail, S.vx.players, S.readOnly, r]), poolTicketHTML(m))) syncPoolTicket(); }
  else if (region($('#dTicket'), JSON.stringify([m.id, st, m.parties, T.to, T.side, T.oid, S.vx.players, S.readOnly, m.outcomes, st === 'settled' ? tradesOf(m.id) : 0, cp[T.oid]]), ticketHTML(m))) syncTicket();
  region($('#dSettle'), JSON.stringify([m.votes, st, m.parties, S.vx.players, S.readOnly, st === 'settled' ? tradesOf(m.id) : 0, pl ? [pool(m).rows.map(x => [x.member, x.amount]), pool(m).live] : 0]), pl ? poolSettleHTML(m) : settleHTML(m));
  region($('#dFc'), JSON.stringify([S.myFc[m.id], fcEdit, st, Object.values(S.seals).filter(s => s && s.marketId === m.id), Object.values(S.reveals).filter(x => x && x.marketId === m.id), Object.keys(m.votes || {}).filter(k => m.votes[k]), !!P(S.me), st === 'settled' ? 1 : 0]), fcHTML(m), el => $$('input[type=range]', el).forEach(paint));
  region($('#dLine'), JSON.stringify([tradable(m), !!m.pending, m.id, st === 'open' ? cp : 0]), lineHTML(m), el => $$('input[type=range]', el).forEach(paint));
  const how = $('#dHow'); if (how) region(how, JSON.stringify([m.id, isGlobal(m), pl, m.accepted, m.acceptedBy, m.createdBy, (m.parties || [])[1], S.vx.players, status(m) === 'settled', pl && pool(m).closeAt]), isGlobal(m) && status(m) !== 'settled' ? (pl ? howPoolHTML(m) : howGlobalHTML(m)) : '');
  const gb = canGoGlobal(m) ? goGlobalBlock(m) : '';
  region($('#dScope'), JSON.stringify([canGoGlobal(m), S.readOnly, gb]), canGoGlobal(m) && !S.readOnly ? `<div class="goglob"><button class="btn" style="width:100%" data-act="go-global" data-mid="${esc(m.id)}"${gb ? ' disabled' : ''}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>Make it global</button><p class="note">${gb ? esc(gb) : `Turns it into a pool the whole group can join. ${esc(oppName(m))} has to agree.`}</p></div>` : '');
  region($('#dSlip'), m.id + pl, `<button class="btn" style="width:100%" data-act="${pl ? 'pool-share' : 'slip'}" data-mid="${esc(m.id)}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/></svg>${pl ? 'Share the pool' : 'Share a bet slip'}</button>`);
}

// ---------- ledger ----------
let VP = null, ledChart = null;
function playerChips() {
  const ids = [S.me, ...others()].filter(u => S.players[u]);
  if (!VP || !S.players[VP]) VP = S.players[S.me] ? S.me : ids[0];
  return ids.length > 1 ? `<div class="ptog${ids.length > 6 ? ' many' : ''}">${ids.map(u => `<button class="chip" data-act="vp" data-uid="${esc(u)}" aria-pressed="${u === VP}">${u === S.me ? 'You' : esc(pname(u))}</button>`).join('')}</div>` : '';
}
function renderLedger(v) {
  if (mounted !== 'ledger') {
    mounted = 'ledger'; if (chartI) { chartI.destroy(); chartI = null; } if (ledChart) { ledChart.destroy(); ledChart = null; }
    v.innerHTML = `<div class="wrap sec"><div class="sech"><h2 style="font-size:clamp(28px,4vw,40px)">Ledger</h2><div id="lTog"></div></div><div class="stats" id="lStats"></div>
      <section class="blk"><h2>Wallet</h2><div class="two" id="lWal"></div></section>
      <section class="blk"><h2>Coins over time</h2><div class="box"><div class="fig" id="lfig" style="height:clamp(220px,30vw,300px)"></div></div></section>
      <section class="blk"><h2>IOU wallet</h2><div class="two" id="lIou"></div></section>
      <section class="blk"><h2>Bet history</h2><div id="lHist"></div></section></div>`;
    ledChart = SB.chart ? SB.chart($('#lfig'), { series: [], markers: [], range: 'all', endT: now(), mode: 'auto', fmt: v => fmtC(v) }) : null;
  }
  const chips = playerChips();
  region($('#lTog'), chips, chips);
  if (!VP) { const el = $('#lStats'); delete el.dataset.sig; el.innerHTML = `<div class="empty" style="grid-column:1/-1">${loading() ? 'Loading…' : 'Claim your seat to start a ledger.'}</div>`; return; }
  const s = stats(VP), wr = s.w + s.l ? Math.round(s.w / (s.w + s.l) * 100) : null;
  region($('#lStats'), JSON.stringify([VP, s.bal, s.realized, s.inPlay, s.w, s.l]), `<div class="stat" style="--tc:#d4a017"><div>Balance</div><b class="num" data-count="${s.bal}" data-key="lb-${esc(VP)}">${fmtC(s.bal)}</b></div><div class="stat" style="--tc:#00a368"><div>Free to bet</div><b class="num ${s.avail < BROKE ? 'dn' : ''}">${fmtC(Math.max(0, s.avail))}</b></div><div class="stat" style="--tc:#3d6bff"><div>Bet profit</div><b class="num ${s.realized >= 0 ? 'up' : 'dn'}" data-count="${s.realized}" data-fmt="s" data-key="lr-${esc(VP)}">${sgn(s.realized)}</b></div><div class="stat" style="--tc:#f08a24"><div>In play</div><b class="num">${fmtC(s.inPlay)}</b></div><div class="stat" style="--tc:#ff6fb1"><div>Record</div><b class="num">${s.w}–${s.l}</b></div><div class="stat" style="--tc:#14b8c4"><div>Win rate</div><b class="num">${wr == null ? '–' : wr + '%'}</b></div>`, animateCounts);
  if (ledChart) {
    const ids = Object.keys(S.players).filter(u => !P(u).gone), keep = ids.length <= 8 ? ids : [...new Set([S.me, VP, ...ids.map(u => [u, stats(u).bal]).sort((a, b) => b[1] - a[1]).map(x => x[0])])].filter(u => S.players[u]).slice(0, 8);
    const series = keep.map(u => { const st = stats(u); let bal = START; const pts = [{ t: Math.min(st.joined, ...st.events.map(e => e.t)), v: START }]; for (const e of st.events) { bal += e.d; pts.push({ t: e.t, v: bal }); } return { id: u, label: pname(u), color: pcolor(u), points: pts }; });
    const sig = hash(JSON.stringify(series));
    if ($('#lfig').dataset.sig !== sig) { $('#lfig').dataset.sig = sig; ledChart.set({ series, markers: [], range: 'all', endT: now(), mode: 'auto', fmt: v => fmtC(v), animate: true }); }
  }
  const KIND = { allow: 'Weekly allowance', bounty: 'Forecast bounty', bet: 'Bet', fx: 'Matchday', sv: 'Survivor', rl: 'Rocket League', loan: 'Bailout from the bank', repay: 'Paid back the bank' };
  const evRow = e => `<div class="vote"><span>${KIND[e.kind]}${e.m ? ` <span class="muted">· ${esc(e.m.title.length > 34 ? e.m.title.slice(0, 32) + '…' : e.m.title)}</span>` : ''}<div class="note">${dayStr(e.t)}${e.kind === 'bounty' ? ' · score ' + e.s.toFixed(1) : ''}</div></span><b class="num ${e.d > 0 ? 'up' : e.d < 0 ? 'dn' : ''}">${sgn(e.d)}</b></div>`;
  const brk = [['Starting coins', START], ['Weekly allowances', s.allowance], ['Forecast bounties', s.bounty], ['Bet profit', s.realized - s.fx], ...(s.fx ? [['Matchday', s.fx]] : []), ...(s.sv ? [['Survivor', s.sv]] : []), ...(s.rl ? [['Rocket League', s.rl]] : []), ['Bailouts', s.loaned], ['Paid back to the bank', -s.repaid]];
  const mine = VP === S.me;
  region($('#lWal'), JSON.stringify([VP, s.events.map(e => [e.t, e.d, e.kind]), s.bal, s.avail, s.debt, mine && canBail(S.me), S.readOnly]), `<div class="box"><h3>Where the coins came from</h3><div class="votes">${brk.map(([k, v]) => `<div class="vote"><span>${k}</span><b class="num ${k !== 'Starting coins' && v > 0 ? 'up' : v < 0 ? 'dn' : ''}">${k === 'Starting coins' ? fmtC(v) : sgn(v)}</b></div>`).join('')}<div class="vote" style="border-top:1px solid var(--line);padding-top:8px"><span><b>Balance</b></span><b class="num">${fmtC(s.bal)}</b></div><div class="vote"><span>Locked in open bets</span><b class="num">${fmtC(s.inPlay)}</b></div><div class="vote"><span><b>Free to bet</b></span><b class="num ${s.avail < BROKE ? 'dn' : ''}">${fmtC(Math.max(0, s.avail))}</b></div></div><p class="note" style="margin:12px 0 0">Forecast bounties pay 2 coins per point a sealed forecast scores above 75, if it was sealed at least a day before anyone called the result.</p></div>
    <div class="box"><h3>Next allowance</h3><div style="display:flex;align-items:baseline;gap:10px;flex-wrap:wrap"><b class="num up" style="font-size:30px;letter-spacing:-.03em">+${ALLOW}</b><span class="muted">in <span class="cd num" data-until="${nextAllowance()}">${until(nextAllowance())}</span> · every Monday</span></div>
    ${s.debt ? `<div class="seal" style="margin-top:12px">Owes the bank <b class="num">${fmtC(s.debt)}</b>. Half of each win goes to it until it's paid.</div>` : ''}
    ${mine && canBail(S.me) && !S.readOnly ? `<div class="pend disp" style="margin-top:12px"><h3>Broke?</h3><div class="note">Borrow ${fmtC(LOAN)} now and pay back ${fmtC(LOAN_OWE)} from half of your future winnings. You also get the Bailed out badge.</div><div class="acts"><button class="btn solid-no" data-act="bailout">Take a ${fmtC(LOAN)} bailout</button></div></div>` : ''}
    <h3 style="margin-top:16px">Recent coin moves</h3>${s.events.length ? `<div class="votes">${s.events.slice(-6).reverse().map(evRow).join('')}</div>` : '<p class="note" style="margin:0">Nothing yet. The first allowance lands on Monday.</p>'}</div>`);
  const il = iouList();
  const iouRow = i => {
    const other = i.creditor === VP ? i.debtor : i.creditor;
    const pu = proofUrl(i.rec.proof), proof = pu ? `<img src="${esc(pu)}" alt="Proof photo" loading="lazy">` : '';
    return `<div class="iou"><span class="ticon" style="background:${i.paid ? 'var(--yes-soft)' : 'color-mix(in srgb,var(--gold) 16%,transparent)'}">${proof || `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="${i.paid ? 'var(--yes)' : 'var(--gold)'}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 9h6M9 13h4"/></svg>`}</span><div><div class="what">${esc(i.what)}</div><div class="sub">${i.creditor === VP ? 'From' : 'To'} ${esc(pname(other))} · ${esc(i.m ? i.m.title : '')}${i.rec.note ? ' · “' + esc(i.rec.note) + '”' : ''}</div></div>${i.paid ? `<span class="paid">Paid ${i.rec.at ? shortDay(i.rec.at) : ''}</span>${(i.debtor === S.me || i.creditor === S.me) && !S.readOnly ? `<button class="btn sm ghost" data-act="unpay" data-iou="${esc(i.id)}" style="grid-column:3">Undo</button>` : ''}` : (i.debtor === S.me || i.creditor === S.me) && !S.readOnly ? `<button class="btn sm ${i.debtor === S.me ? 'pri' : ''}" data-act="paid" data-iou="${esc(i.id)}">${i.debtor === S.me ? 'Mark paid' : 'They paid'}</button>` : '<span class="st">Owed</span>'}</div>`;
  };
  const seeI = i => VP === S.me || (i.m && canSee(i.m));
  const owed = il.filter(i => i.creditor === VP && seeI(i)), owes = il.filter(i => i.debtor === VP && seeI(i));
  const nm = VP === S.me ? 'you' : pname(VP);
  region($('#lIou'), JSON.stringify([VP, il.map(i => [i.id, i.paid, i.rec]), S.vx.players, S.vx.ious]), `<div class="box"><h3>Owed to ${esc(nm)}</h3>${owed.length ? owed.map(iouRow).join('') : '<p class="note" style="margin:0">Nothing yet. Win a bet with a real-life stake.</p>'}</div><div class="box"><h3>${esc(nm === 'you' ? 'You owe' : nm + ' owes')}</h3>${owes.length ? owes.map(iouRow).join('') : '<p class="note" style="margin:0">Clean slate.</p>'}</div>`);
  const all = s.ts.filter(t => VP === S.me || (S.markets[t.marketId] && canSee(S.markets[t.marketId]))).sort((a, b) => (b.matchedAt || 0) - (a.matchedAt || 0));
  const pRows = poolLedgerRows(VP);
  region($('#lHist'), JSON.stringify([VP, all, Object.values(S.markets).map(m => [m.id, status(m)]), S.vx.players, pRows]), all.length || pRows ? `<div class="scroll"><table class="stack"><thead><tr><th>Market</th><th>Side</th><th>Against</th><th class="r">Price</th><th class="r">Contracts</th><th>Stake</th><th>Result</th><th class="r">P&amp;L</th></tr></thead><tbody>${all.map(t => {
    const m = S.markets[t.marketId], w = tradeWinner(t), side = t.yes === VP ? 'Yes' : 'No', p = pnl(t, VP);
    return `<tr><td data-l="Market"><a href="#m-${esc(t.marketId)}" style="font-weight:700">${esc(m ? m.title : 'Deleted market')}</a>${m && m.type === 'multi' ? ' <span class="muted">· ' + esc(olabel(m, t.oid)) + '</span>' : ''}</td><td data-l="Side"><span class="${side === 'Yes' ? 'side-y' : 'side-n'}">${side}</span></td><td data-l="Against"><span class="who">${avatar(t.yes === VP ? t.no : t.yes, 'sm')}${esc(pname(t.yes === VP ? t.no : t.yes))}</span></td><td data-l="Price" class="r num">${impl(t, VP)}¢</td><td data-l="Contracts" class="r num">${t.qty}</td><td data-l="Stake">${t.iou ? esc(t.iou) : '<span class="muted">Coins</span>'}</td><td data-l="Result">${!w ? '<span class="st open">Live</span>' : w === 'void' ? '<span class="st">Void</span>' : w === VP ? '<span class="st open">Won</span>' : '<span class="st disputed">Lost</span>'}</td><td data-l="P&amp;L" class="r num ${p > 0 ? 'up' : p < 0 ? 'dn' : ''}" style="font-weight:800">${w ? sgn(p) : '–'}</td></tr>`;
  }).join('')}${pRows}</tbody></table></div>` : '<div class="empty">No matched bets yet.</div>');
}

// ---------- trophies ----------
function renderTrophies(v) {
  if (mounted !== 'trophies') {
    mounted = 'trophies'; if (chartI) { chartI.destroy(); chartI = null; }
    v.innerHTML = `<div class="wrap sec"><div class="sech"><h2 style="font-size:clamp(28px,4vw,40px)">Trophies</h2><div id="tTog"></div></div><div class="two"><div class="box" id="tLb"></div><div class="box" id="tRec"></div></div><section class="blk"><h2 id="tCabH">Trophy cabinet</h2><div class="medals" id="tCab"></div></section></div>`;
  }
  const chips = playerChips();
  region($('#tTog'), chips, chips);
  const ids = Object.keys(S.players);
  const lb = ids.map(u => ({ u, ...fcStats(u) })).sort((a, b) => (b.avg ?? -1) - (a.avg ?? -1));
  region($('#tLb'), JSON.stringify([lb.map(x => [x.u, x.n, x.avg]), S.vx.players]), `<h3>Sharpest forecaster</h3>${lb.length ? `<div class="lb">${lb.map((x, i) => `<div class="lbrow"><span class="rk">${i + 1}</span>${avatar(x.u)}<div><b>${esc(pname(x.u))}</b><div class="note">${x.n} scored forecast${x.n === 1 ? '' : 's'}${x.best ? ' · best: ' + esc(x.best.m.title.slice(0, 28)) : ''}</div><div class="meter"><i style="width:${x.avg ?? 0}%;background:${pcolor(x.u)}"></i></div></div><span class="sc num">${x.avg == null ? '–' : x.avg.toFixed(1)}</span></div>`).join('')}</div>` : ''}<p class="note" style="margin:12px 0 0">Seal a secret forecast on any market. When it settles, it's scored out of 100 (a Brier score, flipped). Always saying 50% earns 75.</p>`);
  if (!VP) { const el = $('#tCab'); delete el.dataset.sig; el.innerHTML = `<div class="empty" style="grid-column:1/-1">${loading() ? 'Loading…' : 'Claim your seat to start collecting.'}</div>`; return; }
  const s = stats(VP), fc = fcStats(VP), on = new Set(unlocked(VP));
  const lastStreak = (() => { let c = 0; for (let i = s.seq.length - 1; i >= 0 && s.seq[i].won; i--) c++; return c; })();
  const bigWin = s.seq.filter(x => x.won).sort((a, b) => b.p - a.p)[0];
  const bestCall = s.seq.filter(x => x.won).sort((a, b) => impl(a.t, VP) - impl(b.t, VP))[0];
  region($('#tRec'), JSON.stringify([VP, s.seq.length, s.w, s.l, fc.n, S.vx.players]), `<h3>${VP === S.me ? 'Your' : esc(pname(VP)) + "'s"} record</h3><div class="votes"><div class="vote"><span>Record</span><b class="num">${s.w}–${s.l}</b></div><div class="vote"><span>Current win streak</span><b class="num">${lastStreak}</b></div><div class="vote"><span>Longest win streak</span><b class="num">${streak(s.seq)}</b></div><div class="vote"><span>Biggest win</span><b class="num">${bigWin ? '+' + fmtC(bigWin.p) : '–'}</b></div><div class="vote"><span>Boldest call</span><b>${bestCall ? impl(bestCall.t, VP) + '% on ' + (bestCall.t.fx ? esc(bestCall.t.title.slice(0, 24)) : S.markets[bestCall.t.marketId] && canSee(S.markets[bestCall.t.marketId]) ? esc(S.markets[bestCall.t.marketId].title.slice(0, 24)) : 'a private bet') : '–'}</b></div><div class="vote"><span>Forecast score</span><b class="num">${fc.avg == null ? '–' : fc.avg.toFixed(1)}</b></div></div>`);
  $('#tCabH').textContent = (VP === S.me ? 'Your' : pname(VP) + "'s") + ' trophy cabinet · ' + on.size + ' of ' + ACH.length;
  region($('#tCab'), JSON.stringify([VP, [...on]]), ACH.map(a => `<div class="medal ${on.has(a[0]) ? 'on' : 'off'}">${medal(a[0], on.has(a[0]))}<b>${esc(a[1])}</b><span>${esc(a[2])}</span></div>`).join(''));
}

// ---------- celebrations & achievements ----------
function celebrate() {
  if (!S.me || !P(S.me) || (S.live && !S.ready)) return;
  const ws = stats(S.me);
  const ak = 'alw:' + S.me, na = ws.events.filter(e => e.kind === 'allow').length, pa = ls.get(ak, null);
  if (pa != null && na > pa) { toast(`Allowance day: +${fmtC((na - pa) * ALLOW)} coins`); stamp('Payday!', '#d4a017'); coinBurst(null, 18); }
  if (pa !== na) ls.set(ak, na);
  const bk = 'bty:' + S.me, bl = ws.events.filter(e => e.kind === 'bounty'), pb = ls.get(bk, null);
  if (pb) for (const e of bl.filter(e => !pb.includes(e.m.id)).slice(0, 2)) { toast(`Forecast bounty: +${e.d} coins for your call on “${e.m.title}”`); coinBurst(null, 10); }
  if (!pb || bl.some(e => !pb.includes(e.m.id))) ls.set(bk, bl.map(e => e.m.id));
  const key = 'cel:' + S.me, seen = ls.get(key, null), set = new Set(seen || []);
  const settled = mlist().filter(m => status(m) === 'settled' && isParty(m));
  const fresh = settled.filter(m => !set.has(m.id));
  if (seen && fresh.length) {
    for (const m of fresh.slice(0, 2)) {
      const p = mPnl(m, S.me);
      const won = iouList().filter(i => i.m === m && i.creditor === S.me).map(i => i.what);
      if (p > 0 || won.length) { toast(`You won “${m.title}”${p > 0 ? ': +' + fmtC(p) + ' coins' : ''}${won.length ? ' and ' + won.join(', ') : ''}`); stamp('Winner!', 'var(--yes)'); coinBurst(null, 20); SB.confetti && SB.confetti(); }
      else if (p < 0) { toast(`Took an L on “${m.title}”: ${sgn(p)} coins.`); stamp('Ouch.', 'var(--no)'); }
    }
  }
  if (!seen || fresh.length) ls.set(key, settled.map(m => m.id));
  const akey = 'ach:' + S.me, aseen = ls.get(akey, null), now2 = unlocked(S.me);
  if (aseen) {
    const nw = now2.filter(a => !aseen.includes(a));
    for (const a of nw.slice(0, 2)) { const d = ACH.find(x => x[0] === a); toast('', 'ach', `<span style="width:36px;height:36px;flex:none">${medal(a, true)}</span><span>Trophy unlocked: <b>${esc(d[1])}</b></span>`); }
    if (nw.length && SB.confetti) SB.confetti({ colors: ['#ffd66b', '#d38600', '#fff3cf'] });
  }
  if (!aseen || now2.some(a => !aseen.includes(a))) ls.set(akey, now2);
}

// ---------- theme: automatic, with a manual override ----------
const MODES = ['auto', 'light', 'dark'];
const MODE_ICON = {
  auto: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/></svg>',
  light: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>',
  dark: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>'
};
const MODE_NAME = { auto: 'Auto', light: 'Light', dark: 'Dark' };
let mode = MODES.includes(ls.get('mode', 'auto')) ? ls.get('mode', 'auto') : 'auto';
function paintModeBtns() {
  const tb = $('#themeBtn'); if (tb) { tb.innerHTML = MODE_ICON[mode]; tb.title = 'Theme: ' + MODE_NAME[mode] + (mode === 'auto' ? ' (follows your device)' : '') + '. Click to switch.'; tb.setAttribute('aria-label', tb.title); }
  const tm = $('#themeBtnM'); if (tm) { tm.innerHTML = MODE_ICON[mode] + MODE_NAME[mode]; tm.setAttribute('aria-label', 'Theme: ' + MODE_NAME[mode]); }
}
function setMode(next, ev) {
  mode = next; ls.set('mode', mode);
  const apply = () => { if (mode === 'auto') document.documentElement.removeAttribute('data-mode'); else document.documentElement.setAttribute('data-mode', mode); paintModeBtns(); };
  toast('Theme: ' + MODE_NAME[mode] + (mode === 'auto' ? ', following your device' : ''));
  if (!document.startViewTransition || reduced()) return apply();
  try {
    const x = ev && ev.clientX ? ev.clientX : innerWidth - 60, y = ev && ev.clientY ? ev.clientY : 30;
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const t = document.startViewTransition(apply);
    t.ready.then(() => document.documentElement.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] }, { duration: 600, easing: 'cubic-bezier(.3,0,.2,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
  } catch (e) { apply(); }
}
paintModeBtns();
if (reduced()) { const lm = $('#logoMark'); if (lm && lm.pauseAnimations) lm.pauseAnimations(); }

// ---------- scoreboard lightning: the original glowing stage, with storms ----------
function makeStorm(cv, host) {
  const ctx = cv.getContext('2d');
  let W = 0, H = 0, raf = 0, on = false, last = 0, next = 1.6, flash = 0;
  const bolts = [];
  function size() {
    const r = cv.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function path(x1, y1, x2, y2, disp) {
    let pts = [[x1, y1], [x2, y2]];
    for (let k = 0; k < 7; k++) {
      const out = [pts[0]];
      for (let i = 1; i < pts.length; i++) {
        const [ax, ay] = pts[i - 1], [bx, by] = pts[i], len = Math.hypot(bx - ax, by - ay) || 1;
        const off = (Math.random() - 0.5) * disp, nx = -(by - ay) / len, ny = (bx - ax) / len;
        out.push([(ax + bx) / 2 + nx * off, (ay + by) / 2 + ny * off], [bx, by]);
      }
      pts = out; disp *= 0.55;
    }
    return pts;
  }
  const rel = el => { const a = el.getBoundingClientRect(), b = cv.getBoundingClientRect(); return [a.left - b.left + a.width / 2, a.top - b.top + a.height / 2]; };
  function strike(x1, y1, x2, y2, color, target) {
    const main = path(x1, y1, x2, y2, Math.hypot(x2 - x1, y2 - y1) * 0.32), branches = [];
    const n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const p = main[Math.floor(main.length * (0.15 + Math.random() * 0.6))], ang = Math.atan2(y2 - y1, x2 - x1) + (Math.random() - 0.5) * 1.8, len = 30 + Math.random() * 110;
      branches.push(path(p[0], p[1], p[0] + Math.cos(ang) * len, p[1] + Math.sin(ang) * len, len * 0.45));
    }
    bolts.push({ main, branches, life: 1, color });
    flash = 1;
    const kick = (el, c) => { if (!el) return; el.classList.remove(c); void el.getBoundingClientRect(); el.classList.add(c); el.addEventListener('animationend', () => el.classList.remove(c), { once: true }); };
    kick(host.querySelector('[data-bolt]'), 'hit'); kick(target, 'shock');
  }
  function auto() {
    const avs = [...host.querySelectorAll('[data-strike]')], bolt = host.querySelector('[data-bolt]');
    const r = Math.random();
    if (bolt && avs.length && r < 0.55) {
      const [bx, by] = rel(bolt), t = avs[Math.floor(Math.random() * avs.length)], [tx, ty] = rel(t);
      strike(bx, by + 10, tx, ty, getComputedStyle(t).backgroundColor, t);
    } else {
      const x = 40 + Math.random() * (W - 80);
      strike(x, -10, x + (Math.random() - 0.5) * W * 0.4, H * (0.55 + Math.random() * 0.5), Math.random() < 0.5 ? '#9ec5ff' : '#ffd66b');
    }
    if (Math.random() < 0.3) setTimeout(() => { if (on) { const x = 40 + Math.random() * (W - 80); strike(x, -10, x + (Math.random() - 0.5) * 160, H * (0.4 + Math.random() * 0.5), '#c9b6ff'); } }, 140);
  }
  function stroke(pts, w, a, col) {
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.globalAlpha = a; ctx.lineWidth = w; ctx.strokeStyle = col; ctx.stroke();
  }
  function draw(dt) {
    ctx.clearRect(0, 0, W, H);
    if (!bolts.length && flash <= 0) return;
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (flash > 0) { ctx.globalAlpha = flash * 0.14; ctx.fillStyle = '#bcd6ff'; ctx.fillRect(0, 0, W, H); flash -= dt * 3.2; }
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i]; b.life -= dt * 2.1;
      if (b.life <= 0) { bolts.splice(i, 1); continue; }
      const a = b.life * (Math.random() < 0.18 ? 0.35 : 1);
      stroke(b.main, 14, a * 0.12, b.color); stroke(b.main, 5, a * 0.45, b.color); stroke(b.main, 1.8, a, '#ffffff');
      for (const br of b.branches) { stroke(br, 6, a * 0.18, b.color); stroke(br, 1.2, a * 0.8, '#ffffff'); }
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  function frame(ts) {
    if (!on) return;
    const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0; last = ts;
    if (!document.hidden) { next -= dt; if (next <= 0) { auto(); next = 3 + Math.random() * 5; } draw(dt); }
    raf = requestAnimationFrame(frame);
  }
  const click = e => {
    if (!on || e.target.closest('button,a')) return;
    const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    strike(x + (Math.random() - 0.5) * 120, -10, x, y, '#ffd66b');
  };
  const ro = new ResizeObserver(size); ro.observe(cv); size();
  return {
    start() { if (on || reduced()) return; on = true; last = 0; host.addEventListener('click', click); raf = requestAnimationFrame(frame); },
    destroy() { on = false; cancelAnimationFrame(raf); host.removeEventListener('click', click); ro.disconnect(); }
  };
}
let storm = null;
function mountStorm() {
  const host = $('.board'), cv = host && host.querySelector('.bfx'); if (!cv) return;
  if (storm) storm.destroy();
  storm = makeStorm(cv, host); storm.start();
}
function stopStorm() { if (storm) { storm.destroy(); storm = null; } }

// ---------- motion & play ----------
let introDone = false, lastPunch = -1;
setInterval(() => {
  const el = $('#tagline'), k = punchIndex(); if (!el || k === lastPunch) return;
  lastPunch = k; el.classList.add('out');
  setTimeout(() => { el.textContent = punchline(k); el.classList.remove('out'); }, 420);
}, 500);
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  let tilted = null;
  document.addEventListener('pointermove', e => {
    const c = e.target.closest ? e.target.closest('.card') : null;
    if (tilted && tilted !== c) { tilted.style.removeProperty('--rx'); tilted.style.removeProperty('--ry'); tilted = null; }
    if (!c || reduced()) return;
    const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    c.style.setProperty('--rx', ((0.5 - y) * 7).toFixed(2) + 'deg'); c.style.setProperty('--ry', ((x - 0.5) * 9).toFixed(2) + 'deg');
    c.style.setProperty('--mx', (x * 100).toFixed(1) + '%'); c.style.setProperty('--my', (y * 100).toFixed(1) + '%');
    tilted = c;
  }, { passive: true });
}
document.addEventListener('pointerdown', e => {
  const b = e.target.closest ? e.target.closest('.btn') : null; if (!b || reduced()) return;
  const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2.2;
  const s = document.createElement('span'); s.className = 'rip';
  s.style.width = s.style.height = d + 'px'; s.style.left = (e.clientX - r.left - d / 2) + 'px'; s.style.top = (e.clientY - r.top - d / 2) + 'px';
  b.appendChild(s); setTimeout(() => s.remove(), 650);
}, { passive: true });

// ---------- router & render ----------
let route = { v: 'markets' }, mounted = null, rq = 0;
function parseHash() { const h = location.hash.slice(1); if (h.startsWith('m-')) return { v: 'market', id: h.slice(2) }; if (h.startsWith('rl-')) return { v: 'rl', id: h.slice(3) }; if (h.startsWith('join-')) return { v: 'join', token: h.slice(5).replace(/[^a-f0-9]/gi, '').slice(0, 64) }; if (h.startsWith('fx-')) return { v: 'fx', id: h.slice(3) }; if (h.startsWith('sv-')) return { v: 'sv', id: h.slice(3) }; if (h === 'ledger' || h === 'trophies' || h === 'duels' || h === 'group' || h === 'footy') return { v: h }; return { v: 'markets' }; }
function schedule() { memo = {}; if (!rq) rq = requestAnimationFrame(() => { rq = 0; render(); }); }
let tapeSig = '';
function render() {
  memo = {};
  if (S.gate) return;
  try {
    renderNav();
    const ts = JSON.stringify([S.vx, Math.floor(Date.now() / 60000), S.me]); if (ts !== tapeSig) { tapeSig = ts; renderTape(); }
    const v = $('#view');
    if (route.v === 'market') renderMarket(v);
    else if (route.v === 'rl') renderRl(v);
    else if (route.v === 'group') renderGroup(v);
    else if (route.v === 'duels') renderDuels(v);
    else if (route.v === 'ledger') renderLedger(v);
    else if (route.v === 'trophies') renderTrophies(v);
    else if (route.v === 'footy') renderFooty(v);
    else if (route.v === 'fx') renderFx(v);
    else if (route.v === 'sv') renderSv(v);
    else renderHome(v);
    poolBarsGo(v);
    rlTick(); popups();
    celebrate(); poolWatch();
    if (S.ready && !S.gate) { svPersist(); if (svRuns().some(r => r.status === 'active' && svState(r).needFetch) || route.v === 'sv') svRefetch(); }
  } catch (e) { console.error(e); }
}
window.addEventListener('hashchange', async () => {
  route = parseHash();
  if (route.v === 'join') {
    const tok = route.token; history.replaceState(null, '', location.pathname + location.search + '#markets'); route = { v: 'markets' };
    if (S.demo) { S.joinToken = tok; ls.set('join', tok); location.reload(); return; }
    if (!S.uid) { S.joinToken = tok; ls.set('join', tok); showGate('join'); return; }
    const { data, error } = await supa.rpc('accept_invite', { p_token: tok, p_name: pname(S.realMe), p_color: pcolor(S.realMe) });
    if (error) { toast(error.message || "Couldn't use that invite."); return; }
    await loadMyGroups(); await openGroup(data); toast('Welcome to ' + ((S.groupRow && S.groupRow.name) || 'the group') + '.'); return;
  }
  if (S.gate) return;
  if (route.v !== 'market' && chartI) { chartI.destroy(); chartI = null; }
  if (route.v !== 'ledger' && ledChart) { ledChart.destroy(); ledChart = null; }
  if (route.v !== 'markets') stopStorm();
  mounted = null; render(); window.scrollTo(0, 0);
});
setInterval(() => { for (const el of $$('[data-until]')) el.textContent = until(+el.dataset.until); }, 1000);

// ---------- global clicks ----------
document.addEventListener('click', async e => {
  const a = e.target.closest('[data-act]');
  if (!a) {
    const card = e.target.closest('.card[data-mid]');
    if (card && !e.target.closest('a,button')) location.hash = 'm-' + card.dataset.mid;
    return;
  }
  const k = a.dataset.act, m = a.dataset.mid ? S.markets[a.dataset.mid] : null, t = a.dataset.tid ? S.trades[a.dataset.tid] : null;
  try {
    switch (k) {
      case 'new': openCreate(); break;
      case 'guide': openGuide(a.dataset.step || 0); break;
      case 'theme': setMode(MODES[(MODES.indexOf(mode) + 1) % MODES.length], e); break;
      case 'profile': if (S.live && !S.ready) { toast('Still loading…'); break; } openOnboard(); break;
      case 'claim': openOnboard(); break;
      case 'inbox': if (!needs().length) { toast("You're all caught up."); break; } if (route.v !== 'markets') { location.hash = 'markets'; setTimeout(() => $('#inboxSec')?.scrollIntoView({ behavior: 'smooth' }), 80); } else $('#inboxSec')?.scrollIntoView({ behavior: 'smooth' }); break;
      case 'trade':
        if (!m) break;
        if (route.v === 'market' && route.id === m.id && T) { T = ticketDefaults(m, a.dataset.side, a.dataset.oid); T.qty = 10; renderMarket($('#view')); syncTicket(); $('#dTicket').scrollIntoView({ behavior: 'smooth', block: 'center' }); }
        else { pendingTicket = { mid: m.id, side: a.dataset.side, oid: a.dataset.oid }; location.hash = 'm-' + m.id; }
        break;
      case 'accept-p': if (m && guard() && m.pending && m.pending.kind === 'scope') { confirmGlobal(m, true, async () => { try { await act.acceptPending(m); stamp('Gone global!', '#ffc43d'); toast("It's global. Everyone in the group can see it and bet."); SB.confetti && SB.confetti({ colors: ['#ffc43d', '#3d6bff', '#00a368'] }); } catch (err) { /* shown */ } }); }
      else if (m && guard()) { const k = m.pending.kind; await act.acceptPending(m); stamp(k === 'create' ? 'Deal!' : k === 'date' ? 'New date!' : 'Locked in', k === 'create' ? '#3d6bff' : k === 'date' ? '#9b51e0' : 'var(--yes)'); } break;
      case 'counter-p': if (m && guard()) openCounterPending(m); break;
      case 'decline-p': if (m && guard()) confirmSheet(m.pending.kind === 'scope' ? 'Keep it a 1v1?' : m.pending.kind === 'create' ? 'Decline this market?' : m.pending.kind === 'date' ? 'Keep the current date?' : 'Decline the line move?', m.pending.kind === 'scope' ? 'It stays private between you two.' : m.pending.kind === 'create' ? 'It gets archived and nobody can bet on it.' : m.pending.kind === 'date' ? 'The settle date stays ' + settleStr(m) + '.' : 'The odds stay where they are.', 'Decline', () => act.declinePending(m), true); break;
      case 'withdraw-p': if (m && guard()) confirmSheet('Withdraw your proposal?', m.pending.kind === 'scope' ? 'It stays a private 1v1.' : m.pending.kind === 'create' ? 'The market gets archived.' : m.pending.kind === 'date' ? 'The settle date stays ' + settleStr(m) + '.' : 'The odds stay where they are.', 'Withdraw', () => act.declinePending(m), true); break;
      case 'accept-t': if (t && guard()) { await act.acceptTrade(t); stamp("Bet's on!", 'var(--yes)'); } break;
      case 'counter-t': if (t && guard()) openCounterTrade(t); break;
      case 'decline-t': if (t && guard()) await act.declineTrade(t); break;
      case 'cancel-t': if (t && guard()) await act.cancelTrade(t); break;
      case 'vote': if (m && guard()) { const res = a.dataset.res; if (m.votes && m.votes[S.me] && m.votes[S.me].res === res) break; await act.vote(m, res); const rest = parties(m).filter(u => u !== S.me), vs = rest.map(u => m.votes && m.votes[u] && m.votes[u].res); const allSame = rest.length && vs.every(x => x === res), anyDiff = vs.some(x => x && x !== res); if (allSame) stamp('Settled', 'var(--ink)'); toast(allSame ? 'Settled. Final call: ' + resLabel(m, res) : anyDiff ? "Someone disagrees. It's disputed until the calls match." : 'Called it: ' + resLabel(m, res) + '. Waiting on ' + (rest.filter((u, i) => !vs[i]).map(pname).join(', ') || 'the others') + '.'); } break;
      case 'unvote': if (m && guard()) confirmSheet('Take back your call?', 'The market goes back to settling until you both agree again.', 'Take it back', () => act.unvote(m)); break;
      case 'slip': if (m) openSlip(m); break;
      case 'rename': if (m && guard() && canRename(m)) openRename(m); break;
      case 'paid': { const i = iouList().find(x => x.id === a.dataset.iou); if (i && guard()) openPaid(i); break; }
      case 'unpay': { const i = iouList().find(x => x.id === a.dataset.iou); if (i && guard()) await act.unpay(i); break; }
      case 'react': { const c = S.comments[a.dataset.cid]; if (c && guard()) { if (!((c.react || {})[a.dataset.e] || []).includes(S.me)) floatEmoji(a, a.dataset.e); await act.react(c, a.dataset.e); } break; }
      case 'delc': { const c = S.comments[a.dataset.cid]; if (c && guard()) await act.delComment(c); break; }
      case 'opp': F.opp = a.dataset.uid; saveF(); schedule(); break;
      case 'playas': playAs(a.dataset.uid || null); break;
      case 'challenge': openCreate({ target: 'u:' + a.dataset.uid }); break;
      case 'vp': VP = a.dataset.uid; render(); break;
      case 'f-st': F.st = a.dataset.v; saveF(); render(); break;
      case 'f-kind': F.kind = a.dataset.v; saveF(); render(); break;
      case 'new-kind': openCreate({ kind: a.dataset.v }); break;
      case 'f-cat': F.cat = a.dataset.v; saveF(); render(); break;
      case 'fc-edit': fcEdit = true; render(); break;
      case 'go-global': if (m && guard()) { if (!canGoGlobal(m)) { toast(m.pending ? 'Sort out the other proposal on this bet first.' : "This bet can't go global right now."); break; } confirmGlobal(m, false, note => act.proposeGlobal(m, note).catch(() => {})); } break;
      case 'more-thread': threadShow += 80; render(); break;
      case 'more-live': liveShow += 24; render(); break;
      case 'inbox-all': inboxAll = true; render(); break;
      case 'signout': confirmSheet('Sign out?', 'You can sign back in any time. Your bets stay saved.', 'Sign out', () => signOut()); break;
      case 'group-go': if (a.dataset.gid && a.dataset.gid !== S.group) { if (sheetClose) sheetClose(); location.hash = 'markets'; await openGroup(a.dataset.gid); toast('Switched to ' + ((S.groupRow && S.groupRow.name) || 'that group') + '.'); } break;
      case 'exit-demo': location.hash = 'markets'; location.reload(); break;
      case 'copy': { const t = a.dataset.copy; try { await navigator.clipboard.writeText(t); toast('Copied.'); } catch (err) { toast("Couldn't copy. Select the link and copy it yourself."); } break; }
      case 'share': { const t = a.dataset.copy; if (navigator.share) { try { await navigator.share({ title: 'Join my Side Bets group', text: a.dataset.text || 'Come bet against me on Side Bets.', url: t }); } catch (err) { /* closed */ } } else { try { await navigator.clipboard.writeText(t); toast('Copied.'); } catch (err) { /* ignore */ } } break; }
      case 'seal': if (m && guard()) { await act.seal(m, readOdds($('#dFc'))); fcEdit = false; render(); } break;
      case 'bailout': if (guard()) confirmSheet('Take a bailout?', `You get ${fmtC(LOAN)} coins now. Half of every bet you win goes to the bank until ${fmtC(LOAN_OWE)} is paid back, and the Bailed out badge goes in your cabinet for good.`, 'Take the money', () => act.bailout(), true); break;
      case 'line': if (m && guard()) { const pr = readOdds($('#dLine')), cp = curProbs(m); if (outs(m).every(o => Math.round(cp[o.id] ?? 0) === pr[o.id])) { toast('Move a slider first.'); break; } await act.proposeOdds(m, pr, ($('#lNote')?.value || '').trim()); } break;
    }
  } catch (err) { /* write errors already toasted */ }
});

// ---------- demo data (only when no shared database is available) ----------
function loadDemo() {
  const Y = 'demo-you', J = 'demo-jordan', n = now(), d = x => n - x * DAY;
  S.realMe = Y; S.me = Y; S.live = false; S.ready = true; S.loaded = true; S.booting = false; S.demo = true; S.role = 'admin';
  const MY = 'demo-maya';
  S.players = { [Y]: { id: Y, name: 'You', color: '#3d6bff', joinedAt: d(46) }, [J]: { id: J, name: 'Jordan', color: '#f08a24', joinedAt: d(46), test: true }, [MY]: { id: MY, name: 'Maya', color: '#9b51e0', joinedAt: d(20), test: true }, 'demo-sam': { id: 'demo-sam', name: 'Sam', color: '#14b8c4', joinedAt: d(15), test: true }, 'demo-ava': { id: 'demo-ava', name: 'Ava', color: '#e0245e', joinedAt: d(12), test: true } };
  const SM = 'demo-sam', AV = 'demo-ava';
  const M = {}, mk = (id, o) => { M[id] = { id, desc: '', votes: {}, declined: false, pending: null, accepted: true, outcomes: [], type: 'binary', ...o }; };
  mk('sadat', { title: 'Sadat stops being a bitch', cat: 'Friends', criteria: 'Resolves Yes if, by Dec 31, 2027, we both agree Sadat has stopped being a bitch. Otherwise it resolves No.', settleBy: '2027-12-31', createdBy: Y, createdAt: d(12), parties: [Y, J], history: [{ t: d(12), probs: { y: 0 }, by: Y, kind: 'open' }, { t: d(5), probs: { y: 3 }, by: J, kind: 'trade', trade: 'tr1' }] });
  mk('snow', { title: 'Toronto gets 30 cm of snow from one storm this winter', cat: 'World', desc: 'Jordan swears winters are getting milder. The big Feb 2022 storm dropped about 50 cm, so it can happen.', criteria: 'Resolves Yes if Environment Canada records 30 cm or more at Toronto Pearson from a single storm between Dec 1, 2026 and Mar 31, 2027. Otherwise No.', settleBy: '2027-03-31', createdBy: J, createdAt: d(30), parties: [J, Y], history: [{ t: d(30), probs: { y: 40 }, by: J, kind: 'open' }, { t: d(22), probs: { y: 35 }, by: Y, kind: 'trade', trade: 'tr2' }, { t: d(9), probs: { y: 45 }, by: J, kind: 'odds' }, { t: d(2), probs: { y: 52 }, by: J, kind: 'trade', trade: 'tr3' }] });
  mk('cup', { title: 'Who wins the 2027 Stanley Cup?', cat: 'Sports', type: 'multi', outcomes: [{ id: 'a', label: 'Maple Leafs' }, { id: 'b', label: 'Oilers' }, { id: 'c', label: 'Panthers' }, { id: 'd', label: 'Anyone else' }], criteria: 'Resolves to the team that lifts the Cup in the 2027 Final. If none of the named teams win, resolves to Anyone else.', settleBy: '2027-06-30', createdBy: Y, createdAt: d(26), parties: [Y, J], history: [{ t: d(26), probs: { a: 12, b: 18, c: 20, d: 50 }, by: Y, kind: 'open' }, { t: d(15), probs: { a: 15, b: 18, c: 22, d: 45 }, by: J, kind: 'odds' }, { t: d(6), probs: { a: 15, b: 24, c: 22, d: 45 }, by: J, kind: 'trade', trade: 'tr4' }], pending: { kind: 'odds', by: J, at: d(0.3), probs: { a: 10, b: 26, c: 24, d: 45 }, note: 'Leafs dropped four straight. Move it.', criteria: null, settleBy: null } });
  mk('first', { title: 'First snowfall in Toronto before Nov 15', cat: 'World', criteria: 'Resolves Yes if measurable snow falls at Toronto Pearson before Nov 15, 2026. Otherwise No.', settleBy: '2026-11-15', createdBy: Y, createdAt: d(46), parties: [Y, J], history: [{ t: d(46), probs: { y: 50 }, by: Y, kind: 'open' }, { t: d(40), probs: { y: 55 }, by: Y, kind: 'trade', trade: 'tr5' }, { t: d(30), probs: { y: 70 }, by: Y, kind: 'odds' }], votes: { [Y]: { res: 'y', at: d(24) }, [J]: { res: 'y', at: d(23.5) } } });
  mk('btc', { title: 'Bitcoin closes above $150k on Jun 30, 2027', cat: 'Money', criteria: 'Resolves Yes if the BTC/USD daily close on Coinbase for Jun 30, 2027 is above $150,000. Otherwise No.', settleBy: '2027-06-30', createdBy: J, createdAt: d(18), parties: [J, Y], history: [{ t: d(18), probs: { y: 30 }, by: J, kind: 'open' }, { t: d(7), probs: { y: 22 }, by: Y, kind: 'odds' }] });
  mk('mara', { title: 'Jordan finishes a marathon in 2027', cat: 'Friends', accepted: false, criteria: 'Resolves Yes if Jordan finishes any official marathon (42.2 km) in 2027 with a result posted online. Otherwise No.', settleBy: '2027-12-31', createdBy: J, createdAt: d(0.5), parties: [J, null], history: [], pending: { kind: 'create', by: J, at: d(0.5), probs: { y: 30 }, criteria: 'Resolves Yes if Jordan finishes any official marathon (42.2 km) in 2027 with a result posted online. Otherwise No.', settleBy: '2027-12-31', note: 'Sign up or shut up' } });
  mk('dinner', { scope: 'global', title: 'Someone shows up 30+ minutes late to Friday dinner', cat: 'Friends', desc: 'Group dinner at 7. Everyone swears they will be on time this week.', criteria: 'Resolves Yes if anyone arrives 30 or more minutes after 7:00 PM, going by the group chat. Otherwise No.', ...mkSettle('2026-12-11', '22:00'), createdBy: MY, createdAt: d(3), parties: [MY, J], history: [{ t: d(3), probs: { y: 60 }, by: MY, kind: 'open' }, { t: d(1), probs: { y: 68 }, by: J, kind: 'trade', trade: 'tr7' }] });
  mk('secret', { title: 'Maya beats Jordan at chess this week', cat: 'Friends', criteria: 'Best of three, Sunday.', settleBy: '2026-12-08', createdBy: MY, createdAt: d(2), parties: [MY, J], history: [{ t: d(2), probs: { y: 45 }, by: MY, kind: 'open' }] });
  // Update 2.1 pools: one live, one waiting for someone to bet against, one with three options, and an upset
  const pm = (id, o) => mk(id, { scope: 'global', pool: true, accepted: false, parties: [o.createdBy, null], history: [], ...o });
  pm('p-leafs', { title: 'Leafs beat the Habs on Saturday', cat: 'Sports', desc: 'Jordan says the Habs are cooked. Maya disagrees, loudly.', criteria: 'Resolves Yes if the Leafs win Saturday’s game against Montreal, including overtime or a shootout. Otherwise No.', settleBy: localISO(n + 2 * DAY).slice(0, 10), settleTs: n + 2 * DAY, closeAt: n + 1.5 * DAY, createdBy: J, createdAt: d(1.6) });
  pm('p-gym', { title: 'Sam goes to the gym 4 times next week', cat: 'Friends', criteria: 'Resolves Yes if Sam posts 4 gym check-ins in the group chat between Monday and Sunday. Otherwise No.', settleBy: localISO(n + 9 * DAY).slice(0, 10), settleTs: n + 9 * DAY, closeAt: n + 3 * DAY, createdBy: SM, createdAt: d(0.3) });
  pm('p-late', { title: 'Who shows up last to Friday dinner?', cat: 'Friends', type: 'multi', outcomes: [{ id: 'o1', label: 'Jordan' }, { id: 'o2', label: 'Maya' }, { id: 'o3', label: 'Sam' }], criteria: 'Whoever sits down last at Friday dinner. Ties go to whoever texted "5 min away" first.', settleBy: localISO(n + 4 * DAY).slice(0, 10), settleTs: n + 4 * DAY, closeAt: n + 3.5 * DAY, createdBy: Y, createdAt: d(1.1) });
  pm('p-raps', { title: 'Raptors make the playoffs', cat: 'Sports', hosted: true, note: 'No bet from me, just want to see where everyone lands', criteria: 'Yes if the Raptors make the playoffs (top 6, or win their way in through the play-in). Otherwise No.', settleBy: localISO(n + 120 * DAY).slice(0, 10), settleTs: n + 120 * DAY, closeAt: n + 30 * DAY, createdBy: AV, createdAt: d(0.15) });
  pm('p-fifa', { title: 'Maya beats Jordan at FIFA', cat: 'Friends', criteria: 'One game, Sunday night, no rage quits. Rage quit counts as a loss.', settleBy: localISO(d(1)).slice(0, 10), settleTs: d(1), closeAt: d(1.2), createdBy: J, createdAt: d(3), votes: { [J]: { res: 'y', at: d(0.4) }, [SM]: { res: 'y', at: d(0.35) }, [Y]: { res: 'y', at: d(0.3) } } });
  S.markets = M;
  const sk = (mid, u, side, adds) => { const log = adds.map(([a, at, note]) => ({ a, at, note: note || '' })); return [mid + '--' + u, { id: mid + '--' + u, marketId: mid, member: u, side, amount: log.reduce((x, l) => x + l.a, 0), note: log[log.length - 1].note, at: log[log.length - 1].at, log }]; };
  S.stakes = Object.fromEntries([
    sk('p-leafs', J, 'n', [[150, d(1.6), 'Habs are cooked? Nah, LEAFS are cooked']]), sk('p-leafs', MY, 'y', [[120, d(1.4), 'Free money']]),
    sk('p-leafs', SM, 'n', [[60, d(0.9)], [40, d(0.2), 'doubling down']]), sk('p-leafs', AV, 'y', [[90, d(0.5), 'Matthews hat trick incoming']]),
    sk('p-gym', SM, 'y', [[50, d(0.3), 'New year new me (early)']]),
    sk('p-late', Y, 'o1', [[60, d(1.1), 'Jordan has never been on time once']]), sk('p-late', J, 'o3', [[50, d(0.9), 'Sam lives 2 min away and is ALWAYS last']]), sk('p-late', MY, 'o1', [[30, d(0.6)]]), sk('p-late', AV, 'o2', [[20, d(0.25)]]),
    sk('p-fifa', J, 'n', [[200, d(3), 'I could beat Maya with my feet']]), sk('p-fifa', Y, 'y', [[60, d(2.5), 'Upset special']]), sk('p-fifa', SM, 'n', [[100, d(2)]])
  ]);
  const tr = (id, o) => ({ id, status: 'matched', iou: '', turn: null, log: [{ by: o.by, price: o.price, qty: o.qty, iou: o.iou || '', at: o.at }], ...o });
  S.trades = {
    tr1: tr('tr1', { marketId: 'sadat', oid: 'y', yes: J, no: Y, price: 3, qty: 3, iou: 'Shawarma', by: J, at: d(5.2), matchedAt: d(5) }),
    tr2: tr('tr2', { marketId: 'snow', oid: 'y', yes: Y, no: J, price: 35, qty: 10, by: Y, at: d(22.1), matchedAt: d(22) }),
    tr3: tr('tr3', { marketId: 'snow', oid: 'y', yes: J, no: Y, price: 52, qty: 5, iou: 'Coffee', by: J, at: d(2.1), matchedAt: d(2) }),
    tr4: { ...tr('tr4', { marketId: 'cup', oid: 'b', yes: J, no: Y, price: 24, qty: 4, by: J, at: d(6.4), matchedAt: d(6) }), log: [{ by: J, price: 20, qty: 4, iou: '', at: d(6.4) }, { by: Y, price: 24, qty: 4, iou: '', at: d(6.2) }] },
    tr5: tr('tr5', { marketId: 'first', oid: 'y', yes: Y, no: J, price: 55, qty: 10, iou: 'Ice cream', by: Y, at: d(40.1), matchedAt: d(40) }),
    tr7: tr('tr7', { marketId: 'dinner', oid: 'y', yes: J, no: MY, price: 68, qty: 5, iou: 'Dessert', by: J, at: d(1.1), matchedAt: d(1) }),
    tr8: { id: 'tr8', marketId: 'dinner', oid: 'y', yes: MY, no: null, price: 65, qty: 4, iou: '', by: MY, turn: null, open: true, status: 'offered', at: d(0.1), log: [{ by: MY, price: 65, qty: 4, iou: '', at: d(0.1) }] },
    tr6: { id: 'tr6', marketId: 'btc', oid: 'y', yes: J, no: Y, price: 25, qty: 8, iou: 'Dinner', by: J, turn: Y, status: 'offered', at: d(0.2), log: [{ by: J, price: 25, qty: 8, iou: 'Dinner', at: d(0.2) }] }
  };
  S.comments = {
    c1: { id: 'c1', marketId: 'sadat', by: J, text: '3% is free money and you know it', at: d(5), react: { '💀': [Y] } },
    c2: { id: 'c2', marketId: 'sadat', by: Y, text: 'Zero. Zero percent. Enjoy buying me shawarma.', at: d(4.8), react: { '🔥': [J], '😂': [J] } },
    c3: { id: 'c3', marketId: 'snow', by: J, text: "52 is generous, it's barely snowed", at: d(2), react: {} },
    c4: { id: 'c4', marketId: 'snow', by: Y, text: 'Pearson always gets one big dump in February', at: d(1.9), react: { '🧢': [J] } }
  };
  S.seals = { 'snow--demo-jordan': { marketId: 'snow', uid: J, at: d(3) } };
  S.reveals = { 'first--demo-you': { marketId: 'first', uid: Y, probs: { y: 70 }, at: d(41) }, 'first--demo-jordan': { marketId: 'first', uid: J, probs: { y: 35 }, at: d(41) } };
  S.myFc = { snow: { marketId: 'snow', probs: { y: 58 }, at: d(1) } };
  S.ious = {};
  S.loans = { ln1: { id: 'ln1', uid: J, amount: LOAN, owe: LOAN_OWE, at: d(20) } };
  ls.set('cel:' + Y, ['first']); ls.set('upset:' + Y, []);
  fxDemo(n, [Y, J, MY, SM, AV]);
  for (const c of [...COLS, 'myFc', 'fx_matches']) bump(c);
  route = parseHash(); if (route.v === 'join') route = { v: 'markets' };
  // Rocket League jackpots: a 3v3 squad with a tournament coming up, a dusty 2v2, and one that's up for grabs
  const rt = (id, cardId, at, res, picks) => { S.rl_tourneys[id] = { id, cardId, startsAt: at, createdAt: at - 3 * 3600000, label: '', ...(res ? { res: { ...res, at: at + 50 * 60000 } } : {}) }; for (const [u, p] of Object.entries(picks || {})) S.rl_picks[id + '--' + u] = { id: id + '--' + u, tourneyId: id, member: u, pick: p, at: at - 3600000 }; };
  S.rl_cards = {
    'rl-squad': { id: 'rl-squad', mode: '3v3', size: 3, lineup: [Y, J, MY].sort(), randoms: 0, buyIn: 100, createdBy: Y, createdAt: d(10), status: 'active' },
    'rl-duo': { id: 'rl-duo', mode: '2v2', size: 2, lineup: [Y, J].sort(), randoms: 0, buyIn: 100, createdBy: J, createdAt: d(25), status: 'active' },
    'rl-maya': { id: 'rl-maya', mode: 'extra', size: 3, lineup: [J, MY].sort(), randoms: 1, buyIn: 100, createdBy: MY, createdAt: d(40), status: 'active' }
  };
  S.rl_tourneys = {}; S.rl_picks = {}; S.rl_reports = {};
  // Update 3.1: the squad has three weeks of nights, so its rank and Vinnie's prices come from its record
  S.rl_cards['rl-squad'].createdAt = d(26);
  const sq = [1, 0, 2, 1, 0, 1, 3, 0, 1, 2, 1, 0, 2, 1, 2, 3];
  sq.forEach((o, i) => rt('rlt-s' + i, 'rl-squad', d(25 - i * 1.5) - 2 * 3600000, { kind: 'agree', outcome: o }, { [Y]: (o + i) % 4, [J]: o, [MY]: (i % 3) + 1 }));
  const nx = rlUpcoming('3v3').find(x => x.at - RL.CLOSE > n + 15 * 60000) || { at: n + 3 * 3600000 };
  rt('rlt-c', 'rl-squad', nx.at, null, { [J]: 4 });
  S.rl_tourneys['rlt-c'].createdAt = n - 2 * 3600000;
  [0, 1, 0, 0, 2, 1].forEach((o, i) => rt('rlt-d' + i, 'rl-duo', d(24 - i * 2), { kind: 'agree', outcome: o }, { [Y]: 2, [J]: (o + 1) % 6 }));
  rt('rlt-e', 'rl-maya', d(35), { kind: 'agree', outcome: 3 }, { [J]: 1, [MY]: 2 });
  S.rl_bets = {}; S.rl_bounties = {};
  const bet = (tid, u, kind, pick, amount) => { S.rl_bets[tid + '--' + u] = { id: tid + '--' + u, tourneyId: tid, member: u, kind, pick, amount, at: S.rl_tourneys[tid].startsAt - 3 * 3600000 }; };
  bet('rlt-s15', SM, 'x', 1, 150); bet('rlt-s15', AV, 'up', 2, 80); bet('rlt-s14', SM, 'up', 3, 60); bet('rlt-s13', AV, 'x', 0, 100);
  bet('rlt-c', SM, 'x', 3, 120); bet('rlt-c', AV, 'up', 2, 75); bet('rlt-c', J, 'up', 3, 50);
  S.rl_bounties['rlt-c--' + AV] = { id: 'rlt-c--' + AV, tourneyId: 'rlt-c', member: AV, target: 3, amount: 90, at: n - 3600000 };
  S.rl_bounties['rlt-s15--' + SM] = { id: 'rlt-s15--' + SM, tourneyId: 'rlt-s15', member: SM, target: 2, amount: 60, at: d(3) };
  S.comments['rlc-1'] = { id: 'rlc-1', rlt: 'rlt-s15', by: SM, text: 'SEMIS?? who are you people', at: S.rl_tourneys['rlt-s15'].startsAt + 40 * 60000, react: { '🔥': [AV, J] } };
  S.comments['rlc-2'] = { id: 'rlc-2', rlt: 'rlt-c', by: AV, text: '90 coins says you finally make semis tonight. Prove me right', at: n - 3600000, react: {} };
  mounted = null; render();
}

// ---------- boot ----------
let onboarded = false;
function afterReady() {
  autoReveal();
  if (!P(S.me) && !S.readOnly && !onboarded) { onboarded = true; setTimeout(openOnboard, 400); }
  else popups();
}
setInterval(() => { if (S.ready || !S.live) schedule(); }, 60000);

function tgtHint(k) {
  if (k === 'open') return '<b>Open challenge:</b> everyone can see it until someone takes it. The first friend to accept is your opponent, then it goes private to you two.';
  const u = k.slice(2);
  return `<b>Just you and ${esc(pname(u))}.</b> You can turn it into a pool later if you both agree.`;
}

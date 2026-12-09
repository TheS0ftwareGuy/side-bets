// ---------- Update 3: Vinnie the Vault, the bank with a face ----------
// A little steel vault with a spinning dial for a nose, a gold tooth and shades. His mood follows the bank:
// smug most of the time, sweaty when a live game is going against him, hyped when he's raking it in,
// crying after a bad result, asleep when nothing's on, broke after a terrible month.
const V_MOODS = {
  smug: { label: 'Smug', c: '#d4a017', lines: ['The house always wins. I am the house.', 'Bet against me. I dare you.', 'Love the confidence. Love the coins more.', "Odds are odds, friend. Mine are better."] },
  sweaty: { label: 'Sweaty', c: '#f08a24', lines: ['This is fine. Totally fine.', 'Who let them score?!', 'My dial is spinning for a reason.', "Nobody panic. Especially not me."] },
  crying: { label: 'Crying', c: '#3d6bff', lines: ['You took my lunch money.', "I'm not crying, I'm just leaking.", "Enjoy it. I'll be back.", 'That one hurt my hinges.'] },
  asleep: { label: 'Asleep', c: '#8a94a3', lines: ['Wake me up when there\'s a game.', 'Zzz… quiet week, huh?', 'Five more minutes…'] },
  hyped: { label: 'Hyped', c: '#00a368', lines: ['Thank you for your donations!', 'Cha-ching!', 'Another day, another full vault.', 'Keep them coming, champ.'] },
  broke: { label: 'Broke', c: '#e0245e', lines: ['The vault is… empty.', 'Please. I have a family of coins.', 'There are moths in here.', 'Can I borrow some coins?'] }
};
// the character, as an SVG string. `id` keeps gradient ids unique on a page
let vSeq = 0;
function vinnieSVG(mood = 'smug', size = 96, opt = {}) {
  const k = 'v' + (++vSeq), shades = mood === 'smug' || mood === 'hyped';
  const eyes = mood === 'asleep' ? `<path d="M38 58q8 5 16 0M66 58q8 5 16 0" fill="none" stroke="#2a2f36" stroke-width="3" stroke-linecap="round"/>`
    : mood === 'crying' ? `<path d="M37 55q9-7 17 0M66 55q9-7 17 0" fill="none" stroke="#2a2f36" stroke-width="3" stroke-linecap="round"/><path class="vtear" d="M42 60q-3 8 0 12q3-4 0-12z" fill="#5ab4ff"/><path class="vtear t2" d="M78 60q-3 8 0 12q3-4 0-12z" fill="#5ab4ff"/>`
    : mood === 'broke' ? `<path d="M39 50l12 12M51 50l-12 12M69 50l12 12M81 50l-12 12" stroke="#2a2f36" stroke-width="3.2" stroke-linecap="round"/>`
    : mood === 'sweaty' ? `<path d="M36 48l15-5M84 48l-15-5" stroke="#2a2f36" stroke-width="3" stroke-linecap="round"/><ellipse cx="45" cy="57" rx="8" ry="9" fill="#fff" stroke="#2a2f36" stroke-width="2"/><ellipse cx="75" cy="57" rx="8" ry="9" fill="#fff" stroke="#2a2f36" stroke-width="2"/><circle cx="46" cy="58" r="2.6" fill="#2a2f36"/><circle cx="74" cy="58" r="2.6" fill="#2a2f36"/><path class="vsweat" d="M92 34q-5 9 0 13q5-4 0-13z" fill="#7cc8ff"/><path class="vsweat s2" d="M26 40q-4 7 0 10q4-3 0-10z" fill="#7cc8ff"/>`
    : '';
  const glasses = shades ? `<g class="vshades"><path d="M33 50h54" stroke="#15181c" stroke-width="3"/><rect x="33" y="48" width="23" height="15" rx="6" fill="#15181c"/><rect x="64" y="48" width="23" height="15" rx="6" fill="#15181c"/><path d="M37 52l6 0M68 52l6 0" stroke="#fff" stroke-opacity=".5" stroke-width="2.2" stroke-linecap="round"/></g>` : '';
  const mouth = mood === 'hyped' ? `<path d="M44 84q16 16 32 0z" fill="#2a2f36"/><rect x="62" y="84" width="6" height="6" rx="1.5" fill="url(#${k}g)"/><path d="M50 92q10 5 20 0" fill="#ff7b9c"/>`
    : mood === 'smug' ? `<path d="M46 88q12 6 26-4" fill="none" stroke="#2a2f36" stroke-width="3.2" stroke-linecap="round"/><rect x="63" y="86.5" width="5.5" height="6" rx="1.3" fill="url(#${k}g)" transform="rotate(-14 66 89)"/>`
    : mood === 'sweaty' ? `<path d="M46 90q4-4 7 0t7 0t7 0t7 0" fill="none" stroke="#2a2f36" stroke-width="3" stroke-linecap="round"/>`
    : mood === 'crying' ? `<path d="M46 96q14-15 28 0q-14-5-28 0z" fill="#2a2f36"/><rect x="61" y="86.5" width="5" height="5" rx="1.2" fill="url(#${k}g)"/>`
    : mood === 'asleep' ? `<ellipse cx="60" cy="90" rx="4" ry="3" fill="#2a2f36"/>`
    : `<path d="M48 92q12-6 24 0" fill="none" stroke="#2a2f36" stroke-width="3" stroke-linecap="round"/>`;
  const extra = mood === 'asleep' ? `<text class="vz" x="90" y="26" font-size="14" font-weight="900" fill="#8a94a3">z</text><text class="vz z2" x="99" y="16" font-size="10" font-weight="900" fill="#8a94a3">z</text>`
    : mood === 'hyped' ? `<g class="vcoins"><circle cx="18" cy="24" r="6" fill="url(#${k}g)" stroke="#b97f00"/><circle cx="104" cy="18" r="5" fill="url(#${k}g)" stroke="#b97f00"/><circle cx="108" cy="44" r="4" fill="url(#${k}g)" stroke="#b97f00"/></g>`
    : mood === 'broke' ? `<path d="M94 22l12-8M100 26l10 2M96 30l8 8" stroke="#8a94a3" stroke-width="1.2"/><circle class="vmoth" cx="104" cy="12" r="2.5" fill="#b9a88a"/>` : '';
  const dialTilt = mood === 'broke' ? 'rotate(35 60 72)' : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" class="vin m-${mood}${opt.cls ? ' ' + opt.cls : ''}" width="${size}" height="${Math.round(size * 130 / 120)}" viewBox="0 0 120 130" role="img" aria-label="Vinnie the Vault, ${esc(V_MOODS[mood].label.toLowerCase())}">
    <defs><linearGradient id="${k}b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e3e8ee"/><stop offset=".55" stop-color="#aab4c0"/><stop offset="1" stop-color="#7d8896"/></linearGradient>
      <linearGradient id="${k}d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1f4f7"/><stop offset="1" stop-color="#b9c2cc"/></linearGradient>
      <linearGradient id="${k}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe27a"/><stop offset="1" stop-color="#d08a00"/></linearGradient></defs>
    <ellipse cx="60" cy="124" rx="36" ry="4.5" fill="#000" opacity=".16"/>
    <g class="vbody">
      <rect x="30" y="110" width="16" height="10" rx="4" fill="#4b5563"/><rect x="74" y="110" width="16" height="10" rx="4" fill="#4b5563"/>
      <rect x="9" y="38" width="9" height="14" rx="3" fill="#6b7684"/><rect x="9" y="80" width="9" height="14" rx="3" fill="#6b7684"/>
      <rect x="14" y="18" width="92" height="96" rx="24" fill="url(#${k}b)" stroke="#5b6573" stroke-width="2.5"/>
      <rect x="23" y="27" width="74" height="78" rx="18" fill="url(#${k}d)" stroke="#7a8594" stroke-width="2"/>
      <circle cx="31" cy="35" r="2.2" fill="#7a8594"/><circle cx="89" cy="35" r="2.2" fill="#7a8594"/><circle cx="31" cy="97" r="2.2" fill="#7a8594"/><circle cx="89" cy="97" r="2.2" fill="#7a8594"/>
      <circle cx="36" cy="74" r="5.5" fill="#ff8fab" opacity=".45"/><circle cx="84" cy="74" r="5.5" fill="#ff8fab" opacity=".45"/>
      ${eyes}${glasses}
      <g transform="${dialTilt}"><g class="vdial"><circle cx="60" cy="72" r="9.5" fill="#d9dfe6" stroke="#5b6573" stroke-width="2"/><g stroke="#5b6573" stroke-width="1.4">${Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4; return `<path d="M${(60 + Math.cos(a) * 6.5).toFixed(1)} ${(72 + Math.sin(a) * 6.5).toFixed(1)}L${(60 + Math.cos(a) * 8.6).toFixed(1)} ${(72 + Math.sin(a) * 8.6).toFixed(1)}"/>`; }).join('')}</g><path d="M60 72L60 65" stroke="#e0245e" stroke-width="2.2" stroke-linecap="round"/><circle cx="60" cy="72" r="2" fill="#5b6573"/></g></g>
      ${mouth}
    </g>${extra}</svg>`;
}

// ---------- his mood ----------
const monthStart = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1).getTime(); };
// what the bank expects to make on a game right now (positive = good for Vinnie)
function vGameEV(m) {
  const pr = fxLive(m), bs = fxBetsOf(m.id); if (!pr || !bs.length) return { ev: 0, risk: 0 };
  let ev = 0, risk = 0;
  for (const b of bs) { const pay = Math.round(b.amount * b.odds); ev += b.amount - (pr[b.pick] || 0) * pay; risk += pay - b.amount; }
  return { ev, risk };
}
function vGameMood(m) {
  const r = fxResult(m);
  if (r === 'void') return 'asleep';
  if (r) { const n = fxBetsOf(m.id).reduce((a, b) => a - (fxNet(b) || 0), 0); return n > 0 ? 'hyped' : n < 0 ? 'crying' : 'smug'; }
  const { ev, risk } = vGameEV(m); if (!risk) return 'smug';
  return ev < -Math.max(40, risk * 0.12) ? 'sweaty' : ev > Math.max(40, risk * 0.12) && fxState(m) === 'live' ? 'hyped' : 'smug';
}
function vMood() {
  if (memo.vm) return memo.vm;
  const games = fxList().filter(m => fxBetsOf(m.id).length);
  const live = games.filter(m => fxState(m) === 'live');
  let mood;
  if (live.length) {
    let ev = 0, risk = 0; for (const m of live) { const x = vGameEV(m); ev += x.ev; risk += x.risk; }
    mood = ev < -Math.max(50, risk * 0.12) ? 'sweaty' : ev > Math.max(50, risk * 0.12) ? 'hyped' : 'smug';
  } else {
    const done = games.filter(m => fxResult(m) && fxResult(m) !== 'void' && now() - (m.endAt || m.kickoff + 7200000) < 3 * 3600000).sort((a, b) => (b.endAt || b.kickoff) - (a.endAt || a.kickoff))[0];
    if (done) return (memo.vm = vGameMood(done));
    const month = fxBank(monthStart()), recent = fxBank(now() - 2 * DAY);
    if (month.net < -2500) mood = 'broke';
    else if (recent.paid || recent.took) mood = recent.net > 300 ? 'hyped' : recent.net < 0 ? 'crying' : 'smug';
    else if (!games.some(m => Math.abs(m.kickoff - now()) < 3 * DAY) && !fxList().some(m => fxInGroup(m.id) && fxState(m) === 'open' && m.kickoff - now() < DAY)) mood = 'asleep';
    else mood = 'smug';
  }
  return (memo.vm = mood);
}
const vLine = (mood, seed = Math.floor(now() / 600000)) => { const l = V_MOODS[mood].lines; return l[Math.abs(seed) % l.length]; };

// ---------- pop-ups: cheeky, rare, and easy to switch off ----------
const vMuteKey = () => 'vmute:' + (S.realMe || 'guest');
const vMuted = () => !!ls.get(vMuteKey(), false);
let vLast = 0, vTimer = 0;
function vPop(mood, text, opt = {}) {
  if (vMuted() || S.gate || document.hidden) return false;
  const day = new Date().toDateString(), cnt = ls.get('vpop:' + (S.realMe || 'guest'), { day, n: 0 });
  if (cnt.day !== day) { cnt.day = day; cnt.n = 0; }
  if (!opt.force && (now() - vLast < 45000 || cnt.n >= 10)) return false;
  vLast = now(); cnt.n++; ls.set('vpop:' + (S.realMe || 'guest'), cnt);
  let el = $('#vpop');
  if (!el) { el = document.createElement('div'); el.id = 'vpop'; el.className = 'vpop'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.innerHTML = `<div class="vpop-v">${vinnieSVG(mood, 64)}</div><div class="vpop-b"><b>Vinnie <span style="color:${V_MOODS[mood].c}">· ${esc(V_MOODS[mood].label)}</span></b><p>${esc(text)}</p><span class="vpop-a">${opt.href ? `<a href="${esc(opt.href)}" data-vclose>${esc(opt.cta || 'Take a look')}</a>` : ''}<button type="button" data-act="v-mute">Mute Vinnie</button></span></div><button type="button" class="vpop-x" data-vclose aria-label="Close">×</button>`;
  el.classList.remove('out'); void el.offsetWidth; el.classList.add('in');
  clearTimeout(vTimer); vTimer = setTimeout(() => vHide(), opt.ms || 7000);
  return true;
}
function vHide() { const el = $('#vpop'); if (!el) return; el.classList.remove('in'); el.classList.add('out'); }
document.addEventListener('click', e => { if (e.target.closest('#vpop [data-vclose]')) vHide(); });
// what makes him talk
const vSeen = new Set();
function vOnGame(prev, m) {
  if (!fxBetsOf(m.id).length) return;
  const was = fxResult(prev), r = fxResult(m);
  if (!was && r && r !== 'void' && !vSeen.has('ft:' + m.id)) {
    vSeen.add('ft:' + m.id);
    const per = {}; for (const b of fxBetsOf(m.id)) per[b.member] = (per[b.member] || 0) + (fxNet(b) || 0);
    const bank = -Object.values(per).reduce((a, b) => a + b, 0);
    const big = Object.entries(per).sort((a, b) => a[1] - b[1]);
    if (bank > 0) { const [u, n] = big[0]; setTimeout(() => vPop('hyped', `${fxTitle(m)}: thanks for the ${fmtC(bank)} coins${n < 0 ? `, especially you, ${u === S.me ? 'you' : pname(u)}` : ''}. Pleasure doing business.`, { href: '#fx-' + m.id, cta: 'See the damage', force: true }), 1800); }
    else if (bank < 0) { const [u, n] = big[big.length - 1]; setTimeout(() => vPop('crying', `${n > 0 ? (u === S.me ? 'You' : pname(u)) + ' just took ' + fmtC(n) + ' off me' : 'I just paid out ' + fmtC(-bank)} on ${fxTitle(m)}. This isn't over.`, { href: '#fx-' + m.id, cta: 'Rub it in', force: true }), 1800); }
    return;
  }
  const [ph, pa] = fxScore(prev), [h, a] = fxScore(m);
  if (h + a > ph + pa && fxState(m) === 'live') {
    const before = vGameEV(prev).ev, after = vGameEV(m).ev;
    if (after < before - 50) setTimeout(() => vPop('sweaty', `${fxTeam(h > ph ? m.home : m.away).name} scored and my dial is spinning. ${vLine('sweaty', h * 7 + a)}`, { href: '#fx-' + m.id, cta: 'Watch it' }), 2500);
    else if (after > before + 50) setTimeout(() => vPop('hyped', `${fxTeam(h > ph ? m.home : m.away).name} scored. ${vLine('hyped', h + a * 5)}`, { href: '#fx-' + m.id, cta: 'Watch it' }), 2500);
  }
}
function vOnBet(m, bet) {
  if (Math.random() < 0.55) setTimeout(() => vPop('smug', bet.odds >= 4 ? `${fmtC(bet.amount)} on ${fxLabel(m, bet.pick)} at ${(+bet.odds).toFixed(2)}? Bold. I'll be keeping those coins warm.` : `${fmtC(bet.amount)} on ${fxLabel(m, bet.pick)}. Thanks for playing. I'll hold onto these for you.`), 900);
}

// ---------- the mood card on Matchday: his month, the Most Wanted, and today's boost ----------
function vMonth() {
  const ms = monthStart(), b = { ...fxBank(ms) };
  if (typeof rkBankSince === 'function') { const r = rkBankSince(ms); b.net += r.kept - r.paid; b.paid += r.paid; b.took += r.kept; b.by = { ...b.by }; for (const [u, n] of Object.entries(r.by)) b.by[u] = (b.by[u] || 0) + n; }
  const top = Object.entries(b.by).sort((a, b2) => b2[1] - a[1])[0];
  return { ...b, wanted: top && top[1] > 0 ? { u: top[0], n: top[1] } : null };
}
const vBoost = () => fxList().filter(m => m.boost && fxBettable(m) && fxOdds(m)).sort((a, b) => a.kickoff - b.kickoff)[0] || null;
function vCardHTML() {
  const mood = vMood(), mo = vMonth(), bst = vBoost(), muted = vMuted(), net = mo.net;
  const wanted = mo.wanted ? `<div class="vwanted"><span class="vw-h">WANTED</span>${avatar(mo.wanted.u, 'lg')}<b>${esc(mo.wanted.u === S.me ? 'You' : pname(mo.wanted.u))}</b><span>Took <b class="num">${fmtC(mo.wanted.n)}</b> off the bank this month</span><small>Reward: bragging rights</small></div>`
    : `<div class="vwanted none"><span class="vw-h">WANTED</span><span class="vw-q" aria-hidden="true">?</span><b>Nobody yet</b><span>Beat the bank this month to get your face up here</span></div>`;
  const boost = bst ? (() => { const p = bst.boost.pick, was = fxOdds(bst)[p]; return `<div class="vboost"><span class="vb-h">${BOLT}Vinnie's daily boost</span><b>${esc(fxLong(bst, p))}</b><span class="muted">${esc(fxTitle(bst))} · ${esc(fxWhen(bst.kickoff))}</span><span class="vb-o"><s class="num">${was.toFixed(2)}</s><b class="num">${(+bst.boost.odds).toFixed(2)}</b></span><button type="button" class="btn sm pri" data-act="fx-slip" data-fx="${esc(bst.id)}" data-p="${p}" ${fxMyPick(bst.id) && fxMyPick(bst.id) !== p ? 'disabled' : ''}>Bet the boost</button></div>`; })()
    : `<div class="vboost none"><span class="vb-h">${BOLT}Vinnie's daily boost</span><b>No boost right now</b><span class="muted">He picks one price a day to make juicier. Check back tomorrow.</span></div>`;
  return `<div class="vc-me m-${mood}">${vinnieSVG(mood, 104, { cls: 'big' })}<div><span class="vc-k">The bank</span><h3>Vinnie the Vault <span class="vmood" style="--mc:${V_MOODS[mood].c}">${esc(V_MOODS[mood].label)}</span></h3><p class="vc-q">“${esc(vLine(mood))}”</p>
      <div class="vc-pl"><small>This month</small><b class="num ${net > 0 ? 'up' : net < 0 ? 'dn' : ''}">${net > 0 ? '+' : net < 0 ? '−' : ''}${fmtC(Math.abs(net))}</b><span>${net >= 0 ? 'Vinnie is up' : 'Vinnie is down'} · kept ${fmtC(mo.took)}, paid ${fmtC(mo.paid)}</span></div>
      <button type="button" class="lnk vc-mute" data-act="v-mute" aria-pressed="${muted}">${muted ? 'Pop-ups off · turn on' : 'Pop-ups on · mute'}</button></div></div>${wanted}${boost}`;
}
document.addEventListener('click', e => {
  const a = e.target.closest('[data-act="v-mute"]'); if (!a) return;
  const m = !vMuted(); ls.set(vMuteKey(), m); if (m) vHide();
  toast(m ? "Vinnie's muted. He'll sulk quietly." : "Vinnie's back. Brace yourself.");
  schedule();
});

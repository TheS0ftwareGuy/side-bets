// ---------- Update 2: Rocket League jackpots — screens ----------
const RL_ICON = (s = 18) => `<svg class="rlico" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.5c3 2.4 4.6 5.8 4.6 9.6L12 16.8l-4.6-4.7C7.4 8.3 9 4.9 12 2.5z"/><circle cx="12" cy="9" r="1.7"/><path d="M7.6 12.4 5 15.5l3.2.9M16.4 12.4 19 15.5l-3.2.9M10.2 19.2 12 21.8l1.8-2.6"/></svg>`;
const rlRnd = () => '<span class="av rnd" title="Random teammate">?</span>';
const rlFaces = (c, cls = '') => (c.lineup || []).map(u => avatar(u, cls)).join('') + Array.from({ length: c.randoms || 0 }, rlRnd).join('');
const rlBadgeHTML = u => rlBadges(u).map(b => b.kind === 'throw' ? '<span class="rlbadge throw" title="Two people called a throw. Lasts a week.">🚫 Caught throwing</span>' : '<span class="rlbadge trust" title="A throw call nobody owned up to. Lasts a week.">🫠 Trust issues</span>').join('');
const rlWho = u => `${avatar(u, 'sm')}<b>${esc(u === S.me ? 'You' : pname(u))}</b>${rlBadgeHTML(u)}`;
const rlWonWho = w => w.users.map(u => u === S.me ? 'You' : pname(u)).join(' & ');
const rlTourTitle = (cc, t) => `${rlTitle(cc.c.mode, cc.c.size, t.startsAt)} · ${clockStr(t.startsAt)}`;
const rlPctNow = cc => { const T = rkTeam(cc); return T && rkOnAt(now()) ? rkPctsFrom(T) : rlPcts(cc.c.mode, now()); };
const rlIsComeback = (cc, t) => !!cc.lastPlay && ((t && (t.createdAt || t.startsAt)) || now()) - cc.lastPlay >= RL.COMEBACK;
// before picks are revealed: what calling round i would add if everyone in the lineup picks and you're the only one right
const rlEst = (cc, i, pct, seed = 0) => rlSplit(cc.jack + seed + cc.c.lineup.length * RL.BUY, 1, pct[i]).bonus;
const PRIZE_NOTE = `The prize is the jackpot plus the ${RL.BUY} from everyone who gets it wrong. Call it right and you get your own ${RL.BUY} back plus your round's share; if others called the same round, you split that share. Only Win it all takes everything, so the rest rolls over.`;

// ---------- the card on the Markets page ----------
function rlStatus(cc) {
  const t = cc.open, mine = rlIn(cc), c = cc.c;
  if (cc.state === 'moved') return { txt: 'Jackpot moved' };
  if (t) {
    const ph = rlPhase(t), ck = rlCheck(t), my = rlMyPick(t);
    if (ph === 'open') return { txt: `<b>${esc(rlTourTitle(cc, t))}</b><span>Picks close in <span class="cd num" data-until="${t.startsAt - RL.CLOSE}">${until(t.startsAt - RL.CLOSE)}</span></span>`, btn: mine ? (my == null ? `<a class="btn sm pri" href="#rl-${esc(cc.id)}">Make your pick</a>` : `<span class="rlmine">Your pick: <b>${esc(RL_SHORT[my])}</b></span>`) : '' };
    if (ph === 'live' && !ck.got.length) return { txt: `<b>Playing now</b><span>${esc(rlModeName(c.mode, c.size))} · timer ends ${clockStr(t.startsAt + RL.LEN)}</span>`, btn: mine ? `<a class="btn sm" href="#rl-${esc(cc.id)}">Enter result</a>` : '' };
    return { txt: `<b>${ck.disputed ? "Answers don't match" : 'Waiting on results'}</b><span>${ck.wait.length ? 'Still to answer: ' + esc(ck.wait.map(pname).join(', ')) : 'Settling…'}</span>`, btn: mine && !rlMyReport(t) ? `<a class="btn sm pri" href="#rl-${esc(cc.id)}">Enter result</a>` : '' };
  }
  if (cc.won) return { txt: `<b>🏆 ${esc(rlWonWho(cc.won))} took ${fmtC(cc.won.amt)}</b><span>${cc.won.kind === 'raffle' ? 'Won the jackpot raffle' : cc.won.kind === 'bounty' ? 'Stolen while it was up for grabs' : 'Called the win'}</span>`, btn: mine ? `<a class="btn sm pri" href="#rl-${esc(cc.id)}">Run it back?</a>` : '' };
  const last = cc.last;
  return { txt: last ? `<b>Last time: ${esc(rlResultWord(last))}</b><span>${cc.since ? cc.since + (cc.since === 1 ? ' tournament' : ' tournaments') + ' without a hit' : 'Fresh jackpot'}</span>` : '<b>No tournament yet</b><span>Pick one and make your calls</span>', btn: mine ? `<a class="btn sm" href="#rl-${esc(cc.id)}">Start a tournament</a>` : '' };
}
const rlResultWord = info => info.kind === 'void' ? 'nobody picked' : info.kind === 'none' ? "didn't play" : info.kind === 'stalemate' ? 'called off' : RL_ROUNDS[info.outcome].toLowerCase();
function rlChips(cc) {
  const out = [];
  if (cc.grabs) out.push(`<span class="rlchip grab" title="Untouched for 30 days. Any lineup that calls a win steals it. Play a tournament to defend it.">Up for grabs</span>`);
  else if (cc.comebackNext && !cc.open) out.push(`<span class="rlchip back" title="It's been 2 weeks. In the next tournament, the bank matches everyone's winnings.">Comeback ×2</span>`);
  else if (cc.dusty) out.push(`<span class="rlchip dust" title="Nobody's played this for a week.">Collecting dust</span>`);
  if (cc.c.move) out.push('<span class="rlchip mv">Move requested</span>');
  return out.join('');
}
function rlCardHTML(cc) {
  const st = rlStatus(cc), c = cc.c;
  return `<div class="rlc${cc.dusty ? ' dusty' : ''}${cc.won && !cc.open ? ' won' : ''}${cc.grabs ? ' grabs' : ''}" data-rl="${esc(cc.id)}" tabindex="0" role="link" aria-label="${esc(rlCardMode(c) + ' jackpot, ' + rlLineupName(c))}">
    <div class="rlc-top"><span class="rlmode">${RL_ICON(14)}${esc(rlCardMode(c))}</span>${rkChip(cc)}${rlChips(cc)}</div>
    <div class="rlc-who"><span class="rlfaces">${rlFaces(c, 'sm')}</span><span class="rlnames">${esc(rlLineupName(c, 3))}</span>${(() => { const T = rkTeam(cc); return T && T.n ? `<span class="rkform mini">${rkPills(T.outs.slice(-5))}</span>` : ''; })()}</div>
    <div class="rlc-jack"><small>Jackpot</small><b class="num">${fmtC(cc.jack)}</b>${cc.bountyFor ? `<span class="rlgrab">+${fmtC(cc.bountyFor)} up for grabs</span>` : ''}</div>
    <div class="rlc-st">${st.txt}</div>${st.btn ? `<div class="rlc-act">${st.btn}</div>` : ''}</div>`;
}
function rlHomeHTML() {
  const list = rlActive().filter(cc => cc.open || cc.played || cc.jack || cc.won || rlIn(cc))
    .sort((a, b) => (rlIn(b) - rlIn(a)) || ((b.open ? 1 : 0) - (a.open ? 1 : 0)) || (b.jack - a.jack));
  if (!list.length) return '';
  return `<div class="sech"><h2>${RL_ICON(20)} Rocket League jackpots</h2><span class="sechr"><button class="lnk" data-act="rk-news">What's new in 3.1</button><button class="lnk" data-act="rl-how">How it works</button><button class="btn sm" data-act="rl-new">New tournament</button></span></div><div class="rlgrid">${list.map(rlCardHTML).join('')}</div>`;
}

// ---------- the live banner on the Markets page: shows from the moment picks lock until the hour is up ----------
function rlLiveList() {
  const out = [];
  for (const cc of rlActive()) { const t = cc.open; if (t && !t.res && rlPhase(t) === 'live') out.push({ cc, t }); }
  return out.sort((a, b) => (rlIn(b.cc) - rlIn(a.cc)) || a.t.startsAt - b.t.startsAt);
}
const rlLiveSig = () => JSON.stringify([rlLiveList().map(({ cc, t }) => [t.id, now() < t.startsAt, rlCheck(t).got.length, rlState().picks[t.id] || {}, cc.jack]), S.vx.players, S.me]);
function rlLiveBannerHTML() {
  return rlLiveList().map(({ cc, t }) => {
    const c = cc.c, pre = now() < t.startsAt, ck = rlCheck(t), pk = rlState().picks[t.id] || {}, who = Object.keys(pk), mine = rlIn(cc);
    const end = t.startsAt + RL.LEN, f = pre ? 1 : clamp((end - now()) / RL.LEN, 0, 1);
    const tag = pre ? `<span class="rlv-tag soon"><i></i>Picks locked</span>` : ck.got.length ? `<span class="rlv-tag"><i></i>Results coming in</span>` : `<span class="rlv-tag"><i></i>Live</span>`;
    const picks = who.length ? who.map(u => `<span class="rlv-pk">${avatar(u, 'sm')}<span>${esc(u === S.me ? 'You' : pname(u))}</span><b>${esc(RL_SHORT[pk[u]])}</b></span>`).join('') : '<span class="rlv-none">No picks this time</span>';
    const go = mine ? (pre ? 'Good luck' : ck.got.length ? 'Enter your result' : 'Done early? Enter result') : 'Watch it';
    return `<a class="rlv" href="#rl-${esc(cc.id)}" data-start="${t.startsAt}" data-end="${end}" data-ph="${pre ? 'pre' : 'live'}" style="--f:${f.toFixed(4)}" aria-label="${esc((pre ? 'Starting soon: ' : 'Live now: ') + rlTourTitle(cc, t))}">
      <span class="rlv-fx" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><span class="rlv-ball"></span></span>
      <span class="rlv-main"><span class="rlv-top">${tag}<span class="rlv-mode">${RL_ICON(14)}${esc(rlCardMode(c))}</span>${(() => { const cx = rkCtx(t); return cx && cx.on && (cx.rule !== 'normal' || cx.main) ? `<span class="rlv-mode rkv">${cx.main ? '🏆 Main Event' : RK_RULES[cx.rule].ic + ' ' + esc(RK_RULES[cx.rule].n)}</span>` : ''; })()}</span>
        <b class="rlv-h">${esc(rlTourTitle(cc, t))}</b>
        <span class="rlv-who"><span class="rlfaces">${rlFaces(c, 'sm')}</span><span>${esc(rlLineupName(c, 3))}</span></span></span>
      <span class="rlv-jack"><small>Jackpot on the line</small><b class="num">${fmtC(cc.jack)}</b><span>${who.length ? `+${fmtC(who.length * RL.BUY)} in buy-ins` : 'No buy-ins yet'}</span></span>
      <span class="rlv-picks"><small>The picks</small><span class="rlv-pl">${picks}</span></span>
      <span class="rlv-ring"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="27"/><circle class="arc" cx="32" cy="32" r="27" pathLength="1"/></svg><span class="rlv-t"><small>${pre ? 'starts in' : 'time left'}</small><b class="num rlv-cd" data-to="${pre ? t.startsAt : end}">${rlMmss((pre ? t.startsAt : end) - now())}</b></span></span>
      <span class="rlv-go">${go}<span aria-hidden="true">→</span></span></a>`;
  }).join('');
}
const rlMmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
// keep the ring draining and the clock ticking, and redraw when a banner moves from "starting" to "live" or its hour is up
setInterval(() => {
  for (const el of $$('.rlv[data-end]')) {
    const n = now(), st = +el.dataset.start, end = +el.dataset.end, cd = $('.rlv-cd', el);
    el.style.setProperty('--f', (n < st ? 1 : clamp((end - n) / RL.LEN, 0, 1)).toFixed(4));
    if (cd) cd.textContent = rlMmss(+cd.dataset.to - n);
    if (el.dataset.ph !== (n < st ? 'pre' : n < end ? 'live' : 'over')) { el.dataset.ph = 'x'; schedule(); }
  }
}, 1000);

// ---------- the jackpot page ----------
function renderRl(v) {
  const cc = rlState().C[route.id];
  if (!cc) {
    if (mounted !== 'rlnf:' + route.id) { mounted = 'rlnf:' + route.id; }
    v.innerHTML = `<div class="wrap sec"><a class="back" href="#markets">← All markets</a><div class="empty"><h3>${loading() ? 'Loading…' : 'Jackpot not found'}</h3></div></div>`;
    return;
  }
  if (mounted !== 'rl:' + cc.id) {
    mounted = 'rl:' + cc.id;
    v.innerHTML = `<div class="wrap"><a class="back" href="#markets">← All markets</a><div id="rlHero"></div>
      <div class="dgrid"><div class="dmain"><div id="rlNow"></div><div id="rkTonight"></div><div id="rkThread"></div><div id="rlHist"></div></div>
      <aside class="dside"><div id="rkTeam"></div><div id="rlPays"></div><div id="rlMove"></div><div id="rkBoard"></div><div class="box rlhow"><h3>How it works</h3><p class="note" style="margin:0 0 10px">One secret pick each, ${RL.BUY} coins in. Bets close 5 minutes before the start. Call it right and you get your ${RL.BUY} back plus a share of the prize; calling the win takes everything.</p><button type="button" class="btn" style="width:100%" data-act="rl-how">See the walkthrough</button><button type="button" class="btn ghost" style="width:100%;margin-top:6px" data-act="rk-news">What's new in Update 3.1</button></div></aside></div></div>`;
    window.scrollTo(0, 0);
  }
  const minute = Math.floor(now() / 30000);
  const sig = JSON.stringify([RL_T.map(k => S.vx[k]), S.vx.players, minute, S.me]), csig = sig + (S.vx.comments || 0);
  region($('#rlHero'), sig, rlHeroHTML(cc));
  region($('#rlNow'), sig, rlNowHTML(cc), () => rlMountNow(cc));
  region($('#rkTonight'), sig, rkTonightHTML(cc), () => rkCelebrate(cc));
  region($('#rkThread'), csig, rkThreadHTML(cc), () => { const th = $('#rkThread .fxthread'); if (th) th.scrollTop = th.scrollHeight; });
  region($('#rkTeam'), sig, rkTeamHTML(cc));
  region($('#rkBoard'), sig, rkBoardHTML(cc));
  region($('#rlHist'), sig, rlHistHTML(cc));
  region($('#rlPays'), sig, rlPaysHTML(cc));
  region($('#rlMove'), sig, rlMoveHTML(cc));
}
function rlHeroHTML(cc) {
  const c = cc.c;
  return `<div class="rlhero${cc.dusty ? ' dusty' : ''}"><div class="rlh-l"><div class="rlc-top"><span class="rlmode">${RL_ICON(15)}${esc(rlCardMode(c))}</span>${rkChip(cc)}${rlChips(cc)}${cc.state !== 'active' ? `<span class="rlchip">${cc.state === 'moved' ? 'Moved' : 'Closed'}</span>` : ''}</div>
    <h1 class="rlh-t">${esc(rlLineupName(c))}</h1>
    <div class="rlh-who">${(c.lineup || []).map(u => `<span class="rlperson">${rlWho(u)}</span>`).join('')}${c.randoms ? `<span class="rlperson">${rlRnd()}<b>${c.randoms === 1 ? 'Random' : c.randoms + ' randoms'}</b></span>` : ''}</div></div>
    <div class="rlh-jack"><small>${cc.state === 'moved' ? 'Moved out' : 'Jackpot'}</small><b class="num" data-count="${cc.state === 'moved' ? cc.movedAmt || 0 : cc.jack}">${fmtC(cc.state === 'moved' ? cc.movedAmt || 0 : cc.jack)}</b>
    <span>${cc.state !== 'active' ? '' : cc.since ? `${cc.since} ${cc.since === 1 ? 'tournament' : 'tournaments'} without a hit` : 'Grows every time nobody calls the win'}</span>${cc.bountyFor ? `<span class="rlgrab">+${fmtC(cc.bountyFor)} up for grabs from other lineups</span>` : ''}
    ${cc.grabs ? `<span class="rlwarn">Up for grabs: play before ${dayStr(cc.raffleAt)} or it's raffled</span>` : cc.dusty ? `<span class="rlwarn">Collecting dust: ${Math.floor(cc.idle / DAY)} days without a tournament</span>` : ''}</div></div>`;
}
function rlNowHTML(cc) {
  const c = cc.c, mine = rlIn(cc), t = cc.open;
  if (cc.state === 'moved') { const to = rlState().C[cc.movedTo]; return `<div class="box rlnow"><h3>This jackpot moved</h3><p class="muted" style="margin:0 0 10px">${fmtC(cc.movedAmt || 0)} coins went to ${to ? `<a href="#rl-${esc(to.id)}">${esc(rlLineupName(to.c))}'s ${esc(rlCardMode(to.c))}</a>` : 'another lineup'} on ${dayStr(c.movedAt)}, with everyone on this card agreeing.</p></div>`; }
  if (cc.state === 'archived') return `<div class="box rlnow"><h3>This jackpot is closed</h3><p class="muted" style="margin:0">${c.next && rlState().C[c.next] ? `It was run back: <a href="#rl-${esc(c.next)}">see the new one</a>.` : 'Start another one from New market whenever you want.'}</p></div>`;
  const move = c.move && (now() - c.move.at < RL.MOVE) ? rlMovePending(cc) : '';
  if (t) {
    const ph = rlPhase(t);
    if (ph === 'open') return move + rlOpenHTML(cc, t);
    return move + rlLiveHTML(cc, t);
  }
  let html = move;
  if (cc.won) {
    const w = cc.won, mineWon = w.users.includes(S.me);
    html += `<div class="box rlnow rlwin"><div class="rlconf" aria-hidden="true"></div><span class="gd-kick">${w.kind === 'raffle' ? 'Jackpot raffle' : w.kind === 'bounty' ? 'Stolen' : 'Jackpot hit'}</span><h3>🏆 ${esc(rlWonWho(w))} ${w.users.length > 1 ? 'split' : 'took'} ${fmtC(w.amt)} coins</h3>
      <p class="muted" style="margin:0 0 14px">${w.kind === 'raffle' ? 'Nobody touched it for 60 days, so it went to a raffle: one ticket for every tournament played.' : w.kind === 'bounty' ? `It sat for 30 days and was stolen by a ${esc(rlState().C[w.by] ? rlCardMode(rlState().C[w.by].c) : 'another')} win.` : mineWon ? 'You called the win. Legend.' : 'Called the win and cleared the jackpot.'}</p>
      ${mine ? `<div class="row2"><button class="btn pri" data-act="rl-again" data-cid="${esc(cc.id)}">Run it back</button><button class="btn" data-act="rl-end" data-cid="${esc(cc.id)}">End it</button></div><p class="note" style="margin:8px 0 0">Run it back starts a fresh jackpot for the same lineup. End it closes this one, and you can start another from New market.</p>` : ''}</div>`;
  }
  if (cc.last) html += rlLastHTML(cc, cc.last);
  if (mine && !cc.won) html += `<div class="box rlnow"><h3>Start a tournament</h3>${rlSlotsHTML(c.mode, c.size, cc)}<button class="btn pri" style="width:100%;margin-top:12px" data-act="rl-start-here" data-cid="${esc(cc.id)}">Start tournament</button></div>`;
  else if (!mine && !cc.won && !cc.last) html += `<div class="box rlnow"><h3>No tournament yet</h3><p class="muted" style="margin:0">Only ${esc(rlLineupName(c))} can start one and pick.</p></div>`;
  return html;
}
// the schedule, in the viewer's own time, with closed tournaments greyed out
function rlSlotsHTML(mode, size, cc) {
  const ups = rlUpcoming(mode).filter(x => x.at > now() - 30 * 60000);
  const blocked = cc && cc.c.lineup.length === 2 ? cc.c.lineup.find(u => rlBlockedUntil(u)) : null;
  const first = ups.find(x => !x.closed);
  return `${blocked ? `<p class="rlwarn">🫠 ${esc(blocked === S.me ? "You're" : pname(blocked) + ' is')} on a 2v2 timeout until ${esc(dayClock(rlBlockedUntil(blocked)))}.</p>` : ''}<div class="rlslots" role="radiogroup" aria-label="Tournament">${ups.map(x => `<button type="button" class="rlslot" role="radio" data-at="${x.at}" aria-checked="${first && x.at === first.at}" ${x.closed ? 'disabled' : ''}><b>${esc(rlTitle(mode, size, x.at))}</b><span class="num">${clockStr(x.at)}</span><small>${x.closed ? (x.at > now() ? 'Closed' : 'Started') : 'Bets close ' + clockStr(x.at - RL.CLOSE)}</small></button>`).join('')}
    <label class="rlslot rlother" role="radio" aria-checked="${!first}"><b>Another time</b><input type="datetime-local" class="inp" id="rlCustom" aria-label="Another start time"></label></div><p class="fhint">Times are in your time zone${tzStr() ? ' (' + esc(tzStr()) + ')' : ''}.</p>`;
}
function rlMountSlots(root) {
  const slots = $$('.rlslot', root);
  const set = el => slots.forEach(s => s.setAttribute('aria-checked', s === el));
  for (const s of slots) s.addEventListener('click', () => { if (!s.disabled) set(s); });
  const cu = $('#rlCustom', root);
  if (cu) { const d = new Date(now() + 3600000); d.setMinutes(0, 0, 0); cu.value = new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); cu.addEventListener('focus', () => set(cu.closest('.rlslot'))); }
}
const rlChosenAt = root => {
  const el = $('.rlslot[aria-checked="true"]', root); if (!el) return null;
  if (el.classList.contains('rlother')) { const v = $('#rlCustom', root).value; const t = v ? new Date(v).getTime() : NaN; return isNaN(t) ? null : t; }
  return +el.dataset.at;
};
function rlOpenHTML(cc, t) {
  const mine = rlIn(cc), my = rlMyPick(t), pct = rkPctFor(cc, t), cb = rlIsComeback(cc, t), seed = rkSeedOf(cc, rkCtx(t));
  return `<div class="box rlnow rlopen"><div class="rlnh"><div><span class="gd-kick">Picks are open</span><h3>${esc(rlTourTitle(cc, t))}</h3></div><div class="rlclock"><small>Bets close in</small><b class="cd num" data-until="${t.startsAt - RL.CLOSE}">${until(t.startsAt - RL.CLOSE)}</b></div></div>
    ${cb ? '<p class="rlnote back">Comeback tournament: whatever you win this time, the bank matches it (Win it all excluded).</p>' : ''}
    <div class="rlpicks${mine ? '' : ' ro'}">${RL_ROUNDS.map((l, i) => `<button type="button" class="rlpick${i === 5 ? ' jp' : ''}" data-act="rl-pick" data-tid="${esc(t.id)}" data-p="${i}" aria-pressed="${my === i}" ${mine ? '' : 'disabled'}><span>${l}</span><b class="num">${i === 0 ? 'Money back' : '≈ +' + fmtC(rlEst(cc, i, pct, seed) * (cb && i !== 5 ? 2 : 1))}</b><small>${i === 0 ? `your ${RL.BUY}, nothing extra` : i === 5 ? 'your 100 back + the whole prize' : `100 back + ${pctStr(pct[i])} of the prize`}</small></button>`).join('')}</div>
    <p class="fhint">${PRIZE_NOTE} The ≈ amounts assume everyone picks and you're the only one right.</p>
    <p class="note" style="margin:12px 0 0">${mine ? (my == null ? `Pick one. It costs ${RL.BUY} coins and stays hidden until bets close.` : `You picked <b>${esc(RL_ROUNDS[my])}</b>. You can change it until bets close. <button type="button" class="lnk" data-act="rl-unpick" data-tid="${esc(t.id)}">Take my pick back</button>`) : `Only ${esc(rlLineupName(cc.c))} can pick. Everyone's picks show up when bets close.`}</p>
    ${mine ? `<div class="rlfoot"><span class="muted">Everyone's picks are revealed together at ${clockStr(t.startsAt - RL.CLOSE)}.</span><button type="button" class="lnk danger" data-act="rl-cancel" data-tid="${esc(t.id)}">Call it off</button></div>` : ''}</div>`;
}
function rlRevealGrid(t, cc, info) {
  const pk = rlState().picks[t.id] || {}, seen = ls.get('rlrev:' + t.id, 0);
  const pct = rkPctFor(cc, t), pot = cc.jack + rkSeedOf(cc, rkCtx(t)) + Object.keys(pk).length * RL.BUY, cb = rlIsComeback(cc, t);
  const ifEnds = i => { const n = Object.keys(pk).filter(u => pk[u] === i).length; if (!n) return 'rolls over'; if (i === 0) return 'money back'; const b = rlSplit(pot, n, pct[i]).bonus * (cb && i !== 5 ? 2 : 1); return `+${fmtC(b)}${n > 1 ? ' each' : ''}`; };
  const anim = !seen && !t.res;
  if (anim) ls.set('rlrev:' + t.id, now());
  const o = info && info.played && info.kind !== 'stalemate' ? info.outcome : null;
  let k = 0;
  return `<div class="rlreveal${anim ? ' flip' : ''}">${RL_SHORT.map((l, i) => { const us = Object.keys(pk).filter(u => pk[u] === i); return `<div class="rlrv${us.length ? ' has' : ''}${o === i ? ' hit' : ''}" style="--d:${(us.length ? k++ : 0) * 0.18}s"><span>${l}</span><div class="rlrv-f">${us.map(u => avatar(u)).join('') || '<i>—</i>'}</div>${t.res ? '' : `<small class="rlrv-p">${ifEnds(i)}</small>`}</div>`; }).join('')}</div>${t.res ? '' : '<p class="fhint">What each round pays if it ends there, with these picks.</p>'}`;
}
function rlLiveHTML(cc, t) {
  const mine = rlIn(cc), ph = rlPhase(t), ck = rlCheck(t), my = rlMyReport(t), rp = rlState().reps[t.id] || {};
  const pk = rlState().picks[t.id] || {}, npk = Object.keys(pk).length;
  const pre = now() < t.startsAt, left = t.startsAt + RL.LEN - now(), frac = pre ? 0 : clamp(1 - left / RL.LEN, 0, 1);
  const call = ck.call, meAccused = call && call.accused === S.me && !(my && my.admit != null);
  const mates = cc.c.lineup.filter(u => u !== S.me && P(u) && !P(u).gone);
  return `<div class="box rlnow rllive"><div class="rlnh"><div><span class="gd-kick">${pre ? 'Bets closed · starting soon' : ph === 'live' ? 'Bets closed · playing now' : 'Time to settle'}</span><h3>${esc(rlTourTitle(cc, t))}</h3></div>
    <div class="rltimer" style="--f:${frac}" title="Tournaments take an hour at most"><svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="19"/><circle class="arc" cx="22" cy="22" r="19" pathLength="1"/></svg><b class="num">${pre ? `<small>starts in</small><span class="cd" data-until="${t.startsAt}">${until(t.startsAt)}</span>` : ph === 'live' ? `<span class="cd" data-until="${t.startsAt + RL.LEN}">${until(t.startsAt + RL.LEN)}</span>` : '0:00'}</b></div></div>
    <h4 class="rlsub">The picks <span class="muted">· ${npk} in, pot ${fmtC(cc.jack + npk * RL.BUY)}</span><button type="button" class="lnk" data-act="rl-share" data-tid="${esc(t.id)}">Share picks</button></h4>
    ${rlRevealGrid(t, cc)}
    ${meAccused ? `<div class="rladmit"><b>${esc(pname(call.caller))} says you threw.</b> Own up?<p class="note">If you own up, your pick is cancelled and you pay a ${RL.BUY}-coin fine. If you deny it, the tournament is called off, everyone gets their ${RL.BUY} back, and you both get a 48-hour 2v2 timeout.</p><div class="row2"><button class="btn" data-act="rl-admit" data-tid="${esc(t.id)}" data-v="1">Yeah, I threw</button><button class="btn solid-no" data-act="rl-admit" data-tid="${esc(t.id)}" data-v="0">No way</button></div></div>` : ''}
    ${mine ? `<h4 class="rlsub">How far did you get?</h4><div class="rlouts">${[...RL_ROUNDS, "We didn't play"].map((l, i) => `<button type="button" data-act="rl-out" data-tid="${esc(t.id)}" data-o="${i}" aria-pressed="${!!my && my.outcome === i}">${l}</button>`).join('')}</div>
      <details class="rlthrow"${my && my.throwOn ? ' open' : ''}><summary>Someone threw?</summary><p class="note">${cc.c.lineup.length === 2 ? `With two of you, they have to own up. If they deny it, the tournament is called off and you both get a 48-hour 2v2 timeout.` : `If two people call it on the same player, their pick is cancelled, they pay a ${RL.BUY}-coin fine into the jackpot, and they get the Caught throwing badge for a week.`}</p><div class="rlmates">${mates.map(u => `<button type="button" data-act="rl-throw" data-tid="${esc(t.id)}" data-u="${esc(u)}" aria-pressed="${!!my && my.throwOn === u}">${avatar(u, 'sm')}${esc(pname(u))}</button>`).join('')}</div></details>` : ''}
    <div class="rlstat">${ck.req.map(u => { const r = rp[u]; return `<span class="${r ? 'ok' : ''}">${avatar(u, 'sm')}${esc(u === S.me ? 'You' : pname(u))}: ${r ? `<b>${esc(r.outcome === 6 ? "didn't play" : RL_SHORT[r.outcome])}</b>${r.throwOn ? ` · called a throw on ${esc(pname(r.throwOn))}` : ''}` : '<i>waiting</i>'}</span>`; }).join('')}</div>
    <p class="note" style="margin:10px 0 0">${ck.disputed ? "The answers don't match. Talk it out and change yours until they do." : call && !call.answered && call.accused !== S.me ? `Waiting for ${esc(pname(call.accused))} to answer the throw call.` : `It settles as soon as everyone's answers match. If someone doesn't answer, the answers that are in count 30 minutes after the timer ends (${clockStr(t.startsAt + RL.GRACE)}).`}</p></div>`;
}
function rlMountNow(cc) {
  const box = $('#rlNow'); if (!box) return;
  rlMountSlots(box);
  const conf = $('.rlconf', box);
  if (conf && cc.won && !ls.get('rlwon:' + cc.id + ':' + cc.won.at, 0)) { ls.set('rlwon:' + cc.id + ':' + cc.won.at, 1); if (SB.confetti) SB.confetti(); }
}
function rlLastHTML(cc, info) {
  const t = info.t, rows = [];
  const us = [...new Set([...Object.keys(info.picks), ...info.throwers])];
  if (info.kind === 'void') return `<div class="box rlnow"><h3>${esc(rlTourTitle(cc, t))}</h3><p class="muted" style="margin:0">Nobody picked, so nothing happened.</p></div>`;
  if (info.kind === 'none') return `<div class="box rlnow"><h3>${esc(rlTourTitle(cc, t))}</h3><p class="muted" style="margin:0">You didn't end up playing. Everyone got their ${RL.BUY} back.</p></div>`;
  if (info.kind === 'stalemate') { const r = t.res; return `<div class="box rlnow"><h3>🫠 Called off</h3><p class="muted" style="margin:0">${esc(pname(r.caller))} said ${esc(pname(r.accused))} threw, and ${esc(pname(r.accused))} said no. Everyone got their ${RL.BUY} back, and both are on a 2v2 timeout until ${esc(dayClock(r.at + RL.TIMEOUT))}.</p></div>`; }
  for (const u of us) {
    const p = info.picks[u], hit = p === info.outcome && !info.throwers.includes(u), d = info.net[u] || 0;
    rows.push(`<div class="rlrow${hit ? ' hit' : ''}"><span class="rlperson">${rlWho(u)}</span><span class="rlp">${p == null ? 'no pick' : esc(RL_SHORT[p])}${info.throwers.includes(u) ? ' · <b class="dn">caught throwing</b>' : ''}</span><b class="num ${d > 0 ? 'up' : d < 0 ? 'dn' : ''}">${sgn(d)}${info.bonus[u] ? ' <small>incl. comeback</small>' : ''}${info.vbonus[u] ? ` <small>incl. ${fmtC(info.vbonus[u])} from Vinnie</small>` : ''}</b></div>`);
    if (info.bounty[u]) rows.push(`<div class="rlrow hit"><span class="rlperson">${rlWho(u)}</span><span class="rlp">up-for-grabs bounty</span><b class="num up">+${fmtC(info.bounty[u])}</b></div>`);
  }
  const rolled = info.jackAfter, o = info.outcome, nw = info.winners.length, wrong = Object.keys(info.picks).length - nw;
  const names = info.winners.map(u => u === S.me ? 'you' : pname(u)).join(' & ');
  const math = `Pot ${fmtC(info.pot)}: jackpot ${fmtC(info.jackBefore)} + ${Object.keys(info.picks).length} × ${RL.BUY}${info.throwers.length ? ' + ' + fmtC(info.throwers.length * RL.BUY) + ' in fines' : ''}${info.seed ? ' + ' + fmtC(info.seed) + ' from Vinnie' : ''}. `
    + (!nw ? `Nobody called ${RL_ROUNDS[o].toLowerCase()}, so it all rolled over.`
      : o === 0 ? `Round 1 is money back, so ${esc(names)} got ${nw > 1 ? 'their' : 'the'} ${RL.BUY} back and the rest rolled over.`
      : `The prize was ${fmtC(info.prize)} (jackpot + ${wrong} wrong ${wrong === 1 ? 'pick' : 'picks'}${info.throwers.length ? ' + fines' : ''}). ${esc(RL_ROUNDS[o])} pays ${o === 5 ? 'the whole prize' : pctStr(info.pct) + ' of it'}${nw > 1 ? `, split ${nw} ways` : ''}: ${esc(names)} got ${RL.BUY} back + ${fmtC(info.cut)}${nw > 1 ? ' each' : ''}${Object.keys(info.bonus).length ? ', and the bank matched it for the comeback' : ''}.`);
  return `<div class="box rlnow rllast"><span class="gd-kick">Last tournament</span><h3>${esc(RL_ROUNDS[o])}</h3><p class="muted" style="margin:0 0 10px">${esc(rlTourTitle(cc, t))}${info.kind === 'grace' ? ' · settled on the answers that were in' : ''}</p>
    <div class="rlrows">${rows.join('')}</div>
    <p class="note rlmath">${math}</p>
    <p class="note" style="margin:6px 0 0">${o === 5 && nw ? 'Jackpot cleared.' : `<b>${fmtC(rolled)}</b> ${nw ? 'left in' : 'rolled over into'} the jackpot.`}</p>
    <button type="button" class="lnk" data-act="rl-share" data-tid="${esc(t.id)}">Share the picks</button></div>`;
}
function rlHistHTML(cc) {
  const items = [];
  for (const info of cc.history) {
    const t = info.t;
    items.push({ at: info.at, html: `<div class="rlh"><span class="rlh-d">${esc(whenWord(t.startsAt))} · ${dayStr(t.startsAt)}</span><b>${esc(rlModeName(cc.c.mode, cc.c.size))}: ${esc(rlResultWord(info))}</b><span class="muted">${info.winners.length ? esc(info.winners.map(u => u === S.me ? 'You' : pname(u)).join(', ')) + ' called it' : info.played && info.kind !== 'stalemate' ? 'Nobody called it' : ''}${info.jackAfter != null && info.played ? ' · jackpot ' + fmtC(info.jackAfter) : ''}</span></div>` });
  }
  for (const i of cc.incoming) { const f = rlState().C[i.from]; items.push({ at: i.at, html: `<div class="rlh"><span class="rlh-d">${dayStr(i.at)}</span><b>+${fmtC(i.amt)} moved in</b><span class="muted">from ${f ? esc(rlLineupName(f.c, 3)) + "'s " + esc(rlCardMode(f.c)) : 'another jackpot'}</span></div>` }); }
  if (cc.won && cc.won.kind !== 'jackpot') items.push({ at: cc.won.at, html: `<div class="rlh"><span class="rlh-d">${dayStr(cc.won.at)}</span><b>${cc.won.kind === 'raffle' ? 'Raffled' : 'Stolen'}: ${fmtC(cc.won.amt)}</b><span class="muted">to ${esc(rlWonWho(cc.won))}</span></div>` });
  if (!items.length) return '';
  items.sort((a, b) => b.at - a.at);
  return `<div class="box"><h3>History</h3><div class="rlhist">${items.slice(0, 40).map(x => x.html).join('')}</div></div>`;
}
function rlPaysHTML(cc) {
  const p = rlPctNow(cc), cb = cc.state === 'active' && (cc.open ? rlIsComeback(cc, cc.open) : cc.comebackNext);
  return `<div class="box"><h3>What each pick pays</h3><div class="rlladder">${RL_ROUNDS.map((l, i) => `<div class="${i === 5 ? 'jp' : ''}"><span>${l}</span><i style="--w:${Math.max(3, p.pct[i] * 100)}%"></i><b class="num">${i === 0 ? '100 back' : i === 5 ? 'Everything' : '100 + ' + pctStr(p.pct[i])}</b><small class="num">${i === 0 ? '±0' : cc.state === 'active' ? '≈ +' + fmtC(rlEst(cc, i, p.pct) * (cb && i !== 5 ? 2 : 1)) : ''}</small></div>`).join('')}</div>
    <p class="note" style="margin:10px 0 0">${PRIZE_NOTE}</p>
    <p class="note" style="margin:6px 0 0">${cc.state === 'active' ? `≈ amounts are for now (jackpot ${fmtC(cc.jack)}), if everyone picks and you're the only one right. ` : ''}${p.adaptive ? `The shares follow your record after ${p.n} ${esc(rlModeName(cc.c.mode))} tournaments: rounds you reach a lot get a smaller share, rare ones a bigger one.` : `After 10 ${esc(rlModeName(cc.c.mode))} tournaments, the shares follow how often you actually reach each round.`}${cb ? ' Comeback: the bank matches what you win this time.' : ''}</p></div>`;
}
function rlMovePending(cc) {
  const mv = cc.c.move, to = rlState().C[mv.to], req = cc.c.lineup.filter(u => P(u) && !P(u).gone), wait = req.filter(u => !mv.yes.includes(u));
  const canVote = rlIn(cc) && !mv.yes.includes(S.me);
  return `<div class="box rlmv"><b>${esc(pname(mv.by))} wants to move this ${fmtC(cc.jack)}-coin jackpot to ${to ? esc(rlLineupName(to.c, 3)) + "'s " + esc(rlCardMode(to.c)) : 'another jackpot'}.</b><p class="note" style="margin:6px 0 10px">Everyone on this card has to say yes. Then this card closes and its jackpot moves over. Waiting on: ${esc(wait.map(u => u === S.me ? 'you' : pname(u)).join(', ') || 'nobody')}.</p>
    ${canVote ? `<div class="row2"><button class="btn solid-yes" data-act="rl-move-yes" data-cid="${esc(cc.id)}">Yes, move it</button><button class="btn" data-act="rl-move-no" data-cid="${esc(cc.id)}">No</button></div>` : rlIn(cc) ? `<button class="btn ghost" data-act="rl-move-no" data-cid="${esc(cc.id)}">Cancel the request</button>` : ''}</div>`;
}
const rlMoveTargets = cc => rlActive().filter(k => k !== cc && !k.won && k.c.lineup.some(u => cc.c.lineup.includes(u)));
function rlMoveHTML(cc) {
  if (!rlIn(cc) || cc.state !== 'active' || cc.open || cc.won || cc.jack <= 0 || (cc.c.move && now() - cc.c.move.at < RL.MOVE)) return '';
  const ts = rlMoveTargets(cc);
  if (!ts.length) return '';
  return `<div class="box"><h3>Move this jackpot</h3><p class="note" style="margin:0 0 10px">Send it to another lineup's jackpot that shares a player. Everyone on this card has to agree, then this card closes.</p><button class="btn" style="width:100%" data-act="rl-move" data-cid="${esc(cc.id)}">Move jackpot</button></div>`;
}

// ---------- starting one from New market ----------
function rlEntry(pre) {
  if (!guard()) return;
  if (!prefSeen('rlguide')) openRlGuide({ setup: true, pre });
  else openRlSetup(pre);
}
function openRlSetup(pre = {}) {
  if (!guard()) return;
  let mode = pre.mode || '3v3', size = RL_MODES[mode].size || pre.size || 3;
  const sel = new Set([S.me, ...(pre.lineup || [])]);
  const people = [S.me, ...others()];
  sheet('Rocket League jackpot', `
    <div class="fld"><span class="lbl">Mode</span><div class="seg rlmodes" id="rlMode">${Object.entries(RL_MODES).map(([k, x]) => `<button type="button" data-m="${k}">${x.name}</button>`).join('')}</div>
      <div class="rlsizerow" id="rlSizeRow" hidden><span class="muted">Team size</span><div class="seg" id="rlSize"><button type="button" data-s="2">2s</button><button type="button" data-s="3">3s</button></div></div></div>
    <div class="fld"><span class="lbl">Who's playing? <span class="muted" id="rlCount"></span></span>
      ${people.length > 8 ? '<label class="sbox tsearch"><input id="rlFind" type="search" placeholder="Find a friend" aria-label="Find a friend" autocomplete="off"></label>' : ''}
      <div class="rlpeople" id="rlPeople">${people.map(u => `<button type="button" class="rlpp" data-u="${esc(u)}" aria-pressed="false">${avatar(u, 'sm')}<span>${esc(u === S.me ? 'You' : pname(u))}</span></button>`).join('')}</div><p class="fhint" id="rlRnd"></p></div>
    <div id="rlJack"></div>
    <div class="fld"><span class="lbl">Tournament</span><div id="rlSlotsBox"></div></div>
    <button class="btn pri big" id="rlGo">Start tournament</button>
    <p class="note" style="margin:0">Everyone playing puts in ${RL.BUY} coins and makes one secret pick. Bets close 5 minutes before the start. <button type="button" class="lnk" data-act="rl-how">How it works</button></p>`, (b, close) => {
    const paint = () => {
      $$('#rlMode [data-m]', b).forEach(x => x.setAttribute('aria-pressed', x.dataset.m === mode));
      const flex = !RL_MODES[mode].size; $('#rlSizeRow', b).hidden = !flex;
      if (!flex) size = RL_MODES[mode].size;
      $$('#rlSize [data-s]', b).forEach(x => x.setAttribute('aria-pressed', +x.dataset.s === size));
      while (sel.size > size) { const last = [...sel].filter(u => u !== S.me).pop(); sel.delete(last); }
      $$('#rlPeople [data-u]', b).forEach(x => x.setAttribute('aria-pressed', sel.has(x.dataset.u)));
      const rnd = size - sel.size;
      $('#rlCount', b).textContent = `· ${sel.size} of ${size}`;
      $('#rlRnd', b).textContent = sel.size < 2 ? 'Pick at least one friend: jackpots need 2 or more people from the group.' : rnd ? `${rnd === 1 ? 'One random fills' : rnd + ' randoms fill'} the last spot${rnd === 1 ? '' : 's'}.` : 'Full squad.';
      const cc = sel.size >= 2 ? rlFind(mode, size, [...sel]) : null;
      $('#rlJack', b).innerHTML = sel.size < 2 ? '' : cc ? `<div class="rljnote">${RL_ICON(16)}<span>Adds to this lineup's ${esc(rlModeName(mode, size))} jackpot: <b class="num">${fmtC(cc.jack)}</b> coins${cc.open ? '. <b>It already has a tournament going.</b>' : cc.won ? ' (just won, so it starts fresh)' : ''}</span></div>` : `<div class="rljnote">${RL_ICON(16)}<span>Starts a new ${esc(rlModeName(mode, size))} jackpot for this lineup.</span></div>`;
      $('#rlSlotsBox', b).innerHTML = rlSlotsHTML(mode, size, cc || { c: { lineup: [...sel] } });
      rlMountSlots(b);
    };
    $('#rlMode', b).onclick = e => { const x = e.target.closest('[data-m]'); if (x) { mode = x.dataset.m; paint(); } };
    $('#rlSize', b).onclick = e => { const x = e.target.closest('[data-s]'); if (x) { size = +x.dataset.s; paint(); } };
    $('#rlPeople', b).onclick = e => {
      const x = e.target.closest('[data-u]'); if (!x) return;
      const u = x.dataset.u;
      if (u === S.me) return toast("You're in: you can only start jackpots you play in.");
      if (sel.has(u)) sel.delete(u); else if (sel.size >= size) return toast(`A ${size}s team only has ${size} spots.`); else sel.add(u);
      paint();
    };
    const f = $('#rlFind', b);
    if (f) f.oninput = () => { const q = f.value.trim().toLowerCase(); $$('#rlPeople [data-u]', b).forEach(x => { x.hidden = !!q && !x.textContent.toLowerCase().includes(q) && !sel.has(x.dataset.u); }); };
    $('#rlGo', b).onclick = async () => {
      if (sel.size < 2) return toast('Pick at least one friend to play with.');
      const at = rlChosenAt(b);
      if (!at) return toast('Pick a tournament.');
      const btn = $('#rlGo', b); btn.disabled = true;
      try { const r = await act.rlStart({ mode, size, lineup: [...sel], startsAt: at }); close(); location.hash = 'rl-' + r.cid; }
      catch (e) { btn.disabled = false; }
    };
    paint();
  });
}
function openRlMove(cc) {
  const ts = rlMoveTargets(cc);
  sheet('Move this jackpot', `<p style="margin:0">Move <b class="num">${fmtC(cc.jack)}</b> coins to another lineup's jackpot. Everyone on this card has to say yes, then this card closes.</p>
    <div class="rlslots" id="rlTo">${ts.map((k, i) => `<button type="button" class="rlslot" data-to="${esc(k.id)}" aria-checked="${i === 0}"><b>${esc(rlLineupName(k.c, 3))}</b><span>${esc(rlCardMode(k.c))}</span><small>Jackpot ${fmtC(k.jack)} → ${fmtC(k.jack + cc.jack)}</small></button>`).join('')}</div>
    <div class="row2"><button class="btn" data-close>Cancel</button><button class="btn pri" id="rlMv">Ask the others</button></div>`, (b, close) => {
    const opts = $$('#rlTo [data-to]', b);
    opts.forEach(o => o.onclick = () => opts.forEach(x => x.setAttribute('aria-checked', x === o)));
    $('#rlMv', b).onclick = async () => { const o = $('#rlTo [aria-checked="true"]', b); if (!o) return; try { await act.rlMove(cc, 'ask', o.dataset.to); close(); toast('Asked. It moves once everyone on the card says yes.'); } catch (e) { /* shown */ } };
  });
}

// ---------- sharing the picks as a story ----------
async function rlShare(t) {
  const cc = rlState().C[t.cardId]; if (!cc) return;
  const info = rlState().TT[t.id], pk = rlState().picks[t.id] || {};
  const us = Object.keys(pk);
  if (!us.length) return toast('No picks to share yet.');
  const rows = us.map(u => ({ name: pname(u), initials: initials(pname(u)), color: pcolor(u), pick: RL_SHORT[pk[u]], hit: info && info.played && info.kind !== 'stalemate' ? pk[u] === info.outcome : undefined, tag: info && info.net[u] ? sgn(info.net[u]) : '' }));
  const card = SB.rlCard({ kicker: '🚀 Rocket League · ' + whenWord(t.startsAt), title: rlCardMode(cc.c) + ' · ' + clockStr(t.startsAt), sub: rlLineupName(cc.c), jackLabel: info ? 'JACKPOT NOW' : 'JACKPOT', jack: fmtC(info ? info.jackAfter ?? cc.jack : cc.jack + us.length * RL.BUY), rows, foot: info && info.played && info.kind !== 'stalemate' ? 'Result: ' + RL_ROUNDS[info.outcome] : 'Picks locked. No take-backs.' });
  try {
    const blob = await SB.story(null, { card, kicker: info ? 'The results are in.' : 'Picks are in.', cta: 'Who called it?', url: SITE.replace(/^https?:\/\//, '').replace(/\/$/, '') });
    await downloads.save({ filename: 'rocket-league-picks.png', data: blob });
  } catch (e) { toast("Couldn't make the picture. Try again."); }
}

// ---------- "Your move" items ----------
function rlNeeds() {
  const me = S.me, out = [];
  if (!me) return out;
  for (const cc of rlActive()) {
    if (!rlIn(cc)) continue;
    const t = cc.open;
    if (t) {
      const ph = rlPhase(t), ck = rlCheck(t), my = rlMyReport(t);
      if (ph === 'open' && rlMyPick(t) == null) out.push({ k: 'rlpick', cc, t, at: t.createdAt || t.startsAt });
      else if (ph !== 'open' && ck.call && ck.call.accused === me && !(my && my.admit != null)) out.push({ k: 'rladmit', cc, t, at: now() });
      else if (ph !== 'open' && !my && (ph === 'report' || ck.got.length)) out.push({ k: 'rlreport', cc, t, at: t.startsAt });
      else if (ck.disputed) out.push({ k: 'rldispute', cc, t, at: t.startsAt });
    } else if (cc.won) out.push({ k: 'rlwon', cc, at: cc.won.at });
    if (cc.c.move && now() - cc.c.move.at < RL.MOVE && !cc.c.move.yes.includes(me)) out.push({ k: 'rlmove', cc, at: cc.c.move.at });
  }
  return out;
}
function rlInboxRow(n) {
  const cc = n.cc, t = n.t, nm = esc(rlCardMode(cc.c)), go = `href="#rl-${esc(cc.id)}"`;
  let what = '', acts = '';
  if (n.k === 'rlpick') { what = `${RL_ICON(15)} <b>${esc(rlTourTitle(cc, t))}</b>: make your pick<div class="note">Bets close in <span class="cd num" data-until="${t.startsAt - RL.CLOSE}">${until(t.startsAt - RL.CLOSE)}</span> · jackpot ${fmtC(cc.jack)}</div>`; acts = `<a class="btn sm pri" ${go}>Pick</a>`; }
  else if (n.k === 'rlreport') { what = `${RL_ICON(15)} How far did you get in <b>${esc(rlTourTitle(cc, t))}</b>?`; acts = `<a class="btn sm pri" ${go}>Enter result</a>`; }
  else if (n.k === 'rldispute') { what = `${RL_ICON(15)} The answers for <b>${nm}</b> don't match`; acts = `<a class="btn sm" ${go}>Sort it out</a>`; }
  else if (n.k === 'rladmit') { const ck = rlCheck(t); what = `${RL_ICON(15)} <b>${esc(pname(ck.call.caller))}</b> says you threw in <b>${nm}</b>`; acts = `<a class="btn sm pri" ${go}>Answer</a>`; }
  else if (n.k === 'rlwon') { what = `${RL_ICON(15)} The <b>${nm}</b> jackpot was won. Run it back or end it?`; acts = `<a class="btn sm pri" ${go}>Decide</a>`; }
  else if (n.k === 'rlmove') { const to = rlState().C[cc.c.move.to]; what = `${RL_ICON(15)} <b>${esc(pname(cc.c.move.by))}</b> wants to move your ${nm} jackpot (${fmtC(cc.jack)}) to ${to ? esc(rlLineupName(to.c, 3)) + "'s " + esc(rlCardMode(to.c)) : 'another lineup'}`; acts = `<button class="btn sm solid-yes" data-act="rl-move-yes" data-cid="${esc(cc.id)}">Yes</button><button class="btn sm" data-act="rl-move-no" data-cid="${esc(cc.id)}">No</button>`; }
  return `<div class="inrow rl"><span class="dot"></span><div class="what">${what}</div><div class="acts">${acts}</div></div>`;
}

// ---------- clicks ----------
document.addEventListener('click', async e => {
  const a = e.target.closest('[data-act^="rl-"]');
  if (!a) {
    const c = e.target.closest('.rlc[data-rl]');
    if (c && !e.target.closest('a,button')) location.hash = 'rl-' + c.dataset.rl;
    return;
  }
  const k = a.dataset.act, t = a.dataset.tid ? S.rl_tourneys[a.dataset.tid] : null, cc = a.dataset.cid ? rlState().C[a.dataset.cid] : null;
  try {
    switch (k) {
      case 'rl-new': if (sheetClose) sheetClose(); rlEntry(); break;
      case 'rl-how': { const x = document.querySelector('#gdX'); if (x) { x.click(); setTimeout(() => openRlGuide({}), 260); } else openRlGuide({}); break; }
      case 'rl-pick': if (t && guard()) { a.classList.add('pop'); await act.rlPick(t, +a.dataset.p); } break;
      case 'rl-unpick': if (t && guard()) await act.rlUnpick(t); break;
      case 'rl-cancel': if (t && guard()) confirmSheet('Call it off?', "This tournament gets cancelled and any picks go away. Nobody loses anything.", 'Call it off', () => act.rlCancel(t), true); break;
      case 'rl-out': if (t && guard()) await act.rlReport(t, { outcome: +a.dataset.o }); break;
      case 'rl-throw': if (t && guard()) { const my = rlMyReport(t); if (!my) { toast('Pick how far you got first.'); break; } await act.rlReport(t, { throwOn: my.throwOn === a.dataset.u ? null : a.dataset.u }); } break;
      case 'rl-admit': if (t && guard()) { const my = rlMyReport(t); if (!my) { toast('Pick how far you got first.'); break; } await act.rlReport(t, { admit: a.dataset.v === '1' }); } break;
      case 'rl-share': if (t) rlShare(t); break;
      case 'rl-start-here': if (cc && guard()) { const box = a.closest('.box'), at = rlChosenAt(box); if (!at) { toast('Pick a tournament.'); break; } a.disabled = true; try { await act.rlStart({ cardId: cc.id, startsAt: at }); } finally { a.disabled = false; } } break;
      case 'rl-move': if (cc && guard()) openRlMove(cc); break;
      case 'rl-move-yes': if (cc && guard()) { const r = await act.rlMove(cc, 'yes'); if ((r && r.moved) || rlState().C[cc.id].state === 'moved') toast('Everyone agreed. The jackpot moved.'); } break;
      case 'rl-move-no': if (cc && guard()) await act.rlMove(cc, 'no'); break;
      case 'rl-again': if (cc && guard()) { const nid = await act.rlEnd(cc, true); if (nid) location.hash = 'rl-' + nid; toast('Fresh jackpot. Start a tournament when you\'re ready.'); } break;
      case 'rl-end': if (cc && guard()) confirmSheet('End this jackpot?', 'It closes and moves to your history. You can start another one from New market any time.', 'End it', async () => { await act.rlEnd(cc, false); location.hash = 'markets'; }); break;
    }
  } catch (err) { /* shown already */ }
});
document.addEventListener('keydown', e => { if (e.key === 'Enter') { const c = e.target.closest && e.target.closest('.rlc[data-rl]'); if (c && e.target === c) location.hash = 'rl-' + c.dataset.rl; } });
// coming back to the tab (or waking the laptop) refreshes greetings, countdowns and phases
document.addEventListener('visibilitychange', () => { if (!document.hidden) schedule(); });

// ---------- the Rocket League walkthrough ----------
const rlgAv = (n, c) => gAv(n, c, 'sm');
const RL_GUIDE = [
  { id: 'setup', title: 'Pick a tournament and your squad',
    vis: () => { const ups = rlUpcoming('3v3').filter(x => !x.closed).slice(0, 2).concat(rlUpcoming('2v2').filter(x => !x.closed).slice(0, 1)).sort((a, b) => a.at - b.at); return `<div class="rlg-sched">${ups.map(x => `<div><b>${esc(rlTitle(x.mode, 0, x.at))}</b><span class="num">${clockStr(x.at)}</span></div>`).join('')}</div><div class="rlg-squad">${rlgAv('You', GC.you)}${rlgAv('Jordan', GC.jo)}${rlgAv('Maya', GC.ava)}<span>3v3 · same squad, same jackpot</span></div>`; },
    body: () => `<p>In New market, choose <b>Rocket League jackpot</b>, then the mode, who's playing and which tournament. Times show in <b>your own time zone</b>, and closed ones are greyed out.</p><p>Each lineup gets its <b>own jackpot per mode</b>: your 3v3 squad shares one jackpot whichever 3v3 you enter, and a 2v2 with a different partner has a separate one. Randoms can fill empty spots.</p>` },
  { id: 'pick', title: 'Make one secret pick',
    vis: () => `<div class="rlg-picks">${RL_SHORT.map((l, i) => `<span class="${i === 3 ? 'on' : ''}">${l}</span>`).join('')}</div><div class="rlg-lock">🔒 ${RL.BUY} coins in · hidden until bets close</div>`,
    body: () => `<p>Everyone playing puts in <b>${RL.BUY} coins</b> and picks <b>one</b> round: how far you think the team gets. You can change it until bets close, <b>5 minutes before the start</b>.</p><p>Then every pick flips over at once. Only the people playing can pick.</p>` },
  { id: 'pays', title: 'Your 100 back, plus a share of the prize',
    vis: () => `<div class="rlladder big">${RL_ROUNDS.map((l, i) => `<div class="${i === 5 ? 'jp' : ''}"><span>${l}</span><i style="--w:${Math.max(3, RL_PCT[i] * 100)}%"></i><b class="num">${i === 0 ? '100 back' : i === 5 ? 'Everything' : '100 + ' + pctStr(RL_PCT[i])}</b></div>`).join('')}</div>`,
    body: () => `<p>The <b>prize</b> is the jackpot plus the ${RL.BUY} from everyone who got it wrong. Call it right and you get <b>your own ${RL.BUY} back plus your round's share</b> of the prize. Round 1 is just your money back; <b>Win it all takes the whole thing</b>.</p><p>If two of you called the same round, you split its share. Only Win it all can empty the pot, so the math always works and the rest rolls over. After 10 tournaments in a mode, the shares follow your real record.</p>` },
  { id: 'roll', title: 'Whatever nobody wins rolls over',
    vis: () => { const a = rlSplit(300, 1, RL_PCT[1]), b = rlSplit(a.left + 300, 1, RL_PCT[2]), c = rlSplit(b.left + 300, 1, RL_PCT[5]); return `<div class="rlg-roll"><div><small>Tournament 1 · pot 300</small><b class="num">+${a.bonus}</b><span>Round 2 called · ${a.left} rolls</span></div><i>→</i><div><small>Tournament 2 · pot ${a.left + 300}</small><b class="num">+${b.bonus}</b><span>Quarters called · ${b.left} rolls</span></div><i>→</i><div class="jp"><small>Tournament 3 · pot ${b.left + 300}</small><b class="num">+${c.bonus}</b><span>Won it all 🏆 takes ${b.left + 300}</span></div></div>`; },
    body: () => { const a = rlSplit(300, 1, RL_PCT[1]), b = rlSplit(a.left + 300, 1, RL_PCT[2]); return `<p>The pot is the jackpot plus everyone's ${RL.BUY}. Payouts come out of it and the rest <b>carries over</b>, so the jackpot grows until someone calls the win.</p><p>Example with 3 players: the first pot is 300. Out in round 2: the person who called it gets their 100 back + 5% of the 200 prize (+${a.bonus}), and ${a.left} rolls over. Next pot: ${a.left + 300}. Out in the quarters: 100 back + 15% of ${b.prize} (+${b.bonus}), and ${b.left} rolls over. Then they win it, and whoever called it takes all ${b.left + 300}.</p>`; } },
  { id: 'settle', title: 'An hour on the clock, then settle up',
    vis: () => `<div class="rlg-set"><div class="rltimer" style="--f:.62"><svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="19"/><circle class="arc" cx="22" cy="22" r="19" pathLength="1"/></svg><b class="num">22:48</b></div><div class="rlg-ans"><span>${rlgAv('You', GC.you)} Semis ✓</span><span>${rlgAv('Jordan', GC.jo)} Semis ✓</span><span>${rlgAv('Maya', GC.ava)} Semis ✓</span><b>Answers match: paid</b></div></div>`,
    body: () => `<p>A one-hour timer starts with the tournament. When you're knocked out or win, everyone playing enters how far you got. <b>When the answers match, it pays out right away.</b> If someone never answers, the answers that are in count 30 minutes after the timer ends.</p><p><b>No throwing:</b> if two people call a throw on the same player, their pick is cancelled, they pay a ${RL.BUY}-coin fine into the jackpot and get 🚫 Caught throwing for a week. In a 2-person lineup the accused has to own up; if they deny it, the tournament is called off, everyone gets their ${RL.BUY} back, and both get a 48-hour 2v2 timeout and 🫠 Trust issues.</p>` },
  { id: 'idle', title: "If the jackpot just sits there",
    vis: () => `<div class="rlg-idle"><div><b>7 days</b><span>Collecting dust</span></div><div><b>14 days</b><span>Comeback: the bank matches winnings</span></div><div><b>30 days</b><span>Up for grabs</span></div><div><b>60 days</b><span>Raffle</span></div></div>`,
    body: () => `<p>After <b>7 days</b> the card gets dusty. At <b>14</b>, the next tournament is a <b>Comeback</b>: whatever anyone wins, the bank matches it. At <b>30</b> it's <b>up for grabs</b>: any other lineup that calls a win steals it, unless you play first to defend it. At <b>60</b> it's <b>raffled</b>: one ticket for every tournament you played on it.</p><p>You can also <b>move</b> a jackpot to another lineup that shares a player, if everyone on the card says yes. When a jackpot is won, the players choose <b>Run it back</b> or <b>End it</b>.</p>` }
];
function openRlGuide(o = {}) {
  markSeen('rlguide');
  openTour(RL_GUIDE, 0, { kicker: 'Rocket League jackpots', cls: 'rlguide', skip: true, finish: o.setup ? 'Set one up' : 'Got it', after: o.setup ? () => openRlSetup(o.pre) : null, onSkip: o.setup ? () => openRlSetup(o.pre) : null });
}

// ---------- what's new: Update 2, with a peek at Update 3 ----------
function rlNews() {
  if (document.querySelector('.news')) return;
  markSeen('news:u2');
  const n = document.createElement('div');
  n.className = 'news'; n.setAttribute('role', 'dialog'); n.setAttribute('aria-label', "What's new in Update 2");
  n.innerHTML = `<button type="button" class="x sm" data-n="x" aria-label="Close">×</button><span class="news-k">Update 2 · New</span><h3>${RL_ICON(20)} Rocket League jackpots</h3>
    <p>Bet on how far your squad gets in a tournament. The jackpot rolls over until someone calls the win. Find it in <b>New market</b>.</p>
    <div class="news-acts"><button type="button" class="btn pri sm" data-n="more">See how it works</button><button type="button" class="btn sm ghost" data-n="ok">Got it</button></div>
    <button type="button" class="news-peek" data-n="peek" aria-expanded="false"><span>🤫</span> Sneak peek: Update 3</button>
    <div class="peek" hidden><div class="peek-ball" aria-hidden="true">⚽</div><b>Update 3 is warming up on the touchline: Champions League.</b><p>Group-stage picks, knockout chaos, and finally a way to prove you called that underdog run before anyone else. Our scouts report it's "looking sharp in training". Kick-off: soon™.</p></div>`;
  document.body.appendChild(n);
  requestAnimationFrame(() => n.classList.add('in'));
  const close = () => { n.classList.remove('in'); n.classList.add('out'); setTimeout(() => { n.remove(); schedule(); }, 300); };
  n.addEventListener('click', e => {
    const b = e.target.closest('[data-n]'); if (!b) return;
    if (b.dataset.n === 'more') { close(); openRlGuide({}); }
    else if (b.dataset.n === 'peek') { const p = n.querySelector('.peek'); p.hidden = !p.hidden; b.setAttribute('aria-expanded', String(!p.hidden)); }
    else close();
  });
}
// one popup at a time: the main guide for people who haven't seen it, then what's new
let popTry = 0;
function popups() {
  if (S.readOnly || !P(S.me) || loading() || (S.live && !S.ready) || !prefsReady() || S.gate) return;
  if (document.querySelector('.scrim') || document.querySelector('.news')) return;
  if (now() - popTry < 1500) return;
  popTry = now();
  if (!guideSeen()) setTimeout(() => { if (!document.querySelector('.scrim') && !guideSeen()) openGuide(0); }, 700);
  else if (!prefSeen('news:u31')) setTimeout(() => { if (!document.querySelector('.scrim') && !document.querySelector('.news') && !prefSeen('news:u31')) rkNews(); }, 900);
  else if (!prefSeen('news:u3')) setTimeout(() => { if (!document.querySelector('.scrim') && !document.querySelector('.news') && !prefSeen('news:u3')) fxNews(); }, 900);
  else if (!prefSeen('news:u21')) setTimeout(() => { if (!document.querySelector('.scrim') && !document.querySelector('.news') && !prefSeen('news:u21')) poolNews(); }, 900);
  else if (!prefSeen('news:u2')) setTimeout(() => { if (!document.querySelector('.scrim') && !document.querySelector('.news') && !prefSeen('news:u2')) rlNews(); }, 900);
}

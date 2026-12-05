// ---------- Update 3: the Matchday page, a game's page, the bet slip and the live banner ----------
const FX_TZ = 'America/Toronto';
const FXF = (() => { const f = o => { try { return new Intl.DateTimeFormat(o.l || 'en-US', { timeZone: FX_TZ, ...o.o }); } catch (e) { return new Intl.DateTimeFormat(o.l || 'en-US', o.o); } };
  return { t: f({ o: { hour: 'numeric', minute: '2-digit' } }), k: f({ l: 'en-CA', o: { year: 'numeric', month: '2-digit', day: '2-digit' } }), d: f({ o: { weekday: 'long', month: 'short', day: 'numeric' } }), s: f({ o: { weekday: 'short', month: 'short', day: 'numeric' } }) }; })();
const fxTime = t => FXF.t.format(t);
const fxDayKey = t => FXF.k.format(t);
function fxDayLabel(t) {
  const k = fxDayKey(t), d = FXF.d.format(t);
  return k === fxDayKey(now()) ? 'Today · ' + d : k === fxDayKey(now() + DAY) ? 'Tomorrow · ' + d : k === fxDayKey(now() - DAY) ? 'Yesterday · ' + d : d;
}
const fxWhen = t => (fxDayKey(t) === fxDayKey(now()) ? 'Today' : fxDayKey(t) === fxDayKey(now() + DAY) ? 'Tomorrow' : FXF.s.format(t)) + ', ' + fxTime(t);
const fxIn = ms => { const m = Math.max(0, Math.round(ms / 60000)); return m >= 2 * 1440 ? Math.round(m / 1440) + ' days' : m >= 60 ? Math.floor(m / 60) + 'h ' + (m % 60) + 'm' : m + ' min'; };
const BALL = (n = 18) => `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M12 7.2l4.3 3.1-1.6 5H9.3l-1.6-5z" fill="currentColor"/><path d="M12 7.2V2.6M16.3 10.3l4.4-1.4M14.7 15.3l2.7 3.8M9.3 15.3l-2.7 3.8M7.7 10.3L3.3 8.9"/></svg>`;
// a little kit for each side: the club's two colours and its short code, no crests
const fxKit = (t, cls = '') => { const k = fxTeam(t); return `<span class="fxk ${cls}" style="--k1:${k.c};--k2:${k.c2}" aria-hidden="true"><b>${esc(k.code)}</b></span>`; };
const fxLgChip = m => { const l = FX_LG[m.league] || { short: m.league, c: '#5b6470', name: m.league }; return `<span class="fxlg" style="--lc:${l.c}" title="${esc(l.name)}">${esc(l.short)}</span>`; };
const fxScore = m => { const s = m.score || {}; return [s.h ?? 0, s.a ?? 0]; };
function fxWho(m) {
  const o = { h: {}, d: {}, a: {} };
  for (const b of fxBetsOf(m.id)) o[b.pick][b.member] = (o[b.pick][b.member] || 0) + b.amount;
  return o;
}
function fxMineSum(m, u = S.me) {
  const bs = fxMine(m.id, u); if (!bs.length) return null;
  const amount = bs.reduce((a, b) => a + b.amount, 0), back = bs.reduce((a, b) => a + Math.round(b.amount * b.odds), 0);
  return { pick: bs[0].pick, amount, back, odds: back / amount, n: bs.length };
}
const fxFaces = (us, max = 4) => us.slice(0, max).map(u => avatar(u, 'sm')).join('') + (us.length > max ? `<span class="fxmore">+${us.length - max}</span>` : '');

// one of the three prices; the one you're on is marked, the other two are off once you've picked
function fxOddsBtn(m, p, opt = {}) {
  const o = fxOdds(m), mine = fxMyPick(m.id), odds = fxOddsFor(m, p), pr = fxPre(m);
  const can = fxBettable(m) && (!mine || mine === p) && !S.readOnly;
  const boosted = m.boost && m.boost.pick === p;
  return `<button type="button" class="fxo${mine === p ? ' mine' : ''}${boosted ? ' boost' : ''}" style="--c:${fxColor(m, p)}" data-act="fx-slip" data-fx="${esc(m.id)}" data-p="${p}" ${can ? '' : 'disabled'} aria-label="${esc(fxLong(m, p) + (o ? ' at ' + odds.toFixed(2) : ''))}">
    <small>${esc(opt.long ? fxLabel(m, p) : p === 'd' ? 'Draw' : fxTeam(p === 'h' ? m.home : m.away).code)}</small><b class="num">${o ? odds.toFixed(2) : '–'}</b>${pr && opt.pct !== false ? `<i class="num">${fxPct(pr[p])}%</i>` : ''}</button>`;
}
// the three-way chances bar
function fxBar(m, pr, cls = '') {
  if (!pr) return `<div class="fxbar ${cls} none"><i style="--w:100%;--c:var(--line)"></i></div>`;
  return `<div class="fxbar ${cls}">${['h', 'd', 'a'].map(p => `<i style="--w:${(Math.max(0.02, pr[p]) * 100).toFixed(2)}%;--c:${fxColor(m, p)}" title="${esc(fxLabel(m, p))} ${fxPct(pr[p])}%"></i>`).join('')}</div>`;
}
const fxBarLabels = (m, pr) => pr ? `<span class="fxbl">${['h', 'd', 'a'].map(p => `<span style="--c:${fxColor(m, p)}"><i></i>${esc(p === 'd' ? 'Draw' : fxTeam(p === 'h' ? m.home : m.away).code)} <b class="num">${fxPct(pr[p])}%</b></span>`).join('')}</span>` : '';
// what the bank paid out and took in on one game
function fxGameBank(m) { let paid = 0, took = 0; for (const b of fxBetsOf(m.id)) { const n = fxNet(b); if (n == null) continue; if (n > 0) paid += n; else took -= n; } return { paid, took }; }
function fxResLine(m) {
  const r = fxResult(m), [h, a] = fxScore(m), gb = fxGameBank(m);
  const head = r === 'd' ? `Draw, ${h}–${a}` : `${fxTeam(r === 'h' ? m.home : m.away).name} win${r === 'h' ? ` ${h}–${a}` : ` ${a}–${h}`}`;
  return `<span class="fxv-res"><b>${esc(head)}</b>${fxBetsOf(m.id).length ? `<span>The bank paid out <b class="num">${fmtC(gb.paid)}</b> and kept <b class="num">${fmtC(gb.took)}</b></span>` : ''}</span>`;
}
function fxPill(m) {
  const st = fxState(m);
  if (st === 'live') return `<span class="fxpill live"><i></i><span class="fxmin" data-fx="${esc(m.id)}">${esc(fxClock(m).label)}</span></span>`;
  if (st === 'final') return `<span class="fxpill ft">FT</span>`;
  if (st === 'void') return `<span class="fxpill off">Called off</span>`;
  if (st === 'closed' || st === 'starting') return `<span class="fxpill soon">Kicking off</span>`;
  return `<span class="fxpill">${esc(fxTime(m.kickoff))}</span>`;
}

// ---------- the Matchday page ----------
const FXV = Object.assign({ lg: 'all', show: 'all' }, ls.get('fxf', {}));
function fxShown() {
  const lo = now() - 3 * DAY, hi = now() + 10 * DAY;
  return fxList().filter(m => (FXV.lg === 'all' || m.league === FXV.lg) && (FXV.show !== 'group' || fxInGroup(m.id)) && (fxInGroup(m.id) || (m.kickoff > lo && m.kickoff < hi)));
}
function fxRowHTML(m) {
  const st = fxState(m), inG = fxInGroup(m.id), who = fxWho(m), us = [...new Set(fxBetsOf(m.id).map(b => b.member))];
  const pot = fxBetsOf(m.id).reduce((a, b) => a + b.amount, 0), [sh, sa] = fxScore(m), showSc = st === 'live' || st === 'final';
  const res = fxResult(m), mine = fxMineSum(m);
  const side = inG ? `<span class="fxin">${us.length ? `<span class="fxfaces">${fxFaces(us)}</span><span><b class="num">${fmtC(pot)}</b> on it</span>` : '<span>On the board</span>'}</span>`
    : st === 'open' || st === 'closed' ? (S.readOnly ? '' : `<button type="button" class="btn sm fxbring" data-act="fx-bring" data-fx="${esc(m.id)}">${BALL(14)}Bring it to the group</button>`) : '';
  const tm = (t, p) => `<span class="fxr-tm${res === p ? ' won' : ''}">${fxKit(t)}<b>${esc(fxTeam(t).name)}</b>${showSc ? `<span class="fxr-sc num">${p === 'h' ? sh : sa}</span>` : ''}</span>`;
  const myTag = mine ? `<span class="fxmy ${res ? (res === 'void' ? 'void' : res === mine.pick ? 'won' : 'lost') : ''}" style="--c:${fxColor(m, mine.pick)}">${res === 'void' ? 'Refunded' : res ? (res === mine.pick ? '+' + fmtC(mine.back - mine.amount) : '−' + fmtC(mine.amount)) : `You: ${fmtC(mine.amount)} on ${esc(fxLabel(m, mine.pick))}`}</span>` : '';
  return `<article class="fxr st-${st}${inG ? ' ing' : ''}" data-fx="${esc(m.id)}">
    <div class="fxr-t">${fxLgChip(m)}${fxPill(m)}${myTag}</div>
    <div class="fxr-teams">${tm(m.home, 'h')}${tm(m.away, 'a')}</div>
    <div class="fxr-odds">${st === 'open' || st === 'closed' ? (fxOdds(m) ? ['h', 'd', 'a'].map(p => fxOddsBtn(m, p)).join('') : '<span class="fxsoon">Odds land a day or two before kickoff</span>') : st === 'live' ? fxBar(m, fxLive(m), 'sm') + fxBarLabels(m, fxLive(m)) : st === 'final' ? `<span class="fxres">${res === 'd' ? 'Draw' : esc(fxTeam(res === 'h' ? m.home : m.away).name) + ' won'}${['h', 'd', 'a'].some(p => Object.keys(who[p]).length) ? ` · <b class="num">${fmtC(pot)}</b> was on it` : ''}</span>` : '<span class="fxres">Bets refunded</span>'}</div>
    <div class="fxr-side">${side}</div></article>`;
}
function renderFooty(v) {
  if (mounted !== 'footy') {
    mounted = 'footy';
    v.innerHTML = `<div class="wrap fxpage"><section class="fxhero" id="fxHero"></section>
      <section class="fxvsec" id="fxLive2" hidden></section>
      <div class="fxtools"><div class="kseg fxseg" id="fxLg" role="group" aria-label="League"></div><div class="kseg fxseg" id="fxShow" role="group" aria-label="Which games"></div></div>
      <div id="fxDays"></div></div>`;
  }
  const s = fxStats(S.me), list = fxShown(), board = fxList().filter(m => fxInGroup(m.id) && ['open', 'closed', 'live', 'starting'].includes(fxState(m)));
  region($('#fxHero'), JSON.stringify([s.w, s.l, s.held, board.length, S.vx.players]), `<div class="fxh-l"><span class="fxh-k">${BALL(15)}Update 3</span><h1>Matchday</h1><p>Premier League and Champions League. Bet on a win, a draw or a loss against the bank. Your odds lock when you bet, and it all settles itself at full time.</p>
      <div class="fxh-b"><button type="button" class="btn sm" data-act="fx-how">How Matchday works</button></div></div>
    <div class="fxh-s"><div><small>Your record</small><b class="num">${s.w}–${s.l}</b></div><div><small>In play</small><b class="num">${fmtC(s.held)}</b></div><div><small>On the board</small><b class="num">${board.length}</b></div></div>
    <span class="fxh-pitch" aria-hidden="true"><i></i><i></i><i></i></span>`);
  const lh = fxBannerHTML(), lv = $('#fxLive2'); lv.hidden = !lh; region(lv, fxBannerSig(), lh);
  const cnt = k => fxList().filter(m => (k === 'all' || m.league === k) && (fxInGroup(m.id) || (m.kickoff > now() - 3 * DAY && m.kickoff < now() + 10 * DAY))).length;
  region($('#fxLg'), JSON.stringify([FXV.lg, S.vx.fx_matches]), [['all', 'All games'], ['PL', 'Premier League'], ['CL', 'Champions League']].map(([k, l]) => `<button type="button" class="fxs-${k}" data-act="fx-lg" data-v="${k}" aria-pressed="${FXV.lg === k}">${l}<b class="num">${cnt(k)}</b></button>`).join(''));
  const ng = fxList().filter(m => fxInGroup(m.id)).length;
  region($('#fxShow'), JSON.stringify([FXV.show, ng]), [['all', 'Everything'], ['group', 'Our games']].map(([k, l]) => `<button type="button" data-act="fx-show" data-v="${k}" aria-pressed="${FXV.show === k}">${l}${k === 'group' ? `<b class="num">${ng}</b>` : ''}</button>`).join(''));
  let html;
  if (loading()) html = `<div class="fxday"><div class="fxlist">${'<article class="fxr" style="min-height:72px;opacity:.45"></article>'.repeat(4)}</div></div>`;
  else if (!fxList().length) html = `<div class="empty"><h3>No games yet</h3>${S.live ? "Premier League and Champions League games show up here once the score feed is switched on." : 'No games loaded.'}</div>`;
  else if (!list.length) html = `<div class="empty"><h3>Nothing here</h3>${FXV.show === 'group' ? 'Nobody has brought a game to the group yet. Pick one below and bet on it, or hit "Bring it to the group".' : 'No games match this filter.'}${FXV.show === 'group' ? '<div class="tpls"><button class="btn pri" data-act="fx-show" data-v="all">See every game</button></div>' : ''}</div>`;
  else {
    const up = list.filter(m => ['open', 'closed', 'starting', 'live'].includes(fxState(m))).sort((a, b) => (fxState(b) === 'live') - (fxState(a) === 'live') || a.kickoff - b.kickoff);
    const done = list.filter(m => ['final', 'void'].includes(fxState(m))).sort((a, b) => b.kickoff - a.kickoff);
    const days = []; for (const m of up) { const k = fxState(m) === 'live' ? 'live' : fxDayKey(m.kickoff), d = days[days.length - 1]; if (d && d.k === k) d.ms.push(m); else days.push({ k, t: m.kickoff, ms: [m] }); }
    html = days.map(d => `<section class="fxday"><h3>${d.k === 'live' ? '<span class="pulse"></span>Live now' : esc(fxDayLabel(d.t))}<span class="num">${d.ms.length}</span></h3><div class="fxlist">${d.ms.map(fxRowHTML).join('')}</div></section>`).join('')
      + (done.length ? `<section class="fxday done"><h3>Results<span class="num">${done.length}</span></h3><div class="fxlist">${done.slice(0, FXV.all ? 200 : 8).map(fxRowHTML).join('')}</div>${done.length > 8 && !FXV.all ? `<button class="btn sm ghost more" data-act="fx-allres">Show all ${done.length} results</button>` : ''}</section>` : '');
  }
  region($('#fxDays'), JSON.stringify([S.vx.fx_matches, S.vx.fx_bets, S.vx.fx_games, S.vx.players, FXV, loading(), list.filter(m => fxState(m) === 'live').map(m => fxClock(m).label), list.map(m => fxState(m)).join(''), stats(S.me).bal]), html);
}

// ---------- one game ----------
function renderFx(v) {
  const m = fxM(route.id);
  if (!m) {
    mounted = 'fxnf:' + route.id;
    v.innerHTML = `<div class="wrap sec"><a class="back" href="#footy">← Matchday</a><div class="empty"><h3>${loading() ? 'Loading…' : 'Game not found'}</h3>${loading() ? '' : "It may be too far back. Games stay on the board for two weeks."}</div></div>`;
    return;
  }
  if (mounted !== 'fx:' + m.id) {
    mounted = 'fx:' + m.id;
    v.innerHTML = `<div class="wrap fxpage"><a class="back" href="#footy">← Matchday</a><section id="fxSb"></section>
      <div class="dgrid"><div class="dmain"><section class="sec fxbox" id="fxOd"></section><section class="sec fxbox" id="fxWhoB"></section><section class="sec fxbox" id="fxEv"></section></div>
      <aside class="dside"><section class="sec fxbox" id="fxMy"></section><section class="sec fxbox fxrules" id="fxRules"></section></aside></div></div>`;
  }
  const st = fxState(m), live = fxLive(m), [sh, sa] = fxScore(m), res = fxResult(m), inG = fxInGroup(m.id), ck = fxClock(m);
  const lg = FX_LG[m.league] || { name: m.league };
  region($('#fxSb'), JSON.stringify([m.status, m.score, ck.label, m.void, inG, fxFlashOn(m), live && ['h', 'd', 'a'].map(p => fxPct(live[p]))]), `<div class="fxsb st-${st}${fxFlashOn(m) ? ' goal' : ''}" style="--h:${fxTeam(m.home).c};--a:${fxTeam(m.away).c}">
      <div class="fxsb-top">${fxLgChip(m)}<span>${esc(lg.name)}${m.round ? ' · ' + esc(String(m.round).replace(/^Regular Season - /, 'Matchweek ').replace(/^League Stage - /, 'Matchday ')) : ''}</span>${fxPill(m)}</div>
      <div class="fxsb-mid"><div class="fxsb-tm">${fxKit(m.home, 'lg')}<b>${esc(fxTeam(m.home).name)}</b></div>
        <div class="fxsb-sc">${st === 'live' || st === 'final' ? `<b class="num">${sh}</b><i>–</i><b class="num">${sa}</b>` : `<span class="fxsb-ko"><small>${st === 'void' ? 'Called off' : 'Kickoff'}</small><b>${esc(fxWhen(m.kickoff))}</b></span>`}</div>
        <div class="fxsb-tm">${fxKit(m.away, 'lg')}<b>${esc(fxTeam(m.away).name)}</b></div></div>
      ${st === 'final' ? `<div class="fxsb-bar"><small>Result</small>${fxResLine(m)}</div>` : live ? `<div class="fxsb-bar"><small>${st === 'live' ? 'Live chances' : "The bank's chances"}</small>${fxBar(m, live)}${fxBarLabels(m, live)}</div>` : ''}
      <span class="fxsb-flash" aria-hidden="true">GOAL</span></div>`);
  // the prices and the bet buttons
  const mine = fxMineSum(m), room = fxRoom(m);
  const odHead = st === 'open' ? `<div class="sech"><h2>Bet against the bank</h2><span class="muted">Closes ${esc(fxTime(m.kickoff - FX_CLOSE))} · in ${esc(fxIn(m.kickoff - FX_CLOSE - now()))}</span></div>`
    : `<div class="sech"><h2>The bank's prices</h2><span class="muted">${st === 'void' ? 'Called off: every bet is refunded' : 'Betting closed 5 minutes before kickoff'}</span></div>`;
  region($('#fxOd'), JSON.stringify([st, m.odds, m.boost, fxMyPick(m.id), inG, S.readOnly, Math.floor(now() / 60000)]), odHead + (fxOdds(m) ? `<div class="fxodds">${['h', 'd', 'a'].map(p => fxOddsBtn(m, p, { long: true })).join('')}</div>` : `<p class="muted" style="margin:0">The bank posts odds a day or two before kickoff. Check back soon.</p>`)
    + (st === 'open' ? `<p class="fxfine">Odds lock when you bet. ${mine ? `You're on <b>${esc(fxLabel(m, mine.pick))}</b>, so you can add to it but not switch. ` : ''}${room >= FX_MIN ? `You can put up to <b class="num">${fmtC(room)}</b> more on this game.` : "You're at your limit for this game."}</p>` : '')
    + (!inG && (st === 'open' || st === 'closed') && !S.readOnly ? `<button type="button" class="btn fxbring big" data-act="fx-bring" data-fx="${esc(m.id)}">${BALL(16)}Bring it to the group</button>` : ''));
  // who's on what
  const who = fxWho(m);
  const col = p => { const us = Object.keys(who[p]).sort((a, b) => who[p][b] - who[p][a]), tot = us.reduce((x, u) => x + who[p][u], 0);
    return `<div class="fxwc${res === p ? ' won' : res && res !== 'void' ? ' lost' : ''}" style="--c:${fxColor(m, p)}"><div class="fxwc-h"><b>${esc(fxLabel(m, p))}</b><span class="num">${fmtC(tot)}</span></div>${us.length ? us.map(u => { const b = fxBetsOf(m.id).filter(x => x.member === u), back = b.reduce((x, y) => x + Math.round(y.amount * y.odds), 0);
      return `<div class="fxwr">${avatar(u, 'sm')}<span>${esc(u === S.me ? 'You' : pname(u))}</span><b class="num">${fmtC(who[p][u])}</b><small class="num">${res === 'void' ? 'refund' : res ? (res === p ? '+' + fmtC(back - who[p][u]) : '−' + fmtC(who[p][u])) : '→ ' + fmtC(back)}</small></div>`; }).join('') : '<p class="muted">Nobody yet</p>'}</div>`; };
  region($('#fxWhoB'), JSON.stringify([S.vx.fx_bets, S.vx.players, res]), `<div class="sech"><h2>Who's on what</h2><span class="muted">${fxBetsOf(m.id).length ? fmtC(fxBetsOf(m.id).reduce((a, b) => a + b.amount, 0)) + ' coins on it' : 'No bets yet'}</span></div><div class="fxwho">${['h', 'd', 'a'].map(col).join('')}</div>`);
  // what happened
  const evs = (m.events || []).slice().sort((a, b) => (a.t + (a.x || 0) / 100) - (b.t + (b.x || 0) / 100));
  region($('#fxEv'), JSON.stringify([evs.length, st, m.score]), `<div class="sech"><h2>Timeline</h2></div>${evs.length ? `<ol class="fxtl">${evs.map(e => `<li class="${e.team} ${e.type}"><span class="num">${e.t}${e.x ? '+' + e.x : ''}'</span><span class="fxtl-i" aria-hidden="true">${e.type === 'red' ? '<i class="rc"></i>' : BALL(15)}</span><span><b>${esc(e.type === 'red' ? 'Red card' : /own/i.test(e.detail || '') ? 'Own goal' : /pen/i.test(e.detail || '') ? 'Penalty' : 'Goal')}</b> ${esc(e.player || '')} <span class="muted">· ${esc(fxTeam(e.team === 'h' ? m.home : m.away).name)}</span></span></li>`).join('')}</ol>` : `<p class="muted" style="margin:0">${st === 'open' || st === 'closed' ? 'Goals and red cards show up here once the game starts.' : st === 'void' ? 'This game was called off.' : 'No goals or red cards yet.'}</p>`}`);
  // your bet
  const myLive = mine && live ? live[mine.pick] : null;
  region($('#fxMy'), JSON.stringify([mine, res, myLive && fxPct(myLive), st]), mine ? `<div class="sech"><h2>Your bet</h2></div><div class="fxmine" style="--c:${fxColor(m, mine.pick)}"><div class="fxmine-p"><small>Your pick</small><b>${esc(fxLabel(m, mine.pick))}</b></div>
      <div class="fxmine-g"><div><small>Stake</small><b class="num">${fmtC(mine.amount)}</b></div><div><small>Odds</small><b class="num">${mine.odds.toFixed(2)}</b></div><div><small>${res ? 'Result' : 'Pays'}</small><b class="num ${res && res !== 'void' ? (res === mine.pick ? 'up' : 'dn') : ''}">${res === 'void' ? 'Refunded' : res ? (res === mine.pick ? '+' + fmtC(mine.back - mine.amount) : '−' + fmtC(mine.amount)) : fmtC(mine.back)}</b></div></div>
      ${!res && myLive != null ? `<div class="fxmine-l"><small>${st === 'live' ? 'Chance right now' : "Bank's chance"}</small><div class="fxmeter"><i style="--w:${fxPct(myLive)}%"></i></div><b class="num">${fxPct(myLive)}%</b></div>` : ''}</div>`
    : `<div class="sech"><h2>Your bet</h2></div><p class="muted" style="margin:0">${st === 'open' ? 'You haven\'t bet on this one. Tap a price to open the bet slip.' : 'You didn\'t bet on this one.'}</p>`);
  region($('#fxRules'), 'rules', `<h3>How this settles</h3><ul><li>It settles on the score after 90 minutes plus stoppage time. Extra time and penalties don't count.</li><li>Nobody votes: the result comes straight from the score feed.</li><li>If the game is postponed, cancelled or abandoned, every bet is refunded.</li><li>Nobody puts more than a quarter of their coins on one game.</li></ul>`);
}

// ---------- the bet slip ----------
function fxSlip(m, pick) {
  if (!guard()) return;
  if (!fxBettable(m)) { toast(fxOdds(m) ? 'Betting on this game is closed.' : "The odds for this game aren't in yet."); return; }
  const prev = fxMyPick(m.id); let p = prev || pick || 'h';
  const room = fxRoom(m);
  if (room < FX_MIN) { toast(stats(S.me).avail < FX_MIN ? "You don't have enough free coins for this one." : "You're at your limit for this game. Nobody puts more than a quarter of their coins on one game."); return; }
  let amt = Math.min(room, 100);
  const body = `<div class="fxslip">
    <div class="fxsl-g">${fxKit(m.home)}<b>${esc(fxTeam(m.home).name)}</b><span>vs</span><b>${esc(fxTeam(m.away).name)}</b>${fxKit(m.away)}</div>
    <div class="fxsl-meta">${fxLgChip(m)}<span>${esc(fxWhen(m.kickoff))} · betting closes in ${esc(fxIn(m.kickoff - FX_CLOSE - now()))}</span></div>
    <div class="fxsl-picks" role="radiogroup" aria-label="Your pick">${['h', 'd', 'a'].map(x => `<button type="button" role="radio" class="fxo${x === p ? ' on' : ''}" style="--c:${fxColor(m, x)}" data-p="${x}" ${prev && prev !== x ? 'disabled' : ''} aria-checked="${x === p}"><small>${esc(fxLabel(m, x))}</small><b class="num">${fxOddsFor(m, x).toFixed(2)}</b><i class="num">${fxPre(m) ? fxPct(fxPre(m)[x]) + '%' : ''}</i></button>`).join('')}</div>
    ${prev ? `<p class="fxsl-note">You're already on ${esc(fxLabel(m, prev))}. You can add to it, but you can't switch sides.</p>` : ''}
    <label class="fxsl-amt"><span>Coins</span><input id="fxAmt" type="number" inputmode="numeric" min="${FX_MIN}" max="${room}" step="5" value="${amt}" aria-describedby="fxMaxN"></label>
    <div class="fxsl-q">${[25, 50, 100, 250].filter(x => x <= room).map(x => `<button type="button" class="tchip" data-q="${x}">${x}</button>`).join('')}<button type="button" class="tchip" data-q="${room}">Max ${fmtC(room)}</button></div>
    <div class="fxsl-pay"><div><small>If it lands</small><b class="num up" id="fxProfit"></b></div><div><small>You get back</small><b class="num" id="fxBack"></b></div><div><small>Bank's chance</small><b class="num" id="fxPr"></b></div></div>
    <p class="fxfine" id="fxMaxN">Your odds lock when you bet. Max on this game: <b class="num">${fmtC(room)}</b> (a quarter of your coins, minus what's already on it). Settles on the 90-minute score.</p>
    <button type="button" class="btn pri fxsl-go" id="fxGo"></button></div>`;
  sheet('Bet slip', body, (b, close) => {
    const inp = $('#fxAmt', b), go = $('#fxGo', b);
    const draw = () => {
      const a = Math.floor(+inp.value || 0), o = fxOddsFor(m, p), ok = a >= FX_MIN && a <= room;
      $('#fxProfit', b).textContent = ok ? '+' + fmtC(Math.round(a * o) - a) : '–';
      $('#fxBack', b).textContent = ok ? fmtC(Math.round(a * o)) : '–';
      $('#fxPr', b).textContent = fxPre(m) ? fxPct(fxPre(m)[p]) + '%' : '–';
      go.textContent = a < FX_MIN ? `The minimum is ${FX_MIN}` : a > room ? `The most you can bet is ${fmtC(room)}` : `Bet ${fmtC(a)} on ${fxLabel(m, p)} at ${o.toFixed(2)}`;
      go.disabled = !ok; b.querySelector('.fxslip').style.setProperty('--c', fxColor(m, p));
      for (const q of $$('[data-q]', b)) q.setAttribute('aria-pressed', String(+q.dataset.q === a));
    };
    b.addEventListener('click', e => {
      const pb = e.target.closest('.fxsl-picks .fxo'); if (pb && !pb.disabled) { p = pb.dataset.p; for (const x of $$('.fxsl-picks .fxo', b)) { x.classList.toggle('on', x === pb); x.setAttribute('aria-checked', String(x === pb)); } draw(); }
      const q = e.target.closest('[data-q]'); if (q) { inp.value = q.dataset.q; draw(); }
    });
    inp.oninput = draw;
    go.onclick = async () => {
      const a = Math.floor(+inp.value || 0); go.disabled = true;
      try {
        const bet = await act.fxBet(m, p, a); close();
        toast(`You're on ${fxLong(m, p)}: ${fmtC(a)} at ${(+bet.odds).toFixed(2)}. It pays ${fmtC(Math.round(a * bet.odds))}.`);
        if (SB.confetti && bet.odds >= 4) SB.confetti({ n: 60 });
      } catch (err) { go.disabled = false; }
    };
    draw();
  });
}
function fxHow() {
  sheet('How Matchday works', `<div class="fxhow">
    <p><b>Every Premier League and Champions League game is on the board.</b> Pick the ones your group cares about: bet on one, or tap "Bring it to the group" so everyone sees it on the Markets page.</p>
    <p><b>You bet against the bank, not each other.</b> The bank's odds come from the bookmakers, with a 5% edge for the bank. Odds top out at 10. Whatever odds you see when you bet are locked in.</p>
    <p><b>Win, draw or loss.</b> One pick per game: you can add to it, but you can't switch sides. Nobody puts more than a quarter of their coins on one game.</p>
    <p><b>Betting closes 5 minutes before kickoff.</b> Then watch it live on the Markets page: the score, the clock, and the chances moving with every goal.</p>
    <p><b>It settles itself.</b> The result is the score after 90 minutes plus stoppage time. Extra time and penalties don't count. A postponed, cancelled or abandoned game refunds everyone. Nobody votes.</p></div>`);
}

// ---------- the live banner on Markets (and on Matchday) ----------
const fxFlash = {};
const fxFlashOn = m => now() - (fxFlash[m.id] || 0) < 8000;
function fxBannerList() {
  return fxList().filter(m => {
    if (!fxInGroup(m.id)) return false;
    const st = fxState(m);
    return st === 'live' || st === 'closed' || st === 'starting' || (st === 'final' && now() - (m.endAt || m.syncedAt || 0) < 20 * 60000);
  }).sort((a, b) => (!!fxMineSum(b) - !!fxMineSum(a)) || ((fxState(a) === 'live' ? 0 : 1) - (fxState(b) === 'live' ? 0 : 1)) || a.kickoff - b.kickoff).slice(0, 3);
}
const fxBannerSig = () => JSON.stringify([fxBannerList().map(m => [m.id, m.status, m.score, fxClock(m).label, fxFlashOn(m), m.void]), S.vx.fx_bets, S.vx.players, S.me]);
function fxBannerHTML() {
  return fxBannerList().map(m => {
    const st = fxState(m), live = fxLive(m), [sh, sa] = fxScore(m), who = fxWho(m), mine = fxMineSum(m), res = fxResult(m), ck = fxClock(m);
    const tag = st === 'live' ? `<span class="rlv-tag"><i></i>Live · <span class="fxmin" data-fx="${esc(m.id)}">${esc(ck.label)}</span></span>` : st === 'final' ? '<span class="rlv-tag ft">Full time</span>' : '<span class="rlv-tag soon"><i></i>Kicking off</span>';
    const whoH = ['h', 'd', 'a'].map(p => { const us = Object.keys(who[p]); return `<span class="fxv-w${res === p ? ' won' : ''}" style="--c:${fxColor(m, p)}"><small>${esc(p === 'd' ? 'Draw' : fxTeam(p === 'h' ? m.home : m.away).code)}</small>${us.length ? `<span class="fxfaces">${fxFaces(us, 3)}</span><b class="num">${fmtC(us.reduce((x, u) => x + who[p][u], 0))}</b>` : '<span class="fxv-none">–</span>'}</span>`; }).join('');
    const me = mine ? (res ? (res === 'void' ? 'Called off: refunded' : res === mine.pick ? `You won <b class="num">+${fmtC(mine.back - mine.amount)}</b>` : `You lost <b class="num">${fmtC(mine.amount)}</b>`)
      : `You: <b class="num">${fmtC(mine.amount)}</b> on ${esc(fxLabel(m, mine.pick))} · pays <b class="num">${fmtC(mine.back)}</b>${live ? ` · <b class="num fxv-ch">${fxPct(live[mine.pick])}%</b> now` : ''}`) : 'No bet from you on this one';
    return `<a class="fxv st-${st}${fxFlashOn(m) ? ' goal' : ''}" href="#fx-${esc(m.id)}" style="--h:${fxTeam(m.home).c};--a:${fxTeam(m.away).c}" aria-label="${esc((st === 'live' ? 'Live: ' : st === 'final' ? 'Full time: ' : 'Kicking off: ') + fxTitle(m))}">
      <span class="fxv-fx" aria-hidden="true"><i class="l"></i><i class="c"></i><i class="r"></i></span>
      <span class="fxv-top">${tag}<span class="fxv-lg">${BALL(13)}${esc((FX_LG[m.league] || {}).name || '')}</span></span>
      <span class="fxv-sb"><span class="fxv-tm">${fxKit(m.home)}<b>${esc(fxTeam(m.home).name)}</b></span>
        <span class="fxv-sc">${st === 'live' || st === 'final' ? `<b class="num">${sh}</b><i>–</i><b class="num">${sa}</b>` : `<small>${esc(fxTime(m.kickoff))}</small>`}</span>
        <span class="fxv-tm a"><b>${esc(fxTeam(m.away).name)}</b>${fxKit(m.away)}</span></span>
      <span class="fxv-odds">${st === 'final' ? `<small>Result</small>${fxResLine(m)}` : `<small>${st === 'live' ? 'Live chances' : "Bank's chances"}</small>${fxBar(m, live)}${fxBarLabels(m, live)}`}</span>
      <span class="fxv-who"><small>Who's on what</small><span class="fxv-wl">${whoH}</span></span>
      <span class="fxv-me${mine && res && res !== 'void' ? (res === mine.pick ? ' won' : ' lost') : ''}">${me}</span>
      <span class="rlv-go">${st === 'final' ? 'See the result' : 'Watch it'}<span aria-hidden="true">→</span></span>
      <span class="fxsb-flash" aria-hidden="true">GOAL</span></a>`;
  }).join('');
}
// keep the clock ticking between score updates, and redraw when a game's minute changes
setInterval(() => {
  let redraw = false;
  for (const el of $$('.fxmin[data-fx]')) { const m = fxM(el.dataset.fx); if (!m) continue; const l = fxClock(m).label; if (el.textContent !== l) { el.textContent = l; redraw = true; } }
  if (redraw) schedule();
}, 5000);

// goals, red cards and full time in the group's games
function fxOnChange(prev, m) {
  if (!prev || !fxInGroup(m.id)) return;
  const [ph, pa] = fxScore(prev), [h, a] = fxScore(m), t = fxTitle(m);
  if (h + a > ph + pa && fxState(m) === 'live') {
    const who = h > ph ? m.home : m.away, mine = fxMineSum(m);
    fxFlash[m.id] = now(); setTimeout(schedule, 8100);
    const ge = (m.events || []).filter(e => e.type === 'goal' && e.team === (h > ph ? 'h' : 'a')).slice(-1)[0];
    toast('', 'fxgoal', `<b>${BALL(15)} GOAL · ${esc(fxTeam(who).name)}</b><span>${esc(fxTeam(m.home).name)} ${h}–${a} ${esc(fxTeam(m.away).name)} · ${esc(ge ? ge.t + (ge.x ? '+' + ge.x : '') + "'" : fxClock(m).label)}${ge && ge.player ? ' · ' + esc(ge.player) : ''}</span>${mine ? `<span>Your ${esc(fxLabel(m, mine.pick))} bet: ${fxPct(fxLive(m)[mine.pick])}% now</span>` : ''}`);
  }
  const reds = x => (x.events || []).filter(e => e.type === 'red').length;
  if (reds(m) > reds(prev)) { const e = (m.events || []).filter(x => x.type === 'red').slice(-1)[0]; if (e) toast(`🟥 Red card for ${fxTeam(e.team === 'h' ? m.home : m.away).name}${e.player ? ' (' + e.player + ')' : ''} · ${t}`); }
  const was = fxResult(prev), r = fxResult(m);
  if (!was && r) {
    const mine = fxMineSum(m);
    if (r === 'void') toast(`${t} was called off. Every bet on it is refunded.`);
    else if (mine) { if (r === mine.pick) { toast(`Full time: ${fxTeam(m.home).name} ${h}–${a} ${fxTeam(m.away).name}. You won +${fmtC(mine.back - mine.amount)}.`); if (SB.confetti) SB.confetti({}); } else toast(`Full time: ${fxTeam(m.home).name} ${h}–${a} ${fxTeam(m.away).name}. Your ${fxLabel(m, mine.pick)} bet lost.`); }
    else toast(`Full time: ${fxTeam(m.home).name} ${h}–${a} ${fxTeam(m.away).name}.`);
  }
}
// the ticker: the group's games, live first
function fxTapeItems() {
  return fxList().filter(m => fxInGroup(m.id) && fxState(m) !== 'void' && Math.abs(m.kickoff - now()) < 2 * DAY).map(m => {
    const st = fxState(m), [h, a] = fxScore(m), hc = fxTeam(m.home).code, ac = fxTeam(m.away).code;
    const tail = st === 'live' ? `<b class="tag hot">${esc(fxClock(m).label)}</b>` : st === 'final' ? '<b class="tag win">FT</b>' : `<b class="num">${esc(fxTime(m.kickoff))}</b>`;
    return { at: st === 'live' ? now() + 1 : st === 'final' ? m.kickoff + 2 * 3600000 : m.kickoff - DAY, html: `<a class="tk" href="#fx-${esc(m.id)}"><i class="d" style="--tc:#16a34a"></i><span class="tt">${esc(hc)}${st === 'live' || st === 'final' ? ` ${h}–${a} ` : ' vs '}${esc(ac)}</span>${tail}</a>` };
  });
}

// ---------- clicks ----------
document.addEventListener('click', async e => {
  const a = e.target.closest('[data-act^="fx-"]');
  if (!a) {
    const r = e.target.closest('.fxr[data-fx]');
    if (r && !e.target.closest('a,button')) location.hash = 'fx-' + r.dataset.fx;
    return;
  }
  const k = a.dataset.act, m = a.dataset.fx ? fxM(a.dataset.fx) : null;
  try {
    switch (k) {
      case 'fx-slip': if (m) fxSlip(m, a.dataset.p); break;
      case 'fx-bring': if (m && guard()) { await act.fxBring(m); toast(`${fxTitle(m)} is on the board. Everyone in the group can see it now.`); } break;
      case 'fx-how': fxHow(); break;
      case 'fx-lg': FXV.lg = a.dataset.v; ls.set('fxf', { lg: FXV.lg, show: FXV.show }); render(); break;
      case 'fx-show': FXV.show = a.dataset.v; ls.set('fxf', { lg: FXV.lg, show: FXV.show }); render(); break;
      case 'fx-allres': FXV.all = true; render(); break;
    }
  } catch (err) { /* already toasted */ }
});

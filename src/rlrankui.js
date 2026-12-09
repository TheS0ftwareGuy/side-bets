// ---------- Update 3.1: Rocket League Ranked — screens ----------
const RK_REACTS = ['🚀', '🔥', '😭', '🤡'];
const RK_RSHORT = ['R1', 'R2', 'QF', 'SF', 'F', 'W'];
const rkCol = tier => tier >= 0 ? RK_TIERS[tier].c : '#8a94a3';
const rkName = tier => tier >= 0 ? RK_TIERS[tier].n : 'Unranked';
// the rank emblem: a shield in the rank's colour, with chevrons (and a star from Diamond up)
function rkEmblem(tier, size = 34) {
  const c = rkCol(tier), n = tier < 0 ? 0 : Math.min(3, tier % 3 + 1), star = tier >= 4;
  const chev = Array.from({ length: n }, (_, i) => `<path d="M9 ${23 - i * 5}l7-5 7 5" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
  return `<svg class="rkem" width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 2.5l11.5 4.6v9.2c0 6.6-4.9 11.3-11.5 13.4C9.4 27.6 4.5 22.9 4.5 16.3V7.1z" fill="${c}"/><path d="M16 2.5l11.5 4.6v9.2c0 6.6-4.9 11.3-11.5 13.4" fill="rgba(0,0,0,.18)"/>${tier < 0 ? '<text x="16" y="21" text-anchor="middle" font-size="13" font-weight="800" fill="#fff">?</text>' : chev}${star ? '<path d="M16 5.6l1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.2-2.4 1.2.5-2.6-1.9-1.8 2.6-.4z" fill="#fff"/>' : ''}</svg>`;
}
const rkPills = outs => outs.map(o => `<i class="rkpill o${o}" title="${esc(RL_ROUNDS[o])}">${RK_RSHORT[o]}</i>`).join('');
function rkChip(cc) {
  const T = rkTeam(cc); if (!T || !T.n) return '';
  const st = rkNow(T);
  return `<span class="rkchip" style="--rk:${rkCol(st.tier)}" title="${st.placement ? `Placement: ${st.placed} of ${RK.PLACE} nights played` : esc(rkName(st.tier)) + ' · ' + st.pts + ' of 100 points'}">${rkEmblem(st.tier, 15)}${st.placement ? `Placement ${st.placed}/${RK.PLACE}` : esc(rkName(st.tier))}${st.promo ? ' · Promo' : st.danger ? ' · At risk' : ''}</span>`;
}
const rkSeedOf = (cc, cx) => cx && cx.on ? (cx.main ? RK.SEED : 0) + (cx.rule === 'allin' ? Math.min(RK.ALLIN, cc.jack) : 0) : 0;
const rkPctFor = (cc, t) => { const cx = rkCtx(t); return cx && cx.on ? cx.pcts.pct : rlPcts(cc.c.mode, t.createdAt || t.startsAt).pct; };
const rkWho = u => u === S.me ? 'You' : pname(u);

// ---------- the team panel on a jackpot page ----------
function rkTeamHTML(cc) {
  const T = rkTeam(cc); if (!T) return '';
  const st = rkNow(T), f = rkForm(T), c = rkCol(st.tier), cx = cc.open ? rkCtx(cc.open) : null;
  const drought = Math.min(RK.DMAX, Math.round(RK.DROUGHT ** T.sinceSemis * 100) / 100);
  const tags = [];
  if (st.placement) tags.push(`<span class="rktag">Placement ${st.placed}/${RK.PLACE}</span>`);
  if (st.promo) tags.push('<span class="rktag promo">⬆ Promo night next</span>');
  if (st.danger) tags.push('<span class="rktag risk">⚠ Demotion night next</span>');
  if (st.streak >= 2) tags.push(`<span class="rktag hot">🔥 ${st.streak} at par</span>`);
  if (drought > 1) tags.push(`<span class="rktag dry" title="Nights since the semis: ${T.sinceSemis}">🏜 Drought ×${drought.toFixed(2)}</span>`);
  const shieldUsed = T.shieldMonth === rkMonth(now());
  return `<div class="box rkteam" style="--rk:${c}">
    <div class="rkt-top">${rkEmblem(st.tier, 58)}<div><small>Team rank · ${esc(rlCardMode(cc.c))}</small><b>${st.placement ? 'Placement' : esc(rkName(st.tier))}</b><span class="rktags">${tags.join('')}</span></div></div>
    ${st.placement ? `<div class="rkbar"><i style="--w:${st.placed / RK.PLACE * 100}%"></i></div><div class="rkbar-l"><span>${st.placed} of ${RK.PLACE} placement nights</span><span>Then you get a rank</span></div>`
      : `<div class="rkbar${st.pts < 0 ? ' neg' : ''}"><i style="--w:${clamp(st.pts, 0, 100)}%"></i><b style="left:${RK.PROMO}%" title="Promo night at ${RK.PROMO}"></b></div><div class="rkbar-l"><span class="num">${st.pts} / 100${st.tier < 6 ? ' to ' + esc(rkName(st.tier + 1)) : ''}</span><span>Par: win ${rkPar(st.tier)} ${rkPar(st.tier) === 1 ? 'match' : 'matches'}</span></div>`}
    <div class="rkform"><small>Last 5</small>${f.last.length ? rkPills(f.last) : '<span class="muted">No nights yet</span>'}</div>
    <div class="rkstats"><div><small>Nights</small><b class="num">${f.n}</b></div><div><small>Best ever</small><b>${f.best >= 0 ? RL_SHORT[f.best] : '–'}</b></div><div><small>Since semis</small><b class="num">${f.n ? f.since : '–'}</b></div><div><small>Choke rate</small><b class="num">${f.choke != null ? f.choke + '%' : '–'}</b></div></div>
    <p class="note">${T.n < RK.ODDS_N ? `Vinnie's prices and the jackpot shares use the standard list until night ${RK.ODDS_N} (${T.n} of ${RK.ODDS_N} so far).` : `Vinnie's prices and the jackpot shares come from this team's ${T.n} nights.`}${st.tier >= 0 ? ` Weekly pay: <b class="num">${RK.PAY[st.tier]}</b> each. Shield: ${shieldUsed ? 'used this month' : 'ready'}.` : ''}</p>
    <button type="button" class="lnk" data-act="rk-how">How ranks work</button></div>`;
}

// ---------- tonight: the rule, Vinnie, bets against him, and bounties ----------
function rkOptHTML(t, cx, kind, i, mine, my) {
  const price = kind === 'up' ? cx.up[i] : cx.x[i], q = kind === 'up' ? cx.p.slice(i).reduce((a, b) => a + b, 0) : cx.p[i];
  const on = !!(my && my.kind === kind && my.pick === i), dis = !rkOpenFor(t) || (mine && kind !== 'up');
  const tags = [(kind === 'x' && i === cx.boost) ? '<em class="bo">Boost</em>' : '', (i >= 3 && cx.drought > 1) ? '<em class="dr">Drought</em>' : '', (cx.rule === 'underdog' && q < 0.15) ? '<em class="ud">×1.5</em>' : ''].join('');
  return `<button type="button" class="rkopt${on ? ' on' : ''}" data-act="rk-bet" data-tid="${esc(t.id)}" data-k="${kind}" data-p="${i}" ${dis ? 'disabled' : ''} aria-pressed="${on}"><span>${esc(kind === 'up' ? RK_UPS[i] : RL_SHORT[i])}</span><b class="num">${price.toFixed(2)}×</b><small class="num">${Math.round(q * 100)}%</small>${tags}</button>`;
}
function rkTonightHTML(cc) {
  const t = cc.open, cx = t && rkCtx(t);
  if (!t) return rkRecapHTML(cc);
  if (!cx || !cx.on) return rkOptInHTML(cc, t);
  const rule = RK_RULES[cx.rule], ph = rlPhase(t), open = ph === 'open', mine = rlIn(cc), my = rkMyBet(t), myB = rkMyBounty(t);
  const bets = rkBetsOf(t.id).sort((a, b) => b.amount - a.amount), bnts = rkBountiesOf(t.id).sort((a, b) => b.amount - a.amount);
  const par = cx.tier >= 0 ? rkPar(cx.tier) : null;
  const vb = cx.promo && cx.tier >= 0 ? `<div class="rkbnt vin"><span>${vinnieSVG('sweaty', 26)}<b>Vinnie</b></span><span>${RK.PROMO_BOUNTY} if they make par (win ${par} ${par === 1 ? 'match' : 'matches'})</span></div>` : '';
  return `<div class="box rktonight">
    <div class="rkrule r-${cx.rule}"><span class="rkr-ic">${rule.ic}</span><div><small>Rule of the night</small><b>${esc(rule.n)}</b><p>${esc(rule.d)}</p></div>${cx.main ? `<span class="rkmain" title="Rank points ×2 and Vinnie adds ${RK.SEED} to the jackpot">🏆 Friday Main Event</span>` : ''}</div>
    ${cx.promo ? `<p class="rkflag promo">⬆ Promo night: ${cx.pts} points, ${100 - cx.pts} to ${esc(rkName(cx.tier + 1))}.</p>` : cx.danger ? '<p class="rkflag risk">⚠ Demotion night: finish below 0 again and the team drops a rank (unless the monthly shield is ready).</p>' : cx.placement ? `<p class="rkflag">Placement night ${cx.placed + 1} of ${RK.PLACE}.</p>` : ''}
    <div class="rkvin">${vinnieSVG(rkMood(cc, t), 64)}<p>“${esc(rkLine(cc, cx))}”</p></div>
    <h4 class="rlsub">Bet against Vinnie <span class="muted">· ${open ? 'closes ' + clockStr(t.startsAt - RL.CLOSE) : 'locked'}</span></h4>
    ${mine ? `<p class="note" style="margin:0 0 8px">You're playing, so you can only back yourselves to go further.</p>` : ''}
    <div class="rkgrid">${[0, 1, 2, 3, 4, 5].map(i => rkOptHTML(t, cx, 'x', i, mine, my)).join('')}</div>
    <div class="rkgrid up">${[1, 2, 3, 4].map(i => rkOptHTML(t, cx, 'up', i, mine, my)).join('')}</div>
    <p class="fhint">${cx.hist ? `Prices from this team's ${cx.n} nights` : `Standard prices until this team has ${RK.ODDS_N} nights`}, with Vinnie's ${Math.round(RK.EDGE * 100)}% edge. The % is how often they get there.${cx.rule === 'double' ? ' Double night: winnings are doubled.' : ''}</p>
    ${my ? `<div class="rkmy"><span>You: <b class="num">${fmtC(my.amount)}</b> on <b>${esc(rkBetLabel(my))}</b> at <b class="num">${rkBetOdds(cx, my).toFixed(2)}×</b> → pays <b class="num">${fmtC(Math.round(my.amount * rkBetOdds(cx, my)))}</b></span>${open ? `<button type="button" class="lnk" data-act="rk-unbet" data-tid="${esc(t.id)}">Take it back</button>` : ''}</div>` : ''}
    ${bets.length ? `<div class="rkbets">${bets.map(b => `<div class="rkbet">${avatar(b.member, 'sm')}<b>${esc(rkWho(b.member))}</b><span>${esc(rkBetLabel(b))} @ <span class="num">${rkBetOdds(cx, b).toFixed(2)}</span></span><b class="num">${fmtC(b.amount)}</b></div>`).join('')}</div>` : ''}
    <h4 class="rlsub">Bounties for the players</h4>
    <div class="rkbnts">${vb}${bnts.map(x => `<div class="rkbnt">${avatar(x.member, 'sm')}<b>${esc(rkWho(x.member))}</b><span>${esc(RK_UP[x.target])}</span><b class="num">${fmtC(x.amount)}</b>${x.member === S.me && open ? `<button type="button" class="lnk" data-act="rk-unbounty" data-tid="${esc(t.id)}">Take back</button>` : ''}</div>`).join('') || (vb ? '' : '<p class="muted" style="margin:0">No bounties yet.</p>')}</div>
    ${!mine && open ? `<button type="button" class="btn" style="width:100%;margin-top:10px" data-act="rk-bounty" data-tid="${esc(t.id)}">${myB ? 'Change your bounty' : 'Put up a bounty'}</button><p class="fhint">If they make it, the players split it. If not, you get it back.</p>` : ''}
    ${!open ? `<div class="rkrx-wrap" data-rlrx="${esc(t.id)}"><span>Watching? React</span>${rkRxBar(t)}</div>` : ''}</div>`;
}

// a tournament set up before Update 3.1: the players can switch it to the ranked rules together
function rkOptInHTML(cc, t) {
  if (t.res || rlPhase(t) !== 'open') return '';
  const req = cc.c.lineup.filter(u => P(u) && !P(u).gone), yes = t.rankYes || [], mine = rlIn(cc), iSaid = yes.includes(S.me);
  const wait = req.filter(u => !yes.includes(u));
  return `<div class="box rkoptin"><div class="rkt-top">${rkEmblem(3, 40)}<div><span class="gd-kick">Update 3.1</span><h3>Play this one ranked?</h3></div></div>
    <p class="muted" style="margin:0 0 10px">This tournament was set up before Rocket League Ranked went live, so it's on the old rules. Switch it and tonight gets the rule of the night, bets against Vinnie, bounties, Vinnie's bonuses and jackpot shares from this team's own record. It switches once everyone in the lineup says yes, before bets close.</p>
    <div class="rkvotes">${req.map(u => `<span class="${yes.includes(u) ? 'ok' : ''}">${avatar(u, 'sm')}${esc(u === S.me ? 'You' : pname(u))}${yes.includes(u) ? ' ✓' : ''}</span>`).join('')}</div>
    ${mine ? `<button type="button" class="btn ${iSaid ? '' : 'pri'}" style="width:100%;margin-top:10px" data-act="rk-optin" data-tid="${esc(t.id)}" data-v="${iSaid ? 0 : 1}">${iSaid ? 'Take my yes back' : wait.length === 1 ? 'Say yes and make it ranked' : 'Say yes to ranked'}</button>` : ''}
    <p class="fhint">${wait.length ? 'Waiting on ' + esc(wait.map(u => u === S.me ? 'you' : pname(u)).join(' and ')) + '.' : ''} Its result counts towards the team's record either way.</p></div>`;
}

// ---------- after a night: points, rank changes, bets and bounties ----------
function rkRecapHTML(cc) {
  const info = cc.last; if (!info || !info.played || info.kind === 'stalemate') return '';
  const t = info.t, cx = rkCtx(t), N = rkTeams().nights[t.id]; if (!N || !cx || !cx.on) return '';
  const c = rkCol(N.tierAfter);
  let head, calc = '';
  if (N.placedNow) head = `Placed in ${esc(rkName(N.tierAfter))}`;
  else if (N.tierBefore < 0) head = `Placement ${T_placed(N)} of ${RK.PLACE}`;
  else if (N.rankUp) head = `Ranked up to ${esc(rkName(N.tierAfter))}!`;
  else if (N.drop) head = `Dropped to ${esc(rkName(N.tierAfter))}`;
  else if (N.shield) head = '🛡 Shield used: no drop this time';
  else head = `${N.gain >= 0 ? '+' : ''}${N.gain} rank points`;
  if (N.tierBefore >= 0) {
    const bits = [`${N.o} ${N.o === 1 ? 'match' : 'matches'} won <b class="num">+${N.base}</b>`];
    if (N.extra) bits.push(`past your usual <b class="num">+${N.extra}</b>`);
    bits.push(`entry fee <b class="num">−${N.fee}</b>`);
    if (N.mult > 1) bits.push(`×${+N.mult.toFixed(2)} (${[N.streakMult > 1 ? 'streak ×' + N.streakMult : '', N.main ? 'Main Event ×2' : '', N.rule === 'rush' ? 'Ranked rush ×1.5' : ''].filter(Boolean).join(', ')}${N.mult >= RK.CAP ? ', capped' : ''})`);
    calc = `<p class="rkcalc">${bits.join(' · ')} = <b class="num">${N.gain >= 0 ? '+' : ''}${N.gain}</b>. Now <b class="num">${N.ptsAfter}</b> / 100${N.danger ? ' · <b class="dn">demotion night next</b>' : ''}.</p>`;
  }
  const rows = [];
  for (const b of rkBetsOf(t.id)) {
    const win = rkBetWins(b, N.o), o = rkBetOdds(cx, b); let d = win ? Math.round(b.amount * o) - b.amount : -b.amount; if (win && cx.rule === 'double') d *= 2;
    rows.push(`<div class="rlrow${win ? ' hit' : ''}"><span class="rlperson">${rlWho(b.member)}</span><span class="rlp">vs Vinnie: ${esc(rkBetLabel(b))} @ ${o.toFixed(2)}</span><b class="num ${d > 0 ? 'up' : 'dn'}">${sgn(d)}</b></div>`);
  }
  for (const x of rkBountiesOf(t.id)) {
    const hit = N.o >= x.target;
    rows.push(`<div class="rlrow${hit ? ' hit' : ''}"><span class="rlperson">${rlWho(x.member)}</span><span class="rlp">bounty: ${esc(RK_UPS[x.target])}</span><b class="num">${hit ? 'paid ' + fmtC(Math.floor(x.amount / cc.c.lineup.length) * cc.c.lineup.length) : 'refunded'}</b></div>`);
  }
  if (N.promo && N.madePar) rows.push(`<div class="rlrow hit"><span class="rlperson">${vinnieSVG('crying', 24)}<b>Vinnie</b></span><span class="rlp">promo night bounty</span><b class="num">paid ${fmtC(Math.floor(RK.PROMO_BOUNTY / cc.c.lineup.length) * cc.c.lineup.length)}</b></div>`);
  if (N.rankUp) rows.push(`<div class="rlrow hit"><span class="rlperson">${vinnieSVG('crying', 24)}<b>Vinnie</b></span><span class="rlp">rank-up bonus${N.fast ? ' (fast ×2)' : ''}</span><b class="num">${fmtC(RK.RANKUP * N.tierAfter * (N.fast ? 2 : 1))} each</b></div>`);
  const rec = N.record === 'best' ? `🏅 New best ever: ${esc(RL_ROUNDS[N.o])}` : N.record === 'month' ? '🏅 First semis in a month' : '';
  return `<div class="box rkrecap" style="--rk:${c}"><div class="rkt-top">${rkEmblem(N.tierAfter, 46)}<div><span class="gd-kick">Ranked · ${esc(rlTourTitle(cc, t))}</span><h3>${head}</h3></div></div>
    ${rec ? `<p class="rkrec">${rec}</p>` : ''}${calc}
    ${rows.length ? `<div class="rlrows">${rows.join('')}</div>` : ''}
    ${N.rankUp || N.record || N.placedNow ? `<button type="button" class="btn" style="width:100%;margin-top:10px" data-act="rk-story" data-tid="${esc(t.id)}">Share the story</button>` : ''}</div>`;
}
const T_placed = N => { const T = Object.values(rkTeams().teams).find(x => x.nights.includes(N)); return T ? Math.min(RK.PLACE, T.nights.indexOf(N) + 1) : 1; };

// ---------- the match thread ----------
function rkThreadHTML(cc) {
  const t = cc.open || (cc.last && cc.last.t); if (!t || !rkOn(t)) return '';
  const items = [], cx = rkCtx(t);
  if (cx) for (const b of rkBetsOf(t.id)) items.push({ t: b.at || t.createdAt, sys: `<b style="color:${pcolor(b.member)}">${esc(rkWho(b.member))}</b> bet <b class="num">${fmtC(b.amount)}</b> against Vinnie on ${esc(rkBetLong(b))} at <b class="num">${rkBetOdds(cx, b).toFixed(2)}×</b>` });
  for (const x of rkBountiesOf(t.id)) items.push({ t: x.at || t.createdAt, sys: `<b style="color:${pcolor(x.member)}">${esc(rkWho(x.member))}</b> put up <b class="num">${fmtC(x.amount)}</b> for: ${esc(RK_UP[x.target])}` });
  if (t.rankedAt) items.push({ t: t.rankedAt, sys: '🏅 Everyone said yes: this one is ranked' });
  if (rlPhase(t) !== 'open' || t.res) {
    const pk = rlState().picks[t.id] || {};
    items.push({ t: t.startsAt - RL.CLOSE, sys: '🔒 Bets closed' + (Object.keys(pk).length ? ' · picks: ' + Object.entries(pk).map(([u, p]) => `<b style="color:${pcolor(u)}">${esc(rkWho(u))}</b> ${esc(RL_SHORT[p])}`).join(' · ') : '') });
    if (now() >= t.startsAt) items.push({ t: t.startsAt, sys: `${RL_ICON(14)} Kickoff: ${esc(rlTourTitle(cc, t))}` });
  }
  if (t.res) {
    const N = rkTeams().nights[t.id];
    items.push({ t: t.res.at, sys: t.res.kind === 'agree' || t.res.kind === 'grace' ? `🏁 Result: <b>${esc(RL_ROUNDS[t.res.outcome])}</b>${N && N.tierBefore >= 0 ? ` · ${N.gain >= 0 ? '+' : ''}${N.gain} rank points${N.rankUp ? ` · <b>ranked up to ${esc(rkName(N.tierAfter))}</b>` : N.drop ? ` · dropped to ${esc(rkName(N.tierAfter))}` : ''}` : ''}` : '🏁 Called off · everything is refunded' });
  }
  for (const c of Object.values(S.comments)) if (c && c.rlt === t.id) items.push({ t: c.at, c });
  items.sort((a, b) => a.t - b.t);
  const list = items.slice(-120).map(x => {
    if (!x.c) return `<div class="fxsys"><span>${x.sys}</span><time>${esc(clockStr(x.t))}</time></div>`;
    const c = x.c, re = c.react || {};
    const btn = e => { const n = (re[e] || []).length, on = (re[e] || []).includes(S.me); return `<button class="${n ? '' : 'add'}" data-act="react" data-cid="${esc(c.id)}" data-e="${e}" aria-pressed="${on}" aria-label="React ${e}">${e}${n ? ' <span class="num">' + n + '</span>' : ''}</button>`; };
    return `<div class="cmt ${c.by === S.me ? 'me' : ''}">${avatar(c.by)}<div><div class="meta">${esc(pname(c.by))} · ${ago(c.at)}${c.by === S.me ? ` · <button class="btn ghost sm" style="min-height:24px;padding:0 4px;font-size:12px" data-act="delc" data-cid="${esc(c.id)}">delete</button>` : ''}</div><div class="bub">${esc(c.text)}</div><div class="reacts">${REACTS.map(btn).join('')}</div></div></div>`;
  }).join('');
  return `<div class="box rkthread"><h3>Match thread <span class="muted">· ${esc(rlTourTitle(cc, t))}</span></h3>
    <div class="fxthread">${list || '<p class="note" style="margin:0">Quiet in here. Talk some trash before it starts.</p>'}</div>
    ${P(S.me) && !S.readOnly ? `<form class="fxcompose" id="rkCompose" data-tid="${esc(t.id)}"><input class="inp" name="t" maxlength="600" placeholder="Say something…" autocomplete="off" aria-label="Message"><button class="btn pri" type="submit">Send</button></form>` : ''}</div>`;
}
// live reactions on a tournament, sent to everyone over the same channel as Matchday's
const rkRxBar = t => `<div class="fxreact" role="group" aria-label="React">${RK_REACTS.map(e => `<button type="button" data-act="rk-rx" data-tid="${esc(t.id)}" data-e="${e}" aria-label="React ${e}">${e}</button>`).join('')}</div>`;
let rkRxMine = 0;
function rkReact(tid, e) {
  if (now() - rkRxMine < 350) return; rkRxMine = now();
  fxBurst('rl:' + tid, e, S.me, 2);
  if (S.live && typeof fxRxSend === 'function') fxRxSend({ m: 'rl:' + tid, e, u: S.me });
}

// ---------- every team, by rank ----------
function rkBoardHTML(cc) {
  const list = Object.values(rkTeams().teams).filter(T => T.n > 0).sort((a, b) => (b.tier - a.tier) || (rkDecayed(b, now()) - rkDecayed(a, now())) || (b.n - a.n));
  if (!list.length) return '';
  const mineKey = cc ? rkKeyOf(cc.c) : '';
  return `<div class="box rkboard"><h3>Team ranks</h3><div class="rkbl">${list.slice(0, 12).map((T, i) => {
    const st = rkNow(T), card = rlActive().find(k => rkKeyOf(k.c) === T.key) || rlCards().filter(k => rkKeyOf(k.c) === T.key).pop();
    const inner = `<span class="rkb-n num">${i + 1}</span>${rkEmblem(st.tier, 26)}<span class="rkb-w"><b>${esc(T.lineup.map(pname).join(' / ') + (T.randoms ? ' +' + T.randoms : ''))}</b><small>${esc(rlModeName(T.mode, T.size))} · ${st.placement ? `placement ${st.placed}/${RK.PLACE}` : esc(rkName(st.tier)) + ' ' + st.pts}</small></span><span class="rkb-f">${rkPills(T.outs.slice(-3))}</span>`;
    return card ? `<a class="rkb${T.key === mineKey ? ' me' : ''}" href="#rl-${esc(card.id)}" style="--rk:${rkCol(st.tier)}">${inner}</a>` : `<div class="rkb" style="--rk:${rkCol(st.tier)}">${inner}</div>`;
  }).join('')}</div></div>`;
}

// ---------- bet slip and bounty sheet ----------
function rkSlip(t, kind, pick) {
  if (!guard()) return;
  if (!rkOpenFor(t)) { toast('Bets for this one are closed.'); return; }
  const cc = rlState().C[t.cardId], cx = rkCtx(t), mine = rlIn(cc), prev = rkMyBet(t);
  let k = mine ? 'up' : kind, p = mine && kind !== 'up' ? 3 : pick;
  const room = rkRoom(t) + (prev ? prev.amount : 0);
  if (room < RK.MIN) { toast(stats(S.me).avail < RK.MIN ? "You don't have enough free coins for this one." : "You're at your limit. Nobody puts more than a quarter of their coins on one tournament."); return; }
  const amt0 = prev ? prev.amount : Math.min(room, 100);
  const opt = (kk, i) => { const pr = kk === 'up' ? cx.up[i] : cx.x[i], q = kk === 'up' ? cx.p.slice(i).reduce((a, b) => a + b, 0) : cx.p[i]; return `<button type="button" role="radio" class="rkopt${kk === k && i === p ? ' on' : ''}" data-k="${kk}" data-p="${i}" ${mine && kk !== 'up' ? 'disabled' : ''} aria-checked="${kk === k && i === p}"><span>${esc(kk === 'up' ? RK_UPS[i] : RL_SHORT[i])}</span><b class="num">${pr.toFixed(2)}×</b><small class="num">${Math.round(q * 100)}%</small></button>`; };
  const body = `<div class="rkslip">
    <div class="rksl-h">${vinnieSVG('smug', 54)}<div><b>${esc(rlLineupName(cc.c))}</b><span>${esc(rlTourTitle(cc, t))} · closes in ${esc(until(t.startsAt - RL.CLOSE))}</span></div></div>
    ${mine ? '' : `<small class="rksl-k">Exactly where they go out</small><div class="rkgrid" role="radiogroup">${[0, 1, 2, 3, 4, 5].map(i => opt('x', i)).join('')}</div>`}
    <small class="rksl-k">${mine ? 'Back yourselves to go this far or further' : 'Or: this far or further'}</small><div class="rkgrid up" role="radiogroup">${[1, 2, 3, 4, 5].map(i => opt('up', i)).join('')}</div>
    ${prev ? `<p class="fxsl-note">You already have ${fmtC(prev.amount)} on ${esc(rkBetLabel(prev))}. Betting again replaces it.</p>` : ''}
    <label class="fxsl-amt"><span>Coins</span><input id="rkAmt" type="number" inputmode="numeric" min="${RK.MIN}" max="${room}" step="5" value="${amt0}"></label>
    <div class="fxsl-q">${[25, 50, 100, 250].filter(x => x <= room).map(x => `<button type="button" class="tchip" data-q="${x}">${x}</button>`).join('')}<button type="button" class="tchip" data-q="${room}">Max ${fmtC(room)}</button></div>
    <div class="fxsl-pay"><div><small>If it lands</small><b class="num up" id="rkProfit"></b></div><div><small>You get back</small><b class="num" id="rkBack"></b></div><div><small>How often</small><b class="num" id="rkPr"></b></div></div>
    <p class="fxfine">${cx.rule === 'double' ? '<b>Double night:</b> your winnings are doubled. ' : ''}Max on this tournament: <b class="num">${fmtC(room)}</b> (a quarter of your coins). It settles when the players' results match. Called off means your coins come back.</p>
    <button type="button" class="btn pri fxsl-go" id="rkGo"></button></div>`;
  sheet('Bet against Vinnie', body, (b, close) => {
    const inp = $('#rkAmt', b), go = $('#rkGo', b);
    const draw = () => {
      const a = Math.floor(+inp.value || 0), o = k === 'up' ? cx.up[p] : cx.x[p], q = k === 'up' ? cx.p.slice(p).reduce((x, y) => x + y, 0) : cx.p[p], ok = a >= RK.MIN && a <= room;
      const prof = Math.round(a * o) - a;
      $('#rkProfit', b).textContent = ok ? '+' + fmtC(prof * (cx.rule === 'double' ? 2 : 1)) : '–';
      $('#rkBack', b).textContent = ok ? fmtC(a + prof * (cx.rule === 'double' ? 2 : 1)) : '–';
      $('#rkPr', b).textContent = Math.round(q * 100) + '%';
      go.textContent = a < RK.MIN ? `The minimum is ${RK.MIN}` : a > room ? `The most you can bet is ${fmtC(room)}` : `Bet ${fmtC(a)} on ${k === 'up' ? RK_UPS[p] : RL_SHORT[p]} at ${o.toFixed(2)}×`;
      go.disabled = !ok;
      for (const q2 of $$('[data-q]', b)) q2.setAttribute('aria-pressed', String(+q2.dataset.q === a));
    };
    b.addEventListener('click', e => {
      const ob = e.target.closest('.rkopt'); if (ob && !ob.disabled) { k = ob.dataset.k; p = +ob.dataset.p; for (const x of $$('.rkopt', b)) { const on = x === ob; x.classList.toggle('on', on); x.setAttribute('aria-checked', String(on)); } draw(); }
      const q = e.target.closest('[data-q]'); if (q) { inp.value = q.dataset.q; draw(); }
    });
    inp.oninput = draw;
    go.onclick = async () => {
      const a = Math.floor(+inp.value || 0); go.disabled = true;
      try {
        const r = await act.rkBet(t, k, p, a); close();
        toast(`You're on ${k === 'up' ? RK_UP[p] : RL_ROUNDS[p]}: ${fmtC(a)} at ${r.odds.toFixed(2)}×. Vinnie is ${r.odds >= 5 ? 'sweating' : 'unbothered'}.`);
        if (SB.confetti && r.odds >= 8) SB.confetti({ n: 60 });
        if (typeof vPop === 'function') vPop(r.odds >= 5 ? 'sweaty' : 'smug', r.odds >= 5 ? `${r.odds.toFixed(2)}× on ${k === 'up' ? RK_UPS[p] : RL_SHORT[p]}? Bold. I respect it. I also hate it.` : `Thanks for the ${fmtC(a)}. I'll keep it warm.`, { ms: 4500 });
      } catch (err) { go.disabled = false; }
    };
    draw();
  });
}
function rkBountySheet(t) {
  if (!guard()) return;
  if (!rkOpenFor(t)) { toast('Bounties for this one are closed.'); return; }
  const cc = rlState().C[t.cardId], cx = rkCtx(t), prev = rkMyBounty(t);
  let tg = prev ? prev.target : 3;
  const free = Math.floor(stats(S.me).avail) + (prev ? prev.amount : 0);
  if (free < RK.MIN) { toast("You don't have enough free coins for a bounty."); return; }
  const body = `<div class="rkslip"><div class="rksl-h">${rlFaces(cc.c, 'sm')}<div><b>${esc(rlLineupName(cc.c))}</b><span>${esc(rlTourTitle(cc, t))}</span></div></div>
    <small class="rksl-k">They get it if they…</small><div class="rkgrid up" role="radiogroup">${[1, 2, 3, 4, 5].map(i => `<button type="button" role="radio" class="rkopt${i === tg ? ' on' : ''}" data-t="${i}" aria-checked="${i === tg}"><span>${esc(RK_UPS[i])}</span><small class="num">${Math.round(cx.p.slice(i).reduce((a, b) => a + b, 0) * 100)}% of nights</small></button>`).join('')}</div>
    <label class="fxsl-amt"><span>Coins</span><input id="rkBAmt" type="number" inputmode="numeric" min="${RK.MIN}" max="${free}" step="5" value="${prev ? prev.amount : Math.min(50, free)}"></label>
    <p class="fxfine">If they make it, the ${cc.c.lineup.length} players split it. If they don't, or the night is called off, you get it back.</p>
    <button type="button" class="btn pri fxsl-go" id="rkBGo">Put it up</button></div>`;
  sheet(prev ? 'Change your bounty' : 'Put up a bounty', body, (b, close) => {
    b.addEventListener('click', e => { const ob = e.target.closest('.rkopt[data-t]'); if (ob) { tg = +ob.dataset.t; for (const x of $$('.rkopt', b)) { x.classList.toggle('on', x === ob); x.setAttribute('aria-checked', String(x === ob)); } } });
    $('#rkBGo', b).onclick = async () => {
      const a = Math.floor(+$('#rkBAmt', b).value || 0);
      try { await act.rkBounty(t, tg, a); close(); toast(`${fmtC(a)} up for: ${RK_UP[tg]}. Go get it, ${rlLineupName(cc.c, 3)}.`); } catch (e) { /* toast already shown */ }
    };
  });
}
function rkHow() {
  const rows = RK_TIERS.map((r, i) => `<tr><td>${rkEmblem(i, 20)} ${esc(r.n)}</td><td class="num">${RK.FEE[i]}</td><td>${rkPar(i)} ${rkPar(i) === 1 ? 'match' : 'matches'}</td><td class="num">${RK.PAY[i]}</td><td class="num">${i ? '+' + Math.round((RK.CALL[i] - 1) * 100) + '%' : '–'}</td></tr>`).join('');
  sheet('How Rocket League ranks work', `<div class="rkhow">
    <p>A <b>team</b> is the same players in the same mode. Its record and rank stay with those players, even after a jackpot is won and you run it back.</p>
    <h4>Points</h4><ul><li><b>+${RK.WIN}</b> for every match won, minus the rank's entry fee each night.</li><li><b>${RK.UP}</b> points ranks the team up. At <b>${RK.PROMO}+</b> the next night is a promo night, and Vinnie puts up ${RK.PROMO_BOUNTY} for making par.</li><li>Below 0 is a demotion night. Still below 0 after the next one drops a rank, unless the team's one shield a month saves it.</li><li>A new team plays ${RK.PLACE} placement nights first. A week without playing costs ${RK.DECAY} points. Winning a tournament jumps straight to a promo night.</li></ul>
    <h4>Multipliers on points (up to ×${RK.CAP})</h4><ul><li>🔥 Hot streak: nights in a row at par go ×1.25, ×1.5, then ×2.</li><li>💥 Once a team has ${RK.ODDS_N} nights, matches won past its usual round count double.</li><li>🏆 Friday Main Event ×2 (and Vinnie adds ${RK.SEED} to the jackpot). ⚡ Ranked rush ×1.5.</li></ul>
    <table class="rktbl"><thead><tr><th>Rank</th><th>Fee</th><th>Par</th><th>Monday pay</th><th>Right calls</th></tr></thead><tbody>${rows}</tbody></table>
    <h4>Coins</h4><ul><li><b>Monday pay</b> for each player, if the team played that week. ×1.5 if it made par 3+ nights.</li><li><b>Rank-up bonus:</b> ${RK.RANKUP} × the new rank's number (Silver 1 … Grand Champ 6), doubled if it comes within 7 days of the last one.</li><li><b>Right jackpot calls</b> get Vinnie's bonus on top (not on Win it all), bigger for higher ranks.</li></ul>
    <h4>Vinnie's prices</h4><ul><li>Anyone can bet against Vinnie on a tournament: an exact round, or "this far or further". Players can only back themselves to go further.</li><li>After a team's ${RK.ODDS_N}th night, prices come from its own record. Each night without the semis adds ×1.1 to semis-and-up (max ×${RK.DMAX}). One round a night gets Vinnie's boost (+25%).</li><li>Rule of the night: normal, Double night, Underdog night, Vinnie's all-in, or Ranked rush.</li></ul></div>`);
}
async function rkShareStory(tid) {
  const t = S.rl_tourneys[tid], N = rkTeams().nights[tid], cc = t && rlState().C[t.cardId]; if (!N || !cc) return;
  const T = rkTeam(cc), f = rkForm(T);
  const title = N.rankUp ? 'PROMOTED' : N.placedNow ? 'PLACED' : N.record === 'best' ? 'NEW BEST' : 'BIG NIGHT';
  const sub = N.rankUp || N.placedNow ? `${rkName(N.tierAfter)} · ${rlLineupName(cc.c, 3)}` : `${RL_ROUNDS[N.o]} · ${rlLineupName(cc.c, 3)}`;
  const d = { kicker: 'ROCKET LEAGUE · ' + rlCardMode(cc.c).toUpperCase(), tier: N.tierAfter, color: rkCol(N.tierAfter), title, sub,
    rows: [{ k: 'Tonight', v: RL_SHORT[N.o] }, { k: 'Rank points', v: N.tierBefore >= 0 ? (N.gain >= 0 ? '+' : '') + N.gain : 'placement', c: N.gain >= 0 ? '#5ff0b0' : '#ff7b9c' }, { k: 'Best ever', v: RL_SHORT[f.best] }],
    vinnie: vinnieSVG('crying', 200), quote: N.rankUp ? `${rkName(N.tierAfter)}? I'm paying everyone ${RK.RANKUP * N.tierAfter * (N.fast ? 2 : 1)}. Who approved this.` : 'Fine. That was good. Never again, please.',
    cta: 'Bet the next one with us.', url: SITE.replace(/^https?:\/\//, '').replace(/\/$/, '') };
  try { const blob = await SB.rlStory(d); await downloads.save({ filename: 'rocket-league-' + title.toLowerCase().replace(/\s+/g, '-') + '.png', data: blob }); toast(matchMedia('(pointer: coarse)').matches ? 'Pick Instagram, then Stories.' : 'Saved. Post it to your story from your phone.'); }
  catch (e) { toast("Couldn't make the picture. Try again."); }
}
// celebrate a rank-up or a record night once per device, the first time you see it
function rkCelebrate(cc) {
  const info = cc.last; if (!info || !info.played) return;
  const N = rkTeams().nights[info.id]; if (!N || !rkOnAt(N.at) || !(N.rankUp || N.record || N.placedNow) || now() - N.at > 3 * DAY) return; // nights from before the launch paid nothing, so no party
  const k = 'rkcel:' + info.id; if (ls.get(k, 0)) return; ls.set(k, now());
  if (SB.confetti) SB.confetti({ n: N.rankUp ? 140 : 80 });
  if (typeof vPop === 'function') vPop('crying', N.rankUp ? `${rlLineupName(cc.c, 3)} ranked up to ${rkName(N.tierAfter)}. That's ${RK.RANKUP * N.tierAfter * (N.fast ? 2 : 1)} coins each out of my vault.` : N.placedNow ? `Placed in ${rkName(N.tierAfter)}. Let's see you keep it.` : `New record: ${RL_ROUNDS[N.o]}. I felt that one.`, { force: true, ms: 6000 });
}

// ---------- Update 3.1's what's-new card: the only update card new players get ----------
function rkNews() {
  if (document.querySelector('.news.u31')) return;
  document.querySelectorAll('.news').forEach(x => x.remove());
  const missedU3 = !prefSeen('news:u3');
  const n = document.createElement('div');
  n.className = 'news u31'; n.setAttribute('role', 'dialog'); n.setAttribute('aria-label', "What's new in Update 3.1");
  n.innerHTML = `<button type="button" class="x sm" data-n="x" aria-label="Close">×</button><span class="news-k">Update 3.1 · Rocket League Ranked</span>
    <div class="u3-top">${vinnieSVG('sweaty', 76)}<h3>${rkEmblem(3, 22)} Your Rocket League teams have ranks now</h3></div>
    <p>Every team climbs from <b>Bronze to Grand Champ</b>. Each match you win earns points, every rank pays every Monday, and the better your record, the bigger the bonus Vinnie pays on right calls.</p>
    <ul class="news-list"><li>🏦 <b>Bet against Vinnie</b> on any tournament, priced from your team's own record</li><li>🎲 A <b>rule of the night</b>, and a Friday Main Event</li><li>🎯 <b>Bounties</b> from friends for going deep, plus streak and drought multipliers</li><li>💬 A match thread and live reactions for every tournament</li><li>🔁 Set one up before this update? Everyone in the lineup can switch it to ranked</li>${missedU3 ? '<li>⚽ Also new: <b>Matchday</b>. Bet on the Premier League and Champions League against the bank</li>' : ''}</ul>
    <div class="news-acts"><button type="button" class="btn pri sm" data-n="go">See the teams</button><button type="button" class="btn sm" data-n="more">How ranks work</button><button type="button" class="btn sm ghost" data-n="ok">Got it</button></div>`;
  document.body.appendChild(n);
  requestAnimationFrame(() => n.classList.add('in'));
  // the newest card counts as seen once it's closed, and it retires every older update card
  const close = () => { const ks = ['news:u31', 'news:u3', 'news:u21', 'news:u2'].filter(k => !prefSeen(k)); if (ks.length) markSeen(ks); n.classList.remove('in'); n.classList.add('out'); setTimeout(() => { n.remove(); schedule(); }, 300); };
  n.addEventListener('click', e => {
    const b = e.target.closest('[data-n]'); if (!b) return;
    if (b.dataset.n === 'go') { close(); const cc = rlActive().find(k => rlIn(k)) || rlActive()[0]; location.hash = cc ? 'rl-' + cc.id : 'markets'; }
    else if (b.dataset.n === 'more') { close(); rkHow(); }
    else close();
  });
}

// ---------- clicks ----------
document.addEventListener('click', async e => {
  const a = e.target.closest('[data-act^="rk-"]'); if (!a) return;
  const t = a.dataset.tid ? S.rl_tourneys[a.dataset.tid] : null;
  try {
    switch (a.dataset.act) {
      case 'rk-bet': if (t) rkSlip(t, a.dataset.k, +a.dataset.p); break;
      case 'rk-unbet': if (t && guard()) { await act.rkUnbet(t); toast('Bet taken back.'); } break;
      case 'rk-bounty': if (t) rkBountySheet(t); break;
      case 'rk-unbounty': if (t && guard()) { await act.rkUnbounty(t); toast('Bounty taken back.'); } break;
      case 'rk-how': rkHow(); break;
      case 'rk-story': rkShareStory(a.dataset.tid); break;
      case 'rk-rx': if (t) rkReact(t.id, a.dataset.e); break;
      case 'rk-news': rkNews(); break;
      case 'rk-optin': if (t && guard()) { const r = await act.rkRankVote(t, a.dataset.v === '1'); if (r && r.ranked) { toast("It's ranked. Bets against Vinnie are open."); if (SB.confetti) SB.confetti({ n: 60 }); } else if (a.dataset.v === '1') toast('Your yes is in. Waiting on the rest of the lineup.'); } break;
    }
  } catch (err) { /* the action already said what went wrong */ }
});
document.addEventListener('submit', async e => {
  const f = e.target.closest('#rkCompose'); if (!f) return;
  e.preventDefault();
  const t = S.rl_tourneys[f.dataset.tid], inp = f.querySelector('input'), text = inp.value.trim();
  if (!t || !text || !guard()) return;
  inp.value = '';
  try { await act.rkSay(t, text); } catch (err) { inp.value = text; }
});

// ---------- Update 2.1: the screens for pools (global bets everyone joins) ----------
// The odds bar, the join panel, the live feed, settling, cards, live toasts, upset alerts and the what's-new popup.
const PBW = new Map();           // the bar widths each bar last showed, so it can slide from there to the new split
let PT = null;                   // the join panel: { mid, side, amt, note }
const ptrunc = (s, n) => (s || '').length > n ? s.slice(0, n - 1) + '…' : (s || '');
const POOL_GLOBE = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>';

function poolSides(m) {
  const p = pool(m);
  return sideKeys(m).map(k => ({ k, label: sideLabel(m, k), color: sideColor(m, k), amt: p.sides[k] || 0, share: p.total ? (p.sides[k] || 0) / p.total : 0, who: p.rows.filter(r => r.side === k) }));
}
// what one coin on this side pays back if it wins (the pot divided by the side's money)
const paysX = (m, k) => { const p = pool(m), a = p.sides[k] || 0; return a && p.live ? p.total / a : null; };
const xStr = x => x == null ? '' : (x >= 10 ? Math.round(x) : x >= 3 ? x.toFixed(1) : x.toFixed(2)) + '×';
const otherSide = m => { const p = pool(m); return sideKeys(m).find(k => k !== p.cside) || sideKeys(m)[0]; };

// ---------- the bar ----------
function poolBarHTML(m, size = 'lg') {
  const p = pool(m), ss = poolSides(m), r = result(m), key = size + ':' + m.id;
  const waiting = (!p.live && !poolDead(m)) || (p.hosted && !p.total && !m.declined);
  const to = waiting || !p.total ? ss.map(() => 100 / ss.length) : ss.map(s => s.share * 100);
  const from = PBW.get(key) || (size === 'sm' ? to : ss.map(() => 100 / ss.length));
  const segs = ss.map((s, i) => {
    const ghost = waiting && s.k !== p.cside, w = to[i];
    const cls = 'pb-seg' + (ghost ? ' ghost' : '') + (r && r !== 'void' ? (r === s.k ? ' won' : ' lost') : '');
    const lab = size === 'sm' ? '' : ghost ? `<span class="pb-in">${p.hosted ? esc(ptrunc(s.label, 12)) + '?' : ss.length > 2 ? '?' : 'Take ' + esc(s.label) + '?'}</span>`
      : w >= (size === 'lg' ? 15 : 22) ? `<span class="pb-in"><b>${esc(ptrunc(s.label, size === 'lg' ? 16 : 10))}</b>${waiting ? '' : `<span class="num">${Math.round(w)}%</span>`}</span>` : '';
    return `<i class="${cls}" data-s="${esc(s.k)}" data-w="${w.toFixed(2)}" style="--c:${s.color};width:${from[i]}%">${lab}</i>`;
  }).join('');
  return `<div class="pbar ${size}${waiting ? ' waiting' : ''}${ss.length > 2 ? ' multi' : ''}" data-pk="${esc(key)}"><div class="pb-track">${segs}</div></div>`;
}
// slide every freshly drawn bar from where it was to the new split, and flash the side that grew
function poolBarsGo(root = document) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  for (const el of $$('.pbar[data-pk]:not([data-go])', root)) {
    el.dataset.go = '1';
    const segs = $$('.pb-seg', el), to = segs.map(s => +s.dataset.w), key = el.dataset.pk, prev = PBW.get(key);
    PBW.set(key, to);
    const grew = prev && prev.length === to.length ? segs.filter((s, i) => to[i] > prev[i] + 0.4) : [];
    const go = () => { segs.forEach((s, i) => { s.style.width = to[i] + '%'; }); for (const s of grew) { s.classList.remove('pulse'); void s.offsetWidth; s.classList.add('pulse'); } };
    if (still) go(); else requestAnimationFrame(() => requestAnimationFrame(go));
  }
}
function poolLegendHTML(m) {
  const p = pool(m), r = result(m);
  return `<div class="pb-leg${sideKeys(m).length > 2 ? ' multi' : ''}">${poolSides(m).map(s => {
    const x = paysX(m, s.k), more = s.who.length - 5;
    const faces = s.who.slice(0, 5).map(w => avatar(w.member, 'sm')).join('') + (more > 0 ? `<span class="more num">+${more}</span>` : '');
    return `<div class="pl${r === s.k ? ' won' : ''}" style="--c:${s.color}"><div class="pl-top"><i></i><b>${esc(s.label)}</b>${r === s.k ? '<span class="pl-ck">✓</span>' : ''}${p.live && p.total ? `<span class="num pl-pct"><span data-count="${Math.round(s.share * 100)}" data-key="pp-${esc(m.id)}-${esc(s.k)}">${Math.round(s.share * 100)}</span>%</span>` : ''}</div>
      <div class="pl-sub"><span class="num">${fmtC(s.amt)} coins</span>${x && !r ? `<span class="pl-x num" title="What each coin on this side pays back if it wins">pays ${xStr(x)}</span>` : ''}</div>
      <div class="pl-faces">${faces || '<span class="muted">Nobody yet</span>'}</div></div>`;
  }).join('')}</div>`;
}
function poolTopHTML(m) {
  const p = pool(m), open = bettingOpen(m), r = result(m), pn = r ? poolNet(m) : null;
  const close = m.declined ? 'Called off' : poolDead(m) ? (m.hosted ? 'Nobody accepted in time' : 'Nobody took the other side') : awaitingAccept(m) ? 'Waiting for someone to accept the terms' : open ? (p.closeAt < Infinity ? `Betting closes in <b class="cd num" data-until="${p.closeAt}">${until(p.closeAt)}</b>` : 'Betting is open')
    : r ? (pn && pn.refund ? 'Everyone got their coins back' : `Settled <b>${esc(resLabel(m, r))}</b>`) : 'Betting is closed';
  return `<div class="ptop"><div class="ppot"><small>Pot</small><b class="num"><span data-count="${p.total}" data-key="pot-${esc(m.id)}">${fmtC(p.total)}</span></b><small>${p.rows.length} ${p.rows.length === 1 ? 'person' : 'people'} in</small></div><div class="pclose">${open ? '<span class="pulse"></span>' : ''}${close}</div></div>${poolBarHTML(m, 'lg')}${poolLegendHTML(m)}`;
}

// ---------- banners above the bar ----------
function poolPendHTML(m) {
  const p = pool(m), me = S.me, out = [], cr = p.by[m.createdBy], cn = esc(pname(m.createdBy));
  const quiet = 'style="background:var(--panel);border-color:var(--line)"';
  if (m.declined) return `<div class="pend" ${quiet}><h3>Called off</h3><div class="note">${cn} called this off before anyone bet against them. Nobody lost anything.</div></div>`;
  if (poolDead(m)) return m.hosted && m.accepted ? `<div class="pend" ${quiet}><h3>Nobody bet</h3><div class="note">Betting closed before anyone put coins in, so it's off.</div></div>` : m.hosted ? `<div class="pend" ${quiet}><h3>Nobody accepted in time</h3><div class="note">Betting closed before anyone accepted the terms, so it's off.</div></div>` : `<div class="pend" ${quiet}><h3>Nobody took the other side</h3><div class="note">Betting closed before anyone bet against ${cn}, so it's off and the coins went back.</div></div>`;
  if (awaitingAccept(m)) {
    const note = m.note ? `<div class="note">“${esc(m.note)}”</div>` : '';
    const when = `<div class="diff"><span>Settles <b>${esc(settleStr(m))}</b></span><span>Betting closes <b>${esc(dayStr(p.closeAt))}</b></span></div>`;
    out.push(m.createdBy === me
      ? `<div class="pend"><h3>Waiting for someone to accept</h3><div class="note">You posted this without a bet. Once someone accepts the terms, anyone can bet on any side, you included.</div>${note}${when}${S.readOnly ? '' : `<div class="acts"><button class="btn ghost" data-act="pool-cancel" data-mid="${esc(m.id)}">Call it off</button></div>`}</div>`
      : `<div class="pend"><h3>${cn} posted this without a bet</h3><div class="note">Check the question and how it resolves. If they're fair, accept the terms and betting opens for everyone, on any side. You don't have to bet yourself.</div>${note}${when}${S.readOnly || !P(me) ? '' : `<div class="acts"><button class="btn pri" data-act="pool-accept" data-mid="${esc(m.id)}">Accept the terms</button></div>`}</div>`);
    return out.join('');
  }
  if (!p.live) {
    const os = sideLabel(m, otherSide(m));
    if (!cr) out.push(m.createdBy === me ? `<div class="pend"><h3>Put your coins in to open it</h3><div class="note">Pick your side in the panel. Nobody can join until you're in.</div></div>` : `<div class="pend" ${quiet}><h3>Not open yet</h3><div class="note">Waiting for ${cn} to put their coins in.</div></div>`);
    else if (m.createdBy === me) out.push(`<div class="pend"><h3>Waiting for someone to bet against you</h3><div class="diff"><span>You're on <b>${esc(sideLabel(m, cr.side))}</b> with <b class="num">${fmtC(cr.amount)}</b></span><span>The first person in has to take ${m.type === 'multi' ? 'a different option' : '<b>' + esc(os) + '</b>'}</span></div>${cr.note ? `<div class="note">“${esc(cr.note)}”</div>` : ''}${S.readOnly ? '' : `<div class="acts"><button class="btn ghost" data-act="pool-cancel" data-mid="${esc(m.id)}">Call it off</button></div>`}</div>`);
    else if (bettingOpen(m)) out.push(`<div class="pend"><h3>${cn} put <span class="num">${fmtC(cr.amount)}</span> on <span style="color:${sideColor(m, cr.side)}">${esc(sideLabel(m, cr.side))}</span>. Who's betting against?</h3>${cr.note ? `<div class="note">“${esc(cr.note)}”</div>` : ''}<div class="note">The first person in has to take a different side. Then it's open to everyone.</div>${S.readOnly || !P(me) ? '' : `<div class="acts"><button class="btn pri" data-act="pool-join" data-mid="${esc(m.id)}" data-side="${esc(otherSide(m))}">${m.type === 'multi' ? 'Bet against ' + cn : 'Take ' + esc(os)}</button></div>`}</div>`);
  }
  const pn = result(m) ? poolNet(m) : null;
  if (pn && pn.upset && !pn.refund) out.push(upsetBanner(m, pn));
  if (status(m) === 'disputed') {
    const v = m.votes || {};
    out.push(`<div class="pend disp"><h3>Disputed</h3><div class="diff">${parties(m).map(u => `<span>${esc(pname(u))} says <b>${esc(resLabel(m, v[u].res))}</b></span>`).join('')}</div><div class="note">Talk it out in the thread and change your call below. 48 hours after the first call, the majority decides.</div></div>`);
  }
  return out.join('');
}
function upsetBanner(m, pn) {
  const ws = pool(m).rows.filter(x => x.side === pn.r).map(x => esc(pname(x.member)));
  const names = ws.length > 2 ? ws.slice(0, -1).join(', ') + ' and ' + ws[ws.length - 1] : ws.join(' and ');
  return `<div class="pend upset"><span class="upk">🐺 Upset</span><h3>Only <span class="num">${Math.round(pn.share * 100)}%</span> of the money was on ${esc(resLabel(m, pn.r))}, and it won.</h3><div class="note">${names} took <b class="num">${fmtC(pn.L)}</b> coins off the crowd.</div><div class="acts"><button class="btn" data-act="pool-share" data-mid="${esc(m.id)}">Share the story</button></div></div>`;
}

// ---------- the join panel ----------
function poolTicketDefaults(m, side) {
  const p = pool(m), mine = p.by[S.me], ks = sideKeys(m), firstIn = !p.hosted && !p.live && S.me !== m.createdBy;
  let s = mine ? mine.side : side;
  if (!s || !ks.includes(s) || (firstIn && s === p.cside)) s = ks.find(k => !firstIn || k !== p.cside) || ks[0];
  return { mid: m.id, side: s, amt: Math.max(POOL_MIN, Math.min(50, poolCap(m))), note: '' };
}
function poolMineHTML(m) {
  const p = pool(m), mine = p.by[S.me]; if (!mine) return '';
  const r = result(m), pn = r ? poolNet(m) : null, net = pn ? pn.net[S.me] || 0 : 0, lab = esc(sideLabel(m, mine.side));
  const tail = pn ? (pn.refund ? 'Refunded' : net >= 0 ? `Won <b class="up num">+${fmtC(net)}</b>` : `Lost <b class="dn num">${sgn(net)}</b>`)
    : p.live ? `If ${lab} wins: <b class="up num">+${fmtC(poolPreview(m, mine.side, 0))}</b>` : 'Waiting for someone to bet against you';
  return `<div class="pmine" style="--c:${sideColor(m, mine.side)}"><span class="pm-s">You're on <b>${lab}</b></span><b class="num pm-a">${fmtC(mine.amount)}</b><small>${tail}</small></div>`;
}
function poolTicketHTML(m) {
  if (S.readOnly || !P(S.me) || poolDead(m) || awaitingAccept(m)) return '';
  const p = pool(m), mine = p.by[S.me], r = result(m);
  if (!bettingOpen(m)) {
    if (mine) return `<div class="box"><h3>Your bet</h3>${poolMineHTML(m)}${r ? '' : '<p class="note" style="margin:10px 0 0">Betting is closed. Now it just has to settle.</p>'}</div>`;
    return r ? '' : `<div class="box"><h3>Betting's closed</h3><p class="note" style="margin:0">You can still watch it play out and talk trash.</p></div>`;
  }
  if (!p.hosted && !p.by[m.createdBy] && S.me !== m.createdBy) return '';
  if (!PT || PT.mid !== m.id) PT = poolTicketDefaults(m);
  if (mine) PT.side = mine.side;
  const cap = poolCap(m), firstIn = !p.hosted && !p.live && S.me !== m.createdBy;
  const head = mine ? 'Add to your bet' : m.createdBy === S.me && !p.by[S.me] && !p.hosted ? 'Open it with your coins' : firstIn ? 'Bet against ' + esc(pname(m.createdBy)) : 'Join the pool';
  const sides = mine ? '' : `<div class="pside${sideKeys(m).length > 2 ? ' multi' : ''}" role="group" aria-label="Pick your side">${sideKeys(m).map(k => {
    const dis = firstIn && k === p.cside, x = paysX(m, k);
    return `<button type="button" data-ps="${esc(k)}" aria-pressed="${PT.side === k}"${dis ? ' disabled' : ''} style="--c:${sideColor(m, k)}"><b>${esc(sideLabel(m, k))}</b><small>${dis ? 'taken by ' + esc(pname(m.createdBy)) : x ? 'pays ' + xStr(x) : p.sides[k] ? fmtC(p.sides[k]) + ' in' : 'empty so far'}</small></button>`;
  }).join('')}</div>`;
  if (cap < POOL_MIN) return `<div class="box pjoin"><h3>${head}</h3>${poolMineHTML(m)}<p class="note" style="margin:${mine ? '10px' : '0'} 0 0">${mine ? "You're at your limit on this one. Nobody can put more than a quarter of their coins on one bet." : `You need at least ${POOL_MIN} free coins to join, and nobody can put more than a quarter of their coins on one bet.`}</p></div>`;
  const quick = [10, 25, 50, 100, 250].filter(n => n < cap).map(n => `<button type="button" data-pa="${n}">${n}</button>`).join('') + `<button type="button" data-pa="max">Max ${fmtC(cap)}</button>`;
  const prevBar = `<div class="pbar sm pprevbar"><div class="pb-track">${sideKeys(m).map(k => `<i class="pb-seg" data-s="${esc(k)}" style="--c:${sideColor(m, k)};width:${(p.total ? (p.sides[k] || 0) / p.total : 1 / sideKeys(m).length) * 100}%"></i>`).join('')}</div></div>`;
  return `<div class="box pjoin" data-mid="${esc(m.id)}"><h3>${head}</h3>${poolMineHTML(m)}${sides}
    <div class="fld"><label for="pAmt">Coins</label><div class="pamt"><input id="pAmt" class="inp num" inputmode="numeric" autocomplete="off" value="${PT.amt}"><div class="quick">${quick}</div></div></div>
    <div class="fld"><label for="pNote">Trash talk <span class="muted">(optional, shows next to your bet)</span></label><input id="pNote" class="inp" maxlength="80" autocomplete="off" placeholder="${esc(TAUNTS[Math.floor(Math.random() * TAUNTS.length)])}" value="${esc(PT.note)}"></div>
    <div class="pprev">${prevBar}<div id="pPrev"></div></div>
    <button class="btn pri" id="pGo"></button>
    <p class="note" style="margin:8px 0 0">${mine ? 'You can add more until betting closes.' : "Once you're in you can add more, but you can't switch sides or take coins out."} Max ${fmtC(cap)} more here: nobody puts more than a quarter of their coins on one bet.</p></div>`;
}
function syncPoolTicket() {
  const box = $('.pjoin[data-mid]'), m = PT && S.markets[PT.mid];
  if (!box || !m || box.dataset.mid !== m.id) return;
  const p = pool(m), mine = p.by[S.me], cap = poolCap(m), a = Math.floor(PT.amt || 0), side = PT.side, lab = sideLabel(m, side);
  const ok = a >= POOL_MIN && a <= cap, add = ok ? a : 0, tot = p.total + add;
  const before = p.total ? (p.sides[side] || 0) / p.total : 0, after = tot ? ((p.sides[side] || 0) + add) / tot : 0;
  $$('.pprevbar .pb-seg', box).forEach(el => { const k = el.dataset.s; el.style.width = (tot ? ((p.sides[k] || 0) + (k === side ? add : 0)) / tot : 1 / sideKeys(m).length) * 100 + '%'; el.classList.toggle('me', k === side); });
  const pv = $('#pPrev');
  if (pv) pv.innerHTML = ok ? `<div><span>If ${esc(lab)} wins</span><b class="num up">+${fmtC(poolPreview(m, side, a))}</b></div><div><span>If it doesn't</span><b class="num dn">−${fmtC((mine ? mine.amount : 0) + a)}</b></div><div><span>${esc(lab)}'s share of the money</span><b class="num">${Math.round(before * 100)}% → ${Math.round(after * 100)}%</b></div>`
    : `<p class="note" style="margin:0">${a < POOL_MIN ? `The minimum is ${POOL_MIN} coins.` : `That's over your limit. Max ${fmtC(cap)} more here.`}</p>`;
  const go = $('#pGo');
  if (go) { go.disabled = !ok; go.textContent = ok ? `${mine ? 'Add' : 'Put'} ${fmtC(a)} on ${lab}` : mine ? 'Add more' : 'Put coins in'; go.style.setProperty('--c', sideColor(m, side)); }
}
async function poolGo(m) {
  if (!guard() || !PT) return;
  const p = pool(m), mine = p.by[S.me], a = Math.floor(PT.amt || 0), side = PT.side, firstIn = !p.live && S.me !== m.createdBy, note = (PT.note || '').trim();
  const doIt = async () => {
    const b = $('#pGo'); if (b) b.disabled = true;
    try {
      await act.stake(m, side, a, note);
      PT = { ...PT, note: '' };
      if (firstIn) { stamp("It's on!", '#ffc43d'); toast("You're in. Now anyone can join either side."); }
      else stamp(mine ? 'Doubled down' : "You're in!", '#3d6bff');
      const k = 'lg:' + m.id; PBW.set(k, PBW.get(k));
    } catch (e) { /* toast shown */ } finally { const el = $('#dTicket'); if (el) delete el.dataset.sig; schedule(); }
  };
  if (mine) return doIt();
  confirmSheet(`Put ${fmtC(a)} on ${sideLabel(m, side)}?`, "Once you're in you can add more, but you can't switch sides or take coins back out.", `Put ${fmtC(a)} on ${sideLabel(m, side)}`, doIt);
}
document.addEventListener('click', e => {
  const b = e.target.closest('.pjoin[data-mid] button'); if (!b || !PT) return;
  const m = S.markets[PT.mid]; if (!m || b.closest('.pjoin').dataset.mid !== m.id) return;
  if (b.dataset.ps) { PT.side = b.dataset.ps; $$('.pjoin [data-ps]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.ps === PT.side))); syncPoolTicket(); }
  else if (b.dataset.pa) { PT.amt = b.dataset.pa === 'max' ? poolCap(m) : +b.dataset.pa; const i = $('#pAmt'); if (i) i.value = PT.amt; syncPoolTicket(); }
  else if (b.id === 'pGo') poolGo(m);
});
document.addEventListener('input', e => {
  if (!PT) return;
  if (e.target.id === 'pAmt') { PT.amt = clamp(Math.floor(+e.target.value.replace(/\D/g, '') || 0), 0, 1e7); syncPoolTicket(); }
  else if (e.target.id === 'pNote') PT.note = e.target.value.slice(0, 80);
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.target.id === 'pAmt' || e.target.id === 'pNote') && PT) { e.preventDefault(); const b = $('#pGo'), m = S.markets[PT.mid]; if (b && !b.disabled && m) poolGo(m); } });
// buttons elsewhere: join (with a side), call it off, share
document.addEventListener('click', async e => {
  const a = e.target.closest('[data-act^="pool-"]'); if (!a) return;
  const m = S.markets[a.dataset.mid]; if (!m) return;
  if (a.dataset.act === 'pool-join') {
    if (!P(S.me) || S.readOnly) return;
    PT = poolTicketDefaults(m, a.dataset.side);
    if (route.v === 'market' && route.id === m.id) { const el = $('#dTicket'); if (el) delete el.dataset.sig; renderMarket($('#view')); setTimeout(() => { $('#dTicket')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); $('#pAmt')?.focus({ preventScroll: true }); }, 60); }
    else location.hash = 'm-' + m.id;
  } else if (a.dataset.act === 'pool-cancel') {
    if (guard()) confirmSheet('Call it off?', 'Nobody has bet against you yet, so your coins come straight back.', 'Call it off', () => act.poolCancel(m).catch(() => {}));
  } else if (a.dataset.act === 'pool-accept') {
    if (guard()) confirmSheet('Accept the terms?', `Betting opens for everyone, on any side. You don't have to bet yourself. Read how it resolves first: “${ptrunc(m.criteria || '', 160)}”`, 'Accept the terms', () => act.poolAccept(m).catch(() => {}));
  } else if (a.dataset.act === 'pool-share') poolStory(m);
});

// ---------- settling ----------
function poolSettleHTML(m) {
  const p = pool(m); if (!p.live || m.declined) return '';
  const st = status(m), v = m.votes || {}, party = isParty(m) && !S.readOnly, id = esc(m.id);
  const opts = sideKeys(m).map(k => [k, sideLabel(m, k)]).concat([['void', 'Void']]);
  const btns = party ? `<div class="res">${opts.map(([k, l]) => { const on = v[S.me] && v[S.me].res === k; return `<button class="btn sm ${k === 'y' ? 'yes' : k === 'n' ? 'no' : ''}" data-act="vote" data-mid="${id}" data-res="${esc(k)}" aria-pressed="${!!on}"${on ? ' style="outline:2px solid var(--ink)"' : ''}>${esc(l)}</button>`; }).join('')}</div>` : '';
  const votes = `<div class="votes">${parties(m).map(u => `<div class="vote"><span class="who">${avatar(u, 'sm')}${esc(pname(u))}</span>${v[u] && v[u].res ? `<b>${esc(resLabel(m, v[u].res))}</b>` : '<span class="muted">No call yet</span>'}</div>`).join('')}</div>`;
  if (st === 'settled') {
    const pn = poolNet(m), byMaj = parties(m).some(u => !(v[u] && v[u].res === pn.r));
    const rows = p.rows.slice().sort((a, b) => (pn.net[b.member] || 0) - (pn.net[a.member] || 0)).map(x => { const n = pn.net[x.member] || 0; return `<div class="vote"><span class="who">${avatar(x.member, 'sm')}${esc(pname(x.member))}<small class="pchip" style="--c:${sideColor(m, x.side)}">${esc(ptrunc(sideLabel(m, x.side), 12))} · ${fmtC(x.amount)}</small></span><b class="num ${n > 0 ? 'up' : n < 0 ? 'dn' : ''}">${pn.refund ? '±0' : sgn(n)}</b></div>`; }).join('');
    return `<div class="box"><h3>Final score</h3>${pn.refund ? `<p class="note" style="margin:0 0 10px">${pn.r === 'void' ? 'Called void, so everyone got their coins back.' : `Nobody was on ${esc(resLabel(m, pn.r))}, so everyone got their coins back.`}</p>` : `<p class="note" style="margin:0 0 10px">The ${esc(resLabel(m, pn.r))} side split the other side's <b class="num">${fmtC(pn.L)}</b> coins by how much each put in.${byMaj ? ' The majority decided this one.' : ''}</p>`}<div class="votes">${rows}</div>${party && !byMaj ? `<p class="note" style="margin:10px 0 0">Made a mistake? <button class="btn sm ghost" data-act="unvote" data-mid="${id}">Take back my call</button></p>` : ''}</div>`;
  }
  const ts = parties(m).map(u => v[u] && v[u].res ? v[u].at || 0 : null).filter(x => x != null), maj = ts.length ? Math.min(...ts) + POOL_MAJ : 0;
  const rule = `Everyone in the pool calls it. All the same and it settles. If not, ${maj ? `the majority decides in <b class="cd num" data-until="${maj}">${until(maj)}</b>` : 'the majority decides 48 hours after the first call'}.`;
  if (st === 'open') return party ? `<details class="box"><summary style="cursor:pointer;font-weight:700">Already happened? Settle early</summary><div style="display:grid;gap:12px;margin-top:12px"><p class="note" style="margin:0">${rule} <b>The first call closes betting for everyone.</b></p>${btns}${votes}</div></details>` : '';
  return `<div class="box"><h3>${st === 'disputed' ? 'Change your call?' : st === 'resolving' ? 'Settling' : 'Time to settle'}</h3><p class="note" style="margin:0 0 12px">${rule}</p>${btns}${votes}</div>`;
}

// ---------- who's in: the live feed ----------
function poolFeedHTML(m) {
  const p = pool(m);
  if (!p.feed.length) return `<div class="empty" style="padding:22px">Nobody's in yet.</div>`;
  const sh = (pr, s) => !pr ? 0 : m.type === 'multi' ? pr[s] ?? 0 : s === 'y' ? pr.y ?? 0 : 100 - (pr.y ?? 0);
  const rows = p.feed.map((f, i) => ({ f, i, b: i ? sh(p.hist[i - 1].probs, f.side) : 0, a: sh(p.hist[i].probs, f.side) })).reverse().slice(0, 60);
  return `<div class="pfeed">${rows.map(({ f, i, b, a }) => `<div class="pf${now() - f.at < 8000 ? ' new' : ''}" style="--c:${sideColor(m, f.side)}">${avatar(f.u)}<div class="pf-m"><div><b>${esc(pname(f.u))}</b> ${f.seed ? 'brought a 1v1 bet to' : f.first ? (i === 0 ? 'opened it on' : 'joined') : 'added more to'} <b class="pf-s">${esc(sideLabel(m, f.side))}</b> <span class="num pf-a">+${fmtC(f.a)}</span></div>${f.note ? `<div class="bub">${esc(f.note)}</div>` : ''}</div><div class="pf-r">${i ? `<span class="num pf-odds">${Math.round(b)}% → <b>${Math.round(a)}%</b></span>` : ''}<span class="muted num">${ago(f.at)}</span></div></div>`).join('')}</div>`;
}

// ---------- the short explainer beside a pool ----------
function howPoolHTML(m) {
  const close = pool(m).closeAt;
  return `<details class="howbox"${prefSeen('news:u21') ? '' : ' open'}><summary>${POOL_GLOBE}How this pool works</summary>
    <ul><li>Everyone puts coins on a side. <b>The money on each side is the odds.</b></li><li>${m.hosted ? `${esc(pname(m.createdBy))} posted it without a bet. ${m.accepted ? esc(pname(m.acceptedBy)) + ' accepted the terms, so anyone' : 'Once someone accepts the terms, anyone'} can bet on any side.` : `The first person in has to bet against ${esc(pname(m.createdBy))}. After that, anyone joins any side.`}</li><li>Winners get their coins back plus a share of the losing side, split by how much each put in.</li><li>You can add more, but you can't switch sides or take coins out. Max a quarter of your coins on one bet.</li><li>Betting closes ${close < Infinity ? dayStr(close) + ' at ' + new Date(close).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : 'at the close time'}, or at the first call on the result.</li></ul>
    <button type="button" class="lnk" data-act="guide" data-step="global">See the full guide</button></details>`;
}

// ---------- cards ----------
function poolCardHTML(m, needSet, idx = 0) {
  const p = pool(m), st = status(m), id = esc(m.id), tc = CATS[m.cat] || '#8a94a3', mine = p.by[S.me], open = bettingOpen(m), can = P(S.me) && !S.readOnly;
  const right = needSet.has(m.id) ? '<span class="ymove">Your move</span>' : open && p.live && p.closeAt < Infinity ? `<span class="cd${p.closeAt - now() < DAY ? ' soon' : ''}" data-until="${p.closeAt}">${until(p.closeAt)}</span>` : stChip(m);
  let btns = '';
  if (m.declined) btns = '';
  else if (awaitingAccept(m)) btns = m.createdBy === S.me ? '<div class="note">Waiting for someone to accept the terms</div>' : can ? `<button class="btn pri cpjoin" data-act="pool-accept" data-mid="${id}">Accept the terms to open betting</button>` : '';
  else if (!p.live) btns = m.createdBy === S.me ? '<div class="note">Waiting for someone to bet against you</div>' : open && can && p.by[m.createdBy] ? `<button class="btn pri cpjoin" data-act="pool-join" data-mid="${id}" data-side="${esc(otherSide(m))}">${m.type === 'multi' ? 'Bet against ' + esc(pname(m.createdBy)) : 'Take ' + esc(sideLabel(m, otherSide(m))) + ' against ' + esc(pname(m.createdBy))}</button>` : '';
  else if (open && can) btns = mine ? `<div class="cpmine" style="--c:${sideColor(m, mine.side)}"><span>You're on <b>${esc(ptrunc(sideLabel(m, mine.side), 18))}</b> · <span class="num">${fmtC(mine.amount)}</span></span><button class="btn sm" data-act="pool-join" data-mid="${id}" data-side="${esc(mine.side)}">Add more</button></div>`
    : m.type === 'multi' ? `<button class="btn tradeall" data-act="pool-join" data-mid="${id}">Pick from ${sideKeys(m).length} options<span aria-hidden="true">→</span></button>`
    : `<div class="cbtns">${['y', 'n'].map(k => `<button class="btn ${k === 'y' ? 'solid-yes' : 'solid-no'}" data-act="pool-join" data-mid="${id}" data-side="${k}">Join ${k === 'y' ? 'Yes' : 'No'}${paysX(m, k) ? ` <span class="num">${xStr(paysX(m, k))}</span>` : ''}</button>`).join('')}</div>`;
  const ss = poolSides(m), r = result(m);
  const leg = ss.length > 2 ? `<div class="cpleg multi">${ss.slice().sort((a, b) => b.amt - a.amt).slice(0, 3).map(s => `<span style="--c:${s.color}"><i></i>${esc(ptrunc(s.label, 16))}${r === s.k ? ' ✓' : ''} <b class="num">${p.live && p.total ? Math.round(s.share * 100) + '%' : fmtC(s.amt)}</b></span>`).join('')}</div>`
    : `<div class="cpleg">${ss.map(s => `<span style="--c:${s.color}"><i></i>${esc(s.label)}${r === s.k ? ' ✓' : ''} <b class="num">${p.live && p.total ? Math.round(s.share * 100) + '%' : fmtC(s.amt)}</b></span>`).join('')}</div>`;
  const nC = Math.max(m._cc || 0, (commentIdx()[m.id] || []).length);
  return `<article class="card pcard" data-mid="${id}" style="--tc:${tc};--i:${Math.min(idx, 12)}"><div class="ctop"><span class="cl">${catChip(m.cat)}${scopeChip(m)}</span><span class="cr">${right}</span></div><div class="cbody"><a class="ctitle" href="#m-${id}">${esc(m.title)}</a>${m.desc ? `<p class="cctx">${esc(m.desc)}</p>` : ''}</div><div class="cpool">${poolBarHTML(m, 'md')}${leg}</div>${btns}<div class="cfoot">${vsLine(m)}<span class="num">Pot ${fmtC(p.total)}${nC ? ` · ${nC} 💬` : ''}</span></div></article>`;
}
function poolSpotHTML(m) {
  const p = pool(m), id = esc(m.id), tc = CATS[m.cat] || '#8a94a3', open = bettingOpen(m), can = P(S.me) && !S.readOnly, mine = p.by[S.me];
  const last = p.feed[p.feed.length - 1];
  const btns = open && can && !mine && m.type !== 'multi' ? `<div class="cbtns">${['y', 'n'].map(k => `<button class="btn ${k === 'y' ? 'solid-yes' : 'solid-no'}" data-act="pool-join" data-mid="${id}" data-side="${k}">Join ${k === 'y' ? 'Yes' : 'No'}${paysX(m, k) ? ` <span class="num">pays ${xStr(paysX(m, k))}</span>` : ''}</button>`).join('')}</div>` : open && can ? `<button class="btn tradeall" data-act="pool-join" data-mid="${id}">${mine ? 'Add to your bet' : 'Join the pool'}<span aria-hidden="true">→</span></button>` : '';
  return `<article class="card spot pspot" data-mid="${id}" style="--tc:${tc}"><div class="spl"><div class="ctop"><span class="spk">${FLAME}Spotlight</span>${catChip(m.cat)}${scopeChip(m)}</div><a class="stitle" href="#m-${id}">${esc(m.title)}</a>${m.desc ? `<p class="sctx">${esc(m.desc)}</p>` : ''}<div class="smeta">${vsLine(m)}${last ? `<span>${esc(pname(last.u))} joined ${ago(last.at)}</span>` : ''}${open && p.closeAt < Infinity ? `<span>betting closes in <b class="cd" data-until="${p.closeAt}">${until(p.closeAt)}</b></span>` : ''}</div></div><div class="spr"><div class="ppot sm"><small>Pot</small><b class="num">${fmtC(p.total)}</b></div>${poolBarHTML(m, 'md')}${poolLegendHTML(m)}${btns}</div></article>`;
}
function poolTickHTML(m, head, href) {
  const p = pool(m), r = result(m), st = status(m);
  if (!p.live) return `<a class="tk" href="${href}">${head}<b class="tag new">New pool</b><b class="num">${fmtC(p.total)}</b></a>`;
  const top = poolSides(m).sort((a, b) => b.share - a.share)[0];
  const tail = r ? `<b class="tag win">Settled ${esc(resLabel(m, r))}</b>` : st === 'disputed' ? '<b class="tag hot">Disputed</b>' : st === 'due' || st === 'resolving' ? '<b class="tag soon">Settle it</b>'
    : `<b class="num">${esc(ptrunc(top.label, 16))} ${Math.round(top.share * 100)}%</b><span class="muted num">pot ${fmtC(p.total)}</span>`;
  return `<a class="tk" href="${href}">${head}${tail}</a>`;
}
function poolInboxRow(n) {
  const m = n.m, p = pool(m), cr = p.by[m.createdBy], os = otherSide(m);
  if (m.hosted) return `<div class="inrow pool"><span class="dot"></span><div class="what"><b>${esc(pname(m.createdBy))}</b> posted <b>${esc(m.title)}</b> without a bet. Accept the terms to open betting for everyone.${m.note ? `<div class="note">“${esc(m.note)}”</div>` : ''}</div><div class="acts"><button class="btn sm pri" data-act="pool-accept" data-mid="${esc(m.id)}">Accept the terms</button></div></div>`;
  const what = `<b>${esc(pname(m.createdBy))}</b> put <b class="num">${fmtC(cr ? cr.amount : 0)}</b> on <b>${esc(sideLabel(m, p.cside))}</b> in <b>${esc(m.title)}</b>. Anyone betting against?${cr && cr.note ? `<div class="note">“${esc(cr.note)}”</div>` : ''}`;
  return `<div class="inrow pool"><span class="dot"></span><div class="what">${what}</div><div class="acts"><button class="btn sm pri" data-act="pool-join" data-mid="${esc(m.id)}" data-side="${esc(os)}">${m.type === 'multi' ? 'Bet against' : 'Take ' + esc(sideLabel(m, os))}</button></div></div>`;
}
// the ledger: one row per pool you're in
function poolLedgerRows(u) {
  return stats(u).pools.filter(x => u === S.me || canSee(x.m)).sort((a, b) => (b.stake.at || 0) - (a.stake.at || 0)).map(({ m, stake }) => {
    const pn = poolNet(m), n = pn ? pn.net[u] || 0 : 0, side = sideLabel(m, stake.side);
    const res = !pn ? '<span class="st open">Live</span>' : pn.refund ? '<span class="st">Refunded</span>' : stake.side === pn.r ? '<span class="st open">Won</span>' : '<span class="st disputed">Lost</span>';
    return `<tr><td data-l="Market"><a href="#m-${esc(m.id)}" style="font-weight:700">${esc(m.title)}</a></td><td data-l="Side"><span style="color:${sideColor(m, stake.side)};font-weight:700">${esc(side)}</span></td><td data-l="Against"><span class="muted">The pool</span></td><td data-l="Price" class="r num">${Math.round(poolShare(m, stake.side) * 100)}%</td><td data-l="Contracts" class="r num">–</td><td data-l="Stake"><span class="muted">${fmtC(stake.amount)} coins</span></td><td data-l="Result">${res}</td><td data-l="P&amp;L" class="r num ${n > 0 ? 'up' : n < 0 ? 'dn' : ''}">${pn ? (pn.refund ? '±0' : sgn(n)) : '–'}</td></tr>`;
  }).join('');
}

// ---------- live: toasts when someone joins, and upset alerts ----------
let pwSeen = null;
function poolWatch() {
  if (!S.me || !P(S.me) || (S.live && !S.ready) || loading()) return;
  const cur = new Map();
  for (const m of mlist()) if (isPool(m) && canSee(m)) for (const f of pool(m).feed) cur.set(m.id + '|' + f.u + '|' + f.at + '|' + f.a, { m, f });
  if (!pwSeen) pwSeen = new Set(cur.keys());
  else {
    const fresh = [];
    for (const [k, x] of cur) if (!pwSeen.has(k)) { pwSeen.add(k); if (x.f.u !== S.me && now() - x.f.at < 10 * 60000) fresh.push(x); }
    for (const { m, f } of fresh.slice(-3)) toast('', 'pjt', `${avatar(f.u, 'sm')}<span><b>${esc(pname(f.u))}</b> ${f.first ? 'joined' : 'added to'} <b style="color:${sideColor(m, f.side)}">${esc(ptrunc(sideLabel(m, f.side), 18))}</b> <span class="num">+${fmtC(f.a)}</span> on “${esc(ptrunc(m.title, 40))}”${f.note ? `<br><i>“${esc(f.note)}”</i>` : ''}</span>`);
  }
  // upsets: tell everyone once, the first time they're around after it settles
  const key = 'upset:' + S.me, seen = ls.get(key, null);
  const ups = mlist().filter(m => isPool(m) && canSee(m) && result(m) && (poolNet(m) || {}).upset && !(poolNet(m) || {}).refund);
  if (!seen) { ls.set(key, ups.filter(m => now() - settledAt(m) > 12 * 3600000).map(m => m.id)); return; }
  const fresh = ups.filter(m => !seen.includes(m.id) && now() - settledAt(m) < 3 * DAY);
  if (fresh.length && prefsReady() && guideSeen() && prefSeen('news:u21') && !document.querySelector('.scrim') && !document.querySelector('.news')) { ls.set(key, [...seen, fresh[0].id].slice(-200)); upsetPop(fresh[0]); }
}
function upsetPop(m) {
  const pn = poolNet(m), mine = pool(m).by[S.me], won = mine && mine.side === pn.r;
  const n = document.createElement('div');
  n.className = 'news upsetpop'; n.setAttribute('role', 'dialog'); n.setAttribute('aria-label', 'Upset alert');
  n.innerHTML = `<button type="button" class="x sm" data-n="x" aria-label="Close">×</button><span class="news-k">🐺 Upset alert</span><h3>${esc(m.title)}</h3>
    <p>Only <b>${Math.round(pn.share * 100)}%</b> of the money was on <b>${esc(resLabel(m, pn.r))}</b>, and it won.${won ? ` You went against the crowd and took <b class="num">+${fmtC(pn.net[S.me] || 0)}</b>.` : ` The ${esc(resLabel(m, pn.r))} side took <b class="num">${fmtC(pn.L)}</b> coins off everyone else.`}</p>
    <div class="news-acts"><button type="button" class="btn pri sm" data-n="share">Share the story</button><a class="btn sm ghost" href="#m-${esc(m.id)}" data-n="go">See it</a></div>`;
  document.body.appendChild(n);
  requestAnimationFrame(() => n.classList.add('in'));
  if (won) { stamp('Against the crowd', '#9b51e0'); SB.confetti && SB.confetti({ colors: ['#9b51e0', '#ffd66b', '#3d6bff'] }); }
  const close = () => { n.classList.remove('in'); n.classList.add('out'); setTimeout(() => n.remove(), 300); };
  n.addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (!b) return; if (b.dataset.n === 'share') poolStory(m); close(); });
}
async function poolStory(m) {
  const p = pool(m), r = result(m), pn = r ? poolNet(m) : null;
  if (!p.rows.length) return toast('Nobody is in yet.');
  const rows = p.rows.slice().sort((a, b) => pn ? (pn.net[b.member] || 0) - (pn.net[a.member] || 0) : b.amount - a.amount).slice(0, 6)
    .map(x => ({ name: pname(x.member), initials: initials(pname(x.member)), color: pcolor(x.member), pick: ptrunc(sideLabel(m, x.side), 12), hit: pn && !pn.refund ? x.side === pn.r : undefined, tag: pn ? (pn.refund ? '±0' : sgn(pn.net[x.member] || 0)) : fmtC(x.amount) }));
  const up = pn && pn.upset && !pn.refund;
  const card = SB.rlCard({ kicker: up ? '🐺 Upset alert' : '🌍 Global bet', title: ptrunc(m.title, 60), sub: pn ? (pn.refund ? 'Everyone got their coins back' : `Result: ${resLabel(m, r)} · only ${Math.round(pn.share * 100)}% of the money called it`) : poolSides(m).map(s => `${s.label} ${Math.round(s.share * 100)}%`).join(' · '), jackLabel: 'THE POT', jack: fmtC(p.total), rows, foot: pn ? (up ? 'Against the crowd.' : 'Settled.') : 'Betting is open. Pick a side.' });
  try {
    const blob = await SB.story(null, { card, kicker: up ? 'Nobody saw it coming.' : pn ? 'The results are in.' : 'The pot is growing.', cta: pn ? 'Who called it?' : 'Which side are you on?', url: SITE.replace(/^https?:\/\//, '').replace(/\/$/, '') });
    await downloads.save({ filename: 'global-bet.png', data: blob });
  } catch (e) { toast("Couldn't make the picture. Try again."); }
}

// ---------- the 1v1 → global conversion: what each player brings ----------
function seedOf(m) {
  const o = {};
  for (const t of tradesOf(m.id).filter(t => t.status === 'matched')) {
    if (t.yes) o[t.yes] = { side: 'y', amt: ((o[t.yes] || {}).amt || 0) + t.price * t.qty };
    if (t.no) o[t.no] = { side: 'n', amt: ((o[t.no] || {}).amt || 0) + (100 - t.price) * t.qty };
  }
  return o;
}
function seedLine(m) {
  const s = Object.entries(seedOf(m));
  if (!s.length) return `Neither of you has a bet on it yet, so ${esc(pname(m.createdBy))} opens the pool with the first coins.`;
  return s.map(([u, x]) => `${u === S.me ? 'Your' : esc(pname(u)) + "'s"} ${fmtC(x.amt)} goes on <b>${x.side === 'y' ? 'Yes' : 'No'}</b>`).join(', ') + '.';
}

// ---------- the create form: extra fields for a global bet ----------
function poolFormHTML() {
  return `<div id="nPool" hidden>
    <div class="fld"><span class="lbl">Your bet</span><div class="seg" id="nPMode"><button type="button" data-m="bet" aria-pressed="true">Bet now</button><button type="button" data-m="host" aria-pressed="false">Post without a bet</button></div><p class="fhint" id="nPModeH" style="margin:0"></p></div>
    <div id="nPBet">
    <div class="fld"><span class="lbl">Your side</span><div class="seg" id="nPSide"><button type="button" data-v="y" aria-pressed="true">Yes</button><button type="button" data-v="n" aria-pressed="false">No</button></div><div class="quick" id="nPOut" hidden></div></div>
    <div class="fld"><label for="nPAmt">Your coins <span class="muted">(at least ${POOL_MIN})</span></label><div class="pamt"><input id="nPAmt" class="inp num" inputmode="numeric" autocomplete="off" value="50"><div class="quick" id="nPQ"></div></div></div>
    </div>
    <div class="fld"><span class="lbl">Betting closes</span><div class="quick" id="nPClose"><button type="button" data-c="settle" aria-pressed="true">When it settles</button><button type="button" data-c="1h" aria-pressed="false">1 hour before</button><button type="button" data-c="1d" aria-pressed="false">1 day before</button><button type="button" data-c="custom" aria-pressed="false">Pick a time</button></div><input type="datetime-local" class="inp" id="nPCt" hidden aria-label="Betting closes at"></div>
  </div>`;
}
// returns a reader for the pool fields; call it with the outcome list (or null) when the form is submitted
function wirePoolForm(b, outsEl, onChange = () => {}) {
  const s = { side: 'y', pick: 0, close: 'settle', host: false }, me = stats(S.me), cap = Math.max(0, Math.min(Math.floor(me.bal * POOL_CAP), me.avail));
  const q = b.querySelector('#nPQ'), amt = b.querySelector('#nPAmt');
  q.innerHTML = [10, 25, 50, 100, 250].filter(n => n < cap).map(n => `<button type="button" data-a="${n}">${n}</button>`).join('') + (cap >= POOL_MIN ? `<button type="button" data-a="${cap}">Max ${fmtC(cap)}</button>` : '');
  amt.value = Math.max(POOL_MIN, Math.min(50, cap));
  q.onclick = e => { const t = e.target.closest('[data-a]'); if (t) amt.value = t.dataset.a; };
  b.querySelector('#nPSide').onclick = e => { const t = e.target.closest('[data-v]'); if (!t) return; s.side = t.dataset.v; $$('#nPSide [data-v]', b).forEach(x => x.setAttribute('aria-pressed', String(x === t))); };
  const outBtns = () => {
    const rows = [...outsEl.children]; if (s.pick >= rows.length) s.pick = 0;
    b.querySelector('#nPOut').innerHTML = rows.map((r, i) => `<button type="button" data-o="${i}" aria-pressed="${i === s.pick}" style="--c:${OCOLORS[i % OCOLORS.length]}">${esc(r.children[1].value.trim() || 'Outcome ' + (i + 1))}</button>`).join('');
  };
  b.querySelector('#nPOut').onclick = e => { const t = e.target.closest('[data-o]'); if (!t) return; s.pick = +t.dataset.o; outBtns(); };
  outsEl.addEventListener('input', outBtns);
  new MutationObserver(outBtns).observe(outsEl, { childList: true });
  b.querySelector('#nPClose').onclick = e => { const t = e.target.closest('[data-c]'); if (!t) return; s.close = t.dataset.c; $$('#nPClose [data-c]', b).forEach(x => x.setAttribute('aria-pressed', String(x === t))); b.querySelector('#nPCt').hidden = s.close !== 'custom'; };
  // bet now, or post the question without a bet and let someone accept it first
  const modeHint = () => { b.querySelector('#nPModeH').innerHTML = s.host ? "<b>No coins from you.</b> Nobody can bet until someone accepts the terms. Then anyone bets on any side, you included." : 'You put coins on a side now. The first person in has to bet against you.'; b.querySelector('#nPBet').hidden = s.host; };
  b.querySelector('#nPMode').onclick = e => { const t = e.target.closest('[data-m]'); if (!t) return; s.host = t.dataset.m === 'host'; $$('#nPMode [data-m]', b).forEach(x => x.setAttribute('aria-pressed', String(x === t))); modeHint(); onChange(); };
  modeHint();
  const show = type => { b.querySelector('#nPSide').hidden = type === 'multi'; b.querySelector('#nPOut').hidden = type !== 'multi'; if (type === 'multi') outBtns(); };
  const read = (type, settle, outcomes, rawIds) => {
    const a = Math.floor(+String(amt.value).replace(/\D/g, '') || 0);
    if (!s.host && a < POOL_MIN) { toast(`Put in at least ${POOL_MIN} coins.`); return null; }
    if (!s.host && a > cap) { toast(cap < POOL_MIN ? "You don't have enough free coins to open a pool. Post it without a bet instead." : `Max ${fmtC(cap)} here: nobody puts more than a quarter of their coins on one bet.`); return null; }
    const st = settleT(settle);
    let closeAt = s.close === '1h' ? st - 3600000 : s.close === '1d' ? st - DAY : st;
    if (s.close === 'custom') { const v = b.querySelector('#nPCt').value; closeAt = v ? new Date(v).getTime() : NaN; if (!closeAt) { toast('Pick when betting closes.'); return null; } }
    if (closeAt < now() + 5 * 60000) { toast('Betting has to stay open for at least 5 minutes.'); return null; }
    if (closeAt > st) { toast("Betting can't close after it settles."); return null; }
    if (s.host) return { hosted: true, closeAt };
    const side = type === 'multi' ? rawIds[s.pick] : s.side;
    if (!side) { toast('Pick your side: give that option a name first.'); return null; }
    return { side, amount: a, closeAt };
  };
  const state = () => ({ host: s.host, side: s.side, pick: s.pick, amt: Math.floor(+String(amt.value).replace(/\D/g, '') || 0) });
  return { show, read, state };
}

// ---------- what's new: Update 2.1, with Update 3 still on the touchline ----------
function poolNews() {
  if (document.querySelector('.news')) return;
  const missedU2 = !prefSeen('news:u2');
  markSeen('news:u21'); if (missedU2) markSeen('news:u2');
  const n = document.createElement('div');
  n.className = 'news'; n.setAttribute('role', 'dialog'); n.setAttribute('aria-label', "What's new in Update 2.1");
  n.innerHTML = `<button type="button" class="x sm" data-n="x" aria-label="Close">×</button><span class="news-k">Update 2.1 · New</span><h3>${POOL_GLOBE} Global bets are now pools</h3>
    <div class="newsbar" aria-hidden="true"><div class="pbar md"><div class="pb-track"><i class="pb-seg" style="--c:var(--yes);width:50%"><span class="pb-in"><b>Yes</b><span class="num">50%</span></span></i><i class="pb-seg" style="--c:var(--no);width:50%"><span class="pb-in"><b>No</b><span class="num">50%</span></span></i></div></div></div>
    <p>Post a bet for everyone with your coins on a side. The first person in has to bet against you, then anyone piles onto either side. <b>Every coin moves the odds.</b></p>
    <ul class="news-list"><li>Winners split the losing side's coins</li><li>🐺 Win against the crowd for a new trophy</li><li>1v1s can go global too, if you both agree</li></ul>
    ${missedU2 ? `<p class="news-also">Also new: <b>Rocket League jackpots</b> in New market. <button type="button" class="lnk" data-n="rl">How they work</button></p>` : ''}
    <div class="news-acts"><button type="button" class="btn pri sm" data-n="more">See how it works</button><button type="button" class="btn sm ghost" data-n="ok">Got it</button></div>
    <button type="button" class="news-peek" data-n="peek" aria-expanded="false"><span>🤫</span> Still coming: Update 3</button>
    <div class="peek" hidden><div class="peek-ball" aria-hidden="true">⚽</div><b>Update 3 (Champions League) is still in the tunnel, lacing its boots.</b><p>The gaffer says it's "one more training session away". Group-stage picks, knockout chaos, and receipts for every underdog you called. Coming soon™, probably after extra time.</p></div>`;
  document.body.appendChild(n);
  requestAnimationFrame(() => n.classList.add('in'));
  // the little bar tugs back and forth while the popup is open
  const segs = $$('.newsbar .pb-seg', n), steps = [[50, 50], [68, 32], [41, 59], [57, 43]];
  let i = 0;
  const tug = setInterval(() => {
    if (!n.isConnected) return clearInterval(tug);
    const was = steps[i]; i = (i + 1) % steps.length;
    segs.forEach((s, j) => { s.style.width = steps[i][j] + '%'; s.querySelector('.num').textContent = steps[i][j] + '%'; });
    const g = segs[steps[i][0] > was[0] ? 0 : 1]; g.classList.remove('pulse'); void g.offsetWidth; g.classList.add('pulse');
  }, 1600);
  const close = () => { clearInterval(tug); n.classList.remove('in'); n.classList.add('out'); setTimeout(() => { n.remove(); schedule(); }, 300); };
  n.addEventListener('click', e => {
    const b = e.target.closest('[data-n]'); if (!b) return;
    if (b.dataset.n === 'more') { close(); openGuide('global'); }
    else if (b.dataset.n === 'rl') { close(); openRlGuide({}); }
    else if (b.dataset.n === 'peek') { const p = n.querySelector('.peek'); p.hidden = !p.hidden; b.setAttribute('aria-expanded', String(!p.hidden)); }
    else close();
  });
}

// ---------- Update 3.1: Rocket League Ranked — team records, ranks, Vinnie's prices, bets and bounties ----------
// A team is the same players in the same mode. Its record and rank belong to those players, so they carry on
// across jackpots: win one, run it back, and the history keeps going. Everything here is replayed from the
// tournaments themselves, so every phone works out the same ranks, prices and payouts.
const RK_AT = Date.UTC(2026, 11, 9, 6, 30); // 1:30 AM Toronto, Dec 9 2026 (just before it went live): tournaments set up from then on use these rules; older ones can opt in
const RK = {
  ODDS_N: 10, EDGE: 0.05, MAXP: 25, BOOST: 1.25, DROUGHT: 1.1, DMAX: 2, UNDERDOG: 1.5,
  PLACE: 5, UP: 100, PROMO: 80, WIN: 20, DECAY: 10, CAP: 2.5, STREAK: [1, 1.25, 1.5, 2],
  FEE: [10, 20, 30, 40, 50, 60, 70], PAY: [0, 20, 40, 60, 80, 100, 150], CALL: [1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6],
  SEED: 200, ALLIN: 500, PROMO_BOUNTY: 100, RANKUP: 50, MIN: 10, SHARE: 0.25, RING: 30 * DAY
};
const RK_TIERS = [
  { n: 'Bronze', c: '#c07a43' }, { n: 'Silver', c: '#9aa6b4' }, { n: 'Gold', c: '#e2b33c' }, { n: 'Platinum', c: '#3fbfc4' },
  { n: 'Diamond', c: '#5b8cff' }, { n: 'Champion', c: '#a463e8' }, { n: 'Grand Champ', c: '#e8505b' }
];
const RK_RULES = {
  normal: { n: 'Normal night', ic: '🌙', d: 'No twist tonight. Just play.' },
  double: { n: 'Double night', ic: '✖️', d: "Vinnie doubles everyone's winnings tonight: jackpot calls and bets against him." },
  underdog: { n: 'Underdog night', ic: '🐺', d: 'Anything this team reaches less than 15% of the time pays ×1.5 against Vinnie.' },
  allin: { n: "Vinnie's all-in", ic: '🎰', d: 'Vinnie adds as much again as the jackpot to tonight’s pot, up to 500.' },
  rush: { n: 'Ranked rush', ic: '⚡', d: 'Rank points count ×1.5 tonight.' }
};
// what the bets against Vinnie are on: an exact round ("x") or "this far or further" ("up")
const RK_UP = ['', 'Win a match (round 2+)', 'Reach the quarters', 'Reach the semis', 'Reach the final', 'Win it all'];
const RK_UPS = ['', 'Round 2+', 'Quarters+', 'Semis+', 'Final+', 'Win it all'];

// tournaments set up before the switch can opt in: everyone in the lineup says yes (t.ranked)
const rkOn = t => (!S.live && !S.rkStrict) || ((t.createdAt || t.startsAt || 0) >= RK_AT) || !!t.ranked;
const rkOnAt = at => (!S.live && !S.rkStrict) || at >= RK_AT;
const rkKeyOf = c => rlKey(c.mode, c.size, c.lineup || []);
const RK_WD = new Intl.DateTimeFormat('en-US', { timeZone: RL_TZ, weekday: 'short' });
// Friday is Main Event night (a night runs 5 AM to 5 AM, so Friday's midnight 3v3 still counts)
const rkMain = t => RK_WD.format(new Date(t.startsAt - 5 * 3600000)) === 'Fri';
function rkRule(t) {
  if (!rkOn(t)) return 'normal';
  const r = seeded('rule:' + t.id)();
  return r < 0.4 ? 'normal' : r < 0.55 ? 'double' : r < 0.7 ? 'underdog' : r < 0.8 ? 'allin' : 'rush';
}
const rkMonth = at => { const p = tzParts(at, 'America/Toronto'); return p.year + '-' + p.month; };
const rkPrice = p => Math.min(RK.MAXP, Math.max(1.05, Math.round(100 / (Math.max(p, 1e-4) * (1 + RK.EDGE))) / 100));
const rkMedian = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor((s.length - 1) / 2)]; };
const rkPlace = avg => [0.6, 1.2, 1.8, 2.4, 3, 3.6].filter(x => avg >= x).length;
const rkPar = tier => Math.ceil(RK.FEE[Math.max(0, tier)] / RK.WIN); // matches to win to break even
const rkDecayed = (T, at) => {
  if (T.tier < 0 || !T.lastAt) return T.pts;
  const w = Math.floor((at - T.lastAt) / WEEK);
  return w > 0 && T.pts > 0 ? Math.max(0, T.pts - RK.DECAY * w) : T.pts;
};
// the jackpot shares, from this team's own record (same rule as before, just per team)
function rkPctsFrom(T) {
  if (T.n < RK.ODDS_N) return { pct: RL_PCT.slice(), adaptive: false, n: T.n };
  const k = RK.ODDS_N;
  const pct = RL_PCT.map((b, i) => {
    if (i === 0 || i === 5) return b;
    const p = (T.cnt[i] + RL_PRIOR[i] * k) / (T.n + k);
    return Math.round(clamp(b * RL_PRIOR[i] / p, b / 2, Math.min(b * 2, 0.75)) * 100) / 100;
  });
  return { pct, adaptive: true, n: T.n };
}

// everything about one tournament that's fixed when it's created: chances, prices, the night's rule
function rkCtxOf(T, t) {
  const n = T.n, hist = n >= RK.ODDS_N;
  const p = hist ? T.cnt.map((c, i) => (c + RL_PRIOR[i] * RK.ODDS_N) / (n + RK.ODDS_N)) : RL_PRIOR.slice();
  const drought = Math.min(RK.DMAX, Math.round(RK.DROUGHT ** T.sinceSemis * 100) / 100);
  const on = rkOn(t), rule = rkRule(t), main = on && rkMain(t);
  const boost = on ? [2, 3, 4][Math.floor(seeded('boost:' + t.id)() * 3)] : -1;
  const fin = (v, deep, q, i) => {
    if (deep) v *= drought;
    if (i === boost) v *= RK.BOOST;
    if (rule === 'underdog' && q < 0.15) v *= RK.UNDERDOG;
    return Math.min(50, Math.round(v * 100) / 100);
  };
  const x = p.map((pi, i) => fin(rkPrice(pi), i >= 3, pi, i));
  const up = p.map((_, k) => { if (!k) return null; const q = p.slice(k).reduce((a, b) => a + b, 0); return fin(rkPrice(q), k >= 3, q, -1); });
  const pts = rkDecayed(T, t.startsAt || now());
  return {
    key: T.key, on, n, hist, p, x, up, drought, since: T.sinceSemis, rule, main, boost,
    tier: T.tier, pts, placement: T.tier < 0, placed: T.place.length, promo: T.tier >= 0 && T.tier < 6 && pts >= RK.PROMO,
    danger: T.danger, usual: hist ? rkMedian(T.outs) : null, streak: T.streak, best: T.best,
    callMult: T.tier >= 0 ? RK.CALL[T.tier] : 1, pcts: rkPctsFrom(T)
  };
}

// one settled night: the record, the rank points and what happened to the rank
function rkNight(T, t, cx) {
  const at = t.res.at, o = t.res.outcome;
  const N = { tid: t.id, at, o, tierBefore: T.tier, ptsBefore: 0, gain: 0, fee: 0, base: 0, extra: 0, mult: 1, madePar: false, promo: false, rankUp: false, fast: false, drop: false, shield: false, placedNow: false, danger: false, record: null, main: cx.main, rule: cx.rule };
  if (T.tier >= 0) T.pts = rkDecayed(T, at);
  N.ptsBefore = T.pts;
  if (T.n >= 3 && o > T.best) N.record = 'best';
  else if (o >= 3 && T.n >= 3 && (!T.lastSemisAt || at - T.lastSemisAt > 30 * DAY)) N.record = 'month';
  if (T.tier < 0) {
    T.place.push(o);
    if (T.place.length >= RK.PLACE) { T.tier = rkPlace(T.place.reduce((a, b) => a + b, 0) / T.place.length); T.pts = 30; N.placedNow = true; }
  } else {
    const fee = RK.FEE[T.tier], base = RK.WIN * o, extra = cx.usual != null ? RK.WIN * Math.max(0, o - cx.usual) : 0;
    const made = base >= fee, ev = (cx.main ? 2 : 1) * (cx.rule === 'rush' ? 1.5 : 1);
    const mult = Math.min(RK.CAP, (made ? RK.STREAK[Math.min(T.streak, 3)] : 1) * ev);
    const raw = base + extra - fee, gain = raw > 0 ? Math.round(raw * mult) : raw;
    Object.assign(N, { fee, base, extra, raw, mult: raw > 0 ? mult : 1, madePar: made, gain, promo: cx.promo, streakMult: made ? RK.STREAK[Math.min(T.streak, 3)] : 1 });
    T.streak = made ? T.streak + 1 : 0;
    T.pts += gain;
    if (T.pts >= RK.UP && T.tier < 6) { T.tier++; T.pts = Math.min(50, T.pts - RK.UP); N.rankUp = true; N.fast = !!T.lastPromoAt && at - T.lastPromoAt <= WEEK; T.lastPromoAt = at; }
    else if (T.tier === 6) T.pts = Math.min(T.pts, RK.UP);
    if (o === 5 && !N.rankUp && T.tier < 6) T.pts = Math.max(T.pts, RK.PROMO);
    if (T.pts < 0) {
      if (T.tier === 0) T.pts = 0;
      else if (T.danger) {
        const mo = rkMonth(at);
        if (T.shieldMonth !== mo) { T.shieldMonth = mo; T.pts = 0; N.shield = true; } else { T.tier--; T.pts = 60; N.drop = true; }
        T.danger = false;
      } else { T.danger = true; N.danger = true; }
    } else T.danger = false;
  }
  T.outs.push(o); T.cnt[o]++; T.n++; T.best = Math.max(T.best, o);
  if (o >= 3) { T.sinceSemis = 0; T.lastSemisAt = at; } else T.sinceSemis++;
  T.lastAt = at; N.tierAfter = T.tier; N.ptsAfter = T.pts; T.nights.push(N);
  if (T.tier >= 0) { const mo = rkMonth(at); T.peaks[mo] = Math.max(T.peaks[mo] ?? -1, T.tier); }
  return N;
}

// every team, replayed in the order nights settled
function rkTeams() {
  if (memo.rk) return memo.rk;
  const teams = {}, ctx = {}, nights = {};
  const teamOf = c => {
    const k = rkKeyOf(c);
    return teams[k] || (teams[k] = { key: k, mode: c.mode, size: c.size, lineup: [...(c.lineup || [])].sort(), randoms: c.randoms || 0, cards: [], outs: [], cnt: [0, 0, 0, 0, 0, 0], n: 0, tier: -1, pts: 0, place: [], streak: 0, danger: false, shieldMonth: '', lastAt: 0, lastPromoAt: 0, sinceSemis: 0, best: -1, lastSemisAt: 0, nights: [], peaks: {} });
  };
  for (const c of Object.values(S.rl_cards || {})) if (c) teamOf(c).cards.push(c.id);
  const tours = Object.values(S.rl_tourneys || {}).filter(t => t && S.rl_cards[t.cardId]);
  for (const t of tours.filter(t => t.res).sort((a, b) => a.res.at - b.res.at)) {
    const T = teamOf(S.rl_cards[t.cardId]);
    ctx[t.id] = rkCtxOf(T, t);
    if (t.res.kind === 'agree' || t.res.kind === 'grace') nights[t.id] = rkNight(T, t, ctx[t.id]);
  }
  for (const t of tours) if (!t.res) ctx[t.id] = rkCtxOf(teamOf(S.rl_cards[t.cardId]), t);
  return (memo.rk = { teams, ctx, nights });
}
const rkTeam = cc => cc && rkTeams().teams[rkKeyOf(cc.c)];
const rkCtx = t => t && rkTeams().ctx[t.id];
// a team as it stands right now (idle weeks taken off its points)
function rkNow(T) {
  if (!T) return null;
  const pts = rkDecayed(T, now());
  return { tier: T.tier, pts, promo: T.tier >= 0 && T.tier < 6 && pts >= RK.PROMO, danger: T.danger, placement: T.tier < 0, placed: T.place.length, streak: T.streak };
}
// the best rank someone holds on a team that played in the last 30 days (for the ring round their picture)
function rkRingTier(u) {
  if (!memo.rkRing) {
    const m = {}, T0 = now();
    for (const T of Object.values(rkTeams().teams)) {
      if (T.tier < 0 || T0 - T.lastAt > RK.RING) continue;
      for (const x of T.lineup) m[x] = Math.max(m[x] ?? -1, T.tier);
    }
    memo.rkRing = m;
  }
  return memo.rkRing[u] ?? -1;
}
// the form strip and the numbers on a team
function rkForm(T) {
  if (!T) return null;
  const outs = T.outs, n = outs.length, usual = n >= RK.ODDS_N ? rkMedian(outs) : null;
  const choke = usual != null && usual > 0 ? Math.round(outs.filter(o => o < usual).length / n * 100) : null;
  return { last: outs.slice(-5), n, best: T.best, since: T.sinceSemis, usual, choke, semis: outs.filter(o => o >= 3).length };
}

// ---------- bets against Vinnie ----------
const rkBetOdds = (cx, b) => b.kind === 'up' ? cx.up[b.pick] : cx.x[b.pick];
const rkBetWins = (b, o) => b.kind === 'up' ? o >= b.pick : o === b.pick;
const rkBetLabel = b => b.kind === 'up' ? RK_UPS[b.pick] : RL_SHORT[b.pick];
const rkBetLong = b => b.kind === 'up' ? RK_UP[b.pick] : RL_ROUNDS[b.pick];
const rkBetsOf = tid => Object.values(S.rl_bets || {}).filter(b => b && b.tourneyId === tid);
const rkBountiesOf = tid => Object.values(S.rl_bounties || {}).filter(b => b && b.tourneyId === tid);
const rkMyBet = (t, u = S.me) => S.rl_bets[t.id + '--' + u] || null;
const rkMyBounty = (t, u = S.me) => S.rl_bounties[t.id + '--' + u] || null;
const rkOpenFor = t => t && !t.res && rlPhase(t) === 'open' && rkOn(t);
// a quarter of your coins on one tournament, counting what's already on it
function rkRoom(t, u = S.me) {
  const s = stats(u), mine = rkMyBet(t, u);
  return Math.max(0, Math.min(Math.floor(s.bal * RK.SHARE) - (mine ? mine.amount : 0), Math.floor(s.avail)));
}

// ---------- the coins: everything Vinnie pays or holds, added to the Rocket League wallet entries ----------
function rkMoney(addEv, held) {
  const { teams, ctx, nights } = rkTeams(), T0 = now();
  const played = r => r && (r.kind === 'agree' || r.kind === 'grace');
  for (const b of Object.values(S.rl_bets || {})) {
    if (!b || !(b.amount > 0)) continue;
    const t = S.rl_tourneys[b.tourneyId], cx = t && ctx[t.id];
    if (!t || !cx || !cx.on) continue;
    if (!t.res) { held[b.member] = (held[b.member] || 0) + b.amount; continue; }
    if (!played(t.res)) continue; // called off: everyone gets their coins back
    const odds = rkBetOdds(cx, b), win = rkBetWins(b, t.res.outcome);
    let d = win ? Math.round(b.amount * odds) - b.amount : -b.amount;
    if (win && cx.rule === 'double') d *= 2;
    addEv(b.member, { t: t.res.at + 2, d, kind: 'rl', label: `Bet vs Vinnie: ${rkBetLabel(b)}${win ? ' landed' : ''}`, tid: t.id, vin: d });
  }
  for (const x of Object.values(S.rl_bounties || {})) {
    if (!x || !(x.amount > 0)) continue;
    const t = S.rl_tourneys[x.tourneyId], c = t && S.rl_cards[t.cardId];
    if (!t || !c || !rkOn(t)) continue;
    if (!t.res) { held[x.member] = (held[x.member] || 0) + x.amount; continue; }
    if (!played(t.res) || t.res.outcome < x.target) continue;
    const lu = (c.lineup || []).filter(u => P(u) && !P(u).gone), each = Math.floor(x.amount / Math.max(1, lu.length));
    if (!lu.length || !each) continue; // nobody left to pay: the poster keeps it
    addEv(x.member, { t: t.res.at + 2, d: -each * lu.length, kind: 'rl', label: `Bounty paid: ${RK_UPS[x.target]}`, tid: t.id });
    for (const u of lu) addEv(u, { t: t.res.at + 2, d: each, kind: 'rl', label: `Bounty from ${pname(x.member)}`, tid: t.id });
  }
  for (const [tid, N] of Object.entries(nights)) {
    const cx = ctx[tid]; if (!cx || !cx.on || !N.promo || !N.madePar) continue;
    const lu = teams[cx.key].lineup, each = Math.floor(RK.PROMO_BOUNTY / lu.length);
    for (const u of lu) addEv(u, { t: N.at + 3, d: each, kind: 'rl', label: 'Promo night bounty from Vinnie', tid, vin: each });
  }
  for (const T of Object.values(teams)) {
    for (const N of T.nights) {
      if (!N.rankUp || !rkOnAt(N.at)) continue;
      const amt = RK.RANKUP * N.tierAfter * (N.fast ? 2 : 1);
      for (const u of T.lineup) addEv(u, { t: N.at + 4, d: amt, kind: 'rl', label: `Ranked up to ${RK_TIERS[N.tierAfter].n}${N.fast ? ' (fast promotion ×2)' : ''}`, tid: N.tid, vin: amt });
    }
  }
  // Monday pay: the best-ranked team you played on that week
  const from = S.live ? RK_AT : T0 - 60 * DAY;
  for (let k = Math.ceil((from - MON0) / WEEK), k1 = Math.floor((T0 - MON0) / WEEK); k <= k1; k++) {
    const M = MON0 + k * WEEK, best = {};
    for (const T of Object.values(teams)) {
      const wk = T.nights.filter(N => N.at > M - WEEK && N.at <= M); if (!wk.length) continue;
      const tier = wk[wk.length - 1].tierAfter; if (tier < 1) continue;
      const hot = wk.filter(N => N.madePar).length >= 3, amt = Math.round(RK.PAY[tier] * (hot ? 1.5 : 1));
      for (const u of T.lineup) if (!best[u] || best[u].amt < amt) best[u] = { amt, tier, hot };
    }
    for (const [u, b] of Object.entries(best)) addEv(u, { t: M, d: b.amt, kind: 'rl', label: `Rank pay: ${RK_TIERS[b.tier].n}${b.hot ? ' (streak week ×1.5)' : ''}`, vin: b.amt });
  }
}
// Vinnie's side of Rocket League since a date, for his mood card: "vin" on a wallet entry is what he paid
// that person (or, when it's negative, what he kept from them)
function rkBankSince(since) {
  let kept = 0, paid = 0; const by = {};
  for (const [u, list] of Object.entries(rlState().ev)) for (const e of list) {
    if (e.t < since || !e.vin) continue;
    if (e.vin > 0) paid += e.vin; else kept -= e.vin;
    by[u] = (by[u] || 0) + e.vin;
  }
  return { kept, paid, by };
}

// ---------- Vinnie's trash talk, from the team's own numbers ----------
function rkLine(cc, cx) {
  const T = rkTeam(cc), f = rkForm(T); if (!T || !f) return 'New team. I like new teams. They pay well.';
  const r1 = (() => { let k = 0; for (let i = T.outs.length - 1; i >= 0 && T.outs[i] === 0; i--) k++; return k; })();
  const opts = [];
  if (r1 >= 2) opts.push(`Round 1 ${r1} nights straight. I've already spent your coins.`);
  if (f.since >= 4) opts.push(`${f.since} nights without a semi. My semis prices are getting silly${cx && cx.drought > 1 ? ` (×${cx.drought.toFixed(2)})` : ''}.`);
  if (cx && cx.promo) opts.push(`Promo night. I've put ${RK.PROMO_BOUNTY} on you making par. Please don't.`);
  if (cx && cx.danger) opts.push('Demotion night. One more bad one and you drop. No pressure.');
  if (T.streak >= 2) opts.push(`${T.streak} nights in a row at par. I'm starting to sweat.`);
  if (f.best >= 4) opts.push(`You made a final once. I still think about it. Not fondly.`);
  if (f.choke != null && f.choke >= 40) opts.push(`You go out before your usual round ${f.choke}% of the time. Love that for me.`);
  if (cx && cx.rule === 'double') opts.push('Double night. Whatever you win, I pay twice. I hate it here.');
  if (cx && cx.main) opts.push(`Friday Main Event. I put ${RK.SEED} in the pot. Don't make me regret it.`);
  if (!opts.length) opts.push(T.n < RK.ODDS_N ? `${RK.ODDS_N - T.n} more nights and I'll know exactly how good you are.` : 'Prices are set. Your move.');
  return opts[Math.floor(seeded('line:' + cc.id + ':' + (cx ? cx.n : 0))() * opts.length)];
}
function rkMood(cc, t) {
  const cx = rkCtx(t), T = rkTeam(cc);
  if (t && t.res) { const N = rkTeams().nights[t.id]; if (N) return N.o >= 3 ? 'crying' : N.o === 0 ? 'hyped' : 'smug'; }
  if (cx && (cx.rule === 'double' || cx.promo)) return 'sweaty';
  if (T && T.sinceSemis >= 5) return 'smug';
  return t && rlPhase(t) === 'live' ? 'sweaty' : 'smug';
}

// ---------- actions ----------
Object.assign(act, {
  async rkBet(t, kind, pick, amount) {
    if (!rkOpenFor(t)) { toast('Bets for this one are closed.'); throw { code: 'closed' }; }
    const cc = rlState().C[t.cardId], cx = rkCtx(t), a = Math.floor(amount);
    if (rlIn(cc) && kind !== 'up') { toast("You're playing, so you can only back yourselves to go further."); throw { code: 'mine' }; }
    if (!(kind === 'x' ? pick >= 0 && pick <= 5 : pick >= 1 && pick <= 5)) throw { code: 'pick' };
    const room = rkRoom(t), prev = rkMyBet(t);
    if (a < RK.MIN) { toast(`The minimum is ${RK.MIN}.`); throw { code: 'min' }; }
    if (a > room + (prev ? prev.amount : 0)) { toast(`The most you can have on this one is ${fmtC(room + (prev ? prev.amount : 0))}.`); throw { code: 'max' }; }
    needFunds(a - (prev ? prev.amount : 0));
    const odds = kind === 'up' ? cx.up[pick] : cx.x[pick];
    await write('rl_bets', t.id + '--' + S.me, 'set', { tourneyId: t.id, member: S.me, kind, pick, amount: a, odds, at: now() });
    return { odds, amount: a };
  },
  async rkUnbet(t) {
    if (!rkOpenFor(t)) { toast('Bets for this one are closed.'); throw { code: 'closed' }; }
    await write('rl_bets', t.id + '--' + S.me, 'delete');
  },
  async rkBounty(t, target, amount) {
    if (!rkOpenFor(t)) { toast('Bounties for this one are closed.'); throw { code: 'closed' }; }
    const cc = rlState().C[t.cardId], a = Math.floor(amount), prev = rkMyBounty(t);
    if (rlIn(cc)) { toast("You can't put a bounty on your own team."); throw { code: 'mine' }; }
    if (a < RK.MIN) { toast(`The minimum is ${RK.MIN}.`); throw { code: 'min' }; }
    needFunds(a - (prev ? prev.amount : 0));
    await write('rl_bounties', t.id + '--' + S.me, 'set', { tourneyId: t.id, member: S.me, target, amount: a, at: now() });
  },
  async rkUnbounty(t) {
    if (!rkOpenFor(t)) { toast('Bounties for this one are closed.'); throw { code: 'closed' }; }
    await write('rl_bounties', t.id + '--' + S.me, 'delete');
  },
  // switch a tournament set up before Update 3.1 to the ranked rules: it happens once everyone in the lineup says yes
  async rkRankVote(t, yes) {
    if (!t || t.res || rlPhase(t) !== 'open') { toast('Bets for this one are closed.'); throw { code: 'closed' }; }
    if (S.live) return rlRpc('rl_rank_vote', { p_tid: t.id, p_by: S.me, p_yes: !!yes });
    const c = S.rl_cards[t.cardId], cur = S.rl_tourneys[t.id];
    let ys = (cur.rankYes || []).filter(u => u !== S.me); if (yes) ys.push(S.me);
    const req = (c.lineup || []).filter(u => P(u) && !P(u).gone);
    S.rl_tourneys[t.id] = req.every(u => ys.includes(u)) ? { ...cur, rankYes: undefined, ranked: true, rankedAt: now() } : { ...cur, rankYes: ys };
    bump('rl_tourneys'); schedule();
    return { ranked: !!S.rl_tourneys[t.id].ranked };
  },
  async rkSay(t, text) {
    const id = 'rlc_' + newId();
    await write('comments', id, 'set', { id, rlt: t.id, by: S.me, text: text.slice(0, 600), at: now(), react: {} });
  }
});

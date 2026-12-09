// ---------- Update 2: Rocket League jackpots — rules, money, time words and actions ----------
const RL = { BUY: 100, CLOSE: 5 * 60000, LEN: 60 * 60000, GRACE: 90 * 60000, NOREPORT: 25 * 3600000, DUSTY: 7 * DAY, COMEBACK: 14 * DAY, GRABS: 30 * DAY, RAFFLE: 60 * DAY, BADGE: 7 * DAY, TIMEOUT: 48 * 3600000, MOVE: 24 * 3600000 };
const RL_MODES = { '2v2': { name: '2v2', size: 2 }, '3v3': { name: '3v3', size: 3 }, extra: { name: 'Extra Modes', size: 0 }, heat: { name: 'Soccar or Heatseeker', size: 0 } };
// North America's daily tournaments, pinned to Eastern time: they stay at these times all year, through
// daylight saving (Epic's page lists them in UTC, which only matches in summer). 24 = midnight that night.
// Everyone sees them converted to their own time zone.
const RL_TZ = 'America/New_York';
const RL_SCHEDULE = [[16, 'extra'], [18, '2v2'], [20, '3v3'], [22, '2v2'], [23, 'heat'], [24, '3v3']];
const tzParts = (t, tz) => { const p = {}; for (const x of new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(new Date(t))) p[x.type] = +x.value; return p; };
// the moment the wall clock in a time zone reads h:00 on a given date
function zonedAt(y, mo, d, h, tz = RL_TZ) {
  const want = Date.UTC(y, mo, d, h);
  let t = want;
  for (let i = 0; i < 3; i++) { const p = tzParts(t, tz); t += want - Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute); }
  return t;
}
const RL_ROUNDS = ['Out in round 1', 'Out in round 2', 'Out in the quarterfinals', 'Out in the semifinals', 'Lose the final', 'Win it all'];
const RL_SHORT = ['Round 1', 'Round 2', 'Quarters', 'Semis', 'Final', 'Win it all'];
// If you're right you get your own 100 back plus a share of the PRIZE: the jackpot plus the 100 from everyone
// who got it wrong (and any throw fines). People who called the same round split that round's share.
// Only "Win it all" takes 100%, so something always rolls over unless someone calls the win.
const RL_PCT = [0, 0.05, 0.15, 0.25, 0.5, 1];
const RL_PRIOR = [0.3, 0.25, 0.2, 0.12, 0.07, 0.06];
const RL_T = ['rl_cards', 'rl_tourneys', 'rl_picks', 'rl_reports', 'rl_bets', 'rl_bounties'];

// ---------- time of day, everywhere ----------
const partOfDay = (h = new Date().getHours()) => h < 5 ? 'night' : h < 12 ? 'morning' : h < 17 ? 'afternoon' : h < 21 ? 'evening' : 'night';
const greeting = (h = new Date().getHours()) => h < 5 ? 'Up late' : h < 12 ? 'Morning' : h < 17 ? 'Afternoon' : h < 23 ? 'Evening' : 'Up late';
// a "day" runs 5 AM to 5 AM, so a 12:30 AM tournament still counts as tonight
const lday = t => { const d = new Date(t - 5 * 3600000); return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12).getTime(); };
function whenWord(at, t0 = now()) {
  const p = partOfDay(new Date(at).getHours()), dd = Math.round((lday(at) - lday(t0)) / DAY);
  if (dd === 0) return p === 'night' ? 'Tonight' : 'This ' + p;
  if (dd === 1) return 'Tomorrow ' + p;
  if (dd === -1) return p === 'night' ? 'Last night' : 'Yesterday ' + p;
  return new Date(at).toLocaleDateString([], { weekday: 'long' }) + ' ' + p;
}
const clockStr = t => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const dayClock = t => (lday(t) === lday(now()) ? '' : new Date(t).toLocaleDateString([], { weekday: 'short' }) + ' ') + clockStr(t);
const tzStr = () => { try { return new Intl.DateTimeFormat([], { timeZoneName: 'short' }).formatToParts(new Date()).find(p => p.type === 'timeZoneName').value; } catch (e) { return ''; } };

// ---------- names ----------
const rlModeName = (mode, size) => (RL_MODES[mode] || RL_MODES['3v3']).name + ((mode === 'extra' || mode === 'heat') && size ? ` (${size}s)` : '');
const rlCardMode = c => rlModeName(c.mode, c.size);
const rlLineupName = (c, max = 4) => {
  const ns = (c.lineup || []).map(pname);
  const s = ns.length > max ? ns.slice(0, max).join(' / ') + ' +' + (ns.length - max) : ns.join(' / ');
  return s + (c.randoms ? ` + ${c.randoms === 1 ? 'a random' : c.randoms + ' randoms'}` : '');
};
const rlTitle = (mode, size, at) => `${whenWord(at)}'s ${rlModeName(mode, size)}`;
const rlKey = (mode, size, lineup) => mode + ':' + size + ':' + [...lineup].sort().join(',');

// tournaments on the schedule around now (closed ones included, so they can be shown greyed out)
function rlUpcoming(mode, t0 = now(), hours = 40) {
  const out = [], p = tzParts(t0, RL_TZ);
  for (let k = -1; k <= 2; k++) {
    const day = new Date(Date.UTC(p.year, p.month - 1, p.day + k));
    for (const [h, md] of RL_SCHEDULE) {
      if (mode && md !== mode) continue;
      const at = zonedAt(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), h);
      if (at > t0 - 2 * 3600000 && at < t0 + hours * 3600000) out.push({ at, mode: md, closed: at - RL.CLOSE <= t0 });
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

// ---------- payouts ----------
// each round's share of the prize. After 10 settled tournaments in a mode the shares follow the group's record:
// rounds you reach a lot get a smaller share, rare ones a bigger one (between half and double, never over 75%).
// Round 1 is always just your money back, and winning it all always takes everything.
function rlPcts(mode, before) {
  const key = 'rlp:' + mode + ':' + before;
  if (memo[key]) return memo[key];
  const cnt = [0, 0, 0, 0, 0, 0]; let n = 0;
  for (const t of Object.values(S.rl_tourneys || {})) {
    if (!t || !t.res || t.res.at >= before || (t.res.kind !== 'agree' && t.res.kind !== 'grace')) continue;
    const c = S.rl_cards[t.cardId]; if (!c || c.mode !== mode) continue;
    cnt[t.res.outcome]++; n++;
  }
  if (n < 10) return (memo[key] = { pct: RL_PCT.slice(), adaptive: false, n });
  const k = 10;
  const pct = RL_PCT.map((b, i) => {
    if (i === 0 || i === 5) return b;
    const p = (cnt[i] + RL_PRIOR[i] * k) / (n + k);
    return Math.round(clamp(b * RL_PRIOR[i] / p, b / 2, Math.min(b * 2, 0.75)) * 100) / 100;
  });
  return (memo[key] = { pct, adaptive: true, n });
}
// what each person who called a round gets from a pot: their own 100 back plus an equal cut of that round's share
function rlSplit(pot, nWin, pct) {
  if (!nWin) return { each: 0, bonus: 0, prize: pot, left: pot };
  const prize = Math.max(0, pot - nWin * RL.BUY);
  const bonus = Math.floor(prize * pct / nWin);
  return { each: RL.BUY + bonus, bonus, prize, left: pot - nWin * (RL.BUY + bonus) };
}
const pctStr = p => Math.round(p * 100) + '%';

// a tiny seeded random number, so every phone draws the same raffle winner
const seeded = s => { let h = 1779033703 ^ s.length; for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); } return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; };

// ---------- the whole jackpot history, replayed in time order ----------
function rlState() {
  if (memo.rl) return memo.rl;
  const T0 = now();
  const cards = Object.values(S.rl_cards || {}).filter(Boolean);
  const tours = Object.values(S.rl_tourneys || {}).filter(t => t && S.rl_cards[t.cardId]);
  const picks = {}, reps = {}, byCard = {};
  for (const p of Object.values(S.rl_picks || {})) if (p) (picks[p.tourneyId] = picks[p.tourneyId] || {})[p.member] = p.pick;
  for (const r of Object.values(S.rl_reports || {})) if (r) (reps[r.tourneyId] = reps[r.tourneyId] || {})[r.member] = r;
  for (const t of tours) (byCard[t.cardId] = byCard[t.cardId] || []).push(t);
  const C = {}, TT = {}, ev = {}, held = {}, badges = {}, blocked = {};
  const addEv = (u, e) => (ev[u] = ev[u] || []).push(e);
  const badge = (u, kind, from) => (badges[u] = badges[u] || []).push({ kind, from, until: from + RL.BADGE });
  for (const c of cards) {
    const ts = (byCard[c.id] || []).sort((a, b) => a.startsAt - b.startsAt);
    C[c.id] = { id: c.id, c, jack: 0, L: c.createdAt || 0, lastPlay: 0, played: 0, since: 0, state: 'active', won: null, incoming: [], history: [], tours: ts, open: ts.find(t => !t.res) || null, last: null };
  }
  for (const t of tours) if (!t.res) for (const u of Object.keys(picks[t.id] || {})) held[u] = (held[u] || 0) + RL.BUY;
  const evs = [];
  for (const t of tours) if (t.res) evs.push({ t: t.res.at, k: 'tour', x: t });
  for (const c of cards) {
    if (c.status === 'moved' && c.movedAt) evs.push({ t: c.movedAt, k: 'move', x: c });
    if (c.status === 'archived') evs.push({ t: c.endedAt || T0, k: 'end', x: c });
  }
  evs.sort((a, b) => a.t - b.t || (a.k === 'tour' ? -1 : 1));
  const live = cc => cc.state === 'active' && !cc.won && cc.jack > 0;
  const raffle = (cc, at) => {
    const tick = {};
    for (const h of cc.history) if (h.played) for (const u of Object.keys(h.picks)) tick[u] = (tick[u] || 0) + 1;
    let us = Object.keys(tick).sort();
    if (!us.length) { us = [...cc.c.lineup].sort(); us.forEach(u => { tick[u] = 1; }); }
    const total = us.reduce((a, u) => a + tick[u], 0);
    let r = seeded(cc.id + ':' + cc.L)() * total, w = us[us.length - 1];
    for (const u of us) { r -= tick[u]; if (r < 0) { w = u; break; } }
    addEv(w, { t: at, d: cc.jack, kind: 'rl', label: 'Jackpot raffle', cid: cc.id });
    cc.won = { kind: 'raffle', users: [w], amt: cc.jack, at, tickets: tick };
    cc.jack = 0; cc.since = 0;
  };
  const raffles = T => {
    for (;;) {
      let best = null;
      for (const cc of Object.values(C)) { if (!live(cc)) continue; const at = cc.L + RL.RAFFLE; if (at <= T && (!best || at < best.at)) best = { cc, at }; }
      if (!best) return; raffle(best.cc, best.at);
    }
  };
  for (const e of evs) {
    raffles(e.t);
    if (e.k === 'move') {
      const src = C[e.x.id], dst = C[e.x.movedTo];
      if (src && dst) { const amt = src.jack; dst.jack += amt; dst.incoming.push({ from: src.id, amt, at: e.t }); src.movedAmt = amt; src.movedTo = dst.id; }
      if (src) { src.jack = 0; src.state = 'moved'; }
      continue;
    }
    if (e.k === 'end') { if (C[e.x.id]) C[e.x.id].state = 'archived'; continue; }
    const t = e.x, cc = C[t.cardId], c = cc.c, res = t.res, pk = picks[t.id] || {}, rp = reps[t.id] || {};
    const users = Object.keys(pk);
    // Update 3.1: tournaments started after it went live use the team's own record and the night's extras
    const cx = rkCtx(t), on = !!(cx && cx.on);
    const info = { t, id: t.id, kind: res.kind, outcome: res.outcome, at: res.at, picks: pk, reports: rp, jackBefore: cc.jack, pcts: on ? cx.pcts.pct : rlPcts(c.mode, t.createdAt || t.startsAt).pct, pay: {}, bonus: {}, vbonus: {}, bounty: {}, fine: {}, net: {}, throwers: [], comeback: false, played: false, winners: [], seed: 0, cx: on ? cx : null };
    TT[t.id] = info; cc.last = info; cc.history.push(info);
    if (cc.won) cc.won = null;
    if (res.kind === 'void' || res.kind === 'none') { info.jackAfter = cc.jack; continue; }
    info.played = true;
    if (res.kind === 'stalemate') {
      for (const u of [res.caller, res.accused]) { badge(u, 'trust', res.at); blocked[u] = Math.max(blocked[u] || 0, res.at + RL.TIMEOUT); }
      cc.L = res.at; cc.lastPlay = res.at; cc.played++; cc.since++; info.jackAfter = cc.jack; continue;
    }
    // throw calls: two people naming the same player, or with two players, the accused owning up
    const calls = {};
    for (const r of Object.values(rp)) if (r.throwOn && r.throwOn !== r.member) (calls[r.throwOn] = calls[r.throwOn] || new Set()).add(r.member);
    info.throwers = Object.keys(calls).filter(x => c.lineup.length === 2 ? !!(rp[x] && rp[x].admit === true) : calls[x].size >= 2);
    for (const x of info.throwers) { info.fine[x] = RL.BUY; badge(x, 'throw', res.at); }
    info.comeback = !!cc.lastPlay && (t.createdAt || t.startsAt) - cc.lastPlay >= RL.COMEBACK;
    let pot = cc.jack + users.length * RL.BUY + info.throwers.length * RL.BUY;
    // Vinnie's money into the pot: the Friday Main Event, and his all-in nights
    if (on) { info.seed = (cx.main ? RK.SEED : 0) + (cx.rule === 'allin' ? Math.min(RK.ALLIN, cc.jack) : 0); pot += info.seed; }
    info.pot = pot;
    const o = res.outcome, win = users.filter(u => pk[u] === o && !info.throwers.includes(u));
    info.winners = win;
    const sp = rlSplit(pot, win.length, info.pcts[o]);
    info.prize = sp.prize; info.pct = info.pcts[o]; info.cut = sp.bonus;
    // a comeback tournament: the bank matches everyone's winnings (on top, so the pot math doesn't change)
    win.forEach(u => {
      info.pay[u] = sp.each; if (info.comeback && o !== 5) info.bonus[u] = sp.bonus;
      // Vinnie's bonus on a right call: the team's rank, the drought (semis and up) and double nights. Never on Win it all.
      if (on && o !== 5 && sp.bonus > 0) { const M = Math.min(3, cx.callMult * (o >= 3 ? cx.drought : 1) * (cx.rule === 'double' ? 2 : 1)); const vb = Math.round(sp.bonus * (M - 1)); if (vb > 0) info.vbonus[u] = vb; }
    });
    pot = sp.left;
    if (o === 5 && win.length) {
      cc.won = { kind: 'jackpot', users: win, amt: sp.each * win.length, at: res.at, tid: t.id };
      // any jackpot that's been up for grabs goes to whoever called the win
      for (const k of Object.values(C)) {
        if (k === cc || !live(k) || res.at < k.L + RL.GRABS) continue;
        const s2 = Math.floor(k.jack / win.length);
        win.forEach(u => { info.bounty[u] = (info.bounty[u] || 0) + s2; addEv(u, { t: res.at + 1, d: s2, kind: 'rl', label: 'Stole ' + rlLineupName(k.c, 3) + "'s jackpot", cid: k.id }); });
        k.won = { kind: 'bounty', users: win, amt: s2 * win.length, at: res.at, by: cc.id };
        k.jack -= s2 * win.length; k.since = 0;
      }
    }
    cc.jack = pot; info.jackAfter = pot;
    for (const u of new Set([...users, ...info.throwers])) {
      const d = (pk[u] != null ? -RL.BUY : 0) + (info.pay[u] || 0) + (info.bonus[u] || 0) + (info.vbonus[u] || 0) - (info.fine[u] || 0);
      info.net[u] = d;
      const vin = (info.bonus[u] || 0) + (info.vbonus[u] || 0);
      addEv(u, { t: res.at, d, kind: 'rl', label: rlModeName(c.mode, c.size) + ': ' + (info.fine[u] ? 'caught throwing' : pk[u] == null ? '' : pk[u] === o ? 'called it' : 'missed'), tid: t.id, cid: cc.id, ...(vin ? { vin } : {}) });
    }
    cc.L = res.at; cc.lastPlay = res.at; cc.played++;
    cc.since = cc.won ? 0 : cc.since + 1;
  }
  raffles(T0);
  // what each card looks like right now
  for (const cc of Object.values(C)) {
    cc.idle = T0 - cc.L;
    cc.dusty = live(cc) && !cc.open && cc.idle >= RL.DUSTY;
    cc.comebackNext = !!cc.lastPlay && T0 - cc.lastPlay >= RL.COMEBACK && cc.state === 'active';
    cc.grabs = live(cc) && cc.idle >= RL.GRABS;
    cc.raffleAt = cc.L + RL.RAFFLE;
  }
  const grabs = Object.values(C).filter(cc => cc.grabs);
  for (const cc of Object.values(C)) cc.bountyFor = grabs.filter(k => k !== cc).reduce((a, k) => a + k.jack, 0);
  rkMoney(addEv, held); // Update 3.1: bets against Vinnie, bounties, rank pay and bonuses
  return (memo.rl = { C, TT, ev, held, badges, blocked, picks, reps });
}

const rlCards = () => Object.values(rlState().C);
const rlActive = () => rlCards().filter(cc => cc.state === 'active');
const rlBadges = u => (rlState().badges[u] || []).filter(b => b.until > now());
const rlBlockedUntil = u => { const t = rlState().blocked[u] || 0; return t > now() ? t : 0; };
const rlFind = (mode, size, lineup) => rlActive().find(cc => rlKey(cc.c.mode, cc.c.size, cc.c.lineup) === rlKey(mode, size, lineup));
const rlIn = (cc, u = S.me) => !!cc && (cc.c.lineup || []).includes(u);
const rlMyPick = (t, u = S.me) => { const p = S.rl_picks[t.id + '--' + u]; return p ? p.pick : null; };
const rlMyReport = (t, u = S.me) => S.rl_reports[t.id + '--' + u] || null;
// where a tournament is: picks open, bets closed and playing, waiting on results, or settled
function rlPhase(t, T0 = now()) {
  if (t.res) return 'done';
  if (T0 < t.startsAt - RL.CLOSE) return 'open';
  if (T0 < t.startsAt + RL.LEN) return 'live';
  return 'report';
}
// mirrors the database's settling rules, to show what's still missing (and to settle demo bets)
function rlCheck(t, T0 = now()) {
  const cc = rlState().C[t.cardId]; if (!cc) return { wait: [] };
  const req = cc.c.lineup.filter(u => P(u) && !P(u).gone).sort();
  const rp = rlState().reps[t.id] || {}, pk = rlState().picks[t.id] || {};
  const got = req.filter(u => rp[u]), wait = req.filter(u => !rp[u]);
  const grace = T0 >= t.startsAt + RL.GRACE, full = !wait.length;
  const out = { req, got, wait, grace, full, res: null, disputed: false, call: null };
  if (T0 < t.startsAt - RL.CLOSE) return out;
  if (!Object.keys(pk).length) { out.res = { kind: 'void' }; return out; }
  if (!got.length) { if (T0 >= t.startsAt + RL.NOREPORT) out.res = { kind: 'void' }; return out; }
  if (req.length === 2) {
    const [a, b] = req, ra = rp[a], rb = rp[b];
    const ab = !!(ra && ra.throwOn === b), ba = !!(rb && rb.throwOn === a);
    const one = (x, y, ry) => {
      out.call = { caller: x, accused: y, answered: !!(ry && ry.admit != null), admit: ry && ry.admit };
      if (ry && ry.admit === true) return false;
      if ((ry && ry.admit === false) || grace) { out.res = { kind: 'stalemate', caller: x, accused: y }; return true; }
      return 'wait';
    };
    let r = false;
    if (ab && ba) { out.res = { kind: 'stalemate', caller: a, accused: b }; return out; }
    if (ab) r = one(a, b, rb); else if (ba) r = one(b, a, ra);
    if (r === true || r === 'wait') return out;
  }
  if (!full && !grace) return out;
  const outs = new Set(got.map(u => rp[u].outcome));
  if (outs.size === 1) { const o = [...outs][0]; out.res = o === 6 ? { kind: 'none' } : { kind: full ? 'agree' : 'grace', outcome: o }; }
  else out.disputed = full;
  return out;
}

// ---------- syncing with the server ----------
async function rlFetch() {
  if (!S.live || !supa || !S.group) return;
  const g = S.group;
  try {
    const res = await Promise.all(RL_T.map(t => { const q = pageAll(() => supa.from(t).select('id,data').eq('group_id', g).order('id')); return t === 'rl_bets' || t === 'rl_bounties' ? q.catch(() => Object.values(S[t] || {}).map(x => ({ id: x.id, data: x }))) : q; }));
    if (g !== S.group) return;
    RL_T.forEach((t, i) => {
      const o = {}; for (const r of res[i]) o[r.id] = docOf(t, r);
      for (const [k, a] of Object.entries(pend)) { const [c, id] = k.split('/'); if (c === t) { let v = o[id] || null; for (const p of a) v = p.op === 'set' ? { ...p.data, id } : p.op === 'delete' ? null : merge(v, p.data); if (v) o[id] = v; else delete o[id]; } }
      S[t] = o; bump(t);
    });
    schedule();
  } catch (e) { /* the next refresh catches up */ }
}
async function rlRpc(fn, args) {
  const r = await withRetry(async () => { const x = await supa.rpc(fn, args); if (x.error && isNetErr(x.error)) throw x.error; return x; });
  if (r.error) { onWriteErr(r.error); throw r.error; }
  await rlFetch();
  return r.data;
}
const rlAsked = {};
// settle what can be settled, and load everyone's picks the moment bets close
function rlTick() {
  if (!S.ready && S.live) return;
  const T0 = now();
  let next = Infinity;
  for (const t of Object.values(S.rl_tourneys || {})) {
    if (!t || t.res) continue;
    const close = t.startsAt - RL.CLOSE;
    for (const b of [close, t.startsAt + RL.LEN, t.startsAt + RL.GRACE]) if (b > T0) next = Math.min(next, b);
    if (T0 < close) continue;
    if (S.live && !rlAsked['f:' + t.id]) { rlAsked['f:' + t.id] = 1; setTimeout(rlFetch, 1500); continue; }
    const ck = rlCheck(t, T0);
    if (!ck.res) continue;
    const k = 'r:' + t.id;
    if (rlAsked[k] && T0 - rlAsked[k] < 30000) continue;
    rlAsked[k] = T0;
    rlResolve(t);
  }
  clearTimeout(rlTick.tm);
  if (next < Infinity) rlTick.tm = setTimeout(schedule, Math.min(next - T0 + 400, 2 ** 31 - 1));
}
async function rlResolve(t) {
  if (!S.live) {
    const ck = rlCheck(t); if (!ck.res) return null;
    S.rl_tourneys[t.id] = { ...t, res: { ...ck.res, at: now() } }; bump('rl_tourneys'); schedule();
    return ck.res;
  }
  try {
    const { data } = await supa.rpc('rl_resolve', { p_tid: t.id });
    if (data && S.rl_tourneys[t.id] && !S.rl_tourneys[t.id].res) { S.rl_tourneys[t.id] = { ...S.rl_tourneys[t.id], res: data }; bump('rl_tourneys'); schedule(); }
    return data;
  } catch (e) { return null; }
}

// ---------- actions ----------
Object.assign(act, {
  async rlStart({ mode, size, lineup, startsAt, cardId }) {
    const T0 = now();
    if (startsAt - RL.CLOSE <= T0) { toast('Bets for that tournament have already closed.'); throw { code: 'closed' }; }
    const existing = cardId ? rlState().C[cardId] : rlFind(mode, size, lineup);
    const lu = existing ? existing.c.lineup : lineup;
    if (lu.length === 2 || (existing && existing.c.lineup.length === 2)) {
      const b = lu.find(u => rlBlockedUntil(u));
      if (b) { toast(`${b === S.me ? "You're" : pname(b) + ' is'} on a 2v2 timeout until ${dayClock(rlBlockedUntil(b))}.`); throw { code: 'timeout' }; }
    }
    if (existing && existing.open) { toast('That jackpot already has a tournament going.'); throw { code: 'busy' }; }
    const cid = existing ? existing.id : newId(), tid = newId();
    const md = existing ? existing.c.mode : mode, sz = existing ? existing.c.size : size;
    const label = rlModeName(md, sz);
    if (S.live) {
      await rlRpc('rl_start', { p_group: S.group, p_card: cid, p_new: existing ? null : { mode, size, lineup: [...new Set(lineup)].sort() }, p_tid: tid, p_starts: startsAt, p_label: label, p_by: S.me });
    } else {
      if (!existing) S.rl_cards[cid] = { id: cid, mode, size, lineup: [...new Set(lineup)].sort(), randoms: size - lineup.length, buyIn: RL.BUY, createdBy: S.me, createdAt: T0, status: 'active' };
      else if (S.rl_cards[cid].move) { const { move, ...rest } = S.rl_cards[cid]; S.rl_cards[cid] = rest; }
      S.rl_tourneys[tid] = { id: tid, cardId: cid, startsAt, label, createdBy: S.me, createdAt: T0 };
      bump('rl_cards'); bump('rl_tourneys'); schedule();
    }
    return { cid, tid };
  },
  async rlPick(t, pick) {
    if (rlPhase(t) !== 'open') { toast('Bets for this one are closed.'); throw { code: 'closed' }; }
    if (rlMyPick(t) == null) needFunds(RL.BUY);
    const id = t.id + '--' + S.me;
    await write('rl_picks', id, 'set', { tourneyId: t.id, member: S.me, pick, at: now() });
  },
  async rlUnpick(t) {
    if (rlPhase(t) !== 'open') { toast('Bets for this one are closed.'); throw { code: 'closed' }; }
    await write('rl_picks', t.id + '--' + S.me, 'delete');
  },
  async rlReport(t, d) {
    const id = t.id + '--' + S.me, cur = rlMyReport(t) || {};
    const data = { tourneyId: t.id, member: S.me, outcome: d.outcome ?? cur.outcome, throwOn: d.throwOn !== undefined ? d.throwOn : (cur.throwOn || null), admit: d.admit !== undefined ? d.admit : (cur.admit ?? null), at: now() };
    if (data.outcome == null) { toast('Pick how it went first.'); throw { code: 'missing' }; }
    await write('rl_reports', id, 'set', data);
    rlAsked['r:' + t.id] = 0;
    setTimeout(() => { const tt = S.rl_tourneys[t.id]; if (tt && !tt.res && rlCheck(tt).res) rlResolve(tt); }, S.live ? 300 : 0);
  },
  async rlCancel(t) {
    if (S.live) await rlRpc('rl_cancel', { p_tid: t.id, p_by: S.me });
    else { delete S.rl_tourneys[t.id]; for (const k of Object.keys(S.rl_picks)) if (k.startsWith(t.id + '--')) delete S.rl_picks[k]; bump('rl_tourneys'); bump('rl_picks'); schedule(); }
  },
  async rlMove(cc, action, to) {
    if (S.live) return rlRpc('rl_move', { p_card: cc.id, p_by: S.me, p_action: action, p_to: to || null });
    const c = S.rl_cards[cc.id];
    if (action === 'ask') c.move = { to, by: S.me, at: now(), yes: [S.me] };
    else if (action === 'no') delete c.move;
    else if (c.move && !c.move.yes.includes(S.me)) c.move.yes.push(S.me);
    const req = c.lineup.filter(u => P(u) && !P(u).gone);
    if (c.move && req.every(u => c.move.yes.includes(u))) { Object.assign(c, { status: 'moved', movedTo: c.move.to, movedAt: now(), moveYes: c.move.yes }); delete c.move; }
    S.rl_cards[cc.id] = { ...c }; bump('rl_cards'); schedule();
  },
  async rlEnd(cc, again) {
    const nid = newId();
    if (S.live) await rlRpc('rl_end', { p_card: cc.id, p_by: S.me, p_again: !!again, p_new: nid });
    else {
      const c = S.rl_cards[cc.id];
      S.rl_cards[cc.id] = { ...c, status: 'archived', endedAt: now(), endedBy: S.me, next: again ? nid : null };
      if (again) S.rl_cards[nid] = { id: nid, mode: c.mode, size: c.size, lineup: c.lineup, randoms: c.randoms, buyIn: RL.BUY, createdBy: S.me, createdAt: now(), status: 'active', prev: c.id };
      bump('rl_cards'); schedule();
    }
    return again ? nid : null;
  }
});

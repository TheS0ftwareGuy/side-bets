// ---------- helpers ----------
const SB = window.SB || {};
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const START = 2500;
const DAY = 864e5;
const PCOLORS = ['#3d6bff', '#f08a24', '#9b51e0', '#14b8c4', '#e0245e', '#d4a017', '#00a368', '#ff6fb1'];
const OCOLORS = ['#00a368', '#3d6bff', '#f08a24', '#9b51e0', '#14b8c4', '#e0245e', '#d4a017', '#ff6fb1'];
const CATS = { World: '#3d6bff', Politics: '#9b51e0', Sports: '#f08a24', Tech: '#14b8c4', Money: '#d4a017', Culture: '#ff6fb1', Friends: '#00a368', University: '#c2410c', Miscellaneous: '#64748b' };
const REACTS = ['🔥', '😂', '💀', '🧢', '👀', '🫡'];
const IOU_PRESETS = ['Ice cream', 'Dinner', 'Coffee', 'Bubble tea', 'Shawarma', "Loser's choice"];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const nf = new Intl.NumberFormat('en-US');
const fmtC = n => nf.format(Math.round(n));
const sgn = n => (n > 0 ? '+' : n < 0 ? '−' : '') + fmtC(Math.abs(n));
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const okColor = c => /^#[0-9a-f]{6}$/i.test(c || '') ? c : null;
const ls = {
  get(k, d) { try { const v = localStorage.getItem('sb:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('sb:' + k, JSON.stringify(v)); } catch (e) { /* storage may be blocked */ } }
};
const parseDay = s => { const [y, m, d] = String(s || '').split('-').map(Number); return new Date(y || 2100, (m || 1) - 1, d || 1, 23, 59, 59).getTime(); };
const dayStr = t => { const d = new Date(t); return MON[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear(); };
const shortDay = t => { const d = new Date(t); return MON[d.getMonth()] + ' ' + d.getDate(); };
const localISO = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const ago = t => { const s = (Date.now() - t) / 1000; if (s < 60) return 'just now'; if (s < 3600) return Math.floor(s / 60) + 'm ago'; if (s < 86400) return Math.floor(s / 3600) + 'h ago'; if (s < 86400 * 7) return Math.floor(s / 86400) + 'd ago'; return dayStr(t); };
const until = t => {
  let s = Math.max(0, Math.floor((t - Date.now()) / 1000));
  const d = Math.floor(s / 86400); s -= d * 86400;
  const h = Math.floor(s / 3600); s -= h * 3600;
  const m = Math.floor(s / 60); s -= m * 60;
  if (d >= 365) { const y = Math.floor(d / 365); return y + 'y ' + (d - y * 365) + 'd'; }
  if (d >= 7) return d + 'd ' + h + 'h';
  return (d ? d + 'd ' : '') + String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
};
const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return String(h >>> 0); };
function merge(a, b) {
  const o = { ...(a || {}) };
  for (const [k, v] of Object.entries(b || {})) o[k] = (v && typeof v === 'object' && !Array.isArray(v) && o[k] && typeof o[k] === 'object' && !Array.isArray(o[k])) ? merge(o[k], v) : v;
  return o;
}

// ---------- state ----------
const S = { me: null, realMe: null, as: null, booting: true, loaded: false, live: false, ready: false, slow: false, readOnly: false, players: {}, markets: {}, trades: {}, comments: {}, ious: {}, seals: {}, reveals: {}, loans: {}, rl_cards: {}, rl_tourneys: {}, rl_picks: {}, rl_reports: {}, rl_bets: {}, rl_bounties: {}, stakes: {}, fx_games: {}, fx_bets: {}, fx_matches: {}, sv_runs: {}, sv_picks: {}, fx_preds: {}, myFc: {} };
const COLS = ['players', 'markets', 'trades', 'comments', 'ious', 'seals', 'reveals', 'loans', 'rl_cards', 'rl_tourneys', 'rl_picks', 'rl_reports', 'rl_bets', 'rl_bounties', 'stakes', 'fx_games', 'fx_bets', 'sv_runs', 'sv_picks', 'fx_preds'];
// coin economy
const WEEK = 7 * DAY, ALLOW = 100, LOAN = 500, LOAN_OWE = 550, BROKE = 50;
const MON0 = Date.UTC(1970, 0, 5, 5); // a Monday, 05:00 UTC = midnight in Toronto (EST)
const nextAllowance = () => MON0 + (Math.floor((Date.now() - MON0) / WEEK) + 1) * WEEK;
let db = null, U = null, assets = null, downloads = null;
let profiles = {};
let memo = {};
const loading = () => S.booting || (S.live && !S.loaded);

// ---------- writes (live db or demo memory) ----------
const queues = {};
// ---------- model ----------
const P = id => S.players[id];
const pname = id => P(id)?.name || profiles[id]?.name || (id === S.me ? 'You' : 'Someone');
const pcolor = id => okColor(P(id)?.color) || okColor(profiles[id]?.color) || '#8a94a3';
const initials = n => (n || '?').trim().split(/\s+/).map(w => [...w][0] || '').slice(0, 2).join('').toUpperCase();
const avUrl = id => { const u = P(id) && P(id).avatar; return u && (u.startsWith(AV_PREFIX) || /^data:image\/(jpeg|png|webp);base64,/.test(u)) ? u : ''; };
const avatar = (id, cls = '') => { const u = avUrl(id), rk = typeof rkRingTier === 'function' ? rkRingTier(id) : -1; return `<span class="av ${cls}${u ? ' pic' : ''}${rk >= 1 ? ' rkr' : ''}" style="background:${pcolor(id)}${rk >= 1 ? ';--rk:' + RK_TIERS[rk].c : ''}" title="${esc(pname(id))}${rk >= 1 ? ' · ' + RK_TIERS[rk].n : ''}">${u ? `<img src="${esc(u)}" alt="" loading="lazy" decoding="async" draggable="false">` : esc(initials(pname(id)))}</span>`; };
const mlist = () => memo.ml || (memo.ml = Object.values(S.markets).filter(m => m && m.title));
// trades and comments grouped by market, built once per render so 50 people and thousands of bets stay quick
const tradeIdx = () => memo.ti || (memo.ti = (() => { const o = {}; for (const t of Object.values(S.trades)) if (t && t.marketId) (o[t.marketId] = o[t.marketId] || []).push(t); return o; })());
const commentIdx = () => memo.ci || (memo.ci = (() => { const o = {}; for (const c of Object.values(S.comments)) if (c && c.marketId) (o[c.marketId] = o[c.marketId] || []).push(c); return o; })());
const outs = m => m.type === 'multi' ? (m.outcomes || []) : [{ id: 'y', label: 'Yes' }];
const ocolor = (m, oid) => m.type !== 'multi' ? 'var(--yes)' : OCOLORS[Math.max(0, outs(m).findIndex(o => o.id === oid)) % OCOLORS.length];
const olabel = (m, oid) => m.type !== 'multi' ? 'Yes' : (outs(m).find(o => o.id === oid)?.label || '?');
const hist = m => isPool(m) ? pool(m).hist : (m.history || []);
const curProbs = m => { const h = hist(m); return h.length ? (h[h.length - 1].probs || {}) : (m.pending?.probs || {}); };
const prevProbs = m => { const h = hist(m); return h.length > 1 ? h[h.length - 2].probs : null; };
// scope: 'duel' (1v1, only the two players see it) or 'global' (everyone sees it and anyone can bet)
const isGlobal = m => m.scope === 'global';
// ---------- Update 2.1: global bets are pools ----------
// Everyone puts coins on a side. The money on each side is the odds. Winners get their coins back plus a share of
// the losing side's coins, in proportion to what they put in. The first person after the creator has to take a
// different side; after that anyone joins any side. Betting stops at the close time or at the first vote.
const POOL_MIN = 10, POOL_CAP = 0.25, POOL_MAJ = 48 * 3600000, POOL_UPSET = 0.25;
const isPool = m => !!(m && m.pool && m.scope === 'global');
const stakeIdx = () => memo.sk || (memo.sk = (() => { const o = {}; for (const s of Object.values(S.stakes || {})) if (s && s.marketId && s.amount > 0) (o[s.marketId] = o[s.marketId] || []).push(s); return o; })());
const sideKeys = m => m.type === 'multi' ? outs(m).map(o => o.id) : ['y', 'n'];
const sideLabel = (m, s) => m.type === 'multi' ? olabel(m, s) : s === 'y' ? 'Yes' : 'No';
const sideColor = (m, s) => m.type === 'multi' ? ocolor(m, s) : s === 'y' ? 'var(--yes)' : 'var(--no)';
function pool(m) {
  memo.pl = memo.pl || {};
  if (memo.pl[m.id]) return memo.pl[m.id];
  const first = r => (r.log && r.log[0] && r.log[0].at) || r.at || 0;
  const rows = (stakeIdx()[m.id] || []).slice().sort((a, b) => first(a) - first(b));
  const by = {}, sides = {}; let total = 0;
  for (const r of rows) { by[r.member] = r; sides[r.side] = (sides[r.side] || 0) + r.amount; total += r.amount; }
  const cr = by[m.createdBy], cside = cr ? cr.side : null;
  const ch = cside ? rows.find(r => r.side !== cside) : null;
  const feed = [];
  for (const r of rows) (r.log && r.log.length ? r.log : [{ a: r.amount, at: first(r), note: r.note }]).forEach((x, i) => feed.push({ u: r.member, side: r.side, a: x.a, at: x.at || 0, note: x.note || '', first: i === 0, seed: !!r.seed && i === 0 }));
  feed.sort((a, b) => a.at - b.at);
  // the odds over time, one point per join (shown once there's money on two sides)
  const acc = {}, hist = []; let tot = 0;
  for (const f of feed) {
    acc[f.side] = (acc[f.side] || 0) + f.a; tot += f.a;
    const probs = {}; for (const k of sideKeys(m)) probs[k] = tot ? (acc[k] || 0) / tot * 100 : 0;
    if (m.type !== 'multi') delete probs.n;
    hist.push({ t: f.at, probs, kind: 'join', by: f.u });
  }
  const votes = Object.values(m.votes || {}).filter(v => v && v.res).map(v => v.at || 0);
  const closeAt = Math.min(m.closeAt || settleT(m), votes.length ? Math.min(...votes) : Infinity);
  // a pool posted without a bet goes live when someone accepts the terms; then anyone bets on any side
  const hosted = !!m.hosted, live = hosted ? !!m.accepted : !!ch;
  const liveIdx = Math.max(0, feed.findIndex(f => f.side !== (hosted ? (feed[0] || {}).side : cside)));
  const twoSided = Object.values(sides).filter(x => x > 0).length >= 2;
  return (memo.pl[m.id] = { rows, by, sides, total, cside, challenger: ch ? ch.member : null, live, hosted, twoSided, feed, hist, closeAt, liveIdx });
}
const mPnl = (m, u) => isPool(m) ? ((poolNet(m) || { net: {} }).net[u] || 0) : tradesOf(m.id).reduce((a, t) => a + pnl(t, u), 0);
const poolShare = (m, s) => { const p = pool(m); return p.total ? (p.sides[s] || 0) / p.total : 0; };
// nobody bet against the creator before betting closed: it's off and the coins go back
const poolDead = m => { const p = pool(m); return !!m.declined || ((!p.live || !p.rows.length) && now() >= p.closeAt); };
const bettingOpen = m => isPool(m) && !m.declined && now() < pool(m).closeAt && (!m.hosted || !!m.accepted);
// a pool posted without a bet, still waiting for someone to accept its terms
const awaitingAccept = m => isPool(m) && !!m.hosted && !m.accepted && !poolDead(m);
// the result once 48 hours have passed since the first vote: a majority of everyone in the bet decides
function poolMajority(m) {
  const ps = parties(m), v = m.votes || {};
  const ts = ps.map(p => v[p] && v[p].res ? v[p].at || 0 : null).filter(x => x != null);
  if (!ts.length || now() < Math.min(...ts) + POOL_MAJ) return null;
  const c = {}; for (const p of ps) { const r = v[p] && v[p].res; if (r) c[r] = (c[r] || 0) + 1; }
  const best = Object.entries(c).sort((a, b) => b[1] - a[1])[0];
  return best && best[1] > ps.length / 2 ? best[0] : null;
}
// what each person gains or loses once it's settled (void, or nobody on the winning side, refunds everyone)
function poolNet(m) {
  memo.pn = memo.pn || {};
  if (memo.pn[m.id]) return memo.pn[m.id];
  const r = result(m), p = pool(m), net = {};
  if (!r) return (memo.pn[m.id] = null);
  const W = p.sides[r] || 0, L = p.total - W;
  if (r === 'void' || !W) { for (const x of p.rows) net[x.member] = 0; return (memo.pn[m.id] = { net, r, refund: true, W, L, share: p.total ? W / p.total : 0 }); }
  let paid = 0, top = null;
  for (const x of p.rows) {
    if (x.side === r) { const g = Math.floor(x.amount / W * L); net[x.member] = g; paid += g; if (!top || x.amount > top.amount) top = x; }
    else net[x.member] = -x.amount;
  }
  if (top) net[top.member] += L - paid; // rounding leftovers go to the biggest winner
  return (memo.pn[m.id] = { net, r, refund: false, W, L, share: W / p.total, upset: W / p.total < POOL_UPSET });
}
// what you'd win right now if your side won, after adding `add` coins to `side`
function poolPreview(m, side, add, u = S.me) {
  const p = pool(m), mine = p.by[u], amt = (mine ? mine.amount : 0) + add;
  const W = (p.sides[side] || 0) + add, L = p.total + add - W;
  return W ? Math.floor(amt / W * L) : 0;
}
// the whale cap: at most a quarter of your coins on any one pool
const poolCap = (m, u = S.me) => { const s = stats(u), mine = (pool(m).by[u] || {}).amount || 0; return Math.max(0, Math.min(Math.floor(s.bal * POOL_CAP) - mine, s.avail)); };
// parties = the people who call the outcome. 1v1: the two players. Everyone-markets: the creator, whoever accepted the terms, and anyone holding a bet.
function parties(m) {
  memo.pt = memo.pt || {};
  if (memo.pt[m.id]) return memo.pt[m.id];
  if (isPool(m)) return (memo.pt[m.id] = pool(m).rows.map(r => r.member));
  const s = new Set((m.parties || []).filter(Boolean));
  if (isGlobal(m)) for (const t of tradeIdx()[m.id] || []) if (t.status === 'matched') { if (t.yes) s.add(t.yes); if (t.no) s.add(t.no); }
  return (memo.pt[m.id] = [...s]);
}
const isParty = (m, u = S.me) => parties(m).includes(u);
// may this player trade / take part? Everyone-markets: any player. 1v1: the two players.
const inMarket = (m, u = S.me) => isGlobal(m) ? !!P(u) : (m.parties || []).includes(u);
// who can see a market: everyone-markets and open 1v1 challenges are public; a 1v1 only shows to its two players
const canSee = (m, u = S.me) => isGlobal(m) || (m.parties || []).includes(u) || (!m.accepted && !m.declined && !(m.parties || [])[1]);
const opp = (m, u = S.me) => isGlobal(m) ? null : (m.parties || []).filter(Boolean).find(x => x !== u) || null;
const oppName = m => isGlobal(m) ? 'the group' : (opp(m) ? pname(opp(m)) : 'your friend');
const mySide = (t, u = S.me) => t.yes === u ? 'y' : t.no === u ? 'n' : (t.yes ? 'n' : 'y');
const myRiskIfTaken = (t, u = S.me) => mySide(t, u) === 'y' ? t.price * (t.qty || 0) : (100 - t.price) * (t.qty || 0);
// settle moment: a date, optionally with a time. settleTs is the exact moment (ms), so both players see the same deadline in their own time zone.
const settleT = m => m.settleTs || parseDay(m.settleBy);
const fmtTime = t => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const settleStr = o => { const t = o.settleTs || parseDay(o.settleBy); return dayStr(t) + (o.settleTime ? ', ' + fmtTime(t) : ''); };
function mkSettle(date, time) {
  if (!date) return null;
  const [y, mo, d] = date.split('-').map(Number);
  const [h, mi] = (time || '').split(':').map(Number);
  const ts = time ? new Date(y, mo - 1, d, h || 0, mi || 0, 0).getTime() : new Date(y, mo - 1, d, 23, 59, 59).getTime();
  return { settleBy: date, settleTime: time || '', settleTs: ts };
}
const settleOf = o => ({ settleBy: o.settleBy, settleTime: o.settleTime || '', settleTs: o.settleTs || parseDay(o.settleBy) });
const resLabel = (m, r) => r === 'void' ? 'Void' : r === 'n' ? 'No' : r === 'y' ? 'Yes' : (outs(m).find(o => o.id === r)?.label || '?');
const ST_LABEL = { proposed: 'Proposed', open: 'Open', due: 'Ready to settle', resolving: 'Settling', disputed: 'Disputed', settled: 'Settled', declined: 'Declined' };
function status(m) {
  if (m.declined) return 'declined';
  if (isPool(m)) {
    if (!pool(m).live) return now() >= pool(m).closeAt ? 'declined' : 'proposed';
    const ps = parties(m), v = m.votes || {}, vs = ps.map(p => v[p] && v[p].res).filter(Boolean);
    if (!ps.length) return now() >= pool(m).closeAt ? 'declined' : 'open'; // accepted, but nobody has bet yet
    if (vs.length === ps.length && vs.every(x => x === vs[0])) return 'settled';
    if (vs.length && poolMajority(m)) return 'settled';
    if (vs.length === ps.length) return 'disputed';
    if (vs.length) return 'resolving';
    return Date.now() > settleT(m) ? 'due' : 'open';
  }
  if (!m.accepted) return 'proposed';
  const ps = parties(m), v = m.votes || {};
  const vs = ps.map(p => v[p] && v[p].res).filter(Boolean);
  if (ps.length >= 2 && vs.length === ps.length) return vs.every(x => x === vs[0]) ? 'settled' : 'disputed';
  if (vs.length) return 'resolving';
  if (Date.now() > settleT(m)) return 'due';
  return 'open';
}
const result = m => {
  if (status(m) !== 'settled') return null;
  if (isPool(m)) { const ps = parties(m), v = m.votes || {}, vs = ps.map(p => v[p] && v[p].res); return vs.every(x => x && x === vs[0]) ? vs[0] : poolMajority(m); }
  return m.votes[parties(m)[0]].res;
};
const settledAt = m => {
  const ts = parties(m).map(p => (m.votes && m.votes[p] && m.votes[p].res && m.votes[p].at) || 0);
  if (isPool(m) && ts.filter(Boolean).length < ts.length) return Math.min(...ts.filter(Boolean)) + POOL_MAJ;
  return Math.max(0, ...ts);
};
const tradable = m => !isPool(m) && status(m) === 'open' && inMarket(m) && !S.readOnly && (isGlobal(m) ? Object.keys(S.players).length >= 2 : (m.parties || []).filter(Boolean).length === 2);

const tradesOf = mid => { memo.to = memo.to || {}; return memo.to[mid] || (memo.to[mid] = (tradeIdx()[mid] || []).slice().sort((a, b) => (b.matchedAt || b.at) - (a.matchedAt || a.at))); };
const risk = (t, u) => u === t.yes ? t.price * (t.qty || 0) : u === t.no ? (100 - t.price) * (t.qty || 0) : 0;
const impl = (t, u) => u === t.yes ? t.price : 100 - t.price;
function tradeWinner(t) {
  const m = S.markets[t.marketId]; if (isPool(m)) return null;
  const r = m && result(m);
  if (!r || t.status !== 'matched') return null;
  if (r === 'void') return 'void';
  return r === t.oid ? t.yes : t.no;
}
function pnl(t, u) {
  const w = tradeWinner(t);
  if (!w || w === 'void' || (u !== t.yes && u !== t.no)) return 0;
  const loser = w === t.yes ? t.no : t.yes;
  const amt = risk(t, loser);
  return u === w ? amt : -amt;
}
function stats(u) {
  memo.st = memo.st || {};
  if (memo.st[u]) return memo.st[u];
  const ts = Object.values(S.trades).filter(t => t && t.status === 'matched' && (t.yes === u || t.no === u) && !isPool(S.markets[t.marketId]));
  let realized = 0, inPlay = 0, w = 0, l = 0, v = 0, open = 0; const seq = [];
  for (const t of ts) {
    const win = tradeWinner(t);
    if (!win) { inPlay += risk(t, u); open++; continue; }
    if (win === 'void') { v++; continue; }
    const p = pnl(t, u); realized += p;
    seq.push({ at: settledAt(S.markets[t.marketId]), won: win === u, p, t });
    if (win === u) w++; else l++;
  }
  // pools: coins held while betting and settling, then the result
  const pools = [];
  for (const m of mlist()) {
    if (!isPool(m) || poolDead(m)) continue;
    const mine = pool(m).by[u]; if (!mine) continue;
    pools.push({ m, stake: mine });
    const pn = poolNet(m);
    if (!pn) { inPlay += mine.amount; open++; continue; }
    if (pn.refund) { v++; continue; }
    const p = pn.net[u] || 0, won = mine.side === pn.r;
    realized += p;
    seq.push({ at: settledAt(m), won, p, t: { marketId: m.id, yes: u, no: null, price: Math.round(poolShare(m, mine.side) * 100), qty: 0, pool: true } });
    if (won) w++; else l++;
  }
  // Matchday: bets against the bank, held until the 90-minute result is in
  const fxs = fxStats(u); let fx = 0;
  inPlay += fxs.held; open += fxs.open; w += fxs.w; l += fxs.l; v += fxs.v;
  for (const x of fxs.settled) fx += x.n;
  realized += fx; seq.push(...fxs.seq);
  seq.sort((a, b) => a.at - b.at);
  // wallet: allowance, forecast bounties, bet results, bailouts and repayments, in time order
  const joined = (P(u) && P(u).joinedAt) || Date.now();
  const ev = [];
  const k0 = Math.floor((joined - MON0) / WEEK), k1 = Math.floor((Date.now() - MON0) / WEEK);
  for (let k = k0 + 1; k <= k1; k++) ev.push({ t: MON0 + k * WEEK, d: ALLOW, kind: 'allow' });
  for (const b of bounties(u)) ev.push({ t: b.t, d: b.amt, kind: 'bounty', m: b.m, s: b.s });
  for (const x of seq) ev.push(x.t.fx ? { t: x.at, d: x.p, kind: 'fx', m: { title: x.t.title }, won: x.won } : { t: x.at, d: x.p, kind: 'bet', m: S.markets[x.t.marketId], won: x.won });
  for (const l of Object.values(S.loans)) if (l && l.uid === u && l.amount > 0) ev.push({ t: l.at, d: l.amount, kind: 'loan', owe: l.owe || l.amount });
  const rs = rlState();
  for (const e of rs.ev[u] || []) ev.push({ ...e, m: { title: e.label } });
  ev.push(...svWallet(u));
  inPlay += rs.held[u] || 0;
  ev.sort((a, b) => a.t - b.t);
  let debt = 0, repaid = 0, allowance = 0, bounty = 0, loaned = 0, rl = 0, sv = 0; const events = [];
  for (const e of ev) {
    events.push(e);
    if (e.kind === 'allow') allowance += e.d;
    else if (e.kind === 'bounty') bounty += e.d;
    else if (e.kind === 'loan') { loaned += e.d; debt += e.owe; }
    else if (e.kind === 'rl') rl += e.d;
    else if (e.kind === 'sv') sv += e.d;
    if ((e.kind === 'bet' || e.kind === 'rl' || e.kind === 'fx' || e.kind === 'sv') && e.d > 0 && debt > 0) { const r = Math.min(debt, Math.ceil(e.d / 2)); debt -= r; repaid += r; events.push({ t: e.t + 1, d: -r, kind: 'repay', m: e.m }); }
  }
  const bal = START + allowance + bounty + realized + rl + sv + loaned - repaid;
  return (memo.st[u] = { u, realized, fx, rl, sv, inPlay, w, l, v, open, bal, avail: bal - inPlay, allowance, bounty, loaned, repaid, debt, events, joined, seq, ts, pools });
}
function bounties(u) {
  const out = [];
  for (const r of Object.values(S.reveals)) {
    if (!r || r.uid !== u) continue;
    const m = S.markets[r.marketId]; if (!m) continue;
    const s = brier(m, r.probs); if (s == null) continue;
    const firstVote = Math.min(...parties(m).map(p => (m.votes && m.votes[p] && m.votes[p].at) || Infinity));
    const sealed = r.at || 0;
    // only forecasts sealed a day before anyone called it, and before the settle date, earn a bounty
    if (sealed > firstVote - DAY || sealed > settleT(m)) continue;
    const amt = Math.max(0, Math.round((s - 75) * 2));
    if (amt > 0) out.push({ t: settledAt(m), amt, m, s });
  }
  return out;
}
const canBail = u => { const s = stats(u); return s.avail < BROKE && s.debt === 0; };
function needFunds(amt) {
  const s = stats(S.me);
  if (amt <= s.avail) return;
  toast(`You need ${fmtC(amt)} free coins but have ${fmtC(Math.max(0, s.avail))}. ${canBail(S.me) ? 'Grab a bailout in your Ledger, wait for' : 'Wait for'} Monday's allowance, or bet smaller.`);
  throw { code: 'funds' };
}
// matched trades between two people, indexed once per render
const pairTrades = (a, b) => {
  memo.pr = memo.pr || (() => { const o = {}; for (const t of Object.values(S.trades)) { if (!t || t.status !== 'matched' || !t.yes || !t.no || isPool(S.markets[t.marketId])) continue; const k = t.yes < t.no ? t.yes + '|' + t.no : t.no + '|' + t.yes; (o[k] = o[k] || []).push(t); } return o; })();
  return memo.pr[a < b ? a + '|' + b : b + '|' + a] || [];
};
function h2h(a, b) {
  let aw = 0, bw = 0, open = 0, settled = 0;
  for (const t of pairTrades(a, b)) {
    const w = tradeWinner(t);
    if (!w) open++; else if (w !== 'void') { settled++; if (w === a) aw++; else bw++; }
  }
  return { aw, bw, open, settled };
}
function iouList() {
  if (memo.ious) return memo.ious;
  const out = [];
  for (const t of Object.values(S.trades)) {
    if (!t || t.status !== 'matched' || !t.iou) continue;
    const w = tradeWinner(t); if (!w || w === 'void') continue;
    const m = S.markets[t.marketId], rec = S.ious[t.id] || {};
    out.push({ id: t.id, what: t.iou, creditor: w, debtor: w === t.yes ? t.no : t.yes, m, at: settledAt(m), paid: !!rec.paid, rec });
  }
  return (memo.ious = out.sort((a, b) => b.at - a.at));
}
function brier(m, probs) {
  const r = result(m); if (!r || r === 'void') return null;
  if (m.type !== 'multi') { const p = clamp((probs?.y ?? 50) / 100, 0, 1); const o = r === 'y' ? 1 : 0; return 100 * (1 - (p - o) ** 2); }
  const os = outs(m); const raw = os.map(o => Math.max(0, probs?.[o.id] ?? 0)); const s = raw.reduce((a, b) => a + b, 0);
  const q = s > 0 ? raw.map(x => x / s) : raw.map(() => 1 / os.length);
  return 100 * (1 - os.reduce((acc, o, i) => acc + (q[i] - (o.id === r ? 1 : 0)) ** 2, 0) / 2);
}
function fcStats(u) {
  const sc = [];
  for (const r of Object.values(S.reveals)) {
    if (!r || r.uid !== u) continue;
    const m = S.markets[r.marketId]; if (!m) continue;
    const s = brier(m, r.probs); if (s != null) sc.push({ s, m, r });
  }
  sc.sort((a, b) => b.s - a.s);
  return { n: sc.length, avg: sc.length ? sc.reduce((a, b) => a + b.s, 0) / sc.length : null, best: sc[0] || null, list: sc };
}
const fcPct = (m, probs) => m.type !== 'multi' ? Math.round(probs?.y ?? 0) + '%' : outs(m).map(o => o.label + ' ' + Math.round(probs?.[o.id] ?? 0) + '%').join(', ');
function streak(seq) { let best = 0, c = 0; for (const x of seq) { c = x.won ? c + 1 : 0; best = Math.max(best, c); } return best; }
function isOracle(u) {
  const mine = fcStats(u); if (mine.n < 3) return false;
  return Object.keys(S.players).every(o => o === u || (fcStats(o).avg ?? -1) <= mine.avg);
}
const ACH = [
  ['shook', 'Shook on it', 'Get your first bet matched', s => s.ts.length >= 1 || s.pools.some(x => pool(x.m).live)],
  ['first', 'First blood', 'Win your first bet', s => s.w >= 1],
  ['heater', 'Heater', 'Win 3 bets in a row', s => streak(s.seq) >= 3],
  ['called', 'Called it', 'Win a bet you took at 15% or less', s => s.seq.some(x => x.won && impl(x.t, s.u) <= 15)],
  ['dog', 'Underdog', 'Win a bet you took at 30% or less', s => s.seq.some(x => x.won && impl(x.t, s.u) <= 30)],
  ['whale', 'High roller', 'Risk 500+ coins on one bet', s => s.ts.some(t => risk(t, s.u) >= 500) || s.pools.some(x => x.stake.amount >= 500)],
  ['wolf', 'Against the crowd', 'Win a global bet when your side had under 25% of the money', s => s.seq.some(x => x.won && x.t.pool && x.t.price < 25)],
  ['degen', 'Degenerate', 'Have 5 bets open at once', s => s.open >= 5],
  ['maker', 'Market maker', 'Propose 5 markets', s => mlist().filter(m => m.createdBy === s.u).length >= 5],
  ['haggler', 'Haggler', 'Counter an offer that then got done', s => s.ts.some(t => (t.log || []).slice(1).some(x => x.by === s.u))],
  ['oracle', 'Oracle', 'Best forecast score after 3+ scored calls', s => isOracle(s.u)],
  ['good', 'Good for it', 'Pay off an IOU with photo proof', s => iouList().some(i => i.debtor === s.u && i.paid && i.rec.proof)],
  ['mouth', 'Trash talker', 'Post 10 comments', s => Object.values(S.comments).filter(c => c && c.by === s.u).length >= 10],
  ['bailout', 'Bailed out', 'Went broke and took a loan from the bank', s => s.loaned > 0],
  ['experts', 'Beat the experts', 'Win a Matchday bet the bookies gave under 25%', s => s.seq.some(x => x.won && x.t.fx && x.t.price < 25)],
  ['nostra', 'Nostradamus', 'Call the exact final score in the score predictor', s => fxExactHits(s.u) > 0],
  ['standing', 'Last one standing', 'Win a Survivor jackpot', s => svRuns().some(r => r.result && r.result.kind !== 'rollover' && (r.result.winners || []).includes(s.u))],
  ['promoted', 'Promoted', 'Rank up a Rocket League team you play on', s => Object.values(rkTeams().teams).some(T => T.lineup.includes(s.u) && T.nights.some(N => N.rankUp))],
  ['diamond', 'Diamond hands', 'Play on a Rocket League team that reaches Diamond', s => Object.values(rkTeams().teams).some(T => T.lineup.includes(s.u) && Math.max(-1, ...Object.values(T.peaks)) >= 4)],
  ['vault', 'Robbed the vault', 'Win a bet against Vinnie at 5× or more', s => (rlState().ev[s.u] || []).some(e => e.vin > 0 && e.label && e.label.startsWith('Bet vs Vinnie') && (() => { const t = S.rl_tourneys[e.tid], b = t && S.rl_bets[t.id + '--' + s.u], cx = t && rkCtx(t); return !!(b && cx && rkBetOdds(cx, b) >= 5); })())]
];
const unlocked = u => { const s = stats(u); return ACH.filter(a => { try { return a[3](s); } catch (e) { return false; } }).map(a => a[0]); };

function needs() {
  if (memo.needs) return memo.needs;
  const me = S.me, out = [];
  if (!me || !P(me)) return (memo.needs = out);
  for (const m of mlist()) {
    const st = status(m);
    if (st === 'declined') continue;
    if (m.pending && m.pending.by !== me) {
      const openSlot = m.pending.kind === 'create' && !(m.parties || [])[1] && m.createdBy !== me;
      if (inMarket(m) || openSlot) out.push({ k: 'pend', m, at: m.pending.at });
    }
    if (isPool(m) && st === 'proposed' && m.createdBy !== me && (m.hosted ? awaitingAccept(m) : bettingOpen(m)) && now() - (m.createdAt || 0) < 3 * DAY) out.push({ k: 'poolnew', m, at: m.createdAt || 0 });
    if (isParty(m) && ((['due', 'resolving'].includes(st) && !(m.votes && m.votes[me] && m.votes[me].res)) || st === 'disputed')) out.push({ k: 'settle', m, st, at: settleT(m) });
  }
  for (const t of Object.values(S.trades)) {
    const m = t && S.markets[t.marketId];
    if (m && t.status === 'offered' && status(m) === 'open' && (t.turn === me || (t.open && t.by !== me && canSee(m) && inMarket(m)))) out.push({ k: 'trade', t, m, at: t.at });
  }
  for (const i of iouList()) if (i.debtor === me && !i.paid) out.push({ k: 'iou', i, m: i.m, at: i.at });
  out.push(...rlNeeds());
  out.push(...svNeeds());
  return (memo.needs = out.sort((a, b) => b.at - a.at));
}
const needsIds = () => new Set(needs().map(n => n.m && n.m.id).filter(Boolean));

// a live, private 1v1 between two players, nobody has voted on the result yet, and nothing else is waiting
// a 1v1 becomes a pool when it goes global: only Yes/No, each player on one side, no real-life stakes riding on it
function goGlobalBlock(m) {
  if (m.type === 'multi') return 'Only Yes/No 1v1s can go global.';
  const sides = {}, ts = (tradeIdx()[m.id] || []).filter(t => t.status === 'matched');
  for (const t of ts) { (sides[t.yes] = sides[t.yes] || new Set()).add('y'); (sides[t.no] = sides[t.no] || new Set()).add('n'); }
  if (Object.values(sides).some(s => s.size > 1)) return 'You each need to be on one side to go global.';
  if (ts.some(t => t.iou)) return "Bets with a real-life stake can't go global.";
  return '';
}
const canGoGlobal = m => !!m && !isGlobal(m) && m.accepted && !m.declined && !m.pending && (m.parties || []).filter(Boolean).length === 2
  && isParty(m) && ['open', 'due'].includes(status(m)) && !Object.values(m.votes || {}).some(v => v && v.res);

// ---------- actions ----------
const now = () => Date.now();
const act = {
  async savePlayer(name, color) {
    const prev = P(S.me);
    await write('players', S.me, 'set', { name: name.slice(0, 24), color, joinedAt: prev?.joinedAt || now() });
  },
  async createMarket(d) {
    const id = newId(), t = now();
    await write('markets', id, 'set', {
      id, title: d.title, desc: d.desc || '', cat: d.cat, type: d.type, outcomes: d.outcomes, criteria: d.criteria, ...d.settle,
      scope: d.scope === 'global' ? 'global' : 'duel', createdBy: S.me, createdAt: t, parties: [S.me, d.scope === 'global' ? null : (d.opp || null)], accepted: false, declined: false,
      pending: { kind: 'create', by: S.me, at: t, probs: d.probs, criteria: d.criteria, ...d.settle, note: d.note || '' },
      history: [], votes: {}
    });
    return id;
  },
  // Update 2.1: post a global bet as a pool, with your own coins on a side
  async createPool(d) {
    if (!d.hosted) { if (d.amount < POOL_MIN) { toast(`The minimum is ${POOL_MIN} coins.`); throw { code: 'min' }; } needFunds(d.amount); }
    const id = newId(), t = now();
    await write('markets', id, 'set', {
      id, title: d.title, desc: d.desc || '', cat: d.cat, type: d.type, outcomes: d.outcomes, criteria: d.criteria, ...d.settle,
      scope: 'global', pool: true, hosted: !!d.hosted, closeAt: Math.round(d.closeAt), createdBy: S.me, createdAt: t, parties: [S.me, null], accepted: false, declined: false, pending: null, history: [], votes: {}, note: d.hosted ? (d.note || '') : ''
    });
    if (d.hosted) return id;
    await write('stakes', id + '--' + S.me, 'set', { marketId: id, member: S.me, side: d.side, amount: d.amount, note: d.note || '', at: t, log: [{ a: d.amount, at: t, note: d.note || '' }] });
    return id;
  },
  async stake(m, side, add, note) {
    const p = pool(m), mine = p.by[S.me];
    if (awaitingAccept(m)) { toast('Someone has to accept the terms before betting opens.'); throw { code: 'accept' }; }
    if (!bettingOpen(m)) { toast('Betting on this one is closed.'); throw { code: 'closed' }; }
    if (mine && mine.side !== side) { toast("You're already on " + sideLabel(m, mine.side) + ". You can't switch sides."); throw { code: 'side' }; }
    if (!m.hosted && !mine && S.me !== m.createdBy && !p.live && side === p.cside) { toast('The first person to join has to take a different side.'); throw { code: 'first' }; }
    if (!(add >= POOL_MIN)) { toast(`Put in at least ${POOL_MIN} coins.`); throw { code: 'min' }; }
    if (add > poolCap(m)) { toast(`That's over your limit for this bet (${fmtC(Math.max(0, poolCap(m)))} more). No one can put more than a quarter of their coins on one bet.`); throw { code: 'cap' }; }
    needFunds(add);
    const t = now(), amount = (mine ? mine.amount : 0) + add;
    await write('stakes', m.id + '--' + S.me, 'set', { marketId: m.id, member: S.me, side, amount, note: (note || '').slice(0, 80), at: t, log: [...((mine && mine.log) || []), { a: add, at: t, note: (note || '').slice(0, 80) }] });
    SB.confetti && SB.confetti({ colors: [pcolor(S.me), '#ffc43d'] });
  },
  async poolCancel(m) {
    if (m.createdBy !== S.me || pool(m).live) return toast(m.hosted ? 'Only the person who posted it can call it off, before anyone accepts.' : 'Only the person who posted it can call it off, before anyone takes the other side.');
    await write('markets', m.id, 'update', { declined: true, declinedBy: S.me });
    toast(m.hosted ? 'Called off.' : 'Called off. Your coins are back.');
  },
  // someone other than the poster agrees the question and rules are fair; that opens betting for everyone
  async poolAccept(m) {
    if (!awaitingAccept(m)) return toast('This one is already open, or closed.');
    if (m.createdBy === S.me) return toast("You posted it, so someone else has to accept.");
    const t = now();
    await write('markets', m.id, 'update', { accepted: true, acceptedBy: S.me, acceptedAt: t });
    stamp('Betting is open', '#7d5cf0');
    toast('Accepted. Now anyone can bet on any side.');
  },
  async acceptPending(m) {
    const p = m.pending, t = now();
    if (p.kind === 'create') {
      const other = m.createdBy === S.me ? (m.parties || [])[1] : S.me;
      await write('markets', m.id, 'update', { accepted: true, parties: [m.createdBy, other], pending: null, criteria: p.criteria || m.criteria, ...settleOf(p.settleBy ? p : m), history: [...(m.history || []), { t, probs: p.probs, by: p.by, ok: S.me, kind: 'open', note: 'Terms agreed' }] });
      toast('Shook on it. Market is live.'); SB.confetti && SB.confetti();
    } else if (p.kind === 'scope') {
      // it becomes a pool: both players' bets turn into their stakes (the database does this), then anyone can join
      await write('markets', m.id, 'update', { scope: 'global', pool: true, poolFrom: 'duel', closeAt: Math.round(Math.max(settleT(m), t + 3600000)), pending: null, scopes: [...(m.scopes || []), { from: 'duel', to: 'global', by: p.by, ok: S.me, at: t }].slice(-5) });
      if (!S.live) poolSeedLocal(m.id);
    } else if (p.kind === 'date') {
      await write('markets', m.id, 'update', { ...settleOf(p), pending: null, dates: [...(m.dates || []), { from: settleStr(m), to: settleStr(p), by: p.by, ok: S.me, at: t }].slice(-10) });
      toast('Settle date moved to ' + settleStr(p) + '.');
    } else {
      await write('markets', m.id, 'update', { pending: null, history: [...(m.history || []), { t, probs: p.probs, by: p.by, ok: S.me, kind: 'odds', note: p.note || '' }] });
      toast('New line locked in.');
    }
  },
  async counterPending(m, d) {
    const p = m.pending;
    const pend = { kind: p.kind, by: S.me, at: now(), probs: d.probs, criteria: d.criteria ?? p.criteria ?? null, settleBy: (d.settle || p).settleBy ?? null, settleTime: (d.settle || p).settleTime || '', settleTs: (d.settle || p).settleTs ?? null, note: d.note || '' };
    const patch = { pending: pend };
    if (p.kind === 'create' && m.createdBy !== S.me) patch.parties = [m.createdBy, S.me];
    await write('markets', m.id, 'update', patch);
    toast('Counter sent.');
  },
  async declinePending(m) {
    if (m.pending.kind === 'create') await write('markets', m.id, 'update', { declined: true, declinedBy: S.me, pending: null });
    else await write('markets', m.id, 'update', { pending: null });
  },
  async proposeDate(m, st, note) {
    if (parties(m).length < 2) { await write('markets', m.id, 'update', { ...st, dates: [...(m.dates || []), { from: settleStr(m), to: settleStr(st), by: S.me, ok: S.me, at: now() }].slice(-10) }); return toast('Settle date updated.'); }
    await write('markets', m.id, 'update', { pending: { kind: 'date', by: S.me, at: now(), probs: null, criteria: null, ...st, note: note || '' } });
    toast('New settle date sent to ' + oppName(m) + ' to accept.');
  },
  // a private 1v1 can go public to the whole group, but only if both players agree
  async proposeGlobal(m, note) {
    if (!canGoGlobal(m)) return toast("This bet can't go global right now.");
    const why = goGlobalBlock(m); if (why) return toast(why);
    await write('markets', m.id, 'update', { pending: { kind: 'scope', to: 'global', by: S.me, at: now(), probs: null, criteria: null, settleBy: null, note: note || '' } });
    toast('Sent to ' + oppName(m) + '. It goes global once they agree.');
  },
  async proposeOdds(m, probs, note) {
    await write('markets', m.id, 'update', { pending: { kind: 'odds', by: S.me, at: now(), probs, criteria: null, settleBy: null, note: note || '' } });
    toast('Line move sent to ' + oppName(m) + '.');
  },
  async offer(m, d) {
    needFunds(d.price * d.qty);
    const id = newId(), t = now(), o = isGlobal(m) ? (d.to || null) : opp(m);
    const yes = d.side === 'y' ? S.me : o, no = d.side === 'y' ? o : S.me;
    const price = d.side === 'y' ? d.price : 100 - d.price;
    await write('trades', id, 'set', { id, marketId: m.id, oid: d.oid, yes, no, price, qty: d.qty, iou: d.iou || '', by: S.me, turn: o, open: !o, status: 'offered', at: t, log: [{ by: S.me, price, qty: d.qty, iou: d.iou || '', at: t }] });
    toast(o ? 'Offer sent to ' + pname(o) + '.' : 'Open offer posted. The first friend to accept takes it.');
  },
  async acceptTrade(t) {
    needFunds(myRiskIfTaken(t));
    const m = S.markets[t.marketId], at = now();
    const fill = t.open ? { [t.yes ? 'no' : 'yes']: S.me, open: false } : {};
    await write('trades', t.id, 'update', { status: 'matched', matchedAt: at, turn: null, ...fill });
    t = { ...t, ...fill };
    const cp = { ...curProbs(m), [t.oid]: t.price };
    await write('markets', m.id, 'update', { history: [...(m.history || []), { t: at, probs: cp, by: t.by, ok: S.me, kind: 'trade', note: '', trade: t.id }] });
    toast('Bet matched. Good luck.');
    SB.confetti && SB.confetti({ colors: [pcolor(t.yes), pcolor(t.no), '#ffc43d'] });
  },
  async counterTrade(t, d) {
    const side = mySide(t);
    needFunds((side === 'y' ? d.price : 100 - d.price) * d.qty);
    const fill = t.open ? { [side === 'y' ? 'yes' : 'no']: S.me, open: false } : {};
    const at = now(), other = side === 'y' ? t.no : t.yes;
    await write('trades', t.id, 'update', { ...fill, price: d.price, qty: d.qty, iou: d.iou || '', by: S.me, turn: other, at, log: [...(t.log || []), { by: S.me, price: d.price, qty: d.qty, iou: d.iou || '', at }] });
    toast('Counter sent.');
  },
  declineTrade: t => write('trades', t.id, 'update', { status: 'declined', turn: null }),
  cancelTrade: t => write('trades', t.id, 'update', { status: 'cancelled', turn: null }),
  async vote(m, res) {
    await write('markets', m.id, 'update', { votes: { [S.me]: { res, at: now() } } });
  },
  unvote: m => write('markets', m.id, 'update', { votes: { [S.me]: null } }),
  editMeta(m, title, cat, desc) {
    const patch = {};
    if (desc != null && desc !== (m.desc || '')) patch.desc = desc.slice(0, 300);
    if (title !== m.title) { patch.title = title.slice(0, 120); patch.renames = [...(m.renames || []), { from: m.title, to: patch.title, by: S.me, at: now() }].slice(-10); }
    if (cat !== m.cat) patch.cat = cat;
    return Object.keys(patch).length ? write('markets', m.id, 'update', patch) : Promise.resolve();
  },
  async comment(mid, text) {
    const id = newId();
    await write('comments', id, 'set', { id, marketId: mid, by: S.me, text: text.slice(0, 600), at: now(), react: {} });
  },
  delComment: c => write('comments', c.id, 'delete'),
  async react(c, e) {
    const cur = (c.react && c.react[e]) || [];
    const next = cur.includes(S.me) ? cur.filter(x => x !== S.me) : [...cur, S.me];
    await write('comments', c.id, 'update', { react: { [e]: next } });
  },
  async seal(m, probs) {
    const t = now();
    if (S.as) return toast("Test players can't seal secret forecasts.");
    await write('fc', m.id, 'set', { marketId: m.id, probs, at: t });
    await write('seals', m.id + '--' + S.me, 'set', { marketId: m.id, uid: S.me, at: t });
    toast('Forecast sealed. Nobody sees it until the market settles.');
  },
  reveal: (mid, fc) => write('reveals', mid + '--' + S.me, 'set', { marketId: mid, uid: S.me, probs: fc.probs, at: fc.at || now() }),
  markPaid: (i, note, proof) => write('ious', i.id, 'set', { marketId: i.m ? i.m.id : null, paid: true, by: S.me, at: now(), note: note || '', proof: proof || null }),
  unpay: i => write('ious', i.id, 'delete'),
  async bailout() {
    if (!canBail(S.me)) return toast("You're not broke enough for a bailout.");
    const id = newId();
    await write('loans', id, 'set', { id, uid: S.me, amount: LOAN, owe: LOAN_OWE, at: now() });
    stamp('Bailed out', 'var(--no)'); coinBurst(null, 16);
    toast('Bailout approved: +' + fmtC(LOAN) + ' coins. Half of every win goes to the bank until ' + fmtC(LOAN_OWE) + ' is repaid.');
  }
};

// ---------- auto-reveal sealed forecasts after settlement ----------
const revealed = new Set();
function autoReveal() {
  if (!S.me || S.readOnly || S.as) return;
  for (const [mid, fc] of Object.entries(S.myFc)) {
    const m = S.markets[mid];
    if (!m || !fc || status(m) !== 'settled' || S.reveals[mid + '--' + S.me] || revealed.has(mid)) continue;
    revealed.add(mid);
    act.reveal(mid, fc).catch(() => revealed.delete(mid));
  }
}

// demo mode: what the database does when a 1v1 becomes a pool
function poolSeedLocal(mid) {
  const sums = {};
  for (const t of tradeIdx()[mid] || []) {
    if (t.status === 'offered') S.trades[t.id] = { ...t, status: 'cancelled' };
    if (t.status !== 'matched') continue;
    if (t.yes) { const k = t.yes + '|y'; sums[k] = (sums[k] || 0) + t.price * t.qty; }
    if (t.no) { const k = t.no + '|n'; sums[k] = (sums[k] || 0) + (100 - t.price) * t.qty; }
  }
  for (const [k, a] of Object.entries(sums)) { const [u, side] = k.split('|'); const id = mid + '--' + u; if (!S.stakes[id] && a > 0) S.stakes[id] = { id, marketId: mid, member: u, side, amount: a, seed: true, note: '', at: now(), log: [{ a, at: now(), note: '' }] }; }
  bump('stakes'); bump('trades'); schedule();
}

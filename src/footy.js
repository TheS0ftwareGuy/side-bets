// ---------- Update 3: Matchday. Premier League and Champions League games, bets against the bank ----------
// Games come from the footy-sync function (fx_matches). A group picks which games to bet on (fx_games); bets
// (fx_bets) lock the bank's odds when they're placed, close 5 minutes before kickoff, and settle on the
// 90-minute score with no voting. Called-off games refund everyone.
const FX_CLOSE = 5 * 60000, FX_MIN = 10, FX_CAP = 0.25;
const FX_LIVE = ['1H', 'HT', '2H', 'ET', 'BT', 'P', 'LIVE', 'INT', 'SUSP'];
const FX_FINAL = ['FT', 'AET', 'PEN'];
const FX_OFF = ['PST', 'CANC', 'ABD', 'AWD', 'WO'];
const FX_LG = { PL: { name: 'Premier League', short: 'PL', c: '#8b3dff' }, CL: { name: 'Champions League', short: 'UCL', c: '#2346d8' } };
const FX_PICK = { h: 'Home win', d: 'Draw', a: 'Away win' };

// team names, short codes and colours (no crests: just colours and short names)
const FX_TEAMS = [
  ['arsenal', 'Arsenal', 'ARS', '#ef0107', '#ffffff'], ['aston villa', 'Aston Villa', 'AVL', '#670e36', '#95bfe5'], ['bournemouth', 'Bournemouth', 'BOU', '#da291c', '#111111'],
  ['brentford', 'Brentford', 'BRE', '#e30613', '#ffffff'], ['brighton', 'Brighton', 'BHA', '#0057b8', '#ffffff'], ['burnley', 'Burnley', 'BUR', '#6c1d45', '#99d6ea'],
  ['chelsea', 'Chelsea', 'CHE', '#034694', '#ffffff'], ['coventry', 'Coventry', 'COV', '#59cbe8', '#ffffff'], ['crystal palace', 'Palace', 'CRY', '#1b458f', '#c4122e'],
  ['everton', 'Everton', 'EVE', '#003399', '#ffffff'], ['fulham', 'Fulham', 'FUL', '#111111', '#ffffff'], ['hull', 'Hull', 'HUL', '#f5a12d', '#111111'],
  ['ipswich', 'Ipswich', 'IPS', '#0044a9', '#ffffff'], ['leeds', 'Leeds', 'LEE', '#1d428a', '#ffcd00'], ['leicester', 'Leicester', 'LEI', '#003090', '#fdbe11'],
  ['liverpool', 'Liverpool', 'LIV', '#c8102e', '#00b2a9'], ['manchester city', 'Man City', 'MCI', '#6cabdd', '#1c2c5b'], ['manchester united', 'Man Utd', 'MUN', '#da291c', '#fbe122'],
  ['middlesbrough', 'Boro', 'MID', '#e11b22', '#ffffff'], ['newcastle', 'Newcastle', 'NEW', '#241f20', '#ffffff'], ['nottingham forest', "Nott'm Forest", 'NFO', '#dd0000', '#ffffff'],
  ['sheffield united', 'Sheff Utd', 'SHU', '#ee2737', '#111111'], ['southampton', 'Southampton', 'SOU', '#d71920', '#ffffff'], ['sunderland', 'Sunderland', 'SUN', '#eb172b', '#ffffff'],
  ['tottenham', 'Spurs', 'TOT', '#132257', '#ffffff'], ['west ham', 'West Ham', 'WHU', '#7a263a', '#1bb1e7'], ['wolverhampton', 'Wolves', 'WOL', '#fdb913', '#231f20'],
  ['real madrid', 'Real Madrid', 'RMA', '#febe10', '#00529f'], ['barcelona', 'Barcelona', 'BAR', '#a50044', '#004d98'], ['atletico', 'Atlético', 'ATM', '#cb3524', '#272e61'],
  ['athletic', 'Athletic Club', 'ATH', '#ee2523', '#ffffff'], ['villarreal', 'Villarreal', 'VIL', '#ffe667', '#005187'], ['real sociedad', 'Real Sociedad', 'RSO', '#0067b1', '#ffffff'],
  ['sevilla', 'Sevilla', 'SEV', '#d71920', '#ffffff'], ['girona', 'Girona', 'GIR', '#cd2534', '#ffffff'], ['bayern', 'Bayern', 'BAY', '#dc052d', '#0066b2'],
  ['dortmund', 'Dortmund', 'BVB', '#fde100', '#111111'], ['leverkusen', 'Leverkusen', 'B04', '#e32221', '#111111'], ['leipzig', 'Leipzig', 'RBL', '#dd0741', '#ffffff'],
  ['stuttgart', 'Stuttgart', 'VFB', '#e32219', '#ffffff'], ['frankfurt', 'Frankfurt', 'SGE', '#e1000f', '#111111'], ['paris', 'PSG', 'PSG', '#004170', '#da291c'],
  ['marseille', 'Marseille', 'OM', '#2faee0', '#ffffff'], ['monaco', 'Monaco', 'ASM', '#e51b22', '#ffffff'], ['lille', 'Lille', 'LIL', '#e01e13', '#20325f'],
  ['lyon', 'Lyon', 'OL', '#1b3f8b', '#da0812'], ['lens', 'Lens', 'RCL', '#fff200', '#e30613'], ['nice', 'Nice', 'NIC', '#c8102e', '#111111'],
  ['inter', 'Inter', 'INT', '#0068a8', '#111111'], ['milan', 'Milan', 'MIL', '#fb090b', '#111111'], ['juventus', 'Juventus', 'JUV', '#111111', '#ffffff'],
  ['napoli', 'Napoli', 'NAP', '#12a0d7', '#ffffff'], ['atalanta', 'Atalanta', 'ATA', '#1e71b8', '#111111'], ['roma', 'Roma', 'ROM', '#8e1f2f', '#f0bc42'],
  ['lazio', 'Lazio', 'LAZ', '#87d8f7', '#ffffff'], ['bologna', 'Bologna', 'BOL', '#1a2f48', '#a21c26'], ['como', 'Como', 'COM', '#1c5aa8', '#ffffff'],
  ['benfica', 'Benfica', 'SLB', '#e83030', '#ffffff'], ['porto', 'Porto', 'POR', '#003893', '#ffffff'], ['sporting', 'Sporting', 'SCP', '#008057', '#ffffff'],
  ['braga', 'Braga', 'BRA', '#dc0b15', '#ffffff'], ['psv', 'PSV', 'PSV', '#ed1c24', '#ffffff'], ['ajax', 'Ajax', 'AJA', '#d2122e', '#ffffff'],
  ['feyenoord', 'Feyenoord', 'FEY', '#e30613', '#111111'], ['celtic', 'Celtic', 'CEL', '#018749', '#ffffff'], ['rangers', 'Rangers', 'RAN', '#1b458f', '#ffffff'],
  ['brugge', 'Club Brugge', 'CLB', '#0067ce', '#111111'], ['union', 'Union SG', 'USG', '#ffd700', '#003a80'], ['galatasaray', 'Galatasaray', 'GAL', '#a90432', '#fdb912'],
  ['fenerbahce', 'Fenerbahçe', 'FEN', '#002d72', '#ffed00'], ['besiktas', 'Beşiktaş', 'BJK', '#111111', '#ffffff'], ['shakhtar', 'Shakhtar', 'SHA', '#f26522', '#111111'],
  ['slavia', 'Slavia Praha', 'SLA', '#c8102e', '#ffffff'], ['sparta', 'Sparta Praha', 'SPA', '#8b1a1a', '#ffffff'], ['olympiacos', 'Olympiacos', 'OLY', '#e2001a', '#ffffff'],
  ['copenhagen', 'Copenhagen', 'FCK', '#ffffff', '#1d3e8c'], ['kobenhavn', 'Copenhagen', 'FCK', '#ffffff', '#1d3e8c'], ['salzburg', 'Salzburg', 'RBS', '#d1003f', '#ffffff'],
  ['young boys', 'Young Boys', 'YB', '#ffd200', '#111111'], ['dinamo zagreb', 'Dinamo Zagreb', 'DZG', '#0a3ea3', '#ffffff'], ['red star', 'Red Star', 'CZV', '#e32219', '#ffffff'],
  ['crvena', 'Red Star', 'CZV', '#e32219', '#ffffff'], ['bodo', 'Bodø/Glimt', 'BOD', '#ffd200', '#111111'], ['qarabag', 'Qarabağ', 'QAR', '#111111', '#ffffff'],
  ['kairat', 'Kairat', 'KAI', '#fdd116', '#111111'], ['pafos', 'Pafos', 'PAF', '#0a3d91', '#ffffff'], ['ludogorets', 'Ludogorets', 'LUD', '#0c8f3d', '#ffffff'],
  ['midtjylland', 'Midtjylland', 'FCM', '#111111', '#e30613'], ['twente', 'Twente', 'TWE', '#e2001a', '#ffffff'], ['anderlecht', 'Anderlecht', 'AND', '#4b2c84', '#ffffff']
];
function fxTeam(t) {
  const name = (t && t.name) || '?';
  memo.ft = memo.ft || {};
  if (memo.ft[name]) return memo.ft[name];
  const k = name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const hit = FX_TEAMS.find(r => k.includes(r[0]));
  if (hit) return (memo.ft[name] = { name: hit[1], full: name, code: hit[2], c: hit[3], c2: hit[4] });
  let h = 0; for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const w = name.replace(/\b(fc|afc|cf|sc|ac|club|de)\b/gi, '').trim().split(/\s+/).sort((a, b) => b.length - a.length)[0] || name;
  return (memo.ft[name] = { name: name.length > 16 ? w : name, full: name, code: w.slice(0, 3).toUpperCase(), c: `hsl(${h % 360} 62% 45%)`, c2: '#ffffff' });
}
const fxM = id => S.fx_matches[id];
const fxList = () => Object.values(S.fx_matches || {}).filter(Boolean);
const fxLabel = (m, p) => p === 'd' ? 'Draw' : fxTeam(p === 'h' ? m.home : m.away).name;
const fxLong = (m, p) => p === 'd' ? 'a draw' : fxTeam(p === 'h' ? m.home : m.away).name + ' to win';
const fxColor = (m, p) => p === 'd' ? '#8a94a3' : fxTeam(p === 'h' ? m.home : m.away).c;
const fxTitle = m => fxTeam(m.home).name + ' vs ' + fxTeam(m.away).name;

// where a game is: open for bets, closed (last 5 minutes before kickoff), live, final, or called off
function fxState(m) {
  if (!m) return 'void';
  if (m.void || FX_OFF.includes(m.status)) return 'void';
  if (FX_FINAL.includes(m.status)) return 'final';
  if (FX_LIVE.includes(m.status)) return 'live';
  if (now() >= m.kickoff - FX_CLOSE) return now() >= m.kickoff ? 'starting' : 'closed';
  return 'open';
}
const fxOdds = m => (m && m.odds && m.odds.h ? m.odds : null);
const fxBettable = m => fxState(m) === 'open' && !!fxOdds(m);
const fxOddsFor = (m, p) => { const o = fxOdds(m); if (!o) return null; return m.boost && m.boost.pick === p ? Math.max(o[p], m.boost.odds) : o[p]; };
// the 90-minute result (extra time and penalties don't count)
function fxResult(m) {
  const st = fxState(m);
  if (st === 'void') return 'void';
  if (st !== 'final') return null;
  const s = m.ft && m.ft.h != null ? m.ft : m.score;
  if (!s || s.h == null) return null;
  return s.h > s.a ? 'h' : s.h < s.a ? 'a' : 'd';
}
// the match clock: the feed's minute, nudged forward between syncs so it keeps moving
function fxClock(m) {
  const st = fxState(m);
  if (st === 'final') return { t: 90, label: 'FT' };
  if (st !== 'live') return { t: 0, label: '' };
  if (m.status === 'HT') return { t: 45, label: 'HT' };
  if (m.status === 'BT') return { t: 90, label: 'ET break' };
  if (m.status === 'P') return { t: 90, label: 'Pens' };
  if (m.status === 'SUSP' || m.status === 'INT') return { t: m.elapsed || 0, label: 'Paused' };
  const drift = Math.max(0, Math.floor((now() - (m.syncedAt || now())) / 60000));
  const e = (m.elapsed || 0) + (m.extra || 0) + Math.min(drift, 12);
  const cap = m.status === '1H' ? 45 : m.status === 'ET' ? 120 : 90;
  return { t: Math.min(e, cap), label: e > cap ? `${cap}+${e - cap}'` : `${e}'` };
}

// group data, indexed once per render
const fxBetIdx = () => memo.fxb || (memo.fxb = (() => { const o = {}; for (const b of Object.values(S.fx_bets || {})) if (b && b.matchId) (o[b.matchId] = o[b.matchId] || []).push(b); for (const k in o) o[k].sort((a, b) => (a.at || 0) - (b.at || 0)); return o; })());
const fxBetsOf = mid => fxBetIdx()[mid] || [];
const fxGameIdx = () => memo.fxg || (memo.fxg = (() => { const o = {}; for (const g of Object.values(S.fx_games || {})) if (g && g.matchId) o[g.matchId] = g; return o; })());
const fxInGroup = mid => !!fxGameIdx()[mid] || fxBetsOf(mid).length > 0;
const fxMyPick = (mid, u = S.me) => { const b = fxBetsOf(mid).find(x => x.member === u); return b ? b.pick : null; };
const fxMine = (mid, u = S.me) => fxBetsOf(mid).filter(x => x.member === u);
function fxNet(b) {
  const r = fxResult(fxM(b.matchId));
  if (!r) return null;
  if (r === 'void') return 0;
  return r === b.pick ? Math.round(b.amount * b.odds) - b.amount : -b.amount;
}
// everyone's Matchday coins: held while a game is undecided, then the result
function fxStats(u) {
  memo.fxs = memo.fxs || {};
  if (memo.fxs[u]) return memo.fxs[u];
  let held = 0, w = 0, l = 0, v = 0, open = 0;
  const ev = [], seq = [], settled = [];
  for (const b of Object.values(S.fx_bets || {})) {
    if (!b || b.member !== u) continue;
    const m = fxM(b.matchId), n = fxNet(b);
    if (n == null) { held += b.amount; open++; continue; }
    const t = Math.max(m ? m.kickoff + 110 * 60000 : b.at, b.at || 0);
    const r = fxResult(m);
    if (r === 'void') { v++; continue; }
    const won = n > 0;
    if (won) w++; else l++;
    const title = m ? fxTitle(m) : 'Matchday';
    settled.push({ b, m, n, won, t });
    ev.push({ t, d: n, kind: 'fx', m: { title }, won });
    seq.push({ at: t, won, p: n, t: { fx: true, marketId: null, yes: u, no: null, price: Math.round((b.prob || 1 / b.odds) * 100), qty: 0, title } });
  }
  return (memo.fxs[u] = { held, w, l, v, open, ev, seq, settled });
}
// the bank's side of the group's bets: what it took and paid
function fxBank(sinceT = 0) {
  let net = 0, paid = 0, took = 0; const by = {};
  for (const b of Object.values(S.fx_bets || {})) {
    if (!b) continue; const n = fxNet(b); if (n == null) continue;
    const m = fxM(b.matchId); if (m && m.kickoff < sinceT) continue;
    net -= n; if (n > 0) paid += n; else took -= n;
    by[b.member] = (by[b.member] || 0) + n;
  }
  return { net, paid, took, by };
}

// ---------- live chances: pre-match odds, plus the score, the minute and red cards ----------
const fxFact = [1, 1, 2, 6, 24, 120, 720, 5040, 40320, 362880, 3628800];
function fxOutcome(lh, la, sh = 0, sa = 0) {
  const ph = [], pa = [];
  for (let k = 0; k <= 10; k++) { ph.push(Math.exp(-lh) * lh ** k / fxFact[k]); pa.push(Math.exp(-la) * la ** k / fxFact[k]); }
  let h = 0, d = 0, a = 0;
  for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) { const p = ph[i] * pa[j], x = sh + i, y = sa + j; if (x > y) h += p; else if (x === y) d += p; else a += p; }
  const s = h + d + a || 1;
  return { h: h / s, d: d / s, a: a / s };
}
// find the expected goals for each side that match the bookmakers' chances
const fxFitCache = {};
function fxFit(p) {
  const key = [p.h, p.d, p.a].map(x => (+x).toFixed(3)).join('|');
  if (fxFitCache[key]) return fxFitCache[key];
  let best = null, bs = Infinity;
  for (let lh = 0.15; lh <= 3.6; lh += 0.05) for (let la = 0.15; la <= 3.6; la += 0.05) {
    const o = fxOutcome(lh, la), e = (o.h - p.h) ** 2 + (o.d - p.d) ** 2 + (o.a - p.a) ** 2;
    if (e < bs) { bs = e; best = { lh, la }; }
  }
  return (fxFitCache[key] = best);
}
const fxPre = m => (m && m.probs && m.probs.h ? m.probs : null);
function fxLive(m) {
  const pre = fxPre(m), st = fxState(m);
  const r = fxResult(m);
  if (r && r !== 'void') return { h: r === 'h' ? 1 : 0, d: r === 'd' ? 1 : 0, a: r === 'a' ? 1 : 0 };
  if (st !== 'live' || !pre) return pre;
  // in extra time or penalties the 90-minute result is already in
  if (['ET', 'BT', 'P'].includes(m.status)) { const s = m.ft && m.ft.h != null ? m.ft : m.score; return { h: +(s.h > s.a), d: +(s.h === s.a), a: +(s.h < s.a) }; }
  const fit = fxFit(pre), t = Math.min(90, fxClock(m).t), left = Math.max(0.015, (90 - t) / 90);
  const reds = { h: 0, a: 0 }; for (const e of m.events || []) if (e.type === 'red') reds[e.team]++;
  const lh = fit.lh * 0.72 ** reds.h * 1.12 ** reds.a, la = fit.la * 0.72 ** reds.a * 1.12 ** reds.h;
  return fxOutcome(lh * left, la * left, (m.score && m.score.h) || 0, (m.score && m.score.a) || 0);
}
const fxPct = x => Math.round((x || 0) * 100);

// ---------- actions ----------
// the most you can still put on this game: a quarter of your coins, minus what's already on it
const fxRoom = (m, u = S.me) => { const s = stats(u), mineIn = fxMine(m.id, u).reduce((a, b) => a + b.amount, 0); return Math.max(0, Math.min(Math.floor(s.bal * FX_CAP) - mineIn, s.avail)); };
Object.assign(act, {
  async fxBet(m, pick, amount) {
    if (!fxBettable(m)) { toast(fxOdds(m) ? 'Betting on this game is closed.' : "The odds for this game aren't in yet."); throw { code: 'closed' }; }
    const prev = fxMyPick(m.id);
    if (prev && prev !== pick) { toast(`You're already on ${fxLabel(m, prev)}. You can only add to the same pick.`); throw { code: 'side' }; }
    if (!(amount >= FX_MIN)) { toast(`The minimum is ${FX_MIN} coins.`); throw { code: 'min' }; }
    if (amount > fxRoom(m)) { toast(`That's over your limit for this game (${fmtC(Math.max(0, fxRoom(m)))} more). Nobody puts more than a quarter of their coins on one game.`); throw { code: 'cap' }; }
    needFunds(amount);
    const odds = fxOddsFor(m, pick), t = now();
    if (S.live) {
      const { data, error } = await supa.rpc('fx_bet', { p_group: S.group, p_member: S.me, p_match: m.id, p_pick: pick, p_amount: Math.floor(amount) });
      if (error) { toast(String(error.message || 'That bet didn\'t go through.').replace(/^.*?: /, '')); throw error; }
      S.fx_bets[data.id] = { ...data };
      const gid = S.group + '--' + m.id; if (!S.fx_games[gid]) S.fx_games[gid] = { id: gid, matchId: m.id, by: S.me, at: t };
      bump('fx_bets'); bump('fx_games'); schedule();
      return data;
    }
    const id = 'fb_' + newId();
    S.fx_bets[id] = { id, matchId: m.id, member: S.me, pick, amount: Math.floor(amount), odds, prob: m.probs ? m.probs[pick] : 1 / odds, boost: !!(m.boost && m.boost.pick === pick), at: t };
    const gid = 'demo--' + m.id; if (!S.fx_games[gid]) S.fx_games[gid] = { id: gid, matchId: m.id, by: S.me, at: t };
    bump('fx_bets'); bump('fx_games'); schedule();
    return S.fx_bets[id];
  },
  async fxSay(m, text) {
    if (!m) return;
    const id = 'fxc_' + newId();
    await write('comments', id, 'set', { id, fx: m.id, by: S.me, text: text.slice(0, 600), at: now(), react: {} });
  },
  async fxPredict(m, h, a) {
    if (!m || now() >= m.kickoff || fxState(m) !== 'open' && fxState(m) !== 'closed') { toast('Calls closed at kickoff.'); throw { code: 'closed' }; }
    const id = (S.live ? S.group : 'demo') + '--' + m.id + '--' + S.me;
    await write('fx_preds', id, 'set', { matchId: m.id, member: S.me, h: Math.max(0, Math.min(20, h | 0)), a: Math.max(0, Math.min(20, a | 0)), at: now() });
  },
  async fxBring(m) {
    if (fxInGroup(m.id)) return;
    const gid = (S.live ? S.group : 'demo') + '--' + m.id;
    await write('fx_games', gid, 'set', { matchId: m.id, by: S.me, at: now() });
  }
});

// ---------- demo: a weekend of games, one of them live and moving ----------
const fxPrice = p => Math.min(10, Math.max(1.05, Math.round(100 / (p * 1.05)) / 100));
let fxSim = null;
// a kickoff at a Toronto clock time, `days` from today (or the next slot after `after`)
function fxAt(days, hm, after = 0) {
  const t = now() + days * DAY, k = fxDayKey(t).split('-').map(Number), [h, mi] = hm.split(':').map(Number);
  const guess = Date.UTC(k[0], k[1] - 1, k[2], h, mi), off = (() => { const p = tzParts(guess, FX_TZ); return Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute) - guess; })();
  const at = guess - off;
  return after && at < after ? fxAt(days + 1, hm, after) : at;
}
function fxDemo(n, ids) {
  const [Y, J, MY, SM, AV] = ids, M = {}, H = 3600000;
  const g = (id, lg, home, away, ko, pr, x = {}) => {
    const probs = pr ? { h: pr[0], d: pr[1], a: pr[2] } : null;
    M[id] = { id, league: lg, kickoff: ko, status: 'NS', home: { name: home }, away: { name: away }, score: { h: null, a: null }, ft: null, round: lg === 'PL' ? 'Regular Season - 15' : 'League Stage - 6', probs, odds: probs ? { h: fxPrice(probs.h), d: fxPrice(probs.d), a: fxPrice(probs.a) } : null, syncedAt: n, events: [], ...x };
  };
  const fin = (h, a, ev = []) => ({ status: 'FT', score: { h, a }, ft: { h, a }, elapsed: 90, events: ev, endAt: 0 });
  g('dm-live', 'PL', 'Arsenal', 'Chelsea', n - 36 * 60000, [0.52, 0.25, 0.23], { status: '1H', elapsed: 34, score: { h: 0, a: 0 } });
  g('dm-soon', 'PL', 'Liverpool', 'Manchester City', n + 4 * 60000 + 20000, [0.44, 0.25, 0.31]);
  g('dm-mu', 'PL', 'Manchester United', 'Tottenham', Math.max(n + 2.5 * H, ['12:30', '15:00', '17:30', '20:00'].map(x => fxAt(0, x)).find(t => t > n + 2.5 * H) || fxAt(1, '9:00')), [0.45, 0.26, 0.29]);
  g('dm-new', 'PL', 'Newcastle', 'Aston Villa', fxAt(1, '9:00', n + 6 * H), [0.47, 0.26, 0.27]);
  g('dm-bha', 'PL', 'Brighton', 'West Ham', fxAt(1, '9:00', n + 6 * H), [0.5, 0.26, 0.24]);
  g('dm-eve', 'PL', 'Everton', 'Fulham', fxAt(1, '11:30', n + 6 * H), [0.38, 0.29, 0.33]);
  g('dm-rma', 'CL', 'Real Madrid', 'Bayern München', fxAt(3, '15:00'), [0.41, 0.24, 0.35]);
  g('dm-psg', 'CL', 'Paris Saint Germain', 'Inter', fxAt(3, '15:00'), [0.48, 0.26, 0.26]);
  g('dm-bar', 'CL', 'Barcelona', 'Benfica', fxAt(3, '12:45'), [0.68, 0.18, 0.14]);
  g('dm-mci', 'CL', 'Manchester City', 'Borussia Dortmund', fxAt(4, '15:00'), [0.62, 0.21, 0.17]);
  g('dm-ars', 'CL', 'Arsenal', 'Juventus', fxAt(4, '15:00'), [0.57, 0.24, 0.19]);
  g('dm-atm', 'CL', 'Atletico Madrid', 'Sporting CP', fxAt(4, '12:45'), null);
  g('dm-tot', 'PL', 'Tottenham', 'Brentford', fxAt(-1, '15:00'), [0.55, 0.23, 0.22], fin(1, 2, [{ t: 22, type: 'goal', team: 'h' }, { t: 61, type: 'goal', team: 'a' }, { t: 88, type: 'goal', team: 'a' }]));
  g('dm-che', 'PL', 'Chelsea', 'Leeds', fxAt(-2, '14:30'), [0.64, 0.21, 0.15], fin(3, 0, [{ t: 12, type: 'goal', team: 'h' }, { t: 40, type: 'goal', team: 'h' }, { t: 77, type: 'goal', team: 'h' }]));
  g('dm-wol', 'PL', 'Wolverhampton', 'Bournemouth', fxAt(-1, '10:00'), [0.36, 0.28, 0.36], { status: 'PST', void: true });
  g('dm-mci2', 'PL', 'Manchester City', 'Fulham', fxAt(-2, '15:15'), [0.74, 0.16, 0.1], fin(2, 2, [{ t: 9, type: 'goal', team: 'h' }, { t: 33, type: 'goal', team: 'a' }, { t: 70, type: 'goal', team: 'a' }, { t: 90, x: 4, type: 'goal', team: 'h' }]));
  for (const m of Object.values(M)) { if (m.endAt === 0) m.endAt = m.kickoff + 115 * 60000; m.rk = m.league === 'CL' ? 'cl-md6' : m.kickoff < n - 6 * H ? 'pl-14' : 'pl-15'; m.rn = m.league === 'CL' ? 6 : m.rk === 'pl-14' ? 14 : 15; }
  const B = {}, bet = (mid, u, pick, amount, ago) => { const m = M[mid], id = 'fb_' + mid + '_' + u; B[id] = { id, matchId: mid, member: u, pick, amount, odds: m.odds[pick], prob: m.probs[pick], boost: false, at: Math.min(m.kickoff - ago, n - 60000) }; };
  bet('dm-live', Y, 'h', 150, 5 * H); bet('dm-live', J, 'a', 200, 4 * H); bet('dm-live', MY, 'd', 80, 2 * H); bet('dm-live', SM, 'h', 60, H);
  bet('dm-soon', J, 'h', 100, 3 * H); bet('dm-soon', AV, 'a', 120, H);
  bet('dm-mu', MY, 'a', 50, 4 * H);
  bet('dm-tot', Y, 'a', 100, 6 * H); bet('dm-tot', J, 'h', 150, 3 * H);
  bet('dm-che', MY, 'h', 100, 8 * H); bet('dm-che', Y, 'd', 50, 2 * H);
  bet('dm-wol', SM, 'h', 40, 5 * H);
  const G = {}; for (const mid of ['dm-live', 'dm-soon', 'dm-mu', 'dm-rma', 'dm-tot', 'dm-che', 'dm-wol']) G['demo--' + mid] = { id: 'demo--' + mid, matchId: mid, by: mid === 'dm-rma' ? J : Y, at: M[mid].kickoff - DAY };
  M['dm-bar'].boost = { pick: 'h', odds: Math.min(10, Math.round(M['dm-bar'].odds.h * 125) / 100), was: M['dm-bar'].odds.h };
  S.fx_matches = M; S.fx_bets = B; S.fx_games = G;
  // Survivor: a Premier League run three rounds in, and a Champions League run waiting on you
  const pk = (team) => ({ team });
  S.sv_runs = {
    'sv-demo-pl': { id: 'sv-demo-pl', status: 'active', league: 'PL', createdBy: J, createdAt: n - 17 * DAY, activatedAt: n - 16 * DAY, members: [Y, J, MY, SM, AV].sort(), agree: { [Y]: 1, [J]: 1, [MY]: 1, [SM]: 1, [AV]: 1 },
      backs: { [AV]: { at: n - 8 * DAY } },
      rounds: {
        'pl-13': { first: n - 9 * DAY, picks: { [Y]: pk('Liverpool'), [J]: pk('Arsenal'), [MY]: pk('Chelsea'), [SM]: pk('Newcastle'), [AV]: pk('Wolverhampton') }, out: [AV], auto: [] },
        'pl-14': { first: n - 3 * DAY - 2 * H, picks: { [Y]: pk('Brentford'), [J]: pk('Chelsea'), [MY]: pk('Manchester City'), [SM]: pk('Tottenham'), [AV]: pk('Chelsea') }, out: [MY, SM], auto: [SM] }
      } },
    'sv-demo-cl': { id: 'sv-demo-cl', status: 'proposed', league: 'CL', createdBy: J, createdAt: n - 5 * H, agree: { [J]: n - 5 * H, [MY]: n - 4 * H, [SM]: n - 3 * H, [AV]: n - 2 * H } }
  };
  S.sv_picks = {
    ['sv-demo-pl--' + J + '--pl-15']: { id: 'sv-demo-pl--' + J + '--pl-15', runId: 'sv-demo-pl', member: J, round: 'pl-15', matchId: 'dm-soon', side: 'h', team: 'Liverpool', phase: 'lg', at: n - 3 * H },
    ['sv-demo-pl--' + AV + '--pl-15']: { id: 'sv-demo-pl--' + AV + '--pl-15', runId: 'sv-demo-pl', member: AV, round: 'pl-15', matchId: 'dm-live', side: 'h', team: 'Arsenal', phase: 'lg', at: n - 5 * H }
  };
  S.fx_preds = {}; const call = (mid, u, h, a) => { const id = 'demo--' + mid + '--' + u; S.fx_preds[id] = { id, matchId: mid, member: u, h, a, at: n - 3 * H }; };
  call('dm-live', J, 1, 2); call('dm-live', MY, 1, 1); call('dm-live', SM, 2, 1); call('dm-tot', Y, 1, 2); call('dm-tot', J, 2, 0); call('dm-mu', MY, 0, 2);
  const say = (mid, u, text, ago) => { const id = 'fxc_' + mid + u + ago; S.comments[id] = { id, fx: mid, by: u, text, at: n - ago, react: {} }; };
  say('dm-live', J, 'Chelsea at 4.14 is daylight robbery. Free money.', 2 * H); say('dm-live', Y, 'Enjoy donating to Vinnie', 1.5 * H); say('dm-live', MY, 'Draw. Always the draw.', 50 * 60000);
  fxSim = { t0: n };
}
// the live demo game runs about 25 times faster than real life: 1 game minute every 2.5 seconds
const FX_SIM_EV = [[39, 'goal', 'h'], [58, 'red', 'a'], [71, 'goal', 'a'], [86, 'goal', 'h']];
function fxDemoTick() {
  if (!S.demo || !fxSim) return;
  const changed = [];
  const put = (id, patch) => { const prev = S.fx_matches[id]; if (!prev) return; const m = { ...prev, ...patch }; if (JSON.stringify([prev.status, prev.elapsed, prev.extra, prev.score, (prev.events || []).length]) === JSON.stringify([m.status, m.elapsed, m.extra, m.score, (m.events || []).length])) return; S.fx_matches[id] = m; changed.push([prev, m]); };
  const g = 34 + (now() - fxSim.t0) / 2500;
  let status, mm;
  if (g < 47) { status = '1H'; mm = Math.floor(g); }
  else if (g < 50) { status = 'HT'; mm = 45; }
  else if (g < 97) { status = '2H'; mm = Math.floor(g) - 4; }
  else { status = 'FT'; mm = 90; }
  const evs = FX_SIM_EV.filter(e => e[0] <= mm && status !== 'NS').map(([t, type, team]) => ({ t, type, team, player: '', detail: '' }));
  const sc = { h: evs.filter(e => e.type === 'goal' && e.team === 'h').length, a: evs.filter(e => e.type === 'goal' && e.team === 'a').length };
  const cap = status === '1H' ? 45 : 90;
  put('dm-live', { kickoff: now() - (mm + (mm > 45 ? 15 : 0)) * 60000, status, elapsed: Math.min(mm, cap), extra: Math.max(0, mm - cap) || null, score: sc, events: evs, syncedAt: now(), ...(status === 'FT' ? { ft: sc, endAt: S.fx_matches['dm-live'].endAt || now() } : {}) });
  const soon = S.fx_matches['dm-soon'];
  if (soon && now() >= soon.kickoff) put('dm-soon', { status: '1H', elapsed: Math.min(45, Math.floor((now() - soon.kickoff) / 60000) + 1), score: { h: 0, a: 0 }, syncedAt: now() });
  const lm = S.fx_matches['dm-live'];
  if (lm && fxState(lm) === 'live' && Math.random() < 0.22) { const bs = fxBetsOf('dm-live').filter(b => b.member !== S.me); const b = bs[Math.floor(Math.random() * bs.length)]; if (b) fxBurst('dm-live', FX_REACTS[Math.floor(Math.random() * FX_REACTS.length)], b.member); }
  if (!changed.length) return;
  bump('fx_matches');
  for (const [p, m] of changed) fxOnChange(p, m);
  schedule();
}
setInterval(fxDemoTick, 1000);
const fxSimSkip = ms => { if (fxSim) { fxSim.t0 -= ms; fxDemoTick(); } };

// ---------- the score predictor, team records ----------
const fxPredsOf = mid => Object.values(S.fx_preds || {}).filter(p => p && p.matchId === mid).sort((a, b) => (a.at || 0) - (b.at || 0));
const fxMyPred = (mid, u = S.me) => fxPredsOf(mid).find(p => p.member === u) || null;
function fxExactHits(u) {
  let n = 0;
  for (const p of Object.values(S.fx_preds || {})) {
    if (!p || p.member !== u) continue; const m = fxM(p.matchId), r = m && fxResult(m);
    if (!r || r === 'void') continue; const f = m.ft && m.ft.h != null ? m.ft : m.score;
    if (f && f.h === p.h && f.a === p.a) n++;
  }
  return n;
}
// how the group (or one person) has done backing each team
function fxTeamRecords(u) {
  const out = {};
  for (const b of Object.values(S.fx_bets || {})) {
    if (!b || (u && b.member !== u) || b.pick === 'd') continue;
    const m = fxM(b.matchId), n = fxNet(b); if (!m || n == null || fxResult(m) === 'void') continue;
    const t = fxTeam(b.pick === 'h' ? m.home : m.away), k = t.full, r = out[k] || (out[k] = { team: t, w: 0, l: 0, net: 0, n: 0 });
    r.n++; r.net += n; if (n > 0) r.w++; else r.l++;
  }
  return out;
}

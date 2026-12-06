// Update 3: keeps fx_matches up to date for Matchday.
//  - main feed: Bzzoiro Sports Data (BSD, sports.bzzoiro.com). Fixtures, live scores every minute,
//    goals and red cards, and the bookmakers' consensus odds. Free for football, no daily cap.
//  - safety net (optional): football-data.org's free tier. Every 30 minutes it checks final scores, so
//    bets still settle if the main feed misses a game, and it fills in games if the main feed has none.
//  - odds backup (optional): The Odds API, for games the main feed has no odds for.
// The bank's prices: the bookmakers' chances with their margin taken out, then a 5% edge, capped at 10x.
// Runs every minute from a pg_cron job and throttles itself in the database.
// Secrets: BSD_KEY (required), FOOTBALL_DATA_KEY and ODDS_API_KEY (optional).
// Written as plain JS so the same file runs in the tests.

export const BSD = 'https://sports.bzzoiro.com/api/v2';
export const BSD_LEAGUES = { PL: 1, CL: 7 };
export const FD_CODES = { PL: 'PL', CL: 'CL' };
export const ODDS_SPORTS = { PL: 'soccer_epl', CL: 'soccer_uefa_champs_league' };
export const MARGIN = 0.05, MAX_ODDS = 10, MIN_ODDS = 1.05;
const MIN = 60000, HOUR = 3600000, DAY = 86400000;
const FINAL = ['FT', 'AET', 'PEN'], OFF = ['PST', 'CANC', 'ABD', 'AWD', 'WO'];
const DONE = [...FINAL, ...OFF];

// ---------- the main feed's matches, as our rows ----------
// BSD statuses: notstarted delayed inprogress 1st_half halftime 2nd_half extratime penalties aet finished
// postponed cancelled unresolved. Periods: 1st_half halftime 2nd_half extra_time FT.
const one = x => (Array.isArray(x) ? x[0] : x) || null;
export function bzStatus(e) {
  const s = e.status, p = e.period;
  if (s === 'notstarted' || s === 'delayed') return 'NS';
  if (s === 'postponed') return 'PST';
  if (s === 'cancelled') return 'CANC';
  if (s === 'aet') return 'AET';
  if (s === 'finished') { const ps = one(e.penalty_shootout), xt = one(e.extra_time_score); return ps && ps.home != null ? 'PEN' : xt && xt.home != null && e.period === 'extra_time' ? 'AET' : 'FT'; }
  if (s === 'penalties') return 'P';
  if (s === 'extratime') return 'ET';
  if (s === 'halftime' || p === 'halftime') return 'HT';
  if (s === '1st_half' || p === '1st_half') return '1H';
  if (s === '2nd_half' || p === '2nd_half') return '2H';
  if (p === 'extra_time') return 'ET';
  if (s === 'unresolved') return 'SUSP'; // the backup feed decides these
  return 'LIVE';
}
// which Survivor round a game belongs to: a Premier League matchweek, a Champions League matchday, or a knockout stage
export function roundKey(lg, rn, stage) {
  const st = String(stage || '').toLowerCase();
  if (lg === 'PL') return rn ? 'pl-' + rn : '';
  if (!st || /league/.test(st)) return rn ? 'cl-md' + rn : '';
  return 'cl-ko-' + st.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}
export function bzRow(e, lg, now = Date.now()) {
  const st = bzStatus(e), et = one(e.extra_time_score);
  let elapsed = e.current_minute ?? null, extra = null;
  const cap = st === '1H' ? 45 : st === '2H' ? 90 : st === 'ET' ? 120 : null;
  if (cap && elapsed != null && elapsed > cap) { extra = elapsed - cap; elapsed = cap; }
  const h = e.home_score ?? null, a = e.away_score ?? null; // regulation time only, which is what bets settle on
  const row = {
    id: 'bz:' + e.id, league: lg, kickoff: Date.parse(e.event_date), status: st, elapsed, extra,
    round: e.round_label || e.round_name || (e.round_number ? 'Round ' + e.round_number : ''),
    home: { name: e.home_team || 'Home', id: e.home_team_id ?? null }, away: { name: e.away_team || 'Away', id: e.away_team_id ?? null },
    score: { h: h == null ? null : h + (et && et.home || 0), a: a == null ? null : a + (et && et.away || 0) },
    syncedAt: now, src: 'bsd', rn: e.round_number ?? null, stage: e.stage || '', rk: roundKey(lg, e.round_number, e.stage)
  };
  const ps = one(e.penalty_shootout); if (ps && ps.home != null) row.pens = { h: ps.home, a: ps.away };
  if (FINAL.includes(st) && h != null && a != null) { row.ft = { h, a }; row.endAt = now; }
  if (OFF.includes(st)) row.void = true;
  return row;
}
// goals and red cards. Own goals: the feed's side flag is checked against the score, since feeds disagree on it
export function bzEvents(list, score) {
  const keep = [];
  for (const i of list || []) {
    const t = i.type;
    const type = t === 'goal' || t === 'penalty_goal' || t === 'own_goal' ? 'goal' : t === 'red_card' || t === 'second_yellow_card' ? 'red' : null;
    if (!type) continue;
    keep.push({ t: i.minute ?? 0, x: i.added_time ?? i.extra_minute ?? 0, type, own: t === 'own_goal', home: !!i.is_home, player: i.player || i.player_name || '', detail: t === 'penalty_goal' ? 'Penalty' : t === 'own_goal' ? 'Own Goal' : t === 'second_yellow_card' ? 'Second Yellow card' : '' });
  }
  const side = (e, flip) => (e.own && flip ? !e.home : e.home) ? 'h' : 'a';
  const count = flip => { const c = { h: 0, a: 0 }; for (const e of keep) if (e.type === 'goal') c[side(e, flip)]++; return c; };
  const c0 = count(false), c1 = count(true);
  const flip = !!(score && score.h != null && !(c0.h === score.h && c0.a === score.a) && c1.h === score.h && c1.a === score.a);
  return keep.map(e => ({ t: e.t, x: e.x || 0, type: e.type, team: e.type === 'goal' ? side(e, flip) : (e.home ? 'h' : 'a'), player: e.player, detail: e.detail })).slice(0, 40);
}

// ---------- the safety net's matches ----------
const FD_LIVE = ['IN_PLAY', 'PAUSED', 'LIVE'];
export function fdRow(m, lg, now = Date.now()) {
  const st = m.status, sc = m.score || {}, dur = sc.duration || 'REGULAR';
  const reg = dur === 'REGULAR' ? sc.fullTime : sc.regularTime;
  const status = st === 'FINISHED' ? (dur === 'PENALTY_SHOOTOUT' ? 'PEN' : dur === 'EXTRA_TIME' ? 'AET' : 'FT') : st === 'POSTPONED' ? 'PST' : st === 'CANCELLED' ? 'CANC' : st === 'AWARDED' ? 'AWD' : st === 'SUSPENDED' ? 'SUSP' : FD_LIVE.includes(st) ? (st === 'PAUSED' ? 'HT' : 'LIVE') : 'NS';
  const row = {
    id: 'fd:' + m.id, league: lg, kickoff: Date.parse(m.utcDate), status, elapsed: null, extra: null,
    round: m.matchday ? (lg === 'CL' ? 'Matchday ' : 'Matchweek ') + m.matchday : '',
    home: { name: (m.homeTeam && (m.homeTeam.name || m.homeTeam.shortName)) || 'Home' }, away: { name: (m.awayTeam && (m.awayTeam.name || m.awayTeam.shortName)) || 'Away' },
    score: { h: sc.fullTime ? sc.fullTime.home : null, a: sc.fullTime ? sc.fullTime.away : null }, syncedAt: now, src: 'fd',
    rn: m.matchday ?? null, stage: m.stage || '', rk: roundKey(lg, m.matchday, m.stage === 'LEAGUE_STAGE' || m.stage === 'REGULAR_SEASON' ? '' : m.stage)
  };
  if (sc.penalties && sc.penalties.home != null) row.pens = { h: sc.penalties.home, a: sc.penalties.away };
  // we only trust a 90-minute score: after extra time the feed must say what it was
  if (FINAL.includes(status) && reg && reg.home != null) { row.ft = { h: reg.home, a: reg.away }; row.endAt = now; }
  else if (FINAL.includes(status)) row.status = 'SUSP';
  if (OFF.includes(status)) row.void = true;
  return row;
}

// ---------- names, odds and the bank's price ----------
const STOP = new Set(['fc', 'afc', 'cf', 'sc', 'ac', 'as', 'ssc', 'club', 'de', 'the', 'fk', 'sk', 'calcio', 'cfc', 'bc', 'hotspur', 'and', 'albion', 'wanderers', 'united', 'city']);
const ALIAS = { 'man utd': 'manchester united', 'man united': 'manchester united', 'man city': 'manchester city', 'spurs': 'tottenham hotspur', 'wolves': 'wolverhampton wanderers', 'psg': 'paris saint germain', 'paris sg': 'paris saint germain', 'inter': 'inter milan', 'internazionale': 'inter milan', 'fc internazionale milano': 'inter milan', 'bayern munchen': 'bayern munich', 'fc bayern munchen': 'bayern munich', 'atletico de madrid': 'atletico madrid', 'club atletico de madrid': 'atletico madrid', 'atl madrid': 'atletico madrid', 'nottm forest': 'nottingham forest', 'newcastle': 'newcastle united', 'brighton and hove albion': 'brighton', 'sporting cp': 'sporting lisbon', 'sporting clube de portugal': 'sporting lisbon', 'sporting': 'sporting lisbon', 'crvena zvezda': 'red star belgrade', 'fk crvena zvezda': 'red star belgrade', 'leverkusen': 'bayer leverkusen', 'bayer 04 leverkusen': 'bayer leverkusen', 'rb leipzig': 'leipzig', 'pfc ludogorets razgrad': 'ludogorets', 'slavia praha': 'slavia prague', 'sparta praha': 'sparta prague', 'borussia dortmund': 'dortmund', 'bv borussia 09 dortmund': 'dortmund' };
export function norm(name) {
  let s = (name || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (ALIAS[s]) s = ALIAS[s];
  return s;
}
export function sim(a, b) {
  const x = norm(a), y = norm(b);
  if (!x || !y) return 0;
  if (x === y) return 1;
  if (x.includes(y) || y.includes(x)) return 0.85;
  const tx = new Set(x.split(' ').filter(w => !STOP.has(w))), ty = new Set(y.split(' ').filter(w => !STOP.has(w)));
  if (!tx.size || !ty.size) return 0;
  let both = 0; for (const w of tx) if (ty.has(w)) both++;
  if (!both) { for (const w of tx) for (const v of ty) if (w.length >= 4 && v.length >= 4 && (w.startsWith(v) || v.startsWith(w))) return 0.6; return 0; }
  return both / Math.min(tx.size, ty.size) * 0.9;
}
// the same game in two feeds: kickoff within 3 hours and both names alike
export function sameGame(a, b) {
  if (Math.abs(a.kickoff - b.kickoff) > 3 * HOUR) return 0;
  const sh = sim(a.home.name, b.home.name), sa = sim(a.away.name, b.away.name);
  return sh >= 0.5 && sa >= 0.5 ? sh + sa - Math.abs(a.kickoff - b.kickoff) / DAY : 0; // closer kickoff wins a tie
}
export function findGame(r, rows) { let best = null, bs = 0; for (const x of rows) { const s = sameGame(r, x); if (s > bs) { bs = s; best = x; } } return best; }
// decimal odds for 1-X-2 to chances, with the bookmakers' margin taken out
export function devig(o) {
  if (!o || !(o.h > 1 && o.d > 1 && o.a > 1)) return null;
  const ih = 1 / o.h, id = 1 / o.d, ia = 1 / o.a, s = ih + id + ia;
  return { h: +(ih / s).toFixed(4), d: +(id / s).toFixed(4), a: +(ia / s).toFixed(4) };
}
export const price = p => Math.min(MAX_ODDS, Math.max(MIN_ODDS, Math.round(100 / (p * (1 + MARGIN))) / 100));
export function bankOdds(probs) { return { h: price(probs.h), d: price(probs.d), a: price(probs.a) }; }
// The Odds API backup: average each bookmaker's chances (margin removed first)
export function consensus(ev) {
  let n = 0; const acc = { h: 0, d: 0, a: 0 };
  for (const bk of ev.bookmakers || []) {
    const mk = (bk.markets || []).find(m => m.key === 'h2h'); if (!mk) continue;
    const by = {}; for (const o of mk.outcomes || []) by[o.name] = o.price;
    const p = devig({ h: by[ev.home_team], d: by.Draw, a: by[ev.away_team] }); if (!p) continue;
    acc.h += p.h; acc.d += p.d; acc.a += p.a; n++;
  }
  if (!n) return null;
  return { probs: { h: +(acc.h / n).toFixed(4), d: +(acc.d / n).toFixed(4), a: +(acc.a / n).toFixed(4) }, books: n };
}
export function matchOdds(evs, rows, now = Date.now()) {
  const out = [];
  for (const ev of evs || []) {
    const r = findGame({ kickoff: Date.parse(ev.commence_time), home: { name: ev.home_team }, away: { name: ev.away_team } }, rows);
    if (!r) continue;
    const c = consensus(ev); if (!c) continue;
    out.push({ id: r.id, probs: c.probs, odds: bankOdds(c.probs), oddsAt: now, books: c.books, oddsSrc: 'the-odds-api' });
  }
  return out;
}

// ---------- Vinnie's daily boost ----------
export function torontoDay(t) { try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto' }).format(t); } catch (e) { return new Date(t - 5 * HOUR).toISOString().slice(0, 10); } }
export function pickBoost(rows, day, now = Date.now()) {
  const ok = rows.filter(r => r.odds && r.odds.h && !r.boost && r.books !== 'model');
  const soon = ok.filter(r => r.kickoff - now < 36 * HOUR), pool = soon.length ? soon : ok;
  const opts = []; for (const r of pool) for (const p of ['h', 'a']) if (r.odds[p] >= 1.6 && r.odds[p] <= 4.5) opts.push({ r, p });
  if (!opts.length) return null;
  let h = 0; for (const ch of day) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const { r, p } = opts[h % opts.length];
  return { id: r.id, boost: { pick: p, odds: Math.min(MAX_ODDS, Math.round(r.odds[p] * 125) / 100), was: r.odds[p], day } };
}

// ---------- one run ----------
export async function run(env, fetchFn = fetch, now = Date.now()) {
  const url = env.SUPABASE_URL, key = env.SERVICE_KEY;
  const db = async (fn, args) => {
    const r = await fetchFn(`${url}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
    const t = await r.text();
    if (!r.ok) throw new Error(`${fn}: ${r.status} ${t}`);
    return t ? JSON.parse(t) : null; // functions that return nothing answer with an empty body
  };
  const rows = async q => {
    const r = await fetchFn(`${url}/rest/v1/fx_matches?select=data&${q}`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
    if (!r.ok) throw new Error(`fx_matches: ${r.status}`);
    return (await r.json()).map(x => x.data);
  };
  const iso = t => new Date(t).toISOString();
  const st = await db('fx_sync_claim', { p_gap_ms: 45000 });
  if (!st) return { skipped: true };
  const day = iso(now).slice(0, 10), log = [];
  const s = { boostDay: st.boostDay || '', boostTry: st.boostTry || 0, day, calls: st.day === day ? st.calls || 0 : 0, fixAt: st.fixAt || 0, fdAt: st.fdAt || 0, oddsAt: st.oddsAt || 0, sweepAt: st.sweepAt || 0, incAt: st.incAt || {}, tried: st.tried || {}, bzCount: st.bzCount || {}, oddsLeft: st.oddsLeft ?? null, errAt: st.errAt || 0 };
  let paid = false; // set when BSD says an endpoint needs a paid plan
  const bsd = async (path) => {
    if (!env.BSD_KEY) throw new Error('BSD_KEY is not set');
    s.calls++;
    const r = await fetchFn(`${BSD}${path}`, { headers: { Authorization: `Token ${env.BSD_KEY}`, Accept: 'application/json' } });
    if (r.status === 402) { paid = true; return null; }
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`BSD ${path.split('?')[0]}: ${r.status}`);
    return r.json();
  };
  const bsdAll = async (path) => { // follows pages
    const out = []; let next = path, n = 0;
    while (next && n++ < 10) {
      const j = await bsd(next); if (!j) break;
      out.push(...(j.results || j.events || []));
      next = j.next ? j.next.replace(/^https?:\/\/[^/]+\/api\/v2/, '') : null;
    }
    return out;
  };
  const step = async (name, fn) => { try { await fn(); } catch (e) { log.push(`${name} error: ${(e && e.message) || e}`); s.errAt = now; } };

  // 1. fixtures for yesterday through the next 10 days, every 2 hours
  if (now - s.fixAt > 2 * HOUR) await step('fixtures', async () => {
    const from = iso(now - DAY).slice(0, 10), to = iso(now + 10 * DAY).slice(0, 10), got = [];
    for (const [lg, id] of Object.entries(BSD_LEAGUES)) {
      const list = await bsdAll(`/events/?league_id=${id}&date_from=${from}&date_to=${to}&limit=200`);
      s.bzCount[lg] = list.length;
      got.push(...list.map(e => bzRow(e, lg, now)));
    }
    const n = got.length ? await db('fx_upsert', { p_rows: got }) : 0;
    s.fixAt = now; log.push(`fixtures ${n}`);
  });

  // 2. live: one call per league each minute (the feed caches it for 30 seconds), then goals and cards
  await step('live', async () => {
    const active = await rows(`kickoff=lt.${iso(now + 6 * MIN)}&kickoff=gt.${iso(now - 4 * HOUR)}&status=not.in.(${DONE.join(',')})&id=like.bz:*`);
    if (!active.length) return;
    const upd = [], seen = new Set();
    for (const [lg, id] of Object.entries(BSD_LEAGUES)) {
      if (!active.some(r => r.league === lg)) continue;
      const j = await bsd(`/events/live/?league_id=${id}&limit=100`);
      for (const e of (j && j.events) || []) { const r = bzRow(e, lg, now); seen.add(r.id); if (active.some(x => x.id === r.id)) upd.push(r); }
    }
    // games that left the live list (finished a while ago, or never started): ask about each one
    for (const r of active.filter(x => !seen.has(x.id) && x.kickoff < now - 10 * MIN).slice(0, 12)) {
      const e = await bsd(`/events/${r.id.slice(3)}/`); if (e && e.id) upd.push(bzRow(e, r.league, now));
    }
    // goals and red cards: when the score moves, every 2 minutes, and at the end
    const prev = Object.fromEntries(active.map(r => [r.id, r]));
    for (const r of upd) {
      if (r.status === 'NS' || OFF.includes(r.status)) continue;
      const p = prev[r.id], moved = !p || JSON.stringify(p.score) !== JSON.stringify(r.score) || p.status !== r.status;
      if (!moved && now - (s.incAt[r.id] || 0) < 2 * MIN) continue;
      const j = await bsd(`/events/${r.id.slice(3)}/incidents/`);
      if (j && Array.isArray(j.incidents)) { r.events = bzEvents(j.incidents, r.ft || { h: r.score.h, a: r.score.a }); s.incAt[r.id] = now; }
    }
    if (upd.length) await db('fx_upsert', { p_rows: upd });
    log.push(`live ${upd.length}`);
  });

  // 3. odds: the bookmakers' consensus for games coming up, refreshed more often as kickoff gets close
  await step('odds', async () => {
    const soon = await rows(`kickoff=gt.${iso(now + 5 * MIN)}&kickoff=lt.${iso(now + 10 * DAY)}&status=in.(NS,TBD)&id=like.bz:*&order=kickoff`);
    const due = soon.filter(r => {
      const gap = r.kickoff - now < DAY ? HOUR : r.kickoff - now < 3 * DAY ? 3 * HOUR : 12 * HOUR;
      return now - Math.max(r.oddsAt || 0, s.tried[r.id] || 0) > gap;
    }).slice(0, 12);
    const out = [];
    for (const r of due) {
      s.tried[r.id] = now;
      const j = paid ? null : await bsd(`/events/${r.id.slice(3)}/odds/`);
      const o = j && one(j.odds);
      let probs = o ? devig({ h: o.home_win, d: o.draw, a: o.away_win }) : null, src = 'bsd';
      if (!probs) { // no prices yet: the feed's own model, until the bookmakers post theirs
        const pj = await bsd(`/events/${r.id.slice(3)}/prediction/`), mr = pj && one(one(pj.markets) && one(pj.markets).match_result);
        if (mr && mr.prob_home != null) { const t = mr.prob_home + mr.prob_draw + mr.prob_away; if (t > 0) { probs = { h: +(mr.prob_home / t).toFixed(4), d: +(mr.prob_draw / t).toFixed(4), a: +(mr.prob_away / t).toFixed(4) }; src = 'model'; } }
      }
      if (probs) out.push({ id: r.id, probs, odds: bankOdds(probs), oddsAt: now, books: src === 'bsd' ? 'consensus' : 'model', oddsSrc: src });
    }
    // anything still without odds a day out: The Odds API, if there's a key (it has a small monthly allowance)
    const bare = soon.filter(r => (!r.odds || r.books === 'model') && !out.some(x => x.id === r.id && x.oddsSrc === 'bsd') && r.kickoff - now < 2 * DAY);
    if (env.ODDS_API_KEY && bare.length && now - s.oddsAt > 8 * HOUR) {
      const evs = [];
      for (const lg of new Set(bare.map(r => r.league))) {
        const r = await fetchFn(`https://api.the-odds-api.com/v4/sports/${ODDS_SPORTS[lg]}/odds?regions=uk&markets=h2h&oddsFormat=decimal&apiKey=${env.ODDS_API_KEY}`);
        if (r.ok) { evs.push(...(await r.json())); s.oddsLeft = Number(r.headers.get('x-requests-remaining') ?? s.oddsLeft); } else log.push(`the-odds-api ${r.status}`);
      }
      for (const x of matchOdds(evs, bare, now)) { const i = out.findIndex(y => y.id === x.id); if (i >= 0) out[i] = x; else out.push(x); } // bookmakers beat the model
      s.oddsAt = now;
    }
    const n = out.length ? await db('fx_set_odds', { p_rows: out }) : 0;
    if (due.length || n) log.push(`odds ${n}/${due.length}`);
    for (const k of Object.keys(s.tried)) if (now - s.tried[k] > 2 * DAY) delete s.tried[k];
    for (const k of Object.keys(s.incAt)) if (now - s.incAt[k] > DAY) delete s.incAt[k];
  });

  // 4. every 30 minutes: anything that kicked off over 2.5 hours ago and still isn't final
  if (now - s.sweepAt > 30 * MIN) await step('sweep', async () => {
    const stale = await rows(`kickoff=lt.${iso(now - 150 * MIN)}&kickoff=gt.${iso(now - 4 * DAY)}&status=not.in.(${DONE.join(',')})&id=like.bz:*`);
    const upd = [];
    for (const r of stale.slice(0, 15)) { const e = await bsd(`/events/${r.id.slice(3)}/`); if (e && e.id) upd.push(bzRow(e, r.league, now)); }
    if (upd.length) await db('fx_upsert', { p_rows: upd });
    s.sweepAt = now; if (stale.length) log.push(`sweep ${upd.length}/${stale.length}`);
  });

  // 5. the safety net, every 30 minutes: football-data.org's final scores
  if (env.FOOTBALL_DATA_KEY && now - s.fdAt > 30 * MIN) await step('backup', async () => {
    const from = iso(now - 3 * DAY).slice(0, 10), to = iso(now + 10 * DAY).slice(0, 10);
    const ours = await rows(`kickoff=gt.${iso(now - 4 * DAY)}&kickoff=lt.${iso(now + 11 * DAY)}`);
    const upd = [];
    for (const [lg, code] of Object.entries(FD_CODES)) {
      const r = await fetchFn(`https://api.football-data.org/v4/competitions/${code}/matches?dateFrom=${from}&dateTo=${to}`, { headers: { 'X-Auth-Token': env.FOOTBALL_DATA_KEY } });
      if (!r.ok) { log.push(`football-data ${code} ${r.status}`); continue; }
      const fds = ((await r.json()).matches || []).map(m => fdRow(m, lg, now));
      const mainHas = (s.bzCount[lg] || 0) > 0 && now - s.fixAt < 6 * HOUR;
      for (const f of fds) {
        const own = ours.find(x => x.id === f.id); // a backup game we're already showing: keep it current
        if (own) { if (!DONE.includes(own.status)) upd.push(f); continue; }
        const mine = findGame(f, ours.filter(x => x.league === lg && x.id.startsWith('bz:')));
        if (mine) {
          if (DONE.includes(mine.status)) continue;
          // the main feed is stuck: settle from the backup, but only well after the game should have ended
          if (FINAL.includes(f.status) && f.ft && mine.kickoff < now - 3 * HOUR) upd.push({ ...mine, status: f.status, score: f.score, ft: f.ft, endAt: now, syncedAt: now, settledBy: 'football-data' });
          else if (OFF.includes(f.status) && mine.kickoff < now - 4 * HOUR) upd.push({ ...mine, status: f.status, void: true, syncedAt: now, settledBy: 'football-data' });
        } else if (!mainHas) upd.push(f); // the main feed has nothing for this league right now: show the backup's games
      }
    }
    if (upd.length) await db('fx_upsert', { p_rows: upd });
    s.fdAt = now; log.push(`backup ${upd.length}`);
  });

  // 6. Vinnie's daily boost: once a day, one win price 25% juicier (still capped at 10x)
  const tday = torontoDay(now);
  if (s.boostDay !== tday && now - (s.boostTry || 0) > HOUR) await step('boost', async () => {
    s.boostTry = now; // no priced games yet: try again in an hour
    const up = await rows(`kickoff=gt.${iso(now + 2 * HOUR)}&kickoff=lt.${iso(now + 5 * DAY)}&status=in.(NS,TBD)&order=kickoff`);
    const pick = pickBoost(up, tday, now);
    if (pick) { await db('fx_set_boost', { p_rows: [pick] }); log.push(`boost ${pick.id} ${pick.boost.pick} ${pick.boost.odds}`); s.boostDay = tday; }
  });

  await db('fx_sync_save', { p_state: { ...s, paid, log: log.join(' | '), lastOk: log.some(l => / error:/.test(l)) ? st.lastOk || 0 : now } });
  return { ok: true, log, calls: s.calls, paid };
}

// ---------- the function itself ----------
const g = globalThis;
if (g.Deno && typeof g.Deno.serve === 'function') {
  g.Deno.serve(async () => {
    const E = k => g.Deno.env.get(k);
    let key = E('SUPABASE_SERVICE_ROLE_KEY');
    if (!key) { try { const ks = JSON.parse(E('SUPABASE_SECRET_KEYS') || '{}'); key = ks.default || Object.values(ks)[0]; } catch (e) { /* no keys */ } }
    try {
      const out = await run({ SUPABASE_URL: E('SUPABASE_URL'), SERVICE_KEY: key, BSD_KEY: E('BSD_KEY'), FOOTBALL_DATA_KEY: E('FOOTBALL_DATA_KEY'), ODDS_API_KEY: E('ODDS_API_KEY') });
      return new Response(JSON.stringify(out), { headers: { 'Content-Type': 'application/json' } });
    } catch (e) {
      return new Response(JSON.stringify({ error: String((e && e.message) || e) }), { status: 500, headers: { 'Content-Type': 'application/json' } });
    }
  });
}

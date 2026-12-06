// ---------- Update 3: the Survivor jackpot, hosted by Vinnie ----------
// Everyone in the group agrees to a run and buys in. Each round (a Premier League matchweek, a Champions League
// matchday, or a knockout stage) you pick one team to win; in the knockouts, a team to go through. Lose and you're
// out. No team twice. Picks are secret until they lock 5 minutes before that team's kickoff. Forget to pick and
// you get the biggest favourite you haven't used. A postponed game means you survive. One buy-back for 200 coins
// if you go out in the first three rounds. The jackpot is the buy-ins, the buy-backs and the bank's 5% cut of
// every Matchday bet while the run is on. Last one standing takes it; if everyone left goes out in the same round
// it rolls over to the next run; if more than one survive the season, they split it.
const SV_BUY = 100, SV_BACK = 200, SV_BACK_ROUNDS = 3, SV_CUT = 0.05, SV_LOCK = 5 * 60000;
const SV_LG = { PL: 'Premier League', CL: 'Champions League' };
const svRuns = () => Object.values(S.sv_runs || {}).filter(Boolean);
const svRk = m => m.rk || (m.league === 'PL' ? (m.rn ? 'pl-' + m.rn : '') : (m.rn ? 'cl-md' + m.rn : ''));
const svPhase = k => k.startsWith('cl-ko') ? 'ko' : 'lg';
const svRoundName = k => k.startsWith('pl-') ? 'Matchweek ' + k.slice(3) : k.startsWith('cl-md') ? 'Matchday ' + k.slice(5) : k.startsWith('cl-ko-') ? k.slice(6).replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) : k;
const svLocked = m => now() >= m.kickoff - SV_LOCK || fxState(m) !== 'open' && fxState(m) !== 'closed';
const svMemberIn = (run, u) => (run.members || []).includes(u);

// the league's rounds as the board knows them: games grouped by round, in kickoff order
function svBoardRounds(lg) {
  memo.svb = memo.svb || {};
  if (memo.svb[lg]) return memo.svb[lg];
  const by = {};
  for (const m of fxList()) { if (m.league !== lg) continue; const k = svRk(m); if (!k) continue; (by[k] = by[k] || []).push(m); }
  const out = Object.entries(by).map(([key, games]) => ({ key, games: games.sort((a, b) => a.kickoff - b.kickoff), first: Math.min(...games.map(g => g.kickoff)), last: Math.max(...games.map(g => g.kickoff)) }));
  return (memo.svb[lg] = out.sort((a, b) => a.first - b.first));
}
const svRoundDone = r => r.games.length > 0 && r.games.every(m => { const x = fxResult(m); return !!x; });
// can a new run start? Champions League: only in the league phase. Premier League: not in the last five matchweeks
function svCanStart(lg) {
  const next = svBoardRounds(lg).find(r => r.first > now() + 30 * 60000);
  if (lg === 'CL') {
    if (next) return next.key.startsWith('cl-md') ? { ok: true, next } : { ok: false, why: 'The knockouts have started. Champions League runs have to start in the league phase.' };
    return now() < Date.UTC(2027, 0, 27, 17) ? { ok: true, next: null } : { ok: false, why: 'The league phase is over. Champions League runs have to start before the knockouts.' };
  }
  if (next) { const n = +next.key.slice(3); return n && n > 33 ? { ok: false, why: "It's too late in the season: runs can't start in the last five matchweeks." } : { ok: true, next }; }
  return { ok: true, next: null };
}
// which teams are used up: picks plus auto-picks, by phase; the league list resets once all 20 are gone
function svUsed(st, u, phase) {
  const s = new Set(); let lg = 0;
  for (const r of st.rounds) { const p = r.res && r.res.picks[u]; if (!p || svPhase(r.key) !== phase) continue; s.add(p.team); lg++; }
  if (phase === 'lg' && s.size >= 20) s.clear();
  return s;
}
// the biggest favourite this member hasn't used, among a round's games
function svAuto(games, used) {
  const opts = [];
  for (const m of games) { const p = m.probs || {}; for (const side of ['h', 'a']) { const t = (side === 'h' ? m.home : m.away).name; if (!used.has(t)) opts.push({ team: t, side, matchId: m.id, p: p[side] || 0 }); } }
  opts.sort((a, b) => (b.p - a.p) || a.team.localeCompare(b.team));
  return opts[0] || null;
}
// did a team win (or, in a knockout round, go through)?  true / false / null (not decided yet)
function svSurvived(rkey, games, team) {
  const mine = games.filter(m => m.home.name === team || m.away.name === team);
  if (!mine.length) return true;
  if (mine.some(m => fxResult(m) === 'void')) return true; // postponed or called off: you survive
  if (mine.some(m => !fxResult(m))) return null;
  if (svPhase(rkey) === 'lg') { const m = mine[0], r = fxResult(m); return (r === 'h' && m.home.name === team) || (r === 'a' && m.away.name === team); }
  let us = 0, them = 0; const last = mine.slice().sort((a, b) => a.kickoff - b.kickoff).pop();
  for (const m of mine) { const s = m.score || {}, home = m.home.name === team; us += (home ? s.h : s.a) || 0; them += (home ? s.a : s.h) || 0; }
  if (us !== them) return us > them;
  const p = last.pens; if (p && p.h != null) return last.home.name === team ? p.h > p.a : p.a > p.h;
  return null;
}
// play the run forward round by round: who's alive, who went out where, and how it ended
function svState(run) {
  memo.svs = memo.svs || {};
  if (memo.svs[run.id]) return memo.svs[run.id];
  const st = { run, rounds: [], alive: new Set(run.members || []), out: {}, backs: run.backs || {}, backed: new Set(), end: null, current: null, writes: {} };
  if (run.status !== 'active' && run.status !== 'done') return (memo.svs[run.id] = st);
  const recs = run.rounds || {}, board = svBoardRounds(run.league), start = run.activatedAt + 30 * 60000;
  const keys = new Map();
  for (const [k, r] of Object.entries(recs)) keys.set(k, { key: k, first: r.first, games: [], rec: r });
  for (const r of board) if (r.first > start || keys.has(r.key)) keys.set(r.key, { ...(keys.get(r.key) || {}), key: r.key, first: keys.has(r.key) ? keys.get(r.key).first : r.first, games: r.games, rec: (recs[r.key]) || null });
  const list = [...keys.values()].sort((a, b) => a.first - b.first);
  const picks = svPickIdx(run.id);
  let idx = 0;
  for (const r of list) {
    const round = { key: r.key, i: idx, first: r.first, games: r.games, res: null, open: false };
    st.rounds.push(round);
    // buy-backs land before the first round that locks after them
    for (const [u, b] of Object.entries(st.backs)) if (!st.backed.has(u) && st.out[u] && st.out[u].i < SV_BACK_ROUNDS && b.at < r.first - SV_LOCK) { st.alive.add(u); delete st.out[u]; st.backed.add(u); }
    if (r.rec) {
      round.res = r.rec;
      for (const u of r.rec.out || []) { st.alive.delete(u); st.out[u] = { i: idx, key: r.key }; }
    } else if (svRoundDone(r) && S.live && svFetchAt < Math.max(...r.games.map(m => m.kickoff)) - SV_LOCK) {
      round.open = true; st.current = round; st.needFetch = true; break; // everyone's picks aren't in yet
    } else if (svRoundDone(r)) {
      const res = { first: r.first, picks: {}, out: [], auto: [] };
      for (const u of [...st.alive].sort()) {
        let p = picks[u + '--' + r.key];
        if (!p) { const a = svAuto(r.games, svUsed(st, u, svPhase(r.key))); if (a) { p = a; res.auto.push(u); } }
        if (!p) continue;
        res.picks[u] = { team: p.team, side: p.side, matchId: p.matchId };
        if (svSurvived(r.key, r.games, p.team) === false) res.out.push(u);
      }
      round.res = res; st.writes[r.key] = res;
      for (const u of res.out) { st.alive.delete(u); st.out[u] = { i: idx, key: r.key }; }
    } else { round.open = true; st.current = round; break; }
    idx++;
    // has the run been decided?
    const backable = Object.entries(st.out).filter(([u, o]) => o.i < SV_BACK_ROUNDS && !st.backs[u]).length;
    const nextLock = (list[idx] && list[idx].first) ? list[idx].first - SV_LOCK : Infinity;
    const windowOpen = backable > 0 && idx <= SV_BACK_ROUNDS && now() < nextLock;
    if (st.alive.size <= 1 && !windowOpen) {
      st.end = st.alive.size === 1 ? { kind: 'win', winners: [...st.alive], key: r.key } : { kind: 'rollover', winners: [], key: r.key, lastOut: round.res ? round.res.out : [] };
      break;
    }
    if (st.alive.size <= 1 && windowOpen) { st.backWindow = { until: nextLock, key: list[idx] ? list[idx].key : null }; }
  }
  if (!st.end && !st.current) {
    const done = st.rounds[st.rounds.length - 1];
    const lastPL = run.league === 'PL' && done && done.key === 'pl-38';
    const lastCL = run.league === 'CL' && done && svPhase(done.key) === 'ko' && /final/.test(done.key) && !/semi|quarter|round/.test(done.key);
    if (lastPL || lastCL) st.end = { kind: st.alive.size > 1 ? 'split' : st.alive.size ? 'win' : 'rollover', winners: [...st.alive], key: done.key };
  }
  if (!st.current && !st.end) { // next round not on the board yet: picks open once its games are
    const lastBack = Object.entries(st.out).some(([u, o]) => o.i < SV_BACK_ROUNDS && !st.backs[u]);
    st.waiting = true; if (lastBack && st.rounds.length <= SV_BACK_ROUNDS) st.backWindow = { until: Infinity, key: null };
  }
  st.pot = svPot(run, st);
  return (memo.svs[run.id] = st);
}
const svPickIdx = rid => { memo.svp = memo.svp || {}; if (memo.svp[rid]) return memo.svp[rid]; const o = {}; for (const p of Object.values(S.sv_picks || {})) if (p && p.runId === rid) o[p.member + '--' + p.round] = p; return (memo.svp[rid] = o); };
// the jackpot: buy-ins, buy-backs, the bank's cut of Matchday bets during the run, and anything rolled over
function svPot(run, st) {
  const ins = (run.members || []).length * SV_BUY + Object.keys(run.backs || {}).length * SV_BACK + svRollIn(run);
  const from = run.activatedAt || 0, to = (run.result && run.result.at) || Infinity;
  let cut = 0; for (const b of Object.values(S.fx_bets || {})) if (b && b.at >= from && b.at <= to) cut += b.amount * SV_CUT;
  return Math.round(ins + cut);
}
// a rollover feeds the next run the group starts
function svRollIn(run) {
  const prev = svRuns().filter(r => r.activatedAt && r.activatedAt < run.activatedAt && r.result).sort((a, b) => b.activatedAt - a.activatedAt)[0];
  return prev && prev.result.kind === 'rollover' ? prev.result.pot || 0 : 0;
}
// write finished rounds and the result into the run, so they stay put once the games drop off the board
let svSaving = {};
function svPersist() {
  if (S.readOnly || !S.me || !P(S.me)) return;
  for (const run of svRuns()) {
    if (run.status === 'proposed') {
      const ms = Object.keys(S.players).filter(u => !P(u).gone).sort();
      if (ms.length && ms.every(u => (run.agree || {})[u]) && !svSaving[run.id + 'go']) {
        svSaving[run.id + 'go'] = 1;
        write('sv_runs', run.id, 'update', { status: 'active', activatedAt: Math.max(...ms.map(u => +run.agree[u] || 0)), members: ms }).catch(() => { delete svSaving[run.id + 'go']; });
      } else if (now() - run.createdAt > 3 * DAY && !svSaving[run.id + 'x']) { svSaving[run.id + 'x'] = 1; write('sv_runs', run.id, 'update', { status: 'declined', why: 'expired' }).catch(() => {}); }
      continue;
    }
    if (run.status !== 'active') continue;
    const st = svState(run), patch = {};
    for (const [k, res] of Object.entries(st.writes)) if (!(run.rounds || {})[k]) (patch.rounds = patch.rounds || {})[k] = res;
    if (st.end && !run.result) patch.result = { ...st.end, pot: st.pot, at: now() }, patch.status = 'done';
    if (Object.keys(patch).length && !svSaving[run.id + JSON.stringify(Object.keys(patch.rounds || {})) + !!patch.result]) {
      const key = run.id + JSON.stringify(Object.keys(patch.rounds || {})) + !!patch.result; svSaving[key] = 1;
      write('sv_runs', run.id, 'update', patch).catch(() => { delete svSaving[key]; });
    }
  }
}
// coins: the buy-in, a buy-back, and the payout
function svWallet(u) {
  const ev = [];
  for (const run of svRuns()) {
    if (!svMemberIn(run, u) || !run.activatedAt) continue;
    ev.push({ t: run.activatedAt, d: -SV_BUY, kind: 'sv', m: { title: 'Survivor buy-in · ' + SV_LG[run.league] } });
    const b = (run.backs || {})[u]; if (b) ev.push({ t: b.at, d: -SV_BACK, kind: 'sv', m: { title: 'Survivor buy-back' } });
    const r = run.result;
    if (r && (r.kind === 'win' || r.kind === 'split') && r.winners.includes(u)) {
      const ws = r.winners.slice().sort(), share = Math.floor(r.pot / ws.length) + (ws[0] === u ? r.pot - Math.floor(r.pot / ws.length) * ws.length : 0);
      ev.push({ t: r.at, d: share, kind: 'sv', m: { title: 'Survivor jackpot · ' + SV_LG[run.league] }, won: true });
    }
  }
  return ev;
}
// what's waiting on you: agree to a run, or make this round's pick
function svNeeds() {
  const out = [], me = S.me; if (!me) return out;
  for (const run of svRuns()) {
    if (run.status === 'proposed' && !(run.agree || {})[me] && !(run.no || {})[me]) out.push({ k: 'svagree', run, at: run.createdAt });
    if (run.status === 'active' && svMemberIn(run, me)) {
      const st = svState(run), c = st.current;
      if (c && st.alive.has(me) && !svPickIdx(run.id)[me + '--' + c.key] && c.games.some(m => !svLocked(m)) && c.first - now() < 4 * DAY) out.push({ k: 'svpick', run, st, at: c.first - DAY });
      if (st.backWindow && st.out[me] && st.out[me].i < SV_BACK_ROUNDS && !(run.backs || {})[me]) out.push({ k: 'svback', run, st, at: now() - 60000 });
    }
  }
  return out;
}
// hidden picks of the people still in become visible when their game locks: fetch again when a lock passes
let svFetchAt = 0, svLockSeen = 0;
async function svRefetch(force) {
  if (!S.live || !supa || !S.group) return;
  const active = svRuns().filter(r => r.status === 'active'); if (!active.length) return;
  const lastLock = Math.max(0, ...active.flatMap(r => { const c = svState(r).current; return c ? c.games.filter(m => now() >= m.kickoff - SV_LOCK).map(m => m.kickoff - SV_LOCK) : []; }));
  if (!force && lastLock <= svLockSeen && now() - svFetchAt < 10 * 60000) return;
  svLockSeen = lastLock; svFetchAt = now();
  try {
    const { data } = await supa.from('sv_picks').select('id,data').eq('group_id', S.group);
    if (!data) return;
    for (const r of data) S.sv_picks[r.id] = { ...r.data, id: r.id };
    bump('sv_picks'); schedule();
  } catch (e) { /* next time */ }
}

// ---------- actions ----------
Object.assign(act, {
  async svPropose(lg) {
    const can = svCanStart(lg); if (!can.ok) { toast(can.why); throw { code: 'late' }; }
    if (svRuns().some(r => r.league === lg && (r.status === 'proposed' || r.status === 'active'))) { toast(`There's already a ${SV_LG[lg]} run going.`); throw { code: 'dup' }; }
    const id = 'sv_' + newId();
    await write('sv_runs', id, 'set', { status: 'proposed', league: lg, createdBy: S.me, createdAt: now(), agree: { [S.me]: now() } });
    return id;
  },
  svAgree: (run, yes) => write('sv_runs', run.id, 'update', yes ? { agree: { [S.me]: now() } } : { no: { [S.me]: now() }, status: 'declined', why: pname(S.me) + ' said no' }),
  async svPick(run, round, m, side) {
    if (svLocked(m)) { toast('That game has locked.'); throw { code: 'locked' }; }
    const t = now(), team = (side === 'h' ? m.home : m.away).name, id = run.id + '--' + S.me + '--' + round.key;
    if (S.live) {
      const { data, error } = await supa.rpc('sv_pick', { p_group: S.group, p_member: S.me, p_run: run.id, p_round: round.key, p_match: m.id, p_side: side });
      if (error) { toast(String(error.message || "That pick didn't go through.").replace(/^.*?: /, '')); throw error; }
      S.sv_picks[data.id] = { ...data };
    } else S.sv_picks[id] = { id, runId: run.id, member: S.me, round: round.key, matchId: m.id, side, team, phase: svPhase(round.key), at: t };
    bump('sv_picks'); schedule();
  },
  svBack: (run, st) => write('sv_runs', run.id, 'update', { backs: { [S.me]: { at: now(), before: st.backWindow && st.backWindow.key } } })
});

// ---------- the Survivor screens ----------
const SV_ICON = (n = 18) => `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2l2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 14.3 7.2 16.9l.9-5.4L4.2 7.7l5.4-.8z"/><path d="M8 21h8M12 17v4"/></svg>`;
function svRunCard(run) {
  if (run.status === 'proposed') {
    const ms = Object.keys(S.players).filter(u => !P(u).gone), yes = ms.filter(u => (run.agree || {})[u]), mine = (run.agree || {})[S.me];
    return `<div class="svc prop"><div class="svc-h">${SV_ICON(16)}<b>${esc(pname(run.createdBy))} wants a ${SV_LG[run.league]} Survivor run</b></div>
      <p>Everyone buys in for <b class="num">${SV_BUY}</b>. Pick one team a round; lose and you're out. It starts once all ${ms.length} of you are in.</p>
      <div class="svc-f"><span class="fxfaces">${fxFaces(yes, 6)}</span><span class="muted">${yes.length} of ${ms.length} in</span>${mine ? '<span class="svc-ok">You\'re in</span>' : `<button type="button" class="btn sm pri" data-act="sv-yes" data-run="${esc(run.id)}">I'm in · ${SV_BUY}</button><button type="button" class="btn sm" data-act="sv-no" data-run="${esc(run.id)}">No thanks</button>`}</div></div>`;
  }
  const st = svState(run), c = st.current, me = svMemberIn(run, S.me), alive = st.alive.has(S.me), r = run.result;
  const status = r ? (r.kind === 'rollover' ? `Rolled over: <b class="num">${fmtC(r.pot)}</b> carries into the next run` : `${r.winners.map(u => esc(u === S.me ? 'You' : pname(u))).join(' & ')} ${r.winners.length > 1 ? 'split' : (r.winners[0] === S.me ? 'won' : 'won')} <b class="num">${fmtC(r.pot)}</b>`)
    : c ? `${esc(svRoundName(c.key))} · ${st.alive.size} of ${run.members.length} still standing` : `${st.alive.size} of ${run.members.length} still standing · next round soon`;
  const mineTag = !me ? '' : r ? '' : alive ? (c && svPickIdx(run.id)[S.me + '--' + c.key] ? `<span class="svc-ok">Picked: ${esc(fxTeam({ name: svPickIdx(run.id)[S.me + '--' + c.key].team }).name)}</span>` : c ? '<span class="svc-warn">Make your pick</span>' : '') : `<span class="svc-out">You're out</span>`;
  return `<a class="svc run${r ? ' done' : ''}" href="#sv-${esc(run.id)}"><div class="svc-h">${SV_ICON(16)}<b>${SV_LG[run.league]} Survivor</b>${mineTag}</div>
    <div class="svc-pot"><small>${r ? 'Jackpot' : 'Jackpot right now'}</small><b class="num">${fmtC(r ? r.pot : st.pot)}</b></div><p>${status}</p><span class="svc-go">${r ? 'See how it went' : 'Open the run'} →</span></a>`;
}
function svSectionHTML() {
  const runs = svRuns().filter(r => r.status !== 'declined').sort((a, b) => (b.activatedAt || b.createdAt) - (a.activatedAt || a.createdAt));
  const live = runs.filter(r => r.status !== 'done'), last = runs.find(r => r.status === 'done');
  const pl = svCanStart('PL'), cl = svCanStart('CL'), busy = lg => live.some(r => r.league === lg);
  const starter = `<div class="svc start"><div class="svc-h">${SV_ICON(16)}<b>Start a run</b></div><p>Everyone has to say yes. ${SV_BUY} coins each, one buy-back for ${SV_BACK} if you go out in the first ${SV_BACK_ROUNDS} rounds.</p>
    <div class="svc-f">${['PL', 'CL'].map(lg => { const ok = (lg === 'PL' ? pl : cl).ok && !busy(lg); return `<button type="button" class="btn sm${ok ? ' pri' : ''}" data-act="sv-new" data-lg="${lg}" ${ok ? '' : 'disabled'} title="${esc(busy(lg) ? 'One run at a time' : (lg === 'PL' ? pl : cl).why || '')}">${lg === 'PL' ? 'Premier League' : 'Champions League'}</button>`; }).join('')}</div>
    ${!cl.ok ? `<p class="fxfine">${esc(cl.why)}</p>` : ''}</div>`;
  const roll = (() => { const r = runs.filter(x => x.result).sort((a, b) => b.result.at - a.result.at)[0]; return r && r.result.kind === 'rollover' && !runs.some(x => x.activatedAt > r.activatedAt) ? r.result.pot : 0; })();
  return `<div class="sech"><h2>${SV_ICON(20)} Vinnie's Survivor Jackpot</h2><button type="button" class="btn sm ghost" data-act="sv-how">How Survivor works</button></div>
    ${roll ? `<p class="svroll">${BOLT} <b class="num">${fmtC(roll)}</b> rolled over from the last run. It goes to whoever wins the next one.</p>` : ''}
    <div class="svgrid">${live.map(svRunCard).join('')}${live.length < 2 ? starter : ''}${!live.length && last ? svRunCard(last) : ''}</div>`;
}
function renderSv(v) {
  const run = (S.sv_runs || {})[route.id];
  if (!run) { mounted = 'svnf'; v.innerHTML = `<div class="wrap sec"><a class="back" href="#footy">← Matchday</a><div class="empty"><h3>${loading() ? 'Loading…' : 'Run not found'}</h3></div></div>`; return; }
  if (mounted !== 'sv:' + run.id) {
    mounted = 'sv:' + run.id;
    v.innerHTML = `<div class="wrap fxpage"><a class="back" href="#footy">← Matchday</a><section class="svhero" id="svHero"></section>
      <div class="dgrid"><div class="dmain"><section class="sec fxbox" id="svPick"></section><section class="sec fxbox" id="svBoard"></section></div>
      <aside class="dside"><section class="sec fxbox fxrules" id="svRules"></section></aside></div></div>`;
  }
  const st = svState(run), c = st.current, me = svMemberIn(run, S.me), alive = st.alive.has(S.me), r = run.result;
  const mood = r ? (r.kind === 'rollover' ? 'smug' : 'crying') : st.alive.size <= 2 && st.rounds.length > 1 ? 'sweaty' : 'hyped';
  const potNow = r ? r.pot : st.pot;
  region($('#svHero'), JSON.stringify([potNow, st.alive.size, c && c.key, r, mood, S.vx.players]), `<div class="svh-l">${vinnieSVG(mood, 110)}<div><span class="fxh-k">${SV_ICON(14)}${esc(SV_LG[run.league])} Survivor</span><h1>${r ? (r.kind === 'rollover' ? 'Rolled over' : r.winners.length > 1 ? 'Split!' : esc((r.winners[0] === S.me ? 'You' : pname(r.winners[0])) + ' won it')) : 'Last one standing wins'}</h1>
      <p>${r ? (r.kind === 'rollover' ? "Everyone left went out in the same round, so the whole pot carries into the group's next run." : 'Vinnie hands over the jackpot. He looks upset about it.') : c ? `${esc(svRoundName(c.key))} · pick one team to ${svPhase(c.key) === 'ko' ? 'go through' : 'win'}` : 'Waiting for the next round to hit the board'}</p></div></div>
    <div class="svh-r"><small>Jackpot</small><b class="num" data-count="${potNow}" data-key="svpot-${esc(run.id)}">${fmtC(potNow)}</b><span>${st.alive.size} of ${run.members.length} still standing${svRollIn(run) ? ` · includes ${fmtC(svRollIn(run))} rolled over` : ''}</span></div>`, animateCounts);
  // this round's pick
  let pick = '';
  if (r) pick = `<div class="sech"><h2>It's over</h2></div><p class="muted" style="margin:0">${r.kind === 'rollover' ? 'Start a new run on the Matchday page and the rolled-over coins go into its pot.' : 'Start another run from the Matchday page whenever you want.'}</p>`;
  else if (!me) pick = `<div class="sech"><h2>You're watching</h2></div><p class="muted" style="margin:0">You weren't in the group when this run started. You can join the next one.</p>`;
  else if (!alive) {
    const o = st.out[S.me], canBack = st.backWindow && o && o.i < SV_BACK_ROUNDS && !(run.backs || {})[S.me];
    pick = `<div class="sech"><h2>You're out</h2><span class="muted">${o ? 'Went out in ' + esc(svRoundName(o.key)) : ''}</span></div>${canBack ? `<p style="margin:0 0 10px">You went out in the first ${SV_BACK_ROUNDS} rounds, so you get one second chance. It costs <b class="num">${SV_BACK}</b> and goes into the jackpot.</p><button type="button" class="btn pri" data-act="sv-back" data-run="${esc(run.id)}">Buy back in · ${SV_BACK}</button>` : `<p class="muted" style="margin:0">Pull up a chair. You can still follow along and roast everyone else.</p>`}`;
  } else if (!c) pick = `<div class="sech"><h2>Next round</h2></div><p class="muted" style="margin:0">The next round's games aren't on the board yet. Picks open as soon as they are.</p>`;
  else {
    const mineP = svPickIdx(run.id)[S.me + '--' + c.key], used = svUsed(st, S.me, svPhase(c.key));
    const myLocked = mineP && fxM(mineP.matchId) && svLocked(fxM(mineP.matchId));
    const auto = svAuto(c.games.filter(m => !svLocked(m)), used);
    pick = `<div class="sech"><h2>${esc(svRoundName(c.key))}: pick a team to ${svPhase(c.key) === 'ko' ? 'go through' : 'win'}</h2><span class="muted">Locks 5 minutes before each kickoff</span></div>
      ${mineP ? `<p class="svmine">Your pick: <b>${esc(fxTeam({ name: mineP.team }).name)}</b>${myLocked ? ' · locked in' : ' · you can still change it'}</p>` : auto ? `<p class="svwarn">No pick yet. If you forget, you get <b>${esc(fxTeam({ name: auto.team }).name)}</b>, the biggest favourite you haven't used.</p>` : ''}
      <div class="svgames">${c.games.map(m => { const lk = svLocked(m) || myLocked; return `<div class="svg-r${lk ? ' lk' : ''}"><span class="svg-t">${esc(fxWhen(m.kickoff))}${svLocked(m) ? ' · locked' : ''}</span>${['h', 'a'].map(side => { const t = side === 'h' ? m.home : m.away, u = used.has(t.name), on = mineP && mineP.team === t.name, pr = m.probs ? fxPct(m.probs[side]) + '%' : '';
        return `<button type="button" class="svt${on ? ' on' : ''}" style="--c:${fxTeam(t).c}" data-act="sv-pick" data-run="${esc(run.id)}" data-fx="${esc(m.id)}" data-side="${side}" ${lk || u ? 'disabled' : ''}>${fxKit(t)}<b>${esc(fxTeam(t).name)}</b><small>${u ? 'used' : on ? 'your pick' : pr}</small></button>`; }).join('<span class="svvs">vs</span>')}</div>`; }).join('')}</div>`;
  }
  region($('#svPick'), JSON.stringify([c && c.key, S.vx.sv_picks, S.vx.fx_matches, r, alive, st.backWindow, Math.floor(now() / 60000)]), pick);
  // the board: everyone, round by round
  const rounds = st.rounds.slice(-6);
  const cell = (u, rd) => {
    if (rd.res) { const p = rd.res.picks[u]; if (!p) return '<td></td>'; const out = (rd.res.out || []).includes(u), auto = (rd.res.auto || []).includes(u); return `<td><span class="svp ${out ? 'x' : 'ok'}" style="--c:${fxTeam({ name: p.team }).c}" title="${esc(p.team)}${auto ? ' (auto pick)' : ''}">${esc(fxTeam({ name: p.team }).code)}${auto ? '<i>auto</i>' : ''}</span></td>`; }
    const p = svPickIdx(run.id)[u + '--' + rd.key], m = p && fxM(p.matchId);
    if (!st.alive.has(u)) return '<td></td>';
    if (!p) return `<td><span class="svp none">${u === S.me ? '–' : '?'}</span></td>`;
    const res = m ? svSurvived(rd.key, rd.games, p.team) : null;
    return `<td><span class="svp ${res === true ? 'ok' : res === false ? 'x' : 'live'}" style="--c:${fxTeam({ name: p.team }).c}">${esc(fxTeam({ name: p.team }).code)}</span></td>`;
  };
  const rows = run.members.slice().sort((a, b) => (st.alive.has(b) - st.alive.has(a)) || pname(a).localeCompare(pname(b))).map(u => {
    const o = st.out[u], won = r && r.winners.includes(u), back = (run.backs || {})[u];
    const tag = won ? `<span class="svs win">${r.winners.length > 1 ? 'Split' : 'Winner'}</span>` : st.alive.has(u) ? `<span class="svs alive">Alive${back ? ' · bought back' : ''}</span>` : `<span class="svs out">Out${o ? ' · ' + esc(svRoundName(o.key).replace('Matchweek ', 'MW').replace('Matchday ', 'MD')) : ''}</span>`;
    return `<tr class="${st.alive.has(u) ? '' : 'gone'}"><th>${avatar(u, 'sm')}<span>${esc(u === S.me ? 'You' : pname(u))}</span></th><td>${tag}</td>${rounds.map(rd => cell(u, rd)).join('')}</tr>`;
  }).join('');
  region($('#svBoard'), JSON.stringify([S.vx.sv_runs, S.vx.sv_picks, S.vx.fx_matches, S.vx.players, rounds.length]), `<div class="sech"><h2>The board</h2><span class="muted">Picks show up once they lock</span></div><div class="svtable"><table><thead><tr><th>Player</th><th></th>${rounds.map(rd => `<th>${esc(svRoundName(rd.key).replace('Matchweek ', 'MW').replace('Matchday ', 'MD'))}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`);
  region($('#svRules'), 'svrules', svRulesHTML());
}
const svRulesHTML = () => `<h3>How Survivor works</h3><ul>
  <li>Everyone in the group has to say yes, and everyone buys in for ${SV_BUY}.</li>
  <li>Each round, pick one team to win. In the Champions League knockouts, pick a team to go through instead.</li>
  <li>Lose (or draw) and you're out. A postponed game means you survive.</li>
  <li>No team twice. In the Premier League your list resets once you've used all 20; it also resets when the Champions League knockouts start.</li>
  <li>Picks stay secret until they lock, 5 minutes before that team's kickoff. Forget to pick and you get the biggest favourite you haven't used.</li>
  <li>Out in the first ${SV_BACK_ROUNDS} rounds? One buy-back for ${SV_BACK}.</li>
  <li>The jackpot is the buy-ins and buy-backs, plus the bank's 5% cut of every Matchday bet in the group while the run is on.</li>
  <li>Last one standing takes it all. If everyone left goes out in the same round, it rolls over to the next run. If more than one of you survive to the end of the season, you split it.</li>
  <li>Champions League runs have to start in the league phase. Premier League runs can't start in the last five matchweeks.</li></ul>`;
function svInboxRow(n) {
  const run = n.run, go = `href="#sv-${esc(run.id)}"`;
  if (n.k === 'svagree') return `<div class="inrow"><div class="what">${SV_ICON(15)} <b>${esc(pname(run.createdBy))}</b> wants a ${SV_LG[run.league]} Survivor run<div class="note">${SV_BUY} coins each · it starts once everyone's in</div></div><div class="acts"><button class="btn sm solid-yes" data-act="sv-yes" data-run="${esc(run.id)}">I'm in</button><button class="btn sm" data-act="sv-no" data-run="${esc(run.id)}">No thanks</button></div></div>`;
  if (n.k === 'svpick') { const c = n.st.current, first = Math.min(...c.games.filter(m => !svLocked(m)).map(m => m.kickoff)); return `<div class="inrow"><div class="what">${SV_ICON(15)} Make your Survivor pick for <b>${esc(svRoundName(c.key))}</b><div class="note">First lock ${esc(fxWhen(first - SV_LOCK))} · jackpot ${fmtC(n.st.pot)}</div></div><div class="acts"><a class="btn sm pri" ${go}>Pick</a></div></div>`; }
  return `<div class="inrow"><div class="what">${SV_ICON(15)} You're out of Survivor, but you can buy back in<div class="note">One second chance for ${SV_BACK}</div></div><div class="acts"><a class="btn sm pri" ${go}>See</a></div></div>`;
}
function svHow() { sheet("How Survivor works", `<div class="fxhow">${svRulesHTML().replace('<h3>How Survivor works</h3>', '')}</div>`); }
document.addEventListener('click', async e => {
  const a = e.target.closest('[data-act^="sv-"]'); if (!a) return;
  const run = a.dataset.run ? (S.sv_runs || {})[a.dataset.run] : null;
  try {
    switch (a.dataset.act) {
      case 'sv-how': svHow(); break;
      case 'sv-new': if (guard()) confirmSheet(`Start a ${SV_LG[a.dataset.lg]} run?`, `Everyone in the group gets asked. Once all of you say yes, everyone buys in for ${SV_BUY} and the run starts with the next round.`, 'Ask the group', async () => { const id = await act.svPropose(a.dataset.lg); toast("Asked the group. It starts once everyone's in."); vPop('hyped', 'A Survivor run? Now we\'re talking. Last one standing, winner takes all.', { force: true }); return id; }); break;
      case 'sv-yes': if (run && guard()) { const ok = stats(S.me).avail >= SV_BUY; if (!ok) { toast(`You need ${SV_BUY} free coins to buy in.`); break; } await act.svAgree(run, true); toast("You're in."); } break;
      case 'sv-no': if (run && guard()) confirmSheet('Say no to this run?', 'Everyone has to agree, so this calls the run off.', 'Call it off', () => act.svAgree(run, false), true); break;
      case 'sv-pick': { const m = fxM(a.dataset.fx), st = run && svState(run); if (m && st && st.current && guard()) { await act.svPick(run, st.current, m, a.dataset.side); toast(`Locked and loaded: ${fxTeam(a.dataset.side === 'h' ? m.home : m.away).name}. You can change it until 5 minutes before kickoff.`); } break; }
      case 'sv-back': if (run && guard()) { const st = svState(run); if (stats(S.me).avail < SV_BACK) { toast(`You need ${SV_BACK} free coins.`); break; } confirmSheet('Buy back in?', `${SV_BACK} coins goes into the jackpot and you're back in from the next round. You only get one.`, 'Buy back in', async () => { await act.svBack(run, st); toast("You're back in. Don't waste it."); }); } break;
    }
  } catch (err) { /* toasted */ }
});

// ---------- what's new: Update 3 ----------
function fxNews(again) {
  if (document.querySelector('.news.u3')) return;
  if (again) document.querySelectorAll('.news').forEach(x => x.remove()); // reopened from Matchday: it replaces any other update card
  else if (document.querySelector('.news')) return;
  const n = document.createElement('div');
  n.className = 'news u3'; n.setAttribute('role', 'dialog'); n.setAttribute('aria-label', "What's new in Update 3");
  n.innerHTML = `<button type="button" class="x sm" data-n="x" aria-label="Close">×</button><span class="news-k">Update 3 · Matchday</span>
    <div class="u3-top">${vinnieSVG('hyped', 76)}<h3>${BALL(20)} Bet on the Premier League and the Champions League</h3></div>
    <p>Every game is on the new <b>Matchday</b> tab. Bet a win, a draw or a loss against the bank, then watch the score, the clock and the live chances move on Markets. It all settles itself at full time.</p>
    <ul class="news-list"><li>🏦 Meet <b>Vinnie the Vault</b>, the bank. He has feelings.</li><li>🏆 <b>Survivor jackpot</b>: one pick a round, last one standing wins</li><li>⚽ Live reactions and a match thread for every game</li><li>📸 Recap stories for Instagram, a score predictor, team records and 3 new trophies</li></ul>
    <div class="news-acts"><button type="button" class="btn pri sm" data-n="go">Open Matchday</button><button type="button" class="btn sm" data-n="more">How it works</button><button type="button" class="btn sm ghost" data-n="ok">Got it</button></div>`;
  document.body.appendChild(n);
  requestAnimationFrame(() => n.classList.add('in'));
  // it counts as seen once it's closed, not when it appears, so a quick reload doesn't use it up.
  // It's the last update card anyone gets: closing it retires the older Update 2 and 2.1 cards too.
  const close = () => { const ks = ['news:u3', 'news:u21', 'news:u2'].filter(k => !prefSeen(k)); if (ks.length) markSeen(ks); n.classList.remove('in'); n.classList.add('out'); setTimeout(() => { n.remove(); schedule(); }, 300); };
  n.addEventListener('click', e => {
    const b = e.target.closest('[data-n]'); if (!b) return;
    if (b.dataset.n === 'go') { close(); location.hash = 'footy'; }
    else if (b.dataset.n === 'more') { close(); openGuide('matchday'); }
    else close();
  });
}

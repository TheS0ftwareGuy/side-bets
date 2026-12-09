// ---------- website backend: Supabase auth, data, realtime, photos ----------
const DOCS = ['markets', 'trades', 'comments', 'ious', 'seals', 'reveals', 'loans', 'rl_cards', 'rl_tourneys', 'rl_picks', 'rl_reports', 'rl_bets', 'rl_bounties', 'stakes', 'fx_games', 'fx_bets', 'sv_runs', 'sv_picks', 'fx_preds'];
const SITE = location.origin + location.pathname;
const CONFIGURED = /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(SUPA_URL) && SUPA_KEY.length > 20;
const AV_PREFIX = CONFIGURED ? SUPA_URL + '/storage/v1/object/public/avatars/' : '\u0000';

// "Keep me logged in": the session lives in localStorage (stays after closing the browser)
// or sessionStorage (gone when the tab closes).
const keepLoggedIn = () => { try { return localStorage.getItem('sb:keep') !== '0'; } catch (e) { return true; } };
const setKeep = on => { try { localStorage.setItem('sb:keep', on ? '1' : '0'); } catch (e) { /* private mode */ } };
const authStore = {
  getItem: k => { try { return localStorage.getItem(k) ?? sessionStorage.getItem(k); } catch (e) { return null; } },
  setItem: (k, v) => { try { if (keepLoggedIn()) { localStorage.setItem(k, v); sessionStorage.removeItem(k); } else { sessionStorage.setItem(k, v); localStorage.removeItem(k); } } catch (e) { /* storage blocked */ } },
  removeItem: k => { try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch (e) { /* storage blocked */ } }
};
const supa = CONFIGURED ? createClient(SUPA_URL, SUPA_KEY, {
  auth: { storage: authStore, storageKey: 'sidebets-auth', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
  realtime: { params: { eventsPerSecond: 20 } },
  global: { headers: { 'x-client-info': 'side-bets-web' } }
}) : null;

Object.assign(S, { uid: null, email: '', group: null, groupRow: null, groups: [], role: 'member', gate: null, chan: null, chanDown: false, demo: false, vx: {} });
const bump = b => { S.vx[b] = (S.vx[b] || 0) + 1; };

// ---------- writes: show the change right away, then save it ----------
const pend = {};
const keyOf = (b, id) => (b === 'myFc' ? 'fc' : b) + '/' + id;
function applyLocal(col, id, op, data) {
  const b = col === 'fc' ? 'myFc' : col;
  const cur = S[b][id];
  if (op === 'set' && col !== 'players') S[b][id] = { ...data, id };
  else if (op === 'set' || op === 'update') S[b][id] = merge(cur, data);
  else delete S[b][id];
  bump(b);
}
function serverPut(b, id, doc) {
  let v = doc;
  for (const r of pend[keyOf(b, id)] || []) v = r.op === 'set' && b !== 'players' ? { ...r.data, id } : r.op === 'delete' ? null : merge(v, r.data);
  if (v) S[b][id] = v; else delete S[b][id];
  bump(b);
}
const dropPend = (key, rec) => { const a = pend[key]; if (!a) return; const i = a.indexOf(rec); if (i >= 0) a.splice(i, 1); if (!a.length) delete pend[key]; };
const isNetErr = e => !navigator.onLine || /fetch|network|load failed|timeout/i.test(String((e && e.message) || e));
async function withRetry(fn) {
  try { return await fn(); }
  catch (e) { if (!isNetErr(e) && !(e && /^5/.test(String(e.status || e.code || '')))) throw e; await new Promise(r => setTimeout(r, 600 + Math.random() * 600)); return fn(); }
}
function onWriteErr(e) {
  const msg = String((e && e.message) || '');
  if (isNetErr(e)) toast("You're offline, so that didn't save. Try again when you're back online.");
  else if ((e && e.code === '42501') || /not allowed|row-level security|permission/i.test(msg)) toast("That didn't save: you can't change it. It might be private, or your access changed.");
  else if (/JWT|session/i.test(msg)) toast('Your login expired. Sign in again to keep going.');
  else if (e && (e.code === '23514' || e.code === '22001')) toast("That's too long to save. Trim it down a bit.");
  else if (e && e.code === 'P0001' && msg && !/not found/.test(msg)) toast(msg);
  else toast("Couldn't save just now. Try again.");
  schedule();
}
async function resync(col, id) {
  if (!supa || !S.group) return;
  try {
    if (col === 'players') { const { data } = await supa.from('members').select(MEMBER_COLS).eq('id', id).maybeSingle(); if (data) serverPut('players', id, toPlayer(data)); }
    else if (col === 'fc') { const { data } = await supa.from('forecasts').select('market_id,data').eq('id', S.realMe + '--' + id).maybeSingle(); serverPut('myFc', id, data ? data.data : null); }
    else { const { data } = await supa.from(col).select(col === 'markets' ? 'id,data,comment_count' : 'id,data').eq('id', id).maybeSingle(); serverPut(col, id, data ? docOf(col, data) : null); }
    schedule();
  } catch (e) { /* the next refresh fixes it */ }
}
function write(col, id, op, data) {
  const key = keyOf(col, id);
  if (!S.live) { applyLocal(col, id, op, data); schedule(); return Promise.resolve(); }
  const rec = { op, data };
  (pend[key] = pend[key] || []).push(rec);
  applyLocal(col, id, op, data); schedule();
  const run = async () => {
    try { await withRetry(() => cloudWrite(col, id, op, data)); }
    catch (e) { dropPend(key, rec); onWriteErr(e); resync(col, id); throw e; }
    dropPend(key, rec);
  };
  queues[key] = (queues[key] || Promise.resolve()).catch(() => {}).then(run);
  return queues[key];
}
async function cloudWrite(col, id, op, data) {
  let r;
  if (col === 'players') {
    const patch = {};
    if (data.name != null) patch.name = String(data.name).slice(0, 24);
    if (okColor(data.color)) patch.color = data.color;
    if ('avatar' in data) patch.avatar_url = data.avatar || null;
    r = await supa.from('members').update(patch).eq('id', id).select('id');
    if (!r.error && !(r.data || []).length) r.error = { code: '42501', message: 'not allowed' };
  } else if (col === 'fc') {
    const rid = S.realMe + '--' + id;
    r = op === 'delete' ? await supa.from('forecasts').delete().eq('id', rid)
      : await supa.from('forecasts').upsert({ id: rid, group_id: S.group, member_id: S.realMe, user_id: S.uid, market_id: id, data: merge(S.myFc[id], {}) });
  } else if (col === 'fx_games') {
    // a picked game can't change once it's on the board, so this is a plain insert; someone beating you to it is fine
    r = await supa.from('fx_games').insert({ id, group_id: S.group, data });
    if (r.error && r.error.code === '23505') r.error = null;
  } else if (DOCS.includes(col)) {
    if (op === 'set') r = await supa.from(col).upsert({ id, group_id: S.group, data });
    else if (op === 'update') r = await supa.rpc('merge_doc', { p_table: col, p_id: id, p_patch: data });
    else { r = await supa.from(col).delete().eq('id', id).select('id'); if (!r.error && !(r.data || []).length && S[col][id]) r.error = { code: '42501', message: 'not allowed' }; }
  } else throw new Error('unknown collection');
  if (r.error) throw r.error;
}

// ---------- reading a group ----------
const MEMBER_COLS = 'id,group_id,user_id,name,color,avatar_url,role,test,gone,joined_at';
const toPlayer = r => ({ id: r.id, name: r.name, color: r.color, joinedAt: +r.joined_at || 0, test: !!r.test, avatar: r.avatar_url || '', role: r.role, gone: !!r.gone, unclaimed: !r.user_id && !r.test });
const docOf = (t, r) => t === 'markets' ? { ...(r.data || {}), id: r.id, _cc: r.comment_count || 0 } : { ...(r.data || {}), id: r.id };
async function pageAll(build, cap = 1e6) {
  const out = [];
  for (let from = 0; from < cap; from += 1000) {
    const { data, error } = await build().range(from, from + 999);
    if (error) throw error;
    out.push(...data);
    if (data.length < 1000) break;
  }
  return out;
}
let fetchSeq = 0;
async function fetchAll() {
  const g = S.group, seq = ++fetchSeq;
  const res = await Promise.all([
    supa.from('groups').select('*').eq('id', g).maybeSingle(),
    supa.from('members').select(MEMBER_COLS).eq('group_id', g),
    ...DOCS.map(t => {
      const p = pageAll(() => {
        const q = supa.from(t).select(t === 'markets' ? 'id,data,comment_count' : 'id,data').eq('group_id', g);
        return t === 'comments' ? q.order('created_at', { ascending: false }) : q.order('id');
      }, t === 'comments' ? 2000 : 1e6);
      return t.startsWith('fx_') || t.startsWith('sv_') || t === 'rl_bets' || t === 'rl_bounties' ? p.catch(() => []) : p; // Matchday tables missing or down shouldn't stop the rest loading
    }),
    supa.from('forecasts').select('market_id,data').eq('group_id', g).eq('user_id', S.uid)
  ]);
  if (seq !== fetchSeq || g !== S.group) return false;
  const [grp, mem, ...rest] = res, fc = rest.pop();
  if (grp.error) throw grp.error; if (mem.error) throw mem.error;
  if (!grp.data) { kicked('That group no longer exists.'); return false; }
  S.groupRow = grp.data; bump('group');
  const players = {}; for (const r of mem.data) players[r.id] = toPlayer(r);
  S.players = players; bump('players');
  DOCS.forEach((t, i) => {
    const o = {}; for (const r of rest[i]) o[r.id] = docOf(t, r);
    for (const [k, a] of Object.entries(pend)) { const [c, id] = k.split('/'); if (c === t) { let v = o[id] || null; for (const p of a) v = p.op === 'set' ? { ...p.data, id } : p.op === 'delete' ? null : merge(v, p.data); if (v) o[id] = v; else delete o[id]; } }
    S[t] = o; bump(t);
  });
  const my = {}; for (const r of (fc.data || [])) my[r.market_id] = r.data;
  S.myFc = my; bump('myFc');
  svFetchAt = now();
  await fxFetch().catch(() => { /* games load again on the next refresh */ });
  if (seq !== fetchSeq) return false;
  const me = players[S.realMe];
  if (me) { S.role = me.role; if (me.gone) { kicked('You were removed from ' + (grp.data.name || 'the group') + '.'); return false; } }
  return true;
}
async function fetchThread(mid) {
  if (!S.live || !supa) return;
  const m = S.markets[mid]; if (!m) return;
  const have = Object.values(S.comments).filter(c => c && c.marketId === mid).length;
  if (have >= (m._cc || 0)) return;
  const { data } = await supa.from('comments').select('id,data').eq('market_id', mid).order('created_at', { ascending: false }).limit(400);
  if (!data || S.group !== m._g && false) return;
  for (const r of data) if (!S.comments[r.id]) S.comments[r.id] = docOf('comments', r);
  bump('comments'); schedule();
}

async function fetchMarketKids(mid) {
  if (!supa || !S.group) return;
  try {
    const g = S.group, res = await Promise.all(['trades', 'comments', 'seals', 'reveals', 'ious'].map(t => supa.from(t).select('id,data').eq('market_id', mid).limit(1000)));
    if (g !== S.group) return;
    ['trades', 'comments', 'seals', 'reveals', 'ious'].forEach((t, i) => { for (const r of (res[i].data || [])) if (!S[t][r.id]) S[t][r.id] = docOf(t, r); bump(t); });
    schedule();
  } catch (e) { /* the next refresh picks it up */ }
}
// Matchday games are shared by every group: load the last two weeks and the next ten days, plus anything the group bet on
const fxRowOf = r => ({ ...(r.data || {}), id: r.id, league: r.league, kickoff: +new Date(r.kickoff), status: r.status });
async function fxFetch() {
  if (!supa) return;
  const n = Date.now(), iso = t => new Date(t).toISOString();
  const rows = await pageAll(() => supa.from('fx_matches').select('id,league,kickoff,status,data').gte('kickoff', iso(n - 14 * DAY)).lte('kickoff', iso(n + 10 * DAY)).order('kickoff'), 3000);
  const o = {}; for (const r of rows) o[r.id] = fxRowOf(r);
  const need = [...new Set([...Object.values(S.fx_bets), ...Object.values(S.fx_games)].map(x => x && x.matchId).filter(id => id && !o[id]))];
  for (let i = 0; i < need.length; i += 100) {
    const { data, error } = await supa.from('fx_matches').select('id,league,kickoff,status,data').in('id', need.slice(i, i + 100));
    if (error) throw error;
    for (const r of data || []) o[r.id] = fxRowOf(r);
  }
  S.fx_matches = o; bump('fx_matches'); schedule();
}
let revealT = 0;
const revealSoon = () => { clearTimeout(revealT); revealT = setTimeout(() => { try { autoReveal(); } catch (e) { /* retried on next change */ } }, 600); };
function onRow(t, p) {
  const ev = p.eventType, row = ev === 'DELETE' ? p.old : p.new;
  if (!row || !row.id) return;
  if (t === 'fx_matches') {
    if (ev === 'DELETE') { delete S.fx_matches[row.id]; bump('fx_matches'); schedule(); return; }
    const prev = S.fx_matches[row.id], m = fxRowOf(row);
    S.fx_matches[row.id] = m; bump('fx_matches');
    fxOnChange(prev, m);
    schedule(); return;
  }
  if (t === 'groups') {
    if (row.id !== S.group) return;
    if (ev === 'DELETE') return kicked('This group was deleted.');
    S.groupRow = { ...S.groupRow, ...row }; bump('group');
    const g = S.groups.find(x => x.id === row.id); if (g) g.name = row.name;
  } else if (t === 'members') {
    if (ev === 'DELETE') { if (!S.players[row.id]) return; if (row.id === S.realMe) return kicked('You were removed from the group.'); delete S.players[row.id]; bump('players'); }
    else {
      if (row.group_id !== S.group) return;
      serverPut('players', row.id, toPlayer(row));
      if (row.id === S.realMe) { if (row.gone) return kicked('You were removed from ' + ((S.groupRow && S.groupRow.name) || 'the group') + '.'); S.role = row.role; const g = S.groups.find(x => x.id === S.group); if (g) g.role = row.role; }
      if (S.as === row.id && row.gone) playAs(null);
    }
  } else if (t === 'forecasts') {
    if (ev === 'DELETE') { const mid = String(row.id).split('--').slice(1).join('--'); if (S.myFc[mid] !== undefined && String(row.id).startsWith(S.realMe + '--')) serverPut('myFc', mid, null); }
    else if (row.group_id === S.group && row.member_id === S.realMe) serverPut('myFc', row.market_id, row.data);
    revealSoon();
  } else if (DOCS.includes(t)) {
    if (ev === 'DELETE') { if (S[t][row.id] === undefined) return; serverPut(t, row.id, null); }
    else {
      if (row.group_id !== S.group) return;
      if (row.data == null || (p.errors && p.errors.length)) { resync(t, row.id); return; }
      const fresh = t === 'markets' && ev === 'UPDATE' && !S.markets[row.id];
      serverPut(t, row.id, docOf(t, row));
      if (fresh) fetchMarketKids(row.id); // a 1v1 just went global: load the bets and chat we couldn't see before
    }
    if (t === 'markets' || t === 'reveals') revealSoon();
  }
  schedule();
}
// live reactions ride a broadcast channel: nothing is saved, it just floats across everyone's screen
let fxRxChan = null;
function fxRxLeave() { if (fxRxChan && supa) { try { supa.removeChannel(fxRxChan); } catch (e) { /* closed already */ } } fxRxChan = null; }
function fxRxJoin() {
  fxRxLeave(); if (!supa || !S.group) return;
  const ch = supa.channel('fxr:' + S.group, { config: { broadcast: { self: false } } });
  ch.on('broadcast', { event: 'r' }, ({ payload }) => fxRxGot(payload));
  ch.subscribe(); fxRxChan = ch;
}
function fxRxSend(p) { if (fxRxChan) fxRxChan.send({ type: 'broadcast', event: 'r', payload: p }).catch(() => { /* a lost emoji is fine */ }); }
function teardownGroup() {
  fxRxLeave();
  if (S.chan && supa) { try { supa.removeChannel(S.chan); } catch (e) { /* closed already */ } }
  S.chan = null; fetchSeq++;
  for (const k of Object.keys(pend)) delete pend[k];
  for (const c of COLS) S[c] = {};
  S.fx_matches = {};
  S.myFc = {}; S.groupRow = null; S.as = null; S.ready = false; S.loaded = false;
  proofUrls.clear();
}
function subscribeGroup() {
  const g = S.group;
  const ch = supa.channel('group:' + g + ':' + Math.random().toString(36).slice(2, 8));
  for (const t of ['members', ...DOCS]) ch.on('postgres_changes', { event: '*', schema: 'public', table: t, filter: 'group_id=eq.' + g }, p => onRow(t, p));
  for (const t of ['members', 'comments', 'ious', 'forecasts', 'groups', 'rl_tourneys', 'rl_picks', 'rl_bets', 'rl_bounties']) ch.on('postgres_changes', { event: 'DELETE', schema: 'public', table: t }, p => onRow(t, p));
  ch.on('postgres_changes', { event: '*', schema: 'public', table: 'groups', filter: 'id=eq.' + g }, p => onRow('groups', p));
  ch.on('postgres_changes', { event: '*', schema: 'public', table: 'fx_matches' }, p => onRow('fx_matches', p));
  ch.on('postgres_changes', { event: '*', schema: 'public', table: 'forecasts', filter: 'user_id=eq.' + S.uid }, p => onRow('forecasts', p));
  ch.subscribe(st => {
    if (S.chan !== ch) return;
    if (st === 'SUBSCRIBED') { if (S.chanDown) { S.chanDown = false; refresh(); } }
    else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT' || st === 'CLOSED') S.chanDown = true;
    schedule();
  });
  S.chan = ch;
  fxRxJoin();
}
let refreshing = null;
async function refresh() {
  if (!S.live || !S.group || refreshing) return refreshing;
  refreshing = (async () => { try { if (await fetchAll()) { S.ready = S.loaded = true; S.slow = false; revealSoon(); schedule(); } } catch (e) { if (!S.ready) { S.slow = true; schedule(); } } finally { refreshing = null; } })();
  return refreshing;
}
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  if (S.live && hiddenAt && Date.now() - hiddenAt > 45000) refresh();
});
window.addEventListener('online', () => { if (S.live) { toast('Back online.'); refresh(); } });
window.addEventListener('offline', () => { if (S.live) toast("You're offline. You'll see new bets when you're back."); });

async function loadMyGroups() {
  const { data, error } = await supa.from('members').select('id,role,group_id,groups(id,name)').eq('user_id', S.uid).eq('gone', false);
  if (error) throw error;
  S.groups = (data || []).filter(r => r.groups).map(r => ({ id: r.group_id, name: r.groups.name, role: r.role, member: r.id })).sort((a, b) => a.name.localeCompare(b.name));
  return S.groups;
}
async function openGroup(gid) {
  const g = S.groups.find(x => x.id === gid) || S.groups[0];
  if (!g) return showGate('nogroup');
  teardownGroup(); hideGate();
  S.group = g.id; S.realMe = S.me = g.member; S.role = g.role; S.live = true; S.booting = false; S.slow = false;
  VP = null; F.opp = ''; mounted = null; introDone = false;
  ls.set('group:' + S.uid, g.id);
  subscribeGroup(); render();
  const slow = setTimeout(() => { if (!S.ready) { S.slow = true; schedule(); } }, 9000);
  await Promise.all([refresh(), S.prefs == null ? loadPrefs() : null]); clearTimeout(slow);
  afterReady();
}
function kicked(msg) {
  toast(msg);
  teardownGroup(); S.group = null;
  setTimeout(async () => { try { await loadMyGroups(); } catch (e) { S.groups = []; } if (S.groups.length) openGroup(S.groups[0].id); else showGate('nogroup'); }, 50);
  return false;
}

// ---------- accounts ----------
const AUTH_ERR = [
  [/invalid login credentials/i, "That email and password don't match. Try again or reset your password."],
  [/already registered|already been registered|exists/i, 'There\'s already an account with that email. Sign in instead.'],
  [/email not confirmed/i, 'Confirm your email first: check your inbox for the link.'],
  [/rate limit|too many/i, 'Too many tries. Wait a minute and try again.'],
  [/password should be|weak password|at least/i, 'Pick a stronger password: at least 8 characters, not a common one.'],
  [/invalid email|unable to validate email|email address .* invalid/i, "That email address doesn't look right."],
  [/fetch|network/i, "Can't reach the server. Check your connection."]
];
const authMsg = e => { const m = String((e && e.message) || e || ''); for (const [re, t] of AUTH_ERR) if (re.test(m)) return t; return m || 'Something went wrong. Try again.'; };

async function signOut() {
  teardownGroup(); S.live = false; S.group = null; S.uid = null; S.groups = [];
  try { await supa.auth.signOut({ scope: 'local' }); } catch (e) { authStore.removeItem('sidebets-auth'); }
  showGate('in');
}
async function deleteAccount() {
  const { error } = await supa.rpc('delete_my_account');
  if (error) throw error;
  await signOut();
  toast('Your account is deleted. Your past bets stay on the record under your old name.');
}

// ---------- photos ----------
async function squareJpeg(file, size, crop = true) {
  if (!file || !/^image\//.test(file.type)) throw new Error('Pick an image file.');
  if (file.size > 20e6) throw new Error('That photo is over 20 MB. Pick a smaller one.');
  let src;
  try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch (e) { src = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("Couldn't read that image.")); i.src = URL.createObjectURL(file); }); }
  const w = src.width, h = src.height, c = document.createElement('canvas');
  let sx = 0, sy = 0, sw = w, sh = h, cw, ch;
  if (crop) { const s = Math.min(w, h); sx = (w - s) / 2; sy = (h - s) / 2; sw = sh = s; cw = ch = size; }
  else { const k = Math.min(1, size / Math.max(w, h)); cw = Math.round(w * k); ch = Math.round(h * k); }
  c.width = cw; c.height = ch;
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, cw, ch);
  x.drawImage(src, sx, sy, sw, sh, 0, 0, cw, ch);
  if (src.close) src.close();
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.86));
  if (!blob) throw new Error("Couldn't process that image.");
  return blob; // re-encoding also strips the photo's location data
}
const blobToData = b => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); });
async function setAvatar(memberId, file) {
  if (!file) {
    const old = P(memberId) && P(memberId).avatar;
    await write('players', memberId, 'set', { avatar: '' });
    if (S.live && old && old.startsWith(AV_PREFIX + S.uid + '/')) supa.storage.from('avatars').remove([old.slice(AV_PREFIX.length)]).catch(() => {});
    return;
  }
  const blob = await squareJpeg(file, 320);
  if (!S.live) return write('players', memberId, 'set', { avatar: await blobToData(blob) });
  const path = S.uid + '/' + memberId + '-' + Date.now().toString(36) + '.jpg';
  const { error } = await supa.storage.from('avatars').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: false });
  if (error) throw error;
  const old = P(memberId) && P(memberId).avatar;
  await write('players', memberId, 'set', { avatar: AV_PREFIX + path });
  if (old && old.startsWith(AV_PREFIX + S.uid + '/')) supa.storage.from('avatars').remove([old.slice(AV_PREFIX.length)]).catch(() => {});
}
const proofUrls = new Map();
function proofUrl(path) {
  if (!path) return '';
  if (/^(data:image\/|blob:)/.test(path)) return path;
  if (!S.live || !/^[0-9a-f-]{36}\/[\w.-]+$/.test(path)) return '';
  const c = proofUrls.get(path);
  if (c && c.exp > Date.now()) return c.url;
  if (!c || c.exp <= Date.now()) {
    proofUrls.set(path, { url: c ? c.url : '', exp: Date.now() + 30000 });
    supa.storage.from('proofs').createSignedUrl(path, 3600).then(({ data }) => { if (data && data.signedUrl) { proofUrls.set(path, { url: data.signedUrl, exp: Date.now() + 3300e3 }); bump('ious'); schedule(); } }).catch(() => {});
  }
  return c ? c.url : '';
}
// what the old artifact called "assets" and "downloads"
assets = {
  async upload(file) {
    const blob = await squareJpeg(file, 1400, false);
    if (!S.live) return { id: await blobToData(blob) };
    const path = S.group + '/' + (crypto.randomUUID ? crypto.randomUUID() : newId()) + '.jpg';
    const { error } = await supa.storage.from('proofs').upload(path, blob, { contentType: 'image/jpeg', upsert: false });
    if (error) throw error;
    return { id: path };
  }
};
downloads = {
  async save({ filename, data }) {
    const file = new File([data], filename, { type: data.type || 'image/png' });
    if (navigator.canShare && matchMedia('(pointer: coarse)').matches && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: 'Side Bets slip' }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
};

// ---------- boot ----------
const qs = new URLSearchParams(location.search);
let wantReset = qs.get('reset') === '1';
async function boot() {
  route = parseHash();
  if (route.v === 'join') { S.joinToken = route.token; history.replaceState(null, '', location.pathname + location.search + '#markets'); route = { v: 'markets' }; ls.set('join', S.joinToken); }
  else S.joinToken = ls.get('join', null);
  // #signup is the shareable "make an account" link: it opens straight on the sign-up form
  const wantSignup = location.hash === '#signup';
  if (wantSignup) { history.replaceState(null, '', location.pathname + location.search + '#markets'); route = { v: 'markets' }; }
  if (!CONFIGURED) { showGate('in'); return; }
  supa.auth.onAuthStateChange((ev, session) => {
    setTimeout(() => {
      if (ev === 'PASSWORD_RECOVERY') { wantReset = true; showGate('reset'); }
      else if (ev === 'SIGNED_OUT' && S.uid) { teardownGroup(); S.live = false; S.uid = null; S.group = null; showGate('in'); }
      else if (ev === 'SIGNED_IN' && session && !S.uid && S.gate && S.gate !== 'reset' && !S.entering) enterApp(session);
    }, 0);
  });
  let session = null;
  try { ({ data: { session } } = await supa.auth.getSession()); } catch (e) { session = null; }
  if (qs.has('code') || qs.has('reset') || qs.has('error_description')) {
    const err = qs.get('error_description');
    history.replaceState(null, '', location.pathname + location.hash);
    if (err) toast(err.includes('expired') ? 'That link has expired. Ask for a new one.' : err);
  }
  if (session && wantReset) return showGate('reset');
  if (!session) return showGate(S.joinToken ? 'join' : wantSignup ? 'up' : 'in');
  await enterApp(session);
}
async function enterApp(session) {
  if (S.entering) return; S.entering = true;
  try {
    S.uid = session.user.id; S.email = session.user.email || '';
    let joined = null;
    if (S.joinToken) {
      const tok = S.joinToken; S.joinToken = null; ls.set('join', null);
      const nm = S.pendingName || (session.user.user_metadata && session.user.user_metadata.name) || '';
      const { data, error } = await supa.rpc('accept_invite', { p_token: tok, p_name: nm, p_color: S.pendingColor || PCOLORS[Math.floor(Math.random() * PCOLORS.length)] });
      if (error) toast(error.message || "Couldn't use that invite."); else joined = data;
    }
    await loadMyGroups();
    if (!S.groups.length) return showGate('nogroup');
    const last = ls.get('group:' + S.uid, null);
    await openGroup(joined || (S.groups.some(g => g.id === last) ? last : S.groups[0].id));
    if (joined) { const g = S.groups.find(x => x.id === joined); setTimeout(() => { stamp("You're in!", 'var(--yes)'); toast('Welcome to ' + (g ? g.name : 'the group') + '.'); SB.confetti && SB.confetti({ colors: [pcolor(S.me), '#ffc43d', '#00a368'] }); }, 500); }
  } catch (e) {
    toast(isNetErr(e) ? "Can't reach Side Bets. Check your connection and reload." : "Couldn't load your groups. Reload to try again.");
    showGate('in');
  } finally { S.entering = false; }
}

// ---------- the front door: sign in, sign up, invites, password reset ----------
const GATE_TAPE = [
  ['World', 'Toronto gets 30 cm of snow from one storm', 41, 6], ['Friends', 'Someone shows up 30+ min late to Friday dinner', 68, 7],
  ['Money', 'Bitcoin closes above $150k on Jun 30', 22, -8], ['Sports', 'Leafs make the second round', 35, 4],
  ['University', 'The group project gets an A', 57, 3], ['Friends', 'The group chat goes silent for 48 hours', 9, -2],
  ['Culture', 'Someone actually finishes the reading list', 14, 1], ['Tech', 'A new phone gets bought before the old one dies', 73, 5],
  ['Miscellaneous', 'Someone cries at the wedding', 88, 2], ['Politics', 'The by-election goes to a recount', 18, -3]
];
let gateStorm = null, gateTimer = 0, gateInvite = null, gateTab = 'up';
const pwScore = p => { let s = 0; if (p.length >= 8) s++; if (p.length >= 12) s++; if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++; if (/\d/.test(p)) s++; if (/[^A-Za-z0-9]/.test(p)) s++; return Math.min(4, s); };
const EYE = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const pwField = (id, label, auto, hint = '') => `<div class="fld"><label for="${id}">${label}</label><div class="pw"><input id="${id}" class="inp" type="password" autocomplete="${auto}" minlength="8" maxlength="72" required><button type="button" class="eye" data-eye="${id}" aria-label="Show password">${EYE}</button></div>${hint}</div>`;
const keepBox = () => `<label class="keep"><input type="checkbox" id="gKeep" ${keepLoggedIn() ? 'checked' : ''}><span class="kbox" aria-hidden="true"></span><span>Keep me logged in<small>Stay signed in on this device. Turn off on a shared computer.</small></span></label>`;
const meter = '<div class="pwm" id="gMeter" aria-hidden="true"><i></i><i></i><i></i><i></i></div><p class="note" id="gMeterT">8 characters or more.</p>';

function gateShell() {
  const tape = GATE_TAPE.map(([c, t, p, d]) => `<span class="tk"><i class="d" style="--tc:${CATS[c]}"></i><span class="tt">${esc(t)}</span><b class="num">${p}%</b><span class="${d > 0 ? 'up' : 'dn'} num">${d > 0 ? '▲' : '▼'}${Math.abs(d)}</span></span>`).join('');
  const mark = ($('#logoMark') ? $('#logoMark').outerHTML : '').replace(/id="logoMark"/, '').replace(/lg([AC])/g, 'lg$1g');
  return `<canvas class="bfx" aria-hidden="true"></canvas>
    <div class="gwrap">
      <section class="gpitch">
        <div class="logo glogo">${mark}<span class="wm">Side<b>Bets</b></span></div>
        <h1 class="gh" id="gHead"></h1>
        <p class="gsub" id="gSub"></p>
        <div class="gduel" id="gDuel"></div>
        <ul class="gfeat"><li><b>1v1s</b> and markets for the whole group</li><li><b>Odds you both agree on</b>, then bet at them</li><li><b>Sealed forecasts</b> that score your gut</li><li><b>An IOU wallet</b> that never forgets who owes ice cream</li></ul>
      </section>
      <section class="gcard" id="gCard" aria-live="polite"></section>
    </div>
    <div class="ticker gtick" aria-hidden="true"><span class="live"><i></i><span>Live</span></span><div class="track"><div class="run" style="animation-duration:70s"><div class="tseg">${tape}</div><div class="tseg">${tape}</div></div></div></div>
    <footer class="gfoot"><span>Pretend coins. Real ice cream.</span><button type="button" class="lnk" data-act="guide">How it works</button><button type="button" class="lnk" data-act="privacy">Privacy and house rules</button></footer>`;
}
function showGate(mode) {
  stopStorm();
  S.gate = mode; document.body.classList.add('gated');
  if (sheetClose) sheetClose();
  let g = $('#gate');
  if (!g) {
    g = document.createElement('div'); g.id = 'gate'; g.className = 'gate'; g.setAttribute('role', 'main');
    document.body.appendChild(g); g.innerHTML = gateShell();
    gateStorm = makeStorm(g.querySelector('.bfx'), g); gateStorm.start();
    let k = -1;
    gateTimer = setInterval(() => { const el = $('#gtag'), n = punchIndex(); if (!el || n === k) return; k = n; el.classList.add('out'); setTimeout(() => { el.textContent = punchline(n); el.classList.remove('out'); }, 420); }, 500);
  }
  if (mode === 'join' && S.joinToken && (!gateInvite || gateInvite.token !== S.joinToken)) loadInviteInfo(S.joinToken);
  paintGate();
}
function hideGate() {
  S.gate = null; document.body.classList.remove('gated');
  if (gateStorm) { gateStorm.destroy(); gateStorm = null; }
  clearInterval(gateTimer);
  const g = $('#gate'); if (g) g.remove();
  mounted = null;
}
async function loadInviteInfo(tok) {
  gateInvite = { token: tok, loading: true }; paintGate();
  try {
    const { data, error } = await supa.rpc('invite_info', { p_token: tok });
    if (error) throw error;
    gateInvite = { token: tok, ...(data || { ok: false }) };
    if (gateInvite.ok && gateInvite.claim) gateTab = 'up';
  } catch (e) { gateInvite = { token: tok, ok: false, net: isNetErr(e) }; }
  if (S.gate === 'join') paintGate();
}
const fakeAv = (name, color, url, extra = '') => `<span data-strike class="av lg${url ? ' pic' : ''}" style="background:${okColor(color) || '#5b6470'}"${extra}>${url && String(url).startsWith(AV_PREFIX) ? `<img src="${esc(url)}" alt="">` : esc(initials(name))}</span>`;
function paintGate() {
  const g = $('#gate'); if (!g) return;
  const mode = S.gate, inv = mode === 'join' ? gateInvite : null;
  let head = 'Call it. Bet it.<br><span>Collect the ice cream.</span>', sub = 'Private prediction markets for you and your friends. Agree on the odds, bet pretend coins, settle up in real food.';
  let duel = `<div class="gp">${fakeAv('You', '#00a368')}<b>You</b><small class="up num">+340</small></div><div class="gvs">${BOLT}<div class="big num">3<i>–</i>2</div><div class="tagline" id="gtag">${esc(punchline(punchIndex()))}</div></div><div class="gp">${fakeAv('?', '#f08a24')}<b>Your friend</b><small class="dn num">−340</small></div>`;
  if (inv && inv.ok && inv.claim) {
    head = `Welcome back,<br><span>${esc(inv.claim.name)}.</span>`;
    sub = `Your seat in <b>${esc(inv.group)}</b> is saved: every bet, coin, IOU and trophy. Make a login and pick up right where you left off.`;
    duel = `<div class="gp solo">${fakeAv(inv.claim.name, inv.claim.color, inv.claim.avatar)}<b>${esc(inv.claim.name)}</b><small>Seat reserved</small></div><div class="gvs">${BOLT}<div class="tagline" id="gtag">${esc(punchline(punchIndex()))}</div></div>`;
  } else if (inv && inv.ok) {
    const who = inv.inviter ? inv.inviter.name : 'A friend';
    head = `${esc(who)} wants you in<br><span>${esc(inv.group)}.</span>`;
    sub = `${inv.members} of ${inv.max} seats taken. Make an account and you're straight in, with ${fmtC(START)} coins to bet.`;
    duel = `<div class="gp">${inv.inviter ? fakeAv(inv.inviter.name, inv.inviter.color, inv.inviter.avatar) : fakeAv('?', '#5b6470')}<b>${esc(who)}</b><small>Waiting on you</small></div><div class="gvs">${BOLT}<div class="big num">0<i>–</i>0</div><div class="tagline" id="gtag">${esc(punchline(punchIndex()))}</div></div><div class="gp">${fakeAv('You', '#00a368')}<b>You</b><small>New challenger</small></div>`;
  } else if (mode === 'nogroup') { head = 'Pull up<br><span>a chair.</span>'; sub = "You're signed in but not in a group yet. Start one and invite your friends, or use an invite link someone sent you."; }
  else if (mode === 'reset') { head = 'New password,<br><span>same trash talk.</span>'; sub = 'Pick a new password and get back to your bets.'; }
  const set = (id, html) => { const el = $('#' + id, g); if (el && el.dataset.h !== html) { el.dataset.h = html; el.innerHTML = html; } };
  set('gHead', head); set('gSub', sub); set('gDuel', duel);
  $('#gCard', g).innerHTML = gateCard(mode, inv);
  wireGate(g, mode, inv);
}
function gateCard(mode, inv) {
  const err = '<p class="gerr" id="gErr" role="alert" hidden></p>';
  if (!CONFIGURED) return `<h2>Side Bets</h2><p class="muted">This copy of Side Bets isn't connected to a database yet.</p><button class="btn pri big" type="button" data-act="demo">Look around the demo</button>`;
  if (mode === 'join') {
    if (!inv || inv.loading) return `<h2>Checking your invite…</h2><div class="gspin" aria-hidden="true"></div>`;
    if (!inv.ok) return `<h2>${inv.net ? "Can't reach Side Bets" : 'This invite has expired'}</h2><p class="muted">${inv.net ? 'Check your connection and reload the page.' : 'Invite links last 7 days and can only be used so many times. Ask your friend for a fresh one.'}</p><button class="btn pri big" type="button" data-gmode="in">Sign in instead</button>`;
    if (inv.full) return `<h2>This group is full</h2><p class="muted">${esc(inv.group)} already has ${inv.max} players. Ask the admin to make room.</p><button class="btn big" type="button" data-gmode="in">Sign in</button>`;
    const claim = !!inv.claim;
    const tabs = `<div class="gtabs" role="tablist"><button type="button" role="tab" data-gtab="up" aria-selected="${gateTab === 'up'}">${claim ? 'Make my login' : 'New here'}</button><button type="button" role="tab" data-gtab="in" aria-selected="${gateTab === 'in'}">I have an account</button></div>`;
    if (gateTab === 'in') return `${tabs}<form id="gForm" data-kind="in" novalidate><div class="fld"><label for="gEmail">Email</label><input id="gEmail" class="inp" type="email" autocomplete="email" required></div>${pwField('gPw', 'Password', 'current-password')}${keepBox()}${err}<button class="btn pri big" id="gGo">Sign in and ${claim ? 'claim my seat' : 'join'}</button></form>`;
    return `${tabs}<form id="gForm" data-kind="up" novalidate>${claim ? '' : `<div class="fld"><label for="gName">Your name</label><input id="gName" class="inp" maxlength="24" autocomplete="nickname" placeholder="What your friends call you" required></div>`}<div class="fld"><label for="gEmail">Email</label><input id="gEmail" class="inp" type="email" autocomplete="email" required></div>${pwField('gPw', 'Password', 'new-password', meter)}${keepBox()}${err}<button class="btn pri big" id="gGo">${claim ? 'Make my login' : 'Join ' + esc(inv.group)}</button><p class="note">By joining you agree to the <button type="button" class="lnk" data-act="privacy">house rules and privacy notes</button>.</p></form>`;
  }
  if (mode === 'up') return `<h2>Make an account</h2><p class="muted">Free. Takes ten seconds.</p><form id="gForm" data-kind="up" novalidate><div class="fld"><label for="gName">Your name</label><input id="gName" class="inp" maxlength="24" autocomplete="nickname" placeholder="What your friends call you" required></div><div class="fld"><label for="gEmail">Email</label><input id="gEmail" class="inp" type="email" autocomplete="email" required></div>${pwField('gPw', 'Password', 'new-password', meter)}${keepBox()}${err}<button class="btn pri big" id="gGo">Create account</button></form><p class="gswap">Already have one? <button type="button" class="lnk" data-gmode="in">Sign in</button></p><p class="gswap">Got an invite link? Just open it: it brings you straight into the group.</p>`;
  if (mode === 'forgot') return `<h2>Reset your password</h2><p class="muted">We'll email you a link to pick a new one.</p><form id="gForm" data-kind="forgot" novalidate><div class="fld"><label for="gEmail">Email</label><input id="gEmail" class="inp" type="email" autocomplete="email" required></div>${err}<button class="btn pri big" id="gGo">Send reset link</button></form><p class="note">No email after a few minutes? Your group admin can send you a comeback link from the Group page.</p><p class="gswap"><button type="button" class="lnk" data-gmode="in">Back to sign in</button></p>`;
  if (mode === 'reset') return `<h2>Pick a new password</h2><form id="gForm" data-kind="reset" novalidate>${pwField('gPw', 'New password', 'new-password', meter)}${pwField('gPw2', 'Type it again', 'new-password')}${err}<button class="btn pri big" id="gGo">Save new password</button></form>`;
  if (mode === 'nogroup') return `<h2>Start a group</h2><form id="gForm" data-kind="group" novalidate><div class="fld"><label for="gGroup">Group name</label><input id="gGroup" class="inp" maxlength="40" placeholder="The Usual Suspects" required></div><div class="fld"><label for="gName">Your name in it</label><input id="gName" class="inp" maxlength="24" required></div><div class="fld"><span class="lbl">Your colour</span><div class="sw" id="gCol">${PCOLORS.map((c, i) => `<button type="button" data-c="${c}" style="background:${c}" aria-label="Colour ${c}" aria-pressed="${i === 0}"></button>`).join('')}</div></div>${err}<button class="btn pri big" id="gGo">Start the group</button></form>
    <div class="gor"><span>or</span></div><form id="gForm2" novalidate><div class="fld"><label for="gLink">Paste an invite link</label><input id="gLink" class="inp" placeholder="https://…#join-…" autocomplete="off"></div><button class="btn big">Join with this link</button></form>
    <p class="gswap">Signed in as ${esc(S.email)}. <button type="button" class="lnk" data-act="signout-now">Sign out</button></p>`;
  return `<h2>Welcome back</h2><p class="muted">Sign in to see what you owe.</p><form id="gForm" data-kind="in" novalidate><div class="fld"><label for="gEmail">Email</label><input id="gEmail" class="inp" type="email" autocomplete="email" required></div>${pwField('gPw', 'Password', 'current-password')}<div class="grow">${keepBox()}<button type="button" class="lnk" data-gmode="forgot">Forgot password?</button></div>${err}<button class="btn pri big" id="gGo">Sign in</button></form><p class="gswap">New here? <button type="button" class="lnk" data-gmode="up">Make an account</button></p><div class="gor"><span>or</span></div><button type="button" class="btn big ghost" data-act="demo">Look around the demo first</button>`;
}
function wireGate(g, mode, inv) {
  const f = $('#gForm', g), errEl = $('#gErr', g), go = $('#gGo', g);
  const fail = m => { if (errEl) { errEl.textContent = m; errEl.hidden = false; } if (go) { go.disabled = false; go.classList.remove('busy'); } const c = $('#gCard', g); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); };
  const busy = () => { if (errEl) errEl.hidden = true; if (go) { go.disabled = true; go.classList.add('busy'); } };
  const pw = $('#gPw', g), mt = $('#gMeter', g);
  if (pw && mt) pw.oninput = () => { const s = pwScore(pw.value); mt.dataset.s = pw.value ? s : ''; $('#gMeterT', g).textContent = !pw.value ? '8 characters or more.' : pw.value.length < 8 ? (8 - pw.value.length) + ' more characters.' : ['Weak', 'Weak', 'Okay', 'Strong', 'Very strong'][s] + '.'; };
  let col = PCOLORS[0];
  const cw = $('#gCol', g); if (cw) cw.onclick = e => { const t = e.target.closest('[data-c]'); if (!t) return; col = t.dataset.c; $$('[data-c]', cw).forEach(x => x.setAttribute('aria-pressed', x === t)); };
  const gn = $('#gName', g); if (gn && mode === 'nogroup' && !gn.value) gn.value = (S.authName || '').slice(0, 24);
  setTimeout(() => { const first = $('#gCard input:not([type=checkbox])', g); if (first && matchMedia('(pointer: fine)').matches) first.focus(); }, 60);
  const f2 = $('#gForm2', g);
  if (f2) f2.onsubmit = async e => {
    e.preventDefault();
    const m = String($('#gLink', g).value).match(/join-([a-f0-9]{16,64})/i);
    if (!m) return fail("That doesn't look like a Side Bets invite link.");
    S.joinToken = m[1]; busy();
    const { data: { session } } = await supa.auth.getSession();
    if (session) enterApp(session);
  };
  if (!f) return;
  f.onsubmit = async e => {
    e.preventDefault();
    const kind = f.dataset.kind, email = ($('#gEmail', g)?.value || '').trim(), pass = pw ? pw.value : '';
    const keep = $('#gKeep', g); if (keep) setKeep(keep.checked);
    if ((kind === 'in' || kind === 'up' || kind === 'forgot') && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return fail('Enter your email address.');
    if ((kind === 'up' || kind === 'reset') && pass.length < 8) return fail('Use at least 8 characters for your password.');
    if (kind === 'in' && !pass) return fail('Enter your password.');
    busy();
    try {
      if (kind === 'in') {
        const { data, error } = await supa.auth.signInWithPassword({ email, password: pass });
        if (error) throw error;
        await enterApp(data.session);
      } else if (kind === 'up') {
        const nm = ($('#gName', g)?.value || '').trim() || (inv && inv.claim ? inv.claim.name : '');
        if (!nm) return fail('Pick a name your friends will recognise.');
        S.pendingName = nm; S.authName = nm;
        const { data, error } = await supa.auth.signUp({ email, password: pass, options: { data: { name: nm }, emailRedirectTo: SITE } });
        if (error) throw error;
        if (!data.session) { $('#gCard', g).innerHTML = `<h2>Check your inbox</h2><p class="muted">We sent a link to <b>${esc(email)}</b>. Open it to finish making your account${S.joinToken ? ' and join the group' : ''}.</p>`; return; }
        await enterApp(data.session);
      } else if (kind === 'forgot') {
        const { error } = await supa.auth.resetPasswordForEmail(email, { redirectTo: SITE + '?reset=1' });
        if (error) throw error;
        $('#gCard', g).innerHTML = `<h2>Check your inbox</h2><p class="muted">If <b>${esc(email)}</b> has an account, a reset link is on its way. It works for an hour.</p><p class="note">Nothing arriving? Check spam, or ask your group admin for a comeback link.</p><p class="gswap"><button type="button" class="lnk" data-gmode="in">Back to sign in</button></p>`;
      } else if (kind === 'reset') {
        if (pass !== ($('#gPw2', g)?.value || '')) return fail("Those passwords don't match.");
        const { error } = await supa.auth.updateUser({ password: pass });
        if (error) throw error;
        wantReset = false; toast('Password updated.');
        const { data: { session } } = await supa.auth.getSession();
        S.gate = 'in'; await enterApp(session);
      } else if (kind === 'group') {
        const gname = ($('#gGroup', g)?.value || '').trim(), nm = ($('#gName', g)?.value || '').trim();
        if (!gname) return fail('Give your group a name.');
        if (!nm) return fail('Pick your name.');
        const { data, error } = await supa.rpc('create_group', { p_name: gname, p_member_name: nm, p_color: col });
        if (error) throw error;
        await loadMyGroups(); await openGroup(data);
        setTimeout(() => { stamp('Group started!', 'var(--yes)'); toast("You're the admin. Invite friends from the Group page."); }, 400);
      }
    } catch (err) { fail(authMsg(err)); }
  };
}
// gate buttons
document.addEventListener('click', async e => {
  const m = e.target.closest('[data-gmode]'); if (m) { e.preventDefault(); showGate(m.dataset.gmode); return; }
  const t = e.target.closest('[data-gtab]'); if (t) { gateTab = t.dataset.gtab; paintGate(); return; }
  const eye = e.target.closest('[data-eye]'); if (eye) { const i = $('#' + eye.dataset.eye); if (i) { const show = i.type === 'password'; i.type = show ? 'text' : 'password'; eye.setAttribute('aria-label', show ? 'Hide password' : 'Show password'); eye.classList.toggle('on', show); } return; }
  const a = e.target.closest('[data-act]');
  if (!a) return;
  if (a.dataset.act === 'demo') { S.demo = true; hideGate(); loadDemo(); }
  else if (a.dataset.act === 'signout-now') signOut();
  else if (a.dataset.act === 'privacy') openPrivacy();
  else if (a.dataset.act === 'guide' && S.gate) openGuide(0);
});

function openPrivacy() {
  sheet('Privacy and house rules', `
    <div class="prose">
      <h3>The house rules</h3>
      <p>Side Bets is a game between friends. Coins are pretend and can't be bought, sold or cashed out. Real-life stakes like ice cream or dinner are a handshake between the two of you; Side Bets just keeps the receipt. Don't use it for real-money gambling.</p>
      <h3>What's stored</h3>
      <p>Your email address and a securely hashed password (we never see your password), your display name, colour and profile photo, and everything you do in your groups: markets, odds, bets, comments, reactions, IOUs and proof photos.</p>
      <h3>Who sees it</h3>
      <p>Only people in your group see the group's markets and chat. A 1v1 is visible only to the two players in it. Secret forecasts are visible only to you until the market settles. Profile photos are stored at a hard-to-guess public address so they load fast; proof photos stay private to your group. Photos are re-encoded when you upload them, which removes their location data.</p>
      <h3>Where it lives</h3>
      <p>Data is stored with Supabase in Canada (Central). Sign-in uses secure, expiring session tokens. With "Keep me logged in" off, you're signed out when you close the browser tab.</p>
      <h3>Leaving</h3>
      <p>You can leave a group or delete your account from your profile at any time. Your past bets stay on the group's record under your old name, so nobody's history breaks; everything tied to your login is removed.</p>
      <p class="note">Questions or a problem? Talk to your group admin.</p>
    </div>`);
}

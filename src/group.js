// ---------- the Group page: members, admins, invite links ----------
let invites = null, newLink = null, memQ = '';
const inviteUrl = tok => SITE + '#join-' + tok;
async function loadInvites() {
  if (!S.live || S.role !== 'admin') { invites = []; return; }
  const { data, error } = await supa.from('invites').select('token,max_uses,uses,claim_member,reclaim,expires_at,created_at').eq('group_id', S.group).eq('revoked', false).gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false });
  invites = error ? [] : (data || []).filter(i => i.uses < i.max_uses);
  bump('invites'); schedule();
}
async function makeInvite(opts) {
  const row = { group_id: S.group, created_by: S.realMe, max_uses: opts.uses || 1, claim_member: opts.claim || null, reclaim: !!opts.reclaim };
  if (opts.days) row.expires_at = new Date(Date.now() + opts.days * DAY).toISOString();
  const { data, error } = await supa.from('invites').insert(row).select('token,max_uses,uses,claim_member,reclaim,expires_at,created_at').single();
  if (error) throw error;
  newLink = data; await loadInvites();
  return data;
}
const seatsTaken = () => Object.values(S.players).filter(p => !p.test && !p.gone).length;
const groupMax = () => (S.groupRow && S.groupRow.max_members) || 50;
function linkBox(i, big) {
  const url = inviteUrl(i.token), who = i.claim_member ? P(i.claim_member) : null;
  const what = who ? (i.reclaim ? `Comeback link for ${esc(who.name)}` : `Seat for ${esc(who.name)}`) : i.max_uses > 1 ? `Anyone with the link · ${i.uses}/${i.max_uses} used` : 'One person';
  return `<div class="lbox${big ? ' big' : ''}"><div class="lmeta"><b>${what}</b><small>Expires ${dayStr(new Date(i.expires_at).getTime())}</small></div><input class="inp lurl" readonly value="${esc(url)}" aria-label="Invite link" data-sel><div class="lacts"><button class="btn sm pri" data-act="copy" data-copy="${esc(url)}">Copy</button>${navigator.share ? `<button class="btn sm" data-act="share" data-copy="${esc(url)}" data-text="${esc(who ? 'Your Side Bets seat is waiting. Make a login here:' : 'Come bet against me on Side Bets.')}">Share</button>` : ''}${big ? '' : `<button class="btn sm ghost" data-act="inv-revoke" data-tok="${esc(i.token)}">Revoke</button>`}</div></div>`;
}
function renderGroup(v) {
  if (mounted !== 'group') {
    mounted = 'group'; stopStorm(); if (chartI) { chartI.destroy(); chartI = null; } if (ledChart) { ledChart.destroy(); ledChart = null; }
    v.innerHTML = `<div class="wrap sec gpage"><div id="gHd"></div><div class="gcols"><div class="gmain"><section class="blk" id="gInv"></section><section class="blk" id="gMem"></section></div><aside class="gside"><section class="blk" id="gYou"></section><section class="blk" id="gList"></section><section class="blk" id="gDanger"></section></aside></div></div>`;
    newLink = null; invites = null; if (S.live) loadInvites();
  }
  const admin = S.live && S.role === 'admin', gname = S.live ? ((S.groupRow && S.groupRow.name) || 'Your group') : 'Demo group';
  const n = seatsTaken(), max = groupMax();
  region($('#gHd'), JSON.stringify([gname, n, max, admin, S.vx.players]), `<div class="ghero"><div><span class="eyebrow">${admin ? 'You run this group' : 'Your group'}</span><h1>${esc(gname)}${admin ? ' <button class="btn sm ghost" data-act="g-rename" aria-label="Rename group">Rename</button>' : ''}</h1><div class="cap"><div class="capbar"><i style="width:${Math.min(100, n / max * 100)}%"></i></div><span><b class="num">${n}</b> of ${max} seats</span></div></div><div class="faces">${Object.keys(S.players).filter(u => !P(u).gone && !P(u).test).slice(0, 12).map(u => avatar(u)).join('')}${n > 12 ? `<span class="av more">+${n - 12}</span>` : ''}</div></div>`);

  // invites
  let inv;
  if (!S.live) inv = `<h2>Invite friends</h2><div class="box"><p style="margin:0">This is the demo, so there's no real group to invite people to. <button class="btn sm pri" data-act="exit-demo" style="margin-left:6px">Make an account</button></p></div>`;
  else if (!admin) { const ads = Object.values(S.players).filter(p => p.role === 'admin' && !p.gone).map(p => esc(p.name)); inv = `<h2>Invite friends</h2><div class="box"><p style="margin:0">Only admins can send invite links. Ask ${ads.length ? ads.join(' or ') : 'an admin'}.</p></div>`; }
  else {
    const left = Math.max(0, max - n);
    inv = `<h2>Invite friends</h2><div class="box invite-card">
      ${left ? `<p style="margin:0 0 12px">Send a link. They make an account and land straight in ${esc(gname)} with ${fmtC(START)} coins.</p>
      <div class="seg" id="iKind" role="group" aria-label="Who the link is for"><button type="button" data-u="1" aria-pressed="true">One person</button><button type="button" data-u="${Math.min(left, 50)}" aria-pressed="false">Anyone with the link${left > 1 ? ` (up to ${Math.min(left, 50)})` : ''}</button></div>
      <button class="btn pri" data-act="inv-make" style="margin-top:12px">Make invite link</button>` : `<p style="margin:0">The group is full (${max} people). Remove someone to make room.</p>`}
      ${newLink ? linkBox(newLink, true) : ''}</div>
      ${invites && invites.filter(i => !newLink || i.token !== newLink.token).length ? `<h3 class="subh">Links that still work</h3><div class="links">${invites.filter(i => !newLink || i.token !== newLink.token).map(i => linkBox(i)).join('')}</div>` : ''}`;
  }
  region($('#gInv'), JSON.stringify([S.live, admin, n, max, newLink, invites, S.vx.players]), inv, b => {
    const k = $('#iKind', b); if (k) k.onclick = e => { const t = e.target.closest('[data-u]'); if (!t) return; $$('[data-u]', k).forEach(x => x.setAttribute('aria-pressed', x === t)); };
  });

  // members
  const ids = Object.keys(S.players).sort((a, b) => (P(a).gone - P(b).gone) || (P(a).test - P(b).test) || ((P(b).role === 'admin') - (P(a).role === 'admin')) || stats(b).bal - stats(a).bal);
  const q = memQ.toLowerCase(), shown = ids.filter(u => !q || pname(u).toLowerCase().includes(q));
  const row = u => {
    const p = P(u), s = stats(u), me = u === S.realMe;
    const tags = [p.role === 'admin' ? '<span class="mtag adm">Admin</span>' : '', p.test ? '<span class="ttag">Test</span>' : '', p.gone ? '<span class="mtag gone">Left</span>' : '', p.unclaimed && !p.gone ? '<span class="mtag wait">Hasn\'t logged in yet</span>' : ''].join('');
    let acts = '';
    if (admin && !me && !p.gone) {
      if (p.test) acts = `<button class="btn sm ghost" data-act="m-remove" data-uid="${esc(u)}">Remove</button>`;
      else {
        acts = (p.unclaimed ? `<button class="btn sm" data-act="m-claim" data-uid="${esc(u)}">Seat link</button>` : `<button class="btn sm ghost" data-act="m-role" data-uid="${esc(u)}">${p.role === 'admin' ? 'Remove admin' : 'Make admin'}</button><button class="btn sm ghost" data-act="m-comeback" data-uid="${esc(u)}" title="For when they've lost their login">Comeback link</button>`) + `<button class="btn sm ghost danger" data-act="m-remove" data-uid="${esc(u)}">Remove</button>`;
      }
    }
    return `<div class="mrow${p.gone ? ' left' : ''}${me ? ' me' : ''}">${avatar(u)}<div class="mn"><b>${esc(p.name)}${me && p.name !== 'You' ? ' <em>you</em>' : ''}</b>${tags}<small>${esc(rankTitle(u))} · ${s.w}–${s.l} · ${fmtC(s.bal)} coins</small></div><div class="macts">${acts}</div></div>`;
  };
  region($('#gMem'), JSON.stringify([S.vx.players, S.vx.trades, S.vx.markets, admin, memQ, S.realMe]), `<div class="sech"><h2>Players <span class="cnt num">${n}</span></h2>${ids.length > 10 ? `<label class="sbox"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input id="mFind" type="search" placeholder="Find a player" aria-label="Find a player" value="${esc(memQ)}"></label>` : ''}</div><div class="mlist">${shown.map(row).join('') || '<div class="empty">Nobody by that name.</div>'}</div>
    ${admin ? `<form class="addtest" id="tAdd"><input class="inp" id="tName" maxlength="24" placeholder="Test player name" aria-label="Test player name"><button class="btn sm">Add test player</button></form><p class="note">Test players don't take a seat. Play as them from your profile to try 1v1s from the other side.</p>` : ''}`, b => {
    const f = $('#mFind', b); if (f) f.oninput = () => { memQ = f.value; const pos = f.selectionStart; render(); const nf = $('#mFind'); if (nf) { nf.focus(); nf.setSelectionRange(pos, pos); } };
    const t = $('#tAdd', b); if (t) t.onsubmit = async e => { e.preventDefault(); const nm = $('#tName', b).value.trim(); if (!nm) return toast('Name the test player.'); const used = new Set(Object.values(S.players).map(p => p.color)); const { error } = await supa.rpc('add_test_player', { p_group: S.group, p_name: nm, p_color: PCOLORS.find(c => !used.has(c)) || PCOLORS[0] }); if (error) toast(error.message); else { toast(nm + ' joined as a test player.'); refresh(); } };
  });

  // you, your groups, danger zone
  region($('#gYou'), JSON.stringify([S.vx.players, S.live, S.email, admin]), S.live ? `<h2>You</h2><div class="box you">${avatar(S.realMe, 'lg')}<div><b>${esc(pname(S.realMe))}</b><small>${esc(S.email)}</small></div><div class="row2"><button class="btn" data-act="profile">Edit profile</button><button class="btn ghost" data-act="signout">Sign out</button></div></div>` : `<h2>You</h2><div class="box"><p style="margin:0 0 10px">You're looking at the demo.</p><button class="btn pri" data-act="exit-demo">Make an account</button></div>`);
  region($('#gList'), JSON.stringify([S.groups, S.group, S.live]), S.live ? `<h2>Your groups</h2><div class="glist">${S.groups.map(g => `<button class="gitem" data-act="group-go" data-gid="${esc(g.id)}" aria-current="${g.id === S.group}"><span class="gdot" style="--c:${PCOLORS[Math.abs(+hash(g.id)) % PCOLORS.length]}">${esc(initials(g.name))}</span><span><b>${esc(g.name)}</b><small>${g.role === 'admin' ? 'Admin' : 'Player'}${g.id === S.group ? ' · you\'re here' : ''}</small></span></button>`).join('')}</div><button class="btn sm" data-act="g-new" style="margin-top:10px">Start another group</button>` : '');
  region($('#gDanger'), JSON.stringify([S.live, admin, gname, n]), S.live ? `<h2>Leave</h2><div class="box"><p class="note" style="margin:0 0 10px">${admin && Object.values(S.players).filter(p => p.role === 'admin' && !p.gone).length < 2 && n > 1 ? 'Make someone else an admin before you leave.' : 'Your bets stay on the record. You can come back with a new invite.'}</p><button class="btn ghost danger" data-act="g-leave">Leave ${esc(gname)}</button>${admin ? `<button class="btn ghost danger" data-act="g-delete" style="margin-top:8px">Delete the group</button>` : ''}</div>` : '');
}

document.addEventListener('click', async e => {
  const a = e.target.closest('[data-act]'); if (!a) { const s = e.target.closest('[data-sel]'); if (s) s.select(); return; }
  const k = a.dataset.act; if (!/^(inv-|m-|g-)/.test(k)) return;
  if (!S.live) { toast('Make an account to run a real group.'); return; }
  const p = a.dataset.uid ? P(a.dataset.uid) : null;
  const err = er => toast((er && er.message) || "Couldn't do that. Try again.");
  try {
    if (k === 'inv-make') {
      const sel = $('#iKind [aria-pressed="true"]'), uses = sel ? +sel.dataset.u : 1;
      a.disabled = true; await makeInvite({ uses }); a.disabled = false; toast('Invite link ready. Copy it and send it.');
    } else if (k === 'inv-revoke') {
      const { error } = await supa.from('invites').update({ revoked: true }).eq('token', a.dataset.tok); if (error) throw error;
      if (newLink && newLink.token === a.dataset.tok) newLink = null; await loadInvites(); toast('Link revoked. It no longer works.');
    } else if (k === 'm-claim' && p) {
      await makeInvite({ claim: p.id, days: 30 }); toast('Seat link ready. Send it to ' + p.name + ' so they can make a login.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (k === 'm-comeback' && p) {
      confirmSheet('Comeback link for ' + p.name + '?', `Only do this if ${p.name} lost their login. Whoever opens the link and signs in takes over ${p.name}'s seat, with all their bets. It works once and expires in 3 days.`, 'Make the link', async () => { await makeInvite({ claim: p.id, reclaim: true, days: 3 }); toast('Comeback link ready. Send it only to ' + p.name + '.'); window.scrollTo({ top: 0, behavior: 'smooth' }); });
    } else if (k === 'm-role' && p) {
      const next = p.role === 'admin' ? 'member' : 'admin';
      const { error } = await supa.from('members').update({ role: next }).eq('id', p.id); if (error) throw error;
      toast(next === 'admin' ? p.name + ' is now an admin.' : p.name + ' is no longer an admin.');
    } else if (k === 'm-remove' && p) {
      confirmSheet('Remove ' + p.name + '?', p.test ? 'The test player disappears. Bets they were in stay on the record.' : `${p.name} loses access to the group straight away. Their past bets stay on the record, and you can invite them back later.`, 'Remove', async () => { const { error } = await supa.rpc('remove_member', { p_member: p.id }); if (error) return err(error); toast(p.name + ' was removed.'); if (S.as === p.id) playAs(null); refresh(); }, true);
    } else if (k === 'g-rename') {
      sheet('Rename the group', `<div class="fld"><label for="rnG">Group name</label><input id="rnG" class="inp" maxlength="40"></div><button class="btn pri" id="rnGo">Save</button>`, (b, close) => {
        const i = $('#rnG', b); i.value = (S.groupRow && S.groupRow.name) || '';
        $('#rnGo', b).onclick = async () => { const v = i.value.trim(); if (!v) return toast('Give it a name.'); const { error } = await supa.from('groups').update({ name: v }).eq('id', S.group); if (error) return err(error); S.groupRow = { ...S.groupRow, name: v }; const g = S.groups.find(x => x.id === S.group); if (g) g.name = v; close(); render(); toast('Renamed.'); };
      });
    } else if (k === 'g-new') {
      sheet('Start another group', `<div class="fld"><label for="ngN">Group name</label><input id="ngN" class="inp" maxlength="40" placeholder="Work friends"></div><div class="fld"><label for="ngM">Your name in it</label><input id="ngM" class="inp" maxlength="24"></div><button class="btn pri" id="ngGo">Start it</button>`, (b, close) => {
        $('#ngM', b).value = pname(S.realMe);
        $('#ngGo', b).onclick = async () => { const gn = $('#ngN', b).value.trim(), mn = $('#ngM', b).value.trim(); if (!gn || !mn) return toast('Fill in both names.'); const { data, error } = await supa.rpc('create_group', { p_name: gn, p_member_name: mn, p_color: pcolor(S.realMe) }); if (error) return err(error); close(); await loadMyGroups(); await openGroup(data); location.hash = 'group'; stamp('New group!', 'var(--yes)'); };
      });
    } else if (k === 'g-leave') {
      confirmSheet('Leave ' + ((S.groupRow && S.groupRow.name) || 'the group') + '?', "You lose access straight away. Your past bets stay on the record, and an admin can invite you back.", 'Leave', async () => { const { error } = await supa.rpc('remove_member', { p_member: S.realMe }); if (error) return err(error); kicked('You left the group.'); location.hash = 'markets'; }, true);
    } else if (k === 'g-delete') {
      const gn = (S.groupRow && S.groupRow.name) || '';
      sheet('Delete ' + gn + '?', `<p style="margin:0">Every market, bet, comment and IOU in this group is deleted for everyone. This can't be undone.</p><div class="fld"><label for="dgN">Type the group name to confirm</label><input id="dgN" class="inp" autocomplete="off"></div><button class="btn solid-no" id="dgGo" disabled>Delete forever</button>`, (b, close) => {
        const i = $('#dgN', b), go = $('#dgGo', b); i.oninput = () => { go.disabled = i.value.trim() !== gn; };
        go.onclick = async () => { const { error } = await supa.from('groups').delete().eq('id', S.group); if (error) return err(error); close(); kicked(gn + ' was deleted.'); location.hash = 'markets'; };
      });
    }
  } catch (er) { a.disabled = false; err(er); }
});

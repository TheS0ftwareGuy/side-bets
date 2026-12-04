// ---------- "How it works": a short, visual walkthrough of how bets work ----------
// "seen it" flags (guides, what's-new) are saved on the account, so they don't come back on another device.
// This device remembers them too, so nothing flashes up before the account's settings load.
S.prefs = null;
const prefOwner = () => (S.uid && !S.demo ? S.uid : 'guest');
const prefSeen = k => !!(ls.get('seen:' + k + ':' + prefOwner(), false) || (S.prefs && S.prefs[k]) || ls.get('seen:' + k + ':guest', false));
async function markSeen(k) {
  ls.set('seen:' + k + ':' + prefOwner(), Date.now());
  if (!S.uid || S.demo || !supa) return;
  S.prefs = { ...(S.prefs || {}), [k]: Date.now() };
  try { await supa.from('user_prefs').upsert({ user_id: S.uid, data: S.prefs, updated_at: new Date().toISOString() }); } catch (e) { /* this device still remembers */ }
}
async function loadPrefs() {
  if (!S.uid || !supa) { S.prefs = {}; return; }
  try { const { data } = await supa.from('user_prefs').select('data').eq('user_id', S.uid).maybeSingle(); S.prefs = (data && data.data) || {}; } catch (e) { S.prefs = {}; }
}
const prefsReady = () => S.demo || !S.live || S.prefs != null;
// shown once per account (and once for visitors who haven't signed in yet); always reachable from "How it works"
const guideSeen = () => prefSeen('guide') || !!ls.get('guide:v1:' + prefOwner(), false);
const markGuideSeen = () => markSeen('guide');
const gAv = (name, color, cls = '') => `<span class="av ${cls}" style="background:${color}">${esc(initials(name))}</span>`;
const GC = { you: '#3d6bff', jo: '#f08a24', ava: '#9b51e0', ben: '#14b8c4', cal: '#e0245e' };
let gCalc = { side: 'y', price: 70, qty: 5 };

const GUIDE = [
  {
    id: 'start', title: 'Every bet is a question',
    vis: () => `<div class="gm"><div class="gmh">${catChip('Sports')}<span class="scope d">1v1</span></div><b>Will the Leafs make the second round?</b><div class="gmo"><span class="num">35%</span><small>chance</small></div><div class="gmf"><span>Settles Jun 30, 2027</span><span>Resolves when: the NHL bracket shows it</span></div></div>`,
    body: () => `<p>Someone asks a yes-or-no question (or one with a few options), sets the <b>opening odds</b>, a <b>settle date</b>, and writes down <b>exactly how it gets decided</b>.</p><p>Nothing is live until the other side accepts those terms. They can also counter with different odds or a different date.</p>`
  },
  {
    id: 'price', title: 'The price is the chance',
    vis: () => `<div class="gbar"><div class="gy" style="flex:70"><b class="num">Yes 70¢</b><small>70% chance</small></div><div class="gn" style="flex:30"><b class="num">No 30¢</b><small>30%</small></div></div><div class="gpot"><span>70</span><i>+</i><span>30</span><i>=</i><b class="num">100 coins</b><small>paid to whoever's right</small></div>`,
    body: () => `<p>Prices run from <b>1¢ to 99¢</b>, and they're just percentages. Buying <b>Yes at 70¢</b> means you think there's <b>more than a 70% chance</b> it happens.</p><p>Yes and No always add up to 100, because each <b>contract</b> pays out 100 coins: the Yes side puts in the Yes price, the No side puts in the rest, and the winner takes all 100.</p>`
  },
  {
    id: 'calc', title: 'Try it',
    vis: () => `<div class="gcalc" id="gCalc"></div>`,
    body: () => `<p>Cheap side = <b>long shot, big payoff</b>. Expensive side = <b>likely, small payoff</b>. You choose the side, the price and how many contracts.</p>`,
    mount: el => paintCalc(el.querySelector('#gCalc'))
  },
  {
    id: 'offers', title: "Nothing counts until they say yes",
    vis: () => `<div class="gflow"><div class="gmsg me">${gAv('You', GC.you)}<div><b>Yes at 70¢ × 5</b><small>You put in 350 · Jordan puts in 150</small></div></div><div class="gacts"><span class="ok">Accept</span><span>Counter: 60¢</span><span class="no">Decline</span></div><div class="gmsg them">${gAv('Jordan', GC.jo)}<div><b>Matched. Locked in.</b><small>Your 350 is held until it settles</small></div></div></div>`,
    body: () => `<p>Placing a bet sends an <b>offer</b>. The other person can <b>accept</b> it, <b>counter</b> with a different price or amount, or <b>decline</b>. You can cancel your offer any time before it's accepted.</p><p>Once it's accepted, it's locked in. The coins you put in are <b>held</b> until the bet settles, so you can't spend them twice.</p>`
  },
  {
    id: 'kinds', title: '1v1 or Everyone',
    vis: () => `<div class="gtwo"><div class="gk d"><span class="scope d">1v1</span><div class="gfaces">${gAv('You', GC.you)}<i>vs</i>${gAv('Jordan', GC.jo)}</div><ul><li>Just you and one friend</li><li>Nobody else sees it, its bets or its chat</li><li>Changing the odds or date needs both of you</li></ul></div><div class="gk g"><span class="scope g">Everyone</span><div class="gfaces">${gAv('You', GC.you)}${gAv('Ava', GC.ava)}${gAv('Ben', GC.ben)}${gAv('Cal', GC.cal)}</div><ul><li>The whole group sees it</li><li>Anyone can bet, against anyone</li><li>Every bet is still between two people</li></ul></div></div>`,
    body: () => `<p>You pick which kind when you make a market. A 1v1 can also <b>go global</b> later, but only if both of you agree, and it can't go back.</p>`
  },
  {
    id: 'global', title: 'How Everyone bets work',
    vis: () => `<div class="gglob"><div class="gq"><span class="scope g">Everyone</span><b>Will it snow 30 cm in one storm?</b><span class="num gq-p">58%</span></div><div class="gpairs"><div>${gAv('Ava', GC.ava, 'sm')}<span><b class="side-y">Yes</b> 60¢</span><i>vs</i>${gAv('Ben', GC.ben, 'sm')}<span><b class="side-n">No</b></span></div><div>${gAv('Cal', GC.cal, 'sm')}<span><b class="side-y">Yes</b> 55¢</span><i>vs</i>${gAv('You', GC.you, 'sm')}<span><b class="side-n">No</b></span></div><div class="open">${gAv('You', GC.you, 'sm')}<span><b class="side-y">Yes</b> 58¢</span><i>→</i><span class="any">Anyone</span><span class="tag">open offer</span></div></div></div>`,
    body: () => `<ol class="gsteps"><li><b>One person makes it live.</b> Anyone can accept the opening odds and date. The first to do it makes the market live for everyone.</li><li><b>Bets happen in pairs.</b> Each bet has one person on Yes and one on No, at a price the two of them agree. Send an offer to someone, or post an <b>open offer</b> that the first taker gets.</li><li><b>Lots of pairs, one question.</b> Different people can bet at different prices. The odds shown are the price of the <b>latest bet</b>.</li><li><b>You only win or lose on your own bets.</b> Watching costs nothing.</li><li><b>Settling:</b> the creator, whoever accepted the terms, and everyone holding a bet vote on the result. It settles when they all agree.</li></ol><p class="gex">In the picture: Ava and Ben have one bet, you and Cal have another. If it snows, Ava wins from Ben and Cal wins from you. Ben's bet never touches yours, and your open offer sits there until someone takes it.</p>`
  },
  {
    id: 'settle', title: 'Settling up',
    vis: () => `<div class="gvotes"><div>${gAv('You', GC.you)}<span>votes</span><b class="side-y">Yes</b><i class="ck">✓</i></div><div>${gAv('Jordan', GC.jo)}<span>votes</span><b class="side-y">Yes</b><i class="ck">✓</i></div><div class="gstamp">Settled: Yes</div></div>`,
    body: () => `<p>After the settle date (or earlier, if it's already happened), everyone in the bet votes <b>Yes</b>, <b>No</b> or <b>Void</b>.</p><ul><li><b>Votes match:</b> it settles and coins move straight away.</li><li><b>Votes don't match:</b> it's <b>Disputed</b>. Talk it out in the chat and change your vote.</li><li><b>Void:</b> it couldn't be decided, so everyone gets their coins back.</li></ul>`
  },
  {
    id: 'coins', title: 'Coins and extras',
    vis: () => `<div class="gtiles"><div><b class="num">${fmtC(START)}</b><small>coins to start</small></div><div><b class="num">+${ALLOW}</b><small>every Monday</small></div><div><b>Bounties</b><small>seal a forecast early, earn coins if you're sharp</small></div><div><b>Bailout</b><small>under ${BROKE} free? borrow ${LOAN}, repay ${LOAN_OWE} from half of each win</small></div></div>`,
    body: () => `<p>Coins are <b>pretend</b>: they can't be bought or cashed out. Your <b>free coins</b> are your balance minus whatever's held in live bets.</p><p><b>Secret forecasts</b> let you lock in what you really think. Nobody sees it until the market settles, and an accurate call sealed at least a day before anyone votes earns up to 50 bonus coins. Any real-life stake, like "loser buys coffee", is optional and just between the two of you.</p><p class="gex">New in Update 2: <b>Rocket League jackpots</b>. <button type="button" class="lnk" data-act="rl-how">See how they work</button></p>`
  }
];

function paintCalc(el) {
  if (!el) return;
  const c = gCalc, put = c.price * c.qty, get = (100 - c.price) * c.qty, pot = put + get;
  const me = c.side === 'y' ? 'Yes' : 'No', them = c.side === 'y' ? 'No' : 'Yes';
  el.innerHTML = `
    <div class="seg gside" role="group" aria-label="Your side"><button type="button" data-gs="y" aria-pressed="${c.side === 'y'}">Buy Yes</button><button type="button" data-gs="n" aria-pressed="${c.side === 'n'}">Buy No</button></div>
    <label class="gl" for="gP">Your price <b class="num">${c.price}¢</b><small>you're saying ${c.price}% chance of ${me}</small></label>
    <input type="range" min="1" max="99" value="${c.price}" id="gP" style="--fill:var(--${c.side === 'y' ? 'yes' : 'no'})">
    <div class="gq2"><span>Contracts</span>${[1, 5, 10, 25].map(n => `<button type="button" data-gq="${n}" aria-pressed="${c.qty === n}">${n}</button>`).join('')}</div>
    <div class="gstack" aria-hidden="true"><div class="mine" style="flex:${put}"><b class="num">${fmtC(put)}</b><small>you put in</small></div><div class="theirs" style="flex:${get}"><b class="num">${fmtC(get)}</b><small>they put in</small></div></div>
    <div class="gout"><div class="w"><span>It's <b>${me}</b>: you take the ${fmtC(pot)} pot</span><b class="num">+${fmtC(get)}</b></div><div class="l"><span>It's <b>${them}</b>: they take it</span><b class="num">−${fmtC(put)}</b></div></div>`;
  const p = el.querySelector('#gP'); paint(p);
  p.oninput = () => { gCalc.price = +p.value; paintCalc(el); el.querySelector('#gP').focus(); };
  el.onclick = e => { const s = e.target.closest('[data-gs]'), q = e.target.closest('[data-gq]'); if (s) { gCalc.side = s.dataset.gs; paintCalc(el); } if (q) { gCalc.qty = +q.dataset.gq; paintCalc(el); } };
}

function openGuide(start = 0) {
  markGuideSeen(); schedule();
  openTour(GUIDE, start, { kicker: 'How Side Bets works', finish: S.live || S.demo ? 'Start betting' : 'Got it', after: () => { if (S.live || S.demo) toast('Find this guide any time under "How it works".'); } });
}
// a step-by-step walkthrough. o: kicker, finish (last button), after() when finished, skip (show a Skip button), onSkip()
function openTour(steps, start = 0, o = {}) {
  if ($('.gd-scrim')) return;
  let i = typeof start === 'string' ? Math.max(0, steps.findIndex(g => g.id === start)) : Math.max(0, Math.min(steps.length - 1, start | 0));
  const sc = document.createElement('div');
  sc.className = 'scrim gd-scrim';
  sc.innerHTML = `<div class="sheet gd${o.cls ? ' ' + o.cls : ''}" role="dialog" aria-modal="true" aria-labelledby="gdT"><div class="gd-top"><div class="gd-dots" role="tablist" aria-label="Steps">${steps.map((g, k) => `<button type="button" role="tab" data-gi="${k}" aria-label="Step ${k + 1}: ${esc(g.title)}"></button>`).join('')}</div>${o.skip ? '<button type="button" class="btn ghost sm gd-skip" id="gdSkip">Skip</button>' : ''}<button type="button" class="x" id="gdX" aria-label="Close">×</button></div><div class="gd-stage" id="gdStage" aria-live="polite"></div><div class="gd-foot"><button type="button" class="btn ghost" id="gdBack">Back</button><span class="gd-n num" id="gdN"></span><button type="button" class="btn pri" id="gdNext">Next</button></div></div>`;
  document.body.appendChild(sc);
  const stage = sc.querySelector('#gdStage'), back = sc.querySelector('#gdBack'), next = sc.querySelector('#gdNext');
  const go = (k, dir = 1) => {
    i = Math.max(0, Math.min(steps.length - 1, k));
    const g = steps[i];
    stage.innerHTML = `<div class="gd-step ${dir < 0 ? 'gd-rev' : ''}"><div class="gd-vis">${g.vis()}</div><span class="gd-kick">${esc(o.kicker || 'How it works')}</span><h2 id="gdT">${esc(g.title)}</h2><div class="gd-body">${g.body()}</div></div>`;
    if (g.mount) g.mount(stage);
    $$('.gd-dots [data-gi]', sc).forEach((b, k) => { b.setAttribute('aria-selected', k === i); b.classList.toggle('done', k < i); });
    sc.querySelector('#gdN').textContent = `${i + 1} / ${steps.length}`;
    back.style.visibility = i ? 'visible' : 'hidden';
    next.textContent = i === steps.length - 1 ? (o.finish || 'Got it') : 'Next';
    stage.scrollTop = 0;
  };
  const close = () => { sc.classList.add('out'); document.removeEventListener('keydown', key, true); setTimeout(() => { sc.remove(); schedule(); }, 180); };
  const key = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } else if (e.key === 'ArrowRight' && !/INPUT/.test(document.activeElement.tagName)) go(i + 1); else if (e.key === 'ArrowLeft' && !/INPUT/.test(document.activeElement.tagName)) go(i - 1, -1); };
  document.addEventListener('keydown', key, true);
  sc.querySelector('#gdX').onclick = close;
  if (o.skip) sc.querySelector('#gdSkip').onclick = () => { close(); if (o.onSkip) setTimeout(o.onSkip, 200); };
  sc.addEventListener('click', e => { if (e.target === sc) close(); const d = e.target.closest('[data-gi]'); if (d) go(+d.dataset.gi, +d.dataset.gi < i ? -1 : 1); });
  back.onclick = () => go(i - 1, -1);
  next.onclick = () => { if (i === steps.length - 1) { close(); if (o.after) setTimeout(o.after, 200); } else go(i + 1); };
  let tx = null;
  stage.addEventListener('touchstart', e => { if (!e.target.closest('input')) tx = e.touches[0].clientX; }, { passive: true });
  stage.addEventListener('touchend', e => { if (tx == null) return; const dx = e.changedTouches[0].clientX - tx; tx = null; if (Math.abs(dx) > 60) dx < 0 ? go(i + 1) : go(i - 1, -1); });
  go(i);
  setTimeout(() => next.focus(), 50);
}

// short explainer for the side of an Everyone market
function howGlobalHTML(m) {
  return `<details class="howbox"${guideSeen() ? '' : ' open'}><summary><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>How Everyone bets work</summary>
    <ul><li>Anyone in the group can bet on this.</li><li>Each bet is a pair: one person on Yes, one on No, at a price you two agree. Pick someone, or post an open offer the first taker gets.</li><li>The odds shown are the price of the latest bet.</li><li>You only win or lose on your own bets.</li><li>To settle, ${esc(pname(m.createdBy))}${(m.parties || [])[1] && m.parties[1] !== m.createdBy ? ', ' + esc(pname(m.parties[1])) : ''} and everyone with a bet vote. It settles when they all agree.</li></ul>
    <button type="button" class="lnk" data-act="guide" data-step="global">See the full guide</button></details>`;
}

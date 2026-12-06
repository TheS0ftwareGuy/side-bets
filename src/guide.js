// ---------- "How it works": a short, visual walkthrough of how bets work ----------
// "seen it" flags (guides, what's-new) are saved on the account, so they don't come back on another device.
// This device remembers them too, so nothing flashes up before the account's settings load.
S.prefs = null;
const prefOwner = () => (S.uid && !S.demo ? S.uid : 'guest');
const prefSeen = k => !!(ls.get('seen:' + k + ':' + prefOwner(), false) || (S.prefs && S.prefs[k]) || ls.get('seen:' + k + ':guest', false));
async function markSeen(k) { // one key or a list, saved in a single write so they can't overwrite each other
  const ks = [].concat(k), t = Date.now();
  for (const x of ks) ls.set('seen:' + x + ':' + prefOwner(), t);
  if (!S.uid || S.demo || !supa) return;
  S.prefs = { ...(S.prefs || {}) }; for (const x of ks) S.prefs[x] = t;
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
    body: () => `<p>Someone asks a yes-or-no question (or one with a few options), sets the <b>opening odds</b>, a <b>settle date</b>, and writes down <b>exactly how it gets decided</b>.</p><p>Nothing is live until the other side accepts those terms. They can also counter with different odds or a different date.</p><p class="gex">Pools skip the opening odds: the money sets the odds. More on that in a moment.</p>`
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
    id: 'kinds', title: '1v1 or pool',
    vis: () => `<div class="gtwo"><div class="gk d"><span class="scope d">1v1</span><div class="gfaces">${gAv('You', GC.you)}<i>vs</i>${gAv('Jordan', GC.jo)}</div><ul><li>Just you and one friend</li><li>Nobody else sees it, its bets or its chat</li><li>Changing the odds or date needs both of you</li></ul></div><div class="gk g"><span class="scope g">Pool</span><div class="gfaces">${gAv('You', GC.you)}${gAv('Ava', GC.ava)}${gAv('Ben', GC.ben)}${gAv('Cal', GC.cal)}</div><ul><li>The whole group sees it</li><li>Everyone's coins go in one pot</li><li>The money on each side sets the odds</li></ul></div></div>`,
    body: () => `<p>It's the first thing you pick when you make a market. A 1v1 can also <b>go global</b> later if both of you agree: it turns into a pool everyone can join, and it can't go back.</p>`
  },
  {
    id: 'global', title: 'How a pool works',
    vis: () => `<div class="gpoolv"><div class="gq"><span class="scope g">Pool</span><b>Will it snow 30 cm in one storm?</b></div>
      <div class="pbar md"><div class="pb-track"><i class="pb-seg" style="--c:var(--yes);width:62%"><span class="pb-in"><b>Yes</b><span class="num">62%</span></span></i><i class="pb-seg" style="--c:var(--no);width:38%"><span class="pb-in"><b>No</b><span class="num">38%</span></span></i></div></div>
      <div class="gpl"><div><span class="side-y num">Yes · 620</span><span class="gfc">${gAv('Ava', GC.ava, 'sm')}${gAv('Cal', GC.cal, 'sm')}${gAv('You', GC.you, 'sm')}</span><small>pays 1.61×</small></div><div><span class="side-n num">No · 380</span><span class="gfc">${gAv('Ben', GC.ben, 'sm')}${gAv('Jordan', GC.jo, 'sm')}</span><small>pays 2.63×</small></div></div>
      <div class="gjoin">${gAv('Ben', GC.ben, 'sm')}<span><b>Ben</b> joined <b class="side-n">No</b> <span class="num">+200</span> · “Not a chance”</span></div></div>`,
    body: () => `<ol class="gsteps"><li><b>Put coins where your mouth is.</b> Whoever posts it puts coins on a side: Yes, No, or one of the options.</li><li><b>The first person in bets against them.</b> They have to pick a different side. That makes it live.</li><li><b>Then anyone piles on.</b> Join either side from 10 coins. The odds are just how the money is split, so every coin moves them.</li><li><b>Winners split the losers' coins.</b> You get yours back plus a share of the losing side, sized by how much you put in.</li><li><b>Settling:</b> betting closes at the close time or the first call on the result. Everyone in calls it. All the same and it settles. If not, 48 hours after the first call the majority decides.</li></ol><p class="gex">In the picture: if it snows, Ava put 200 of the 620 on Yes, so she gets her 200 back plus 200 ÷ 620 of the 380 on No: <b>122 more</b>.</p><p class="gex">No switching sides, no taking coins out, and nobody puts more than a quarter of their coins on one bet. Win when your side had under 25% of the money and you get the 🐺 <b>Against the crowd</b> trophy.</p>`,
    mount: el => {
      const segs = $$('.gpoolv .pb-seg', el), steps = [[62, 38], [55, 45], [70, 30], [62, 38]]; let i = 0;
      const t = setInterval(() => { if (!el.isConnected || !segs[0].isConnected) return clearInterval(t); i = (i + 1) % steps.length; segs.forEach((s, j) => { s.style.width = steps[i][j] + '%'; s.querySelector('.num').textContent = steps[i][j] + '%'; }); }, 1800);
    }
  },
  {
    id: 'matchday', title: 'Matchday: bet on real games',
    vis: () => `<div class="gfx"><div class="gfx-sb"><span>${fxKit({ name: 'Arsenal' })}<b>Arsenal</b></span><b class="num gfx-sc">2–1</b><span><b>Chelsea</b>${fxKit({ name: 'Chelsea' })}</span></div>
      <div class="fxbar"><i style="--w:71%;--c:#ef0107"></i><i style="--w:19%;--c:#8a94a3"></i><i style="--w:10%;--c:#034694"></i></div>
      <div class="gfx-v">${vinnieSVG('sweaty', 54)}<span><b>Vinnie</b> is sweating. The room is winning.</span></div></div>`,
    body: () => `<ol class="gsteps"><li><b>Every Premier League and Champions League game is on the Matchday tab.</b> Tap a price to bet a win, a draw or a loss, or bring a game to the group so everyone sees it.</li><li><b>You bet against the bank, not each other.</b> Its prices come from the bookmakers with a 5% edge. The odds you see when you bet are locked in.</li><li><b>Betting closes 5 minutes before kickoff.</b> Then watch it live on Markets: the score, the clock, and the chances moving with every goal. Send ⚽🔥😭🤡 while you watch.</li><li><b>It settles itself on the 90-minute score.</b> Extra time and penalties don't count, and a called-off game refunds everyone. Nobody puts more than a quarter of their coins on one game.</li></ol>`
  },
  {
    id: 'survivor', title: 'Survivor and Vinnie',
    vis: () => `<div class="gsv">${vinnieSVG('hyped', 70)}<div><small>Jackpot</small><b class="num">760</b><span>3 of 5 still standing</span></div></div>`,
    body: () => `<p><b>Vinnie the Vault is the bank.</b> He's smug when he's winning, sweaty when a live game goes against him, and in tears after a bad night. Mute his pop-ups any time. He also posts one boosted price a day.</p><p><b>Survivor:</b> everyone agrees, everyone buys in for ${SV_BUY}, and each round you pick one team to win. Lose and you're out. No team twice, picks stay secret until they lock, and you get one buy-back for ${SV_BACK} if you go out early. Last one standing takes the jackpot, which also grows with the bank's 5% cut of every Matchday bet.</p><p>Before a game you can also <b>call the score</b> for bragging rights. Nail it exactly for the Nostradamus trophy.</p>`
  },
  {
    id: 'settle', title: 'Settling up',
    vis: () => `<div class="gvotes"><div>${gAv('You', GC.you)}<span>votes</span><b class="side-y">Yes</b><i class="ck">✓</i></div><div>${gAv('Jordan', GC.jo)}<span>votes</span><b class="side-y">Yes</b><i class="ck">✓</i></div><div class="gstamp">Settled: Yes</div></div>`,
    body: () => `<p>After the settle date (or earlier, if it's already happened), everyone in the bet votes <b>Yes</b>, <b>No</b> or <b>Void</b>.</p><ul><li><b>Votes match:</b> it settles and coins move straight away.</li><li><b>Votes don't match:</b> it's <b>Disputed</b>. Talk it out in the chat and change your vote.</li><li><b>Void:</b> it couldn't be decided, so everyone gets their coins back.</li></ul>`
  },
  {
    id: 'coins', title: 'Coins and extras',
    vis: () => `<div class="gtiles"><div><b class="num">${fmtC(START)}</b><small>coins to start</small></div><div><b class="num">+${ALLOW}</b><small>every Monday</small></div><div><b>Bounties</b><small>seal a forecast early, earn coins if you're sharp</small></div><div><b>Bailout</b><small>under ${BROKE} free? borrow ${LOAN}, repay ${LOAN_OWE} from half of each win</small></div></div>`,
    body: () => `<p>Coins are <b>pretend</b>: they can't be bought or cashed out. Your <b>free coins</b> are your balance minus whatever's held in live bets.</p><p><b>Secret forecasts</b> let you lock in what you really think. Nobody sees it until the market settles, and an accurate call sealed at least a day before anyone votes earns up to 50 bonus coins. Any real-life stake, like "loser buys coffee", is optional and just between the two of you.</p><p class="gex">New in Update 2: <b>Rocket League jackpots</b>. <button type="button" class="lnk" data-act="rl-how">See how they work</button> New in 2.1: <b>pools</b> the whole group can bet in.</p>`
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

// short explainer for the side of an Everyone market from before Update 2.1 (pools have howPoolHTML)
function howGlobalHTML(m) {
  return `<details class="howbox"${guideSeen() ? '' : ' open'}><summary><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>How Everyone bets work</summary>
    <ul><li>Anyone in the group can bet on this.</li><li>Each bet is a pair: one person on Yes, one on No, at a price you two agree. Pick someone, or post an open offer the first taker gets.</li><li>The odds shown are the price of the latest bet.</li><li>You only win or lose on your own bets.</li><li>To settle, ${esc(pname(m.createdBy))}${(m.parties || [])[1] && m.parties[1] !== m.createdBy ? ', ' + esc(pname(m.parties[1])) : ''} and everyone with a bet vote. It settles when they all agree.</li></ul>
    <button type="button" class="lnk" data-act="guide" data-step="global">See the full guide</button></details>`;
}

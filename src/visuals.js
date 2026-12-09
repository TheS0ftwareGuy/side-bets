(() => {
  const SB = window.SB = window.SB || {};
  const NS = 'http://www.w3.org/2000/svg';
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const DAY = 864e5;
  const SPAN = { '1w': 7 * DAY, '1m': 30 * DAY, '3m': 91 * DAY };
  const RM = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtDate = (t, long) => {
    const d = new Date(t);
    return long ? `${MON[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}` : `${MON[d.getMonth()]} ${d.getDate()}`;
  };
  const fmtTime = t => {
    const d = new Date(t); let h = d.getHours();
    const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12;
    return `${h}:${String(d.getMinutes()).padStart(2, '0')} ${ap}`;
  };
  const resolveColor = c => {
    try {
      const s = document.createElement('span');
      s.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none';
      s.style.color = c; document.body.appendChild(s);
      const v = getComputedStyle(s).color; s.remove(); return v || c;
    } catch (e) { return c; }
  };
  SB.esc = esc; SB.fmtDate = fmtDate; SB.fmtTime = fmtTime; SB.resolveColor = resolveColor;

  const niceStep = (range, n) => {
    const raw = range / n, p = Math.pow(10, Math.floor(Math.log10(raw))), e = raw / p;
    return p * (e >= 7.5 ? 10 : e >= 3.5 ? 5 : e >= 1.5 ? 2 : 1);
  };
  const compact = v => {
    const a = Math.abs(v);
    if (a >= 1e6) return +(v / 1e6).toFixed(1) + 'M';
    if (a >= 1e4) return Math.round(v / 1e3) + 'k';
    if (a >= 1e3) return +(v / 1e3).toFixed(1) + 'k';
    return String(Math.round(v));
  };
  const stepPath = (pts, X, Y, xEnd) => {
    let d = `M${X(pts[0].t).toFixed(1)},${Y(pts[0].v).toFixed(1)}`;
    for (let i = 1; i < pts.length; i++) d += `H${X(pts[i].t).toFixed(1)}V${Y(pts[i].v).toFixed(1)}`;
    return d + `H${xEnd.toFixed(1)}`;
  };
  const clean = points => (points || []).filter(p => p && Number.isFinite(p.t) && Number.isFinite(p.v)).slice().sort((a, b) => a.t - b.t);
  const clip = (points, x0, x1) => {
    let carry = null; const out = [];
    for (const p of clean(points)) { if (p.t < x0) carry = p; else if (p.t <= x1) out.push(p); }
    if (carry && (!out.length || out[0].t > x0)) out.unshift({ t: x0, v: carry.v });
    return out;
  };
  const xTicks = (x0, x1, W, narrow) => {
    const span = x1 - x0;
    const n = Math.max(2, Math.min(6, Math.floor(W / (narrow ? 90 : 120))));
    const f = span > 2.5 * 365 * DAY ? t => String(new Date(t).getFullYear())
      : span > 200 * DAY ? t => { const d = new Date(t); return narrow ? `${MON[d.getMonth()]} '${String(d.getFullYear()).slice(2)}` : `${MON[d.getMonth()]} ${d.getFullYear()}`; }
      : span > 1.5 * DAY ? t => fmtDate(t) : t => fmtTime(t);
    let ts = Array.from({ length: n }, (_, i) => x0 + span * i / (n - 1));
    if (narrow && ts.length > 2) ts = ts.filter((_, i) => i % 2 === 0 || i === ts.length - 1);
    const out = [];
    for (const t of ts) { const label = f(t); if (!out.length || out[out.length - 1].label !== label) out.push({ t, label }); }
    return out;
  };

  /* ---------- odds chart ---------- */
  SB.chart = (el, opts) => {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'sb-chart');
    const tip = document.createElement('div');
    tip.className = 'sb-tip'; tip.setAttribute('aria-hidden', 'true');
    el.appendChild(svg); el.appendChild(tip);
    const gid = 'sbg' + Math.random().toString(36).slice(2, 8);
    const DEF = { series: [], markers: [], range: 'all', mode: 'pct', animate: true };
    let o = DEF, key = null, g = null, lw = -1, lh = -1, hideT = 0;

    const hide = () => {
      tip.classList.remove('on');
      const c = svg.querySelector('.sb-cross'); if (c) c.style.display = 'none';
    };
    const place = (x, y) => {
      tip.classList.add('on');
      const tw = tip.offsetWidth, th = tip.offsetHeight, W = el.clientWidth, H = el.clientHeight;
      let left = x + 14; if (left + tw > W - 4) left = x - 14 - tw;
      tip.style.left = Math.max(4, left) + 'px';
      tip.style.top = Math.max(4, Math.min(y, H - th - 4)) + 'px';
    };

    const draw = anim => {
      const W = el.clientWidth, H = el.clientHeight; lw = W; lh = H;
      if (!W || !H) return;
      hide();
      const narrow = W < 520, pct = o.mode !== 'auto';
      const fmt = o.fmt || (pct ? v => Math.round(v) + '%' : v => Math.round(v).toLocaleString());
      const src = (o.series || []).filter(s => s && clean(s.points).length);
      if (!src.length) {
        svg.innerHTML = `<text class="sb-empty" x="${W / 2}" y="${H / 2}" text-anchor="middle" dominant-baseline="middle">No odds history yet</text>`;
        g = null; return;
      }
      const endT = Number.isFinite(o.endT) ? o.endT : Date.now();
      const allT = src.flatMap(s => clean(s.points).map(p => p.t));
      const firstT = Math.min(...allT);
      const x1 = Math.max(endT, ...allT);
      let x0 = SPAN[o.range] ? Math.max(firstT, x1 - SPAN[o.range]) : firstT;
      if (x1 - x0 < 6e4) x0 = x1 - 6e4;
      const lines = src.map(s => ({ s, c: esc(s.color || 'var(--yes)'), pts: clip(s.points, x0, x1) })).filter(l => l.pts.length);
      let y0 = 0, y1 = 100, ticks = [0, 25, 50, 75, 100];
      if (!pct) {
        const vs = lines.flatMap(l => l.pts.map(p => p.v)).concat(0);
        let lo = Math.min(...vs), hi = Math.max(...vs);
        if (hi - lo < 1e-9) { hi += 10; lo -= 10; }
        const st = niceStep(hi - lo, Math.max(2, Math.min(5, Math.floor((H - 36) / 48))));
        y0 = Math.floor(lo / st) * st; y1 = Math.ceil(hi / st) * st; ticks = [];
        for (let v = y0; v <= y1 + st / 2; v += st) ticks.push(+v.toFixed(6));
      }
      const M = { l: 6, r: narrow ? 50 : 62, t: 12, b: 24 };
      const pw = Math.max(10, W - M.l - M.r), ph = Math.max(10, H - M.t - M.b);
      const X = t => M.l + (t - x0) / (x1 - x0) * pw;
      const Y = v => M.t + (1 - (v - y0) / (y1 - y0)) * ph;
      const xe = X(x1);
      const c0 = lines[0].c;
      let h = `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${c0};stop-opacity:.18"/><stop offset="1" style="stop-color:${c0};stop-opacity:0"/></linearGradient></defs>`;
      h += ticks.map(v => {
        const y = Y(v).toFixed(1);
        return `<line class="sb-grid${!pct && v === 0 ? ' sb-zero' : ''}" x1="${M.l}" x2="${W - M.r + 4}" y1="${y}" y2="${y}"/><text class="sb-yl" x="${W - M.r + 10}" y="${y}" dominant-baseline="middle">${esc(pct ? v + '%' : compact(v))}</text>`;
      }).join('');
      h += xTicks(x0, x1, pw, narrow).map((k, i, a) => `<text class="sb-xl" x="${X(k.t).toFixed(1)}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === a.length - 1 ? 'end' : 'middle'}">${esc(k.label)}</text>`).join('');
      const L0 = lines[0];
      h += `<path class="sb-area" d="${stepPath(L0.pts, X, Y, xe)}V${Y(Math.max(y0, Math.min(y1, 0))).toFixed(1)}H${X(L0.pts[0].t).toFixed(1)}Z" style="fill:url(#${gid})"/>`;
      h += lines.map((l, i) => ({ l, i })).reverse().map(({ l, i }) => `<path class="sb-line" data-i="${i}" d="${stepPath(l.pts, X, Y, xe)}" style="stroke:${l.c}"/>`).join('');
      const mk = (o.markers || []).filter(m => m && Number.isFinite(m.t) && Number.isFinite(m.v) && m.t >= x0 && m.t <= x1)
        .map(m => ({ x: X(m.t), y: Y(Math.max(y0, Math.min(y1, m.v))), m }));
      h += mk.map((k, i) => `<circle class="sb-mk" data-m="${i}" cx="${k.x.toFixed(1)}" cy="${k.y.toFixed(1)}" r="5" style="fill:${esc(k.m.color || 'var(--ink)')}"/>`).join('');
      const ends = lines.map(l => { const v = l.pts[l.pts.length - 1].v; return { l, v, y: Y(v), py: Y(v), label: fmt(v) }; });
      h += ends.map(e => `<circle class="sb-pulse" cx="${xe.toFixed(1)}" cy="${e.y.toFixed(1)}" r="4" style="fill:${e.l.c}"/><circle class="sb-end" cx="${xe.toFixed(1)}" cy="${e.y.toFixed(1)}" r="4" style="fill:${e.l.c}"/>`).join('');
      const PH = 20, GAP = 2, pills = ends.slice().sort((a, b) => a.py - b.py);
      const minY = PH / 2 + 1, maxY = H - M.b + 4 - PH / 2;
      for (let i = 0; i < pills.length; i++) pills[i].py = Math.max(pills[i].py, i ? pills[i - 1].py + PH + GAP : minY);
      for (let i = pills.length - 1; i >= 0; i--) pills[i].py = Math.min(pills[i].py, i < pills.length - 1 ? pills[i + 1].py - PH - GAP : maxY);
      h += pills.map(p => {
        const w = Math.max(M.r - 6, String(p.label).length * 7.2 + 14), x = W - 2 - w;
        return `<g class="sb-pill"><rect x="${x.toFixed(1)}" y="${(p.py - PH / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${PH}" rx="${PH / 2}" style="fill:${p.l.c}"/><text x="${(x + w / 2).toFixed(1)}" y="${p.py.toFixed(1)}" text-anchor="middle" dominant-baseline="central">${esc(p.label)}</text></g>`;
      }).join('');
      h += `<g class="sb-cross" style="display:none"><line y1="${M.t}" y2="${M.t + ph}"/>${lines.map(l => `<circle r="4" style="fill:${l.c}"/>`).join('')}</g>`;
      svg.innerHTML = h;
      g = { X, Y, x0, x1, M, pw, lines, mk, fmt, narrow };
      if (anim) {
        svg.querySelectorAll('.sb-line').forEach(p => {
          const len = p.getTotalLength();
          p.style.strokeDasharray = len + ' ' + len;
          const a = p.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: 900, easing: 'cubic-bezier(.2,.7,.2,1)' });
          a.onfinish = () => { p.style.strokeDasharray = ''; };
        });
        const fade = (sel, delay) => svg.querySelectorAll(sel).forEach(n => n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450, delay, fill: 'backwards', easing: 'ease-out' }));
        fade('.sb-area', 250); fade('.sb-mk', 700); fade('.sb-pill', 750); fade('.sb-end', 750);
      }
    };

    const onMove = e => {
      if (!g) return;
      clearTimeout(hideT);
      const r = svg.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
      const cross = svg.querySelector('.sb-cross');
      const rad = e.pointerType === 'touch' ? 18 : 10;
      let best = null;
      for (const k of g.mk) { const d = (k.x - px) ** 2 + (k.y - py) ** 2; if (d < rad * rad && (!best || d < best.d)) best = { k, d }; }
      if (best) {
        cross.style.display = 'none';
        const m = best.k.m;
        tip.innerHTML = `<div class="m"><i style="background:${esc(m.color || 'var(--ink)')}"></i><span>${esc(m.label || '')}</span></div><div class="d">${esc(fmtDate(m.t, true) + ' · ' + fmtTime(m.t))}</div>`;
        place(best.k.x, best.k.y + 12); return;
      }
      if (px < g.M.l || px > g.M.l + g.pw) { hide(); return; }
      const t = g.x0 + (px - g.M.l) / g.pw * (g.x1 - g.x0);
      const line = cross.querySelector('line'), dots = cross.querySelectorAll('circle'), rows = [];
      cross.style.display = '';
      line.setAttribute('x1', px); line.setAttribute('x2', px);
      g.lines.forEach((l, i) => {
        let v = null;
        for (const p of l.pts) { if (p.t <= t) v = p.v; else break; }
        if (v == null) { dots[i].style.display = 'none'; return; }
        dots[i].style.display = ''; dots[i].setAttribute('cx', px); dots[i].setAttribute('cy', g.Y(v));
        rows.push({ l, v });
      });
      rows.sort((a, b) => b.v - a.v);
      const lab = s => g.narrow && s.length > 16 ? s.slice(0, 15) + '…' : s;
      tip.innerHTML = `<div class="d">${esc(fmtDate(t, true) + ' · ' + fmtTime(t))}</div>` +
        rows.map(x => `<div class="r"><span class="k"><i style="background:${x.l.c}"></i>${esc(lab(String(x.l.s.label || '')))}</span><b>${esc(g.fmt(x.v))}</b></div>`).join('');
      place(px, 8);
    };
    const onLeave = e => { if (e.pointerType === 'touch') { clearTimeout(hideT); hideT = setTimeout(hide, 2500); } else hide(); };
    svg.addEventListener('pointermove', onMove);
    svg.addEventListener('pointerdown', onMove);
    svg.addEventListener('pointerleave', onLeave);
    svg.addEventListener('pointercancel', onLeave);

    const chartRO = new ResizeObserver(() => { if (el.clientWidth === lw && el.clientHeight === lh) return; draw(false); });
    chartRO.observe(el);
    const api = {
      set(n) {
        o = Object.assign({}, DEF, n || {});
        const k = o.range + '|' + (o.series || []).map(s => s && s.id).join(',');
        const anim = o.animate !== false && k !== key && !RM();
        key = k; draw(anim);
      },
      destroy() { chartRO.disconnect(); clearTimeout(hideT); svg.remove(); tip.remove(); }
    };
    api.set(opts);
    return api;
  };

  /* ---------- sparkline ---------- */
  let sparkN = 0;
  SB.spark = (points, color = 'var(--yes)', w = 132, h = 40) => {
    const c = esc(color), id = 'sbs' + (++sparkN) + Math.random().toString(36).slice(2, 5);
    const pts = clean(points);
    const head = `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">`;
    const dot = (x, y) => `<path d="M${x.toFixed(1)},${y.toFixed(1)}h0" style="stroke:${c};stroke-width:6;stroke-linecap:round;fill:none" vector-effect="non-scaling-stroke"/>`;
    const line = d => `<path d="${d}" style="stroke:${c};stroke-width:2;fill:none;stroke-linejoin:round" vector-effect="non-scaling-stroke"/>`;
    if (pts.length < 2) { const y = h / 2; return head + line(`M2,${y}H${w - 4}`) + dot(w - 4, y) + '</svg>'; }
    const vs = pts.map(p => p.v);
    let lo = Math.min(...vs), hi = Math.max(...vs);
    const inPct = lo >= 0 && hi <= 100, pad = Math.max((hi - lo) * 0.2, 3);
    lo -= pad; hi += pad;
    if (inPct) { lo = Math.max(0, lo); hi = Math.min(100, hi); }
    if (hi <= lo) hi = lo + 1;
    const t0 = pts[0].t, t1 = Math.max(pts[pts.length - 1].t, Date.now());
    const X = t => 2 + (t - t0) / ((t1 - t0) || 1) * (w - 6);
    const Y = v => 3 + (1 - (v - lo) / (hi - lo)) * (h - 6);
    const d = stepPath(pts, X, Y, w - 4);
    return head + `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${c};stop-opacity:.22"/><stop offset="1" style="stop-color:${c};stop-opacity:0"/></linearGradient></defs>` +
      `<path d="${d}V${h}H2Z" style="fill:url(#${id})"/>` + line(d) + dot(w - 4, Y(pts[pts.length - 1].v)) + '</svg>';
  };

  /* ---------- confetti ---------- */
  SB.confetti = (opt = {}) => {
    if (RM()) return;
    const W = innerWidth, H = innerHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    const cv = document.createElement('canvas');
    cv.width = W * dpr; cv.height = H * dpr;
    cv.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9999';
    document.body.appendChild(cv);
    const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
    const cols = (opt.colors && opt.colors.length ? opt.colors : ['var(--yes)', 'var(--brand)', '#ffc43d', '#3d6bff', '#ff5c86']).map(resolveColor);
    const ox = Number.isFinite(opt.x) ? opt.x : W / 2, oy = Number.isFinite(opt.y) ? opt.y : Math.min(120, H * 0.15);
    const P = Array.from({ length: 140 }, () => {
      const a = Math.random() * Math.PI * 2, sp = 4 + Math.random() * 9;
      return { x: ox, y: oy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 5, r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
        w: 6 + Math.random() * 7, h: 4 + Math.random() * 6, c: cols[Math.floor(Math.random() * cols.length)], round: Math.random() < 0.35 };
    });
    const t0 = performance.now();
    const tick = now => {
      const el = now - t0, a = el > 1800 ? Math.max(0, 1 - (el - 1800) / 600) : 1;
      ctx.clearRect(0, 0, W, H);
      for (const p of P) {
        p.vx *= 0.985; p.vy = p.vy * 0.985 + 0.32; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        ctx.save(); ctx.globalAlpha = a; ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c;
        if (p.round) { ctx.beginPath(); ctx.arc(0, 0, p.h / 2, 0, Math.PI * 2); ctx.fill(); }
        else { ctx.scale(1, Math.cos(el / 120 + p.r)); ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); }
        ctx.restore();
      }
      if (el < 2400) requestAnimationFrame(tick); else cv.remove();
    };
    requestAnimationFrame(tick);
  };

  /* ---------- count-up & flash ---------- */
  SB.countUp = (el, to, opt = {}) => {
    if (!el) return;
    const fmt = opt.fmt || (v => Math.round(v)), dur = opt.dur ?? 700;
    const from = opt.from ?? (parseFloat(el.dataset.v) || 0);
    el.dataset.v = to;
    if (el._cu) cancelAnimationFrame(el._cu);
    if (RM() || from === to || !Number.isFinite(from) || !Number.isFinite(to)) { el.textContent = fmt(to); return; }
    const t0 = performance.now();
    const step = now => {
      const k = Math.min(1, (now - t0) / dur), e = 1 - (1 - k) ** 3;
      el.textContent = fmt(from + (to - from) * e);
      el._cu = k < 1 ? requestAnimationFrame(step) : 0;
    };
    el._cu = requestAnimationFrame(step);
  };
  SB.flash = (el, dir) => {
    if (!el || RM()) return;
    el.classList.remove('flash-up', 'flash-down');
    void el.offsetWidth;
    el.classList.add(dir === 'down' ? 'flash-down' : 'flash-up');
    clearTimeout(el._fl);
    el._fl = setTimeout(() => el.classList.remove('flash-up', 'flash-down'), 950);
  };

  /* ---------- bet slip (PNG preview, PDF download) ---------- */
  const FF = '"Plus Jakarta Sans", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const font = (w, s) => `${w} ${s}px ${FF}`;
  const fmtN = n => Math.round(n).toLocaleString('en-US');
  const wrap = (ctx, text, maxW, maxLines) => {
    const words = String(text || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
    const lines = []; let cur = '';
    for (let w of words) {
      while (w && ctx.measureText(w).width > maxW) {
        let i = w.length; while (i > 1 && ctx.measureText(w.slice(0, i)).width > maxW) i--;
        if (cur) { lines.push(cur); cur = ''; }
        lines.push(w.slice(0, i)); w = w.slice(i);
      }
      if (!w) continue;
      const test = cur ? cur + ' ' + w : w;
      if (ctx.measureText(test).width <= maxW) cur = test; else { if (cur) lines.push(cur); cur = w; }
    }
    if (cur) lines.push(cur);
    if (maxLines && lines.length > maxLines) {
      const keep = lines.slice(0, maxLines); let last = keep[maxLines - 1];
      while (last && ctx.measureText(last + '…').width > maxW) last = last.slice(0, -1).trimEnd();
      keep[maxLines - 1] = last + '…'; return keep;
    }
    return lines;
  };
  const fit = (ctx, text, maxW) => { let s = String(text || ''); if (ctx.measureText(s).width <= maxW) return s; while (s && ctx.measureText(s + '…').width > maxW) s = s.slice(0, -1); return s + '…'; };
  const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); };
  const chipW = (ctx, text) => { ctx.font = font(700, 24); return ctx.measureText(text).width + 36; };
  const chip = (ctx, x, y, text, bg, fg) => {
    const w = chipW(ctx, text); rr(ctx, x, y, w, 44, 22); ctx.fillStyle = bg; ctx.fill();
    ctx.fillStyle = fg; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillText(text, x + 18, y + 23); return w;
  };

  // k = pixel density: 1 for the on-screen preview, 2 for the crisp PDF. raw = return the canvas itself.
  SB.slip = async (d, k = 1, raw = false, bg = true) => {
    d = d || {};
    try { await Promise.all(['800 84px', '700 30px', '600 30px', '500 30px'].map(f => document.fonts.load(`${f} "Plus Jakarta Sans"`))); } catch (e) { /* system font */ }
    const W = 1080, cv = document.createElement('canvas'); cv.width = W; cv.height = 1350;
    const ctx = cv.getContext('2d');
    const G = '#08875a', GS = '#dcf5e8', R = '#d61f55', RS = '#fde2ea', INK = '#0d1512', MUT = '#5d6b66', LINE = '#cfd9d4';
    const tx = 70, ty = 70, tw = 940, pad = 64, X0 = tx + pad, cw = tw - pad * 2;
    const parties = (d.parties || []).slice(0, 2);
    const yes = d.side !== 'NO', hasPrice = d.price != null && !!d.side;
    const isYesLabel = s => !s || /^yes$/i.test(String(s));
    const big = hasPrice ? (yes ? d.price : 100 - d.price) + '¢' : Math.round(d.odds ?? 0) + '%';
    const bigLabel = (hasPrice ? (yes ? 'Yes' : 'No') : 'chance') + (isYesLabel(d.outcome) ? '' : ' · ' + d.outcome);
    const bigCol = hasPrice ? (yes ? G : R) : G;
    const rs = parties.filter(p => Number.isFinite(p.risk) && p.risk > 0);
    const stake = rs.length ? rs.map(p => `${p.name || 'Someone'} risks ${fmtN(p.risk)}`).join(' · ') + ` · Winner takes ${fmtN(rs.reduce((a, p) => a + p.risk, 0))}` : '';

    // layout pass: the slip grows taller so title, context and terms are never cut
    const rowY = ty + 60, titleTop = rowY + 44 + 52;
    const note = String(d.context || '').replace(/\s+/g, ' ').trim();
    let s = 84, tl;
    for (; s >= 56; s -= 4) { ctx.font = font(800, s); tl = wrap(ctx, d.title || 'Untitled market', cw); if (tl.length <= 4) break; }
    if (s < 56) { s = 56; ctx.font = font(800, s); tl = wrap(ctx, d.title || 'Untitled market', cw, 5); }
    ctx.font = font(500, 30); const cl = note ? wrap(ctx, note, cw - 48, 8) : [];
    const ctxH = cl.length ? 92 + cl.length * 40 : 0;
    const titleH = tl.length * s * 1.08, figTop = titleTop + titleH + ctxH + 36;
    ctx.font = font(600, 30); const sl = stake ? wrap(ctx, stake, cw, 2) : [];
    const end = figTop + 128 + sl.length * 42 + (d.iou ? 70 : 0) + (parties.length ? 24 + parties.length * 64 : 0);
    const L = { s, tl, cl, figTop, sl, end };
    const tearY = Math.max(ty + 700, end + 48), NR = 30, R0 = 36;
    ctx.font = font(500, 30); const crit = wrap(ctx, d.criteria || 'Both players agree on the outcome.', cw, 10);
    const footY = Math.max(ty + 1210 - 56, tearY + 124 + (crit.length - 1) * 42 + 96);
    const th = footY + 56 - ty, H = th + 140;
    cv.width = W * k; cv.height = H * k; ctx.setTransform(k, 0, 0, k, 0, 0);

    // background (left off when the ticket is placed on the Instagram story)
    if (bg) {
      ctx.fillStyle = '#063b2a'; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.045)'; ctx.lineWidth = 10;
      for (let i = -H; i < W; i += 36) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + H, H); ctx.stroke(); }
      ctx.restore();
    }
    const ticket = () => {
      const x = tx, y = ty, w = tw, h = th;
      ctx.beginPath(); ctx.moveTo(x + R0, y); ctx.lineTo(x + w - R0, y); ctx.arcTo(x + w, y, x + w, y + R0, R0);
      ctx.lineTo(x + w, tearY - NR); ctx.arc(x + w, tearY, NR, -Math.PI / 2, Math.PI / 2, true);
      ctx.lineTo(x + w, y + h - R0); ctx.arcTo(x + w, y + h, x + w - R0, y + h, R0); ctx.lineTo(x + R0, y + h);
      ctx.arcTo(x, y + h, x, y + h - R0, R0); ctx.lineTo(x, tearY + NR); ctx.arc(x, tearY, NR, Math.PI / 2, -Math.PI / 2, true);
      ctx.lineTo(x, y + R0); ctx.arcTo(x, y, x + R0, y, R0); ctx.closePath();
    };
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 16; ticket(); ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore();
    ctx.save(); ticket(); ctx.clip(); ctx.fillStyle = G; ctx.fillRect(tx, ty, tw, 12); ctx.restore();

    // header row
    const mid = rowY + 22;
    ctx.fillStyle = G; ctx.beginPath(); ctx.arc(X0 + 18, mid, 18, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.9; ctx.fillStyle = R; ctx.beginPath(); ctx.arc(X0 + 42, mid, 18, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
    ctx.font = font(800, 34); ctx.fillStyle = G; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillText('Side Bets', X0 + 74, mid + 1);
    const markW = 74 + ctx.measureText('Side Bets').width + 24;
    let cx = X0 + cw;
    if (d.status) { const t = fit(ctx, d.status, 360); const w = chipW(ctx, t); cx -= w; chip(ctx, cx, rowY, t, GS, G); cx -= 12; }
    if (d.category) { const w = chipW(ctx, d.category); if (cx - w > X0 + markW) { cx -= w; chip(ctx, cx, rowY, d.category, '#eef2f0', INK); } }

    // title
    ctx.font = font(800, L.s); ctx.fillStyle = INK; ctx.textBaseline = 'alphabetic';
    L.tl.forEach((ln, i) => ctx.fillText(ln, X0, titleTop + L.s * 0.9 + i * L.s * 1.08));
    if (L.cl.length) {
      const by = titleTop + L.tl.length * L.s * 1.08 + 20, bh = 72 + L.cl.length * 40;
      rr(ctx, X0, by, cw, bh, 18); ctx.fillStyle = '#f1f6f3'; ctx.fill();
      ctx.fillStyle = G; ctx.fillRect(X0, by + 18, 6, bh - 36);
      ctx.font = font(700, 24); ctx.fillStyle = G; ctx.fillText('Context', X0 + 28, by + 42);
      ctx.font = font(500, 30); ctx.fillStyle = '#26332e';
      L.cl.forEach((ln, i) => ctx.fillText(ln, X0 + 28, by + 86 + i * 40));
    }

    // big figure
    let y = L.figTop + 100;
    ctx.font = font(800, 112); ctx.fillStyle = bigCol; ctx.fillText(big, X0, y);
    const bw = ctx.measureText(big).width;
    ctx.font = font(700, 40); const lbl = fit(ctx, bigLabel, cw - bw - 24); ctx.fillText(lbl, X0 + bw + 18, y);
    const lw2 = ctx.measureText(lbl).width;
    if (hasPrice && Number.isFinite(d.odds)) {
      ctx.font = font(600, 28); const t = `Market at ${Math.round(d.odds)}%`;
      if (X0 + bw + 18 + lw2 + 30 + ctx.measureText(t).width <= X0 + cw) { ctx.fillStyle = MUT; ctx.textAlign = 'right'; ctx.fillText(t, X0 + cw, y); ctx.textAlign = 'left'; }
    }
    y = L.figTop + 128;
    ctx.font = font(600, 30); ctx.fillStyle = INK;
    L.sl.forEach(ln => { y += 42; ctx.fillText(ln, X0, y - 10); });
    if (d.iou) {
      y += 14; rr(ctx, X0, y, cw, 56, 16); ctx.fillStyle = '#fff4d6'; ctx.fill();
      ctx.font = font(700, 28); ctx.fillStyle = '#7a4b00'; ctx.textBaseline = 'middle';
      ctx.fillText(fit(ctx, 'Loser buys: ' + d.iou, cw - 40), X0 + 20, y + 29); ctx.textBaseline = 'alphabetic'; y += 56;
    }
    if (parties.length) y += 24;
    parties.forEach(p => {
      const m = y + 32;
      ctx.fillStyle = resolveColor(p.color || '#3d6bff'); ctx.beginPath(); ctx.arc(X0 + 14, m, 14, 0, Math.PI * 2); ctx.fill();
      ctx.font = font(600, 28); const riskT = Number.isFinite(p.risk) && p.risk > 0 ? `risks ${fmtN(p.risk)}` : '';
      const rw = riskT ? ctx.measureText(riskT).width : 0;
      const sideT = p.side === 'YES' ? 'Yes' : p.side === 'NO' ? 'No' : '';
      const sw = sideT ? chipW(ctx, sideT) + 16 : 0;
      ctx.font = font(700, 34); ctx.fillStyle = INK; ctx.textBaseline = 'middle';
      const nm = fit(ctx, p.name || 'Someone', cw - 44 - sw - rw - 24); ctx.fillText(nm, X0 + 44, m + 1);
      const nw = ctx.measureText(nm).width;
      if (sideT) chip(ctx, X0 + 44 + nw + 16, m - 22, sideT, p.side === 'YES' ? GS : RS, p.side === 'YES' ? G : R);
      if (riskT) { ctx.font = font(600, 28); ctx.fillStyle = MUT; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText(riskT, X0 + cw, m + 1); ctx.textAlign = 'left'; }
      ctx.textBaseline = 'alphabetic'; y += 64;
    });

    // tear line
    ctx.save(); ctx.setLineDash([14, 12]); ctx.strokeStyle = LINE; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(tx + NR + 16, tearY); ctx.lineTo(tx + tw - NR - 16, tearY); ctx.stroke(); ctx.restore();

    // criteria + footer
    ctx.font = font(700, 26); ctx.fillStyle = MUT; ctx.fillText('Resolves when', X0, tearY + 72);
    ctx.font = font(500, 30); ctx.fillStyle = INK;
    crit.forEach((ln, i) => ctx.fillText(ln, X0, tearY + 124 + i * 42));
    ctx.strokeStyle = '#e6ece9'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X0, footY - 52); ctx.lineTo(X0 + cw, footY - 52); ctx.stroke();
    ctx.font = font(700, 30); ctx.fillStyle = INK; ctx.fillText(fit(ctx, d.settleBy ? `Settles by ${d.settleBy}` : 'No settle date', cw * 0.62), X0, footY);
    if (d.stamp) { ctx.font = font(500, 26); ctx.fillStyle = MUT; ctx.textAlign = 'right'; ctx.fillText(fit(ctx, d.stamp, cw * 0.36), X0 + cw, footY); ctx.textAlign = 'left'; }
    if (raw) return cv;
    return new Promise((res, rej) => cv.toBlob(b => (b ? res(b) : rej(new Error('Could not render slip'))), 'image/png'));
  };

  /* ---------- Instagram story: 1080 × 1920, key content inside the safe zone ---------- */
  const rng = seed => { let x = 0; for (const c of String(seed)) x = (x * 31 + c.charCodeAt(0)) | 0; return () => { x = (x * 1664525 + 1013904223) | 0; return ((x >>> 0) % 10000) / 10000; }; };
  function bolt(x, r, x0, y0, x1, y1, w) { // jagged lightning with a glow, same spirit as the scoreboard storm
    const pts = [[x0, y0]], n = 9;
    for (let i = 1; i < n; i++) { const t = i / n; pts.push([x0 + (x1 - x0) * t + (r() - 0.5) * 56, y0 + (y1 - y0) * t + (r() - 0.5) * 30]); }
    pts.push([x1, y1]);
    const path = () => { x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); };
    x.save(); x.lineJoin = 'round'; x.lineCap = 'round';
    x.shadowColor = 'rgba(255,214,107,0.9)'; x.shadowBlur = 40; x.strokeStyle = 'rgba(255,214,107,0.55)'; x.lineWidth = w * 3; path(); x.stroke();
    x.shadowColor = 'rgba(160,190,255,0.9)'; x.shadowBlur = 24; x.strokeStyle = '#fff'; x.lineWidth = w; path(); x.stroke();
    const k = pts[4]; x.lineWidth = w * 0.6; x.beginPath(); x.moveTo(k[0], k[1]); let bx = k[0], by = k[1];
    for (let i = 0; i < 4; i++) { bx += 12 + r() * 22; by += 40 + r() * 30; x.lineTo(bx, by); } x.stroke();
    x.restore();
  }
  // a Rocket League picks card, drawn at 2x: who picked what, and the jackpot
  SB.rlCard = d => {
    const W = 1760, rows = d.rows || [], H = 560 + rows.length * 150 + (d.foot ? 90 : 0);
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const x = cv.getContext('2d');
    const bg = x.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#111a2b'); bg.addColorStop(1, '#0c1f1a');
    rr(x, 8, 8, W - 16, H - 16, 64); x.fillStyle = bg; x.fill();
    x.lineWidth = 8; const bd = x.createLinearGradient(0, 0, W, H); bd.addColorStop(0, '#3d6bff'); bd.addColorStop(0.5, '#9b51e0'); bd.addColorStop(1, '#19d38f'); x.strokeStyle = bd; x.stroke();
    x.textBaseline = 'alphabetic'; x.textAlign = 'left';
    x.font = font(800, 52); x.fillStyle = '#ffd66b'; x.fillText(fit(x, (d.kicker || 'ROCKET LEAGUE JACKPOT').toUpperCase(), W - 200), 100, 150);
    x.font = font(800, 92); x.fillStyle = '#fff'; x.fillText(fit(x, d.title || '', W - 200), 100, 262);
    x.font = font(600, 50); x.fillStyle = 'rgba(234,242,255,0.7)'; x.fillText(fit(x, d.sub || '', W - 200), 100, 334);
    // jackpot pill
    rr(x, 100, 380, W - 200, 130, 40); x.fillStyle = 'rgba(255,214,107,0.12)'; x.fill();
    x.font = font(800, 48); x.fillStyle = 'rgba(255,214,107,0.85)'; x.fillText(d.jackLabel || 'JACKPOT', 150, 462);
    x.textAlign = 'right'; x.font = font(800, 84); x.fillStyle = '#ffd66b'; x.fillText(d.jack || '', W - 150, 474); x.textAlign = 'left';
    rows.forEach((r, i) => {
      const y = 560 + i * 150;
      x.fillStyle = r.color || '#3d6bff'; x.beginPath(); x.arc(160, y + 60, 52, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#fff'; x.font = font(800, 46); x.textAlign = 'center'; x.fillText(String(r.initials || '?'), 160, y + 77); x.textAlign = 'left';
      x.font = font(800, 58); x.fillStyle = '#fff'; x.fillText(fit(x, r.name || '', 560), 250, y + 80);
      x.font = font(800, 50); const pw = x.measureText(r.pick || '').width + 80;
      const px = W - 100 - pw - (r.tag ? x.measureText(r.tag).width + 40 : 0);
      rr(x, px, y + 18, pw, 88, 44); x.fillStyle = r.hit ? '#19d38f' : r.hit === false ? 'rgba(255,255,255,0.1)' : 'rgba(155,81,224,0.35)'; x.fill();
      x.fillStyle = r.hit ? '#05261b' : '#fff'; x.fillText(r.pick || '', px + 40, y + 80);
      if (r.tag) { x.fillStyle = r.hit ? '#5ff0b0' : 'rgba(234,242,255,0.55)'; x.textAlign = 'right'; x.fillText(r.tag, W - 100, y + 80); x.textAlign = 'left'; }
    });
    if (d.foot) { x.font = font(600, 46); x.fillStyle = 'rgba(234,242,255,0.65)'; x.textAlign = 'center'; x.fillText(fit(x, d.foot, W - 200), W / 2, H - 70); }
    return cv;
  };
  // Update 3: the Matchday recap, a 1080x1920 story with Vinnie hosting
  const kitPath = (x, cx, top, w, h) => { const l = cx - w / 2; x.beginPath(); x.moveTo(cx, top); x.bezierCurveTo(cx + w * 0.17, top + h * 0.09, cx + w * 0.33, top + h * 0.09, l + w, top + h * 0.06); x.lineTo(l + w, top + h * 0.5); x.bezierCurveTo(l + w, top + h * 0.77, cx + w * 0.23, top + h * 0.92, cx, top + h); x.bezierCurveTo(cx - w * 0.23, top + h * 0.92, l, top + h * 0.77, l, top + h * 0.5); x.lineTo(l, top + h * 0.06); x.bezierCurveTo(cx - w * 0.33, top + h * 0.09, cx - w * 0.17, top + h * 0.09, cx, top); x.closePath(); };
  const loadImg = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
  SB.fxStory = async d => {
    const W = 1080, H = 1920, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const x = cv.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#03170f'); g.addColorStop(0.5, '#073b28'); g.addColorStop(1, '#021a11');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    for (let i = 0; i < W; i += 180) { x.fillStyle = 'rgba(255,255,255,0.025)'; x.fillRect(i, 0, 90, H); }
    const glow = (cx, cy, rad, col) => { const rg = x.createRadialGradient(cx, cy, 0, cx, cy, rad); rg.addColorStop(0, col); rg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = rg; x.fillRect(0, 0, W, H); };
    const hexA = (c, a) => { const m = /^#?([0-9a-f]{6})$/i.exec(c || ''); if (!m) return `rgba(25,211,143,${a})`; const n = parseInt(m[1], 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
    glow(80, 560, 640, hexA(d.home.c, 0.42)); glow(1000, 560, 640, hexA(d.away.c, 0.42)); glow(540, 1900, 700, 'rgba(255,196,61,0.18)');
    x.strokeStyle = 'rgba(255,255,255,0.06)'; x.lineWidth = 4; x.beginPath(); x.arc(W / 2, 600, 230, 0, Math.PI * 2); x.stroke(); x.beginPath(); x.moveTo(0, 600); x.lineTo(W, 600); x.stroke();
    // brand and kicker
    x.textBaseline = 'middle'; x.font = font(800, 54);
    const wS = x.measureText('Side ').width, wB = x.measureText('Bets').width, bx = (W - (84 + wS + wB)) / 2, by = 236;
    x.fillStyle = '#19d38f'; x.beginPath(); x.arc(bx + 24, by, 22, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#ff4d7e'; x.globalAlpha = 0.92; x.beginPath(); x.arc(bx + 54, by, 22, 0, Math.PI * 2); x.fill(); x.globalAlpha = 1;
    x.textAlign = 'left'; x.fillStyle = '#fff'; x.fillText('Side ', bx + 92, by + 2);
    const bg2 = x.createLinearGradient(bx + 92 + wS, 0, bx + 92 + wS + wB, 0); bg2.addColorStop(0, '#5ff0b0'); bg2.addColorStop(1, '#ffd66b'); x.fillStyle = bg2; x.fillText('Bets', bx + 92 + wS, by + 2);
    x.textAlign = 'center'; x.font = font(800, 34); x.fillStyle = '#ffd66b'; x.fillText('MATCHDAY RECAP', W / 2, 304);
    x.font = font(600, 30); x.fillStyle = 'rgba(234,242,255,0.7)'; x.fillText(fit(x, d.sub || '', W - 160), W / 2, 352);
    // the scoreboard
    rr(x, 60, 392, W - 120, 420, 48); x.fillStyle = 'rgba(0,0,0,0.34)'; x.fill(); x.strokeStyle = 'rgba(255,255,255,0.12)'; x.lineWidth = 3; x.stroke();
    const kit = (cx, t) => { x.save(); kitPath(x, cx, 440, 170, 192); x.clip(); x.fillStyle = t.c; x.fillRect(cx - 90, 430, 180, 210); x.fillStyle = t.c2; x.fillRect(cx - 90, 440 + 192 * 0.66, 180, 192 * 0.12); x.restore();
      x.font = font(900, 44); x.fillStyle = '#fff'; x.shadowColor = 'rgba(0,0,0,0.6)'; x.shadowBlur = 8; x.fillText(t.code, cx, 520); x.shadowBlur = 0;
      x.font = font(800, 40); x.fillText(fit(x, t.name, 300), cx, 700); };
    kit(220, d.home); kit(W - 220, d.away);
    x.font = font(900, 190); x.fillStyle = '#fff'; x.fillText(`${d.score[0]}–${d.score[1]}`, W / 2, 560);
    rr(x, W / 2 - 120, 650, 240, 64, 32); x.fillStyle = '#fff'; x.fill(); x.font = font(900, 32); x.fillStyle = '#04261a'; x.fillText(d.status || 'FULL TIME', W / 2, 683);
    x.font = font(700, 30); x.fillStyle = 'rgba(255,255,255,0.75)'; x.fillText(fit(x, d.result || '', W - 200), W / 2, 768);
    // Vinnie and what he has to say
    const vin = d.vinnie ? await loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(d.vinnie)) : null;
    if (vin) x.drawImage(vin, 70, 846, 250, 271);
    rr(x, 350, 860, W - 410, 220, 40); x.fillStyle = '#fff'; x.fill();
    x.beginPath(); x.moveTo(352, 990); x.lineTo(310, 1030); x.lineTo(380, 1010); x.closePath(); x.fill();
    x.textAlign = 'left'; x.fillStyle = '#04261a'; x.font = font(900, 30); x.fillText('VINNIE · ' + String(d.mood || '').toUpperCase(), 392, 912);
    x.font = font(700, 36); const words = String(d.quote || '').split(' '); let line = '', ly = 966;
    for (const wd of words) { const t = line ? line + ' ' + wd : wd; if (x.measureText(t).width > W - 500 && line) { x.fillText(line, 392, ly); ly += 46; line = wd; if (ly > 1060) break; } else line = t; }
    if (ly <= 1060) x.fillText(line, 392, ly);
    // who won and lost
    const rows = (d.rows || []).slice(0, 5); let y = 1130;
    for (const r of rows) {
      rr(x, 60, y, W - 120, 86, 30); x.fillStyle = r.hit ? 'rgba(25,211,143,0.16)' : 'rgba(255,255,255,0.06)'; x.fill();
      x.fillStyle = r.color || '#3d6bff'; x.beginPath(); x.arc(118, y + 43, 30, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = font(800, 28); x.fillText(r.initials || '?', 118, y + 45);
      x.textAlign = 'left'; x.font = font(800, 36); x.fillText(fit(x, r.name || '', 330), 170, y + 45);
      x.font = font(700, 30); x.fillStyle = 'rgba(234,242,255,0.7)'; x.fillText(fit(x, r.pick || '', 280), 520, y + 45);
      x.textAlign = 'right'; x.font = font(900, 40); x.fillStyle = r.hit ? '#5ff0b0' : r.hit === false ? '#ff7b9c' : '#fff'; x.fillText(r.tag || '', W - 96, y + 45);
      y += 100;
    }
    x.textAlign = 'center';
    if (d.hero) { x.font = font(900, 44); x.fillStyle = '#ffd66b'; x.shadowColor = 'rgba(255,196,61,0.45)'; x.shadowBlur = 24; x.fillText(fit(x, d.hero, W - 140), W / 2, Math.max(y + 40, 1560)); x.shadowBlur = 0; }
    x.font = font(800, 46); x.fillStyle = '#fff'; x.fillText(fit(x, d.cta || 'Bet the next one with us.', W - 140), W / 2, 1660);
    x.font = font(600, 30); x.fillStyle = 'rgba(234,242,255,0.72)'; x.fillText(fit(x, d.url || '', W - 160), W / 2, 1712);
    return new Promise((res, rej) => cv.toBlob(b => (b ? res(b) : rej(new Error('Could not render the recap'))), 'image/png'));
  };
  // Update 3.1: a Rocket League story card for rank-ups and record nights
  SB.rlStory = async d => {
    const W = 1080, H = 1920, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const x = cv.getContext('2d'), col = d.color || '#5b8cff';
    const hexA = (c, a) => { const m = /^#?([0-9a-f]{6})$/i.exec(c || ''); if (!m) return `rgba(91,140,255,${a})`; const n = parseInt(m[1], 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#070b18'); g.addColorStop(0.55, '#0d1430'); g.addColorStop(1, '#06091a');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    const glow = (cx, cy, rad, c2) => { const rg = x.createRadialGradient(cx, cy, 0, cx, cy, rad); rg.addColorStop(0, c2); rg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = rg; x.fillRect(0, 0, W, H); };
    glow(W / 2, 700, 720, hexA(col, 0.5)); glow(120, 1700, 600, 'rgba(255,77,126,0.16)'); glow(980, 1500, 600, 'rgba(25,211,143,0.14)');
    x.strokeStyle = 'rgba(255,255,255,0.05)'; x.lineWidth = 3;
    for (let i = -H; i < W; i += 120) { x.beginPath(); x.moveTo(i, H); x.lineTo(i + H, 0); x.stroke(); }
    // brand and kicker
    x.textBaseline = 'middle'; x.font = font(800, 54);
    const wS = x.measureText('Side ').width, wB = x.measureText('Bets').width, bx = (W - (84 + wS + wB)) / 2, by = 200;
    x.fillStyle = '#19d38f'; x.beginPath(); x.arc(bx + 24, by, 22, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#ff4d7e'; x.globalAlpha = 0.92; x.beginPath(); x.arc(bx + 54, by, 22, 0, Math.PI * 2); x.fill(); x.globalAlpha = 1;
    x.textAlign = 'left'; x.fillStyle = '#fff'; x.fillText('Side ', bx + 92, by + 2);
    const bg2 = x.createLinearGradient(bx + 92 + wS, 0, bx + 92 + wS + wB, 0); bg2.addColorStop(0, '#5ff0b0'); bg2.addColorStop(1, '#ffd66b'); x.fillStyle = bg2; x.fillText('Bets', bx + 92 + wS, by + 2);
    x.textAlign = 'center'; x.font = font(800, 34); x.fillStyle = '#ffd66b'; x.fillText(d.kicker || 'ROCKET LEAGUE', W / 2, 270);
    // the emblem: a shield in the rank colour with chevrons for the tier
    const cx = W / 2, cy = 640, R = 250;
    x.save(); x.shadowColor = hexA(col, 0.8); x.shadowBlur = 80;
    x.beginPath(); x.moveTo(cx, cy - R); x.lineTo(cx + R * 0.86, cy - R * 0.5); x.lineTo(cx + R * 0.86, cy + R * 0.35); x.lineTo(cx, cy + R); x.lineTo(cx - R * 0.86, cy + R * 0.35); x.lineTo(cx - R * 0.86, cy - R * 0.5); x.closePath();
    const eg = x.createLinearGradient(0, cy - R, 0, cy + R); eg.addColorStop(0, '#ffffff'); eg.addColorStop(0.18, col); eg.addColorStop(1, hexA(col, 0.55));
    x.fillStyle = eg; x.fill(); x.restore();
    x.lineWidth = 10; x.strokeStyle = 'rgba(255,255,255,0.85)'; x.stroke();
    const chev = Math.max(1, Math.min(4, (d.tier ?? 0) + 1));
    x.strokeStyle = '#fff'; x.lineWidth = 26; x.lineCap = 'round'; x.lineJoin = 'round';
    for (let i = 0; i < Math.min(chev, 3); i++) { const yy = cy + 80 - i * 70; x.beginPath(); x.moveTo(cx - 110, yy); x.lineTo(cx, yy - 60); x.lineTo(cx + 110, yy); x.stroke(); }
    if ((d.tier ?? 0) >= 4) { x.fillStyle = '#fff'; x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr2 = i % 2 ? 26 : 60; x.lineTo(cx + Math.cos(a) * rr2, cy - 150 + Math.sin(a) * rr2); } x.closePath(); x.fill(); }
    x.font = font(900, 96); x.fillStyle = '#fff'; x.shadowColor = hexA(col, 0.7); x.shadowBlur = 30; x.fillText(fit(x, d.title || '', W - 120), W / 2, 1010); x.shadowBlur = 0;
    x.font = font(700, 40); x.fillStyle = 'rgba(234,242,255,0.8)'; x.fillText(fit(x, d.sub || '', W - 160), W / 2, 1080);
    // the numbers
    const rows = (d.rows || []).slice(0, 3); let y = 1150;
    for (const r of rows) {
      rr(x, 90, y, W - 180, 92, 32); x.fillStyle = 'rgba(255,255,255,0.07)'; x.fill();
      x.textAlign = 'left'; x.font = font(700, 34); x.fillStyle = 'rgba(234,242,255,0.75)'; x.fillText(fit(x, r.k || '', 520), 136, y + 47);
      x.textAlign = 'right'; x.font = font(900, 42); x.fillStyle = r.c || '#fff'; x.fillText(fit(x, r.v || '', 360), W - 136, y + 47);
      y += 108;
    }
    // Vinnie's take
    const vin = d.vinnie ? await loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(d.vinnie)) : null;
    const vy = Math.max(y + 20, 1480);
    if (vin) x.drawImage(vin, 70, vy, 200, 217);
    rr(x, 300, vy + 14, W - 360, 170, 36); x.fillStyle = '#fff'; x.fill();
    x.beginPath(); x.moveTo(302, vy + 130); x.lineTo(262, vy + 160); x.lineTo(330, vy + 150); x.closePath(); x.fill();
    x.textAlign = 'left'; x.fillStyle = '#0d1430'; x.font = font(700, 34);
    const words = String(d.quote || '').split(' '); let line = '', ly = vy + 70;
    for (const wd of words) { const t = line ? line + ' ' + wd : wd; if (x.measureText(t).width > W - 430 && line) { x.fillText(line, 340, ly); ly += 44; line = wd; if (ly > vy + 160) break; } else line = t; }
    if (ly <= vy + 160) x.fillText(line, 340, ly);
    x.textAlign = 'center'; x.font = font(800, 46); x.fillStyle = '#fff'; x.fillText(fit(x, d.cta || 'Bet the next one with us.', W - 140), W / 2, 1790);
    x.font = font(600, 30); x.fillStyle = 'rgba(234,242,255,0.72)'; x.fillText(fit(x, d.url || '', W - 160), W / 2, 1842);
    return new Promise((res, rej) => cv.toBlob(b => (b ? res(b) : rej(new Error('Could not render the story'))), 'image/png'));
  };
  SB.story = async (d, o = {}) => {
    const slip = o.card || await SB.slip(d, 2, true, false);
    const W = 1080, H = 1920, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const x = cv.getContext('2d'), r = rng((d && d.title) || 'side-bets');
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0a0f1c'); g.addColorStop(0.55, '#08241c'); g.addColorStop(1, '#063b2a');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    const glow = (cx, cy, rad, col) => { const rg = x.createRadialGradient(cx, cy, 0, cx, cy, rad); rg.addColorStop(0, col); rg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = rg; x.fillRect(0, 0, W, H); };
    glow(120, 180, 760, 'rgba(61,107,255,0.38)'); glow(1000, 1820, 860, 'rgba(25,211,143,0.30)'); glow(940, 520, 520, 'rgba(155,81,224,0.20)');
    x.save(); x.strokeStyle = 'rgba(255,255,255,0.03)'; x.lineWidth = 10;
    for (let i = -H; i < W; i += 36) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + H, H); x.stroke(); }
    x.restore();
    bolt(x, r, W * (0.9 + r() * 0.04), -20, W * (0.86 + r() * 0.03), 430, 7); // down the right edge, clear of the title text
    bolt(x, r, W * (0.05 + r() * 0.04), 1300, W * (0.1 + r() * 0.03), 1980, 4);
    // brand
    x.textBaseline = 'middle'; x.font = font(800, 58);
    const wS = x.measureText('Side ').width, wB = x.measureText('Bets').width, tot = 84 + wS + wB, bx = (W - tot) / 2, by = 262;
    x.fillStyle = '#19d38f'; x.beginPath(); x.arc(bx + 24, by, 24, 0, Math.PI * 2); x.fill();
    x.globalAlpha = 0.92; x.fillStyle = '#ff4d7e'; x.beginPath(); x.arc(bx + 56, by, 24, 0, Math.PI * 2); x.fill(); x.globalAlpha = 1;
    x.textAlign = 'left'; x.fillStyle = '#fff'; x.fillText('Side ', bx + 96, by + 2);
    const bg2 = x.createLinearGradient(bx + 96 + wS, 0, bx + 96 + wS + wB, 0); bg2.addColorStop(0, '#5ff0b0'); bg2.addColorStop(1, '#ffd66b');
    x.fillStyle = bg2; x.fillText('Bets', bx + 96 + wS, by + 2);
    x.textAlign = 'center'; x.font = font(800, 38); x.fillStyle = '#ffd66b'; x.shadowColor = 'rgba(255,196,61,0.45)'; x.shadowBlur = 24;
    x.fillText(fit(x, o.kicker || "Receipts don't lie.", W - 160), W / 2, 338); x.shadowBlur = 0;
    // the ticket, as big as fits between the brand and the call to action
    const sw = slip.width / 2, sh = slip.height / 2, top = 392, bottom = 1606;
    const sc = Math.min(1, (bottom - top) / sh), dw = sw * sc, dh = sh * sc;
    x.drawImage(slip, (W - dw) / 2, top + (bottom - top - dh) / 2, dw, dh);
    // call to action, kept above Instagram's reply bar
    x.textBaseline = 'alphabetic'; x.font = font(800, 50); x.fillStyle = '#fff'; x.fillText(fit(x, o.cta || 'Think you know better?', W - 140), W / 2, 1676);
    x.font = font(600, 32); x.fillStyle = 'rgba(234,242,255,0.72)'; x.fillText(fit(x, o.url || '', W - 160), W / 2, 1728);
    return new Promise((res, rej) => cv.toBlob(b => (b ? res(b) : rej(new Error('Could not render story'))), 'image/png'));
  };

  /* ---------- PDF: the slip as a one-page, ticket-sized document ---------- */
  const enc = new TextEncoder();
  const pdfText = t => { // UTF-16BE hex string, so any title (emoji included) survives in the PDF's properties
    let h = 'FEFF';
    for (const ch of String(t || '')) { const c = ch.codePointAt(0); const u = c > 0xffff ? [0xd800 + ((c - 0x10000) >> 10), 0xdc00 + ((c - 0x10000) & 0x3ff)] : [c]; for (const x of u) h += x.toString(16).padStart(4, '0').toUpperCase(); }
    return '<' + h + '>';
  };
  const pdfDate = dt => { const p = n => String(n).padStart(2, '0'); return `(D:${dt.getUTCFullYear()}${p(dt.getUTCMonth() + 1)}${p(dt.getUTCDate())}${p(dt.getUTCHours())}${p(dt.getUTCMinutes())}${p(dt.getUTCSeconds())}Z)`; };
  async function imageStream(cv) {
    // lossless: raw RGB, zlib-compressed (PDF's FlateDecode). Falls back to a high-quality JPEG on older browsers.
    if (typeof CompressionStream === 'function') {
      try {
        const { width: w, height: h } = cv, px = cv.getContext('2d').getImageData(0, 0, w, h).data, rgb = new Uint8Array(w * h * 3);
        for (let i = 0, j = 0; i < px.length; i += 4, j += 3) { rgb[j] = px[i]; rgb[j + 1] = px[i + 1]; rgb[j + 2] = px[i + 2]; }
        const data = new Uint8Array(await new Response(new Blob([rgb]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
        return { data, filter: '/FlateDecode' };
      } catch (e) { /* fall through to JPEG */ }
    }
    const jpg = await new Promise((res, rej) => cv.toBlob(b => (b ? res(b) : rej(new Error('Could not render slip'))), 'image/jpeg', 0.95));
    return { data: new Uint8Array(await jpg.arrayBuffer()), filter: '/DCTDecode' };
  }
  SB.slipPdf = async d => {
    const cv = await SB.slip(d, 2, true), img = await imageStream(cv);
    const pw = +(cv.width / 4).toFixed(2), ph = +(cv.height / 4).toFixed(2); // 1080 px wide → 540 pt (7.5 in)
    const parts = [], offs = []; let len = 0;
    const put = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
    const obj = (n, body) => { offs[n] = len; put(`${n} 0 obj\n`); body(); put('\nendobj\n'); };
    put('%PDF-1.4\n'); put(new Uint8Array([37, 0xe2, 0xe3, 0xcf, 0xd3, 10])); // binary marker line
    const content = `q ${pw} 0 0 ${ph} 0 0 cm /Slip Do Q`;
    obj(1, () => put('<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /DisplayDocTitle true >> >>'));
    obj(2, () => put('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'));
    obj(3, () => put(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Slip 4 0 R >> >> /Contents 5 0 R >>`));
    obj(4, () => { put(`<< /Type /XObject /Subtype /Image /Width ${cv.width} /Height ${cv.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter ${img.filter} /Length ${img.data.length} >>\nstream\n`); put(img.data); put('\nendstream'); });
    obj(5, () => put(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`));
    obj(6, () => put(`<< /Title ${pdfText((d && d.title) || 'Bet slip')} /Subject ${pdfText('Side Bets slip')} /Creator (Side Bets) /Producer (Side Bets) /CreationDate ${pdfDate(new Date())} >>`));
    const xref = len;
    put(`xref\n0 7\n0000000000 65535 f \n${offs.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size 7 /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(parts, { type: 'application/pdf' });
  };
})();

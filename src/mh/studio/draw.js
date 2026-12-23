// محرك معاينة الاستوديو: يرسم القطعة على canvas من بيانات التصميم فقط.
// نفس الدالة ترسم المعاينة الكبيرة، بطاقات الاختيار، المقارنة، والصورة المحمّلة.
// كل الإحداثيات داخل مسرح افتراضي 1000×800 ثم تُضرب بالمقياس، فتبقى الحواف حادة عند التكبير.
import { MIX, hasArabic } from "./catalog";
import { HEART, INLINE, SYM_CHARS, SYM_RE, ZODIAC, ZODIAC_FONT } from "./symbols";

const TAU = Math.PI * 2;
const mk = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const SYM = Object.fromEntries(INLINE.map((s) => [s.ch, s]));
const SYM_W = { "♥": 58, "★": 62, "∞": 84, "♛": 66, "•": 40, "⌁": 112 };
const SPLIT = new RegExp("([" + SYM_CHARS.join("") + "])");
const inkLight = (r) => !!r.backdrop.dark && !r.backdrop.scene;
let measureCtx;
const mctx = () => (measureCtx ||= mk(8, 8).getContext("2d"));

// رمز مرسوم داخل مربع بعرض size ومركزه (cx, cy)
function symbol(c, sym, cx, cy, size, grow = 0) {
  const s = size / 100, p = new Path2D(sym.d);
  c.save(); c.translate(cx - size / 2, cy - size / 2); c.scale(s, s); c.lineJoin = c.lineCap = "round";
  if (sym.line) { c.lineWidth = sym.line + (grow / s) * 2; c.stroke(p); } else { c.fill(p); if (grow) { c.lineWidth = (grow / s) * 2; c.stroke(p); } }
  c.restore();
}

/* ---------- النص ---------- */
const splitRuns = (line) => line.split(SPLIT).map((s) => s.trim()).filter(Boolean).map((s) => ({ s, sym: SYM[s] }));

// قياس سطر على حجم 100: كل مقطع بعرضه، والرموز تُرسم كأشكال معدنية لا كأحرف
function measureLine(line, css, gap = 16) {
  const c = mctx(), rtl = hasArabic(line);
  c.font = `100px ${css}`; c.direction = rtl ? "rtl" : "ltr"; c.textAlign = "left"; c.textBaseline = "alphabetic";
  let runs = splitRuns(line);
  if (rtl) runs = runs.reverse();
  let x = 0, asc = 0, desc = 0, min = Infinity, max = -Infinity;
  const out = runs.map((r, i) => {
    if (i) x += gap;
    if (r.sym) {
      const w = SYM_W[r.s], o = { ...r, x, w };
      asc = Math.max(asc, r.s === "•" ? 40 : 64); min = Math.min(min, x); max = Math.max(max, x + w); x += w;
      return o;
    }
    const m = c.measureText(r.s), o = { ...r, x };
    asc = Math.max(asc, m.actualBoundingBoxAscent); desc = Math.max(desc, m.actualBoundingBoxDescent);
    min = Math.min(min, x - m.actualBoundingBoxLeft); max = Math.max(max, x + m.actualBoundingBoxRight); x += m.width;
    return o;
  });
  return { runs: out, rtl, asc, desc, min, w: Math.max(1, max - min), h: Math.max(1, asc + desc) };
}
// كل طرق تقسيم الكلمات إلى n أسطر متتالية
function wraps(words, n) {
  if (n === 1) return [[words.join(" ")]];
  const res = [];
  for (let i = 1; i <= words.length - n + 1; i++) for (const rest of wraps(words.slice(i), n - 1)) res.push([words.slice(0, i).join(" "), ...rest]);
  return res;
}
// أكبر حجم يملأ الصندوق، بسطر واحد إلى ثلاثة
export function layoutText(text, css, boxW, boxH, maxLines = 3, maxSize = 400, exact = 0, near = 16) {
  const words = text.replace(new RegExp(SPLIT, "g"), " $1 ").trim().split(/\s+/).slice(0, 12);
  let best = null;
  const from = exact ? Math.min(exact, words.length) : 1;
  for (let n = from; n <= (exact ? from : Math.min(maxLines, words.length)); n++) {
    for (const lines of wraps(words, n)) {
      const m = lines.map((l) => measureLine(l, css, near)), gap = 14 * (n - 1);
      const w = Math.max(...m.map((x) => x.w)), h = m.reduce((s, x) => s + x.h, 0) + gap;
      const size = Math.min(maxSize, (boxW / w) * 100, (boxH / h) * 100);
      // لا نزيد سطرًا إلا إذا كبر الاسم بوضوح، وبين تقسيمات متقاربة الحجم نأخذ الأكثر توازنًا
      if (!best || size > best.size * 1.12 || (best.n === n && size > best.size * 0.9 && w < best.raw * 0.95)) best = { n, raw: w, size, lines: m, w: (w * size) / 100, h: (h * size) / 100 };
    }
  }
  return best;
}
// حجم CSS يجعل كل الخطوط متقاربة بصريًا داخل بطاقة بعرض وارتفاع محددين
export function fitSize(text, family, w, h) {
  const m = measureLine(text, `'${family}', serif`);
  return Math.round(Math.max(13, Math.min(60, (w / m.w) * 100, (h / m.h) * 100)));
}
function paintText(c, L, css, cx, cy, grow = 0) {
  const k = L.size / 100;
  let y = cy - L.h / 2;
  for (const line of L.lines) {
    const base = y + line.asc * k, x0 = cx - (line.w * k) / 2 - line.min * k;
    c.font = `${L.size}px ${css}`; c.direction = line.rtl ? "rtl" : "ltr"; c.textAlign = "left"; c.textBaseline = "alphabetic"; c.lineJoin = "round";
    for (const r of line.runs) {
      if (r.sym) {
        symbol(c, r.sym, x0 + (r.x + r.w / 2) * k, base - 32 * k, r.w * k, grow * 0.6);
      } else {
        c.fillText(r.s, x0 + r.x * k, base);
        if (grow) { c.lineWidth = grow * 2; c.strokeText(r.s, x0 + r.x * k, base); }
      }
    }
    y += (line.h + 14) * k;
  }
}

/* ---------- المعدن ---------- */
// يحوّل أي رسم أسود (قناع) إلى معدن: ظل، سماكة، وجه متدرّج، حافة مضيئة وحافة معتمة
function metal(S, paint, { tone, depth = 5, box, dim = 0, shadow = true, flat = false }) {
  const { ctx, W, H, k, tx, ty } = S;
  const layer = () => { const c = mk(W, H), x = c.getContext("2d"); return [c, x]; };
  const [mask, m] = layer();
  m.setTransform(k, 0, 0, k, tx, ty); m.fillStyle = m.strokeStyle = "#000"; paint(m);
  const tint = (src, fill) => { const [c, x] = layer(); x.drawImage(src, 0, 0); x.globalCompositeOperation = "source-in"; x.fillStyle = fill; x.fillRect(0, 0, W, H); return c; };
  const edge = (dx, dy, fill) => { const [c, x] = layer(); x.drawImage(mask, 0, 0); x.globalCompositeOperation = "destination-out"; x.drawImage(mask, dx, dy); x.globalCompositeOperation = "source-in"; x.fillStyle = fill; x.fillRect(0, 0, W, H); return c; };
  const D = Math.max(1, Math.round(depth * k));
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  const side = tint(mask, tone[4]);
  if (shadow) {
    ctx.save(); ctx.shadowColor = S.dark ? "rgba(0,0,0,.65)" : "rgba(60,44,24,.42)"; const q = +shadow; ctx.shadowBlur = 20 * k * q; ctx.shadowOffsetX = 5 * k * q; ctx.shadowOffsetY = 15 * k * q + D;
    ctx.drawImage(side, 0, 0); ctx.restore();
  }
  if (!flat) for (let i = D; i > 0; i--) ctx.drawImage(side, i * 0.25, i);
  const y0 = box[1] * k + ty, y1 = (box[1] + box[3]) * k + ty, x0 = box[0] * k + tx, x1 = (box[0] + box[2]) * k + tx;
  const g = ctx.createLinearGradient(x0, y0, x0 + (y1 - y0) * 0.35, y1);
  [[0, 1], [0.16, 0], [0.3, 1], [0.5, 2], [0.66, 3], [0.8, 2], [0.9, 1], [1, 2]].forEach(([p, i]) => g.addColorStop(p, tone[i]));
  const [face, f] = layer();
  f.drawImage(mask, 0, 0); f.globalCompositeOperation = "source-in"; f.fillStyle = g; f.fillRect(0, 0, W, H);
  // لمعة مائلة عريضة تمر فوق الوجه
  f.globalCompositeOperation = "source-atop";
  const sh = f.createLinearGradient(x0, y0, x1, y1);
  [[0, 0], [0.24, 0], [0.33, 0.5], [0.4, 0], [0.68, 0], [0.75, 0.32], [0.82, 0], [1, 0]].forEach(([p, a]) => sh.addColorStop(p, `rgba(255,255,255,${a})`));
  f.fillStyle = sh; f.fillRect(0, 0, W, H);
  ctx.drawImage(face, 0, 0);
  const e = Math.max(1, 1.7 * k);
  ctx.globalAlpha = 0.9; ctx.drawImage(edge(e * 0.7, e, tone[0]), 0, 0);
  ctx.globalAlpha = 0.5; ctx.drawImage(edge(-e * 0.7, -e, tone[4]), 0, 0);
  if (dim) { ctx.globalAlpha = dim; ctx.drawImage(tint(mask, S.dark ? "#0C0A09" : tone[4]), 0, 0); }
  ctx.restore();
}

const layerOf = (S, paint) => { const c = mk(S.W, S.H), x = c.getContext("2d"); x.setTransform(S.k, 0, 0, S.k, S.tx, S.ty); x.fillStyle = x.strokeStyle = "#000"; paint(x); return c; };
const tinted = (src, fill) => { const c = mk(src.width, src.height), x = c.getContext("2d"); x.drawImage(src, 0, 0); x.globalCompositeOperation = "source-in"; x.fillStyle = fill; x.fillRect(0, 0, c.width, c.height); return c; };
// حفر داخل السطح: قاع داكن (أو مينا ملوّنة) وحافة سفلية مضيئة
function engrave(S, paint, tone, fill) {
  const m = layerOf(S, paint), o = Math.max(1, 1.7 * S.k), { ctx } = S;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 0.8; ctx.drawImage(tinted(m, tone[0]), o * 0.6, o);
  ctx.globalAlpha = 0.95; ctx.drawImage(tinted(m, tone[4]), 0, 0);
  if (fill) { ctx.globalAlpha = 1; const f = tinted(m, fill), x = f.getContext("2d"); x.globalCompositeOperation = "destination-in"; x.drawImage(m, o * 0.7, o); ctx.drawImage(f, 0, 0); }
  ctx.restore();
}

/* ---------- قراءة القناع: نقاط التثبيت، الوصلات، والسماكة الفعلية ---------- */
function raster(paint, box, N = 280) {
  const s = N / Math.max(box[2], box[3]), c = mk(box[2] * s, box[3] * s), x = c.getContext("2d", { willReadFrequently: true });
  x.setTransform(s, 0, 0, s, -box[0] * s, -box[1] * s); x.fillStyle = x.strokeStyle = "#000"; paint(x);
  const { data, width: w, height: h } = x.getImageData(0, 0, c.width, c.height), m = new Uint8Array(w * h);
  for (let i = 0; i < m.length; i++) m[i] = data[i * 4 + 3] > 110 ? 1 : 0;
  return { m, w, h, s, at: (i) => [box[0] + ((i % w) + 0.5) / s, box[1] + (Math.floor(i / w) + 0.5) / s] };
}
// أجزاء المعدن المنفصلة (نقاط الحروف، قلب حرف مفرغ، اسم داخل إطار) تُلحم بأقرب معدن بوصلة رفيعة
function bridges({ m, w, h, at }) {
  const id = new Int32Array(m.length), areas = [0], q = new Int32Array(m.length);
  for (let i = 0; i < m.length; i++) {
    if (!m[i] || id[i]) continue;
    const n = areas.length; let a = 0, b = 0; q[b++] = i; id[i] = n;
    while (a < b) { const p = q[a++], x = p % w; for (const [t, ok] of [[p - 1, x > 0], [p + 1, x < w - 1], [p - w, p >= w], [p + w, p < m.length - w]]) if (ok && m[t] && !id[t]) { id[t] = n; q[b++] = t; } }
    areas.push(b);
  }
  const big = areas.map((v, i) => [v, i]).filter(([v, i]) => i && v > 7).sort((a, b) => b[0] - a[0]);
  if (big.length < 2) return [];
  const joined = new Set([big[0][1]]), want = new Set(big.map((x) => x[1])), out = [], from = new Int32Array(m.length), dist = new Int32Array(m.length); let org = 0;
  while (joined.size < want.size && out.length < 40) {
    from.fill(-1); let a = 0, b = 0, hit = -1, best = Infinity, stop = Infinity;
    for (let i = 0; i < m.length; i++) if (joined.has(id[i])) { from[i] = i; dist[i] = 0; q[b++] = i; }
    while (a < b) {
      const p = q[a++], x = p % w; if (dist[p] > stop) break;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const t = p + dy * w + dx; if ((!dx && !dy) || x + dx < 0 || x + dx >= w || t < 0 || t >= m.length || from[t] >= 0) continue;
        if (want.has(id[t]) && !joined.has(id[t])) { // أقصر وصلة، والأقرب لمنتصف القطعة عند التعادل
          const o = from[p], ex = (o % w) - (t % w), ey = Math.floor(o / w) - Math.floor(t / w), cost = Math.hypot(ex, ey * 1.35) + Math.abs(Math.floor(t / w) - h / 2) * 0.05;
          if (cost < best) { best = cost; hit = t; org = o; } if (stop === Infinity) stop = dist[p] * 1.25 + 3; continue;
        }
        from[t] = from[p]; dist[t] = dist[p] + 1; q[b++] = t;
      }
    }
    if (hit < 0) break;
    out.push([at(org), at(hit)]); joined.add(id[hit]);
  }
  return out;
}
const bar = (c, [a, b], lw) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, e = 2.5; c.save(); c.lineCap = "round"; c.lineWidth = lw; c.beginPath(); c.moveTo(a[0] - ((b[0] - a[0]) / d) * e, a[1] - ((b[1] - a[1]) / d) * e); c.lineTo(b[0] + ((b[0] - a[0]) / d) * e, b[1] + ((b[1] - a[1]) / d) * e); c.stroke(); c.restore(); };
// بُعد كل نقطة عن حافة المعدن، ومنه السماكة الحقيقية وأماكن الأحجار
function depthMap({ m, w, h }) {
  const d = new Float32Array(m.length);
  for (let i = 0; i < m.length; i++) d[i] = m[i] ? 1e6 : 0;
  const go = (i, j, c) => { if (d[j] + c < d[i]) d[i] = d[j] + c; };
  for (let y = 1; y < h; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (d[i]) { go(i, i - 1, 1); go(i, i - w, 1); go(i, i - w - 1, 1.41); go(i, i - w + 1, 1.41); } }
  for (let y = h - 2; y >= 0; y--) for (let x = w - 2; x > 0; x--) { const i = y * w + x; if (d[i]) { go(i, i + 1, 1); go(i, i + w, 1); go(i, i + w + 1, 1.41); go(i, i + w - 1, 1.41); } }
  return d;
}
const ridge = (d, w) => { const out = []; for (let i = w + 1; i < d.length - w - 1; i++) if (d[i] > 0.9 && d[i] < 1e5 && d[i] >= d[i - 1] && d[i] >= d[i + 1] && d[i] >= d[i - w] && d[i] >= d[i + w]) out.push(i); return out; };

function scan(paint, box) {
  const { m, w, h, s } = raster(paint, box, 260), on = (i, j) => m[j * w + i];
  let l = w, r = -1, t = h, b = -1;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (on(i, j)) { if (i < l) l = i; if (i > r) r = i; if (j < t) t = j; if (j > b) b = j; }
  if (r < 0) return null;
  const at = (i, j) => [box[0] + i / s, box[1] + j / s], cut = l <= 0 || t <= 0 || r >= w - 1 || b >= h - 1;
  // أقرب نقطة معدن لطرف القطعة، مع تفضيل الأعلى
  const side = (dir, upTo) => {
    let best = null;
    for (let j = t; j <= t + (b - t) * upTo; j++) for (let n = 0; n <= (r - l) * 0.5; n++) {
      const i = dir < 0 ? l + n : r - n;
      if (on(i, j)) { const cost = n + (j - t) * 0.3; if (!best || cost < best.cost) best = { cost, i, j }; break; }
    }
    return best ? at(best.i, best.j) : at(dir < 0 ? l : r, (t + b) / 2);
  };
  const column = (dir, f = 0.5) => {
    let best = null; const mid = l + (r - l) * f;
    for (let i = Math.max(0, Math.round(mid - (r - l) * 0.15)); i <= Math.min(w - 1, mid + (r - l) * 0.15); i++) {
      for (let n = 0; n <= b - t; n++) { const j = dir < 0 ? t + n : b - n; if (on(i, j)) { const cost = n + Math.abs(i - mid) * 0.8; if (!best || cost < best.n) best = { n: cost, i, j }; break; } }
    }
    return best ? at(best.i, best.j) : at(mid, dir < 0 ? t : b);
  };
  return { box: [box[0] + l / s, box[1] + t / s, (r - l) / s, (b - t) / s], side, top: column(-1), topL: column(-1, 0.25), topR: column(-1, 0.75), bottom: column(1), cut };
}

/* ---------- السلاسل والخيوط والحلقات ---------- */
const bez = (a, c, b, n = 60) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]; });
const arc = (cx, cy, rx, ry, a0, a1, n = 90) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });
function walk(pts, step, fn) {
  let acc = 0, n = 0;
  for (let i = 1; i < pts.length; i++) {
    let [ax, ay] = pts[i - 1]; const [bx, by] = pts[i]; let len = Math.hypot(bx - ax, by - ay); const ang = Math.atan2(by - ay, bx - ax);
    while (acc + len >= step) { const go = step - acc; ax += Math.cos(ang) * go; ay += Math.sin(ang) * go; len -= go; acc = 0; fn(ax, ay, ang, n++); }
    acc += len;
  }
}
const CHAINS = { fine: [10, 2, 0.3], classic: [15, 3, 0.3], wide: [24, 5.4, 0.34], box: [25, 3.6, 0.3] };
function chain(c, pts, style = "classic", f = 1) {
  const [link, lw, fat] = CHAINS[style] || CHAINS.classic, L = link * f;
  c.lineWidth = lw * f; c.lineCap = "round";
  walk(pts, L * (style === "box" ? 0.8 : 0.72), (x, y, a, n) => {
    c.save(); c.translate(x, y); c.rotate(a); c.beginPath();
    if (n % 2) { c.moveTo(-L * 0.36, 0); c.lineTo(L * 0.36, 0); } else if (style === "box") c.roundRect(-L * 0.54, -L * 0.24, L * 1.08, L * 0.48, 2); else c.ellipse(0, 0, L * 0.52, L * fat, 0, 0, TAU);
    c.stroke(); c.restore();
  });
}
const shade = (hex, f) => "#" + [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16); return Math.round(f > 0 ? v + (255 - v) * f : v * (1 + f)).toString(16).padStart(2, "0"); }).join("");
// خيط قماشي: مجدول أو أملس
function cord(S, pts, link, lw = 13, dim = 0) {
  const { ctx } = S, col = dim ? shade(link.color, -dim) : link.color;
  ctx.save(); ctx.setTransform(S.k, 0, 0, S.k, S.tx, S.ty); ctx.lineCap = ctx.lineJoin = "round";
  const line = (w, st) => { ctx.lineWidth = w; ctx.strokeStyle = st; ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke(); };
  ctx.save(); ctx.shadowColor = S.dark ? "rgba(0,0,0,.6)" : "rgba(60,44,24,.4)"; ctx.shadowBlur = 14 * S.k; ctx.shadowOffsetY = 10 * S.k; line(lw, shade(col, -0.45)); ctx.restore();
  if (S.dark) { ctx.globalAlpha = 0.35; line(lw + 1.6, shade(col, 0.5)); ctx.globalAlpha = 1; line(lw, shade(col, -0.35)); }
  if (link.style === "braid") walk(pts, lw * 0.42, (x, y, a, n) => {
    const d = n % 2 ? 1 : -1; ctx.save(); ctx.translate(x, y); ctx.rotate(a + d * 0.62); ctx.fillStyle = shade(col, n % 2 ? 0.2 : 0.09); ctx.beginPath(); ctx.ellipse(0, d * lw * 0.1, lw * 0.52, lw * 0.21, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.16)"; ctx.beginPath(); ctx.ellipse(-lw * 0.06, d * lw * 0.1 - lw * 0.07, lw * 0.3, lw * 0.05, 0, 0, TAU); ctx.fill(); ctx.restore();
  });
  else { line(lw * 0.8, col); ctx.translate(0, -lw * 0.18); line(lw * 0.22, shade(col, 0.4)); }
  ctx.restore();
}
const ringAt = (c, x, y, r, lw) => { c.lineWidth = lw; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); };

/* ---------- الأحجار ---------- */
function stoneAt(ctx, x, y, r, col) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, col[0]); g.addColorStop(0.5, col[1]); g.addColorStop(1, col[2]);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.lineWidth = Math.max(0.5, r * 0.07); ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8 + 0.2, b = a + TAU / 8; ctx.moveTo(x + r * 0.5 * Math.cos(a), y + r * 0.5 * Math.sin(a)); ctx.lineTo(x + r * 0.5 * Math.cos(b), y + r * 0.5 * Math.sin(b)); ctx.lineTo(x + r * 0.96 * Math.cos((a + b) / 2), y + r * 0.96 * Math.sin((a + b) / 2)); }
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,.95)"; ctx.beginPath(); ctx.arc(x - r * 0.32, y - r * 0.36, r * 0.17, 0, TAU); ctx.fill();
}
function pathPoints(d, n, phase = 0) {
  const p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("d", d);
  const len = p.getTotalLength();
  return Array.from({ length: n }, (_, i) => { const q = p.getPointAtLength((len * ((i + phase) % n)) / n); return [q.x, q.y]; });
}
const pathLength = (d) => { const p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("d", d); return p.getTotalLength(); };


function pearlAt(ctx, x, y, r) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r); g.addColorStop(0, "#FFFFFF"); g.addColorStop(0.45, "#F6EFE6"); g.addColorStop(0.8, "#D9CBBE"); g.addColorStop(1, "#9B8A80");
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.beginPath(); ctx.ellipse(x - r * 0.34, y - r * 0.4, r * 0.2, r * 0.13, -0.6, 0, TAU); ctx.fill();
}
// حجر مقصوص على شكل الزخرفة نفسها
function gemAt(ctx, sym, x, y, size, col) {
  const s = (size * 0.74) / 100, p = new Path2D(sym.d);
  ctx.save(); ctx.translate(x - 50 * s, y - 50 * s); ctx.scale(s, s);
  const g = ctx.createRadialGradient(36, 30, 4, 50, 50, 62); g.addColorStop(0, col[0]); g.addColorStop(0.42, col[1]); g.addColorStop(1, col[2]);
  ctx.fillStyle = ctx.strokeStyle = g; if (sym.line) { ctx.lineWidth = sym.line; ctx.stroke(p); } else {
    ctx.fill(p); ctx.clip(p); ctx.strokeStyle = "rgba(255,255,255,.4)"; ctx.lineWidth = 1.8; ctx.beginPath();
    for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8 + 0.3; ctx.moveTo(50 + 17 * Math.cos(a), 46 + 17 * Math.sin(a)); ctx.lineTo(50 + 17 * Math.cos(a + TAU / 8), 46 + 17 * Math.sin(a + TAU / 8)); ctx.moveTo(50 + 17 * Math.cos(a), 46 + 17 * Math.sin(a)); ctx.lineTo(50 + 80 * Math.cos(a), 46 + 80 * Math.sin(a)); }
    ctx.stroke(); ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.beginPath(); ctx.ellipse(30, 26, 9, 5, -0.6, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

/* ---------- جسم القطعة: الاسم والإطار والزخارف ---------- */
const NO_SYM = new RegExp(SPLIT, "g");
const plain = (text) => text.replace(NO_SYM, " ").trim();
// أجزاء النص المستقلة: أسماء، أو حرفان، أو كلمتان
function parts(r) {
  if (r.kind === "names") { const n = r.names.map((x) => x.trim()).filter(Boolean); if (n.length && r.typed) return n; }
  const w = plain(r.text).split(/\s+/).filter(Boolean);
  return w.length ? w : [r.text];
}
function letters(r) {
  const w = parts(r);
  return (w.length > 1 ? [w[0], w[1]].map((x) => [...x][0]) : [...w[0]].slice(0, 2)).filter(Boolean);
}
// أسماء موزّعة بالتساوي حول دائرة. تُرسم كل كلمة على شريط ثم تُثنى، فتبقى الحروف العربية متصلة
function around(list, sepCh, css, R, band, start, fill = 1, grow = 0.4) {
  const rtl = hasArabic(list[0]), items = list.map((t) => measureLine(t, css)), sep = sepCh && SYM[sepCh];
  const asc = Math.max(...items.map((i) => i.asc)), desc = Math.max(...items.map((i) => i.desc)), one = list.length === 1;
  const gap = sep ? 30 : 60, sw = sep ? SYM_W[sepCh] : 0, total = items.reduce((s, i) => s + i.w, 0) + (one ? 160 : items.length * (gap * 2 + sw));
  const size = Math.min((TAU * R * 100) / total, ((band * 0.84) / (asc + desc)) * 100) * fill, k = size / 100, base = R - ((asc - desc) * k) / 2;
  // المسافة المتبقية تُوزَّع بين الأسماء
  const free = (TAU * R - items.reduce((s, i) => s + i.w * k, 0) - (one ? 0 : items.length * sw * k)) / items.length;
  const order = rtl ? items.map((_, i) => i).reverse() : items.map((_, i) => i), at = [], seps = [];
  let a = 0;
  for (const i of order) { const w = (items[i].w * k) / R; at.push([i, a + w / 2]); a += w; seps.push(a + free / 2 / R + (sw * k) / 2 / R); a += (free + (one ? 0 : sw * k)) / R; }
  const shift = start - at.find(([i]) => i === 0)[1];
  const q = 3, strips = items.map((it) => { const c = mk((it.w * k + 6) * q, ((asc + desc) * k + 8) * q), x = c.getContext("2d"); x.scale(q, q); paintText(x, { size, w: it.w * k, h: it.h * k, lines: [it] }, css, it.w * k / 2 + 3, asc * k + 4 - it.asc * k + (it.h * k) / 2, grow); return c; });
  const paint = (c, cx, cy) => {
    for (const [i, mid] of at) {
      const s = strips[i], w = s.width / q, h = s.height / q, n = Math.ceil(w / 1.6), dw = w / n;
      for (let j = 0; j < n; j++) { const ang = mid + shift + ((j + 0.5) * dw - w / 2) / R; c.save(); c.translate(cx, cy); c.rotate(ang); c.drawImage(s, j * dw * q, 0, dw * q, s.height, -dw / 2 - 0.35, -(base + asc * k + 4), dw + 0.7, h); c.restore(); }
    }
    if (sep && !one) for (const b of seps) { c.save(); c.translate(cx, cy); c.rotate(b + shift); symbol(c, sep, 0, -R, sw * k); c.restore(); }
  };
  return { paint, size, letter: (asc + desc) * k };
}

const plateLine = (r) => 2.6 + r.thick * 1.5;
function bodyOf(r, cx, cy, maxW, maxH, back) {
  const { shape, css } = r, grow = 0.4 + (r.thick - 1) * 1.1 + r.weight * 1.8, W = maxW * r.k, H = maxH * r.k, ts = r.tsize / 100;
  const out = { stones: [], gems: [], pearls: [], bezel: [], hits: [] }, text = back ? r.back || " " : r.text;
  const mode = r.stoneMode, frameStones = mode === "frame" || mode === "half";
  const inside = back ? [] : r.decor.filter((q) => ["before", "after"].includes(q.at)), outside = back ? [] : r.decor.filter((q) => !["before", "after"].includes(q.at));
  const lay = (t, w, h, lines = 3, max = 400) => { const L = layoutText(t, css, w, h, lines, max, r.lines, shape.id === "none" ? 3 : 16); if (ts < 1) { L.size *= ts; L.w *= ts; L.h *= ts; } return L; };
  let art, frame = null, inset = null, edge = null, box, region; // region: المساحة التي يجلس فيها النص

  // نص داخل مساحة، مع حجز مكان للزخارف قبل الاسم وبعده
  const fill = (t, bx, by, bw, bh, lines, max) => {
    const gp = shape.id === "none" ? 1 : 6, s0 = Math.min(bh * 0.62, bw * 0.24), sizes = inside.map((q) => s0 * q.s), need = (at) => inside.reduce((s, q, i) => s + (q.at === at ? sizes[i] + gp : 0), 0);
    const L = lay(t, Math.max(bw * 0.3, bw - need("before") - need("after")), bh, lines, max), tot = L.w + need("before") + need("after"), rtl = hasArabic(t);
    // "قبل" تعني بداية القراءة: يمين العربي ويسار اللاتيني
    const lead = rtl ? need("after") : need("before"), tx = bx - tot / 2 + lead + L.w / 2;
    let a = tx - L.w / 2, b = tx + L.w / 2;
    inside.forEach((q, i) => { const left = (q.at === "before") !== rtl, x = left ? (a -= sizes[i] / 2 + gp) : (b += sizes[i] / 2 + gp); if (left) a -= sizes[i] / 2; else b += sizes[i] / 2; put(q, x + q.x * bw, by + q.y * bh, sizes[i], true); });
    region = [bx - tot / 2, by - L.h / 2, tot, L.h]; out.letter = L.lines[0].h * L.size / 100;
    return (c, g = 0) => paintText(c, L, css, tx, by, grow + g);
  };
  const placed = [];
  const put = (q, x, y, size, inner) => { placed.push({ q, x, y, size, inner }); };
  const drawPlaced = (c, inner, g = 0) => { for (const p of placed) if (p.inner === inner) { if (p.q.sym.pearl) { c.beginPath(); c.arc(p.x, p.y - p.size * 0.26, p.size * 0.16 + g, 0, TAU); c.fill(); } else symbol(c, p.q.sym, p.x, p.y, p.size, p.q.gem ? 1.5 + g : g); } };

  if (shape.rect) {
    const v = !!shape.turn, ratio = r.ratio ? Math.min(1, Math.max(0.14, r.ratio)) : shape.rect[0];
    let bw = v ? Math.min(W, H * 1.1) : shape.rect[0] === 1 ? Math.min(W, H * 1.05) : W * 0.9, bh = bw * ratio; if (!v && bh > H * 1.1) { bh = H * 1.1; bw = bh / ratio; }
    const line = plateLine(r) * 2.2 * (frameStones ? 1.25 : 1), rad = Math.min(bw, bh) * shape.rect[1], pad = (shape.solid ? bh * (v ? 0.15 : 0.22) : line * 1.4) + (frameStones && shape.solid ? 8 : 0);
    const text_ = fill(text, 0, 0, bw - pad * (shape.solid ? 2.2 : 2.2) - 6, bh - pad * 1.7, shape.rect[0] > 0.6 ? 3 : r.lines || (bh / bw > 0.34 ? 2 : 1), 400);
    const turn = (c, fn) => { c.save(); c.translate(cx, cy); if (v) c.rotate(Math.PI / 2); fn(); c.restore(); };
    art = (c, g) => turn(c, () => text_(c, g)); out.turn = turn;
    frame = (c) => turn(c, () => { c.beginPath(); c.roundRect(-bw / 2, -bh / 2, bw, bh, rad); if (shape.solid) c.fill(); else { c.lineWidth = line; c.stroke(); } });
    inset = (c) => turn(c, () => { const i = 7; c.beginPath(); c.roundRect(-bw / 2 + i, -bh / 2 + i, bw - i * 2, bh - i * 2, Math.max(1, rad - i)); c.fill(); });
    const e = shape.solid ? 9 : 0, w2 = bw / 2 - e, h2 = bh / 2 - e, q = Math.max(0.5, rad - e);
    const d = `M${-w2 + q} ${-h2} H${w2 - q} A${q} ${q} 0 0 1 ${w2} ${-h2 + q} V${h2 - q} A${q} ${q} 0 0 1 ${w2 - q} ${h2} H${-w2 + q} A${q} ${q} 0 0 1 ${-w2} ${h2 - q} V${-h2 + q} A${q} ${q} 0 0 1 ${-w2 + q} ${-h2} Z`;
    edge = { d, map: ([x, y]) => (v ? [cx - y, cy + x] : [cx + x, cy + y]), R: shape.solid ? 4.6 : line * 0.36, scale: 1 };
    box = v ? [cx - bh / 2 - 12, cy - bw / 2 - 12, bh + 24, bw + 24] : [cx - bw / 2 - 12, cy - bh / 2 - 12, bw + 24, bh + 24]; out.upTo = 1; out.unit = Math.min(bw * 0.24, bh * 0.8); out.area = v ? [bh, bw] : [bw, bh];
  } else if (shape.kind === "family") {
    const R = Math.min(W * 0.4, H * 0.6), names = back ? [r.back || " "] : parts(r), band = R * (names.length > 5 ? 0.36 : 0.33), mid = R - band / 2, A = around(names, back ? "" : r.sep, css, mid, band, 0, ts, 0.3 + r.weight * 0.8);
    art = (c) => A.paint(c, cx, cy); out.letter = A.letter; out.crowd = A.letter;
    frame = (c) => { c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.arc(cx, cy, R - band, 0, TAU, true); c.fill(); };
    inset = (c) => { c.beginPath(); c.arc(cx, cy, R - 6, 0, TAU); c.arc(cx, cy, R - band + 6, 0, TAU, true); c.fill(); };
    edge = { d: "M50 0 A50 50 0 1 1 49.99 0 Z", map: ([x, y]) => [cx + ((x - 50) / 50) * (R - 6), cy + ((y - 50) / 50) * (R - 6)], R: 4, scale: (R - 6) / 50 };
    for (const q of inside) put(q, cx + q.x * R, cy + q.y * R, R * 0.5 * q.s, false);
    box = [cx - R - 12, cy - R - 12, R * 2 + 24, R * 2 + 24]; out.upTo = 0.4; out.unit = R * 0.5; out.area = [R * 2, R * 2]; region = null;
  } else if (shape.kind === "zodiac") {
    const R = Math.min(W * 0.4, H * 0.6), z = `'${ZODIAC_FONT.family}', sans-serif`, zs = R * 0.21, only = !r.typed && !r.demo, inner = R * 0.68;
    const text_ = back ? fill(text, cx, cy, R * 1.25, R * 0.62, 3) : only ? null : fill(text, cx, cy + inner * 0.52, inner * 1.2, inner * 0.42, 1);
    art = (c, g) => {
      if (!back) { c.save(); c.textAlign = "center"; c.textBaseline = "middle"; c.direction = "ltr"; c.lineJoin = "round"; c.font = `${zs}px ${z}`; c.lineWidth = 1.2;
        ZODIAC.forEach((s, i) => { c.save(); c.translate(cx, cy); c.rotate((i * TAU) / 12); c.translate(0, -(R + inner) / 2); c.fillText(s.ch + "\uFE0E", 0, 0); c.strokeText(s.ch + "\uFE0E", 0, 0); c.restore(); });
        c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, inner, 0, TAU); c.stroke();
        c.font = `${inner * (only ? 1.1 : 0.86)}px ${z}`; c.lineWidth = 3; const y = cy - (only ? 0 : inner * 0.2); c.fillText(r.sign.ch + "\uFE0E", cx, y); c.strokeText(r.sign.ch + "\uFE0E", cx, y); c.restore(); }
      text_?.(c, g);
    };
    frame = (c) => { c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.fill(); }; inset = (c) => { c.beginPath(); c.arc(cx, cy, R - 7, 0, TAU); c.fill(); };
    edge = { d: "M50 0 A50 50 0 1 1 49.99 0 Z", map: ([x, y]) => [cx + ((x - 50) / 50) * (R - 6), cy + ((y - 50) / 50) * (R - 6)], R: 4, scale: (R - 6) / 50 };
    box = [cx - R - 12, cy - R - 12, R * 2 + 24, R * 2 + 24]; out.upTo = 0.4; out.unit = R * 0.4; out.area = [R * 2, R * 2];
  } else if (shape.kind === "hearts") {
    const s = Math.min(W * 0.6, H * 1.02) / 100, dx = 33 * s, line = plateLine(r) * 1.25 * (frameStones ? 1.25 : 1), p = new Path2D(HEART), ps = parts(r), two = r.kind === "two" ? letters(r) : ps.length > 1 ? [ps[0], ps.slice(1).join(" ")] : ps, rtl = hasArabic(text);
    const at = (c, dir, w) => { c.save(); c.translate(cx + dir * dx - 50 * s, cy + dir * 7 * s - 48 * s); c.rotate(dir * 0.1); c.scale(s, s); c.lineWidth = w; c.lineJoin = "round"; c.stroke(p); c.restore(); };
    const pair = two.length > 1, L = two.map((t) => lay(t, (pair ? 48 : 96) * s, (pair ? 32 : 30) * s, 1));
    frame = (c) => { at(c, -1, line); c.globalCompositeOperation = "destination-out"; at(c, 1, line + 5); c.globalCompositeOperation = "source-over"; at(c, 1, line); if (!pair) { c.globalCompositeOperation = "destination-out"; paintText(c, L[0], css, cx, cy - 5 * s, grow + 7); c.globalCompositeOperation = "source-over"; } };
    art = (c, g = 0) => L.forEach((l, i) => { const dir = pair ? (i ? 1 : -1) * (rtl ? -1 : 1) : 0; paintText(c, l, css, cx + dir * (dx + 13 * s), cy + dir * 7 * s - 6 * s, grow + g); });
    edge = { d: HEART, map: ([x, y]) => { const a = 0.1; const X = x * s, Y = y * s; return [cx + dx - 50 * s + X * Math.cos(a) - Y * Math.sin(a), cy + 7 * s - 48 * s + X * Math.sin(a) + Y * Math.cos(a)]; }, R: line * s * 0.36, scale: s };
    out.letter = L[0].h; box = [cx - 100 * s, cy - 68 * s, 200 * s, 136 * s]; out.upTo = 0.5; out.unit = 40 * s; out.area = [160 * s, 100 * s]; region = [cx - dx, cy - 20 * s, dx * 2, 40 * s];
  } else if (shape.kind === "monogram") {
    const [a, b] = letters(r), rtl = hasArabic(a), s = H * 1.15, La = lay(a, s * 0.92, s * 0.86, 1), Lb = b && lay(b, s * 0.92, s * 0.86, 1);
    const off = b ? (rtl ? 1 : -1) * Math.min(s * 0.3, (La.w + Lb.w) * 0.15) : 0, dy = b ? s * 0.09 : 0;
    art = (c, g = 0) => {
      paintText(c, La, css, cx + off, cy - dy, grow + 1 + g);
      if (!b) return;
      // فراغ رفيع حول الحرف الثاني فيظهر مارًّا فوق الأول
      if (!g) { c.globalCompositeOperation = "destination-out"; paintText(c, Lb, css, cx - off, cy + dy, grow + 6); c.globalCompositeOperation = "source-over"; }
      paintText(c, Lb, css, cx - off, cy + dy, grow + 1 + g);
    };
    out.letter = La.h; box = [cx - s, cy - s * 0.75, s * 2, s * 1.5]; out.upTo = 0.75; out.unit = s * 0.36; out.area = [s, s * 0.8]; region = [cx - s * 0.4, cy - s * 0.4, s * 0.8, s * 0.8];
  } else if (shape.kind === "woven") {
    const ps = parts(r).slice(0, 4), n = ps.length, rowH = n > 1 ? (H * 1.25) / (n * 0.68 + 0.32) : H, L = ps.map((t) => lay(t, W * 0.86, rowH, 1)), step = rowH * 0.68, y0 = cy - (step * (n - 1)) / 2, rtl = hasArabic(ps[0]);
    art = (c, g = 0) => L.forEach((l, i) => { const x = cx + (n > 1 ? (i % 2 ? -1 : 1) * (rtl ? 1 : -1) * W * 0.05 : 0), y = y0 + i * step; if (i && !g) { c.globalCompositeOperation = "destination-out"; paintText(c, l, css, x, y, grow + 5); c.globalCompositeOperation = "source-over"; } paintText(c, l, css, x, y, grow + g); });
    out.letter = L[0].h; box = [cx - W * 0.6, cy - H * 0.95, W * 1.2, H * 1.9]; out.upTo = 0.8; out.unit = rowH * 0.5; out.area = [W * 0.9, H]; region = [cx - W * 0.45, cy - H * 0.6, W * 0.9, H * 1.2];
  } else if (shape.kind === "rays") {
    const t_ = fill(text, cx, cy + H * 0.12, W * 0.92, H * 0.95, r.lines || 1, H * 1.5), [x0, y0, w0, h0] = region, rx = w0 / 2 + 10, ry = h0 * 0.62 + 14, base = y0 + h0 * 0.62, n = 11, rays = [];
    for (let i = 0; i < n; i++) { const a = Math.PI * (1.07 + (0.86 * i) / (n - 1)), len = (i % 2 ? 0.2 : 0.36) * H + 12, p = [cx + rx * Math.cos(a), base + ry * Math.sin(a)]; rays.push([p, [p[0] + Math.cos(a) * len, p[1] + Math.sin(a) * len], i % 2]); }
    art = t_; frame = (c) => { c.lineWidth = 6; c.lineCap = "round"; c.beginPath(); c.ellipse(cx, base, rx, ry, 0, Math.PI * 1.02, Math.PI * 1.98); c.stroke(); for (const [p, q] of rays) { c.lineWidth = 4.4; c.beginPath(); c.moveTo(...p); c.lineTo(...q); c.stroke(); } for (const [, q, s] of rays) { c.beginPath(); c.arc(q[0], q[1], s ? 6 : 9, 0, TAU); c.fill(); } };
    if (frameStones) rays.forEach(([, q, s], i) => out.stones.push([q[0], q[1], s ? 5 : 7.5, i]));
    box = [cx - rx - H * 0.6, base - ry - H * 0.6, rx * 2 + H * 1.2, ry + H * 1.3]; out.upTo = 0.95; out.unit = H * 0.4; out.area = [rx * 2, ry * 2]; out.sideFrom = [[cx - rx, base - 2], [cx + rx, base - 2]];
  } else if (shape.d) {
    const line = plateLine(r) * (frameStones && !shape.solid ? 1.35 : 1), s = Math.min(W * 0.78, H * (shape.id === "infinity" ? 1.75 : /^oval/.test(shape.id) ? 1.5 : 1.2)) / 100;
    const [bx, by, bw, bh] = shape.box, ox = cx - 50 * s, oy = cy - 50 * s, p = new Path2D(shape.d), t_ = fill(text, ox + bx * s, oy + by * s, bw * s, bh * s, 3);
    const pen = (c, fn) => { c.save(); c.translate(ox, oy); c.scale(s, s); c.lineJoin = "round"; fn(); c.restore(); };
    art = t_; frame = (c) => { pen(c, () => { if (shape.solid) c.fill(p); else { c.lineWidth = line; c.stroke(p); } }); if (shape.over) { c.globalCompositeOperation = "destination-out"; t_(c, 7); c.globalCompositeOperation = "source-over"; } };
    inset = (c) => { pen(c, () => c.fill(p)); c.globalCompositeOperation = "destination-out"; pen(c, () => { c.lineWidth = 13 / s; c.stroke(p); }); c.globalCompositeOperation = "source-over"; };
    const e = shape.solid ? 0.93 : 1, first = shape.d.split(/(?=M)/).filter((x) => x.trim())[0];
    edge = { d: shape.id === "ornate" || shape.id === "double" ? shape.d.split(/(?=M)/).filter((x) => x.trim()).pop() : first, map: ([x, y]) => [ox + (50 + (x - 50) * e) * s, oy + (48 + (y - 48) * e) * s], R: shape.solid ? 4.2 : line * s * 0.36, scale: s * e };
    box = [ox - 10 * s, oy - 10 * s, 120 * s, 120 * s]; out.upTo = 0.4; out.unit = 26 * s; out.area = [96 * s, 92 * s]; out.framed = !shape.solid && !shape.over;
  } else {
    // الاسم نفسه هو القطعة، أو لوحة تتبع حدوده
    const contour = shape.kind === "contour", len = [...text].length, t_ = fill(text, cx, cy, W * (contour ? 0.92 : 1), H * (contour ? 0.86 : 1), len > 16 ? 2 : 1, H * 1.5), [x, y, w, h] = region;
    art = t_; if (contour) { frame = (c) => { t_(c, 13); drawPlaced(c, true, 12); }; inset = (c) => { t_(c, 8); drawPlaced(c, true, 7); }; }
    box = [x - 40, y - 40, w + 80, h + 80]; out.upTo = 1; out.bare = !contour; out.unit = h * 0.5; out.area = [w, h];
  }

  /* الزخارف الحرة: فوق، تحت، أو في المنتصف، مع الإزاحة التي اختارها الزبون */
  const [aw, ah] = out.area, core = outside.length ? scan((c) => { frame?.(c); art(c); }, box)?.box || box : box;
  for (const q of outside) {
    const size = out.unit * q.s, mx = core[0] + core[2] / 2;
    const at = q.at === "above" ? [mx, core[1] - size * 0.36] : q.at === "below" ? [mx, core[1] + core[3] + size * (q.sym.pearl ? 0.5 : 0.42)] : [cx, cy];
    put(q, at[0] + q.x * aw, at[1] + q.y * ah, size, q.at === "center" && !!shape.solid && shape.kind !== "family");
  }
  for (const p of placed) { const m = p.size; box = [Math.min(box[0], p.x - m), Math.min(box[1], p.y - m), 0, 0, Math.max(box[4] ?? box[0] + box[2], p.x + m), Math.max(box[5] ?? box[1] + box[3], p.y + m)]; box[2] = box[4] - box[0]; box[3] = box[5] - box[1]; }
  box = box.slice(0, 4);
  // الزخارف "قبل/بعد" على لوحة عمودية تدور معها
  const inArt = (c) => (out.turn ? out.turn(c, () => drawPlaced(c, true)) : drawPlaced(c, true));
  const full = (c, g) => { art(c, g); inArt(c); };

  const solid = !!shape.solid, cutting = solid && r.tech === "cut";
  const raw = (c) => {
    if (!frame) { full(c); drawPlaced(c, false); return; }
    frame(c);
    if (cutting) { c.globalCompositeOperation = "destination-out"; full(c); c.globalCompositeOperation = "source-over"; } else if (!solid) full(c);
    drawPlaced(c, false);
  };
  // نلحم الأجزاء المنفصلة، ونثبّت الاسم داخل الإطار من جهتيه
  const links = [], ras0 = raster(raw, box);
  if (shape.kind === "family") for (const p of placed) if (p.q.at === "center") { // تتدلّى من أعلى الدائرة
    const i = Math.floor((p.x - box[0]) * ras0.s), on = (j) => ras0.m[j * ras0.w + i]; let j = Math.floor((p.y - box[1]) * ras0.s); while (j > 0 && on(j)) j--; const a = j; while (j > 0 && !on(j)) j--; if (j > 0) links.push([[p.x, box[1] + (a + 1.5) / ras0.s], [p.x, box[1] + (j + 0.5) / ras0.s]]);
  }
  const ras = ras0;
  if (out.framed || (shape.rect && !solid)) {
    const t = scan(full, box); if (t) { const f = raster(frame, box); for (const dir of [-1, 1]) { const p = t.side(dir, 1), j = Math.floor((p[1] - box[1]) * f.s); let i = Math.floor((p[0] - box[0]) * f.s), n = 0; while (i > 0 && i < f.w - 1 && !f.m[j * f.w + i] && n < f.w) { i += dir; n++; } if (f.m[j * f.w + i] && n > 1) links.push([p, f.at(j * f.w + i)]); } }
  }
  const sealed = links.length ? raster((c) => { raw(c); links.forEach((l) => bar(c, l, 5)); }, box) : ras, joints = bridges(sealed), lw = Math.max(4.4, Math.min(8, 4 + r.thick * 1.4));
  out.paint = (c) => { raw(c); for (const l of links) bar(c, l, lw); for (const l of joints) bar(c, l, lw); };
  out.links = joints.length + links.length;
  if (solid && r.tech !== "cut") out.art = full; out.inset = inset; out.solid = solid;
  out.box = box;
  out.at = scan(out.paint, box) || { box, side: (d) => [cx + (d * box[2]) / 2, cy], top: [cx, box[1]], topL: [cx, box[1]], topR: [cx, box[1]], bottom: [cx, box[1] + box[3]] };
  if (out.sideFrom) out.at.side = (d) => out.sideFrom[d < 0 ? 0 : 1];

  /* الأحجار */
  const sizeK = [0, 0.8, 1, 1.25][r.stoneSize] || 1;
  if (frameStones && edge) {
    const len = pathLength(edge.d) * edge.scale, R = edge.R * (solid ? sizeK : Math.min(1, sizeK)), auto = Math.min(80, Math.max(10, Math.round(len / (R * 2.7)))), n = r.stoneCount ? Math.min(auto, Math.max(3, r.stoneCount)) : auto;
    let pts = pathPoints(edge.d, n).map(edge.map); const midY = out.at.box[1] + out.at.box[3] * 0.5;
    if (mode === "half") pts = pts.filter((p) => p[1] <= midY);
    if (shape.over) { const f = raster((c) => full(c, 5), box); pts = pts.filter(([x, y]) => !f.m[Math.floor((y - box[1]) * f.s) * f.w + Math.floor((x - box[0]) * f.s)]); }
    pts.forEach(([x, y], i) => out.stones.push([x, y, R, i]));
  }
  if (mode === "ends" && !solid) {
    const R = 9.5 * sizeK, a = out.at.side(-1, out.upTo), b = out.at.side(1, out.upTo), [mx, my] = out.at.bottom, n = r.stoneCount || 3;
    out.bezel = [[a[0] - R * 0.5, a[1], R], [b[0] + R * 0.5, b[1], R], [mx, my + R + 3, R]].slice(0, n === 1 ? 0 : n === 2 ? 2 : 3); if (n === 1) out.drop = [mx, my + R + 3, R]; if (n > 3) for (let i = 3; i < Math.min(n, 7); i++) out.bezel.push([mx, my + R + 3 + (i - 2) * (R * 2 + 8), R]);
    if (out.drop) out.bezel = [out.drop];
  }
  const f = raster(full, box, 420), d = depthMap(f), top = ridge(d, f.w), sorted = top.map((i) => d[i]).sort((a, b) => a - b);
  out.stroke = sorted.length ? (sorted[Math.floor(sorted.length * 0.4)] * 2) / f.s : 0;
  if (mode === "letters" && sorted.length) {
    const want = r.stoneCount || 12, max = 8 * sizeK, cand = top.map((i) => [i, d[i] / f.s]).filter(([, q]) => q > 2.6).sort((a, b) => b[1] - a[1]), got = [];
    for (const [i, q] of cand) { if (got.length >= want) break; const [x, y] = f.at(i), R = Math.min(max, q * 0.72); if (got.every((g) => Math.hypot(g[0] - x, g[1] - y) > (g[2] + R) * 1.7)) got.push([x, y, R, got.length]); }
    out.stones.push(...got); out.few = got.length < Math.min(want, 4);
  }
  // تطابق زخرفة مع حروف الاسم يفسد القراءة
  const letters_ = raster((c) => art(c), box);
  for (const p of placed) {
    let [x, y] = [p.x, p.y]; if (out.turn && p.inner) [x, y] = [cx - p.y, cy + p.x];
    if (p.q.sym.pearl) out.pearls.push([x, y, p.size * 0.3]); else if (p.q.gem) out.gems.push([p.q.sym, x, y, p.size]);
    out.hits.push([p.q, x, y, p.size * 0.5]);
    const m = raster((c) => symbol(c, p.q.sym, x, y, p.size), box); let over = 0, all = 0; for (let i = 0; i < m.m.length; i++) if (m.m[i]) { all++; if (letters_.m[i]) over++; }
    if (all && over / all > 0.12) out.overlap = true;
  }
  return out;
}
export const mmPer = (r, box) => r.mm / Math.max(box[2], box[3]);
// ملاحظات قابلية التصنيع. لا يُغيَّر الاسم أبدًا، فقط ننبّه
function inspect(r, B) {
  const f = mmPer(r, B.at.box), res = [], stroke = B.stroke * f, letter = (B.letter || 0) * f;
  if (r.typed || r.demo) {
    if ((!r.shape.solid || r.tech === "cut") && stroke && stroke < r.limits.minStroke) res.push("thin");
    if (letter && letter < r.limits.minLetter) res.push("small");
  }
  if (B.overlap) res.push("overlap");
  if (B.few) res.push("stones");
  if (r.kind === "names" && r.names.filter((n) => n.trim()).length > r.limits.maxNames) res.push("many");
  if (r.hand || r.shape.id === "custom" || r.piece.id === "special" || ["woven", "monogram"].includes(r.shape.kind)) res.push("review");
  return { warn: res, joints: B.links, w: Math.round(B.at.box[2] * f * 10) / 10, h: Math.round(B.at.box[3] * f * 10) / 10 };
}

/* ---------- الخلفيات ---------- */
function backdrop(ctx, W, H, b) {
  const g = ctx.createRadialGradient(W * 0.5, H * 0.38, 0, W * 0.5, H * 0.45, Math.hypot(W, H) * 0.6);
  g.addColorStop(0, b.c[0]); g.addColorStop(1, b.c[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), u = Math.max(W, H);
  ctx.save();
  if (b.id === "marble") {
    for (let i = 0; i < 9; i++) {
      let x = rnd() * W * 1.2 - W * 0.1, y = -u * 0.05; ctx.beginPath(); ctx.moveTo(x, y);
      while (y < H * 1.05) { const nx = x + (rnd() - 0.3) * u * 0.16, ny = y + u * (0.05 + rnd() * 0.1); ctx.quadraticCurveTo(x + (rnd() - 0.5) * u * 0.1, (y + ny) / 2, nx, ny); x = nx; y = ny; }
      ctx.strokeStyle = i % 3 ? "rgba(120,112,104,.16)" : "rgba(184,155,101,.28)"; ctx.lineWidth = u * (0.001 + rnd() * 0.004); ctx.shadowColor = "rgba(120,112,104,.35)"; ctx.shadowBlur = u * 0.012; ctx.stroke();
    }
  } else if (b.id === "silk") {
    ctx.translate(W / 2, H / 2); ctx.rotate(-0.5);
    for (let i = -3; i < 4; i++) { const y = i * u * 0.24 + rnd() * u * 0.08, f = ctx.createLinearGradient(0, y - u * 0.12, 0, y + u * 0.13); f.addColorStop(0, "rgba(255,255,255,0)"); f.addColorStop(0.45, "rgba(255,255,255,.55)"); f.addColorStop(0.66, "rgba(150,122,82,.13)"); f.addColorStop(1, "rgba(150,122,82,0)"); ctx.fillStyle = f; ctx.beginPath(); ctx.moveTo(-u, y - u * 0.12); ctx.bezierCurveTo(-u * 0.3, y - u * 0.2, u * 0.3, y, u, y - u * 0.12); ctx.lineTo(u, y + u * 0.13); ctx.bezierCurveTo(u * 0.3, y + u * 0.24, -u * 0.3, y + u * 0.04, -u, y + u * 0.13); ctx.fill(); }
  } else if (b.id === "stand" || b.id === "wrist" || b.id === "ringbox" || b.id === "white") { /* خلفية هادئة */
  } else {
    // طيات مخمل خفيفة
    ctx.globalCompositeOperation = "soft-light";
    for (let i = 0; i < 6; i++) { const x = rnd() * W, f = ctx.createLinearGradient(x - u * 0.12, 0, x + u * 0.12, u * 0.08); f.addColorStop(0, "rgba(255,255,255,0)"); f.addColorStop(0.5, "rgba(255,255,255,.17)"); f.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = f; ctx.fillRect(0, 0, W, H); }
  }
  ctx.restore();
}


/* ---------- مشاهد العرض: رسومات توضيحية ---------- */
function scene(S, id, base) {
  const { ctx } = S; ctx.save(); ctx.setTransform(S.k, 0, 0, S.k, S.tx, S.ty);
  const g = (x0, y0, x1, y1, stops) => { const q = ctx.createLinearGradient(x0, y0, x1, y1); stops.forEach(([p, c]) => q.addColorStop(p, c)); return q; };
  if (id === "stand") {
    ctx.shadowColor = "rgba(60,40,20,.45)"; ctx.shadowBlur = 40 * S.k; ctx.shadowOffsetY = 16 * S.k;
    ctx.fillStyle = g(180, 0, 820, 0, [[0, "#1d1815"], [0.3, "#4a3f39"], [0.52, "#3a312c"], [1, "#15110f"]]); ctx.beginPath();
    ctx.moveTo(372, -40); ctx.bezierCurveTo(392, 130, 372, 220, 250, 280); ctx.bezierCurveTo(130, 335, 110, 470, 150, 640); ctx.bezierCurveTo(180, 790, 300, 890, 500, 900); ctx.bezierCurveTo(700, 890, 820, 790, 850, 640); ctx.bezierCurveTo(890, 470, 870, 335, 750, 280); ctx.bezierCurveTo(628, 220, 608, 130, 628, -40); ctx.bezierCurveTo(580, -70, 420, -70, 372, -40); ctx.fill();
    ctx.shadowColor = "transparent"; ctx.fillStyle = "rgba(255,255,255,.07)"; ctx.beginPath(); ctx.ellipse(500, -44, 128, 26, 0, 0, TAU); ctx.fill();
  } else if (id === "wrist") {
    ctx.shadowColor = "rgba(90,60,30,.35)"; ctx.shadowBlur = 36 * S.k; ctx.shadowOffsetX = 12 * S.k;
    ctx.fillStyle = g(130, 0, 870, 0, [[0, "#b98d6d"], [0.16, "#d9b092"], [0.45, "#ecccb2"], [0.75, "#dcb497"], [1, "#a97c5d"]]); ctx.beginPath();
    ctx.moveTo(196, -700); ctx.bezierCurveTo(140, 60, 120, 300, 123, 470); ctx.bezierCurveTo(125, 760, 60, 960, 0, 1600); ctx.lineTo(1000, 1600); ctx.bezierCurveTo(940, 960, 875, 760, 877, 470); ctx.bezierCurveTo(880, 300, 860, 60, 804, -700); ctx.closePath(); ctx.fill();
  } else if (id === "ringbox") {
    ctx.shadowColor = "rgba(60,30,20,.5)"; ctx.shadowBlur = 44 * S.k; ctx.shadowOffsetY = 20 * S.k;
    ctx.fillStyle = g(180, 260, 820, 900, [[0, "#5b1a26"], [1, "#2d0a11"]]); ctx.beginPath(); ctx.roundRect(170, 270, 660, 590, 34); ctx.fill(); ctx.shadowColor = "transparent";
    ctx.strokeStyle = "#C9A35B"; ctx.lineWidth = 5; ctx.beginPath(); ctx.roundRect(186, 286, 628, 558, 24); ctx.stroke();
    ctx.fillStyle = g(0, 310, 0, 830, [[0, "#8e2a38"], [0.5, "#6d1c29"], [1, "#4a111b"]]); ctx.beginPath(); ctx.roundRect(206, 306, 588, 518, 16); ctx.fill();
    ctx.fillStyle = "rgba(20,3,7,.55)"; ctx.beginPath(); ctx.ellipse(500, 505, 262, 34, 0, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

/* ---------- المشهد الكامل ---------- */
const CFG = {
  necklace: [500, 600, 600, 210, 1.85], bracelet: [500, 640, 480, 150, 1.45], cord: [500, 640, 440, 150, 1.4], anklet: [500, 620, 430, 125, 1.45],
  ring: [500, 640, 350, 170, 1.3], keychain: [500, 640, 560, 270, 1.4], pendant: [500, 540, 640, 330, 1.45], watch: [500, 500, 430, 210, 1.35], brooch: [500, 510, 640, 310, 1.45],
};
export function drawDesign(canvas, r, { zoom = 1, pan = [0, 0], bg = true, fit = 0.94, lift = 0, back = false } = {}) {
  const ctx = canvas.getContext("2d"), W = canvas.width, H = canvas.height, kind = r.base, view = back && !!r.back;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
  if (bg) backdrop(ctx, W, H, r.backdrop);
  const tall = !!r.shape.turn, high = !!(r.shape.d || tall || r.shape.rect?.[0] === 1 || ["monogram", "family", "zodiac", "hearts", "woven"].includes(r.shape.kind)), C = CFG[kind] || CFG.pendant;
  const k = Math.min(W / 1000, H / 800) * fit * zoom * (kind === "ring" ? 1.4 : 1), tx = W / 2 + pan[0] - 500 * k, ty = H / 2 + pan[1] - 500 * k - lift * H;
  const S = { ctx, W, H, k, tx, ty, dark: !!r.backdrop.dark }, sc = bg && r.backdrop.scene ? r.backdrop.id : "";
  if (sc) scene(S, sc, kind);
  const top = (0 - ty) / k - 20, left = (0 - tx) / k - 20, right = (W - tx) / k + 20;
  const tone = r.tone, ct = r.chainTone || tone, set = r.setting?.id, depth = 2 + r.thick * 3.2, style = r.link?.style || "classic", heavy = style === "wide" || style === "box";
  const B = bodyOf(r, C[0], C[1] + (tall && kind === "necklace" ? 20 : 0), C[2], high ? C[3] * C[4] : C[3], false), info = inspect(r, B);
  const [bx, by, bw, bh] = B.at.box, extra = []; // extra: حلقات تُلحم بالقطعة نفسها
  const ends = B.bezel.length > 1 && !B.drop ? B.bezel.slice(0, 2).map(([x, y, R], i) => [x + (i ? 1 : -1) * (R + 2), y]) : null;
  const sideL = ends?.[0] || B.at.side(-1, B.upTo), sideR = ends?.[1] || B.at.side(1, B.upTo);
  let aL = sideL, aR = sideR;
  const loopSides = (gap, R) => { aL = [Math.min(bx + 6, sideL[0]) - gap, sideL[1]]; aR = [Math.max(bx + bw - 6, sideR[0]) + gap, sideR[1]]; if (Math.abs(aL[0] - sideL[0]) > R + 3) extra.push(["bar", aL, sideL], ["bar", aR, sideR]); extra.push([aL[0], aL[1], R, 5], [aR[0], aR[1], R, 5]); aL = [aL[0] - R, aL[1]]; aR = [aR[0] + R, aR[1]]; };

  if (kind === "ring") {
    // خاتم: حلقة تُرى من الأمام، والاسم مكان واجهتها
    const cx = 500, cy = 470, rx = 235, ry = 118, bandH = 46, fy = by + bh / 2;
    const band = (a0, a1, h0, h1) => (c) => { const n = 60; c.beginPath(); for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; c.lineTo(cx + rx * Math.cos(a), cy + ry * Math.sin(a)); } for (let i = n; i >= 0; i--) { const a = a0 + ((a1 - a0) * i) / n; c.lineTo(cx + rx * Math.cos(a), cy + ry * Math.sin(a) + h0 + ((h1 - h0) * i) / n); } c.closePath(); c.fill(); };
    metal(S, band(Math.PI, TAU, bandH, bandH), { tone, depth: 2, box: [265, 350, 470, 150], dim: 0.38 });
    const shoulder = (dir) => (c) => {
      const p = dir < 0 ? sideL : sideR, ex = cx + dir * rx, x1 = Math.abs(p[0] - cx) < rx - 6 ? p[0] - dir * 8 : ex - dir * 12, y1 = Math.min(Math.max(p[1], fy - bh * 0.3), fy + bh * 0.3);
      c.beginPath(); c.moveTo(ex, cy); c.bezierCurveTo(ex, cy + ry * 0.62, x1 + dir * 60, y1 - 22, x1, y1 - 9); c.lineTo(x1, y1 + 11); c.bezierCurveTo(x1 + dir * 66, y1 + 16, ex, cy + ry * 0.62 + bandH, ex, cy + bandH); c.closePath(); c.fill();
    };
    metal(S, (c) => { shoulder(-1)(c); shoulder(1)(c); }, { tone, depth: 3, box: [265, 470, 470, 200] });
  } else if (kind === "bracelet" || kind === "anklet" || kind === "cord") {
    const ank = kind === "anklet", isCord = kind === "cord", cx = 500, cy = ank ? 440 : 450, rx = ank ? 405 : 370, ry = ank ? 128 : 165;
    if (set === "sides") loopSides(13, 12);
    else if (set === "hidden") { aL = [aL[0] + 14, aL[1]]; aR = [aR[0] - 14, aR[1]]; }
    const back_ = arc(cx, cy, rx, ry, Math.PI * 0.995, Math.PI * 2.005);
    const front = (dir, a) => { const e = [cx + dir * rx, cy], n = 60, y = cy + ry * 0.98; return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t, c1 = [e[0], cy + ry * 0.62], c2 = [a[0] + dir * Math.max(30, Math.abs(e[0] - a[0]) * 0.5), Math.max(a[1] - 14, y - 30)]; return [u ** 3 * e[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t ** 3 * a[0], u ** 3 * e[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t ** 3 * a[1]]; }); };
    if (isCord) {
      if (!sc) {
        cord(S, back_, r.link, 11, 0.3);
        if (r.adjust) { cord(S, bez([cx - 16, cy - ry + 4], [cx - 40, cy - ry + 46], [cx - 26, cy - ry + 86]), r.link, 8, 0.15); cord(S, bez([cx + 16, cy - ry + 4], [cx + 44, cy - ry + 40], [cx + 34, cy - ry + 98]), r.link, 8, 0.15); cord(S, [[cx - 34, cy - ry + 1], [cx + 34, cy - ry + 1]], r.link, 24, 0.1); metal(S, (c) => { for (const [x, y] of [[cx - 26, cy - ry + 92], [cx + 34, cy - ry + 104]]) { c.beginPath(); c.arc(x, y, 7, 0, TAU); c.fill(); } }, { tone, depth: 1.5, box: [cx - 40, cy - ry + 80, 90, 40] }); }
        else metal(S, (c) => { c.beginPath(); c.roundRect(cx - 62, cy - ry - 10, 22, 22, 4); c.roundRect(cx + 40, cy - ry - 10, 22, 22, 4); c.fill(); ringAt(c, cx, cy - ry + 1, 15, 5); c.lineWidth = 5; c.beginPath(); c.moveTo(cx - 40, cy - ry + 1); c.lineTo(cx - 15, cy - ry + 1); c.moveTo(cx + 15, cy - ry + 1); c.lineTo(cx + 40, cy - ry + 1); c.stroke(); }, { tone, depth: 2, box: [cx - 62, cy - ry - 14, 124, 30] });
      }
      // الخيط يمر داخل الحلقة وينتهي بلفّة مشدودة
      for (const [dir, a] of [[-1, aL], [1, aR]]) { const inn = set === "sides" ? a[0] - dir * 12 : a[0] - dir * 4, P = front(dir, [inn, a[1]]); cord(S, P, r.link, 12); const q = P[Math.round(0.9 * 60)], e = P[60]; cord(S, [q, [q[0] + (e[0] - q[0]) * 0.45, q[1] + (e[1] - q[1]) * 0.45]], r.link, 17); }
    } else {
      if (!sc) metal(S, (c) => { chain(c, back_, style, 0.95); ringAt(c, cx, cy - ry, 11, 4); chain(c, bez([cx + 12, cy - ry], [cx + 40, cy - ry + 4], [cx + 52, cy - ry + 34]), "classic", 0.86); c.beginPath(); c.arc(cx + 53, cy - ry + 41, 6, 0, TAU); c.fill(); }, { tone: ct, depth: 1.5, box: [cx - rx, cy - ry, rx * 2, ry], dim: 0.3 });
      const L = front(-1, aL), R = front(1, aR);
      metal(S, (c) => {
        chain(c, L, style, 1.06); chain(c, R, style, 1.06);
        if (ank) for (const p of [L, R]) for (const f of [0.3, 0.52, 0.74]) { const [x, y] = p[Math.round(f * 60)]; chain(c, [[x, y + 4], [x, y + 24]], "fine", 1); c.beginPath(); c.arc(x, y + 32, 7.5, 0, TAU); c.fill(); }
      }, { tone: ct, depth: heavy ? 3.4 : 2.5, box: [cx - rx, cy, rx * 2, ry + 60] });
    }
  } else if (kind === "necklace") {
    const spread = sc === "stand" ? 150 : Math.max(210, 420 - ((r.length || 45) - 40) * 8);
    if (set === "bail") {
      const [x, y] = B.at.top, R = heavy ? 22 : 17; extra.push([x, y - 9, 11, 5]);
      const c0 = [x, y - 9 - 11 - R + 5]; extra.push([c0[0], c0[1], R, 6, 0.62]); aL = aR = [c0[0], c0[1] - R + 7];
    } else if (set === "twin") {
      const p = B.at.topL, q = B.at.topR; extra.push([p[0], p[1] - 9, 12, 5], [q[0], q[1] - 9, 12, 5]); aL = [p[0] - 5, p[1] - 19]; aR = [q[0] + 5, q[1] - 19];
    } else if (set === "sides") {
      aL = [sideL[0] - 7, sideL[1] - 7]; aR = [sideR[0] + 7, sideR[1] - 7]; extra.push([aL[0], aL[1], 12, 5], [aR[0], aR[1], 12, 5]); aL = [aL[0] - 8, aL[1] - 9]; aR = [aR[0] + 8, aR[1] - 9];
    } else if (set === "hidden") { aL = tall ? [494, by + 10] : [sideL[0] + 16, sideL[1] + 6]; aR = tall ? [506, by + 10] : [sideR[0] - 16, sideR[1] + 6]; }
    const rise = (dir, a) => { const e = sc === "stand" ? [500 + dir * 122, 60] : [500 + dir * spread, Math.min(top, a[1] - 300)], c = sc === "stand" ? [500 + dir * 118, 270] : [a[0] + dir * Math.abs(e[0] - a[0]) * 0.72, a[1] + (e[1] - a[1]) * 0.36]; return bez(a, c, e, 90); };
    metal(S, (c) => { chain(c, rise(-1, aL), style); chain(c, rise(1, aR), style); }, { tone: ct, depth: heavy ? 3.4 : 2.5, box: [left, top, right - left, by - top] });
  } else if (kind === "keychain") {
    const [x, y] = B.at.top, cy = Math.min(230, y - 230); extra.push([x, y - 11, 14, 6]);
    metal(S, (c) => { ringAt(c, x, cy, 92, 9); ringAt(c, x + 3, cy + 5, 79, 7); c.lineWidth = 7; c.beginPath(); c.arc(x, cy, 86, 0.4, 0.75); c.stroke(); chain(c, [[x, cy + 88], [x, y - 20]], "classic", 2.2); }, { tone, depth: 5, box: [x - 95, cy - 95, 190, y - cy + 80] });
  } else if (kind === "watch") {
    // سوار الساعة بعرضه الحقيقي نسبةً لعرض القطعة
    const sw = Math.min(620, (r.length || 22) / mmPer(r, B.at.box)), x0 = 500 - sw / 2, cy = by + bh / 2;
    ctx.save(); ctx.setTransform(k, 0, 0, k, tx, ty); ctx.shadowColor = "rgba(0,0,0,.45)"; ctx.shadowBlur = 34 * k; ctx.shadowOffsetX = 8 * k;
    const g = ctx.createLinearGradient(x0, 0, x0 + sw, 0); [[0, "#17181b"], [0.12, "#3a3c42"], [0.5, "#2a2c31"], [0.9, "#1d1e22"], [1, "#0d0e10"]].forEach(([p, c]) => g.addColorStop(p, c));
    const t0 = (0 - ty) / k - 60, t1 = (H - ty) / k + 60; ctx.fillStyle = g; ctx.fillRect(x0, t0, sw, t1 - t0); ctx.shadowColor = "transparent";
    ctx.strokeStyle = "rgba(255,255,255,.16)"; ctx.lineWidth = 2; ctx.strokeRect(x0, t0, sw, t1 - t0);
    ctx.fillStyle = "#08090a"; for (let y = cy - 1500; y < cy + 1500; y += 150) if (Math.abs(y - cy) > bh / 2 + 22) { ctx.beginPath(); ctx.ellipse(500, y, sw * 0.05 + 4, sw * 0.035 + 4, 0, 0, TAU); ctx.fill(); }
    ctx.restore();
    if (set === "slide") metal(S, (c) => { c.beginPath(); c.roundRect(x0 - 9, cy - 11, sw + 18, 22, 8); c.fill(); }, { tone, depth: 4, box: [x0 - 9, cy - 11, sw + 18, 22], dim: 0.45 });
  } else if (kind === "brooch") {
    const y = by + bh * 0.42; metal(S, (c) => { c.lineWidth = 5; c.lineCap = "round"; c.beginPath(); c.moveTo(bx - 34, y + 5); c.lineTo(bx + bw + 30, y - 4); c.stroke(); c.beginPath(); c.arc(bx + bw + 30, y - 4, 10, 0, TAU); c.fill(); }, { tone, depth: 2, box: [bx - 40, y - 12, bw + 80, 24], dim: 0.15 });
  } else if (set === "bail") { const [x, y] = B.at.top; extra.push([x, y - 11, 13, 6], [x, y - 46, 27, 9, 0.6]); } else if (set === "twin") { for (const [x, y] of [B.at.topL, B.at.topR]) extra.push([x, y - 11, 15, 6]); } else if (set === "sides") extra.push([sideL[0] - 9, sideL[1] - 9, 15, 6], [sideR[0] + 9, sideR[1] - 9, 15, 6]);

  // القطعة نفسها فوق السلسلة. الوجه الخلفي هو نفس اللوحة مقلوبة
  const flip = (fn) => (view ? (c) => { c.save(); c.translate(1000, 0); c.scale(-1, 1); fn(c); c.restore(); } : fn);
  metal(S, (c) => {
    flip(B.paint)(c);
    for (const e of extra) { if (e[0] === "bar") bar(c, [e[1], e[2]], 6); else { const [x, y, R, lw, sx = 1] = e; c.lineWidth = lw; c.beginPath(); c.ellipse(x, y, R * sx, R, 0, 0, TAU); c.stroke(); } }
    for (const [x, y, R] of B.bezel) { c.beginPath(); c.arc(x, y, R + 4, 0, TAU); c.fill(); }
  }, { tone, depth, box: [bx, by, bw, bh] });

  if (view) engrave(S, bodyOf({ ...r, decor: [], stoneMode: "", tsize: 100, lines: 0, tech: "engraved" }, C[0], C[1] + (tall && kind === "necklace" ? 20 : 0), C[2], high ? C[3] * C[4] : C[3], true).art, tone);
  else {
    if (B.art && r.tech === "raised") {
      if (r.enamel && B.inset) { // مينا ملوّنة داخل حدود اللوحة
        const e = tinted(layerOf(S, B.inset), r.enamel.c), x = e.getContext("2d"), g = x.createLinearGradient(0, by * k + ty, bw * k * 0.4, (by + bh) * k + ty); x.globalCompositeOperation = "source-atop"; [[0, 0.34], [0.3, 0.05], [0.55, 0], [1, 0.12]].forEach(([p, a]) => g.addColorStop(p, `rgba(255,255,255,${a})`)); x.fillStyle = g; x.fillRect(0, 0, W, H);
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(tinted(e, tone[4]), 0, -Math.max(1, 1.4 * k)); ctx.drawImage(e, 0, 0); ctx.restore();
      }
      metal(S, B.art, { tone: r.enamel ? tone : [tone[0], tone[0], tone[1], tone[2], tone[4]], depth: 4.5, box: [bx, by, bw, bh], shadow: 0.3 });
    } else if (B.art) engrave(S, B.art, tone, r.enamel?.c);
    ctx.save(); ctx.setTransform(k, 0, 0, k, tx, ty);
    const col = (i) => (r.stone.id === "mix" ? MIX[i % MIX.length] : r.stone.c);
    B.stones.forEach(([x, y, R, i]) => stoneAt(ctx, x, y, R, col(i || 0))); B.bezel.forEach(([x, y, R], i) => stoneAt(ctx, x, y, R, col(i)));
    B.gems.forEach(([s, x, y, z], i) => gemAt(ctx, s, x, y, z, col(i))); B.pearls.forEach((p) => pearlAt(ctx, ...p));
    ctx.restore();
  }
  return { bounds: B.at.box, info, hits: B.hits.map(([q, x, y, R]) => [r.decor.indexOf(q), x * k + tx, y * k + ty, Math.max(18, R * k)]), px: [B.area[0] * k, B.area[1] * k] };
}

// صورة جاهزة للتحميل أو الإرسال، مع شعار مشهد وملاحظة المعاينة
export async function exportDesign(r, { size = 1600, note = "", type = "image/jpeg", quality = 0.9, logo = true, back = false } = {}) {
  const c = mk(size, size);
  drawDesign(c, r, { fit: 0.92, lift: logo ? 0.035 : 0, back });
  if (logo) {
    const x = c.getContext("2d"); x.setTransform(1, 0, 0, 1, 0, 0);
    const img = await new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = "/brand/logo.png"; });
    const h = size * 0.095;
    if (img) {
      const w = (h * img.width) / img.height, l = mk(w, h), q = l.getContext("2d");
      q.drawImage(img, 0, 0, l.width, l.height);
      if (!inkLight(r)) { q.globalCompositeOperation = "source-in"; q.fillStyle = "#6E4F1C"; q.fillRect(0, 0, l.width, l.height); } // الذهبي يضيع على الفاتح
      x.drawImage(l, size / 2 - w / 2, size * 0.852);
    }
    x.font = `${Math.round(size * 0.0145)}px 'IBM Plex Sans Arabic', 'Manrope', sans-serif`; x.textAlign = "center"; x.direction = hasArabic(note) ? "rtl" : "ltr"; x.fillStyle = inkLight(r) ? "rgba(255,255,255,.62)" : "rgba(40,32,24,.66)";
    x.fillText(note, size / 2, size * 0.978);
  }
  return c.toDataURL(type, quality);
}

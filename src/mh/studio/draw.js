// محرك معاينة الاستوديو: يرسم القطعة على canvas من بيانات التصميم فقط.
// نفس الدالة ترسم المعاينة الكبيرة، بطاقات الاختيار، المقارنة، والصورة المحمّلة.
// كل الإحداثيات داخل مسرح افتراضي 1000×800 ثم تُضرب بالمقياس، فتبقى الحواف حادة عند التكبير.
import { hasArabic, SYMBOLS } from "./catalog";

const TAU = Math.PI * 2;
const mk = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const SYMBOL_PATH = {
  "♥": "M50 88 C20 67 8 51 8 33 C8 18 19 10 30 10 C39 10 46 15 50 24 C54 15 61 10 70 10 C81 10 92 18 92 33 C92 51 80 67 50 88 Z",
  "★": "M50 6 L62.5 36 L95 39 L70 60 L78 92 L50 75 L22 92 L30 60 L5 39 L37.5 36 Z",
  "∞": "M50 50 C41 35 33 28 23 28 C11 28 4 38 4 50 C4 62 11 72 23 72 C33 72 41 65 50 50 C59 35 67 28 77 28 C89 28 96 38 96 50 C96 62 89 72 77 72 C67 72 59 65 50 50 Z",
};
let measureCtx;
const mctx = () => (measureCtx ||= mk(8, 8).getContext("2d"));

/* ---------- النص ---------- */
const splitRuns = (line) => line.split(/([♥★∞])/).map((s) => s.trim()).filter(Boolean).map((s) => ({ s, sym: SYMBOLS.includes(s) }));

// قياس سطر على حجم 100: كل مقطع بعرضه، والرموز تُرسم كأشكال معدنية لا كأحرف
function measureLine(line, css) {
  const c = mctx(), rtl = hasArabic(line);
  c.font = `100px ${css}`; c.direction = rtl ? "rtl" : "ltr"; c.textAlign = "left"; c.textBaseline = "alphabetic";
  let runs = splitRuns(line);
  if (rtl) runs = runs.reverse();
  let x = 0, asc = 0, desc = 0, min = Infinity, max = -Infinity;
  const out = runs.map((r, i) => {
    if (i) x += 16;
    if (r.sym) {
      const w = r.s === "∞" ? 84 : 58, o = { ...r, x, w };
      asc = Math.max(asc, 62); min = Math.min(min, x); max = Math.max(max, x + w); x += w;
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
export function layoutText(text, css, boxW, boxH, maxLines = 3, maxSize = 400) {
  const words = text.replace(/([♥★∞])/g, " $1 ").trim().split(/\s+/).slice(0, 12);
  let best = null;
  for (let n = 1; n <= Math.min(maxLines, words.length); n++) {
    for (const lines of wraps(words, n)) {
      const m = lines.map((l) => measureLine(l, css)), gap = 14 * (n - 1);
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
        const s = (r.w * k) / 100;
        c.save(); c.translate(x0 + r.x * k, base - (r.s === "∞" ? 34 : 60) * k - (r.s === "∞" ? r.w * k * 0.3 : 0)); c.scale(s, s);
        const p = new Path2D(SYMBOL_PATH[r.s]);
        if (r.s === "∞") { c.lineWidth = 12 + (grow / s) * 2; c.stroke(p); } else { c.fill(p); if (grow) { c.lineWidth = (grow / s) * 2; c.stroke(p); } }
        c.restore();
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
    ctx.save(); ctx.shadowColor = S.dark ? "rgba(0,0,0,.65)" : "rgba(60,44,24,.42)"; ctx.shadowBlur = 20 * k; ctx.shadowOffsetX = 5 * k; ctx.shadowOffsetY = 15 * k + D;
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

// يقرأ القناع فعليًا ليعرف أين ينتهي الحرف، فتُلحم الحلقة بالمعدن لا بالفراغ
function scan(paint, box) {
  const N = 260, s = N / Math.max(box[2], box[3]), c = mk(box[2] * s, box[3] * s), x = c.getContext("2d", { willReadFrequently: true });
  x.setTransform(s, 0, 0, s, -box[0] * s, -box[1] * s); x.fillStyle = x.strokeStyle = "#000"; paint(x);
  const { data, width: w, height: h } = x.getImageData(0, 0, c.width, c.height);
  const on = (i, j) => data[(j * w + i) * 4 + 3] > 120;
  let l = w, r = -1, t = h, b = -1;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (on(i, j)) { if (i < l) l = i; if (i > r) r = i; if (j < t) t = j; if (j > b) b = j; }
  if (r < 0) return null;
  const at = (i, j) => [box[0] + i / s, box[1] + j / s];
  // أقرب نقطة معدن لطرف القطعة، مع تفضيل الأعلى
  const side = (dir, upTo) => {
    let best = null;
    for (let j = t; j <= t + (b - t) * upTo; j++) for (let n = 0; n <= (r - l) * 0.5; n++) {
      const i = dir < 0 ? l + n : r - n;
      if (on(i, j)) { const cost = n + (j - t) * 0.12; if (!best || cost < best.cost) best = { cost, i, j }; break; }
    }
    return best ? at(best.i, best.j) : at(dir < 0 ? l : r, (t + b) / 2);
  };
  const mid = (l + r) / 2;
  const column = (dir) => {
    let best = null;
    for (let i = Math.max(0, Math.round(mid - (r - l) * 0.07)); i <= Math.min(w - 1, mid + (r - l) * 0.07); i++) {
      for (let n = 0; n <= b - t; n++) { const j = dir < 0 ? t + n : b - n; if (on(i, j)) { if (!best || n < best.n) best = { n, i, j }; break; } }
    }
    return best ? at(best.i, best.j) : at(mid, dir < 0 ? t : b);
  };
  return { box: [box[0] + l / s, box[1] + t / s, (r - l) / s, (b - t) / s], side, top: column(-1), bottom: column(1), mid: box[0] + mid / s };
}

/* ---------- السلاسل والحلقات ---------- */
const bez = (a, c, b, n = 60) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]; });
const arc = (cx, cy, rx, ry, a0, a1, n = 90) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });
function chain(c, pts, link = 15, lw = 3) {
  let acc = 0, n = 0;
  c.lineWidth = lw; c.lineCap = "round";
  for (let i = 1; i < pts.length; i++) {
    let [ax, ay] = pts[i - 1]; const [bx, by] = pts[i];
    let len = Math.hypot(bx - ax, by - ay); const ang = Math.atan2(by - ay, bx - ax);
    while (acc + len >= link * 0.72) {
      const go = link * 0.72 - acc; ax += Math.cos(ang) * go; ay += Math.sin(ang) * go; len -= go; acc = 0;
      c.save(); c.translate(ax, ay); c.rotate(ang); c.beginPath();
      if (n++ % 2) { c.moveTo(-link * 0.36, 0); c.lineTo(link * 0.36, 0); } else c.ellipse(0, 0, link * 0.52, link * 0.3, 0, 0, TAU);
      c.stroke(); c.restore();
    }
    acc += len;
  }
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

/* ---------- جسم القطعة: الاسم والإطار ---------- */
function letters(text) {
  const words = text.replace(/[♥★∞]/g, " ").trim().split(/\s+/);
  const two = words.length > 1 ? [words[0], words[1]].map((w) => [...w][0]) : [...words[0]].slice(0, 2);
  return two.filter(Boolean);
}
function bodyOf(r, cx, cy, maxW, maxH) {
  const { shape, css, size, stones } = r, grow = (r.thick - 0.8) * 1.9;
  const W = maxW * size.k, H = maxH * size.k;
  const out = { stones: [], engrave: null };
  if (shape.id === "vertical" || shape.id === "horizontal") {
    const v = shape.id === "vertical", bw = Math.min(W, v ? maxH * 1.25 * size.k : W), bh = Math.max(44, bw * (v ? 0.27 : 0.25));
    const inset = stones ? bh * 1.3 : bh * 0.5;
    const L = layoutText(r.text, css, bw - inset * 2, bh * 0.74, 1);
    const inBar = (c, fn) => { c.save(); c.translate(cx, cy); if (v) c.rotate(Math.PI / 2); fn(); c.restore(); };
    out.paint = (c) => inBar(c, () => { c.beginPath(); c.roundRect(-bw / 2, -bh / 2, bw, bh, bh * 0.16); c.fill(); });
    out.engrave = (c) => inBar(c, () => paintText(c, L, css, 0, 0, grow * 0.25));
    if (stones) out.stones = [-1, 1].map((s) => (v ? [cx, cy + s * (bw / 2 - bh * 0.62), bh * 0.17] : [cx + s * (bw / 2 - bh * 0.62), cy, bh * 0.17]));
    out.box = v ? [cx - bh / 2, cy - bw / 2, bh, bw] : [cx - bw / 2, cy - bh / 2, bw, bh];
    out.upTo = 1;
  } else if (shape.id === "monogram") {
    const [a, b] = letters(r.text), rtl = hasArabic(a), s = H * 1.15;
    const La = layoutText(a, css, s * 0.92, s * 0.86, 1), Lb = b && layoutText(b, css, s * 0.92, s * 0.86, 1);
    const off = b ? (rtl ? 1 : -1) * Math.min(s * 0.3, (La.w + Lb.w) * 0.15) : 0, dy = b ? s * 0.09 : 0;
    out.paint = (c) => {
      paintText(c, La, css, cx + off, cy - dy, grow + 1);
      if (!b) return;
      // فراغ رفيع حول الحرف الثاني فيظهر مارًّا فوق الأول
      c.globalCompositeOperation = "destination-out"; paintText(c, Lb, css, cx - off, cy + dy, grow + 7);
      c.globalCompositeOperation = "source-over"; paintText(c, Lb, css, cx - off, cy + dy, grow + 1);
    };
    out.box = [cx - s, cy - s * 0.75, s * 2, s * 1.5]; out.upTo = 0.75;
  } else if (shape.d) {
    // حجم الإطار: عرضه محدود بالارتفاع المتاح وبالعرض معًا
    const s = Math.min(W * 0.78, H * (shape.id === "infinity" ? 1.75 : shape.id === "oval" ? 1.5 : 1.2)) / 100;
    const [bx, by, bw, bh] = shape.box, ox = cx - 50 * s, oy = cy - 50 * s, line = (2.6 + r.thick * 1.5) * (stones ? 1.35 : 1);
    const L = layoutText(r.text, css, bw * s, bh * s, 3), tcx = ox + bx * s, tcy = oy + by * s, p = new Path2D(shape.d);
    out.paint = (c) => {
      c.save(); c.translate(ox, oy); c.scale(s, s); c.lineWidth = line; c.lineJoin = "round"; c.stroke(p); c.restore();
      if (shape.over) { c.globalCompositeOperation = "destination-out"; paintText(c, L, css, tcx, tcy, grow + 8); c.globalCompositeOperation = "source-over"; }
      paintText(c, L, css, tcx, tcy, grow);
    };
    if (stones) {
      const n = Math.min(64, Math.max(12, Math.round(pathLength(shape.d) / (line * 1.25))));
      out.stones = pathPoints(shape.d, n).map(([x, y]) => [ox + x * s, oy + y * s, line * s * 0.36]);
      if (shape.over) { // لا أحجار تحت الاسم
        const c = mk(200, 200), q = c.getContext("2d", { willReadFrequently: true }); q.setTransform(2 / s, 0, 0, 2 / s, (-ox * 2) / s, (-oy * 2) / s); paintText(q, L, css, tcx, tcy, grow + 10);
        const im = q.getImageData(0, 0, 200, 200).data;
        out.stones = out.stones.filter(([x, y]) => !im[(Math.min(199, Math.max(0, Math.round(((y - oy) * 2) / s))) * 200 + Math.min(199, Math.max(0, Math.round(((x - ox) * 2) / s)))) * 4 + 3]);
      }
    }
    out.box = [ox - 8 * s, oy - 8 * s, 116 * s, 116 * s]; out.upTo = 0.4; out.frame = true;
  } else {
    const L = layoutText(r.text, css, W, H, [...r.text].length > 16 ? 2 : 1, H * 1.5);
    out.paint = (c) => paintText(c, L, css, cx, cy, grow);
    out.box = [cx - L.w / 2 - 14, cy - L.h / 2 - 14, L.w + 28, L.h + 28]; out.upTo = 1; out.bare = true;
  }
  out.at = scan(out.paint, out.box) || { box: out.box, side: (d) => [cx + (d * out.box[2]) / 2, cy], top: [cx, out.box[1]], bottom: [cx, out.box[1] + out.box[3]], mid: cx };
  // بلا إطار: حجر عند كل طرف وحجر متدلٍّ
  if (stones && (out.bare || shape.id === "monogram")) {
    const R = 11, a = out.at.side(-1, out.upTo), b = out.at.side(1, out.upTo), [mx, my] = out.at.bottom;
    out.bezel = [[a[0] - R * 0.5, a[1], R], [b[0] + R * 0.5, b[1], R], [mx, my + R + 3, R]];
  }
  return out;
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
  } else {
    // طيات مخمل خفيفة
    ctx.globalCompositeOperation = "soft-light";
    for (let i = 0; i < 6; i++) { const x = rnd() * W, f = ctx.createLinearGradient(x - u * 0.12, 0, x + u * 0.12, u * 0.08); f.addColorStop(0, "rgba(255,255,255,0)"); f.addColorStop(0.5, "rgba(255,255,255,.17)"); f.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = f; ctx.fillRect(0, 0, W, H); }
  }
  ctx.restore();
}

/* ---------- المشهد الكامل ---------- */
export function drawDesign(canvas, r, { zoom = 1, pan = [0, 0], bg = true, fit = 0.94, lift = 0 } = {}) {
  const ctx = canvas.getContext("2d"), W = canvas.width, H = canvas.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
  if (bg) backdrop(ctx, W, H, r.backdrop);
  const kind = r.piece.base || r.piece.id, k = Math.min(W / 1000, H / 800) * fit * zoom * (kind === "ring" ? 1.4 : 1), tx = W / 2 + pan[0] - 500 * k, ty = H / 2 + pan[1] - 500 * k - lift * H;
  const S = { ctx, W, H, k, tx, ty, dark: !!r.backdrop.dark };
  const top = (0 - ty) / k - 20, left = (0 - tx) / k - 20, right = (W - tx) / k + 20;
  const tone = r.tone, set = r.setting?.id, depth = 2 + r.thick * 3.2;
  const cfg = {
    necklace: [500, 600, 600, 210], bracelet: [500, 640, 480, 150], anklet: [500, 620, 430, 125],
    ring: [500, 640, 350, 170], keychain: [500, 640, 560, 270], pendant: [500, 540, 640, 330],
  }[kind];
  const tall = r.shape.id === "vertical";
  const small = { bracelet: 1.45, anklet: 1.45, ring: 1.3, necklace: 1.85, keychain: 1.4, pendant: 1.45 }[kind]; // الإطارات أعلى من الاسم المفرد
  const B = bodyOf(r, cfg[0], cfg[1] + (tall && kind !== "bracelet" && kind !== "anklet" ? 20 : 0), cfg[2], r.shape.d || r.shape.id === "monogram" || tall ? cfg[3] * small : cfg[3]);
  const [bx, by, bw, bh] = B.at.box;
  const extra = []; // حلقات تُلحم بالقطعة نفسها
  const ends = B.bezel?.map(([x, y, R], i) => [x + (i ? 1 : -1) * (R + 2), y]);
  const sideL = ends?.[0] || B.at.side(-1, B.upTo), sideR = ends?.[1] || B.at.side(1, B.upTo);
  let aL = sideL, aR = sideR;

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
  } else if (kind === "bracelet" || kind === "anklet") {
    const ank = kind === "anklet", cx = 500, cy = ank ? 440 : 450, rx = ank ? 405 : 370, ry = ank ? 128 : 165;
    if (set === "sides") { aL = [Math.min(bx, sideL[0]) - 13, sideL[1]]; aR = [Math.max(bx + bw, sideR[0]) + 13, sideR[1]]; extra.push([aL[0], aL[1], 12, 5], [aR[0], aR[1], 12, 5]); aL = [aL[0] - 12, aL[1]]; aR = [aR[0] + 12, aR[1]]; }
    if (set === "hidden") { aL = [aL[0] + 14, aL[1]]; aR = [aR[0] - 14, aR[1]]; }
    const back = arc(cx, cy, rx, ry, Math.PI * 0.995, Math.PI * 2.005);
    metal(S, (c) => { chain(c, back, 15, 2.8); ringAt(c, cx, cy - ry, 11, 4); chain(c, bez([cx + 12, cy - ry], [cx + 40, cy - ry + 4], [cx + 52, cy - ry + 34]), 13, 2.6); c.beginPath(); c.arc(cx + 53, cy - ry + 41, 6, 0, TAU); c.fill(); }, { tone, depth: 1.5, box: [cx - rx, cy - ry, rx * 2, ry], dim: 0.3 });
    const front = (dir, a) => { const e = [cx + dir * rx, cy]; const n = 60, y = cy + ry * 0.98; return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t, c1 = [e[0], cy + ry * 0.62], c2 = [a[0] + dir * Math.max(30, Math.abs(e[0] - a[0]) * 0.5), Math.max(a[1] - 14, y - 30)]; return [u ** 3 * e[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t ** 3 * a[0], u ** 3 * e[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t ** 3 * a[1]]; }); };
    const L = front(-1, aL), R = front(1, aR);
    metal(S, (c) => {
      chain(c, L, 16, 3.2); chain(c, R, 16, 3.2);
      if (ank) for (const p of [L, R]) for (const f of [0.3, 0.52, 0.74]) { const [x, y] = p[Math.round(f * 60)]; chain(c, [[x, y + 4], [x, y + 24]], 10, 2.4); c.beginPath(); c.arc(x, y + 32, 7.5, 0, TAU); c.fill(); }
    }, { tone, depth: 2.5, box: [cx - rx, cy, rx * 2, ry + 60] });
  } else if (kind === "necklace") {
    const spread = Math.max(210, 420 - ((r.length || 45) - 40) * 8);
    if (set === "bail") {
      const [x, y] = B.at.top, R = 17; extra.push([x, y - 9, 11, 5]);
      const c0 = [x, y - 9 - 11 - R + 5]; extra.push([c0[0], c0[1], R, 6, 0.62]);
      aL = aR = [c0[0], c0[1] - R + 7];
    } else if (set === "sides") {
      aL = [sideL[0] - 7, sideL[1] - 7]; aR = [sideR[0] + 7, sideR[1] - 7]; extra.push([aL[0], aL[1], 12, 5], [aR[0], aR[1], 12, 5]); aL = [aL[0] - 8, aL[1] - 9]; aR = [aR[0] + 8, aR[1] - 9];
    } else if (set === "hidden") { aL = tall ? [500 - 6, by + 10] : [sideL[0] + 16, sideL[1] + 6]; aR = tall ? [506, by + 10] : [sideR[0] - 16, sideR[1] + 6]; }
    const rise = (dir, a) => { const e = [500 + dir * spread, Math.min(top, a[1] - 300)]; return bez(a, [a[0] + dir * Math.abs(e[0] - a[0]) * 0.72, a[1] + (e[1] - a[1]) * 0.36], e, 90); };
    metal(S, (c) => { chain(c, rise(-1, aL), 15, 3); chain(c, rise(1, aR), 15, 3); }, { tone, depth: 2.5, box: [left, top, right - left, by - top] });
  } else if (kind === "keychain") {
    const [x, y] = B.at.top, cy = Math.min(230, y - 230); extra.push([x, y - 11, 14, 6]);
    metal(S, (c) => { ringAt(c, x, cy, 92, 9); ringAt(c, x + 3, cy + 5, 79, 7); c.lineWidth = 7; c.beginPath(); c.arc(x, cy, 86, 0.4, 0.75); c.stroke(); chain(c, [[x, cy + 88], [x, y - 20]], 32, 7); }, { tone, depth: 5, box: [x - 95, cy - 95, 190, y - cy + 80] });
  } else if (set === "bail") {
    const [x, y] = B.at.top; extra.push([x, y - 11, 13, 6], [x, y - 46, 27, 9, 0.6]);
  } else if (set === "sides") extra.push([sideL[0] - 9, sideL[1] - 9, 15, 6], [sideR[0] + 9, sideR[1] - 9, 15, 6]);

  // القطعة نفسها فوق السلسلة
  metal(S, (c) => {
    B.paint(c);
    for (const [x, y, R, lw, sx = 1] of extra) { c.lineWidth = lw; c.beginPath(); c.ellipse(x, y, R * sx, R, 0, 0, TAU); c.stroke(); }
    for (const [x, y, R] of B.bezel || []) { c.beginPath(); c.arc(x, y, R + 4, 0, TAU); c.fill(); }
  }, { tone, depth, box: [bx, by, bw, bh] });

  if (B.engrave) { // حفر داخل اللوحة: ظل داكن وحافة سفلية مضيئة
    ctx.save(); ctx.setTransform(k, 0, 0, k, tx, ty + Math.max(1, 1.6 * k)); ctx.fillStyle = ctx.strokeStyle = tone[0]; ctx.globalAlpha = 0.75; B.engrave(ctx);
    ctx.setTransform(k, 0, 0, k, tx, ty); ctx.globalAlpha = 0.92; ctx.fillStyle = ctx.strokeStyle = tone[4]; B.engrave(ctx); ctx.restore();
  }
  ctx.save(); ctx.setTransform(k, 0, 0, k, tx, ty);
  for (const [x, y, R] of [...B.stones, ...(B.bezel || [])]) stoneAt(ctx, x, y, R, r.stone.c);
  ctx.restore();
  return { bounds: B.at.box };
}

// صورة جاهزة للتحميل أو الإرسال، مع شعار مشهد وملاحظة المعاينة
export async function exportDesign(r, { size = 1600, note = "", type = "image/jpeg", quality = 0.9, logo = true } = {}) {
  const c = mk(size, size);
  drawDesign(c, r, { fit: 0.92, lift: logo ? 0.035 : 0 });
  if (logo) {
    const x = c.getContext("2d"); x.setTransform(1, 0, 0, 1, 0, 0);
    const img = await new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = "/brand/logo.png"; });
    const h = size * 0.095;
    if (img) {
      const w = (h * img.width) / img.height, l = mk(w, h), q = l.getContext("2d");
      q.drawImage(img, 0, 0, l.width, l.height);
      if (!r.backdrop.dark) { q.globalCompositeOperation = "source-in"; q.fillStyle = "#6E4F1C"; q.fillRect(0, 0, l.width, l.height); } // الذهبي يضيع على الفاتح
      x.drawImage(l, size / 2 - w / 2, size * 0.852);
    }
    x.font = `${Math.round(size * 0.0145)}px 'IBM Plex Sans Arabic', 'Manrope', sans-serif`; x.textAlign = "center"; x.direction = hasArabic(note) ? "rtl" : "ltr"; x.fillStyle = r.backdrop.dark ? "rgba(255,255,255,.62)" : "rgba(40,32,24,.66)";
    x.fillText(note, size / 2, size * 0.978);
  }
  return c.toDataURL(type, quality);
}

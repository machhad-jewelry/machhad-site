// وصف التصميم كسطور مقروءة، وروابط المشاركة، وتطبيق القوالب
import { AUDIENCES, DRAFT, STONE_PLACES, TECHS, cleanDesign } from "./catalog";
import { W } from "./words";
import { S } from "../text";

export const refNo = (id) => `MD-${String(id).padStart(4, "0")}`;
export const lenWord = (r) => W.len[r.piece.id] || W.len[r.base] || W.len.necklace;
// [العنوان، القيمة، الخطوة]
export function describe(r, l, { info, refs = 0 } = {}) {
  const n = (x) => x?.name?.[l], join = (a) => a.filter(Boolean).join(l === "ar" ? "، " : ", "), mm = W.mm[l];
  return [
    [W.who[l], n(AUDIENCES.find((a) => a.id === r.who)), "who"], [S.dsPiece[l], n(r.piece), "piece"], [S.dsText[l], r.typed, "text"], r.back && [W.backText[l], r.back, "text"],
    [S.dsFont[l], [r.fontAr, r.fontLa].filter(Boolean).map(n).join(" + "), "font"], r.hand && [W.hand[l], n(r.hand), "font"],
    [W.steps.shape[l], join([n(r.shape), r.shape.kind === "zodiac" && n(r.sign)]), "shape"], r.shape.solid && [W.tech[l], join([n(TECHS.find((x) => x.id === r.tech)), r.enamel && `${W.enamel[l]}: ${n(r.enamel)}`]), "shape"],
    [W.metal[l], join([n(r.metal), n(r.color)]), "metal"], r.decor.length && [W.decor[l], join(r.decor.map((q) => `${n(q.sym)} (${W.at[q.at][l]}${q.gem ? (l === "ar" ? "، " : ", ") + W.gem[l] : ""})`)), "decor"],
    [W.stones[l], r.stoneMode ? join([n(r.stone), n(STONE_PLACES.find((p) => p.id === r.stoneMode)), r.stoneCount ? `${W.count[l]}: ${r.stoneCount}` : "", W.sizes[r.stoneSize - 1][l]]) : W.noStones[l], "decor"],
    r.setting && [W.setting[l], n(r.setting), "size"], r.link && [W[r.link.kind === "cord" ? "cord" : "chain"][l], join([n(r.link), r.link.kind === "cord" && (r.adjust ? W.adjustable[l] : W.clasp[l])]), "size"],
    [W.size[l], info ? `${info.w} × ${info.h} ${mm}` : `${r.mm} ${mm}`, "size"], [W.thick[l], `${r.thick} ${mm}`, "size"], r.length && [lenWord(r)[l], `${r.length} ${W[r.piece.unit]?.[l] || ""}`, "size"],
    r.wrist > 0 && ["bracelet", "cord"].includes(r.base) && [W.wrist[l], `${r.wrist} ${W.cm[l]}`, "size"], refs > 0 && [W.ref[l], String(refs), "ideas"],
  ].filter(Boolean).map(([k, v, s]) => [k, v || "—", s]);
}

// القالب يغيّر الشكل كله ويُبقي ما كتبه الزبون
export function applyTemplate(d, tpl) {
  const { who, text, full, names, back, touched, image, length, wrist } = d, t = cleanDesign(tpl), typed = names.map((n) => n.trim()).filter(Boolean), kind = t.kind || "name";
  // الأسماء المتعددة تُعتمد فقط إن كانت هي ما يكتبه الزبون الآن
  const many = d.kind === "names", words = (many ? typed.join(" ") : full || text) || full || text || typed.join(" ");
  const base = { ...DRAFT, ...t, who, back, wrist, length, image, touched: 1, kind, full: full || "", backdrop: d.backdrop };
  if (kind === "names") { base.names = typed.length > 1 || (many && typed.length) ? names : words ? [words.slice(0, 24), ""] : ["", ""]; base.demo = t.demo || (t.names || []).join(` ${t.sep || "♥"} `); base.text = text; }
  else { base.names = names; base.text = fitText(kind, kind === "one" || kind === "two" ? words : (many ? typed[0] : full || text) || full || text || typed[0]); }
  return base;
}
export function fitText(kind, v) {
  const s = String(v || "").replace(/[\u0000-\u001F]/g, " ");
  if (kind === "one" || kind === "two") {
    const w = s.replace(/[\u064B-\u0652♥★∞♛•⌁&+.,،-]/g, " ").trim().split(/\s+/).filter(Boolean), l = kind === "two" && w.length > 1 ? w.slice(0, 2).map((x) => [...x][0]) : [...w.join("")];
    return kind === "one" ? l.slice(0, 1).join("") : l.slice(0, 2).join(" ");
  }
  return s.slice(0, W.kinds[kind]?.max || 60);
}
const slim = (d) => Object.fromEntries(Object.entries(cleanDesign(d)).filter(([k, v]) => !["touched", "full", "demo"].includes(k) && JSON.stringify(v) !== JSON.stringify(DRAFT[k])));
export const packDesign = slim;
// الرابط بعد # لا يُرسل إلى الخادم
export const shareUrl = (d) => { const b = btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(slim(d))))); return `${location.origin}/#design=${b.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`; };
export function readShare(v) {
  try { if (v.length > 8000) return null; const s = atob(v.replace(/-/g, "+").replace(/_/g, "/")); return cleanDesign(JSON.parse(new TextDecoder().decode(Uint8Array.from(s, (c) => c.charCodeAt(0))))); } catch { return null; }
}

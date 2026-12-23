// صور مصغّرة WebP/AVIF عبر /api/img (انظر api/img.js). عند أي فشل يرجع المكوّن Pic للرابط الأصلي.
const MARK = "/object/public/product-images/";
const WIDTHS = [160, 320, 480, 640, 960, 1280, 1920];

export function sized(src, w) {
  if (typeof src !== "string") return src;
  const width = WIDTHS.find((x) => x >= w) || 1920;
  if (src.startsWith("/api/img?c=")) return src.replace(/&w=\d+/, "") + "&w=" + width;
  const i = src.indexOf(MARK);
  if (i === -1) return src;
  return "/api/img?p=" + encodeURIComponent(src.slice(i + MARK.length).split("?")[0]) + "&w=" + width;
}
export const srcSetOf = (src, widths) => {
  const list = widths.map((w) => `${sized(src, w)} ${w}w`);
  return sized(src, widths[0]) === src ? undefined : list.join(", ");
};
export const categoryImage = (id) => "/api/img?c=" + encodeURIComponent(id);

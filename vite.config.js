import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

// يشغّل وظائف /api نفسها محليًا (على Vercel تعمل تلقائيًا من مجلد api)، مع نفس تحويلات vercel.json
function localApi(env) {
  const run = async (server, req, res, next) => {
    const u = new URL(req.url, "http://x");
    const m = /^\/(product|category)\/([^/]+)/.exec(u.pathname);
    let name = /^\/api\/(img)$/.exec(u.pathname)?.[1];
    if (u.pathname === "/sitemap.xml") name = "sitemap";
    if (m && server.isPreview) { name = "page"; u.searchParams.set("type", m[1]); u.searchParams.set("id", decodeURIComponent(m[2])); req.url = "/api/page?" + u.searchParams; }
    if (!name) return next();
    Object.assign(process.env, env);
    try { (await import(`./api/${name}.js`)).default(req, res); } catch (e) { next(e); }
  };
  return {
    name: "mh-local-api",
    configureServer(s) { s.middlewares.use((a, b, c) => run({}, a, b, c)); },
    configurePreviewServer(s) { s.middlewares.use((a, b, c) => run({ isPreview: true }, a, b, c)); },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  return {
    plugins: [react(), localApi(env)],
    build: { rollupOptions: { output: { manualChunks: { vendor: ["react", "react-dom", "@supabase/supabase-js"] } } } },
  };
});

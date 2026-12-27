import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

// يشغّل وظائف /api نفسها محليًا (على Vercel تعمل تلقائيًا من مجلد api)، مع نفس تحويلات vercel.json
function localApi(env) {
  const run = async (server, req, res, next) => {
    const u = new URL(req.url, "http://x");
    const m = /^\/(product|category)\/([^/]+)/.exec(u.pathname);
    let name = /^\/api\/(img|admin-session)$/.exec(u.pathname)?.[1];
    if (u.pathname === "/admin") { req.url = "/admin.html" + u.search; return next(); }
    if (u.pathname === "/sitemap.xml") name = "sitemap";
    if (m && server.isPreview) { name = "page"; u.searchParams.set("type", m[1]); u.searchParams.set("id", decodeURIComponent(m[2])); req.url = "/api/page?" + u.searchParams; }
    if (u.pathname === "/our-story" && server.isPreview) { name = "page"; u.searchParams.set("type", "story"); req.url = "/api/page?" + u.searchParams; }
    Object.assign(process.env, env);
    if (server.isPreview && u.pathname.startsWith("/assets/admin/")) {
      const out = await (await import("./middleware.js")).default(new Request(u, { headers: { cookie: req.headers.cookie || "" } }));
      if (out.headers.get("x-middleware-next")) return next();
      res.statusCode = out.status;
      return res.end(await out.text());
    }
    if (!name) return next();
    try { (await import(`./api/${name}.js`)).default(req, res); } catch (e) { next(e); }
  };
  return {
    name: "mh-local-api",
    configureServer(s) { s.middlewares.use((a, b, c) => run({}, a, b, c)); },
    configurePreviewServer(s) { s.middlewares.use((a, b, c) => run({ isPreview: true }, a, b, c)); },
  };
}

// بناءان منفصلان من نفس المصدر: المتجر (الافتراضي) لا يحتوي أي كود إدارة، و"--mode admin" يبني اللوحة.
// صفحة الدخول وما تحتاجه في assets/gate (عام)، وكل ما عداها في assets/admin (يحرسه middleware.js)
export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const admin = mode === "admin";
  return {
    plugins: [react(), localApi(env)],
    define: { __ADMIN__: JSON.stringify(admin), "process.env.NODE_ENV": JSON.stringify(command === "build" ? "production" : "development") },
    build: {
      emptyOutDir: !admin,
      copyPublicDir: !admin,
      rollupOptions: {
        input: admin ? "admin.html" : "index.html",
        output: {
          manualChunks: { vendor: ["react", "react-dom", "@supabase/supabase-js"] },
          ...(admin && {
            entryFileNames: "assets/gate/[name]-[hash].js",
            chunkFileNames: (c) => `assets/${c.name === "vendor" ? "gate" : "admin"}/[name]-[hash].js`,
            assetFileNames: "assets/gate/[name]-[hash][extname]",
          }),
        },
      },
    },
  };
});

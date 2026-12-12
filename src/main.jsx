import React from "react";
import ReactDOM from "react-dom/client";
import JewelryStore from "./JewelryStore.jsx";
import "./index.css";

// تطبيق الإدارة (PWA/APK): المانيفست وملف الـ service worker يُفعَّلان فقط على دومين الإدارة —
// المتجر العام ما بيصير قابل للتثبيت كتطبيق إدارة. نفس شرط IS_ADMIN_DOMAIN بـ JewelryStore.jsx
const isAdminHost =
  ["machhadjewelry.site", "www.machhadjewelry.site"].includes(window.location.hostname) ||
  new URLSearchParams(window.location.search).get("admin") === "1";
if (isAdminHost) {
  const link = document.createElement("link");
  link.rel = "manifest";
  link.href = "/admin-manifest.webmanifest";
  document.head.appendChild(link);
  const theme = document.createElement("meta");
  theme.name = "theme-color";
  theme.content = "#111111";
  document.head.appendChild(theme);
  if ("serviceWorker" in navigator && import.meta.env.PROD) {
    window.addEventListener("load", () => navigator.serviceWorker.register("/admin-sw.js").catch(() => {}));
  }
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <JewelryStore />
  </React.StrictMode>
);

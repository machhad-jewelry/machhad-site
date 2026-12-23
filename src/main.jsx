import React from "react";
import ReactDOM from "react-dom/client";
import JewelryStore from "./JewelryStore.jsx";
import "./index.css";

// المتجر العام فقط. لوحة الإدارة بناء منفصل: src/admin/main.jsx
ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <JewelryStore />
  </React.StrictMode>
);

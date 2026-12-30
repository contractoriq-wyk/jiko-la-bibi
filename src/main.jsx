import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App, { StorefrontPreview } from "./App.jsx";
import { CartProvider }     from "./cart/CartContext.jsx";
import { LanguageProvider } from "./lang/LanguageContext.jsx";
import { AdminProvider }    from "./admin/AdminContext.jsx";

const isPreview = window.parent !== window && new URLSearchParams(window.location.search).get("design-preview")==="148";
createRoot(document.getElementById("root")).render(
  <StrictMode>
    <LanguageProvider>
      {isPreview ? <CartProvider preview><StorefrontPreview/></CartProvider> : <AdminProvider><CartProvider><App/></CartProvider></AdminProvider>}
    </LanguageProvider>
  </StrictMode>
);

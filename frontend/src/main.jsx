import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import "./styles/atelier.css";
import "./styles/atelier-public.css";
import "./styles/atelier-gallery.css";
import "./styles/atelier-footer.css";
import "./styles/atelier-forms.css";
import "./styles/atelier-dashboard.css";
import "./styles/grandelle-master.css";
import "./styles/grandelle-refresh.css";
import "./styles/grandelle-upgrade.css";
import "./styles/grandelle-dashboard-upgrade.css";
import "./styles/grandelle-final-pass.css";
import "./styles/grandelle-requested-finish.css";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import SiteHeader from "./SiteHeader";
import SiteFooter from "./SiteFooter";

export default function EstateLayout() {
  const location = useLocation();
  useEffect(() => {
    document.body.classList.add("estate-mode");
    return () => document.body.classList.remove("estate-mode");
  }, []);


  return (
    <div className="site-shell">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <SiteHeader />
      <main id="main-content" key={location.pathname} className="site-main">
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  );
}

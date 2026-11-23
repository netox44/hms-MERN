import { useEffect, useState } from "react";

const skipRoutes = (pathname = "") =>
  pathname.startsWith("/dashboard") ||
  pathname.startsWith("/login") ||
  pathname.startsWith("/register");

export default function BrandIntro() {
  const [phase, setPhase] = useState(() => {
    if (typeof window === "undefined") return "done";
    if (skipRoutes(window.location.pathname)) return "done";
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return "done";
    return "entering";
  });

  useEffect(() => {
    if (phase === "done") return undefined;

    const exitTimer = window.setTimeout(() => setPhase("exiting"), 1050);
    const doneTimer = window.setTimeout(() => setPhase("done"), 1750);

    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
    };
  }, [phase]);

  if (phase === "done") return null;

  return (
    <div
      className={`brand-intro ${phase === "exiting" ? "is-exiting" : ""}`}
      aria-hidden="true"
    >
      <div className="brand-intro-inner">
        <span className="brand-intro-crest">G</span>
        <div className="brand-intro-wordmark">
          <span className="brand-intro-the">THE</span>
          <strong className="brand-intro-name">GRANDELLE</strong>
        </div>
        <span className="brand-intro-rule" />
        <span className="brand-intro-sub">Karachi · Hotel &amp; Guest Experience</span>
      </div>
    </div>
  );
}
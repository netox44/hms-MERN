import { useEffect, useLayoutEffect, useRef } from "react";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { BrowserRouter, useLocation, useNavigationType } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import AppRoutes from "./routes/AppRoutes";
import { SiteContentProvider } from "./context/SiteContentContext";
import ErrorBoundary from "./components/common/ErrorBoundary";
import BrandIntro from "./components/estate/BrandIntro";

function LocationScrollManager() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const currentKey = useRef(location.key);
  const positions = useRef(new Map());

  useEffect(() => {
    const savePosition = () => positions.current.set(currentKey.current, window.scrollY);
    window.addEventListener("scroll", savePosition, { passive: true });
    window.history.scrollRestoration = "manual";
    return () => {
      savePosition();
      window.removeEventListener("scroll", savePosition);
      window.history.scrollRestoration = "auto";
    };
  }, []);

  useLayoutEffect(() => {
    positions.current.set(currentKey.current, window.scrollY);
    currentKey.current = location.key;

    let frame = 0;
    let attempts = 0;
    let observer;
    let timeout;
    let cancelled = false;
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const restoreHash = () => {
      if (cancelled) return;
      const rawId = location.hash.slice(1);
      let id = rawId;
      try { id = decodeURIComponent(rawId); } catch {  }
      const target = id ? document.getElementById(id) : null;
      if (target) {
        target.scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth", block: "start" });
        observer?.disconnect();
        return;
      }
      if (attempts < 40) { attempts += 1; frame = requestAnimationFrame(restoreHash); }
    };

    const restoreRoute = () => {
      if (cancelled) return;
      const top = navigationType === "POP" ? positions.current.get(location.key) ?? 0 : 0;
      const pageCanReachPosition = document.documentElement.scrollHeight >= top + window.innerHeight;
      if (!pageCanReachPosition && attempts < 24) {
        attempts += 1;
        timeout = window.setTimeout(restoreRoute, 50);
        return;
      }
      window.scrollTo({ top, left: 0, behavior: "auto" });
    };

    if (location.hash) {
      const main = document.getElementById("main-content");
      if (main && typeof MutationObserver === "function") {
        observer = new MutationObserver(() => restoreHash());
        observer.observe(main, { childList: true, subtree: true });
      }
      frame = requestAnimationFrame(restoreHash);
      timeout = window.setTimeout(() => observer?.disconnect(), 3000);
    } else {
      frame = requestAnimationFrame(restoreRoute);
    }

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      window.clearTimeout(timeout);
      observer?.disconnect();
      positions.current.set(location.key, window.scrollY);
    };
  }, [location.key, location.pathname, location.hash, navigationType]);

  return null;
}

function MotionLayer() {
  const location = useLocation();

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const main = document.getElementById("main-content");
    const revealSelector = [
      ".site-shell .site-main .section-heading",
      ".site-shell .site-main .intro-copy",
      ".site-shell .site-main .intro-fact",
      ".site-shell .site-main .journal-heading",
      ".site-shell .site-main .journal-card",
      ".site-shell .site-main .room-card-estate",
      ".site-shell .site-main .dining-line",
      ".site-shell .site-main .feature-image",
      ".site-shell .site-main .feature-copy",
      ".site-shell .site-main .garden-notes > div",
      ".site-shell .site-main .wellness-list > div",
      ".site-shell .site-main .experience-card",
      ".site-shell .site-main .dynamic-service-card",
      ".site-shell .site-main .package-card",
      ".site-shell .site-main .gallery-tile",
      ".site-shell .site-main .home-gallery-tile",
      ".site-shell .site-main .visit-band-copy",
      ".site-shell .site-main .home-cta-copy",
      ".site-shell .site-main .hotel-intro",
      ".site-shell .site-main .hotel-stat",
      ".site-shell .site-main .timeline-item",
      ".site-shell .site-main .booking-panel",
      ".site-shell .site-main .booking-summary",
      ".site-shell .site-main .contact-estate-info",
      ".site-shell .site-main .contact-form-estate",
      ".site-shell .site-main .faq-list details",
      ".site-shell .site-main .transport-card",
      ".site-shell .site-main .value-card",
      ".site-shell .site-main .rule-item",
      ".site-shell .site-main .legal-body > div",
    ].join(",");

    const tracked = new WeakSet();
    const pendingNodes = new Set();
    let rafId = 0;

    const sectionObserver = !reduced && typeof window.IntersectionObserver === "function"
      ? new IntersectionObserver((entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add("is-visible");
            pendingNodes.delete(entry.target);
            sectionObserver.unobserve(entry.target);
          });
        }, { threshold: 0.04, rootMargin: "0px 0px -24px 0px" })
      : null;

    const revealVisibleNow = () => {
      pendingNodes.forEach((node) => {
        if (!document.body.contains(node)) {
          pendingNodes.delete(node);
          return;
        }
        const rect = node.getBoundingClientRect();
        if (rect.top < window.innerHeight * 1.04) {
          node.classList.add("is-visible");
          pendingNodes.delete(node);
          sectionObserver?.unobserve(node);
        }
      });
    };

    const prepareRevealNodes = () => {
      const nodes = document.querySelectorAll(revealSelector);
      nodes.forEach((node, index) => {
        if (tracked.has(node) || node.classList.contains("reveal")) return;
        tracked.add(node);
        node.classList.add("motion-reveal");
        node.style.setProperty("--motion-delay", `${Math.min(index % 4, 3) * 65}ms`);

        const alreadyInView = node.getBoundingClientRect().top < window.innerHeight * 1.02;
        if (reduced || !sectionObserver || alreadyInView) {
          node.classList.add("is-visible");
        } else {
          node.classList.add("motion-ready");
          pendingNodes.add(node);
          sectionObserver.observe(node);
        }
      });
    };

    const schedulePrepare = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        prepareRevealNodes();
        revealVisibleNow();
      });
    };

    prepareRevealNodes();
    const domObserver = main && typeof MutationObserver === "function"
      ? new MutationObserver(schedulePrepare)
      : null;
    domObserver?.observe(main, { childList: true, subtree: true });

    const safetySync = () => revealVisibleNow();
    window.addEventListener("scroll", safetySync, { passive: true });
    window.addEventListener("resize", safetySync, { passive: true });
    const fallbackTimer = window.setTimeout(revealVisibleNow, 1800);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.clearTimeout(fallbackTimer);
      window.removeEventListener("scroll", safetySync);
      window.removeEventListener("resize", safetySync);
      domObserver?.disconnect();
      sectionObserver?.disconnect();
      pendingNodes.clear();
    };
  }, [location.key, location.pathname]);

  useEffect(() => {
    const bar = document.querySelector(".scroll-progress");
    if (!bar) return undefined;
    let frame = 0;
    const update = () => {
      frame = 0;
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      bar.style.transform = `scaleX(${max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0})`;
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [location.pathname]);

  return <div className="scroll-progress" aria-hidden="true" />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <SiteContentProvider>
          <BrowserRouter>
            <BrandIntro />
            <LocationScrollManager />
            <MotionLayer />
            <AppRoutes />
            <ToastContainer position="top-right" autoClose={4000} newestOnTop closeOnClick pauseOnHover limit={4} />
          </BrowserRouter>
        </SiteContentProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
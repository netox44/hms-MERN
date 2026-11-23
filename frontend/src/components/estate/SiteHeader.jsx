import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { ArrowUpRight, Menu, UserRound, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useSiteContent } from "../../context/SiteContentContext";

const links = [
  ["/hotel", "The house"],
  ["/rooms", "Rooms & suites"],
  ["/dining", "Dining"],
  ["/gardens", "Gardens & pool"],
  ["/spa", "Wellness"],
  ["/experiences", "Experiences"],
  ["/offers", "Offers"],
  ["/gallery", "Gallery"],
  ["/location", "Find us"],
  ["/contact", "Get in touch"],
];

const heroRoutes = new Set([
  "/",
  "/gallery",
  "/hotel",
  "/about",
  "/rooms",
  "/offers",
  "/dining",
  "/gardens",
  "/spa",
  "/experiences",
  "/location",
  "/contact",
  "/booking",
]);

const isHeroRoute = (pathname) =>
  heroRoutes.has(pathname) || pathname.startsWith("/book/");

export default function SiteHeader() {
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [overDarkBand, setOverDarkBand] = useState(() => isHeroRoute(location.pathname));
  const headerRef = useRef(null);
  const menuRef = useRef(null);
  const triggerRef = useRef(null);
  const { user } = useAuth();
  const { hotel } = useSiteContent();

  useLayoutEffect(() => {
    setOverDarkBand(isHeroRoute(location.pathname) && window.scrollY < 48);
  }, [location.pathname]);

  useEffect(() => {
    let frame = 0;

    const update = () => {
      frame = 0;
      const bands = Array.from(
        document.querySelectorAll(
          ".photo-hero, .cinematic-film--home, .cinematic-film--gallery, .page-hero, .booking-hero",
        ),
      );
      if (!bands.length) {
        setOverDarkBand(false);
        return;
      }
      const inDarkBand = bands.some((band) => {
        const rect = band.getBoundingClientRect();
        return rect.top <= 48 && rect.bottom > 80;
      });
      setOverDarkBand(inDarkBand);
    };

    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    const onPopState = () => setOpen(false);

    update();
    const syncTimer = window.setTimeout(update, 120);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    window.addEventListener("popstate", onPopState);
    return () => {
      window.clearTimeout(syncTimer);
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("popstate", onPopState);
    };
  }, [location.pathname]);

  useEffect(() => {
    setOpen(false);
  }, [location.key, location.pathname, location.hash]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (!headerRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => document.removeEventListener("pointerdown", onPointerDown, true);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;

    const header = headerRef.current;
    const previousOverflow = document.body.style.overflow;
    const main = document.getElementById("main-content");
    const footer = document.querySelector(".site-footer");
    document.body.style.overflow = "hidden";
    if (main) main.inert = true;
    if (footer) footer.inert = true;
    header?.querySelector(".grand-menu a")?.focus();

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        return;
      }
      if (event.key !== "Tab" || !header) return;

      const focusable = Array.from(
        header.querySelectorAll("a[href], button:not(:disabled)"),
      ).filter((element) => element.getClientRects().length > 0);
      if (!focusable.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      if (main) main.inert = false;
      if (footer) footer.inert = false;
      triggerRef.current?.focus();
    };
  }, [open]);

  
  
  useEffect(() => {
    if (!open) return undefined;
    const menu = menuRef.current;
    if (!menu) return undefined;

    const atBottom = () => menu.scrollTop + menu.clientHeight >= menu.scrollHeight - 2;
    let reachedBottom = atBottom();
    let touchStartY = 0;

    const onScroll = () => {
      if (atBottom()) reachedBottom = true;
    };
    const onWheel = (event) => {
      if (event.deltaY > 0 && reachedBottom && atBottom()) setOpen(false);
    };
    const onTouchStart = (event) => {
      touchStartY = event.touches[0]?.clientY ?? 0;
    };
    const onTouchMove = (event) => {
      const currentY = event.touches[0]?.clientY ?? touchStartY;
      const delta = touchStartY - currentY;
      if (delta > 0 && reachedBottom && atBottom()) setOpen(false);
    };

    menu.addEventListener("scroll", onScroll, { passive: true });
    menu.addEventListener("wheel", onWheel, { passive: true });
    menu.addEventListener("touchstart", onTouchStart, { passive: true });
    menu.addEventListener("touchmove", onTouchMove, { passive: true });
    return () => {
      menu.removeEventListener("scroll", onScroll);
      menu.removeEventListener("wheel", onWheel);
      menu.removeEventListener("touchstart", onTouchStart);
      menu.removeEventListener("touchmove", onTouchMove);
    };
  }, [open]);

  const dark = overDarkBand && !open;
  const accountPath = user ? "/dashboard" : "/login";

  return (
    <>
      <button
        type="button"
        className={`grand-menu-backdrop ${open ? "is-open" : ""}`}
        aria-label="Close navigation"
        aria-hidden={!open}
        tabIndex={open ? 0 : -1}
        onClick={() => setOpen(false)}
      />
      <header
        ref={headerRef}
        className={`grand-header ${dark ? "on-image" : "on-paper"} ${open ? "menu-expanded" : ""}`}
      >
        <div className="grand-header-bar">
          <div className="grand-header-start">
            <button
              type="button"
              className="grand-menu-toggle"
              ref={triggerRef}
              onClick={() => setOpen((value) => !value)}
              aria-expanded={open}
              aria-controls="grand-navigation"
              aria-label={open ? "Close menu" : "Open menu"}
            >
              {open ? <X size={16} strokeWidth={1.6} /> : <Menu size={16} strokeWidth={1.6} />}
              <span>{open ? "Close" : "Menu"}</span>
            </button>
          </div>

          <Link
            to="/"
            className="grand-wordmark"
            aria-label={`${hotel.name} — home`}
            onClick={() => setOpen(false)}
          >
            <span className="grand-wordmark-type">
              <small>THE</small>
              <strong>GRANDELLE</strong>
            </span>
          </Link>

          <div className="grand-header-end">
            <Link className="grand-book" to="/booking" onClick={() => setOpen(false)}>
              <span><span className="grand-book-full">Reserve a stay</span><span className="grand-book-short">Reserve</span></span>
              <ArrowUpRight size={13} strokeWidth={1.6} />
            </Link>

            <Link
              className="grand-account"
              aria-label={user ? "Your account" : "Sign in"}
              to={accountPath}
              onClick={() => setOpen(false)}
            >
              <UserRound size={14} strokeWidth={1.6} />
              <span>{user ? "Account" : "Sign in"}</span>
            </Link>
          </div>
        </div>

        <div
          id="grand-navigation"
          ref={menuRef}
          className={`grand-menu ${open ? "is-open" : ""}`}
          inert={!open}
        >
          <div className="grand-menu-note">
              <span className="eyebrow">Make yourself at home</span>
              <p>
                A quiet kind
                <br />
                <em>of grandeur.</em>
              </p>
              <span>{hotel.locality}</span>
            </div>
            <nav aria-label="Primary">
              {links.map(([to, label], index) => (
                <NavLink key={to} to={to} onClick={() => setOpen(false)}>
                  <small>{String(index + 1).padStart(2, "0")}</small>
                  <span>{label}</span>
                  <ArrowUpRight size={16} strokeWidth={1.6} />
                </NavLink>
              ))}
            </nav>
            <Link className="grand-menu-reserve" to="/booking" onClick={() => setOpen(false)}>
              Plan your stay <ArrowUpRight size={15} strokeWidth={1.6} />
            </Link>
        </div>
      </header>
    </>
  );
}
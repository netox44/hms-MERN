import { Link, NavLink, useLocation } from "react-router-dom";
import { Menu, X, LogIn, UserRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "../../context/AuthContext";

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const navRef = useRef(null);
  const { user, signOut } = useAuth();
  const location = useLocation();
  const close = () => setOpen(false);

  useEffect(() => {
    const onScroll = () => setOpen(false);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => close(), [location.key, location.pathname, location.hash]);

  useEffect(() => {
    if (!open) return undefined;
    const outside = (event) => { if (!navRef.current?.contains(event.target)) close(); };
    const escape = (event) => { if (event.key === "Escape") close(); };
    const back = () => close();
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", escape);
    window.addEventListener("popstate", back);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", escape);
      window.removeEventListener("popstate", back);
    };
  }, [open]);

  return (
    <header className={`navbar ${open ? "is-menu-open" : ""}`} ref={navRef}>
      {open && <button className="navbar-backdrop" type="button" aria-label="Close navigation" onClick={close} />}
      <div className="container navbar-inner">
        <Link to="/" className="navbar-logo" onClick={close}>
          <span className="logo-mark">G</span>
          <span>
            <strong>The Grandelle</strong>
            <small>HOTEL & RESORT</small>
          </span>
        </Link>

        <button
          className="navbar-menu-btn"
          type="button"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>

        <nav className="navbar-nav">
          <NavLink to="/" onClick={close}>Home</NavLink>
          <NavLink to="/rooms" onClick={close}>Rooms</NavLink>
          <NavLink to="/about" onClick={close}>About</NavLink>
          <NavLink to="/contact" onClick={close}>Contact</NavLink>
          {user ? (
            <>
              <NavLink to="/dashboard" onClick={close}>
                <UserRound size={15} /> Dashboard
              </NavLink>
              <button
                className="nav-login"
                type="button"
                onClick={() => {
                  signOut();
                  close();
                }}
              >
                Sign out
              </button>
            </>
          ) : (
            <Link to="/login" className="nav-login" onClick={close}>
              <LogIn size={15} /> Sign in
            </Link>
          )}
          {!user && (
            <Link
              to="/register"
              className="btn btn-primary nav-book"
              onClick={close}
            >
              Book a Stay
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
import { useEffect, useRef, useState } from "react";

export default function CinematicVideo({
  src,
  poster,
  variant = "home",
  eyebrow,
  title,
  topRight,
  className = "",
}) {
  const isHero = variant === "home" || variant === "gallery";
  const sectionRef = useRef(null);
  const videoRef = useRef(null);
  const [requested, setRequested] = useState(isHero);
  const [inView, setInView] = useState(isHero);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [failed, setFailed] = useState(false);
  const [videoReady, setVideoReady] = useState(false);

  useEffect(() => {
    setVideoReady(false);
    setFailed(false);
  }, [src]);

  useEffect(() => {
    const query = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!query) return undefined;
    const sync = () => setReducedMotion(query.matches);
    sync();
    query.addEventListener?.("change", sync);
    return () => query.removeEventListener?.("change", sync);
  }, []);

  useEffect(() => {
    if (reducedMotion) return undefined;
    const node = sectionRef.current;
    if (!node) return undefined;

    if (typeof window.IntersectionObserver !== "function") {
      setRequested(true);
      setInView(true);
      return undefined;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setRequested(true);
        setInView(entry.isIntersecting);
      },
      { threshold: 0.05, rootMargin: "650px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [reducedMotion]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || reducedMotion || failed) return undefined;
    if (video.readyState >= 2) setVideoReady(true);
    if (inView) {
      const attempt = video.play();
      if (attempt?.catch) attempt.catch(() => {});
    } else {
      video.pause();
    }
    return undefined;
  }, [failed, inView, reducedMotion, requested]);

  const titleId = `cinematic-${variant}-title`;

  return (
    <section
      ref={sectionRef}
      className={`cinematic-film cinematic-film--${variant} ${videoReady ? "has-video" : ""} ${className}`.trim()}
      aria-labelledby={titleId}
    >
      <div className="cinematic-film-media">
        <img
          className="cinematic-film-poster"
          src={poster}
          alt=""
          loading={isHero ? "eager" : "lazy"}
          fetchPriority={isHero ? "high" : "auto"}
          decoding="async"
          aria-hidden="true"
        />
        {!reducedMotion && !failed && (
          <video
            ref={videoRef}
            className={`cinematic-film-video ${videoReady ? "is-ready" : ""}`}
            poster={poster}
            src={requested ? src : undefined}
            autoPlay={isHero}
            muted
            loop
            playsInline
            preload={isHero ? "auto" : requested ? "metadata" : "none"}
            onLoadedData={() => setVideoReady(true)}
            onCanPlay={() => setVideoReady(true)}
            onError={() => setFailed(true)}
            aria-hidden="true"
            tabIndex={-1}
          />
        )}
        <div className="cinematic-film-grade" aria-hidden="true" />
      </div>

      {topRight && (
        <div className="cinematic-film-top-meta">
          <span>{topRight}</span>
        </div>
      )}

      <div className="cinematic-film-copy">
        {eyebrow && <span className="cinematic-film-eyebrow">{eyebrow}</span>}
        {variant === "home" ? (
          <h1 id={titleId} className="cinematic-film-title">
            <span className="cinematic-film-the">THE</span>
            <span className="cinematic-film-name">GRANDELLE</span>
          </h1>
        ) : (
          <h1 id={titleId} className="cinematic-film-title is-gallery">
            {title}
          </h1>
        )}
      </div>
    </section>
  );
}
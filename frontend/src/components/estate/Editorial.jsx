import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import Reveal from "./Reveal";

export function SectionHeading({
  eyebrow,
  title,
  intro,
  align = "left",
  action,
  light = false,
  pills,
}) {
  return (
    <div
      className={`section-heading ${align === "center" ? "is-center" : ""} ${light ? "is-light" : ""}`}
    >
      <Reveal className="section-heading-copy">
        {eyebrow && <span className={`eyebrow ${light ? "is-light" : ""}`}>{eyebrow}</span>}
        <h2>{title}</h2>
        {intro && <p>{intro}</p>}
        {Array.isArray(pills) && pills.length > 0 && (
          <div className="section-heading-pills">
            {pills.map((pill) => (
              <span key={pill} className="section-heading-pill">
                {pill}
              </span>
            ))}
          </div>
        )}
      </Reveal>
      {action && (
        <Reveal className="section-heading-action" delay={80}>
          <Link to={action.to} className="text-link">
            {action.label} <ArrowRight size={15} strokeWidth={1.5} />
          </Link>
        </Reveal>
      )}
    </div>
  );
}

export function PageHero({ image, eyebrow, title, intro, meta, children }) {
  return (
    <section className="page-hero">
      <div
        className="page-hero-image"
        style={{ backgroundImage: `url(${image})` }}
        role="img"
        aria-label={title}
      />
      <div className="page-hero-shade" />
      <div className="page-hero-inner">
        <div className="page-hero-copy">
          {eyebrow && <span className="eyebrow is-light">{eyebrow}</span>}
          <h1>{title}</h1>
          {intro && <p>{intro}</p>}
          {children}
        </div>
        {meta && <div className="page-hero-meta">{meta}</div>}
      </div>
    </section>
  );
}

export function FeatureSplit({ image, alt, eyebrow, title, children, reverse = false, note }) {
  return (
    <div className={`feature-split ${reverse ? "is-reverse" : ""}`}>
      <Reveal className="feature-image">
        <img src={image} alt={alt} loading="lazy" decoding="async" />
        {note && <span className="feature-image-note">{note}</span>}
      </Reveal>
      <Reveal className="feature-copy" delay={90}>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h2>{title}</h2>
        {children}
      </Reveal>
    </div>
  );
}
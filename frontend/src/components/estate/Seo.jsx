import { useEffect } from "react";

const setMeta = (name, content, attribute = "name") => {
  if (!content) return;
  let element = document.head.querySelector(`meta[${attribute}="${name}"]`);
  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attribute, name);
    document.head.appendChild(element);
  }
  element.setAttribute("content", content);
};

export default function Seo({
  title,
  description,
  image,
  type = "website",
  jsonLd,
  noIndex = false,
}) {
  useEffect(() => {
    const site = "The Grandelle";
    const fullTitle = title ? `${title} — ${site}` : `${site} · Heritage Hotel & Gardens, Karachi`;
    document.title = fullTitle;

    setMeta("description", description);
    setMeta("og:title", fullTitle, "property");
    setMeta("og:description", description, "property");
    setMeta("og:type", type, "property");
    setMeta("og:site_name", site, "property");
    if (image) setMeta("og:image", image, "property");
    setMeta("twitter:card", "summary_large_image");
    setMeta("twitter:title", fullTitle);
    setMeta("twitter:description", description);
    if (image) setMeta("twitter:image", image);
    setMeta("robots", noIndex ? "noindex, nofollow" : "index, follow");

    const canonicalHref =
      typeof window !== "undefined" ? window.location.href.split("?")[0] : "";
    if (canonicalHref) {
      let canonical = document.head.querySelector('link[rel="canonical"]');
      if (!canonical) {
        canonical = document.createElement("link");
        canonical.setAttribute("rel", "canonical");
        document.head.appendChild(canonical);
      }
      canonical.setAttribute("href", canonicalHref);
    }

    const scriptId = "grandelle-page-schema";
    const existing = document.getElementById(scriptId);
    if (existing) existing.remove();
    if (jsonLd) {
      const script = document.createElement("script");
      script.type = "application/ld+json";
      script.id = scriptId;
      script.textContent = JSON.stringify(jsonLd);
      document.head.appendChild(script);
    }

    return () => {
      const schema = document.getElementById(scriptId);
      if (schema) schema.remove();
    };
  }, [title, description, image, type, jsonLd, noIndex]);

  return null;
}

import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Images } from "lucide-react";
import Reveal from "./Reveal";
import { SectionHeading } from "./Editorial";
import GalleryLightbox from "./GalleryLightbox";


export default function GalleryGrid({ items, categories, showHeading = true, limit }) {
  const [filter, setFilter] = useState("All");
  const [openIndex, setOpenIndex] = useState(null);

  const filtered = useMemo(() => {
    const list =
      filter === "All" ? items : items.filter((item) => item.category === filter);
    return typeof limit === "number" ? list.slice(0, limit) : list;
  }, [filter, items, limit]);

  const allTabs = categories || ["All", ...Array.from(new Set(items.map((item) => item.category)))];
  
  
  const tabs = useMemo(() => {
    const present = new Set(items.map((item) => item.category));
    return allTabs.filter((category) => category === "All" || present.has(category));
  }, [allTabs, items]);

  useEffect(() => {
    if (filter !== "All" && !items.some((item) => item.category === filter)) {
      setFilter("All");
    }
  }, [filter, items]);

  return (
    <div className="gallery-block">
      {showHeading && (
        <SectionHeading
          eyebrow="The house in pictures"
          title="A visual journal"
          intro="Light, stone, water and the small details that make a stay. Photographed across the property and through the seasons."
        />
      )}

      <div className="gallery-toolbar">
        <div className="gallery-filter" role="tablist" aria-label="Filter gallery">
          {tabs.map((category) => (
            <button
              key={category}
              type="button"
              role="tab"
              aria-selected={filter === category}
              aria-controls="gallery-grid"
              className={filter === category ? "is-active" : ""}
              onClick={() => {
                setFilter(category);
                setOpenIndex(null);
              }}
            >
              {category}
            </button>
          ))}
        </div>
        <span className="gallery-count" aria-live="polite">
          {filtered.length} {filtered.length === 1 ? "image" : "images"}
        </span>
      </div>

      {filtered.length ? (
        <div className="gallery-grid" id="gallery-grid">
          {filtered.map((item, index) => {
            const sizes = ["is-large", "is-wide", "is-tall", "is-small", "is-thin", "is-long"];
            const size = index === 0 ? "is-large" : item.tall ? "is-tall" : sizes[index % sizes.length];
            return (
            <Reveal
              as="button"
              type="button"
              key={`${item.src}-${index}`}
              className={`gallery-tile ${size}`}
              delay={Math.min(index * 26, 220)}
              onClick={() => setOpenIndex(index)}
              aria-label={`Open ${item.title}`}
            >
              <img src={item.src} alt={item.title} loading="lazy" decoding="async" />
              <span className="gallery-tile-index" aria-hidden="true">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="gallery-tile-info">
                <small>{item.category}</small>
                <strong>{item.title}</strong>
                <span className="gallery-tile-arrow">
                  <ArrowUpRight size={16} strokeWidth={1.4} />
                </span>
              </span>
            </Reveal>
            );
          })}
        </div>
      ) : (
        <div className="gallery-empty">
          <span className="gallery-empty-icon" aria-hidden="true">
            <Images size={24} strokeWidth={1.4} />
          </span>
          <h3>No images in this collection yet</h3>
          <p>Choose another category to continue through the gallery.</p>
          <button type="button" className="btn-estate is-dark" onClick={() => setFilter("All")}>
            View all images
          </button>
        </div>
      )}

      {openIndex !== null && (
        <GalleryLightbox
          items={filtered}
          index={openIndex}
          onChange={setOpenIndex}
          onClose={() => setOpenIndex(null)}
        />
      )}
    </div>
  );
}

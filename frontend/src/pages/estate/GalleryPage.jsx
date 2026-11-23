import { useEffect, useMemo, useState } from "react";
import Seo from "../../components/estate/Seo";
import CinematicVideo from "../../components/estate/CinematicVideo";
import Reveal from "../../components/estate/Reveal";
import GalleryGrid from "../../components/estate/GalleryGrid";
import { useSiteContent } from "../../context/SiteContentContext";
import { getMedia } from "../../services/mediaService";
const labels = {
  hotel: "The House",
  rooms: "Rooms",
  dining: "Dining",
  gardens: "Gardens & Pool",
  wellness: "Wellness",
  experiences: "Experiences",
  gallery: "The House"
};
export default function GalleryPage() {
  const {
    images,
    gallery,
    text
  } = useSiteContent();
  const [media, setMedia] = useState([]);
  useEffect(() => {
    let active = true;
    getMedia().then(response => {
      if (!active) return;
      const list = Array.isArray(response?.media) ? response.media : [];
      setMedia(list);
    }).catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  const items = useMemo(() => {
    const uploaded = media.map(item => ({
      src: item.imageUrl,
      title: item.title,
      category: labels[item.category] || "The House"
    }));
    const seen = new Set(uploaded.map(item => item.src));
    const curated = gallery.filter(item => !seen.has(item.src));
    return [...uploaded, ...curated];
  }, [media, gallery]);
  const categories = ["All", "The House", "Rooms", "Dining", "Gardens & Pool", "Wellness", "Experiences"];
  return <div className="page-estate page-gallery">
      <Seo title={text("GalleryPage.9c30a3485a", "Gallery")} description={text("GalleryPage.ed92422eba", "Browse the hotel's curated illustrative imagery and photographs uploaded by the hotel team.")} image={images.exterior} />

      <CinematicVideo
        src="/videos/grandelle-house.mp4"
        poster="/videos/grandelle-house-poster.jpg"
        variant="gallery"
        eyebrow={text("GalleryPage.9c30a3485a", "Gallery")}
        title={text("GalleryPage.filmTitle", "A Closer Look at Your Stay")}
      />

      <section className="gallery-intro section-pad">
        <div className="estate-container gallery-intro-grid">
          <Reveal className="gallery-intro-heading">
            <span className="eyebrow">{text("GalleryPage.introEyebrow", "The house in pictures")}</span>
            <h2>{text("GalleryPage.5a47c007ef", "A house")}<br /><em>{text("GalleryPage.7a6dfb691d", "in pictures.")}</em></h2>
          </Reveal>
          <Reveal className="gallery-intro-copy" delay={90}>
            <p className="lede">{text("GalleryPage.5065c69fd1", "A considered look at the house, its rooms and the grounds.")}</p>
            <div className="gallery-intro-meta">
              <span>{items.length}{text("GalleryPage.f514e12eac", " images")}</span>
              <span>{text("GalleryPage.18792e09ed", "Hotel media library")}</span>
              <span>{text("GalleryPage.36bf13eca4", "Illustrative editorial imagery")}</span>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="section-pad gallery-collection">
        <div className="estate-container">
          <GalleryGrid items={items} categories={categories} showHeading={false} />
        </div>
      </section>

    </div>;
}

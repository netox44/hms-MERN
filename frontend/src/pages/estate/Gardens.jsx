import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import Seo from "../../components/estate/Seo";
import Reveal from "../../components/estate/Reveal";
import { PageHero, SectionHeading } from "../../components/estate/Editorial";
import GalleryGrid from "../../components/estate/GalleryGrid";
import ServiceCatalogue from "../../components/estate/ServiceCatalogue";
import { images, gallery } from "../../data/site";
import { useSiteContent } from "../../context/SiteContentContext";
export default function Gardens() {
  const {
    images,
    gallery,
    text
  } = useSiteContent();
  const gardenGallery = gallery.filter(item => item.category === "Gardens & Pool");
  return <div className="page-estate page-gardens">
      <Seo title={text("Gardens.6f9eed8275", "Gardens & Facilities")} description={text("Gardens.3380162727", "Explore outdoor spaces and facilities currently listed by The Grandelle.")} image={images.pool} />
      <PageHero image={images.pool} eyebrow={text("Gardens.79ea38f045", "Outdoor spaces")} title={<>{text("Gardens.57ff7208dc", "A little room")}<br /><em>{text("Gardens.6aba08728b", "to breathe.")}</em></>} intro={text("Gardens.ebdb654f39", "Discover the outdoor spaces and facilities that shape a stay at The Grandelle.")} meta={<><span>{text("Gardens.533d0c164a", "Hotel facilities")}</span><span>{text("Gardens.cfcc6d321e", "Current listings")}</span><span>{text("Gardens.3fad6560cf", "Guest information")}</span></>} />
      <section className="section-pad">
        <div className="estate-container gardens-intro">
          <Reveal>
            <span className="eyebrow">{text("Gardens.0fd0ae16d4", "The grounds")}</span>
            <h2>{text("Gardens.967e947341", "Space to slow")}<br /><em>{text("Gardens.c0692c8e10", "the day down.")}</em></h2>
          </Reveal>
          <Reveal className="gardens-intro-copy" delay={90}>
            <p className="lede">{text("Gardens.9cfd6e31f0", "Time outdoors can be a welcome part of a hotel stay.")}</p>
            <p>{text("Gardens.6a20fee48b", "From quiet corners to open-air spaces, these are the places to slow down and take in the day.")}</p>
            <Link to="/contact?subject=Facilities%20enquiry" className="text-link">{text("Gardens.629760fcaa", "Ask about facilities ")}<ArrowUpRight size={15} /></Link>
          </Reveal>
        </div>
      </section>
      <section className="section-pad">
        <div className="estate-container">
          <SectionHeading eyebrow={text("Gardens.a7619994a0", "Outdoor spaces")} title={text("Gardens.130af10529", "Facilities & outdoor spaces")} intro={text("Gardens.6fdc93ff8c", "A closer look at the facilities and outdoor spaces available during your stay.")} />
          <ServiceCatalogue categories={["facility", "outdoor"]} emptyTitle={text("Gardens.e81e4e2991", "No facilities listed")} emptyText={text("Gardens.e1860c6cb4", "Please contact us for current facility information.")} />
        </div>
      </section>
      {gardenGallery.length > 0 && <section className="section-pad gardens-gallery-section">
          <div className="estate-container">
            <GalleryGrid items={gardenGallery} showHeading categories={["All", "Gardens & Pool"]} />
          </div>
        </section>}
    </div>;
}

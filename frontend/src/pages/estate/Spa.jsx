import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import Seo from "../../components/estate/Seo";
import Reveal from "../../components/estate/Reveal";
import { PageHero, SectionHeading } from "../../components/estate/Editorial";
import ServiceCatalogue from "../../components/estate/ServiceCatalogue";
import { images } from "../../data/site";
import { useSiteContent } from "../../context/SiteContentContext";
export default function Spa() {
  const {
    images,
    text
  } = useSiteContent();
  return <div className="page-estate page-spa">
      <Seo title={text("Spa.3ac645f1d4", "Wellness")} description={text("Spa.468a1a5de0", "View wellness and spa services currently published by The Grandelle.")} image={images.spa} />
      <PageHero image={images.spa} eyebrow={text("Spa.3ac645f1d4", "Wellness")} title={<>{text("Spa.fb24ef6c8a", "Make room")}<br /><em>{text("Spa.559639d2b4", "to unwind.")}</em></>} intro={text("Spa.28fd7df451", "Explore the wellness services available at The Grandelle, from quiet rituals to dedicated treatments.")} meta={<><span>{text("Spa.1fce066f39", "Wellness catalogue")}</span><span>{text("Spa.cfcc6d321e", "Current listings")}</span><span>{text("Spa.f41cedeb6b", "Enquiry-based booking")}</span></>} />
      <section className="section-pad">
        <div className="estate-container spa-intro">
          <Reveal>
            <span className="eyebrow">{text("Spa.46b5fe5270", "A considered pause")}</span>
            <h2>{text("Spa.2040eecb35", "Time for")}<br /><em>{text("Spa.17ddec5322", "yourself.")}</em></h2>
          </Reveal>
          <Reveal className="spa-intro-copy" delay={90}>
            <p className="lede">{text("Spa.a5e54c92a9", "A restful stay can take many forms, from a quiet moment to a dedicated treatment.")}</p>
            <p>{text("Spa.a3e9db5a02", "Contact the team to plan a treatment and confirm appointment times before you arrive.")}</p>
            <Link to="/contact?subject=Wellness%20enquiry" className="text-link">{text("Spa.8a2f85cd20", "Contact the hotel ")}<ArrowUpRight size={15} /></Link>
          </Reveal>
        </div>
      </section>
      <section className="spa-treatments-section">
        <div className="estate-container">
          <SectionHeading eyebrow={text("Spa.49bcdca3d6", "Current services")} title={text("Spa.f1a1180599", "Wellness & spa")} intro={text("Spa.53581885e5", "A considered collection of treatments and facilities for your stay.")} light />
          <ServiceCatalogue category="wellness" emptyTitle={text("Spa.28e3530b1b", "No wellness services listed")} emptyText={text("Spa.74d25e7802", "Please contact us for current treatments and availability.")} />
        </div>
      </section>
      <section className="section-pad">
        <div className="estate-container spa-gallery">
          <Reveal><img src={images.spaAlt} alt={text("Spa.69e36b0078", "A calm wellness interior, used as illustrative imagery")} loading="lazy" /></Reveal>
          <Reveal delay={80}><img src={images.spaDetail} alt={text("Spa.8587d60caf", "Wellness-inspired details, used as illustrative imagery")} loading="lazy" /></Reveal>
          <Reveal className="spa-gallery-copy" delay={140}>
            <span className="eyebrow">{text("Spa.ee79c420a6", "Plan your visit")}</span>
            <h2>{text("Spa.758b8188e1", "Details before arrival.")}</h2>
            <p>{text("Spa.250a68a5ca", "Reserve your treatment before arrival and the team will confirm the details.")}</p>
          </Reveal>
        </div>
      </section>
    </div>;
}

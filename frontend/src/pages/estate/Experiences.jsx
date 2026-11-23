import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import Seo from "../../components/estate/Seo";
import Reveal from "../../components/estate/Reveal";
import { PageHero, SectionHeading } from "../../components/estate/Editorial";
import ServiceCatalogue from "../../components/estate/ServiceCatalogue";
import { images } from "../../data/site";
import { useSiteContent } from "../../context/SiteContentContext";
export default function Experiences() {
  const {
    images,
    text
  } = useSiteContent();
  return <div className="page-estate page-experiences">
      <Seo title={text("Experiences.fa21c55066", "Experiences & Activities")} description={text("Experiences.0268c9d978", "Discover hotel experiences and activities currently published by The Grandelle.")} image={images.garden} />
      <PageHero image={images.garden} eyebrow={text("Experiences.5227125821", "Experiences")} title={<>{text("Experiences.c718be4168", "Choose your")}<br /><em>{text("Experiences.2288a0fb25", "own pace.")}</em></>} intro={text("Experiences.32f3b6a945", "Explore activities and experiences at The Grandelle, from quiet afternoons to days out.")} meta={<><span>{text("Experiences.a1c5f7bc2e", "Guest experiences")}</span><span>{text("Experiences.b4b8de30fd", "Current availability")}</span><span>{text("Experiences.04fcd2bfb7", "On request")}</span></>} />
      <section className="section-pad">
        <div className="estate-container">
          <SectionHeading eyebrow={text("Experiences.b965ae66fc", "Explore")} title={text("Experiences.32a8762bad", "Experiences & activities")} intro={text("Experiences.c37129202a", "A selection of experiences to enjoy during your stay. Choose an item to send an enquiry.")} />
          <ServiceCatalogue category="experience" emptyTitle={text("Experiences.fc9bc61c3a", "No experiences listed")} emptyText={text("Experiences.03c0fb411d", "Please contact us for current activities.")} />
        </div>
      </section>
      <section className="experiences-seasonal">
        <div className="estate-container experiences-seasonal-inner">
          <Reveal>
            <span className="eyebrow is-light">{text("Experiences.de3abfbbd1", "Plan around your stay")}</span>
            <h2>{text("Experiences.950b037d8a", "Make time for")}<br /><em>{text("Experiences.58adbe60c3", "what matters.")}</em></h2>
          </Reveal>
          <Reveal className="seasonal-list" delay={90}>
            <p>{text("Experiences.11f659edaf", "Schedules and seasonal activities can change. Ask the hotel team about current offerings, age requirements and advance reservations.")}</p>
            <Link to="/contact?subject=Experiences%20enquiry" className="btn-estate is-light">{text("Experiences.49a875d0ac", "Ask about activities ")}<ArrowUpRight size={16} /></Link>
          </Reveal>
        </div>
      </section>
    </div>;
}

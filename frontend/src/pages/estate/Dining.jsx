import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import Seo from "../../components/estate/Seo";
import Reveal from "../../components/estate/Reveal";
import { PageHero, SectionHeading } from "../../components/estate/Editorial";
import ServiceCatalogue from "../../components/estate/ServiceCatalogue";
import { images } from "../../data/site";
import { useSiteContent } from "../../context/SiteContentContext";
export default function Dining() {
  const {
    images,
    text
  } = useSiteContent();
  return <div className="page-estate page-dining">
      <Seo title={text("Dining.dd2e0a1464", "Dining")} description={text("Dining.98fef4924c", "Explore the dining venues and food experiences currently published by The Grandelle.")} image={images.dining} />
      <PageHero image={images.dining} eyebrow={text("Dining.dd2e0a1464", "Dining")} title={<>{text("Dining.261b1793b6", "A place for")}<br /><em>{text("Dining.5e06e89785", "good company.")}</em></>} intro={text("Dining.05ace158d3", "Discover the dining options at The Grandelle, from leisurely breakfasts to evening tables.")} meta={<><span>{text("Dining.d31156e14a", "Dining catalogue")}</span><span>{text("Dining.b4b8de30fd", "Current availability")}</span><span>{text("Dining.4e642007ba", "Guest enquiries")}</span></>} />
      <section className="section-pad">
        <div className="estate-container">
          <div className="dining-philosophy">
            <Reveal>
              <span className="eyebrow">{text("Dining.097f4d0114", "At the table")}</span>
              <h2>{text("Dining.f0c7dbf597", "Food brings")}<br /><em>{text("Dining.3b24d16188", "people together.")}</em></h2>
            </Reveal>
            <Reveal className="dining-philosophy-copy" delay={90}>
              <p className="lede">{text("Dining.5967c81c35", "The Grandelle’s dining programme brings people together around the table.")}</p>
              <p>{text("Dining.ab133381a6", "For current menus, dietary requirements, table arrangements and private dining, contact the team directly.")}</p>
              <Link to="/contact?subject=Dining%20enquiry" className="text-link">{text("Dining.08204ef792", "Make a dining enquiry ")}<ArrowUpRight size={15} /></Link>
            </Reveal>
          </div>
        </div>
      </section>
      <section className="section-pad dining-venues">
        <div className="estate-container">
          <SectionHeading eyebrow={text("Dining.fa55460896", "Our restaurants")} title={text("Dining.636a30b032", "Dining & restaurants")} intro={text("Dining.dbabd1d27e", "A selection of dining venues and food experiences to enjoy during your stay.")} />
          <ServiceCatalogue category="dining" emptyTitle={text("Dining.bdcbaeacb2", "No dining venues listed")} emptyText={text("Dining.197dca06f3", "Please contact us for current dining options.")} />
        </div>
      </section>
    </div>;
}

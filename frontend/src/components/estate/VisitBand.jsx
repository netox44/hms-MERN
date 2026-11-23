import { Link } from "react-router-dom";
import { ArrowUpRight, MapPin } from "lucide-react";
import Reveal from "./Reveal";
import { images } from "../../data/site";
import { useSiteContent } from "../../context/SiteContentContext";
export default function VisitBand({
  image = images.exteriorAlt
}) {
  const {
    images,
    hotel,
    text
  } = useSiteContent();
  return <section className="visit-band">
      <div className="visit-band-image">
        <img src={image} alt={text("VisitBand.0dfbe05485", "Hotel architecture and exterior, illustrative imagery")} loading="lazy" decoding="async" />
      </div>
      <div className="visit-band-copy">
        <Reveal>
          <span className="eyebrow">{text("VisitBand.e6c8f0dc1e", "Finding The Grandelle")}</span>
          <h2>{hotel.locality}</h2>
          <p>{text("VisitBand.6315306eef", "Find us in Karachi, with directions and arrival details available through our location page or the hotel team.")}</p>
        </Reveal>
        <Reveal className="visit-band-details" delay={90}>
          <div><MapPin size={17} strokeWidth={1.5} /><span>{hotel.address}</span></div>
        </Reveal>
        <Reveal delay={150}>
          <Link to="/location" className="text-link">{text("VisitBand.29a60ca950", "Location & arrival information ")}<ArrowUpRight size={15} strokeWidth={1.5} /></Link>
        </Reveal>
      </div>
    </section>;
}

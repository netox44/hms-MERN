import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, Compass, HeartHandshake, Leaf, ShieldCheck } from "lucide-react";
import Seo from "../../components/estate/Seo";
import Reveal from "../../components/estate/Reveal";
import { PageHero, SectionHeading, FeatureSplit } from "../../components/estate/Editorial";
import VisitBand from "../../components/estate/VisitBand";
import { images, hotel } from "../../data/site";
import { useSiteContent } from "../../context/SiteContentContext";
export default function Hotel() {
  const {
    images,
    hotel,
    text
  } = useSiteContent();
  const values = [[HeartHandshake, text("Hotel.07b289db76", "Personal hospitality"), text("Hotel.a737a48a45", "A welcoming team, thoughtful details and clear communication at every stage of a stay.")], [Leaf, text("Hotel.01ab3fdf3f", "Room to unwind"), text("Hotel.b3f68ba694", "Spaces and experiences designed to make time away feel calm, comfortable and restorative.")], [ShieldCheck, text("Hotel.538555676e", "Care in the details"), text("Hotel.d4990a65f2", "Guest requests, room readiness and service expectations are handled with attention and care.")], [Compass, text("Hotel.2958199937", "Rooted in Karachi"), text("Hotel.a0c4e59067", "A hotel experience shaped by its city, its guests and the people who look after the property.")]];
  const moments = [[text("Hotel.ddfe163345", "01"), text("Hotel.342a85758a", "Arrive"), text("Hotel.a9b129267d", "Get the information you need before travelling, from directions to check-in arrangements.")], [text("Hotel.bcac9d1d8e", "02"), text("Hotel.52072e3b76", "Settle in"), text("Hotel.48beda8866", "Choose from the rooms available for your stay.")], [text("Hotel.3ea6c91e24", "03"), text("Hotel.54135155f8", "Make it yours"), text("Hotel.154453598a", "Explore available services and share any requests with the team.")], [text("Hotel.798f861ee7", "04"), text("Hotel.925338de78", "Stay connected"), text("Hotel.f883ba5163", "Manage eligible reservations and keep track of your stay from your guest account.")]];
  return <div className="page-estate page-hotel">
      <Seo title={text("Hotel.a424a5b26f", "The House — Our Story & Hospitality")} description={text("Hotel.46e6ad022f", "Discover The Grandelle's approach to thoughtful hospitality, live room inventory and guest services in Karachi.")} image={images.courtyard} />
      <PageHero image={images.courtyard} eyebrow={text("Hotel.d72c64cead", "The house")} title={<>{text("Hotel.f574a23e0a", "A place to pause,")}<br /><em>{text("Hotel.f96e38df80", "and feel at home.")}</em></>} intro={hotel.story} meta={<><span>{hotel.locality}</span><span>{text("Hotel.8d46354166", "Thoughtful hospitality")}</span><span>{text("Hotel.693a505831", "Guest-first service")}</span></>} />
      <section className="section-pad">
        <div className="estate-container">
          <div className="hotel-intro">
            <Reveal className="hotel-intro-title">
              <span className="eyebrow">{text("Hotel.f09011b0e8", "Our approach")}</span>
              <h2>{text("Hotel.2322e841f7", "Hospitality that")}<br /><em>{text("Hotel.fc3bbcc481", "feels considered.")}</em></h2>
            </Reveal>
            <Reveal className="hotel-intro-copy" delay={90}>
              <p className="lede">{text("Hotel.8f6aac1434", " A good stay begins with the essentials: a room that is ready, information that is clear and people who are easy to reach. ")}</p>
              <p>{text("Hotel.3304bdb8cf", " The Grandelle brings room information, reservations and guest services together in one place, so everything you need for your stay is easy to find. ")}</p>
              <p>{text("Hotel.10143b39b3", " From the first enquiry to the final departure, the aim is simple: make each part of the experience feel straightforward, personal and well looked after. ")}</p>
            </Reveal>
          </div>
          <div className="hotel-stats">
            {[["Live", "room inventory"], ["Clear", "reservation details"], ["Personal", "guest services"], ["Direct", "team communication"]].map(([value, label], index) => <Reveal className="hotel-stat" key={label} delay={index * 60}>
                <strong>{value}</strong>
                <span>{label}</span>
              </Reveal>)}
          </div>
        </div>
      </section>
      <section className="hotel-architecture">
        <div className="estate-container">
          <FeatureSplit image={images.exteriorAlt} alt={text("Hotel.3e09d64a21", "Illustrative hotel exterior")} eyebrow={text("Hotel.04535aee24", "The experience")} title={text("Hotel.04c1580181", "Comfort, without complication")}>
            <p>{text("Hotel.f089645bd5", " Well-presented spaces, useful information and responsive service should work together without getting in the way of the stay. ")}</p>
            <p>{text("Hotel.a13a37cbad", " Room descriptions, nightly pricing, guest capacity and photography are all here to help you plan your stay. Choose your dates and we will check availability. ")}</p>
            <ul className="ticks">
              <li>{text("Hotel.85e0305790", "Room and category details")}</li>
              <li>{text("Hotel.48f4a285d2", "Date-based availability checks")}</li>
              <li>{text("Hotel.bbce596243", "Guest accounts and reservation history")}</li>
              <li>{text("Hotel.6126a2288b", "Services and offers")}</li>
            </ul>
          </FeatureSplit>
        </div>
      </section>
      <section className="section-pad">
        <div className="estate-container">
          <SectionHeading eyebrow={text("Hotel.0bf35d7f35", "A stay, in four moments")} title={text("Hotel.81185db35f", "From arrival to departure")} intro={text("Hotel.107ddc9990", "A clear journey for guests, supported by the hotel's operations team.")} />
          <div className="timeline">
            {moments.map(([number, title, copy], index) => <Reveal className="timeline-item" key={number} delay={index * 80}>
                <span className="timeline-year">{number}</span>
                <div><h3>{title}</h3><p>{copy}</p></div>
                <span className="timeline-index">{text("Hotel.b6589fc6ab", "0")}{index + 1}</span>
              </Reveal>)}
          </div>
        </div>
      </section>
      <section className="hotel-values">
        <div className="estate-container">
          <SectionHeading eyebrow={text("Hotel.8e30f13218", "What matters here")} title={text("Hotel.244deee57a", "The principles behind the stay")} light />
          <div className="values-grid">
            {values.map(([Icon, title, copy], index) => <Reveal className="value-card" key={title} delay={index * 70}>
                <Icon size={24} strokeWidth={1.2} />
                <h3>{title}</h3>
                <p>{copy}</p>
              </Reveal>)}
          </div>
        </div>
      </section>
      <section className="section-pad">
        <div className="estate-container">
          <div className="hotel-gallery-head">
            <SectionHeading eyebrow={text("Hotel.bd39ff779e", "A closer look")} title={text("Hotel.3dd1955f9a", "The house, unhurried")} />
            <Link to="/gallery" className="text-link">{text("Hotel.5ede89afa9", "Full gallery ")}<ArrowUpRight size={15} strokeWidth={1.5} /></Link>
          </div>
          <div className="hotel-gallery">
            <Reveal><img src={images.lobby} alt={text("Hotel.9c80dad2a6", "Illustrative hotel interior")} loading="lazy" /></Reveal>
            <Reveal delay={80}><img src={images.verandah} alt={text("Hotel.81c762ce3b", "Illustrative hotel seating area")} loading="lazy" /></Reveal>
            <Reveal delay={160}><img src={images.garden} alt={text("Hotel.f005a277a9", "Illustrative landscaped garden")} loading="lazy" /></Reveal>
          </div>
          <div className="hotel-cta-line">
            <div><span className="eyebrow">{text("Hotel.672e5e5244", "Come and see")}</span><h2>{text("Hotel.e8c8571569", "Find your room")}</h2></div>
            <div>
              <p>{text("Hotel.4ca6cb18b6", "Browse the rooms available for your dates.")}</p>
              <Link to="/rooms" className="btn-estate is-dark">{text("Hotel.5b2448a01a", "Rooms & suites ")}<ArrowRight size={16} strokeWidth={1.5} /></Link>
            </div>
          </div>
        </div>
      </section>
      <VisitBand image={images.arrival} />
    </div>;
}

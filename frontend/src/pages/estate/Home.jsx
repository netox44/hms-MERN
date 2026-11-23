import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  BedDouble,
  CalendarCheck,
  CalendarDays,
  Compass,
  ShieldCheck,
  Sparkles,
  Sun,
  Waves,
} from "lucide-react";
import Seo from "../../components/estate/Seo";
import PhotoHero from "../../components/estate/PhotoHero";
import CinematicVideo from "../../components/estate/CinematicVideo";
import HouseJournal from "../../components/estate/HouseJournal";
import Reveal from "../../components/estate/Reveal";
import { SectionHeading, FeatureSplit } from "../../components/estate/Editorial";
import RoomCard from "../../components/estate/RoomCard";
import VisitBand from "../../components/estate/VisitBand";
import { useRooms } from "../../hooks/useRooms";
import { getServices } from "../../services/serviceService";
import { useSiteContent } from "../../context/SiteContentContext";
import { useAuth } from "../../context/AuthContext";
import { getServiceBookingEligibility } from "../../services/serviceBookingService";
import ServiceBookingModal from "../../components/estate/ServiceBookingModal";
import { money } from "../../utils/helpers";

export default function Home() {
  const { hotel, images, gallery, text } = useSiteContent();
  const { user } = useAuth();
  const { rooms, loading: roomsLoading, offline: roomsOffline } = useRooms();

  const schema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: hotel.name,
    description: "Hotel rooms, reservations and guest services.",
  };

  const [services, setServices] = useState([]);
  const [serviceStays, setServiceStays] = useState([]);
  const [serviceEligibility, setServiceEligibility] = useState("idle");
  const [bookingExperience, setBookingExperience] = useState(null);
  const preview = rooms.slice(0, 3);

  useEffect(() => {
    let active = true;
    getServices()
      .then((response) => {
        if (active) setServices(Array.isArray(response?.services) ? response.services : []);
      })
      .catch(() => {
        if (active) setServices([]);
      });
    return () => {
      active = false;
    };
  }, []);

  
  
  useEffect(() => {
    if (user?.role !== "guest") {
      setServiceStays([]);
      setServiceEligibility("idle");
      return undefined;
    }

    let active = true;
    setServiceEligibility("loading");
    getServiceBookingEligibility()
      .then((response) => {
        if (!active) return;
        setServiceStays(Array.isArray(response?.stays) ? response.stays : []);
        setServiceEligibility("ready");
      })
      .catch(() => {
        if (!active) return;
        setServiceStays([]);
        setServiceEligibility("ready");
      });

    return () => {
      active = false;
    };
  }, [user?.role]);

  const diningServices = services.filter((service) => service.category === "dining").slice(0, 3);
  const facilityServices = services
    .filter((service) => ["facility", "outdoor"].includes(service.category))
    .slice(0, 3);
  const wellnessServices = services.filter((service) => service.category === "wellness").slice(0, 3);
  const experienceServices = services
    .filter((service) => service.category === "experience")
    .slice(0, 3);

  return (
    <div className="page-home">
      <Seo
        title={text("Home.b038d95f44", "Hotel & Guest Experience in Karachi")}
        description={text(
          "Home.9bffef1dc6",
          "Explore The Grandelle, browse live room inventory, check availability and manage your stay.",
        )}
        image={images.exterior}
        jsonLd={schema}
      />

      <CinematicVideo
        src="/videos/grandelle-pool.mp4"
        poster="/videos/grandelle-pool-poster.jpg"
        variant="home"
        topRight={hotel.locality || "Karachi, Pakistan"}
        className="home-cinematic"
      />

      <section className="home-intro section-pad" id="house">
        <div className="estate-container">
          <div className="intro-grid">
            <Reveal className="intro-copy">
              <span className="eyebrow">{text("Home.d72c64cead", "The house")}</span>
              <h2>
                {text("Home.d9e4eb52fe", " Not a hotel. ")}
                <br />
                <em>{text("Home.df56d5b6af", "A house that welcomes.")}</em>
              </h2>
              <p className="lede">
                {text(
                  "Home.d5d9693158",
                  " The Grandelle brings together considered interiors, attentive service and carefully maintained spaces for a restful stay. ",
                )}
              </p>
              <p>
                {text(
                  "Home.a2f6e2c82c",
                  " A place for slow mornings, meaningful gatherings and time that feels entirely your own. Discover the spaces, the table and the thoughtful details that make a stay yours. ",
                )}
              </p>
              <div className="intro-actions">
                <Link to="/hotel" className="btn-estate is-dark">
                  {text("Home.88aa947c71", " Our story ")}
                  <ArrowRight size={16} strokeWidth={1.5} />
                </Link>
                <a href="#stay" className="text-link">
                  {text("Home.2327c1d5b5", " Explore the rooms ")}
                  <ArrowRight size={15} strokeWidth={1.5} />
                </a>
              </div>
            </Reveal>

            <div className="intro-images">
              <Reveal className="intro-image-a">
                <img
                  src={images.lobby}
                  alt={text("Home.9c80dad2a6", "Illustrative hotel interior")}
                  loading="lazy"
                  decoding="async"
                />
                <span>{text("Home.81791e410a", "01 — Interior detail")}</span>
              </Reveal>
              <Reveal className="intro-image-b" delay={120}>
                <img
                  src={images.verandah}
                  alt={text("Home.81c762ce3b", "Illustrative hotel seating area")}
                  loading="lazy"
                  decoding="async"
                />
                <span>{text("Home.fd99f3b30e", "02 — A quiet corner")}</span>
              </Reveal>
            </div>
          </div>

          <div className="intro-facts">
            {[
              [
                roomsLoading ? "…" : roomsOffline ? "—" : String(rooms.length).padStart(2, "0"),
                roomsLoading ? "loading inventory" : "active rooms",
                BedDouble,
              ],
              ["Live", "availability checks", CalendarDays],
              ["Guest", "account access", Sun],
              ["Hotel", "managed services", Waves],
            ].map(([number, label, Icon], index) => (
              <Reveal className="intro-fact" key={label} delay={index * 60}>
                <Icon size={20} strokeWidth={1.25} />
                <strong>{number}</strong>
                <span>{label}</span>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <PhotoHero headingTag="h2" />

      <HouseJournal />

      <section className="home-rooms section-pad" id="stay">
        <div className="estate-container">
          <SectionHeading
            eyebrow={text("Home.18a1871efa", "Rooms & suites")}
            title={text("Home.753b0e1b7c", "Rooms in residence")}
            intro={text(
              "Home.d2be55dc83",
              "Considered spaces to retreat, recharge and make yourself at home. Explore our rooms, then choose the stay that feels right for you.",
            )}
            pills={["Live inventory", "Verified availability", "Direct rates"]}
            action={{ to: "/rooms", label: "All rooms & suites" }}
          />

          {preview.length ? (
            <div className="rooms-showcase-layout">
              <div className="rooms-showcase-cards">
                <div className="room-grid-estate">
                  {preview.map((room, index) => (
                    <RoomCard room={room} index={index} key={room._id} featured={index === 0} />
                  ))}
                </div>
              </div>

              <Reveal className="rooms-showcase-anchor" delay={90}>
                <img
                  src={images.courtyard || images.verandah || images.lobby}
                  alt="Quiet hospitality spaces at The Grandelle"
                  loading="lazy"
                  decoding="async"
                />
                <div className="rooms-showcase-anchor-shade" aria-hidden="true" />
                <div className="rooms-showcase-anchor-copy">
                  <span className="eyebrow is-light">The Residence</span>
                  <h3>Tailored stays for quiet rest</h3>
                </div>
                <Link to="/rooms" className="rooms-showcase-more">
                  <span>View all</span>
                  <ArrowUpRight size={15} strokeWidth={1.7} aria-hidden="true" />
                </Link>
              </Reveal>
            </div>
          ) : (
            <p className="data-note">
              {text(
                "Home.e397bb657c",
                "Contact our reservations team for current room information.",
              )}
            </p>
          )}

          <div className="rooms-showcase-pillars" aria-label="Reservation assurances">
            {[
              [BedDouble, "Live inventory", "Room status and rates loaded directly from the house."],
              [CalendarCheck, "Real-time dates", "Availability checked per room before confirmation."],
              [ShieldCheck, "Secure checkout", "Advance plans with Easypaisa, JazzCash or card."],
              [Compass, "Personal arrival", "Directions and timings confirmed with each stay."],
            ].map(([Icon, heading, note]) => (
              <div className="rooms-pillar" key={heading}>
                <span className="rooms-pillar-icon" aria-hidden="true">
                  <Icon size={17} strokeWidth={1.6} />
                </span>
                <div>
                  <strong>{heading}</strong>
                  <span>{note}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="home-dining">
        <div className="home-dining-media">
          <img
            src={images.dining}
            alt={text("Home.d33d6ae842", "Illustrative dining setting")}
            loading="lazy"
            decoding="async"
          />
          <div className="home-dining-overlay" />
          <Reveal className="home-dining-label">
            <span className="eyebrow is-light">{text("Home.0939a5fa3c", "The kitchen")}</span>
            <h2>
              {text("Home.22605edbd3", "Food with a")}
              <br />
              <em>{text("Home.a5af48ea5f", "sense of place.")}</em>
            </h2>
            <Link to="/dining" className="btn-estate is-light">
              {text("Home.06165caef8", " The restaurants ")}
              <ArrowRight size={16} strokeWidth={1.5} />
            </Link>
          </Reveal>
        </div>
        <div className="home-dining-list">
          {diningServices.length ? (
            diningServices.map((service, index) => (
              <Reveal className="dining-line" key={service._id} delay={index * 70}>
                <div>
                  <small>{text("Home.dd2e0a1464", "Dining")}</small>
                  <h3>{service.name}</h3>
                </div>
                <span>{service.hours || "Details on enquiry"}</span>
                <Link
                  to="/dining"
                  aria-label={`Explore dining venues, including ${service.name}`}
                >
                  <ArrowUpRight size={17} strokeWidth={1.25} />
                </Link>
              </Reveal>
            ))
          ) : (
            <p className="data-note">
              {text(
                "Home.ce1b69e443",
                "For current dining options, menu details and availability, please speak with our hotel team.",
              )}
            </p>
          )}
          <Reveal className="dining-note" delay={220}>
            <p>
              {text(
                "Home.108f007846",
                "Our team will be pleased to help with menus, dietary requests, service hours and table arrangements.",
              )}
            </p>
          </Reveal>
        </div>
      </section>

      <section className="home-gardens section-pad">
        <div className="estate-container">
          <FeatureSplit
            image={images.pool}
            alt={text("Home.8f2c21c1a1", "Illustrative outdoor water setting")}
            eyebrow={text("Home.6ad01d289f", "Gardens & pool")}
            title={text("Home.82f8af69c0", "A pause in the open air")}
            reverse
          >
            <p className="lede">
              {text(
                "Home.e147791774",
                " Step outside into the gardens and pool, with quiet corners and open-air spaces for your stay. ",
              )}
            </p>
            <div className="garden-notes">
              {facilityServices.length ? (
                facilityServices.map((service) => (
                  <div key={service._id}>
                    <Waves size={18} strokeWidth={1.25} />
                    <span>
                      <strong>{service.name}</strong>
                      {service.hours || service.location || "Details on enquiry"}
                    </span>
                  </div>
                ))
              ) : (
                <p className="data-note">
                  {text("Home.e96bb58217", "Please contact us for the latest facilities information.")}
                </p>
              )}
            </div>
            <Link to="/gardens" className="text-link">
              {text("Home.a1a4ccf93f", " Explore the grounds ")}
              <ArrowRight size={15} strokeWidth={1.5} />
            </Link>
          </FeatureSplit>
        </div>
      </section>

      <section className="home-wellness">
        <div className="home-wellness-image">
          <img
            src={images.spa}
            alt={text("Home.9585643bc5", "Illustrative wellness setting")}
            loading="lazy"
            decoding="async"
          />
        </div>
        <div className="home-wellness-copy">
          <Reveal>
            <span className="eyebrow is-light">{text("Home.a15ab6af24", "Spa & wellness")}</span>
            <h2>
              {text("Home.abe1c9cba1", "An old idea of")}
              <br />
              <em>{text("Home.75de64725c", "feeling well.")}</em>
            </h2>
            <p className="lede">
              {text(
                "Home.9b0640a3d0",
                " Make time for yourself with the wellness services available during your stay. Contact the team to arrange a treatment. ",
              )}
            </p>
          </Reveal>
          <Reveal className="wellness-list" delay={100}>
            {wellnessServices.length ? (
              wellnessServices.map((service) => (
                <div key={service._id}>
                  <span>{service.name}</span>
                  <small>
                    {service.hours ||
                      (Number(service.price) > 0 ? `From ${service.price}` : "Details on enquiry")}
                  </small>
                </div>
              ))
            ) : (
              <p className="data-note">
                {text("Home.bafb0f89da", "Please contact us for current wellness services.")}
              </p>
            )}
          </Reveal>
          <Reveal delay={180}>
            <Link to="/spa" className="btn-estate is-light">
              {text("Home.409f8ed41a", " The spa ")}
              <ArrowRight size={16} strokeWidth={1.5} />
            </Link>
          </Reveal>
        </div>
      </section>

      <section className="home-experiences section-pad">
        <div className="estate-container">
          <SectionHeading
            eyebrow={text("Home.e6d7506304", "Days at Grandelle")}
            title={text("Home.a8c77bb909", "Nothing to do, plenty to choose")}
            intro={text(
              "Home.f5bf9eab71",
              "Browse the activities and experiences currently offered by the hotel. Schedules and availability are confirmed on enquiry.",
            )}
            action={{ to: "/experiences", label: "All experiences" }}
          />
          <div className="experience-strip">
            {experienceServices.length ? (
              experienceServices.map((experience, index) => {
                const enquiryHref = `/contact?subject=${encodeURIComponent(`Experience enquiry — ${experience.name}`)}`;
                const hasPrice = Number(experience.price || 0) > 0;
                const canReserveExperience =
                  serviceStays.length > 0 && experience.isAvailable !== false;
                return (
                  <Reveal className="experience-card grand-card" key={experience._id} delay={index * 70}>
                    <div className="experience-card-image">
                      {experience.imageUrl ? (
                        <img
                          src={experience.imageUrl}
                          alt={experience.name}
                          loading="lazy"
                          decoding="async"
                        />
                      ) : (
                        <div className="dynamic-service-image is-empty">
                          <span>{experience.name.slice(0, 1)}</span>
                        </div>
                      )}
                      <span className="grand-card-badges">
                        <span className="grand-card-pill">
                          {text("Home.5b5aafe6b9", "Experience")}
                        </span>
                        {experience.isFeatured && (
                          <span className="grand-card-pill is-accent">
                            <Sparkles size={11} strokeWidth={1.8} aria-hidden="true" />
                            Featured
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="experience-card-copy">
                      <div className="grand-card-head">
                        <h3>{experience.name}</h3>
                        <p>{experience.description || "Contact the hotel for current details."}</p>
                      </div>

                      <div className="grand-card-metrics" aria-label="Experience details">
                        <div className="grand-card-metric">
                          <strong>{hasPrice ? money(experience.price) : "On request"}</strong>
                          <small>Arrangement</small>
                        </div>
                        <div className="grand-card-metric">
                          <strong>{experience.hours || "Flexible"}</strong>
                          <small>Timing</small>
                        </div>
                        <div className="grand-card-metric">
                          <strong>{experience.location || "Property"}</strong>
                          <small>Setting</small>
                        </div>
                      </div>

                      <div className="grand-card-actions">
                        {user?.role === "guest" && serviceEligibility === "loading" ? (
                          <button
                            type="button"
                            className="grand-card-primary-btn is-checking"
                            disabled
                            aria-label={`Checking your stay for ${experience.name}`}
                          >
                            <span>Checking your stay…</span>
                          </button>
                        ) : canReserveExperience ? (
                          <button
                            type="button"
                            className="grand-card-primary-btn"
                            onClick={() => setBookingExperience(experience)}
                            aria-label={`Reserve ${experience.name}`}
                          >
                            <span>Reserve</span>
                            <CalendarCheck size={15} strokeWidth={1.65} aria-hidden="true" />
                          </button>
                        ) : (
                          <Link to={enquiryHref} className="grand-card-primary-btn">
                            <span>Enquire</span>
                            <ArrowRight size={15} strokeWidth={1.65} aria-hidden="true" />
                          </Link>
                        )}
                        <Link
                          to="/experiences"
                          className="grand-card-icon-btn"
                          aria-label={`View all experiences — ${experience.name}`}
                        >
                          <ArrowUpRight size={17} strokeWidth={1.6} aria-hidden="true" />
                        </Link>
                      </div>
                      {user?.role === "guest" && serviceEligibility === "ready" && !serviceStays.length && (
                        <p className="service-reserve-note">
                          Reservations open once you book a room.
                        </p>
                      )}
                    </div>
                  </Reveal>
                );
              })
            ) : (
              <p className="data-note">
                {text("Home.543733c163", "Please contact us for current experiences.")}
              </p>
            )}
          </div>
        </div>
      </section>

      <section className="home-gallery">
        <div className="estate-container">
          <SectionHeading
            eyebrow={text("Home.f97a228488", "The gallery")}
            title={text("Home.e2a4f6814e", "A house in pictures")}
            action={{ to: "/gallery", label: "Enter the gallery" }}
          />
          <div className="home-gallery-grid">
            {gallery.slice(0, 5).map((item, index) => (
              <Reveal className={`home-gallery-tile tile-${index + 1}`} key={item.title} delay={index * 60}>
                <Link to="/gallery" aria-label={`View ${item.title} in the gallery`}>
                  <img src={item.src} alt={item.title} loading="lazy" decoding="async" />
                  <span>{item.title}</span>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <VisitBand />

      {bookingExperience && (
        <ServiceBookingModal
          service={bookingExperience}
          stays={serviceStays}
          onClose={() => setBookingExperience(null)}
        />
      )}

      <section className="home-cta">
        <div className="home-cta-image" style={{ backgroundImage: `url(${images.garden})` }} />
        <div className="home-cta-overlay" />
        <Reveal className="home-cta-copy">
          <span className="eyebrow is-light">
            {text("Home.5e03b3326a", "Your stay begins here")}
          </span>
          <h2>
            {text("Home.2342b0202c", "Come for a night.")}
            <br />
            <em>{text("Home.775b0ec50a", "Stay for the quiet.")}</em>
          </h2>
          <p>
            {text(
              "Home.f8f2c512c5",
              " Tell us when you would like to arrive. We will reply personally with availability and a little about the house. ",
            )}
          </p>
          <div className="home-cta-actions">
            <Link to="/booking" className="btn-estate is-light">
              {text("Home.89beaed96c", " Enquire about a stay ")}
              <ArrowUpRight size={16} strokeWidth={1.5} />
            </Link>
            <Link to="/contact" className="btn-estate is-ghost">
              {text("Home.4cd814596b", "Contact reservations")}
            </Link>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
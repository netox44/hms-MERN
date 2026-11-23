import { useSiteContent } from "../../context/SiteContentContext";
import { useAuth } from "../../context/AuthContext";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, AlertTriangle, CalendarCheck2, Clock3, MapPin, Sparkles } from "lucide-react";
import { getServices } from "../../services/serviceService";
import { getServiceBookingEligibility } from "../../services/serviceBookingService";
import ServiceBookingModal from "./ServiceBookingModal";
import { money } from "../../utils/helpers";

const CATEGORY_LABELS = {
  "room-service": "Room service",
  laundry: "Laundry",
  transportation: "Transportation",
  "wake-up-call": "Wake-up call",
  dining: "Dining",
  wellness: "Wellness",
  experience: "Experience",
  facility: "Facility",
  outdoor: "Outdoor space",
  other: "Service",
};

export default function ServiceCatalogue({
  category,
  categories,
  emptyTitle,
  emptyText,
  className = "",
}) {
  const { text } = useSiteContent();
  const { user } = useAuth();
  const [services, setServices] = useState([]);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [stays, setStays] = useState([]);
  const [eligibility, setEligibility] = useState("idle");
  const [bookingService, setBookingService] = useState(null);

  const requestedCategories = (
    Array.isArray(categories) && categories.length
      ? categories
      : Array.isArray(category)
        ? category
        : [category]
  ).filter(Boolean);

  const categoryKey = requestedCategories.join(",");

  useEffect(() => {
    let active = true;
    setStatus("loading");
    getServices(categoryKey ? { category: categoryKey } : {})
      .then((response) => {
        if (!active) return;
        const rows = response?.services ?? [];
        setServices(Array.isArray(rows) ? rows : []);
        setStatus("ready");
      })
      .catch((requestError) => {
        if (!active) return;
        setError(
          requestError?.response?.data?.message ||
            "The catalogue could not be loaded. Please try again later.",
        );
        setStatus("error");
      });
    return () => {
      active = false;
    };
  }, [categoryKey]);

  
  
  
  
  useEffect(() => {
    if (user?.role !== "guest") {
      setStays([]);
      setEligibility("idle");
      return undefined;
    }
    let active = true;
    setEligibility("loading");
    getServiceBookingEligibility()
      .then((response) => {
        if (!active) return;
        setStays(Array.isArray(response?.stays) ? response.stays : []);
        setEligibility("ready");
      })
      .catch(() => {
        if (!active) return;
        setStays([]);
        setEligibility("ready");
      });
    return () => {
      active = false;
    };
  }, [user?.role]);

  if (status === "loading") {
    return (
      <div className={`service-catalogue-state ${className}`} role="status">
        {text("ServiceCatalogue.0504a36777", "Loading available services…")}
      </div>
    );
  }
  if (status === "error") {
    return (
      <div className={`service-catalogue-state is-error ${className}`} role="alert">
        {error}
      </div>
    );
  }
  if (!services.length) {
    return (
      <div className={`service-catalogue-state ${className}`}>
        <strong>{emptyTitle || "No listings yet"}</strong>
        <p>
          {emptyText || "The hotel team has not published any items in this category yet."}
        </p>
      </div>
    );
  }

  return (
    <>
      {user?.role === "guest" && eligibility === "ready" && !stays.length && (
        <div className="service-reserve-warning" role="alert">
          <AlertTriangle size={18} strokeWidth={1.6} aria-hidden="true" />
          <p>
            <strong>You can’t reserve yet.</strong> You need a room booking before
            reserving dining, experiences or facilities.{" "}
            <Link to="/rooms">Book a room</Link> to unlock reservations.
          </p>
        </div>
      )}

      <div className={`dynamic-service-grid ${className}`}>
        {services.map((service) => {
        const contactHref = `/contact?subject=${encodeURIComponent(`Enquiry — ${service.name}`)}`;
        const hasPrice = Number(service.price || 0) > 0;
        const gallery = Array.isArray(service.gallery)
          ? service.gallery.filter((src) => typeof src === "string" && src && src !== service.imageUrl)
          : [];
        const menuSections = Array.isArray(service.menuSections)
          ? service.menuSections.filter(
              (section) =>
                section &&
                ((Array.isArray(section.items) && section.items.length) || section.title),
            )
          : [];
        const menuItemCount = menuSections.reduce(
          (total, section) =>
            total + (Array.isArray(section.items) ? section.items.length : 0),
          0,
        );

        return (
          <article className="dynamic-service-card grand-card" key={service._id}>
            <div className="dynamic-service-media-wrap">
              {service.imageUrl ? (
                <div className="dynamic-service-image">
                  <img src={service.imageUrl} alt={service.name} loading="lazy" decoding="async" />
                </div>
              ) : (
                <div className="dynamic-service-image is-empty" aria-hidden="true">
                  <span>{service.name?.slice(0, 1)?.toUpperCase() || "G"}</span>
                </div>
              )}
              <span className="grand-card-badges">
                <span className="grand-card-pill">
                  {CATEGORY_LABELS[service.category] || service.category || "Service"}
                </span>
                {service.isFeatured && (
                  <span className="grand-card-pill is-accent">
                    <Sparkles size={11} strokeWidth={1.8} aria-hidden="true" />
                    {text("ServiceCatalogue.ae31ad5d6f", "Featured")}
                  </span>
                )}
              </span>
            </div>

            <div className="dynamic-service-content">
              <div className="grand-card-head">
                <h3>{service.name}</h3>
                {service.subtitle && <p className="service-subtitle">{service.subtitle}</p>}
                {service.description && <p>{service.description}</p>}
              </div>

              {gallery.length > 0 && (
                <div className="service-gallery-strip" aria-label={`${service.name} photographs`}>
                  {gallery.slice(0, 3).map((src, index) => (
                    <img
                      key={`${src}-${index}`}
                      src={src}
                      alt={`${service.name} ${index + 2}`}
                      loading="lazy"
                      decoding="async"
                    />
                  ))}
                </div>
              )}

              {Array.isArray(service.notes) && service.notes.length > 0 && (
                <ul className="dynamic-service-notes">
                  {service.notes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
              )}

              {menuSections.length > 0 && (
                <details className="service-menu-block">
                  <summary>
                    <span>{text("ServiceCatalogue.menu", "View menu")}</span>
                    <small>
                      {menuItemCount
                        ? `${menuItemCount} ${menuItemCount === 1 ? "item" : "items"}`
                        : `${menuSections.length} ${menuSections.length === 1 ? "section" : "sections"}`}
                    </small>
                  </summary>
                  <div className="service-menu-sections">
                    {menuSections.map((section, sectionIndex) => (
                      <div className="service-menu-section" key={section._id || `${section.title}-${sectionIndex}`}>
                        {section.title && <h4>{section.title}</h4>}
                        <ul>
                          {(Array.isArray(section.items) ? section.items : []).map((item, itemIndex) => (
                            <li key={item._id || `${item.name}-${itemIndex}`}>
                              <div>
                                <strong>{item.name}</strong>
                                {item.description && <small>{item.description}</small>}
                              </div>
                              {Number(item.price) > 0 && <span>{money(item.price)}</span>}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </details>
              )}

              <div className="grand-card-metrics" aria-label="Service overview">
                <div className="grand-card-metric">
                  <strong>{hasPrice ? money(service.price) : "On request"}</strong>
                  <small>{hasPrice ? "Published fee" : "Arrangement"}</small>
                </div>
                <div className="grand-card-metric">
                  <strong>
                    <Clock3 size={12} aria-hidden="true" /> {service.hours || "Daily"}
                  </strong>
                  <small>Hours</small>
                </div>
                <div className="grand-card-metric">
                  <strong>
                    <MapPin size={12} aria-hidden="true" /> {service.location || "In-house"}
                  </strong>
                  <small>Setting</small>
                </div>
              </div>

              <div className="grand-card-actions">
                {user?.role === "guest" && eligibility === "loading" ? (
                  <button
                    type="button"
                    className="grand-card-primary-btn is-checking"
                    disabled
                    aria-label={`Checking your stay for ${service.name}`}
                  >
                    <span>Checking your stay…</span>
                  </button>
                ) : stays.length > 0 && service.isAvailable !== false ? (
                  <button
                    type="button"
                    className="grand-card-primary-btn"
                    onClick={() => setBookingService(service)}
                    aria-label={`Reserve ${service.name}`}
                  >
                    <span>{text("ServiceCatalogue.reserve", "Reserve")}</span>
                    <CalendarCheck2 size={15} strokeWidth={1.65} aria-hidden="true" />
                  </button>
                ) : (
                  <Link
                    to={contactHref}
                    className="grand-card-primary-btn"
                    aria-label={`Enquire about ${service.name}`}
                  >
                    <span>{text("ServiceCatalogue.4df459f25a", " Enquire ").trim()}</span>
                    <ArrowRight size={15} strokeWidth={1.65} aria-hidden="true" />
                  </Link>
                )}
                <Link
                  to={contactHref}
                  className="grand-card-icon-btn"
                  aria-label={`Contact team about ${service.name}`}
                >
                  <ArrowUpRight size={17} strokeWidth={1.6} aria-hidden="true" />
                </Link>
              </div>

              {user?.role === "guest" && eligibility === "ready" && !stays.length && (
                <p className="service-reserve-note">
                  {text(
                    "ServiceCatalogue.reserveNote",
                    "Reservations open once you book a room.",
                  )}
                </p>
              )}
            </div>
          </article>
        );
      })}

      {bookingService && (
        <ServiceBookingModal
          service={bookingService}
          stays={stays}
          onClose={() => setBookingService(null)}
        />
      )}
      </div>
    </>
  );
}

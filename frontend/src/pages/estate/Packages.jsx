import { useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight, LockKeyhole, Sparkles } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import Seo from "../../components/estate/Seo";
import Reveal from "../../components/estate/Reveal";
import { PageHero, SectionHeading } from "../../components/estate/Editorial";
import Loader from "../../components/common/Loader";
import OfferBookingModal from "../../components/estate/OfferBookingModal";
import { getPublicPackages, getOfferBookingEligibility } from "../../services/packageService";
import { useSiteContent } from "../../context/SiteContentContext";
import { useAuth } from "../../context/AuthContext";
import { money } from "../../utils/helpers";

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })
    : "";

const basisLabel = (value) =>
  ({ "per-stay": "per stay", "per-person": "per person", "per-night": "per night" })[value] || "per stay";

export default function Packages() {
  const { images, text } = useSiteContent();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [checkingId, setCheckingId] = useState(null);
  const [bookingOffer, setBookingOffer] = useState(null);

  useEffect(() => {
    let active = true;
    getPublicPackages()
      .then((response) => {
        if (active) setItems(Array.isArray(response?.packages) ? response.packages : []);
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || "Offers are temporarily unavailable. Please try again later.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const reserveOffer = async (offer) => {
    if (authLoading) {
      toast.info("Your account is still being checked. Please try again in a moment.");
      return;
    }
    if (!user) {
      navigate("/login", { state: { from: location } });
      return;
    }
    if (user.role !== "guest") {
      toast.error("Offer reservations must be made from a guest account.");
      return;
    }

    setCheckingId(offer._id);
    try {
      const response = await getOfferBookingEligibility(offer._id);
      if (!response?.eligible) {
        toast.info(response?.message || "This offer is not available to your account.");
        return;
      }
      setBookingOffer({ offer, stays: Array.isArray(response?.stays) ? response.stays : [] });
    } catch (requestError) {
      if (requestError?.response?.status === 401) {
        navigate("/login", { state: { from: location } });
        return;
      }
      toast.error(requestError?.response?.data?.message || "We could not check this offer. Please try again.");
    } finally {
      setCheckingId(null);
    }
  };

  return (
    <div className="page-estate page-packages">
      <Seo
        title={text("Packages.214656dd43", "Hotel Packages & Seasonal Offers")}
        description={text("Packages.39fbff4141", "Explore current stay packages and reserve an offer at The Grandelle.")}
        image={images.garden}
      />
      <PageHero
        image={images.garden}
        eyebrow={text("Packages.4ac40ec742", "Stay, thoughtfully arranged")}
        title={<>{text("Packages.c563b47bf9", "A little more")}<br /><em>{text("Packages.b4800cb124", "to your stay.")}</em></>}
        intro={text("Packages.88a40a6bea", "Explore current packages and seasonal offers, with clear pricing, inclusions and reservation details.")}
        meta={<><span>{text("Packages.1bf6e6464d", "Current offers")}</span><span>{text("Packages.0df6692034", "Seasonal arrangements")}</span><span>{text("Packages.938aa57e4e", "Subject to availability")}</span></>}
      />
      <section className="section-pad">
        <div className="estate-container">
          <SectionHeading
            eyebrow={text("Packages.70350ee6fc", "The current collection")}
            title={text("Packages.9980e5deba", "Packages & offers")}
            intro={text("Packages.f4b1604b71", "Choose an offer and reserve it directly. Some offers are available to every signed-in guest, while selected arrangements are reserved for guests with a room booking.")}
          />
          {loading ? (
            <Loader />
          ) : error ? (
            <p className="notice error">{error}</p>
          ) : !items.length ? (
            <div className="packages-empty">
              <span className="eyebrow">A note from reservations</span>
              <h2>No offers at the moment.</h2>
              <p>Our rooms remain available to reserve. Please return soon to see the next seasonal collection.</p>
              <Link to="/rooms" className="btn-estate is-dark">Explore rooms <ArrowUpRight size={16} /></Link>
            </div>
          ) : (
            <div className="packages-grid">
              {items.map((item, index) => {
                const discountedPrice = Number(item.price || 0) * (1 - Number(item.discountPercent || 0) / 100);
                const roomGuestOffer = item.audienceAccess === "room-guests";
                return (
                  <Reveal className="package-card grand-card" key={item._id} delay={index * 55}>
                    <div className="dynamic-service-media-wrap">
                      {item.imageUrl ? (
                        <div className="package-card-image"><img src={item.imageUrl} alt={item.name} loading="lazy" decoding="async" /></div>
                      ) : (
                        <div className="package-card-image is-empty"><span>The Grandelle</span></div>
                      )}
                      <span className="grand-card-badges">
                        <span className="grand-card-pill">{item.isFeatured ? "Featured offer" : "Hotel package"}</span>
                        {item.discountPercent > 0 && (
                          <span className="grand-card-pill is-accent"><Sparkles size={11} strokeWidth={1.8} aria-hidden="true" />{item.discountPercent}% saving</span>
                        )}
                      </span>
                    </div>

                    <div className="package-card-body">
                      <div className="grand-card-head">
                        <h3>{item.name}</h3>
                        <p>{item.summary || item.description || "A hotel offer curated by the reservations team."}</p>
                      </div>

                      <div className="grand-card-metrics" aria-label="Offer pricing">
                        <div className="grand-card-metric"><strong>{discountedPrice > 0 ? money(discountedPrice) : "Complimentary"}</strong><small>{basisLabel(item.priceBasis)}</small></div>
                        <div className="grand-card-metric"><strong>{item.discountPercent > 0 ? `${item.discountPercent}% off` : "Included"}</strong><small>{item.discountPercent > 0 ? <s>{money(item.price)}</s> : "Curated"}</small></div>
                        <div className="grand-card-metric"><strong>{item.validTo ? formatDate(item.validTo) : "Open"}</strong><small>{item.validFrom || item.validTo ? "Valid through" : "Seasonal"}</small></div>
                      </div>

                      {item.inclusions?.length > 0 && <ul className="package-inclusions">{item.inclusions.map((entry) => <li key={entry}>{entry}</li>)}</ul>}
                      {item.terms?.length > 0 && (
                        <details className="package-terms"><summary>Terms & conditions</summary><ul>{item.terms.map((entry) => <li key={entry}>{entry}</li>)}</ul></details>
                      )}

                      <div className="offer-access-note">
                        <LockKeyhole size={13} aria-hidden="true" />
                        <span>{roomGuestOffer ? "For guests with a confirmed room reservation" : "Available to all signed-in guests"}</span>
                      </div>
                      <div className="grand-card-actions">
                        <button type="button" className="grand-card-primary-btn" onClick={() => reserveOffer(item)} disabled={checkingId === item._id}>
                          <span>{checkingId === item._id ? "Checking availability…" : "Reserve this offer"}</span>
                          <ArrowRight size={15} strokeWidth={1.65} aria-hidden="true" />
                        </button>
                        <button type="button" className="grand-card-icon-btn" aria-label={`Reserve ${item.name}`} onClick={() => reserveOffer(item)} disabled={checkingId === item._id}>
                          <ArrowUpRight size={17} strokeWidth={1.6} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </Reveal>
                );
              })}
            </div>
          )}
        </div>
      </section>
      {bookingOffer && (
        <OfferBookingModal
          offer={bookingOffer.offer}
          stays={bookingOffer.stays}
          onClose={() => setBookingOffer(null)}
          onBooked={() => navigate("/dashboard/offer-reservations", { state: { booked: true } })}
        />
      )}
    </div>
  );
}

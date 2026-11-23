
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Car,
  MapPin,
  Plane
} from "lucide-react";
import Seo from "../../components/estate/Seo";
import Reveal from "../../components/estate/Reveal";
import { PageHero, SectionHeading } from "../../components/estate/Editorial";
import { useSiteContent } from "../../context/SiteContentContext";

export default function Location() {
  const { images, hotel, text } = useSiteContent();

  const arrivalNotes = [
    {
      Icon: Plane,
      title: text("Location.ff71157c00", "Arriving by air"),
      copy: text(
        "Location.288e29b0eb",
        "Our reservations team can share the property's address and the best route from the airport before you travel."
      ),
      number: "01"
    },
    {
      Icon: Car,
      title: text("Location.81e1e2c4b2", "Local transport"),
      copy: text(
        "Location.ec66a7b7c4",
        "Private transport and arrival arrangements can be arranged with our team when your stay is confirmed."
      ),
      number: "02"
    }
  ];

  return (
    <div className="page-estate page-location">
      <Seo
        title={text("Location.0ff8a5d28b", "Location & Directions")}
        description={text(
          "Location.8625ded25d",
          "The Grandelle in Karachi — location, directions and arrival details for your stay."
        )}
        image={images.arrival}
      />

      <PageHero
        image={images.arrival}
        eyebrow={text("Location.d219c68101", "Location")}
        title={
          <>
            {text("Location.7b9cee2926", "Karachi,")}
            <br />
            <em>{text("Location.2e980eb1c8", "at your pace.")}</em>
          </>
        }
        intro={text(
          "Location.751c24fa86",
          "The Grandelle is in Karachi, with arrival details and directions shared by our reservations team before travel."
        )}
        meta={
          <>
            <span>{hotel.locality}</span>
            <span>{text("Location.16038dabc7", "Arrival details")}</span>
            <span>{text("Location.0c365d82be", "Arrival assistance")}</span>
          </>
        }
      />

      <section className="section-pad location-address-section">
        <div className="estate-container">
          <div className="location-grid">
            <Reveal className="location-copy">
              <div className="location-section-label">
                <span className="location-label-line" />
                <span className="eyebrow">
                  {text("Location.86c8d1b734", "The address")}
                </span>
              </div>

              <h2>{text("Location.07e201c61e", "Plan your arrival")}</h2>

              <div className="location-address-value">
                <MapPin size={19} strokeWidth={1.6} />
                <p>{hotel.address}</p>
              </div>

              <p className="location-description">
                {text(
                  "Location.3d03be0542",
                  "For an accurate pin and driving directions, please contact our reservations team."
                )}
              </p>

              <div className="location-actions">
                <Link to="/contact" className="btn-estate is-dark">
                  {text("Location.5bdfa33974", "Request directions")}
                  <ArrowUpRight size={16} strokeWidth={1.6} />
                </Link>

                <Link to="/booking" className="text-link">
                  {text("Location.89beaed96c", "Enquire about a stay")}
                  <ArrowRight size={15} strokeWidth={1.6} />
                </Link>
              </div>

              <div className="location-hours">
                <div className="location-hours-icon">
                  <MapPin size={19} strokeWidth={1.5} />
                </div>
                <div>
                  <strong>
                    {text("Location.a3af9b00fe", "Arrival & departure")}
                  </strong>
                  <span>
                    {text(
                      "Location.07c81e590b",
                      "Check-in and check-out times are confirmed with each reservation."
                    )}
                  </span>
                </div>
              </div>
            </Reveal>

            <Reveal className="location-map" delay={100}>
              <div className="location-map-image">
                <iframe
                  title={text(
                    "Location.mapTitle",
                    "Map showing The Grandelle in Bahria Town, Karachi"
                  )}
                  src="https://maps.google.com/maps?q=Bahria%20Town%20Karachi%2C%20Pakistan&t=&z=13&ie=UTF8&iwloc=&output=embed"
                  loading="lazy"
                  allowFullScreen
                  referrerPolicy="no-referrer-when-downgrade"
                  className="location-map-iframe"
                />
              </div>

              <div className="map-card">
                <div className="map-card-icon">
                  <MapPin size={19} strokeWidth={1.6} />
                </div>
                <div className="map-card-copy">
                  <strong>{text("Location.e5f8622d36", "The Grandelle")}</strong>
                  <span>{hotel.locality}</span>
                  <small>
                    {text(
                      "Location.16038dabc7",
                      "Arrival details"
                    )}
                  </small>
                </div>
                <span className="map-card-index">01</span>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="section-pad location-nearby-section">
        <div className="estate-container">
          <SectionHeading
            eyebrow={text("Location.a65fb5c6dc", "A smooth arrival")}
            title={text("Location.34286db5ae", "Travel arrangements")}
            intro={text(
              "Location.4719a64e73",
              "Share your arrival details with our team so we can help with transport, timings and access."
            )}
          />

          <div className="transport-grid">
            {arrivalNotes.map(({ Icon, title, copy, number }, index) => (
              <Reveal
                className="transport-card"
                key={title}
                delay={index * 90}
              >
                <div className="transport-card-top">
                  <span className="transport-card-icon">
                    <Icon size={21} strokeWidth={1.5} />
                  </span>
                  <span className="transport-card-number">{number}</span>
                </div>

                <h3>{title}</h3>
                <p>{copy}</p>

                <span className="transport-card-rule" />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="location-transport">
        <div className="estate-container">
          <div className="location-transport-inner">
            <div className="location-transport-copy">
              <span className="eyebrow">
                {text("Location.9ba9bd7dbb", "Need help getting here?")}
              </span>
              <SectionHeading
                title={text("Location.064ca405cc", "Speak to reservations")}
                light
              />
              <p>
                {text(
                  "Location.816a115ae7",
                  "Ask our team about the address and any transfer arrangements for your visit."
                )}
              </p>
            </div>

            <Link to="/contact" className="btn-estate is-light">
              {text("Location.01fce27b75", "Contact reservations")}
              <ArrowRight size={16} strokeWidth={1.6} />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

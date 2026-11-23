import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import Seo from "../../components/estate/Seo";
import Reveal from "../../components/estate/Reveal";
import { PageHero, SectionHeading } from "../../components/estate/Editorial";
import RoomCard from "../../components/estate/RoomCard";
import { useRooms } from "../../hooks/useRooms";
import { useSiteContent } from "../../context/SiteContentContext";

export default function Rooms() {
  const { houseRules, images, text } = useSiteContent();
  const { rooms, loading, offline } = useRooms();

  return (
    <div className="page-estate page-rooms">
      <Seo
        title={text("Rooms.b1917e2580", "Rooms & Suites")}
        description={text(
          "Rooms.5961ee16c1",
          "Explore rooms and suites at The Grandelle, with room descriptions, nightly rates and guest capacity for your stay.",
        )}
        image={images.details}
      />

      <PageHero
        image={images.details}
        eyebrow={text("Rooms.b2ca1cb457", "Accommodation")}
        title={
          <>
            {text("Rooms.11b3e6e8db", "Rooms that feel")}
            <br />
            <em>{text("Rooms.951d127071", "lived in, beautifully.")}</em>
          </>
        }
        intro={text(
          "Rooms.b26563d5ef",
          "Explore the rooms available at The Grandelle. Each listing shows the category, guest capacity and nightly rate for your dates.",
        )}
        meta={
          <>
            <span>
              {loading ? "Loading" : rooms.length}{" "}
              {loading
                ? "room inventory"
                : `active room${rooms.length === 1 ? "" : "s"}`}
            </span>
            <span>{text("Rooms.02f9f4e0a2", "Room availability")}</span>
            <span>{text("Rooms.cbbe63b471", "Nightly rates")}</span>
          </>
        }
      />

      <section className="section-pad">
        <div className="estate-container">
          <SectionHeading
            eyebrow={text("Rooms.cb227d7bae", "Choose your room")}
            title={text("Rooms.d37b552fcc", "The rooms in residence")}
            intro={text(
              "Rooms.6629047ede",
              "Every room is presented with its description, capacity and nightly rate. Availability is checked against the dates you choose.",
            )}
            pills={["Live inventory", "Verified rates", "Instant date check"]}
            action={{ to: "/booking", label: "Check availability" }}
          />

          {loading ? (
            <div className="room-grid-estate is-loading" aria-label="Loading rooms">
              {[0, 1, 2].map((item) => (
                <div className="room-skeleton" key={item} />
              ))}
            </div>
          ) : rooms.length ? (
            <div className="room-grid-estate">
              {rooms.map((room, index) => (
                <RoomCard key={room._id} room={room} index={index} featured={index === 0} />
              ))}
            </div>
          ) : (
            <div className="rooms-empty-state">
              <span className="eyebrow">{text("Rooms.d5b984acab", "No rooms listed")}</span>
              <h3>{text("Rooms.3097b15317", "Our live room inventory is currently empty.")}</h3>
              <p>
                {text(
                  "Rooms.212dfd69b8",
                  "Please contact the hotel through the enquiry form. The website will not display sample rooms as bookable inventory.",
                )}
              </p>
              <Link to="/contact" className="btn-estate is-dark">
                {text("Rooms.0145218444", "Contact reservations ")}
                <ArrowRight size={16} />
              </Link>
            </div>
          )}

          {offline && (
            <p className="data-note" role="alert">
              {text(
                "Rooms.830153e2db",
                " Live room inventory could not be reached. No sample inventory is displayed, so please contact reservations before making travel plans. ",
              )}
            </p>
          )}
        </div>
      </section>

      <section className="rooms-house-rules">
        <div className="estate-container">
          <SectionHeading
            eyebrow={text("Rooms.558e1a3b42", "Before you arrive")}
            title={text("Rooms.c8e7389c16", "A few house notes")}
          />
          <div className="rules-grid">
            {houseRules.map(([title, copy], index) => (
              <Reveal className="rule-item" key={title} delay={index * 50}>
                <span>
                  {text("Rooms.b6589fc6ab", "0")}
                  {index + 1}
                </span>
                <h3>{title}</h3>
                <p>{copy}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="rooms-cta">
        <div className="estate-container rooms-cta-inner">
          <Reveal>
            <span className="eyebrow is-light">
              {text("Rooms.47b8f684a9", "Not sure which room?")}
            </span>
            <h2>
              {text("Rooms.5b2feb86a6", "Tell us how you")}
              <br />
              <em>{text("Rooms.3d7e9d2778", "like to stay.")}</em>
            </h2>
          </Reveal>
          <Reveal delay={90}>
            <p>
              {text(
                "Rooms.47d2052d9f",
                " A quiet corner, a bath, a bed that faces the garden — write to us and we will suggest the room that suits. ",
              )}
            </p>
            <div className="rooms-cta-actions">
              <Link to="/booking" className="btn-estate is-light">
                {text("Rooms.157560b17f", " Check availability ")}
                <ArrowRight size={16} strokeWidth={1.5} />
              </Link>
              <Link to="/contact" className="btn-estate is-ghost">
                {text("Rooms.060bae67f3", " Ask a question ")}
                <ArrowUpRight size={16} strokeWidth={1.5} />
              </Link>
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
}
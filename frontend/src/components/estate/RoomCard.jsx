import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, BedDouble, Sparkles } from "lucide-react";
import { useSiteContent } from "../../context/SiteContentContext";
import { money } from "../../utils/helpers";

export default function RoomCard({ room, featured = false }) {
  const { text } = useSiteContent();
  const id = room._id || room.id;
  const image = room.images?.[0];
  const price = room.price || room.raw?.pricePerNight || 0;
  const sleepsLabel = text("RoomCard.ac97edb915", " Sleeps ").trim() || "Sleeps";
  const roomLabel = text("RoomCard.fc50c662c3", "Room ").trim() || "Room";
  const residenceValue = room.roomNumber ? `#${room.roomNumber}` : room.floorLabel || "Suite";

  return (
    <article className={`room-card-estate grand-card ${featured ? "is-featured" : ""}`}>
      <Link to={`/rooms/${id}`} className="room-card-media" aria-label={`View ${room.name}`}>
        {image ? (
          <img src={image} alt={room.name} loading="lazy" decoding="async" />
        ) : (
          <span className="room-card-image-placeholder">
            <BedDouble size={28} strokeWidth={1.25} aria-hidden="true" />
            <span>{text("RoomCard.d4e0a755ff", "Room photography coming soon")}</span>
          </span>
        )}
        <span className="room-card-media-scrim" aria-hidden="true" />
        <span className="grand-card-badges">
          <span className="grand-card-pill">{room.kicker || "Accommodation"}</span>
          {featured && (
            <span className="grand-card-pill is-accent">
              <Sparkles size={11} strokeWidth={1.8} aria-hidden="true" />
              Featured
            </span>
          )}
        </span>
      </Link>

      <div className="room-card-body">
        <div className="grand-card-head">
          <h3>
            <Link to={`/rooms/${id}`}>{room.name}</Link>
          </h3>
          <p>{room.description}</p>
        </div>

        <div className="grand-card-metrics" aria-label="Room overview">
          <div className="grand-card-metric">
            <strong>{money(price)}</strong>
            <small>{text("RoomCard.5df9bc59a2", "/ night").replace("/", "").trim()}</small>
          </div>
          <div className="grand-card-metric">
            <strong>{room.capacity || 2}</strong>
            <small>{sleepsLabel}</small>
          </div>
          <div className="grand-card-metric">
            <strong>{residenceValue}</strong>
            <small>{room.roomNumber ? roomLabel : "Floor"}</small>
          </div>
        </div>

        <div className="grand-card-actions">
          <Link to={`/book/${id}`} className="grand-card-primary-btn">
            <span>{text("RoomCard.187579e3a7", "Reserve")}</span>
            <ArrowRight size={15} strokeWidth={1.65} aria-hidden="true" />
          </Link>
          <Link
            to={`/rooms/${id}`}
            className="grand-card-icon-btn"
            aria-label={`${text("RoomCard.1f4dc238fc", " The room ").trim()} — ${room.name}`}
            title={text("RoomCard.1f4dc238fc", " The room ").trim()}
          >
            <ArrowUpRight size={17} strokeWidth={1.6} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}

import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Check,
  Sparkles,
  Users,
  Eye,
} from "lucide-react";

import Seo from "../../components/estate/Seo";
import Reveal from "../../components/estate/Reveal";
import GalleryLightbox from "../../components/estate/GalleryLightbox";
import RoomCard from "../../components/estate/RoomCard";

import { useRooms } from "../../hooks/useRooms";
import { money } from "../../utils/helpers";
import { useSiteContent } from "../../context/SiteContentContext";

export default function RoomDetails() {
  const { hotel, text } = useSiteContent();
  const { id } = useParams();
  const { rooms, loading } = useRooms();
  const [lightbox, setLightbox] = useState(null);

  const room = rooms?.find(
    (item) =>
      item._id === id ||
      item.id === id ||
      item.sourceId === id
  );

  if (loading) {
    return (
      <div className="page-estate room-detail-loading">
        <div className="estate-container">
          <div className="room-skeleton is-large" />
          <div className="room-skeleton is-copy" />
        </div>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="page-estate room-detail-page">
        <Seo
          title={text("RoomDetails.f6872c9f56", "Room not found")}
          noIndex
        />

        <section className="section-pad">
          <div className="estate-container not-found">
            <span className="eyebrow">
              {text("RoomDetails.475c848673", "Not found")}
            </span>

            <h1>
              {text(
                "RoomDetails.9c70b062ba",
                "This room is no longer on the list."
              )}
            </h1>

            <p>
              {text(
                "RoomDetails.09e9e5b55f",
                "This room may have been archived or removed from the public inventory."
              )}
            </p>

            <Link to="/rooms" className="btn-estate is-dark">
              <ArrowLeft size={16} strokeWidth={1.5} />
              {text("RoomDetails.194dd5209d", " All rooms ")}
            </Link>
          </div>
        </section>
      </div>
    );
  }

  const images = Array.isArray(room.images) ? room.images : [];
  const amenities = Array.isArray(room.amenities) ? room.amenities : [];

  const galleryItems = images.map((src, index) => ({
    src,
    title: `${room.name} — view ${index + 1}`,
    category: "Rooms",
  }));

  const others = rooms.filter((item) => item !== room).slice(0, 2);

  return (
    <div className="page-estate room-detail-page">
      <Seo
        title={`${room.name} — Rooms & Suites`}
        description={room.description}
        image={images[0]}
        type="product"
      />

      <div className="room-detail-top">
        <div className="estate-container">
          <Link to="/rooms" className="back-link">
            <ArrowLeft size={15} strokeWidth={1.5} />
            {text("RoomDetails.022b529362", " Rooms & suites ")}
          </Link>
        </div>
      </div>

      <section className="room-detail-gallery">
        <div className="estate-container">
          <div className={`room-gallery-grid ${images.length >= 4 ? "has-four-images" : images.length === 2 ? "has-two-images" : images.length === 1 ? "is-single-image" : ""}`}>
            {images.length ? (
              images.slice(0, 4).map((src, index) => (
                <Reveal
                  as="button"
                  type="button"
                  key={`${src}-${index}`}
                  className={`room-gallery-image ${
                    index === 0 ? "is-main" : ""
                  }`}
                  delay={index * 70}
                  onClick={() => setLightbox(index)}
                  aria-label={`Open image ${index + 1} of ${room.name}`}
                >
                  <img
                    src={src}
                    alt={`${room.name} ${index + 1}`}
                    loading={index === 0 ? "eager" : "lazy"}
                  />
                  <span className="room-gallery-zoom">
                    {text("RoomDetails.69bd4ef9fb", "View")}
                  </span>
                </Reveal>
              ))
            ) : (
              <div className="room-gallery-placeholder">
                {text(
                  "RoomDetails.290bbf4ca9",
                  "Photography for this room is coming soon."
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="section-pad room-detail-body">
        <div className="estate-container room-detail-layout">

          <Reveal className="room-detail-main">
            <span className="eyebrow">
              {text("RoomDetails.b42a0c425b", "The room")}
            </span>

            <h2 className="room-detail-title">
              {room.name}
              {room.roomNumber ? ` · Room ${room.roomNumber}` : ""}
            </h2>

            <p className="lede">
              {room.description ||
                text(
                  "RoomDetails.ldefallback",
                  "Full details for this room are available from the reservations team."
                )}
            </p>

            {room.roomDescription &&
              room.typeDescription &&
              room.roomDescription !== room.typeDescription && (
                <p className="muted">
                  {room.typeDescription}
                </p>
              )}

            <p>
              {text(
                "RoomDetails.4ac5c52eca",
                "Contact the reservations team for details about check-in, housekeeping and any additional services attached to this room."
              )}
            </p>

            <div className="room-specs">
              <div>
                <Sparkles size={19} strokeWidth={1.25} />
                <span>
                  <strong>{room.typeName}</strong>
                  {text("RoomDetails.e7category", "Room category")}
                </span>
              </div>

              <div>
                <Users size={19} strokeWidth={1.25} />
                <span>
                  <strong>
                    {text("RoomDetails.17b61d7b62", "Sleeps ")}
                    {room.capacity}
                  </strong>
                  {text("RoomDetails.296e8a821d", "Maximum guests")}
                </span>
              </div>

              <div>
                <Eye size={19} strokeWidth={1.25} />
                <span>
                  <strong>{money(room.price)}</strong>
                  {text("RoomDetails.e7rate", "Per night")}
                </span>
              </div>

              {room.floorLabel && (
                <div>
                  <Eye size={19} strokeWidth={1.25} />
                  <span>
                    <strong>{room.floorLabel}</strong>
                    {text(
                      "RoomDetails.bb2a1f0787",
                      "Location in the hotel"
                    )}
                  </span>
                </div>
              )}

              {room.roomNumber && (
                <div>
                  <BedDouble size={19} strokeWidth={1.25} />
                  <span>
                    <strong>{room.roomNumber}</strong>
                    {text(
                      "RoomDetails.febd5d002e",
                      "Room number"
                    )}
                  </span>
                </div>
              )}
            </div>

            {!!amenities.length && (
              <div className="room-amenities">
                <h3>
                  {text("RoomDetails.60836c803b", "In this room")}
                </h3>

                <div>
                  {amenities.map((amenity) => (
                    <span key={amenity}>
                      <Check size={15} strokeWidth={1.5} />
                      {amenity}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </Reveal>

          <aside className="room-booking-card">
            <div
              className="room-booking-card-inner"
              style={{
                minHeight: "620px",
                height: "auto",
                boxSizing: "border-box",
                paddingBottom: "45px",
              }}
            >
              <span className="eyebrow is-light">
                {text(
                  "RoomDetails.1e07395eb0",
                  "Reserve this room"
                )}
              </span>

              <h3>{room.name}</h3>

              <div className="room-booking-rate">
                {money(room.price)}
                <small>
                  {text("RoomDetails.5df9bc59a2", "/ night")}
                </small>
              </div>

              <ul>
                <li>
                  {text(
                    "RoomDetails.cb1cdf08f6",
                    "Live inventory checked for your dates"
                  )}
                </li>
                <li>
                  {text(
                    "RoomDetails.807979c749",
                    "Nightly rate set by the hotel"
                  )}
                </li>
                <li>
                  {text(
                    "RoomDetails.06eb6ab616",
                    "Reservation terms confirmed before payment"
                  )}
                </li>
              </ul>

              <Link
                to={`/book/${room._id || room.id}`}
                className="btn-estate is-light is-full"
              >
                {text("RoomDetails.5c2cafeabd", "Check dates")}
                <ArrowRight size={16} strokeWidth={1.5} />
              </Link>

              {hotel.phone && (
                <a
                  href={`tel:${hotel.phoneHref}`}
                  className="room-booking-phone"
                >
                  {text("RoomDetails.0f61875e87", "Or call ")}
                  {hotel.phone}
                </a>
              )}

              <p className="room-booking-small">
                {text(
                  "RoomDetails.e24c79cffd",
                  "Payment options are shown during booking. Choose how much you would like to pay in advance with Easypaisa, JazzCash or card checkout — the remaining balance is settled at the hotel."
                )}
              </p>
            </div>
          </aside>
        </div>
      </section>

      {others.length > 0 && (
        <section className="section-pad room-detail-more">
          <div className="estate-container">
            <div className="section-heading">
              <div className="section-heading-copy">
                <span className="eyebrow">
                  {text("RoomDetails.cc1ac522da", "Other rooms")}
                </span>
                <h2>
                  {text(
                    "RoomDetails.30c4ab0d16",
                    "You might also like"
                  )}
                </h2>
              </div>

              <Link to="/rooms" className="text-link">
                {text("RoomDetails.993e63e3c4", "All rooms")}
                <ArrowRight size={15} />
              </Link>
            </div>

            <div className="room-grid-estate is-two">
              {others.map((item, index) => (
                <RoomCard
                  room={item}
                  index={index}
                  key={item._id || item.id}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {lightbox !== null && (
        <GalleryLightbox
          items={galleryItems}
          index={lightbox}
          onChange={setLightbox}
          onClose={() => setLightbox(null)}
        />
      )}
    </div>
  );
}

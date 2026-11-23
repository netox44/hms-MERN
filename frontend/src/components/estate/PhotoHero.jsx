import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, ArrowUpRight, CalendarDays, Users } from "lucide-react";
import { useSiteContent } from "../../context/SiteContentContext";

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const toDateInput = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const addDays = (value, amount) => {
  const date = new Date(`${value}T12:00:00`);
  date.setDate(date.getDate() + amount);
  return toDateInput(date);
};

const getDefaultDates = () => {
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  const arrival = new Date(today);
  arrival.setDate(arrival.getDate() + 1);
  const departure = new Date(arrival);
  departure.setDate(departure.getDate() + 2);
  return { arrival: toDateInput(arrival), departure: toDateInput(departure) };
};

export default function PhotoHero({ headingTag = "h1" }) {
  const { images, hotel, text } = useSiteContent();
  const navigate = useNavigate();
  const [active, setActive] = useState(0);
  const [dates, setDates] = useState(getDefaultDates);
  const [guests, setGuests] = useState("2");
  const sectionRef = useRef(null);
  const stageRef = useRef(null);
  const activeRef = useRef(0);

  const Heading = headingTag === "h2" ? "h2" : "h1";

  const scenes = useMemo(
    () => [
      {
        image: images.lobby,
        link: "/hotel",
        eyebrow: text("hero.scene.0.eyebrow", "A welcome worth remembering"),
        title: text("hero.scene.0.title", "Arrive somewhere"),
        italic: text("hero.scene.0.italic", "wonderfully unhurried."),
        intro: text(
          "hero.intro",
          "Warm spaces. Unhurried moments. A quiet kind of grandeur, made personal.",
        ),
        action: text("hero.scene.0.action", "Discover the house"),
      },
      {
        image: images.pool,
        link: "/gardens",
        eyebrow: text("hero.scene.1.eyebrow", "A little more room to breathe"),
        title: text("hero.scene.1.title", "Find your own"),
        italic: text("hero.scene.1.italic", "gentler rhythm."),
        intro: text(
          "hero.intro",
          "Warm spaces. Unhurried moments. A quiet kind of grandeur, made personal.",
        ),
        action: text("hero.scene.1.action", "Explore the grounds"),
      },
      {
        image: images.dining,
        link: "/dining",
        eyebrow: text("hero.scene.2.eyebrow", "Good food, better company"),
        title: text("hero.scene.2.title", "Gather, taste"),
        italic: text("hero.scene.2.italic", "and linger."),
        intro: text(
          "hero.intro",
          "Warm spaces. Unhurried moments. A quiet kind of grandeur, made personal.",
        ),
        action: text("hero.scene.2.action", "Discover dining"),
      },
    ],
    [images.dining, images.lobby, images.pool, text],
  );

  useEffect(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    if (!section || !stage) return undefined;

    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    let targetProgress = 0;
    let currentProgress = 0;
    let rafId = 0;

    const computeTarget = () => {
      const travel = Math.max(1, section.offsetHeight - stage.offsetHeight);
      const sectionTop = section.getBoundingClientRect().top + window.scrollY;
      targetProgress = clamp((window.scrollY - sectionTop) / travel, 0, 1);

      const nextScene = Math.min(2, Math.floor(targetProgress * 3));
      if (activeRef.current !== nextScene) {
        activeRef.current = nextScene;
        setActive(nextScene);
      }

      if (reduced) {
        currentProgress = targetProgress;
        section.style.setProperty("--journey-progress", currentProgress.toFixed(4));
      } else if (!rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const tick = () => {
      rafId = 0;
      const diff = targetProgress - currentProgress;
      if (Math.abs(diff) < 0.0005) {
        currentProgress = targetProgress;
        section.style.setProperty("--journey-progress", currentProgress.toFixed(4));
        return;
      }
      currentProgress += diff * 0.12;
      section.style.setProperty("--journey-progress", currentProgress.toFixed(4));
      rafId = window.requestAnimationFrame(tick);
    };

    computeTarget();
    currentProgress = targetProgress;
    section.style.setProperty("--journey-progress", currentProgress.toFixed(4));

    window.addEventListener("scroll", computeTarget, { passive: true });
    window.addEventListener("resize", computeTarget, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", computeTarget);
      window.removeEventListener("resize", computeTarget);
    };
  }, []);

  const scene = scenes[active] || scenes[0];
  const bookingUrl = `/booking?in=${encodeURIComponent(dates.arrival)}&out=${encodeURIComponent(dates.departure)}&adults=${encodeURIComponent(guests)}`;
  const minimumDate = toDateInput(new Date());

  const submitBooking = (event) => {
    event.preventDefault();
    if (!dates.arrival || !dates.departure || dates.departure <= dates.arrival) return;
    navigate(bookingUrl);
  };

  const updateArrival = (value) => {
    setDates((current) => {
      if (!value) return { ...current, arrival: "" };
      return {
        arrival: value,
        departure:
          !current.departure || current.departure <= value ? addDays(value, 1) : current.departure,
      };
    });
  };

  return (
    <section
      ref={sectionRef}
      className={`cinema-hero photo-hero ${active === 2 ? "has-booking" : ""}`}
      aria-label="Discover The Grandelle"
    >
      <div className="cinema-stage" ref={stageRef}>
        <div className="cinema-frames" aria-hidden="true">
          {scenes.map((item, index) => (
            <div key={item.link} className={`cinema-frame${index === active ? " is-active" : ""}`}>
              <img
                src={item.image}
                alt=""
                fetchPriority={index === 0 ? "high" : "auto"}
                loading="eager"
                decoding="async"
              />
            </div>
          ))}
        </div>

        <div className="cinema-shade" aria-hidden="true" />

        <div className="cinema-title" aria-live="polite" aria-atomic="true">
          <div className="cinema-copy-scene" key={active}>
            <span className="eyebrow is-light">
              {hotel.name} · {scene.eyebrow}
            </span>
            <Heading className="cinema-hero-heading">
              {scene.title}
              <br />
              <em>{scene.italic}</em>
            </Heading>
            <p className="cinema-subtitle">{scene.intro}</p>
            <div className="cinema-title-actions">
              <Link className="cinema-discover" to={scene.link}>
                {scene.action} <ArrowUpRight size={16} strokeWidth={1.6} />
              </Link>
            </div>
          </div>
        </div>

        {active === 2 && (
          <form className="cinema-booking" onSubmit={submitBooking} aria-label="Find your stay">
            <label>
              <span>
                <CalendarDays size={13} /> {text("hero.arrival", "Arrival")}
              </span>
              <input
                type="date"
                value={dates.arrival}
                min={minimumDate}
                onChange={(event) => updateArrival(event.target.value)}
                required
              />
            </label>
            <label>
              <span>
                <CalendarDays size={13} /> {text("hero.departure", "Departure")}
              </span>
              <input
                type="date"
                value={dates.departure}
                min={dates.arrival ? addDays(dates.arrival, 1) : addDays(minimumDate, 1)}
                onChange={(event) =>
                  setDates((current) => ({ ...current, departure: event.target.value }))
                }
                required
              />
            </label>
            <label>
              <span>
                <Users size={13} /> {text("hero.guests", "Guests")}
              </span>
              <select
                value={guests}
                onChange={(event) => setGuests(event.target.value)}
                aria-label="Number of guests"
              >
                {[1, 2, 3, 4, 5, 6].map((count) => (
                  <option value={String(count)} key={count}>
                    {count} {count === 1 ? "guest" : "guests"}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit">
              {text("hero.availability", "Find your stay")} <ArrowRight size={16} strokeWidth={1.6} />
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
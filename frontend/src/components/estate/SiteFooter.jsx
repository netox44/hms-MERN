import { Link } from "react-router-dom";
import { ArrowUpRight, Instagram, Mail, MapPin, Phone } from "lucide-react";
import { hotel } from "../../data/site";
import { useSiteContent } from "../../context/SiteContentContext";
const explore = [{
  to: "/hotel",
  label: "The House"
}, {
  to: "/rooms",
  label: "Rooms & Suites"
}, {
  to: "/offers",
  label: "Packages & Offers"
}, {
  to: "/dining",
  label: "Dining"
}, {
  to: "/gardens",
  label: "Gardens & Pool"
}, {
  to: "/spa",
  label: "Spa & Wellness"
}, {
  to: "/experiences",
  label: "Experiences"
}, {
  to: "/gallery",
  label: "Gallery"
}];
export default function SiteFooter() {
  const {
    hotel,
    text
  } = useSiteContent();
  return <footer className="site-footer">
      <div className="site-footer-top">
        <div className="site-footer-brand">
          <Link to="/" className="site-footer-logo">
            <span className="site-brand-mark" aria-hidden="true">{text("SiteFooter.a36a6718f5", "G")}</span>
            <span className="site-brand-type">
              <strong>{text("SiteFooter.9c7d47a555", "GRANDELLE")}</strong>
              <small>{text("SiteFooter.d18285e095", "HOTEL & GUEST EXPERIENCE")}</small>
            </span>
          </Link>
          <p>{text("SiteFooter.f9ecd285e0", " Thoughtful spaces, attentive service and an easy place to settle in. ")}</p>
          <div className="site-footer-social">
            {hotel.social?.filter(item => item.href).map(item => <a key={item.label} href={item.href} target="_blank" rel="noreferrer noopener">
                {item.label === "Instagram" && <Instagram size={16} strokeWidth={1.5} />}
                {item.label}
              </a>)}
            <Link to="/contact"><Mail size={16} strokeWidth={1.5} />{text("SiteFooter.e341adfd48", " Write to us")}</Link>
          </div>
        </div>

        <div className="site-footer-col">
          <h3>{text("SiteFooter.b965ae66fc", "Explore")}</h3>
          <ul>
            {explore.map(link => <li key={link.to}>
                <Link to={link.to}>{link.label}</Link>
              </li>)}
          </ul>
        </div>

        <div className="site-footer-col">
          <h3>{text("SiteFooter.7c9a8664b1", "Visit")}</h3>
          <address>
            <span><MapPin size={15} strokeWidth={1.5} /> <span>{hotel.locality}</span></span>
            {hotel.phone && <a href={`tel:${hotel.phoneHref}`}><Phone size={15} strokeWidth={1.5} /><span>{hotel.phone}</span></a>}
            {hotel.email && <a href={`mailto:${hotel.email}`}><Mail size={15} strokeWidth={1.5} /><span>{hotel.email}</span></a>}
            {!hotel.phone && !hotel.email && <Link to="/contact"><Mail size={15} strokeWidth={1.5} /><span>{text("SiteFooter.89f2c365e6", "Contact the reservations team")}</span></Link>}
          </address>
        </div>

        <div className="site-footer-col site-footer-book">
          <h3>{text("SiteFooter.a5db5b3a97", "The house is open")}</h3>
          <p>{text("SiteFooter.fa3b5ed511", " Arrival and departure times are confirmed by the reservations team with each stay. ")}</p>
          <Link to="/booking" className="site-footer-cta">{text("SiteFooter.89beaed96c", " Enquire about a stay ")}<ArrowUpRight size={16} strokeWidth={1.5} />
          </Link>
          <Link to="/contact" className="site-footer-quiet">{text("SiteFooter.5ccf941606", " Private events & press ")}</Link>
        </div>
      </div>

      <div className="site-footer-bottom">
        <span>{text("SiteFooter.4ac3285f3a", "© ")}{new Date().getFullYear()}{text("SiteFooter.94bc5483a6", " The Grandelle. All rights reserved.")}</span>
        <span className="site-footer-est">{text("SiteFooter.3c78896e6b", "Karachi, Pakistan")}</span>
        <div>
          <Link to="/privacy">{text("SiteFooter.cf01481f62", "Privacy")}</Link>
          <Link to="/terms">{text("SiteFooter.a55a275aa6", "Terms")}</Link>
          <Link to="/contact">{text("SiteFooter.b37456c453", "Contact")}</Link>
        </div>
      </div>
    </footer>;
}

import { useSiteContent } from "../../context/SiteContentContext";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import Seo from "../../components/estate/Seo";
export default function Legal({
  page = "privacy"
}) {
  const {
    text
  } = useSiteContent();
  const content = {
    privacy: {
      title: text("Legal.cf01481f62", "Privacy"),
      intro: text("Legal.e0eec59d53", "Information about the personal data submitted through The Grandelle website and how it is used to respond to enquiries and manage guest accounts."),
      updated: text("Legal.cb0ecd0ca5", "Last updated · November 2026"),
      sections: [{
        heading: text("Legal.cd83307e09", "Information collected"),
        body: [text("Legal.ab5ee2eb70", "The website may collect information that you submit directly, including your name, email address, account details, reservation dates, guest numbers, service requests and messages."), text("Legal.78c2e091bf", "The website and its hosting or security services may also process technical information needed to operate, protect and troubleshoot the platform. The exact logs and retention periods depend on the production hosting configuration.")]
      }, {
        heading: text("Legal.ee6c3d6fa1", "How information is used"),
        body: [text("Legal.529ca6ac53", "Information submitted through the website is used to create and manage accounts, process reservation requests, respond to enquiries, coordinate guest services and maintain hotel operations."), text("Legal.053f0bf2bd", "Access to guest and reservation information should be limited to authorised personnel whose roles require it. Before launch, the hotel operator must review staff access, retention periods, backups, analytics and all third-party processors used by the deployed system.")]
      }, {
        heading: text("Legal.851b63c076", "Payments and third parties"),
        body: [text("Legal.98bd7026b4", "Never send full card numbers, security codes or account passwords through this website. The hotel will confirm the payment instructions with you after reviewing your reservation."), text("Legal.4e28da8e52", "The deployed website may use hosting, database, email and media-storage providers. The hotel operator is responsible for identifying those providers in its final privacy notice and ensuring that appropriate agreements and safeguards are in place.")]
      }, {
        heading: text("Legal.9b164ce190", "Your choices"),
        body: [text("Legal.c994e6325a", "You may contact the hotel to request access to, correction of or deletion of personal information, subject to applicable legal and operational record-keeping requirements. The deployed operator should provide a monitored contact channel for these requests.")]
      }, {
        heading: text("Legal.b37456c453", "Contact"),
        body: [text("Legal.c07db23e43", "Use the website contact form to submit a privacy-related request. The hotel operator should configure and monitor the destination inbox and publish any additional contact details required by applicable law.")]
      }]
    },
    terms: {
      title: text("Legal.a55a275aa6", "Terms"),
      intro: text("Legal.c5d7f73d4f", "Important information about website enquiries, reservations, payment arrangements and the use of The Grandelle booking platform."),
      updated: text("Legal.cb0ecd0ca5", "Last updated · November 2026"),
      sections: [{
        heading: text("Legal.4fac9ff383", "Enquiries and reservations"),
        body: [text("Legal.b065efd0bf", "A public stay enquiry is a request for information and does not by itself confirm a reservation. Availability, rates, room assignment and applicable conditions must be confirmed by the hotel."), text("Legal.66770fec1e", "Signed-in guests may submit a reservation through the booking system. The reservation record and its current status are shown in the guest account. A reservation remains subject to the hotel's confirmation and the terms communicated for that stay.")]
      }, {
        heading: text("Legal.dfecc7cc62", "Rates and availability"),
        body: [text("Legal.2d7636a08b", "Room details, prices, capacity and availability are loaded from the hotel inventory system and may change. The hotel should confirm the final room, dates, occupancy, applicable taxes, fees and total amount before accepting payment.")]
      }, {
        heading: text("Legal.b41a92bed0", "Payment"),
        body: [text("Legal.f5f5b64993", "Card payments are accepted at reception. Available payment methods and any bank-transfer instructions are shown during booking. Never share full card numbers or security codes through website messages.")]
      }, {
        heading: text("Legal.53a9cf7d65", "Changes and cancellation"),
        body: [text("Legal.5a702356e6", "Modification and cancellation eligibility depends on the reservation status, payment records and the conditions communicated for the booking. The specific cancellation deadline, fees, refund method and no-show terms must be confirmed with the hotel and recorded in the reservation confirmation.")]
      }, {
        heading: text("Legal.97fc9749ba", "Hotel services and content"),
        body: [text("Legal.03e61b749c", "Dining, wellness, activities, facilities and packages are displayed when published by the hotel team. Listings may change and remain subject to availability and confirmation. Images used in general overview sections may be illustrative and should not be treated as a guarantee of a particular room, view or facility.")]
      }, {
        heading: text("Legal.b37456c453", "Contact"),
        body: [text("Legal.650cf266a2", "For questions about a reservation or these terms, use the website contact form and include your reservation reference where applicable.")]
      }]
    }
  };
  const doc = content[page] || content.privacy;
  return <div className="page-estate legal-page">
      <Seo title={doc.title} description={`${doc.title} at The Grandelle — ${doc.intro}`} noIndex />
      <section className="legal-hero">
        <div className="estate-container">
          <span className="eyebrow">{text("Legal.b7cb47e2ae", "The fine print")}</span>
          <h1>{doc.title}</h1>
          <p>{doc.intro}</p>
        </div>
      </section>
      <section>
        <div className="estate-container">
          <div className="legal-body">
            <span className="legal-updated">{doc.updated}</span>
            {doc.sections.map(section => <div key={section.heading}>
                <h2>{section.heading}</h2>
                {section.body.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
              </div>)}
            <p style={{
            marginTop: 34
          }}><Link to="/" className="text-link"><ArrowLeft size={15} strokeWidth={1.5} />{text("Legal.66755fb567", " Return to the house")}</Link></p>
          </div>
        </div>
      </section>
    </div>;
}

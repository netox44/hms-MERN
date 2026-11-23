import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Check, MapPin, Send } from "lucide-react";
import Seo from "../../components/estate/Seo";
import Reveal from "../../components/estate/Reveal";
import { PageHero } from "../../components/estate/Editorial";
import { hotel, images } from "../../data/site";
import { useSiteContent } from "../../context/SiteContentContext";
import { createContactMessage } from "../../services/contactService";
import { useAuth } from "../../context/AuthContext";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export default function Contact() {
  const {
    hotel,
    images,
    text
  } = useSiteContent();
  const {
    user,
    loading: authLoading,
    signOut
  } = useAuth();
  const [params] = useSearchParams();
  const [form, setForm] = useState({
    name: "",
    email: "",
    subject: "",
    message: ""
  });
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState("idle");
  const [feedback, setFeedback] = useState("");
  useEffect(() => {
    const subject = params.get("subject");
    setForm(current => ({
      ...current,
      name: user?.name || current.name,
      email: user?.email || current.email,
      subject: subject || current.subject
    }));
  }, [user, params]);
  const update = field => event => setForm(current => ({
    ...current,
    [field]: event.target.value
  }));
  const validate = () => {
    const next = {};
    if (!form.name.trim()) next.name = "Please enter your name.";else if (form.name.trim().length < 2) next.name = "Please enter at least two characters.";
    if (!form.email.trim()) next.email = "Please enter your email address.";else if (!EMAIL.test(form.email.trim())) next.email = "Please enter a valid email address.";
    if (!form.subject.trim()) next.subject = "Please add a subject.";else if (form.subject.trim().length < 3) next.subject = "Please make the subject a little longer.";
    if (!form.message.trim()) next.message = "Please write a message.";else if (form.message.trim().length < 10) next.message = "Please write at least ten characters.";
    return next;
  };
  const submit = async event => {
    event.preventDefault();
    const next = validate();
    setErrors(next);
    if (Object.keys(next).length) {
      setFeedback("Please check the highlighted fields.");
      return;
    }
    setStatus("sending");
    setFeedback("");
    try {
      const response = await createContactMessage({
        name: form.name.trim(),
        email: form.email.trim(),
        subject: form.subject.trim(),
        message: form.message.trim()
      });
      setStatus("sent");
      setFeedback(response?.message || "Thank you — your message has been received. The hotel team will review your enquiry.");
      setForm(current => ({
        ...current,
        subject: "",
        message: ""
      }));
    } catch (error) {
      const serverErrors = error?.response?.data?.errors;
      if (serverErrors) setErrors(serverErrors);
      setStatus("error");
      setFeedback(serverErrors ? Object.values(serverErrors)[0] : error?.response?.data?.message || "We could not send your message. Please try again later.");
    }
  };
  return <div className="page-estate page-contact">
      <Seo title={text("Contact.b37456c453", "Contact")} description={text("Contact.3a0d9f42ae", "Contact The Grandelle in Karachi for reservation enquiries, hotel services and arrival information.")} image={images.verandah} />

      <PageHero image={images.verandah} eyebrow={text("Contact.b37456c453", "Contact")} title={<>{text("Contact.dc6772199c", "We are here,")}<br /><em>{text("Contact.9b7a7974a2", "quietly.")}</em></>} intro={text("Contact.e67ac32cda", "For reservations, hotel services, arrival information or a general question, send the team a message using the form below.")} meta={<><span>{text("Contact.4db65d3ae1", "Reservation enquiries")}</span><span>{text("Contact.78fab101c0", "Guest services")}</span><span>{text("Contact.3c78896e6b", "Karachi, Pakistan")}</span></>} />

      <section className="section-pad">
        <div className="estate-container contact-estate-grid">
          <Reveal className="contact-estate-info">
            <span className="eyebrow">{text("Contact.d72c64cead", "The house")}</span>
            <h2>{text("Contact.215461f052", "Speak to a person")}</h2>
            <p>{text("Contact.528d2c74dc", " Send your question through the secure contact form. The team can confirm current availability, rates, contact details and arrival instructions before you make plans. ")}</p>

            <div className="contact-rows">
              <div>
                <MapPin size={18} strokeWidth={1.25} />
                <span><small>{text("Contact.21252b9fc2", "Hotel location")}</small><strong>{hotel.address}</strong></span>
              </div>
            </div>

            <div className="contact-hours-note">
              <p>{text("Contact.8c10ba3e9f", " The full street address, arrival time, departure time and any transfer arrangements are confirmed by the hotel team. ")}</p>
            </div>
          </Reveal>

          <Reveal className="contact-estate-form-wrap" delay={80}>
            {authLoading ? <div className="contact-success" role="status"><span className="eyebrow">Guest access</span><h2>Checking your account</h2><p>Please wait while we verify your sign-in.</p></div> : user?.role !== "guest" ? <div className="contact-success"><span className="eyebrow">Guest access required</span><h2>Sign in to contact the hotel.</h2><p>Contact enquiries are linked to your guest account so the team can respond securely and you can keep your requests associated with your profile.</p><div className="form-footer"><Link to="/login" state={{ from: "/contact" }} className="btn-estate is-dark">Sign in</Link><Link to="/register" className="text-link">Create a guest account</Link>{user && <button type="button" className="text-link" onClick={signOut}>Sign out of staff account</button>}</div></div> : status === "sent" ? <div className="contact-success" role="status">
                <span className="contact-success-icon"><Check size={22} strokeWidth={1.5} /></span>
                <span className="eyebrow">{text("Contact.8b18ff077a", "Message received")}</span>
                <h2>{text("Contact.174534c6b3", "Thank you.")}</h2>
                <p>{feedback}</p>
                <button type="button" className="btn-estate is-dark" onClick={() => {
              setStatus("idle");
              setFeedback("");
            }}>{text("Contact.91646d2815", " Send another message ")}</button>
              </div> : <form className="contact-form-estate" onSubmit={submit} noValidate>
                <div className="form-heading">
                  <span className="eyebrow">{text("Contact.32d5db4c0f", "Write to us")}</span>
                  <h2>{text("Contact.dc2661eea8", "Send a message")}</h2>
                  <p>{text("Contact.affcb70743", "Fields marked with an asterisk are required.")}</p>
                </div>

                <div className="field-grid">
                  <label>
                    <span id="contact-field-label-1">{text("Contact.d145bb8309", "Name *")}</span>
                    <input type="text" value={form.name} onChange={update("name")} autoComplete="name" readOnly={Boolean(user)} aria-invalid={Boolean(errors.name)} maxLength={60} aria-labelledby="contact-field-label-1" />
                    {errors.name && <small>{errors.name}</small>}
                  </label>
                  <label>
                    <span id="contact-field-label-2">{text("Contact.604e4bff22", "Email *")}</span>
                    <input type="email" value={form.email} onChange={update("email")} autoComplete="email" readOnly={Boolean(user)} aria-invalid={Boolean(errors.email)} maxLength={120} aria-labelledby="contact-field-label-2" />
                    {errors.email && <small>{errors.email}</small>}
                  </label>
                  <label className="is-full">
                    <span id="contact-field-label-3">{text("Contact.e7c6a032ad", "Subject *")}</span>
                    <input type="text" value={form.subject} onChange={update("subject")} placeholder={text("Contact.182f3c4f05", "A stay, a table, a transfer…")} aria-invalid={Boolean(errors.subject)} maxLength={120} aria-labelledby="contact-field-label-3" />
                    {errors.subject && <small>{errors.subject}</small>}
                  </label>
                  <label className="is-full">
                    <span id="contact-field-label-4">{text("Contact.8addb89125", "Message *")}</span>
                    <textarea rows={7} value={form.message} onChange={update("message")} placeholder={text("Contact.1df4f4bff7", "Tell us a little about what you have in mind.")} aria-invalid={Boolean(errors.message)} maxLength={1000} aria-labelledby="contact-field-label-4" />
                    {errors.message && <small>{errors.message}</small>}
                  </label>
                </div>

                {feedback && status === "error" && <div className="form-notice is-error" role="alert">{feedback}</div>}

                <div className="form-footer">
                  <p>{text("Contact.70255cf0f6", " We use your details only to answer your message. No newsletters unless you ask. ")}</p>
                  <button type="submit" className="btn-estate is-dark" disabled={status === "sending"}>
                    {status === "sending" ? "Sending…" : "Send message"}
                    <Send size={16} strokeWidth={1.5} />
                  </button>
                </div>
              </form>}
          </Reveal>
        </div>
      </section>

      <section className="contact-faq section-pad">
        <div className="estate-container">
          <div className="contact-faq-head">
            <span className="eyebrow">{text("Contact.9741ee4f14", "Before you write")}</span>
            <h2>{text("Contact.e6eeac7ff0", "Questions we are often asked")}</h2>
          </div>
          <div className="faq-list">
            {[{
            q: text("Contact.faq1Question", "Does an enquiry confirm a reservation?"),
            a: text("Contact.faq1Answer", "An enquiry is a request for information. The hotel team confirms availability, rates and booking terms in writing. Signed-in guests can submit a reservation through the booking form.")
          }, {
            q: text("Contact.faq2Question", "How can I pay for my stay?"),
            a: text("Contact.faq2Answer", "Choose from the payment methods shown during booking. Card payments are completed at reception. Bank-transfer instructions are displayed when that method is available.")
          }, {
            q: text("Contact.faq3Question", "Where can I see available hotel services?"),
            a: text("Contact.faq3Answer", "Dining, wellness, activities, facilities and special offers are shown on the website as the hotel team publishes them.")
          }].map((item, index) => <details key={item.q} open={index === 0}>
                <summary>{item.q}<span>{text("Contact.a979ef10cc", "+")}</span></summary>
                <p>{item.a}</p>
              </details>)}
          </div>
        </div>
      </section>
    </div>;
}

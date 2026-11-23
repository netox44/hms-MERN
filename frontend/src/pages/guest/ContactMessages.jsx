import { useEffect, useState } from "react";
import { Mail, MessageCircle, Clock3, RefreshCw } from "lucide-react";
import PageHeader from "../../components/common/PageHeader";
import Loader from "../../components/common/Loader";
import EmptyState from "../../components/common/EmptyState";
import StatusBadge from "../../components/common/StatusBadge";
import { getMyContactMessages } from "../../services/contactService";

const formatDate = (value) => value
  ? new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })
  : "—";

export default function GuestContactMessages() {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadMessages = async (showLoader = true) => {
    if (showLoader) setLoading(true);
    setError("");
    try {
      const result = await getMyContactMessages();
      setMessages(Array.isArray(result?.messages) ? result.messages : []);
    } catch (err) {
      setError(err?.response?.data?.message || "Your contact conversations could not be loaded.");
    } finally {
      if (showLoader) setLoading(false);
    }
  };

  useEffect(() => {
    loadMessages();
    const refreshInterval = window.setInterval(() => {
      if (document.visibilityState === "visible") loadMessages(false);
    }, 30000);
    return () => window.clearInterval(refreshInterval);
  }, []);

  return (
    <div className="page-container guest-contact-page">
      <PageHeader
        eyebrow="Guest correspondence"
        title="My Messages"
        text="Your messages to The Grandelle and the hotel team's replies are kept together here."
        action={<button type="button" className="btn btn-outline" onClick={() => loadMessages()} disabled={loading}><RefreshCw size={15} /> Refresh</button>}
      />

      {error && <div className="notice error" role="alert">{error}</div>}
      {loading ? <Loader label="Loading your messages..." /> : messages.length === 0 ? (
        <EmptyState
          title="No conversations yet"
          text="When you contact the hotel, your message and any reply from the team will appear here."
        />
      ) : (
        <div className="guest-conversation-list">
          {messages.map((item) => (
            <article className="dashboard-panel guest-conversation-card" key={item._id}>
              <header className="guest-conversation-head">
                <div className="guest-conversation-heading">
                  <span className="guest-conversation-icon"><Mail size={18} /></span>
                  <div>
                    <span className="eyebrow">Contact conversation</span>
                    <h2>{item.subject}</h2>
                    <small>Sent {formatDate(item.createdAt)}</small>
                  </div>
                </div>
                <StatusBadge value={item.isReplied ? "replied" : "awaiting reply"} />
              </header>

              <div className="guest-conversation-thread">
                <section className="guest-message guest-message-sent">
                  <div className="guest-message-meta">
                    <strong>Your message</strong>
                    <span><Clock3 size={13} /> {formatDate(item.createdAt)}</span>
                  </div>
                  <p>{item.message}</p>
                </section>

                {(item.replies || []).map((reply) => (
                  <section className="guest-message guest-message-reply" key={reply._id}>
                    <div className="guest-message-meta">
                      <strong><MessageCircle size={14} /> {reply.repliedBy?.name || "The Grandelle team"}</strong>
                      <span><Clock3 size={13} /> {formatDate(reply.repliedAt)}</span>
                    </div>
                    <p>{reply.message}</p>
                  </section>
                ))}
              </div>
              {!item.isReplied && (
                <p className="guest-conversation-pending">Your message has been received. The hotel team will reply here and by email.</p>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

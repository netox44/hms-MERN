import { toast } from "react-toastify";
import { useEffect, useState } from "react";
import { Mail, MailOpen, Trash2, Reply, X, Send, Clock } from "lucide-react";
import PageHeader from "../../components/common/PageHeader";
import Loader from "../../components/common/Loader";
import StatusBadge from "../../components/common/StatusBadge";
import EmptyState from "../../components/common/EmptyState";
import { getContactMessages, markContactMessageRead, deleteContactMessage, replyToContactMessage } from "../../services/contactService";

const notifyError = (setter, value) => { setter(value); if (value) toast.error(value, { toastId: `grandelle-error-${String(value).trim()}` }); };
const notifySuccess = (setter, value) => { if (value) toast.success(value); if (setter) setter(""); };

export default function ContactMessages() {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setErrorState] = useState("");

  const load = async () => {
    try {
      const data = await getContactMessages();
      setMessages(data.messages || []);
    } catch (e) {
      console.error(e);
      notifyError(setErrorState, e?.response?.data?.message || "Unable to load contact messages.");
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  useEffect(() => {
    if (!selected) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selected]);

  const openMessage = async (message) => {
    setSelected(message);
    setReply("");
    notifyError(setErrorState, "");
    if (!message.isRead) {
      try {
        const data = await markContactMessageRead(message._id);
        const updated = data.message || { ...message, isRead: true };
        setMessages(items => items.map(m => m._id === message._id ? updated : m));
        setSelected(updated);
      } catch (e) { console.error(e); }
    }
  };

  const remove = async (id) => {
    if (!window.confirm("Delete this contact message?")) return;
    try {
      await deleteContactMessage(id);
      setMessages(items => items.filter(m => m._id !== id));
      if (selected?._id === id) setSelected(null);
    } catch (e) { notifyError(setErrorState, e?.response?.data?.message || "Unable to delete message."); }
  };

  const sendReply = async (event) => {
    event.preventDefault();
    if (!selected || !reply.trim()) return;
    setSending(true); notifyError(setErrorState, "");
    try {
      const data = await replyToContactMessage(selected._id, reply.trim());
      const updated = data.contactMessage;
      setMessages(items => items.map(m => m._id === updated._id ? updated : m));
      setSelected(updated);
      setReply("");
      if (!data.emailSent) notifyError(setErrorState, data.emailError || "Reply saved, but email sending failed.");
    } catch (e) {
      notifyError(setErrorState, e?.response?.data?.message || "Unable to send reply.");
    } finally { setSending(false); }
  };

  return <div className="page-container">
    <PageHeader eyebrow="Admin" title="Contact messages" text="Messages sent through the website contact form." />
    {error && <div className="notice error">{error}</div>}
    {loading ? <Loader /> : messages.length === 0 ? <EmptyState title="No contact messages" text="Messages submitted from the Contact page will appear here." /> : <div className="contact-message-list">
      {messages.map(m => <article key={m._id} className={`contact-message-card ${m.isRead ? "" : "is-unread"}`}>
        <div className="contact-message-head">
          <span className="contact-message-icon">{m.isRead ? <MailOpen size={18}/> : <Mail size={18}/>}</span>
          <div className="contact-message-title"><div className="contact-message-title-row"><h3>{m.subject}</h3><StatusBadge value={m.isReplied ? "replied" : m.isRead ? "read" : "unread"}/></div><p>{m.name} · {m.email}</p></div>
          <small>{new Date(m.createdAt).toLocaleString()}</small>
        </div>
        <div className="contact-message-body">{m.message}</div>
        {m.replies?.length > 0 && <div className="contact-reply-summary">{m.replies.length} {m.replies.length === 1 ? "reply" : "replies"} · Last reply {new Date(m.lastRepliedAt).toLocaleString()}</div>}
        <div className="contact-message-actions">
          <button type="button" className="btn btn-outline btn-sm" onClick={() => openMessage(m)}><Reply size={15}/> {m.replies?.length ? "View / Reply" : "Reply"}</button>
          {!m.isRead && <button type="button" className="btn btn-outline btn-sm" onClick={() => openMessage(m)}><MailOpen size={15}/> Mark as read</button>}
          <button type="button" className="btn btn-outline danger-btn btn-sm" onClick={() => remove(m._id)}><Trash2 size={15}/> Delete</button>
        </div>
      </article>)}
    </div>}

    {selected && <div className="contact-reply-overlay" role="dialog" aria-modal="true">
      <div className="contact-reply-modal">
        <div className="contact-reply-modal-head"><div><span className="eyebrow">Contact conversation</span><h2>{selected.subject}</h2><p>{selected.name} · {selected.email}</p></div><button type="button" className="icon-button" onClick={() => setSelected(null)} aria-label="Close"><X size={19}/></button></div>
        <div className="contact-conversation">
          <div className="contact-thread incoming"><div className="thread-meta"><strong>{selected.name}</strong><span><Clock size={13}/> {new Date(selected.createdAt).toLocaleString()}</span></div><p>{selected.message}</p></div>
          {(selected.replies || []).map((item) => <div className="contact-thread outgoing" key={item._id}><div className="thread-meta"><strong>{item.repliedBy?.name || "Admin"}</strong><span><Clock size={13}/> {new Date(item.repliedAt).toLocaleString()}</span></div><p>{item.message}</p></div>)}
        </div>
        <form onSubmit={sendReply} className="contact-reply-form">
          <label>Reply to {selected.email}<textarea value={reply} onChange={e => setReply(e.target.value)} maxLength={2000} rows={5} placeholder="Write your reply..." required /></label>
          <div className="contact-reply-form-foot"><span>{reply.length}/2000</span><div><button type="button" className="btn btn-secondary" onClick={() => setSelected(null)}>Close</button><button type="submit" className="btn btn-primary" disabled={sending || !reply.trim()}><Send size={15}/>{sending ? "Sending..." : "Send Reply"}</button></div></div>
        </form>
      </div>
    </div>}
  </div>;
}

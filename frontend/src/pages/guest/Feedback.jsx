import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import PageHeader from "../../components/common/PageHeader";
import Loader from "../../components/common/Loader";
import EmptyState from "../../components/common/EmptyState";
import {
  createFeedback,
  getMyFeedback,
  getAllFeedback,
  replyToFeedback,
  deleteFeedback,
} from "../../services/feedbackService";
import { getMyReservations } from "../../services/reservationService";
import { useAuth } from "../../context/AuthContext";

const notifyError = (setter, value) => {
  setter(value);
  if (value) toast.error(value, { toastId: `grandelle-error-${String(value).trim()}` });
};
const notifySuccess = (setter, value) => {
  if (value) toast.success(value);
  if (setter) setter("");
};

export default function Feedback() {
  const { user } = useAuth();
  const role = user?.role || "guest";
  const isStaff = role === "manager" || role === "admin";

  const [feedback, setFeedback] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [replyingId, setReplyingId] = useState(null);
  const [replyText, setReplyText] = useState("");
  const [error, setErrorState] = useState("");
  const [message, setMessageState] = useState("");

  const [form, setForm] = useState({
    reservation: "",
    rating: 5,
    comment: "",
  });

  useEffect(() => {
    let mounted = true;
    const loadData = async () => {
      try {
        setLoading(true);
        notifyError(setErrorState, "");

        if (isStaff) {
          const response = await getAllFeedback();
          if (!mounted) return;
          setFeedback(response?.feedback || response?.data || []);
          return;
        }

        const [reservationResponse, feedbackResponse] = await Promise.all([
          getMyReservations(),
          getMyFeedback(),
        ]);

        if (!mounted) return;
        setReservations(reservationResponse?.reservations || reservationResponse?.data || []);
        setFeedback(feedbackResponse?.feedback || feedbackResponse?.data || []);
      } catch (err) {
        if (!mounted) return;
        console.error("Feedback loading error:", err);
        notifyError(setErrorState, err.response?.data?.message || "Failed to load feedback information.");
      } finally {
        if (mounted) setLoading(false);
      }
    };

    loadData();
    return () => {
      mounted = false;
    };
  }, [isStaff]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((previous) => ({ ...previous, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.reservation) {
      notifyError(setErrorState, "Please select a reservation.");
      return;
    }
    if (!form.comment.trim()) {
      notifyError(setErrorState, "Please write your feedback.");
      return;
    }

    try {
      setSubmitting(true);
      notifyError(setErrorState, "");
      notifySuccess(setMessageState, "");

      await createFeedback({
        reservation: form.reservation,
        rating: Number(form.rating),
        comment: form.comment.trim(),
      });

      notifySuccess(setMessageState, "Thank you! Your feedback has been submitted successfully.");
      setForm({ reservation: "", rating: 5, comment: "" });

      const response = await getMyFeedback();
      setFeedback(response?.feedback || response?.data || []);
    } catch (err) {
      console.error("Submit feedback error:", err);
      notifyError(setErrorState, err.response?.data?.message || "Failed to submit feedback.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartReply = (item) => {
    notifyError(setErrorState, "");
    notifySuccess(setMessageState, "");
    setReplyingId(item._id);
    setReplyText(item.reply || "");
  };

  const handleCancelReply = () => {
    setReplyingId(null);
    setReplyText("");
  };

  const handleSendReply = async (id) => {
    if (!replyText.trim()) {
      notifyError(setErrorState, "Please write a reply.");
      return;
    }

    try {
      notifyError(setErrorState, "");
      notifySuccess(setMessageState, "");

      const response = await replyToFeedback(id, replyText.trim());
      const updatedFeedback = response?.feedback;

      if (updatedFeedback) {
        setFeedback((previous) =>
          previous.map((item) => (item._id === id ? updatedFeedback : item)),
        );
      } else {
        const refresh = await getAllFeedback();
        setFeedback(refresh?.feedback || refresh?.data || []);
      }

      setReplyingId(null);
      setReplyText("");
      notifySuccess(setMessageState, "Reply sent successfully.");
    } catch (err) {
      console.error("Reply error:", err);
      notifyError(setErrorState, err.response?.data?.message || "Failed to send reply.");
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this feedback?")) return;
    try {
      notifyError(setErrorState, "");
      notifySuccess(setMessageState, "");
      await deleteFeedback(id);
      setFeedback((previous) => previous.filter((item) => item._id !== id));
      notifySuccess(setMessageState, "Feedback deleted successfully.");
    } catch (err) {
      console.error("Delete feedback error:", err);
      notifyError(setErrorState, err.response?.data?.message || "Failed to delete feedback.");
    }
  };

  if (loading) return <Loader />;

  if (isStaff) {
    return (
      <div className="page-container">
        <PageHeader
          eyebrow={`${role} portal`}
          title="Guest Feedback"
          text="Review guest experiences and respond to their feedback."
        />

        {error && <div className="notice error">{error}</div>}
        {message && <div className="notice">{message}</div>}

        <section className="dashboard-section">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">Reviews</span>
              <h2>Guest Reviews</h2>
              <p className="muted">Read guest feedback and send a response when needed.</p>
            </div>
          </div>

          {feedback.length === 0 ? (
            <EmptyState
              title="No guest feedback yet"
              text="Reviews submitted by guests will appear here."
            />
          ) : (
            <div className="cards-grid">
              {feedback.map((item) => {
                const rating = Number(item.rating) || 0;
                const guestName = item.guest?.user?.name || item.guest?.name || item.user?.name || "Guest";
                const guestEmail = item.guest?.user?.email || item.guest?.email || item.user?.email || "";
                const roomNumber = item.reservation?.room?.roomNumber || item.reservation?.roomNumber || "";

                return (
                  <article className="form-card" key={item._id}>
                    <div className="feedback-card-head">
                      <div>
                        <h3>{guestName}</h3>
                        {guestEmail && <small>{guestEmail}</small>}
                      </div>
                      {roomNumber && <span className="eyebrow">Room {roomNumber}</span>}
                    </div>

                    <div className="feedback-rating">
                      {"★".repeat(rating)}
                      {"☆".repeat(5 - rating)}
                    </div>

                    <p>{item.comment || item.message || "No comment provided."}</p>

                    {item.createdAt && (
                      <small>Submitted on {new Date(item.createdAt).toLocaleDateString()}</small>
                    )}

                    {item.reply && (
                      <div className="feedback-reply-panel">
                        <strong>Manager Response</strong>
                        <p>{item.reply}</p>
                        {item.repliedAt && (
                          <small>Replied on {new Date(item.repliedAt).toLocaleDateString()}</small>
                        )}
                      </div>
                    )}

                    {replyingId === item._id ? (
                      <div className="stack-form">
                        <label>
                          Reply to guest
                          <textarea
                            value={replyText}
                            onChange={(e) => setReplyText(e.target.value)}
                            placeholder="Write a professional response to the guest..."
                            rows="4"
                          />
                        </label>
                        <div className="table-actions">
                          <button type="button" className="btn btn-primary" onClick={() => handleSendReply(item._id)}>
                            Send Reply
                          </button>
                          <button type="button" className="btn btn-outline" onClick={handleCancelReply}>
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="table-actions">
                        <button type="button" className="btn btn-primary" onClick={() => handleStartReply(item)}>
                          {item.reply ? "Reply Again" : "Reply"}
                        </button>
                        <button type="button" className="btn btn-outline danger-btn" onClick={() => handleDelete(item._id)}>
                          Delete
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className="page-container">
      <PageHeader
        eyebrow="Guest portal"
        title="Feedback"
        text="Share your experience with The Grandelle."
      />

      {error && <div className="notice error">{error}</div>}
      {message && <div className="notice">{message}</div>}

      <div className="two-col">
        <div className="form-card">
          <h2>Share your experience</h2>
          <p>Tell us about your recent stay at The Grandelle.</p>

          <form className="stack-form" onSubmit={handleSubmit}>
            <label>
              Select reservation
              <select name="reservation" value={form.reservation} onChange={handleChange} required>
                <option value="">Choose your reservation</option>
                {reservations.map((reservation) => {
                  const roomNumber = reservation.room?.roomNumber || "Room";
                  const roomName = reservation.room?.roomType?.name || reservation.room?.name || "Hotel Room";
                  const checkIn = reservation.checkInDate ? new Date(reservation.checkInDate).toLocaleDateString() : "";
                  const checkOut = reservation.checkOutDate ? new Date(reservation.checkOutDate).toLocaleDateString() : "";
                  return (
                    <option key={reservation._id} value={reservation._id}>
                      {roomName} — Room {roomNumber} — {checkIn} to {checkOut}
                    </option>
                  );
                })}
              </select>
            </label>

            {reservations.length === 0 && (
              <EmptyState
                title="No reservations to review"
                text="Once you have completed or upcoming stays, you can leave feedback about them here."
              />
            )}

            <label>
              Rating
              <select name="rating" value={form.rating} onChange={handleChange} required>
                <option value="5">★★★★★ Excellent</option>
                <option value="4">★★★★ Very Good</option>
                <option value="3">★★★ Good</option>
                <option value="2">★★ Fair</option>
                <option value="1">★ Poor</option>
              </select>
            </label>

            <label>
              Your feedback
              <textarea
                name="comment"
                value={form.comment}
                onChange={handleChange}
                placeholder="Tell us about your stay..."
                rows="6"
                required
              />
            </label>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting || reservations.length === 0}
            >
              {submitting ? "Submitting..." : "Submit feedback"}
            </button>
          </form>
        </div>

        <section className="dashboard-section">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">Submitted</span>
              <h2>Your feedback</h2>
            </div>
          </div>

          {feedback.length === 0 ? (
            <EmptyState
              title="No feedback submitted yet"
              text="Share your experience after a stay and it will appear here."
            />
          ) : (
            <div className="card-list">
              {feedback.map((item) => {
                const rating = Number(item.rating) || 0;
                return (
                  <article className="form-card" key={item._id}>
                    <div className="feedback-rating">
                      {"★".repeat(rating)}
                      {"☆".repeat(5 - rating)}
                    </div>
                    <p>{item.comment || item.message || "No comment provided."}</p>
                    {item.reservation && (
                      <small>
                        Reservation:{" "}
                        {item.reservation.room?.roomNumber
                          ? `Room ${item.reservation.room.roomNumber}`
                          : "Your reservation"}
                      </small>
                    )}
                    {item.createdAt && (
                      <small>Submitted on {new Date(item.createdAt).toLocaleDateString()}</small>
                    )}
                    {item.reply && (
                      <div className="feedback-reply-panel">
                        <strong>The Grandelle Response</strong>
                        <p>{item.reply}</p>
                        {item.repliedAt && (
                          <small>Replied on {new Date(item.repliedAt).toLocaleDateString()}</small>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
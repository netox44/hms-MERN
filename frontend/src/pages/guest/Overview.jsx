import { Link } from "react-router-dom";
import { CalendarDays, Hotel, MessageSquare, Star } from "lucide-react";
import { useEffect, useState } from "react";
import { getMyReservations } from "../../services/reservationService";
import { getMyFeedback } from "../../services/feedbackService";
import { getMyGuestProfile } from "../../services/guestService";
import StatCard from "../../components/common/StatCard";
import Loader from "../../components/common/Loader";
import PageHeader from "../../components/common/PageHeader";
import EmptyState from "../../components/common/EmptyState";
import StatusBadge from "../../components/common/StatusBadge";
import { date, money } from "../../utils/helpers";
export default function Overview() {
  const [state, setState] = useState({ r: [], f: [], p: null, loading: true });
  useEffect(() => {
    Promise.allSettled([
      getMyReservations(),
      getMyFeedback(),
      getMyGuestProfile(),
    ]).then(([r, f, p]) =>
      setState({
        r:
          r.status === "fulfilled"
            ? r.value.reservations || r.value.data || r.value || []
            : [],
        f:
          f.status === "fulfilled"
            ? f.value.feedback || f.value.data || f.value || []
            : [],
        p:
          p.status === "fulfilled"
            ? p.value.guest || p.value.data || p.value
            : null,
        loading: false,
      }),
    );
  }, []);
  if (state.loading) return <Loader />;
  return (
    <>
      <PageHeader
        eyebrow="Guest portal"
        title="Your stay, beautifully managed."
        text="View reservations, request services and keep your profile up to date."
        action={
          <Link to="/rooms" className="btn btn-primary">
            Explore rooms
          </Link>
        }
      />
      <div className="stats-grid">
        <StatCard
          icon={<CalendarDays />}
          label="Reservations"
          value={state.r.length}
        />
        <StatCard
          icon={<Hotel />}
          label="Active stays"
          value={
            state.r.filter((x) =>
              ["confirmed", "checked-in"].includes(x.status),
            ).length
          }
        />
        <StatCard
          icon={<MessageSquare />}
          label="Feedback"
          value={state.f.length}
        />
        <StatCard icon={<Star />} label="Guest status" value="Welcome" />
      </div>
      <section className="dashboard-panel">
        <div className="panel-heading">
          <div>
            <span className="eyebrow">Recent</span>
            <h2>Reservations</h2>
          </div>
          <Link to="/dashboard/reservations" className="text-link">
            View all
          </Link>
        </div>
        {state.r.slice(0, 4).map((x) => (
          <div className="list-row" key={x._id}>
            <div>
              <strong>Room {x.room?.roomNumber || "—"}</strong>
              <span>
                {date(x.checkInDate)} — {date(x.checkOutDate)}
              </span>
            </div>
            <div>
              <strong>{money(x.totalAmount)}</strong>
              <StatusBadge value={x.status} />
            </div>
          </div>
        ))}
        {!state.r.length && (
          <EmptyState
            title="No reservations yet"
            text="Book your first stay from the hotel website and it will appear here."
          />
        )}
      </section>
    </>
  );
}

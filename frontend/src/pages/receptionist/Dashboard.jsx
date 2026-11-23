import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  CalendarDays,
  LogIn,
  LogOut,
  BedDouble,
  Users,
  ClipboardList,
  WalletCards,
} from "lucide-react";

import PageHeader from "../../components/common/PageHeader";
import StatCard from "../../components/common/StatCard";
import Loader from "../../components/common/Loader";
import StatusBadge from "../../components/common/StatusBadge";

import { getFrontDeskReservations } from "../../services/reservationService";
import { getPublicRooms } from "../../services/roomService";

export default function ReceptionistDashboard() {
  const [reservations, setReservations] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        setLoading(true);
        const [reservationResponse, roomResponse] = await Promise.allSettled([
          getFrontDeskReservations(),
          getPublicRooms(),
        ]);

        if (reservationResponse.status === "fulfilled") {
          const data = reservationResponse.value?.data || reservationResponse.value;
          setReservations(data?.reservations || data || []);
        }

        if (roomResponse.status === "fulfilled") {
          const data = roomResponse.value?.data || roomResponse.value;
          setRooms(data?.rooms || data || []);
        }
      } catch (error) {
        console.error("Receptionist dashboard error:", error);
      } finally {
        setLoading(false);
      }
    };

    loadDashboard();
  }, []);

  if (loading) return <Loader />;

  const confirmedReservations = reservations.filter((r) => r.status === "confirmed");
  const checkedInGuests = reservations.filter((r) => r.status === "checked-in");
  const availableRooms = rooms.filter(
    (room) => room.status === "available" && room.isActive !== false,
  );

  const today = new Date();
  const isSameDay = (value) => {
    if (!value) return false;
    const d = new Date(value);
    return (
      d.getFullYear() === today.getFullYear() &&
      d.getMonth() === today.getMonth() &&
      d.getDate() === today.getDate()
    );
  };

  const todayArrivals = reservations.filter(
    (r) => r.status === "confirmed" && isSameDay(r.checkInDate),
  );
  const todayDepartures = reservations.filter(
    (r) => r.status === "checked-in" && isSameDay(r.checkOutDate),
  );

  return (
    <div className="page-container">
      <PageHeader
        eyebrow="Reception"
        title="Front Desk Dashboard"
        text="Manage today's arrivals, departures, guests and room activity."
      />

      <div className="stats-grid">
        <StatCard icon={<CalendarDays />} label="Confirmed Reservations" value={confirmedReservations.length} />
        <StatCard icon={<LogIn />} label="Today's Arrivals" value={todayArrivals.length} />
        <StatCard icon={<LogOut />} label="Today's Departures" value={todayDepartures.length} />
        <StatCard icon={<Users />} label="Checked-in Guests" value={checkedInGuests.length} />
        <StatCard icon={<BedDouble />} label="Available Rooms" value={availableRooms.length} />
        <StatCard icon={<ClipboardList />} label="Total Reservations" value={reservations.length} />
      </div>

      <section className="dashboard-panel">
        <div className="panel-heading">
          <div>
            <span className="eyebrow">Front desk</span>
            <h2>Quick actions</h2>
          </div>
        </div>

        <div className="quick-actions">
          <Link to="/dashboard/reservations" className="action-card">
            <CalendarDays />
            <div>
              <h3>Reservations</h3>
              <p>View and manage guest reservations.</p>
            </div>
          </Link>

          <Link to="/dashboard/check-in" className="action-card">
            <LogIn />
            <div>
              <h3>Guest Check-in</h3>
              <p>Check in a confirmed reservation.</p>
            </div>
          </Link>

          <Link to="/dashboard/check-out" className="action-card">
            <LogOut />
            <div>
              <h3>Guest Check-out</h3>
              <p>Complete a guest's departure.</p>
            </div>
          </Link>

          <Link to="/dashboard/billing" className="action-card">
            <WalletCards />
            <div>
              <h3>Billing &amp; Folios</h3>
              <p>Create guest bills and record payments.</p>
            </div>
          </Link>
        </div>
      </section>

      <div className="two-col">
        <section className="dashboard-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">Today</span>
              <h2>Today's arrivals</h2>
            </div>
            <Link to="/dashboard/check-in" className="btn btn-outline btn-sm">
              Check-in desk
            </Link>
          </div>

          {todayArrivals.length === 0 ? (
            <div className="empty-state">
              <h3>No arrivals today</h3>
              <p>There are no confirmed arrivals scheduled for today.</p>
            </div>
          ) : (
            <div className="data-list">
              {todayArrivals.map((reservation) => {
                const guest = reservation.guest;
                const guestUser = guest?.user;
                const room = reservation.room;
                return (
                  <div className="data-row" key={reservation._id}>
                    <div>
                      <strong>{guestUser?.name || guest?.name || "Guest"}</strong>
                      <span>Room {room?.roomNumber || "—"}</span>
                    </div>
                    <Link
                      to={`/dashboard/check-in?reservation=${reservation._id}`}
                      className="btn btn-primary btn-sm"
                    >
                      Check-in
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="dashboard-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">In-house</span>
              <h2>Currently checked-in</h2>
            </div>
            <Link to="/dashboard/check-out" className="btn btn-outline btn-sm">
              Check-out desk
            </Link>
          </div>

          {checkedInGuests.length === 0 ? (
            <div className="empty-state">
              <h3>No guests currently checked in</h3>
              <p>Checked-in guests will appear here.</p>
            </div>
          ) : (
            <div className="data-list">
              {checkedInGuests.slice(0, 5).map((reservation) => {
                const guest = reservation.guest;
                const guestUser = guest?.user;
                const room = reservation.room;
                return (
                  <div className="data-row" key={reservation._id}>
                    <div>
                      <strong>{guestUser?.name || guest?.name || "Guest"}</strong>
                      <span>
                        Room {room?.roomNumber || "—"}
                        {isSameDay(reservation.checkOutDate) ? " · departs today" : ""}
                      </span>
                    </div>
                    <StatusBadge value="checked-in" />
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
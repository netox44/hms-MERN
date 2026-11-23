import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  BedDouble,
  CalendarDays,
  ClipboardCheck,
  FileText,
  LogIn,
  LogOut,
  MessageSquare,
  ReceiptText,
  Users,
  WalletCards,
  Wrench,
  Building2,
  Globe2,
  PanelsTopLeft,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import StatCard from "../../components/common/StatCard";
import Loader from "../../components/common/Loader";
import EmptyState from "../../components/common/EmptyState";
import StatusBadge from "../../components/common/StatusBadge";
import {
  getMyReservations,
  getFrontDeskReservations,
} from "../../services/reservationService";
import { getMyInvoices } from "../../services/invoiceService";
import { getMyFeedback } from "../../services/feedbackService";
import { getPublicRooms, getRooms } from "../../services/roomService";
import { getUsers } from "../../services/userService";
import { getTasks } from "../../services/housekeepingService";
import { getRequests } from "../../services/maintenanceService";
import { getDashboardReport } from "../../services/reportService";
import { date, money } from "../../utils/helpers";

import { readRows, isToday, calculateOccupancy } from "../../utils/dashboardData";
const greeting = (user) => {
  const words = user?.name?.trim()?.split(/\s+/) || [];
  if (!words.length) return "there";
  
  
  const [first] = words;
  return /^(the|a|an)$/i.test(first) && words.length > 1 ? words.join(" ") : first;
};

function QuickAction({ to, icon: Icon, title, description }) {
  return (
    <Link to={to} className="action-card grandelle-quick-action">
      <span className="grandelle-action-icon"><Icon size={19} /></span>
      <span className="grandelle-action-copy">
        <strong>{title}</strong>
        <small>{description}</small>
      </span>
      <ArrowUpRight className="grandelle-action-arrow" size={17} />
    </Link>
  );
}

function ReservationRow({ reservation, guest = false }) {
  const room = reservation.room;
  const guestInfo = reservation.guest?.user || reservation.guest;
  const title = room?.roomNumber ? `Room ${room.roomNumber}` : room?.roomType?.name || "Room reservation";
  const destination = guest ? `/dashboard/reservations/${reservation._id}` : "/dashboard/reservations";
  return (
    <article className="grandelle-dashboard-row" key={reservation._id}>
      <div className="grandelle-dashboard-row-icon"><BedDouble size={18} /></div>
      <div className="grandelle-dashboard-row-main">
        <strong>{guest ? title : guestInfo?.name || guestInfo?.email || "Guest reservation"}</strong>
        <span>{guest ? `${date(reservation.checkInDate)} – ${date(reservation.checkOutDate)}` : `${title} · ${date(reservation.checkInDate)} – ${date(reservation.checkOutDate)}`}</span>
      </div>
      <div className="grandelle-dashboard-row-end">
        <strong>{money(reservation.totalAmount || 0)}</strong>
        <StatusBadge value={reservation.status || "pending"} />
      </div>
      <Link className="grandelle-row-link" to={destination} aria-label={`Open ${title}`}>
        <ArrowUpRight size={17} />
      </Link>
    </article>
  );
}

export default function Overview() {
  const { user } = useAuth();
  const role = String(user?.role || "guest").trim().toLowerCase();
  const [state, setState] = useState({
    reservations: [], rooms: [], users: [], tasks: [], requests: [],
    invoices: [], feedback: [], report: null, loading: true, error: "",
  });

  useEffect(() => {
    let active = true;
    const load = async () => {
      setState((current) => ({ ...current, loading: true, error: "" }));
      try {
        let reservations = [];
        let rooms = [];
        let users = [];
        let tasks = [];
        let requests = [];
        let invoices = [];
        let feedback = [];
        let report = null;
        let failures = 0;

        if (role === "guest") {
          const results = await Promise.allSettled([getMyReservations(), getMyInvoices(), getMyFeedback()]);
          failures = results.filter((item) => item.status === "rejected").length;
          const [reservationResult, invoiceResult, feedbackResult] = results;
          reservations = reservationResult.status === "fulfilled" ? readRows({ value: reservationResult.value }, "reservations") : [];
          invoices = invoiceResult.status === "fulfilled" ? readRows({ value: invoiceResult.value }, "invoices") : [];
          feedback = feedbackResult.status === "fulfilled" ? readRows({ value: feedbackResult.value }, "feedback") : [];
        } else if (role === "receptionist") {
          const results = await Promise.allSettled([getFrontDeskReservations(), getPublicRooms()]);
          failures = results.filter((item) => item.status === "rejected").length;
          reservations = results[0].status === "fulfilled" ? readRows({ value: results[0].value }, "reservations") : [];
          rooms = results[1].status === "fulfilled" ? readRows({ value: results[1].value }, "rooms") : [];
        } else if (role === "admin" || role === "manager") {
          const results = await Promise.allSettled([
            getDashboardReport(), getFrontDeskReservations(), getRooms(), getUsers(), getTasks(), getRequests(),
          ]);
          failures = results.filter((item) => item.status === "rejected").length;
          const values = results.map((item) => item.status === "fulfilled" ? item.value : null);
          report = values[0]?.report || values[0]?.data?.report || null;
          reservations = results[1].status === "fulfilled" ? readRows({ value: values[1] }, "reservations") : [];
          rooms = results[2].status === "fulfilled" ? readRows({ value: values[2] }, "rooms") : [];
          users = results[3].status === "fulfilled" ? readRows({ value: values[3] }, "users") : [];
          tasks = results[4].status === "fulfilled" ? readRows({ value: values[4] }, "tasks") : [];
          requests = results[5].status === "fulfilled" ? readRows({ value: values[5] }, "requests") : [];
        } else {
          const results = await Promise.allSettled([getTasks(), getRequests()]);
          failures = results.filter((item) => item.status === "rejected").length;
          tasks = results[0].status === "fulfilled" ? readRows({ value: results[0].value }, "tasks") : [];
          requests = results[1].status === "fulfilled" ? readRows({ value: results[1].value }, "requests") : [];
        }

        if (active) {
          setState({
            reservations, rooms, users, tasks, requests, invoices, feedback, report,
            loading: false,
            error: failures ? `${failures} dashboard ${failures === 1 ? "section could" : "sections could"} not be loaded. Refresh to try again.` : "",
          });
        }
      } catch (error) {
        if (active) setState((current) => ({ ...current, loading: false, error: error?.response?.data?.message || "Dashboard information could not be loaded. Please refresh." }));
      }
    };
    if (user?._id || user?.id) load();
    else if (active) setState((current) => ({ ...current, loading: false }));
    return () => { active = false; };
  }, [role, user?._id, user?.id]);

  const activeTasks = useMemo(() => state.tasks.filter((task) => !["completed", "cancelled"].includes(String(task.status).toLowerCase())), [state.tasks]);
  const activeMaintenance = useMemo(() => state.requests.filter((request) => !["resolved", "cancelled", "completed"].includes(String(request.status).toLowerCase())), [state.requests]);
  const upcomingReservations = useMemo(() => state.reservations
    .filter((item) => ["pending", "confirmed"].includes(item.status) && new Date(item.checkOutDate) >= new Date())
    .sort((a, b) => new Date(a.checkInDate) - new Date(b.checkInDate)), [state.reservations]);

  if (state.loading) return <Loader />;

  if (role === "guest") {
    const currentStays = state.reservations.filter((item) => item.status === "checked-in");
    const outstandingInvoices = state.invoices.filter((item) => !["paid", "cancelled"].includes(String(item.status).toLowerCase()));
    const recent = [...state.reservations].sort((a, b) => new Date(b.createdAt || b.checkInDate) - new Date(a.createdAt || a.checkInDate)).slice(0, 4);
    return (
      <div className="grandelle-dashboard-page">
        <header className="grandelle-dashboard-welcome">
          <div>
            <span className="eyebrow">Your guest account</span>
            <h1>Welcome back, {greeting(user)}.</h1>
            <p>Keep your reservations, services and account details together in one place.</p>
          </div>
          <Link to="/booking" className="btn btn-primary">Plan a stay <ArrowUpRight size={16} /></Link>
        </header>
        {state.error && <div className="notice error" role="status">{state.error}</div>}
        <div className="stats-grid grandelle-dashboard-stats">
          <StatCard icon={<CalendarDays />} label="All reservations" value={state.reservations.length} detail="Your booking history" />
          <StatCard icon={<CalendarDays />} label="Upcoming stays" value={upcomingReservations.length} detail="Pending and confirmed" />
          <StatCard icon={<BedDouble />} label="Current stays" value={currentStays.length} detail="Checked in" />
          <StatCard icon={<ReceiptText />} label="Invoices to review" value={outstandingInvoices.length} detail={`${state.invoices.length} total invoices`} />
        </div>
        <section className="grandelle-dashboard-panel">
          <div className="grandelle-dashboard-section-head">
            <div><span className="eyebrow">Your account</span><h2>Guest services</h2><p>Open the section you need.</p></div>
          </div>
          <div className="grandelle-dashboard-actions">
            <QuickAction to="/dashboard/reservations" icon={CalendarDays} title="Reservations" description="Review upcoming and previous stays" />
            <QuickAction to="/dashboard/services" icon={Building2} title="Hotel services" description="Request something for your stay" />
            <QuickAction to="/dashboard/invoices" icon={FileText} title="Invoices" description="Review your hotel bills" />
            <QuickAction to="/dashboard/profile" icon={Users} title="My profile" description="Update your contact information" />
          </div>
        </section>
        <section className="grandelle-dashboard-panel">
          <div className="grandelle-dashboard-section-head">
            <div><span className="eyebrow">Your activity</span><h2>Recent reservations</h2><p>Your latest booking activity and stay details.</p></div>
            <Link to="/dashboard/reservations" className="text-link">View all <ArrowUpRight size={14} /></Link>
          </div>
          {recent.length ? <div className="grandelle-dashboard-list">{recent.map((item) => <ReservationRow key={item._id} reservation={item} guest />)}</div> : <EmptyState title="No reservations yet" text="Explore the rooms and choose the stay that suits you." />}
        </section>
        <p className="grandelle-dashboard-footnote">Need to make a change? Open a reservation to review its details or contact the hotel team for assistance.</p>
      </div>
    );
  }

  if (role === "admin" || role === "manager") {
    const report = state.report || {};
    const reservationRows = [...state.reservations].sort((a, b) => new Date(b.createdAt || b.checkInDate) - new Date(a.createdAt || a.checkInDate)).slice(0, 5);
    const guestCount = report.guests?.total ?? state.users.filter((item) => item.role === "guest").length;
    const roomCount = report.rooms?.total ?? state.rooms.length;
    const reservationCount = report.reservations?.total ?? state.reservations.length;
    const occupancy = Number(report.rooms?.occupancyRate ?? calculateOccupancy(state.rooms));
    return (
      <div className="grandelle-dashboard-page">
        <header className="grandelle-dashboard-welcome">
          <div><span className="eyebrow">{role === "admin" ? "Administrator workspace" : "Management workspace"}</span><h1>Welcome back, {greeting(user)}.</h1><p>Review the hotel's live operations and open the tools you use most.</p></div>
          <Link to="/dashboard/reports" className="btn btn-primary">View reports <ArrowUpRight size={16} /></Link>
        </header>
        {state.error && <div className="notice error" role="status">{state.error}</div>}
        <div className="stats-grid grandelle-dashboard-stats">
          <StatCard icon={<BedDouble />} label="Total rooms" value={roomCount} detail={`${report.rooms?.available ?? state.rooms.filter((item) => item.status === "available").length} available`} />
          <StatCard icon={<CalendarDays />} label="Reservations" value={reservationCount} detail="Across the hotel" />
          <StatCard icon={<Users />} label="Guest accounts" value={guestCount} detail="Registered guests" />
          <StatCard icon={<ClipboardCheck />} label="Open tasks" value={activeTasks.length} detail="Housekeeping and operations" />
          <StatCard icon={<WalletCards />} label="Outstanding balance" value={money(report.billing?.outstanding ?? 0)} detail={`${report.billing?.totalBills ?? 0} bills created`} />
        </div>
        <section className="grandelle-dashboard-panel">
          <div className="grandelle-dashboard-section-head"><div><span className="eyebrow">Hotel management</span><h2>Quick access</h2><p>Manage the main areas of your hotel platform.</p></div></div>
          <div className="grandelle-dashboard-actions">
            <QuickAction to="/dashboard/rooms" icon={BedDouble} title="Room inventory" description="Room availability, status and pricing" />
            <QuickAction to="/dashboard/reservations" icon={CalendarDays} title="Reservations" description="Guest bookings and stay details" />
            <QuickAction to="/dashboard/users" icon={Users} title="User management" description="Guest and team accounts" />
            <QuickAction to="/dashboard/website" icon={Globe2} title="Website content" description="Hotel information and payment methods" />
            <QuickAction to="/dashboard/packages" icon={PanelsTopLeft} title="Packages and offers" description="Manage published hotel offers" />
            <QuickAction to="/dashboard/reports" icon={ReceiptText} title="Reports" description="Occupancy, revenue and hotel activity" />
            {role === "admin" && <QuickAction to="/dashboard/contact-messages" icon={MessageSquare} title="Guest messages" description="Read and reply to enquiries" />}
            <QuickAction to="/dashboard/services" icon={Building2} title="Hotel services" description="Manage service options and guest requests" />
          </div>
        </section>
        <div className="grandelle-dashboard-two-column">
          <section className="grandelle-dashboard-panel">
            <div className="grandelle-dashboard-section-head"><div><span className="eyebrow">Latest activity</span><h2>Recent reservations</h2></div><Link to="/dashboard/reservations" className="text-link">All reservations <ArrowUpRight size={14} /></Link></div>
            {reservationRows.length ? <div className="grandelle-dashboard-list">{reservationRows.map((item) => <ReservationRow key={item._id} reservation={item} />)}</div> : <EmptyState title="No reservations found" text="New guest reservations will appear here." />}
          </section>
          <section className="grandelle-dashboard-panel grandelle-dashboard-summary">
            <div><span className="eyebrow">Room performance</span><h2>Occupancy</h2><strong>{Number.isFinite(occupancy) ? `${occupancy.toFixed(1)}%` : "0%"}</strong><p>Based on occupied rooms compared with the current room inventory.</p></div>
            <div className="grandelle-occupancy-track"><span style={{ width: `${Math.max(0, Math.min(100, occupancy))}%` }} /></div>
            <div className="grandelle-summary-foot"><span>Available rooms</span><strong>{report.rooms?.available ?? state.rooms.filter((item) => item.status === "available").length}</strong></div>
            <div className="grandelle-summary-foot"><span>Open maintenance</span><strong>{activeMaintenance.length}</strong></div>
            <div className="grandelle-summary-foot"><span>Guest feedback</span><strong>{report.feedback?.total ?? "—"}</strong></div>
          </section>
        </div>
      </div>
    );
  }

  if (role === "receptionist") {
    const confirmed = state.reservations.filter((item) => item.status === "confirmed");
    const checkedIn = state.reservations.filter((item) => item.status === "checked-in");
    const arrivals = confirmed.filter((item) => isToday(item.checkInDate));
    const departures = checkedIn.filter((item) => isToday(item.checkOutDate));
    const available = state.rooms.filter((item) => item.status === "available" && item.isActive !== false);
    return (
      <div className="grandelle-dashboard-page">
        <header className="grandelle-dashboard-welcome"><div><span className="eyebrow">Front desk</span><h1>Welcome back, {greeting(user)}.</h1><p>Today's arrivals, departures and room availability.</p></div><Link to="/dashboard/check-in" className="btn btn-primary"><LogIn size={16} /> Guest check-in</Link></header>
        {state.error && <div className="notice error" role="status">{state.error}</div>}
        <div className="stats-grid grandelle-dashboard-stats">
          <StatCard icon={<CalendarDays />} label="Confirmed stays" value={confirmed.length} />
          <StatCard icon={<LogIn />} label="Today's arrivals" value={arrivals.length} />
          <StatCard icon={<LogOut />} label="Today's departures" value={departures.length} />
          <StatCard icon={<Users />} label="In-house guests" value={checkedIn.length} />
          <StatCard icon={<BedDouble />} label="Available rooms" value={available.length} />
        </div>
        <section className="grandelle-dashboard-panel"><div className="grandelle-dashboard-section-head"><div><span className="eyebrow">Front desk tools</span><h2>Quick access</h2></div></div><div className="grandelle-dashboard-actions"><QuickAction to="/dashboard/reservations" icon={CalendarDays} title="Reservations" description="Find a guest booking" /><QuickAction to="/dashboard/check-in" icon={LogIn} title="Guest check-in" description="Register an arriving guest" /><QuickAction to="/dashboard/check-out" icon={LogOut} title="Guest check-out" description="Complete a guest departure" /><QuickAction to="/dashboard/billing" icon={WalletCards} title="Billing" description="Create bills and record payments" /></div></section>
        <section className="grandelle-dashboard-panel"><div className="grandelle-dashboard-section-head"><div><span className="eyebrow">Today</span><h2>Scheduled arrivals</h2><p>Confirmed stays due to begin today.</p></div></div>{arrivals.length ? <div className="grandelle-dashboard-list">{arrivals.slice(0, 6).map((item) => <ReservationRow key={item._id} reservation={item} />)}</div> : <EmptyState title="No arrivals scheduled" text="There are no confirmed check-ins for today." />}</section>
      </div>
    );
  }

  const taskRows = activeTasks.slice(0, 6);
  return (
    <div className="grandelle-dashboard-page">
      <header className="grandelle-dashboard-welcome"><div><span className="eyebrow">{role === "housekeeping" ? "Housekeeping workspace" : `${role} workspace`}</span><h1>Welcome back, {greeting(user)}.</h1><p>Your current hotel tasks and assigned operational work.</p></div><Link to={role === "housekeeping" ? "/dashboard/housekeeping-tasks" : "/dashboard/notifications"} className="btn btn-primary">Open workspace <ArrowUpRight size={16} /></Link></header>
      {state.error && <div className="notice error" role="status">{state.error}</div>}
      <div className="stats-grid grandelle-dashboard-stats"><StatCard icon={<ClipboardCheck />} label="Open tasks" value={activeTasks.length} /><StatCard icon={<Wrench />} label="Open maintenance" value={activeMaintenance.length} /></div>
      <section className="grandelle-dashboard-panel"><div className="grandelle-dashboard-section-head"><div><span className="eyebrow">Assigned work</span><h2>Current tasks</h2><p>Completed items remain available in the task history.</p></div></div>{taskRows.length ? <div className="grandelle-dashboard-list">{taskRows.map((task) => <article className="grandelle-dashboard-row" key={task._id}><div className="grandelle-dashboard-row-icon"><ClipboardCheck size={18} /></div><div className="grandelle-dashboard-row-main"><strong>{task.title || task.taskType || "Housekeeping task"}</strong><span>{task.description || task.room?.roomNumber || "Open task"}</span></div><div className="grandelle-dashboard-row-end"><StatusBadge value={task.status || "pending"} /></div><Link to="/dashboard/housekeeping-tasks" className="grandelle-row-link" aria-label="Open tasks"><ArrowUpRight size={17} /></Link></article>)}</div> : <EmptyState title="No open tasks" text="Newly assigned work will appear here." />}</section>
    </div>
  );
}

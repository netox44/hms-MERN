import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import {
  LogIn,
  LogOut,
  BedDouble,
  RefreshCw,
  CreditCard,
  AlertCircle,
  CheckCircle2,
  Trash2,
  ChevronDown,
  Search,
  WalletCards,
} from "lucide-react";
import PageHeader from "../../components/common/PageHeader";
import Loader from "../../components/common/Loader";
import EmptyState from "../../components/common/EmptyState";
import StatusBadge from "../../components/common/StatusBadge";
import { getFrontDeskReservations, cancelReservation } from "../../services/reservationService";
import { createCheckIn } from "../../services/checkInService";
import { createCheckOut } from "../../services/checkOutService";
import { getBillByReservation } from "../../services/billingService";
import { date, money } from "../../utils/helpers";

const notifyError = (setter, value) => {
  setter(value);
  if (value) toast.error(value, { toastId: `grandelle-error-${String(value).trim()}` });
};

const getFrontDeskLoadError = (error, fallback) => {
  if (!error?.response && (error?.code === "ERR_NETWORK" || error?.request)) {
    return "The hotel API is not reachable. Start the backend server on port 5000.";
  }
  return error?.response?.data?.message || fallback;
};

const notifySuccess = (setter, value) => {
  if (value) toast.success(value);
  if (setter) setter("");
};

const guestNameOf = (r) => r?.guest?.user?.name || r?.guest?.name || "Guest";
const guestEmailOf = (r) => r?.guest?.user?.email || r?.guest?.email || "";
const roomNumberOf = (r) => r?.room?.roomNumber || "—";
const roomTypeOf = (r) => r?.room?.roomType?.name || "";
const dateRangeOf = (r) => `${date(r?.checkInDate)} → ${date(r?.checkOutDate)}`;
const billFromResponse = (res) => res?.bill || res?.data || null;

const nightsOf = (reservation) => {
  const start = new Date(reservation?.checkInDate || "");
  const end = new Date(reservation?.checkOutDate || "");
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
  return Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000));
};

const isToday = (value) => {
  if (!value) return false;
  const day = new Date(value);
  const now = new Date();
  return (
    day.getFullYear() === now.getFullYear() &&
    day.getMonth() === now.getMonth() &&
    day.getDate() === now.getDate()
  );
};

export function FrontDesk() {
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setErrorState] = useState("");
  const [cancellingId, setCancellingId] = useState("");
  const [message, setMessageState] = useState("");
  const [search, setSearch] = useState("");

  const loadReservations = async () => {
    try {
      setLoading(true);
      notifyError(setErrorState, "");
      const response = await getFrontDeskReservations();
      setReservations(response?.reservations || response?.data || []);
    } catch (err) {
      console.error("Front desk error:", err);
      notifyError(setErrorState, getFrontDeskLoadError(err, "Failed to load reservations."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReservations();
  }, []);

  const handleCancelReservation = async (reservationId) => {
    if (!window.confirm("Are you sure you want to cancel this reservation?")) return;
    try {
      setCancellingId(reservationId);
      notifyError(setErrorState, "");
      notifySuccess(setMessageState, "");
      await cancelReservation(reservationId);
      notifySuccess(setMessageState, "Reservation cancelled successfully.");
      setReservations((prev) => prev.filter((r) => r._id !== reservationId));
    } catch (err) {
      console.error("Cancel reservation error:", err);
      notifyError(setErrorState, err.response?.data?.message || "Failed to cancel reservation.");
    } finally {
      setCancellingId("");
    }
  };

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return reservations;
    return reservations.filter(
      (r) =>
        guestNameOf(r).toLowerCase().includes(q) ||
        guestEmailOf(r).toLowerCase().includes(q) ||
        String(roomNumberOf(r)).toLowerCase().includes(q),
    );
  }, [reservations, search]);

  if (loading) return <Loader />;

  return (
    <div className="page-container">
      <PageHeader
        eyebrow="Reception"
        title="Reservations Desk"
        text="View confirmed and active guest reservations."
        action={
          <button type="button" className="btn btn-outline" onClick={loadReservations}>
            <RefreshCw size={16} /> Refresh
          </button>
        }
      />

      <div className="room-toolbar">
        <div>
          <strong>{visible.length}</strong>{" "}
          {search.trim() ? `matching (${reservations.length} total)` : "reservations"}
        </div>
        <label className="search-field frontdesk-toolbar-search">
          <span className="sr-only">Search reservations</span>
          <Search size={16} />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search guest name, email or room..."
          />
        </label>
      </div>

      {message && (
        <div className="notice">
          <CheckCircle2 size={18} />
          <span>{message}</span>
        </div>
      )}

      {error && (
        <div className="notice error">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {!error && visible.length === 0 && (
        <EmptyState
          title="No reservations found"
          text={
            search.trim()
              ? `No reservations match "${search.trim()}".`
              : "There are currently no confirmed or active reservations for the front desk."
          }
        />
      )}

      {visible.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Guest</th>
                <th>Room</th>
                <th>Check-in</th>
                <th>Check-out</th>
                <th>Status</th>
                <th>Total</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((reservation) => {
                const isCancelling = cancellingId === reservation._id;
                const guestEmail = guestEmailOf(reservation);
                return (
                  <tr key={reservation._id}>
                    <td>
                      <strong>{guestNameOf(reservation)}</strong>
                      {guestEmail && <small className="table-subtext">{guestEmail}</small>}
                    </td>
                    <td>
                      <span className="frontdesk-room-cell">
                        <BedDouble size={15} /> Room {roomNumberOf(reservation)}
                      </span>
                    </td>
                    <td>{date(reservation.checkInDate)}</td>
                    <td>{date(reservation.checkOutDate)}</td>
                    <td>
                      <StatusBadge value={reservation.status} />
                    </td>
                    <td>{money(reservation.totalAmount)}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        disabled={
                          isCancelling ||
                          ["checked-in", "checked-out", "cancelled"].includes(reservation.status)
                        }
                        onClick={() => handleCancelReservation(reservation._id)}
                      >
                        {isCancelling ? (
                          <>
                            <RefreshCw size={14} className="spin" /> Cancelling...
                          </>
                        ) : (
                          <>
                            <Trash2 size={14} /> Cancel
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function CheckIn() {
  const [searchParams] = useSearchParams();
  const preselectRef = useRef(searchParams.get("reservation") || "");
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setErrorState] = useState("");
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState("");
  const [bill, setBill] = useState(null);
  const [loadingBill, setLoadingBill] = useState(false);
  const [identityVerified, setIdentityVerified] = useState(false);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const openReservation = async (id) => {
    const nextId = expandedId === id ? "" : id;
    setExpandedId(nextId);
    setBill(null);
    setIdentityVerified(false);
    setNotes("");
    notifyError(setErrorState, "");
    if (!nextId) return;

    try {
      setLoadingBill(true);
      const response = await getBillByReservation(nextId);
      setBill(billFromResponse(response));
    } catch (err) {
      console.error("Load check-in bill error:", err);
      if (err.response?.status === 404) setBill(null);
      else notifyError(setErrorState, err.response?.data?.message || "Failed to load guest bill.");
    } finally {
      setLoadingBill(false);
    }
  };

  const loadReservations = async () => {
    try {
      setLoading(true);
      notifyError(setErrorState, "");
      const response = await getFrontDeskReservations();
      const allReservations = response?.reservations || response?.data || [];
      const confirmedReservations = allReservations
        .filter((r) => r.status === "confirmed")
        .sort((a, b) => new Date(a.checkInDate || 0) - new Date(b.checkInDate || 0));

      setReservations(confirmedReservations);
      const wanted = preselectRef.current;
      if (wanted && confirmedReservations.some((r) => r._id === wanted)) {
        preselectRef.current = "";
        openReservation(wanted);
      }
    } catch (err) {
      console.error("Load check-in reservations error:", err);
      notifyError(setErrorState, getFrontDeskLoadError(err, "Failed to load reservations."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReservations();
  }, []);

  const expandedReservation = reservations.find((r) => r._id === expandedId) || null;
  const billTotal = Number(bill?.totalAmount || 0);
  const billPaid = Number(bill?.paidAmount || 0);
  const billRemaining = Math.max(billTotal - billPaid, 0);
  const isBillPaid =
    !!bill &&
    billTotal > 0 &&
    bill.paymentStatus === "paid" &&
    billPaid >= billTotal &&
    billRemaining === 0;

  const submit = async (e) => {
    e.preventDefault();
    notifyError(setErrorState, "");
    if (!expandedReservation) return notifyError(setErrorState, "Please select a reservation.");
    if (!bill) return notifyError(setErrorState, "Guest cannot check in because no bill exists.");
    if (billTotal <= 0) return notifyError(setErrorState, "Invalid bill amount.");
    if (!isBillPaid) {
      return notifyError(
        setErrorState,
        `Check-in is blocked. Outstanding balance: ${money(billRemaining)}`,
      );
    }
    if (!bill.paymentMethod) {
      return notifyError(setErrorState, "Payment method is required before check-in.");
    }
    if (!identityVerified) {
      return notifyError(setErrorState, "Please verify the guest's identity before check-in.");
    }

    setSubmitting(true);
    try {
      await createCheckIn({ reservationId: expandedId, identityVerified: true, notes });
      notifySuccess(
        null,
        "Guest checked in successfully. Billing and identity verification are complete.",
      );
      setReservations((prev) => prev.filter((r) => r._id !== expandedId));
      setExpandedId("");
      setBill(null);
      setIdentityVerified(false);
      setNotes("");
    } catch (err) {
      console.error("Check-in error:", err);
      notifyError(setErrorState, err.response?.data?.message || "Check-in failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const query = search.trim().toLowerCase();
  const visibleReservations = query
    ? reservations.filter(
        (r) =>
          guestNameOf(r).toLowerCase().includes(query) ||
          String(roomNumberOf(r)).toLowerCase().includes(query),
      )
    : reservations;

  if (loading) return <Loader />;

  return (
    <div className="page-container">
      <PageHeader
        eyebrow="Reception"
        title="Check-in"
        text="Expected arrivals, newest stay first. Open a guest to confirm their bill and identity, then check them in."
        action={
          <button type="button" className="btn btn-outline" onClick={loadReservations}>
            <RefreshCw size={16} /> Refresh
          </button>
        }
      />

      {error && (
        <div className="notice error">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      <section className="dashboard-panel">
        <div className="panel-heading">
          <div>
            <span className="eyebrow">Arrivals</span>
            <h2>Arrivals today &amp; expected</h2>
            <p className="muted">
              {reservations.length === 0
                ? "No confirmed reservations are waiting for check-in."
                : `${reservations.length} confirmed reservation${
                    reservations.length === 1 ? "" : "s"
                  } · check-in requires a fully paid bill and verified identity.`}
            </p>
          </div>
        </div>

        {reservations.length > 0 && (
          <div className="frontdesk-toolbar">
            <label className="search-field frontdesk-toolbar-search">
              <span className="sr-only">Search arrivals</span>
              <Search size={16} />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search guest name or room number..."
              />
            </label>
            <span className="muted">
              Showing {visibleReservations.length} of {reservations.length}
            </span>
          </div>
        )}

        {reservations.length === 0 ? (
          <EmptyState
            title="No expected arrivals"
            text="Confirmed reservations appear here when guests are due to arrive. Use the Reservations Desk to manage bookings."
          />
        ) : visibleReservations.length === 0 ? (
          <EmptyState title="No matches" text={`No guest or room matches "${search.trim()}".`} />
        ) : (
          <div className="frontdesk-list">
            {visibleReservations.map((reservation) => {
              const isExpanded = reservation._id === expandedId;
              const nights = nightsOf(reservation);
              return (
                <article
                  key={reservation._id}
                  className={`frontdesk-item ${isExpanded ? "open" : ""}`}
                >
                  <div className="frontdesk-row">
                    <div className="frontdesk-row-info">
                      <div className="frontdesk-row-title">
                        <strong>{guestNameOf(reservation)}</strong>
                        {isToday(reservation.checkInDate) && (
                          <span className="status status-confirmed">Arrives today</span>
                        )}
                      </div>
                      <span className="frontdesk-row-meta">
                        <BedDouble size={14} /> Room {roomNumberOf(reservation)} ·{" "}
                        {dateRangeOf(reservation)} · {nights ?? "—"} night
                        {nights === 1 ? "" : "s"}
                      </span>
                    </div>

                    <div className="frontdesk-row-actions">
                      <StatusBadge value={reservation.status} />
                      <button
                        type="button"
                        className={`btn btn-sm ${isExpanded ? "btn-outline" : "btn-primary"}`}
                        disabled={submitting}
                        aria-expanded={isExpanded}
                        onClick={() => openReservation(reservation._id)}
                      >
                        <LogIn size={14} />
                        <span>{isExpanded ? "Hide" : "Prepare check-in"}</span>
                        <ChevronDown
                          size={15}
                          className={`frontdesk-chevron ${isExpanded ? "is-open" : ""}`}
                        />
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <form className="frontdesk-expanded-form" onSubmit={submit}>
                      {loadingBill ? (
                        <Loader label="Loading bill..." />
                      ) : (
                        <>
                          <div className="detail-facts-grid">
                            <div>
                              <span>Guest</span>
                              <strong>{guestNameOf(reservation)}</strong>
                            </div>
                            <div>
                              <span>Email</span>
                              <strong>{guestEmailOf(reservation) || "—"}</strong>
                            </div>
                            <div>
                              <span>Room</span>
                              <strong>
                                Room {roomNumberOf(reservation)}
                                {roomTypeOf(reservation) ? ` · ${roomTypeOf(reservation)}` : ""}
                              </strong>
                            </div>
                            <div>
                              <span>Stay</span>
                              <strong>{dateRangeOf(reservation)}</strong>
                            </div>
                            <div>
                              <span>Nights</span>
                              <strong>{nights ?? "—"}</strong>
                            </div>
                            <div>
                              <span>Status</span>
                              <StatusBadge value={reservation.status} />
                            </div>
                          </div>

                          {reservation.specialRequests && (
                            <div className="frontdesk-request-note">
                              <strong>Guest special requests</strong>
                              <p>{reservation.specialRequests}</p>
                            </div>
                          )}

                          <div className="frontdesk-bill-panel">
                            <div className="frontdesk-bill-head">
                              <div>
                                <CreditCard size={18} />
                                <strong>Guest Bill Status</strong>
                              </div>
                              <StatusBadge value={isBillPaid ? "paid" : bill ? "unpaid" : "pending"} />
                            </div>

                            {!bill ? (
                              <div className="frontdesk-bill-alert">
                                <p>
                                  No bill found for this reservation. A bill must be created and
                                  fully paid before the guest can check in.
                                </p>
                                <Link to="/dashboard/billing" className="btn btn-outline btn-sm">
                                  <WalletCards size={14} /> Open Billing
                                </Link>
                              </div>
                            ) : (
                              <>
                                <div className="detail-facts-grid">
                                  <div>
                                    <span>Total</span>
                                    <strong>{money(billTotal)}</strong>
                                  </div>
                                  <div>
                                    <span>Paid</span>
                                    <strong>{money(billPaid)}</strong>
                                  </div>
                                  <div>
                                    <span>Remaining</span>
                                    <strong>{money(billRemaining)}</strong>
                                  </div>
                                  <div>
                                    <span>Method</span>
                                    <strong>{bill.paymentMethod || "Not selected"}</strong>
                                  </div>
                                </div>

                                {isBillPaid ? (
                                  <p className="frontdesk-bill-ready">
                                    <CheckCircle2 size={17} />
                                    <strong>Billing complete — guest is ready for check-in.</strong>
                                  </p>
                                ) : (
                                  <div className="frontdesk-bill-alert">
                                    <p className="muted">
                                      Payment incomplete — outstanding balance{" "}
                                      <strong>{money(billRemaining)}</strong>. Record the payment on
                                      the Billing page before check-in.
                                    </p>
                                    <Link to="/dashboard/billing" className="btn btn-outline btn-sm">
                                      <WalletCards size={14} /> Go to Billing
                                    </Link>
                                  </div>
                                )}
                              </>
                            )}
                          </div>

                          <label className="frontdesk-checkbox">
                            <input
                              type="checkbox"
                              checked={identityVerified}
                              onChange={(e) => setIdentityVerified(e.target.checked)}
                            />
                            <span>Guest identity has been verified at the front desk</span>
                          </label>

                          <label className="form-field">
                            <span>Check-in notes (optional)</span>
                            <textarea
                              rows="3"
                              placeholder="Add any notes about the guest's arrival..."
                              value={notes}
                              onChange={(e) => setNotes(e.target.value)}
                            />
                          </label>

                          <div className="frontdesk-submit-row">
                            <button
                              type="submit"
                              className="btn btn-primary"
                              disabled={
                                submitting ||
                                !bill ||
                                !isBillPaid ||
                                !bill.paymentMethod ||
                                !identityVerified
                              }
                            >
                              <LogIn size={16} />
                              {submitting ? "Checking in..." : "Check in guest"}
                            </button>
                            {!bill && (
                              <span className="muted">
                                Create and settle the bill before check-in.
                              </span>
                            )}
                            {bill && !isBillPaid && (
                              <span className="muted">
                                Outstanding balance {money(billRemaining)} blocks check-in.
                              </span>
                            )}
                            {bill && isBillPaid && !bill.paymentMethod && (
                              <span className="muted">A payment method must be recorded first.</span>
                            )}
                            {bill && isBillPaid && bill.paymentMethod && !identityVerified && (
                              <span className="muted">
                                Tick identity verification to enable check-in.
                              </span>
                            )}
                          </div>
                        </>
                      )}
                    </form>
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

export function CheckOut() {
  const [searchParams] = useSearchParams();
  const preselectRef = useRef(searchParams.get("reservation") || "");
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setErrorState] = useState("");
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState("");
  const [bill, setBill] = useState(null);
  const [loadingBill, setLoadingBill] = useState(false);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const openReservation = async (id) => {
    const nextId = expandedId === id ? "" : id;
    setExpandedId(nextId);
    setBill(null);
    setNotes("");
    notifyError(setErrorState, "");
    if (!nextId) return;

    try {
      setLoadingBill(true);
      const response = await getBillByReservation(nextId);
      setBill(billFromResponse(response));
    } catch (err) {
      console.error("Load check-out bill error:", err);
      if (err.response?.status === 404) setBill(null);
      else notifyError(setErrorState, err.response?.data?.message || "Failed to load the guest bill.");
    } finally {
      setLoadingBill(false);
    }
  };

  const loadReservations = async () => {
    setLoading(true);
    notifyError(setErrorState, "");
    try {
      const response = await getFrontDeskReservations();
      const rows = response?.reservations ?? response?.data ?? response ?? [];
      const inHouseGuests = (Array.isArray(rows) ? rows : [])
        .filter((item) => item.status === "checked-in")
        .sort((a, b) => new Date(a.checkOutDate || 0) - new Date(b.checkOutDate || 0));

      setReservations(inHouseGuests);
      const wanted = preselectRef.current;
      if (wanted && inHouseGuests.some((r) => r._id === wanted)) {
        preselectRef.current = "";
        openReservation(wanted);
      }
    } catch (err) {
      console.error("Load checked-in guests error:", err);
      notifyError(setErrorState, getFrontDeskLoadError(err, "Failed to load checked-in guests."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReservations();
  }, []);

  const expandedReservation = reservations.find((r) => r._id === expandedId) || null;
  const total = Number(bill?.totalAmount || expandedReservation?.totalAmount || 0);
  const paid = Number(bill?.paidAmount || 0);
  const remaining = Math.max(total - paid, 0);
  const isPaid = !!bill && bill.paymentStatus === "paid" && remaining === 0;

  const submit = async (event) => {
    event.preventDefault();
    notifyError(setErrorState, "");
    if (!expandedReservation) return notifyError(setErrorState, "Please select a checked-in guest.");
    if (!bill) return notifyError(setErrorState, "A bill is required before check-out.");
    if (!isPaid) {
      return notifyError(
        setErrorState,
        `Check-out is blocked. Outstanding balance: ${money(remaining)}`,
      );
    }

    setSubmitting(true);
    try {
      await createCheckOut({ reservationId: expandedId, notes: notes.trim() });
      notifySuccess(null, "Guest checked out successfully. The room has been moved to cleaning.");
      setReservations((current) => current.filter((item) => item._id !== expandedId));
      setExpandedId("");
      setBill(null);
      setNotes("");
    } catch (err) {
      console.error("Check-out error:", err);
      notifyError(setErrorState, err.response?.data?.message || "Failed to complete check-out.");
    } finally {
      setSubmitting(false);
    }
  };

  const query = search.trim().toLowerCase();
  const visibleReservations = query
    ? reservations.filter(
        (r) =>
          guestNameOf(r).toLowerCase().includes(query) ||
          String(roomNumberOf(r)).toLowerCase().includes(query),
      )
    : reservations;

  if (loading) return <Loader />;

  return (
    <div className="page-container">
      <PageHeader
        eyebrow="Reception"
        title="Check-out"
        text="In-house guests, departing soonest first. Open a guest to confirm their bill is paid, then complete the departure."
        action={
          <button type="button" className="btn btn-outline" onClick={loadReservations}>
            <RefreshCw size={16} /> Refresh
          </button>
        }
      />

      {error && (
        <div className="notice error">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      <section className="dashboard-panel">
        <div className="panel-heading">
          <div>
            <span className="eyebrow">Departures</span>
            <h2>In-house guests</h2>
            <p className="muted">
              {reservations.length === 0
                ? "No guests are currently checked in."
                : `${reservations.length} guest${
                    reservations.length === 1 ? "" : "s"
                  } in-house · check-out requires a fully paid bill.`}
            </p>
          </div>
        </div>

        {reservations.length > 0 && (
          <div className="frontdesk-toolbar">
            <label className="search-field frontdesk-toolbar-search">
              <span className="sr-only">Search in-house guests</span>
              <Search size={16} />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search guest name or room number..."
              />
            </label>
            <span className="muted">
              Showing {visibleReservations.length} of {reservations.length}
            </span>
          </div>
        )}

        {reservations.length === 0 ? (
          <EmptyState
            title="No guests ready for check-out"
            text="Checked-in guests appear here until they leave."
          />
        ) : visibleReservations.length === 0 ? (
          <EmptyState title="No matches" text={`No guest or room matches "${search.trim()}".`} />
        ) : (
          <div className="frontdesk-list">
            {visibleReservations.map((reservation) => {
              const isExpanded = reservation._id === expandedId;
              const nights = nightsOf(reservation);
              return (
                <article
                  key={reservation._id}
                  className={`frontdesk-item ${isExpanded ? "open" : ""}`}
                >
                  <div className="frontdesk-row">
                    <div className="frontdesk-row-info">
                      <div className="frontdesk-row-title">
                        <strong>{guestNameOf(reservation)}</strong>
                        {isToday(reservation.checkOutDate) && (
                          <span className="status status-pending">Departs today</span>
                        )}
                      </div>
                      <span className="frontdesk-row-meta">
                        <BedDouble size={14} /> Room {roomNumberOf(reservation)} ·{" "}
                        {dateRangeOf(reservation)} · {nights ?? "—"} night
                        {nights === 1 ? "" : "s"}
                      </span>
                    </div>

                    <div className="frontdesk-row-actions">
                      <StatusBadge value={reservation.status} />
                      <button
                        type="button"
                        className={`btn btn-sm ${isExpanded ? "btn-outline" : "btn-primary"}`}
                        disabled={submitting}
                        aria-expanded={isExpanded}
                        onClick={() => openReservation(reservation._id)}
                      >
                        <LogOut size={14} />
                        <span>{isExpanded ? "Hide" : "Prepare check-out"}</span>
                        <ChevronDown
                          size={15}
                          className={`frontdesk-chevron ${isExpanded ? "is-open" : ""}`}
                        />
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <form className="frontdesk-expanded-form" onSubmit={submit}>
                      {loadingBill ? (
                        <Loader label="Loading bill..." />
                      ) : (
                        <>
                          <div className="detail-facts-grid">
                            <div>
                              <span>Guest</span>
                              <strong>{guestNameOf(reservation)}</strong>
                            </div>
                            <div>
                              <span>Email</span>
                              <strong>{guestEmailOf(reservation) || "—"}</strong>
                            </div>
                            <div>
                              <span>Room</span>
                              <strong>
                                Room {roomNumberOf(reservation)}
                                {roomTypeOf(reservation) ? ` · ${roomTypeOf(reservation)}` : ""}
                              </strong>
                            </div>
                            <div>
                              <span>Stay</span>
                              <strong>{dateRangeOf(reservation)}</strong>
                            </div>
                            <div>
                              <span>Nights</span>
                              <strong>{nights ?? "—"}</strong>
                            </div>
                            <div>
                              <span>Status</span>
                              <StatusBadge value={reservation.status} />
                            </div>
                          </div>

                          {reservation.specialRequests && (
                            <div className="frontdesk-request-note">
                              <strong>Guest special requests</strong>
                              <p>{reservation.specialRequests}</p>
                            </div>
                          )}

                          <div className="frontdesk-bill-panel">
                            <div className="frontdesk-bill-head">
                              <div>
                                <CreditCard size={18} />
                                <strong>Guest Bill Status</strong>
                              </div>
                              <StatusBadge value={isPaid ? "paid" : bill ? "unpaid" : "pending"} />
                            </div>

                            {!bill ? (
                              <div className="frontdesk-bill-alert">
                                <p>
                                  No bill found for this guest. Billing must be completed before
                                  check-out.
                                </p>
                                <Link to="/dashboard/billing" className="btn btn-outline btn-sm">
                                  <WalletCards size={14} /> Open Billing
                                </Link>
                              </div>
                            ) : (
                              <>
                                <div className="detail-facts-grid">
                                  <div>
                                    <span>Total</span>
                                    <strong>{money(total)}</strong>
                                  </div>
                                  <div>
                                    <span>Paid</span>
                                    <strong>{money(paid)}</strong>
                                  </div>
                                  <div>
                                    <span>Remaining</span>
                                    <strong>{money(remaining)}</strong>
                                  </div>
                                  <div>
                                    <span>Method</span>
                                    <strong>{bill.paymentMethod || "Recorded"}</strong>
                                  </div>
                                </div>
                                {isPaid ? (
                                  <p className="frontdesk-bill-ready">
                                    <CheckCircle2 size={17} />
                                    <strong>Bill fully paid — ready for departure.</strong>
                                  </p>
                                ) : (
                                  <div className="frontdesk-bill-alert">
                                    <p className="muted">
                                      Outstanding balance <strong>{money(remaining)}</strong>. The
                                      guest must pay the bill on the Billing page before departure.
                                    </p>
                                    <Link to="/dashboard/billing" className="btn btn-outline btn-sm">
                                      <WalletCards size={14} /> Go to Billing
                                    </Link>
                                  </div>
                                )}
                              </>
                            )}
                          </div>

                          <label className="form-field">
                            <span>Check-out notes (optional)</span>
                            <textarea
                              rows="3"
                              placeholder="Add any notes about the guest's departure..."
                              value={notes}
                              onChange={(event) => setNotes(event.target.value)}
                            />
                          </label>

                          <div className="frontdesk-submit-row">
                            <button
                              type="submit"
                              className="btn btn-primary"
                              disabled={submitting || loadingBill || !isPaid}
                            >
                              <LogOut size={16} />
                              {submitting ? "Checking out..." : "Check out guest"}
                            </button>
                            {!bill && (
                              <span className="muted">
                                Create and settle the bill before check-out.
                              </span>
                            )}
                            {bill && !isPaid && (
                              <span className="muted">
                                Outstanding balance {money(remaining)} blocks check-out.
                              </span>
                            )}
                          </div>
                        </>
                      )}
                    </form>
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
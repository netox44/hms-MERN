import { toast } from "react-toastify";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import PageHeader from "../../components/common/PageHeader";
import Loader from "../../components/common/Loader";
import EmptyState from "../../components/common/EmptyState";
import StatusBadge from "../../components/common/StatusBadge";
import { date, money } from "../../utils/helpers";
import { useAuth } from "../../context/AuthContext";
import {
    getMyReservations,
    getAllReservations,
    cancelReservation,
    deleteReservation,
} from "../../services/reservationService";

const notifyError = (setter, value) => { setter(value); if (value) toast.error(value, { toastId: `grandelle-error-${String(value).trim()}` }); };
const notifySuccess = (setter, value) => { if (value) toast.success(value); if (setter) setter(""); };

const staffRoles = new Set(["admin", "manager", "receptionist"]);

export default function Reservations() {
    const { user } = useAuth();
    const isStaff = staffRoles.has(user?.role);
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setErrorState] = useState("");
    const [busyId, setBusyId] = useState(null);

    const load = async () => {
        setLoading(true);
        notifyError(setErrorState, "");
        try {
            const response = isStaff
                ? await getAllReservations()
                : await getMyReservations();
            const rows = response?.reservations ?? response?.data ?? response ?? [];
            setItems(Array.isArray(rows) ? rows : []);
        } catch (err) {
            setItems([]);
            notifyError(setErrorState, err.response?.data?.message || "Could not load reservations.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (user?.role) load();
    }, [user?.role]);

    const handleCancel = async (id) => {
        if (!window.confirm("Cancel this reservation?")) return;
        try {
            setBusyId(id);
            await cancelReservation(id);
            await load();
        } catch (err) {
            notifyError(setErrorState, err.response?.data?.message || "Unable to cancel reservation.");
        } finally {
            setBusyId(null);
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm("Delete this reservation and its related records?")) return;
        try {
            setBusyId(id);
            await deleteReservation(id);
            await load();
        } catch (err) {
            notifyError(setErrorState, err.response?.data?.message || "Unable to delete reservation.");
        } finally {
            setBusyId(null);
        }
    };

    const title = isStaff ? "Reservations" : "My reservations";
    const text = isStaff
        ? "Review and manage reservations across the hotel."
        : "Track upcoming and previous stays.";

    const sortedItems = useMemo(
        () => [...items].sort((a, b) => new Date(a.checkInDate) - new Date(b.checkInDate)),
        [items]
    );

    return (
        <>
            <PageHeader
                eyebrow={isStaff ? "Front desk" : "Guest portal"}
                title={title}
                text={text}
                action={!isStaff && <Link to="/rooms" className="btn btn-primary">New reservation</Link>}
            />

            {error && <div className="notice error">{error}</div>}

            {loading ? (
                <Loader />
            ) : !sortedItems.length ? (
                <EmptyState
                    title="No reservations found"
                    text={isStaff ? "There are no reservations in the system yet." : "Choose a room and create your first stay."}
                />
            ) : (
                <div className="card-list">
                    {sortedItems.map((reservation) => {
                        const guest = reservation.guest?.user || reservation.guest;
                        const roomNumber = reservation.room?.roomNumber || "—";
                        const disabled = busyId === reservation._id;

                        return (
                            <article className="reservation-card" key={reservation._id}>
                                <div className="reservation-main">
                                    <span className="eyebrow">Reservation</span>
                                    <h3>{roomNumber === "—" ? "1 Room" : `1 Room · Room ${roomNumber}`}</h3>
                                    {isStaff && guest?.name && <p className="muted">Guest: {guest.name}</p>}
                                    {isStaff && guest?.email && <p className="muted">{guest.email}</p>}
                                    <p>{date(reservation.checkInDate)} → {date(reservation.checkOutDate)}</p>
                                    <div className="reservation-meta">
                                        <span>1 room</span>
                                        <span>{reservation.adults || 1} adults</span>
                                        <span>{reservation.children || 0} children</span>
                                        <StatusBadge value={reservation.status} />
                                    </div>
                                    {Number(reservation.advanceAmount || 0) > 0 && (
                                        <div className="reservation-payment-line">
                                            {reservation.advanceStatus === "paid"
                                                ? <>Advance paid: <strong>{money(reservation.advanceAmount)}</strong> via {reservation.advanceMethodLabel || reservation.paymentMethodLabel || "online payment"}</>
                                                : reservation.advanceStatus === "pending"
                                                  ? <>Advance requested: <strong>{money(reservation.advanceAmount)}</strong> — awaiting confirmation</>
                                                  : <>Advance plan: <strong>{money(reservation.advanceAmount)}</strong> ({reservation.paymentPlanLabel || "advance"})</>}
                                        </div>
                                    )}
                                    {isStaff && reservation.specialRequests && (
                                        <div className="reservation-payment-line">
                                            <strong>Special requests:</strong> {reservation.specialRequests}
                                        </div>
                                    )}
                                </div>

                                <div className="reservation-side">
                                    <strong>{money(reservation.totalAmount || 0)}</strong>
                                    <StatusBadge value={reservation.paymentStatus || "unpaid"} />
                                    <Link to={`/dashboard/reservations/${reservation._id}`} className="text-link">
                                        Details
                                    </Link>
                                    {!isStaff && !["cancelled", "checked-out"].includes(reservation.status) && (
                                        <button className="btn btn-outline danger-btn" disabled={disabled} onClick={() => handleCancel(reservation._id)}>
                                            {disabled ? "Cancelling..." : "Cancel"}
                                        </button>
                                    )}
                                    {isStaff && !["checked-in", "checked-out"].includes(reservation.status) && (
                                        <button className="btn btn-outline danger-btn" disabled={disabled} onClick={() => handleDelete(reservation._id)}>
                                            {disabled ? "Deleting..." : "Delete"}
                                        </button>
                                    )}
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}
        </>
    );
}

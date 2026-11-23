import { toast } from "react-toastify";
import { useEffect, useState } from "react";
import { BarChart3, Building2, CalendarCheck, WalletCards } from "lucide-react";
import PageHeader from "../../components/common/PageHeader";
import Loader from "../../components/common/Loader";
import StatCard from "../../components/common/StatCard";
import EmptyState from "../../components/common/EmptyState";
import { money } from "../../utils/helpers";
import { getDashboardReport, getRevenueReport, getOccupancyReport, getDemandForecast } from "../../services/reportService";

const notifyError = (setter, value) => { setter(value); if (value) toast.error(value, { toastId: `grandelle-error-${String(value).trim()}` }); };
const notifySuccess = (setter, value) => { if (value) toast.success(value); if (setter) setter(""); };

export default function Reports() {
    const [dashboard, setDashboard] = useState(null);
    const [revenue, setRevenue] = useState([]);
    const [occupancy, setOccupancy] = useState(null);
    const [demand, setDemand] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setErrorState] = useState("");

    useEffect(() => {
        Promise.all([getDashboardReport(), getRevenueReport(), getOccupancyReport(), getDemandForecast(30)])
            .then(([d, r, o, forecast]) => {
                setDashboard(d?.report ?? d?.data ?? d ?? null);
                setRevenue(r?.revenue ?? r?.data ?? []);
                setOccupancy(o?.occupancy ?? o?.data ?? null);
                setDemand(forecast?.demand ?? null);
            })
            .catch((err) => notifyError(setErrorState, err.response?.data?.message || "Could not load reports."))
            .finally(() => setLoading(false));
    }, []);

    if (loading) return <Loader />;

    const rooms = dashboard?.rooms || {};
    const reservations = dashboard?.reservations || {};
    const billing = dashboard?.billing || {};
    const feedback = dashboard?.feedback || {};

    return (
        <>
            <PageHeader eyebrow="Management" title="Reports & insights" text="Live summaries from your hotel database." />
            {error && <div className="notice error">{error}</div>}

            <div className="stats-grid">
                <StatCard icon={<Building2 />} label="Rooms" value={rooms.total ?? "—"} detail={`${rooms.available ?? 0} available`} />
                <StatCard icon={<CalendarCheck />} label="Reservations" value={reservations.total ?? "—"} />
                <StatCard icon={<WalletCards />} label="Revenue" value={money(billing.totalRevenue ?? 0)} detail={`${money(billing.outstanding ?? 0)} outstanding`} />
                <StatCard icon={<BarChart3 />} label="Occupancy" value={`${rooms.occupancyRate ?? 0}%`} detail={`${rooms.occupied ?? 0} occupied`} />
            </div>

            <div className="two-col">
                <section className="dashboard-panel">
                    <div className="panel-heading"><div><span className="eyebrow">Monthly</span><h2>Revenue</h2></div></div>
                    {!revenue.length ? <EmptyState title="No billing data yet" text="Bills created by the reception team will appear here." /> : (
                        <div className="table-wrap"><table><thead><tr><th>Month</th><th>Total</th><th>Paid</th></tr></thead><tbody>{revenue.map((row) => <tr key={`${row._id?.year}-${row._id?.month}`}><td>{row._id?.year}/{String(row._id?.month || "").padStart(2, "0")}</td><td>{money(row.revenue || 0)}</td><td>{money(row.paid || 0)}</td></tr>)}</tbody></table></div>
                    )}
                </section>
                <section className="dashboard-panel">
                    <div className="panel-heading"><div><span className="eyebrow">Current</span><h2>Occupancy</h2></div></div>
                    <div className="list-row"><span>Total rooms</span><strong>{occupancy?.totalRooms ?? rooms.total ?? 0}</strong></div>
                    <div className="list-row"><span>Occupied</span><strong>{occupancy?.occupied ?? rooms.occupied ?? 0}</strong></div>
                    <div className="list-row"><span>Available</span><strong>{occupancy?.available ?? rooms.available ?? 0}</strong></div>
                    <div className="list-row"><span>Cleaning</span><strong>{occupancy?.cleaning ?? rooms.cleaning ?? 0}</strong></div>
                    <div className="list-row"><span>Maintenance</span><strong>{occupancy?.maintenance ?? rooms.maintenance ?? 0}</strong></div>
                    <div className="list-row"><span>Occupancy rate</span><strong>{occupancy?.occupancyRate ?? rooms.occupancyRate ?? 0}%</strong></div>
                </section>
            </div>
            <section className="dashboard-panel">
                <div className="panel-heading"><div><span className="eyebrow">Next 30 days</span><h2>Booking pace & rate guidance</h2></div></div>
                <p className="muted">This projection uses reservations already recorded in the system. Rate guidance is advisory only and never changes room prices automatically.</p>
                {!demand?.forecast?.length ? <EmptyState title="No forward booking data yet" text="Confirmed and pending reservations will appear in this projection." /> : (
                    <div className="table-wrap"><table><thead><tr><th>Date</th><th>Booked rooms</th><th>Projected occupancy</th><th>Rate guidance</th></tr></thead><tbody>
                        {demand.forecast.slice(0, 14).map((day) => <tr key={day.date}>
                            <td>{new Date(`${day.date}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}</td>
                            <td>{day.bookedRooms} / {day.totalRooms}</td>
                            <td>{day.occupancyPercent}%</td>
                            <td>{day.suggestedAdjustmentPercent > 0 ? `Consider +${day.suggestedAdjustmentPercent}%` : day.suggestedAdjustmentPercent < 0 ? `Consider ${day.suggestedAdjustmentPercent}%` : "Maintain current rate"}</td>
                        </tr>)}
                    </tbody></table></div>
                )}
            </section>

            <section className="dashboard-panel">
                <div className="panel-heading"><div><span className="eyebrow">Guest experience</span><h2>Feedback</h2></div></div>
                <div className="detail-facts-grid"><div><span>Total feedback</span><strong>{feedback.total ?? 0}</strong></div><div><span>Average rating</span><strong>{feedback.averageRating ?? 0}/5</strong></div><div><span>Paid revenue</span><strong>{money(billing.totalPaid ?? 0)}</strong></div><div><span>Outstanding</span><strong>{money(billing.outstanding ?? 0)}</strong></div></div>
            </section>
        </>
    );
}

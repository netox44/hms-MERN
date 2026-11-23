import { toast } from "react-toastify";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Download, Eye, FileText } from "lucide-react";
import PageHeader from "../../components/common/PageHeader";
import Loader from "../../components/common/Loader";
import EmptyState from "../../components/common/EmptyState";
import StatusBadge from "../../components/common/StatusBadge";
import { getMyInvoices } from "../../services/invoiceService";
import { date, money } from "../../utils/helpers";
import { downloadInvoicePdf } from "../../utils/invoicePdf";

const notifyError = (setter, value) => { setter(value); if (value) toast.error(value, { toastId: `grandelle-error-${String(value).trim()}` }); };
const notifySuccess = (setter, value) => { if (value) toast.success(value); if (setter) setter(""); };

export default function Invoices() {
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setErrorState] = useState("");
    useEffect(() => { (async () => { try { const r = await getMyInvoices(); setItems(r?.invoices || []); } catch (e) { notifyError(setErrorState, e.response?.data?.message || "Unable to load invoices."); } finally { setLoading(false); } })(); }, []);
    return <>
        <PageHeader eyebrow="Guest portal" title="My Invoices" text="View, print, and download your hotel invoices." />
        {error && <div className="notice error">{error}</div>}
        {loading ? <Loader /> : !items.length ? <EmptyState title="No invoices yet" text="Your invoice will appear here after billing is created." /> : <div className="card-list invoice-list">{items.map((invoice) => { const bill=invoice.bill||{}; const reservation=bill.reservation||{}; return <article className="reservation-card" key={invoice._id}><div className="reservation-main"><span className="eyebrow">Invoice</span><h3>{invoice.invoiceNumber}</h3><p>{date(invoice.issueDate)} · Room {reservation.room?.roomNumber || "—"}</p><div className="reservation-meta"><span>{money(bill.totalAmount || invoice.totalAmount || 0)}</span><StatusBadge value={invoice.status}/></div></div><div className="reservation-side"><Link className="btn btn-secondary" to={`/dashboard/invoices/${invoice._id}`}><Eye size={16}/> View</Link><button className="btn btn-outline" onClick={() => downloadInvoicePdf(invoice)}><Download size={16}/> PDF</button></div></article>; })}</div>}
    </>;
}

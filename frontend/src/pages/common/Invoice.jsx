import { toast } from "react-toastify";
import { useEffect, useState } from "react";
import { ArrowLeft, Download, Printer, Receipt } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import PageHeader from "../../components/common/PageHeader";
import Loader from "../../components/common/Loader";
import { getInvoiceById, sendInvoiceEmail } from "../../services/invoiceService";
import { useAuth } from "../../context/AuthContext";
import { downloadInvoicePdf, formatDate } from "../../utils/invoicePdf";
import { money } from "../../utils/helpers";

const notifyError = (setter, value) => { setter(value); if (value) toast.error(value, { toastId: `grandelle-error-${String(value).trim()}` }); };
const notifySuccess = (setter, value) => { if (value) toast.success(value); if (setter) setter(""); };

const label = (value) => String(value || "-").replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());

export default function Invoice() {
    const { id } = useParams();
    const [invoice, setInvoice] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setErrorState] = useState("");
    const [sendingEmail, setSendingEmail] = useState(false);
    const { user } = useAuth();
    const canEmailInvoice = ["admin", "manager", "receptionist"].includes(user?.role);

    const emailInvoice = async () => {
        if (!invoice?._id || sendingEmail) return;
        setSendingEmail(true);
        try {
            const result = await sendInvoiceEmail(invoice._id);
            setInvoice((current) => ({ ...current, emailSentAt: result.emailSentAt, emailSentTo: result.emailSentTo }));
            toast.success(result.message || "Invoice emailed to the guest.");
        } catch (err) {
            toast.error(err.response?.data?.message || "Invoice email could not be sent.");
        } finally {
            setSendingEmail(false);
        }
    };

    useEffect(() => {
        (async () => {
            try {
                const response = await getInvoiceById(id);
                setInvoice(response?.invoice || response?.data || response);
            } catch (err) {
                notifyError(setErrorState, err.response?.data?.message || "Unable to load invoice.");
            } finally { setLoading(false); }
        })();
    }, [id]);

    if (loading) return <Loader />;
    if (error || !invoice) return <div className="notice error">{error || "Invoice not found."}</div>;

    const bill = invoice.bill || {};
    const reservation = bill.reservation || {};
    const room = reservation.room || {};
    const roomType = room.roomType || {};
    const guest = invoice.guest?.user || invoice.guest || {};
    const balance = Math.max(Number(bill.totalAmount || 0) - Number(bill.paidAmount || 0), 0);

    return <>
        <PageHeader eyebrow="Billing" title="Invoice" text="View, print, or download this guest invoice." action={<Link className="btn btn-secondary" to="/dashboard">Back to dashboard</Link>} />
        <div className="invoice-page-wrap">
            <div className="invoice-toolbar no-print">
                <Link className="btn btn-outline" to="/dashboard"><ArrowLeft size={16}/> Back</Link>
                <div className="invoice-actions">
                    {canEmailInvoice && <button className="btn btn-outline" onClick={emailInvoice} disabled={sendingEmail}>{sendingEmail ? "Sending…" : "Email guest"}</button>}
                    <button className="btn btn-secondary" onClick={() => window.print()}><Printer size={16}/> Print</button>
                    <button className="btn btn-primary" onClick={() => downloadInvoicePdf(invoice)}><Download size={16}/> Download PDF</button>
                </div>
            </div>

            <article className="invoice-sheet" id="invoice-print">
                <header className="invoice-header">
                    <div><div className="invoice-brand"><span className="logo-mark">G</span><div><strong>The Grandelle</strong><small>Hotel Management System</small></div></div><p className="invoice-muted">Premium hospitality & guest services</p></div>
                    <div className="invoice-title"><span>INVOICE</span><strong>{invoice.invoiceNumber}</strong><small>Issued {formatDate(invoice.issueDate)}</small></div>
                </header>

                <div className="invoice-info-grid">
                    <section><span className="invoice-label">BILL TO</span><h3>{guest.name || "Guest"}</h3><p>{guest.email || "-"}</p><p>{guest.phone || "-"}</p></section>
                    <section><span className="invoice-label">STAY</span><p><b>Room</b> {room.roomNumber || "-"} · {roomType.name || roomType.title || "Room"}</p><p><b>Check-in</b> {formatDate(reservation.checkInDate)}</p><p><b>Check-out</b> {formatDate(reservation.checkOutDate)}</p><p><b>Guests</b> {reservation.adults || 1} adults · {reservation.children || 0} children</p></section>
                    <section><span className="invoice-label">STATUS</span><div className={`invoice-status ${invoice.status}`}>{label(invoice.status)}</div><p><b>Payment</b> {label(bill.paymentMethod)}</p><p><b>Due</b> {formatDate(invoice.dueDate || invoice.issueDate)}</p></section>
                </div>

                <table className="invoice-table"><thead><tr><th>Description</th><th>Amount</th></tr></thead><tbody>
                    <tr><td>Room charges</td><td>{money(bill.roomCharges || 0)}</td></tr>
                    <tr><td>Service charges</td><td>{money(bill.serviceCharges || 0)}</td></tr>
                    <tr><td>Tax</td><td>{money(bill.tax || 0)}</td></tr>
                    <tr><td>Discount</td><td>- {money(bill.discount || 0)}</td></tr>
                </tbody></table>

                <div className="invoice-total-grid"><div><Receipt size={28}/><p>Thank you for choosing The Grandelle. We hope to welcome you again.</p></div><div className="invoice-summary"><p><span>Grand total</span><strong>{money(bill.totalAmount)}</strong></p><p><span>Paid</span><strong>{money(bill.paidAmount)}</strong></p><p className="invoice-balance"><span>Balance due</span><strong>{money(balance)}</strong></p></div></div>
                <footer className="invoice-footer">This invoice was generated by The Grandelle HMS. Please retain it for your records.{invoice.emailSentAt ? ` Email sent to ${invoice.emailSentTo || "the guest"} on ${formatDate(invoice.emailSentAt)}.` : ""}</footer>
            </article>
        </div>
    </>;
}

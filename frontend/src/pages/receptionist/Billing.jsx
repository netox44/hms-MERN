import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { CreditCard, User, BedDouble, RefreshCw, Receipt, FileText, Search, X } from "lucide-react";
import PageHeader from "../../components/common/PageHeader";
import Loader from "../../components/common/Loader";
import EmptyState from "../../components/common/EmptyState";
import StatusBadge from "../../components/common/StatusBadge";
import { getFrontDeskReservations } from "../../services/reservationService";
import { getBillByReservation, createBill, updatePayment, getBillingOverview, deleteBill } from "../../services/billingService";
import { getInvoiceByBill } from "../../services/invoiceService";
import { date, money } from "../../utils/helpers";
import { useSiteContent } from "../../context/SiteContentContext";

const notifyError = (setter, value) => {
  setter(value);
  if (value) toast.error(value, { toastId: `grandelle-error-${String(value).trim()}` });
};
const notifySuccess = (setter, value) => {
  if (value) toast.success(value);
  if (setter) setter("");
};

export default function Billing() {
  const navigate = useNavigate();
  const { paymentMethods = [] } = useSiteContent();
  const activePaymentMethods = useMemo(
    () => paymentMethods.filter((method) => method.enabled),
    [paymentMethods],
  );

  const [reservations, setReservations] = useState([]);
  const [selectedReservation, setSelectedReservation] = useState(null);
  const [bill, setBill] = useState(null);
  const [invoice, setInvoice] = useState(null);
  const [billSummaries, setBillSummaries] = useState({});
  const [recentBills, setRecentBills] = useState([]);
  const [deletingBillId, setDeletingBillId] = useState("");
  const [loading, setLoading] = useState(true);
  const [billLoading, setBillLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setErrorState] = useState("");
  const [message, setMessageState] = useState("");
  const [search, setSearch] = useState("");
  const [form, setForm] = useState({
    paidAmount: "",
    paymentMethod: "cash",
    paymentReference: "",
    cardLast4: "",
  });

  useEffect(() => {
    if (!activePaymentMethods.some((method) => method.code === form.paymentMethod)) {
      setForm((current) => ({
        ...current,
        paymentMethod: activePaymentMethods[0]?.code || "cash",
        paymentReference: "",
        cardLast4: "",
      }));
    }
  }, [activePaymentMethods, form.paymentMethod]);

  const refreshBillingOverview = async (reservationList = reservations) => {
    const reservationIds = reservationList.map((reservation) => reservation._id).filter(Boolean);
    try {
      const response = await getBillingOverview(reservationIds);
      const summaryMap = {};
      (response?.summaries || []).forEach((item) => {
        summaryMap[String(item.reservation)] = item;
      });
      setBillSummaries(summaryMap);
      setRecentBills(Array.isArray(response?.recentBills) ? response.recentBills : []);
    } catch (err) {
      console.error("Billing overview error:", err);
    }
  };

  const loadReservations = async () => {
    try {
      setLoading(true);
      notifyError(setErrorState, "");
      const response = await getFrontDeskReservations();
      const allReservations = response?.reservations || response?.data || [];
      const eligibleReservations = allReservations.filter(
        (reservation) =>
          reservation.status === "confirmed" || reservation.status === "checked-in",
      );
      setReservations(eligibleReservations);
      await refreshBillingOverview(eligibleReservations);
    } catch (err) {
      console.error("Billing reservations error:", err);
      notifyError(setErrorState, err.response?.data?.message || "Failed to load in-house guests.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReservations();
  }, []);

  const ensureInvoice = async (billId) => {
    try {
      const response = await getInvoiceByBill(billId);
      const inv = response?.invoice || response?.data || response;
      setInvoice(inv);
      return inv;
    } catch (err) {
      console.error("Invoice load error:", err);
      setInvoice(null);
      return null;
    }
  };

  const selectReservation = async (reservation) => {
    setSelectedReservation(reservation);
    setBill(null);
    setInvoice(null);
    notifyError(setErrorState, "");
    notifySuccess(setMessageState, "");
    setForm({
      paidAmount: "",
      paymentMethod: activePaymentMethods[0]?.code || "cash",
      paymentReference: "",
      cardLast4: "",
    });

    try {
      setBillLoading(true);
      const response = await getBillByReservation(reservation._id);
      const loadedBill = response?.bill || response?.data || null;
      setBill(loadedBill);
      if (loadedBill?._id) await ensureInvoice(loadedBill._id);
      window.setTimeout(() => {
        document.getElementById("billing-folio-panel")?.scrollIntoView({
          behavior: "smooth",
          block: "nearest",
        });
      }, 0);
    } catch (err) {
      if (err.response?.status === 404) {
        setBill(null);
      } else {
        notifyError(setErrorState, err.response?.data?.message || "Failed to load bill.");
      }
    } finally {
      setBillLoading(false);
    }
  };

  const handleCreateBill = async (reservation = selectedReservation) => {
    if (!reservation) return;
    if (reservation._id !== selectedReservation?._id) {
      setSelectedReservation(reservation);
      setBill(null);
      setInvoice(null);
      notifyError(setErrorState, "");
      notifySuccess(setMessageState, "");
      setForm({
        paidAmount: "",
        paymentMethod: activePaymentMethods[0]?.code || "cash",
        paymentReference: "",
        cardLast4: "",
      });
    }

    try {
      setSubmitting(true);
      notifyError(setErrorState, "");
      notifySuccess(setMessageState, "");

      
      
      const response = await createBill({
        reservationId: reservation._id,
        roomCharges: reservation.totalAmount || 0,
        serviceCharges: 0,
        tax: 0,
        discount: 0,
      });

      const newBill = response?.bill || response?.data || response;
      setBill(newBill);
      await ensureInvoice(newBill._id);
      await refreshBillingOverview(reservations);
      notifySuccess(setMessageState, "Bill and invoice created successfully.");

      setTimeout(() => {
        document.getElementById("billing-folio-panel")?.scrollIntoView({
          behavior: "smooth",
          block: "nearest",
        });
      }, 0);
    } catch (err) {
      console.error("Create bill error:", err);
      notifyError(setErrorState, err.response?.data?.message || "Failed to create bill.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteBill = async (recentBill) => {
    const guestName = recentBill.guest?.user?.name || recentBill.guest?.name || "this guest";
    if (!window.confirm(`Delete the unpaid bill for ${guestName}? This also removes its unpaid invoice.`)) return;
    try {
      setDeletingBillId(recentBill._id);
      notifyError(setErrorState, "");
      await deleteBill(recentBill._id);
      setRecentBills((items) => items.filter((item) => item._id !== recentBill._id));
      setBillSummaries((items) => {
        const next = { ...items };
        const reservationId = recentBill.reservation?._id || recentBill.reservation;
        if (reservationId) delete next[String(reservationId)];
        return next;
      });
      if (bill?._id === recentBill._id) {
        setBill(null);
        setInvoice(null);
      }
      notifySuccess(setMessageState, "Unpaid bill deleted successfully.");
      await refreshBillingOverview(reservations);
    } catch (err) {
      notifyError(setErrorState, err.response?.data?.message || "Could not delete this bill.");
    } finally {
      setDeletingBillId("");
    }
  };

  const handlePayment = async (e) => {
    e.preventDefault();
    if (!bill) return;

    const amount = Number(form.paidAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      notifyError(setErrorState, "Please enter a valid payment amount.");
      return;
    }
    if (amount > remaining) {
      notifyError(setErrorState, "The payment cannot exceed the remaining balance.");
      return;
    }

    try {
      setSubmitting(true);
      notifyError(setErrorState, "");
      notifySuccess(setMessageState, "");

      const response = await updatePayment(bill._id, {
        paidAmount: amount,
        paymentMethod: form.paymentMethod,
        paymentReference: form.paymentReference,
        cardLast4: form.cardLast4,
      });

      const updatedBill = response?.bill || response?.data || response;
      setBill(updatedBill);
      await ensureInvoice(updatedBill._id);
      await refreshBillingOverview(reservations);

      setForm((previous) => ({ ...previous, paidAmount: "" }));
      notifySuccess(setMessageState, "Payment recorded successfully.");
    } catch (err) {
      console.error("Payment error:", err);
      notifyError(setErrorState, err.response?.data?.message || "Payment update failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const refresh = async () => {
    await loadReservations();
    if (selectedReservation) await selectReservation(selectedReservation);
  };

  // A reservation leaves the active queue as soon as its bill exists.
  // Its folio remains available from the recent-bills list below.
  const unbilledReservations = useMemo(
    () => reservations.filter((reservation) => !billSummaries[reservation._id]),
    [reservations, billSummaries],
  );

  const visibleReservations = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return unbilledReservations;
    return unbilledReservations.filter((r) => {
      const name = r.guest?.user?.name || r.guest?.name || "";
      const email = r.guest?.user?.email || r.guest?.email || "";
      const room = r.room?.roomNumber || "";
      return [name, email, room].some((v) => String(v).toLowerCase().includes(q));
    });
  }, [unbilledReservations, search]);

  if (loading) return <Loader />;

  const total = Number(bill?.totalAmount || 0);
  const paid = Number(bill?.paidAmount || 0);
  const remaining = Math.max(total - paid, 0);

  return (
    <div className="page-container">
      <PageHeader
        eyebrow="Front desk"
        title="Billing & Folios"
        text="Select a confirmed or checked-in reservation to manage their folio, issue an invoice and record payments."
        action={
          <button type="button" className="btn btn-outline" onClick={refresh}>
            <RefreshCw size={16} /> Refresh
          </button>
        }
      />

      {error && <div className="notice error">{error}</div>}
      {message && <div className="notice">{message}</div>}

      {reservations.length === 0 && !selectedReservation ? (
        <EmptyState
          title="No active guests for billing"
          text="Billing will appear here when a guest reservation is confirmed or checked in. Existing bills remain available in the records list below."
        />
      ) : (
        <div className="billing-workspace">
          <section className="dashboard-panel billing-guest-column">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">Billing queue</span>
                <h2>Guests awaiting a bill ({unbilledReservations.length})</h2>
              </div>
            </div>

            <label className="search-field billing-search">
              <span className="sr-only">Search guest folios</span>
              <Search size={16} />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search guest or room..."
              />
            </label>

            {visibleReservations.length === 0 ? (
              <EmptyState
                title={
                  !reservations.length
                    ? "No active stays"
                    : unbilledReservations.length
                      ? "No matches"
                      : "All active guests have a bill"
                }
                text={
                  !reservations.length
                    ? "Use Open folio from a bill below to inspect an existing guest account."
                    : unbilledReservations.length
                      ? `No unbilled guest matches "${search.trim()}".`
                      : "New confirmed or checked-in stays will appear here until their bill is created. Existing folios are available in the bills list below."
                }
              />
            ) : (
              <div className="billing-guest-list">
                {visibleReservations.map((reservation) => {
                  const guestName =
                    reservation.guest?.user?.name || reservation.guest?.name || "Guest";
                  const guestEmail =
                    reservation.guest?.user?.email || reservation.guest?.email || "";
                  const roomNumber = reservation.room?.roomNumber || "—";
                  const isSelected = selectedReservation?._id === reservation._id;
                  const advanceAmount = Number(reservation.advanceAmount || 0);
                  const advanceSettled = reservation.advanceStatus === "paid";

                  return (
                    <article
                      key={reservation._id}
                      className={`detail-card billing-guest-card ${isSelected ? "is-selected" : ""}`}
                    >
                      <div className="feedback-card-head">
                        <div>
                          <h3>{guestName}</h3>
                          {guestEmail && <small>{guestEmail}</small>}
                        </div>
                        <StatusBadge value={reservation.status} />
                      </div>

                      <div className="billing-guest-meta">
                        <span>
                          <BedDouble size={15} /> Room {roomNumber}
                        </span>
                        <span>
                          {date(reservation.checkInDate)} → {date(reservation.checkOutDate)}
                        </span>
                        <strong>Stay total: {money(reservation.totalAmount)}</strong>
                        {advanceAmount > 0 && (
                          <strong className={`billing-advance-tag ${advanceSettled ? "is-paid" : "is-pending"}`}>
                            <CreditCard size={15} /> Advance{" "}
                            {advanceSettled ? "paid" : "requested"}: {money(advanceAmount)}
                            {reservation.advanceMethodLabel
                              ? ` · ${reservation.advanceMethodLabel}`
                              : ""}
                            {reservation.advanceReference
                              ? ` · ${reservation.advanceReference}`
                              : ""}
                          </strong>
                        )}
                      </div>

                      <div className="billing-guest-card-actions">
                        <button
                          type="button"
                          className={`btn btn-sm ${isSelected ? "btn-primary" : "btn-outline"}`}
                          onClick={() => selectReservation(reservation)}
                        >
                          <User size={14} />
                          {isSelected ? "Folio open" : "Open folio"}
                        </button>
                        <span className="billing-pending-indicator">No bill created yet</span>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <section id="billing-folio-panel" className="dashboard-panel billing-folio-column">
            {!selectedReservation ? (
              <EmptyState
                title="Select a guest folio"
                text="Choose a confirmed or checked-in guest on the left to inspect charges, issue an invoice, or record a payment."
              />
            ) : (
              <>
                <div className="panel-heading">
                  <div>
                    <span className="eyebrow">
                      Selected folio · Room {selectedReservation.room?.roomNumber || "—"}
                    </span>
                    <h2>
                      {selectedReservation.guest?.user?.name ||
                        selectedReservation.guest?.name ||
                        "Guest"}
                    </h2>
                    <p className="muted">
                      {date(selectedReservation.checkInDate)} →{" "}
                      {date(selectedReservation.checkOutDate)}
                    </p>
                  </div>
                  <div className="billing-folio-head-actions">
                    {invoice && (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => navigate(`/dashboard/invoices/${invoice._id}`)}
                      >
                        <FileText size={15} /> Invoice {invoice.invoiceNumber}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-outline btn-sm billing-folio-close"
                      aria-label="Close selected folio"
                      title="Close folio"
                      onClick={() => {
                        setSelectedReservation(null);
                        setBill(null);
                        setInvoice(null);
                        notifyError(setErrorState, "");
                        notifySuccess(setMessageState, "");
                      }}
                    >
                      <X size={16} />
                    </button>
                  </div>
                </div>

                {billLoading ? (
                  <Loader />
                ) : !bill ? (
                  <div className="notice billing-empty-bill">
                    <div>
                      <strong>No bill created yet.</strong>
                      <p>Create a bill for this reservation before recording a payment.</p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => handleCreateBill(selectedReservation)}
                      disabled={submitting}
                    >
                      <Receipt size={16} />
                      {submitting ? "Creating bill..." : "Create bill"}
                    </button>
                  </div>
                ) : (
                  <div className="billing-folio-stack">
                    <div className="detail-facts-grid">
                      <div>
                        <span>Room Charges</span>
                        <strong>{money(bill.roomCharges)}</strong>
                      </div>
                      <div>
                        <span>Service Charges</span>
                        <strong>{money(bill.serviceCharges)}</strong>
                      </div>
                      <div>
                        <span>Tax</span>
                        <strong>{money(bill.tax)}</strong>
                      </div>
                      <div>
                        <span>Discount</span>
                        <strong>{money(bill.discount)}</strong>
                      </div>
                      <div>
                        <span>Total</span>
                        <strong>{money(total)}</strong>
                      </div>
                      {Number(selectedReservation.advanceAmount || 0) > 0 && (
                        <div>
                          <span>Advance paid</span>
                          <strong>{money(selectedReservation.advanceAmount)}</strong>
                          <small>
                            {selectedReservation.advanceStatus === "paid"
                              ? "Received at booking"
                              : "Awaiting settlement"}
                            {selectedReservation.advanceMethodLabel
                              ? ` · ${selectedReservation.advanceMethodLabel}`
                              : ""}
                          </small>
                        </div>
                      )}
                      <div>
                        <span>Paid</span>
                        <strong>{money(paid)}</strong>
                      </div>
                      <div>
                        <span>Remaining</span>
                        <strong>{money(remaining)}</strong>
                      </div>
                      <div>
                        <span>Status</span>
                        <StatusBadge value={bill.paymentStatus} />
                      </div>
                    </div>

                    {(() => {
                      const paymentRows =
                        Array.isArray(bill.payments) && bill.payments.length
                          ? bill.payments
                          : paid > 0
                            ? [
                                {
                                  amount: paid,
                                  method: bill.paymentMethod,
                                  reference: bill.paymentReference,
                                  cardLast4: bill.cardLast4,
                                  receivedAt: bill.updatedAt,
                                  legacy: true,
                                },
                              ]
                            : [];
                      return paymentRows.length > 0 ? (
                        <section className="grandelle-payment-history" aria-label="Payment history">
                          <div className="grandelle-payment-history-head">
                            <div>
                              <span className="eyebrow">Account activity</span>
                              <h3>Payment history</h3>
                            </div>
                            <strong>
                              {paymentRows.length}{" "}
                              {paymentRows.length === 1 ? "payment" : "payments"}
                            </strong>
                          </div>
                          <div className="grandelle-payment-history-list">
                            {paymentRows.map((payment, index) => (
                              <div
                                className="grandelle-payment-history-row"
                                key={payment._id || `${payment.receivedAt || "legacy"}-${index}`}
                              >
                                <span className="grandelle-payment-history-icon">
                                  <CreditCard size={16} />
                                </span>
                                <div className="grandelle-payment-history-main">
                                  <strong>
                                    {String(payment.method || "payment")
                                      .replaceAll("_", " ")
                                      .replace(/^./, (letter) => letter.toUpperCase())}
                                  </strong>
                                  <small>
                                    {payment.reference ||
                                      (payment.cardLast4
                                        ? `Card ending ${payment.cardLast4}`
                                        : "No reference supplied")}
                                    {payment.cardLast4 && payment.reference
                                      ? ` · Card ending ${payment.cardLast4}`
                                      : ""}
                                  </small>
                                </div>
                                <div className="grandelle-payment-history-end">
                                  <strong>{money(payment.amount || 0)}</strong>
                                  <small>
                                    {payment.receivedAt ? date(payment.receivedAt) : "Recorded"}
                                  </small>
                                </div>
                              </div>
                            ))}
                          </div>
                        </section>
                      ) : null;
                    })()}

                    {remaining > 0 ? (
                      <form
                        id="billing-payment-form"
                        className="form-card compact stack-form"
                        onSubmit={handlePayment}
                      >
                        <h3>Record Payment</h3>

                        <div className="form-grid">
                          <label>
                            <span>Amount received now</span>
                            <input
                              type="number"
                              min="0"
                              max={remaining}
                              step="0.01"
                              value={form.paidAmount}
                              placeholder={`Remaining: ${remaining}`}
                              aria-describedby="billing-payment-amount-help"
                              onChange={(e) => setForm({ ...form, paidAmount: e.target.value })}
                              required
                            />
                            <small id="billing-payment-amount-help" className="field-help">
                              Enter only the amount received in this transaction.
                            </small>
                          </label>

                          <label>
                            <span>Payment method</span>
                            <select
                              value={form.paymentMethod}
                              onChange={(e) =>
                                setForm({
                                  ...form,
                                  paymentMethod: e.target.value,
                                  paymentReference: "",
                                  cardLast4: "",
                                })
                              }
                            >
                              {activePaymentMethods.map((method) => (
                                <option key={method.code} value={method.code}>
                                  {method.label}
                                </option>
                              ))}
                            </select>
                          </label>

                          {form.paymentMethod === "card" && (
                            <>
                              <label>
                                <span>Last four digits (card receipt)</span>
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  maxLength="4"
                                  value={form.cardLast4}
                                  placeholder="e.g. 4821"
                                  onChange={(e) =>
                                    setForm({
                                      ...form,
                                      cardLast4: e.target.value.replace(/\D/g, "").slice(0, 4),
                                    })
                                  }
                                  required
                                />
                              </label>

                              <label>
                                <span>Terminal receipt reference</span>
                                <input
                                  type="text"
                                  value={form.paymentReference}
                                  placeholder="Enter terminal receipt reference"
                                  maxLength="120"
                                  onChange={(e) =>
                                    setForm({ ...form, paymentReference: e.target.value })
                                  }
                                  required
                                />
                              </label>
                            </>
                          )}

                          {form.paymentMethod === "bank_transfer" && (
                            <label className="full">
                              <span>Bank transfer reference / transaction ID</span>
                              <input
                                type="text"
                                value={form.paymentReference}
                                placeholder="Enter bank transaction reference"
                                maxLength="120"
                                onChange={(e) =>
                                  setForm({ ...form, paymentReference: e.target.value })
                                }
                                required
                              />
                            </label>
                          )}

                          {["easypaisa", "jazzcash"].includes(form.paymentMethod) && (
                            <label className="full">
                              <span>
                                Wallet transaction ID (TID) from{" "}
                                {form.paymentMethod === "easypaisa" ? "Easypaisa" : "JazzCash"}
                              </span>
                              <input
                                type="text"
                                value={form.paymentReference}
                                placeholder="Enter wallet transaction ID"
                                maxLength="120"
                                onChange={(e) =>
                                  setForm({ ...form, paymentReference: e.target.value })
                                }
                                required
                              />
                            </label>
                          )}
                        </div>

                        <button type="submit" className="btn btn-primary" disabled={submitting}>
                          <CreditCard size={17} />
                          {submitting ? "Recording..." : "Record payment"}
                        </button>
                      </form>
                    ) : (
                      <div className="notice success">
                        <strong>Payment complete</strong>
                        <span>This bill has been fully paid.</span>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      )}

      <section className="dashboard-panel billing-recent-panel">
        <div className="panel-heading">
          <div>
            <span className="eyebrow">Created bills</span>
            <h2>Recently created bills</h2>
          </div>
          <span className="muted">{recentBills.length} active guest folios</span>
        </div>
        {!recentBills.length ? (
          <EmptyState title="No bills created yet" text="Newly issued bills will appear here for quick reference." />
        ) : (
          <div className="billing-recent-list">
            {recentBills.map((recentBill) => {
              const guestName = recentBill.guest?.user?.name || recentBill.guest?.name || "Guest";
              const roomNumber = recentBill.reservation?.room?.roomNumber || "—";
              const reservationId = recentBill.reservation?._id || recentBill.reservation;
              const canDelete = Number(recentBill.paidAmount || 0) <= 0 && !(recentBill.payments || []).length;
              return (
                <article className="billing-recent-item" key={recentBill._id}>
                  <div className="billing-recent-main">
                    <strong>{guestName}</strong>
                    <span>Room {roomNumber} · {recentBill.createdAt ? date(recentBill.createdAt) : "Recently created"}</span>
                  </div>
                  <div className="billing-recent-total">
                    <strong>{money(recentBill.totalAmount || 0)}</strong>
                    <StatusBadge value={recentBill.paymentStatus || "unpaid"} />
                  </div>
                  <div className="billing-recent-actions">
                    {(() => {
                      const matchingReservation =
                        reservations.find((reservation) => reservation._id === reservationId) ||
                        (recentBill.reservation && typeof recentBill.reservation === "object"
                          ? recentBill.reservation
                          : null);
                      return matchingReservation ? (
                        <button
                          type="button"
                          className="btn btn-outline btn-sm billing-recent-open"
                          onClick={() => selectReservation(matchingReservation)}
                        >
                          <User size={13} /> Open folio
                        </button>
                      ) : null;
                    })()}
                    {canDelete && (
                      <button type="button" className="btn btn-outline danger-btn btn-sm" disabled={deletingBillId === recentBill._id} onClick={() => handleDeleteBill(recentBill)}>
                        {deletingBillId === recentBill._id ? "Deleting…" : "Delete"}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
import { useEffect, useState } from "react";
import { Archive, Pencil, Plus, RotateCcw, Sparkles, X } from "lucide-react";
import { toast } from "react-toastify";
import PageHeader from "../../components/common/PageHeader";
import MediaImageField from "../../components/admin/MediaImageField";
import Loader from "../../components/common/Loader";
import EmptyState from "../../components/common/EmptyState";
import StatusBadge from "../../components/common/StatusBadge";
import { money } from "../../utils/helpers";
import {
  archiveHotelPackage,
  createHotelPackage,
  getAdminPackages,
  updateHotelPackage,
} from "../../services/packageService";

const initialForm = {
  name: "",
  summary: "",
  description: "",
  price: "",
  priceBasis: "per-stay",
  discountPercent: 0,
  validFrom: "",
  validTo: "",
  inclusions: "",
  terms: "",
  imageUrl: "",
  isFeatured: false,
  audienceAccess: "all",
  isActive: true,
};

const toDateInput = (value) => value ? new Date(value).toISOString().slice(0, 10) : "";

export default function PackagesAdmin() {
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(initialForm);

  const load = async () => {
    setLoading(true);
    try {
      const response = await getAdminPackages();
      setPackages(Array.isArray(response?.packages) ? response.packages : []);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not load hotel packages.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const reset = () => { setEditingId(null); setForm(initialForm); };
  const edit = (item) => {
    setEditingId(item._id);
    setForm({
      name: item.name || "",
      summary: item.summary || "",
      description: item.description || "",
      price: item.price ?? "",
      priceBasis: item.priceBasis || "per-stay",
      discountPercent: item.discountPercent ?? 0,
      validFrom: toDateInput(item.validFrom),
      validTo: toDateInput(item.validTo),
      inclusions: (item.inclusions || []).join(", "),
      terms: (item.terms || []).join("\n"),
      imageUrl: item.imageUrl || "",
      isFeatured: item.isFeatured === true,
      audienceAccess: item.audienceAccess || "all",
      isActive: item.isActive !== false,
    });
    document.getElementById("hotel-package-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const submit = async (event) => {
    event.preventDefault();
    const payload = {
      ...form,
      name: form.name.trim(),
      summary: form.summary.trim(),
      description: form.description.trim(),
      price: Number(form.price),
      discountPercent: Number(form.discountPercent),
      inclusions: form.inclusions.split(",").map((item) => item.trim()).filter(Boolean),
      terms: form.terms.split("\n").map((item) => item.trim()).filter(Boolean),
    };
    if (!payload.name || !Number.isFinite(payload.price) || payload.price < 0 || !Number.isFinite(payload.discountPercent) || payload.discountPercent < 0 || payload.discountPercent > 100) {
      toast.error("Enter a package name, valid price and discount from 0 to 100 percent.");
      return;
    }
    if (payload.validFrom && payload.validTo && payload.validTo < payload.validFrom) {
      toast.error("Offer end date must be on or after its start date.");
      return;
    }
    setSaving(true);
    try {
      if (editingId) await updateHotelPackage(editingId, payload);
      else await createHotelPackage(payload);
      toast.success(editingId ? "Hotel package updated." : "Hotel package created.");
      reset();
      await load();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not save hotel package.");
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (item) => {
    try {
      if (item.isActive !== false) {
        if (!window.confirm(`Archive ${item.name}? It will no longer appear on the public offers page.`)) return;
        await archiveHotelPackage(item._id);
      } else {
        await updateHotelPackage(item._id, { isActive: true });
      }
      toast.success(item.isActive !== false ? "Package archived." : "Package restored.");
      await load();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not update package status.");
    }
  };

  return (
    <>
      <PageHeader eyebrow="Commercial management" title="Packages & offers" text="Create and manage hotel offers, reservation eligibility, pricing, inclusions and validity dates." />
      <div className="two-col room-type-admin-layout">
        <form id="hotel-package-form" className="form-card" onSubmit={submit}>
          <div className="panel-heading">
            <div><span className="eyebrow">{editingId ? "Update offer" : "New offer"}</span><h2>{editingId ? "Edit package" : "Create a package"}</h2></div>
            {editingId && <button className="btn btn-outline" type="button" onClick={reset}><X size={15} /> Cancel</button>}
          </div>
          <div className="form-grid">
            <label className="full">Package name<input maxLength={100} required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Weekend Retreat" /></label>
            <label className="full">Short summary<input maxLength={240} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} /></label>
            <label>List price<input type="number" min="0" step="0.01" required value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></label>
            <label>Price basis<select value={form.priceBasis} onChange={(e) => setForm({ ...form, priceBasis: e.target.value })}><option value="per-stay">Per stay</option><option value="per-person">Per person</option><option value="per-night">Per night</option></select></label>
            <label>Discount (%)<input type="number" min="0" max="100" step="0.01" value={form.discountPercent} onChange={(e) => setForm({ ...form, discountPercent: e.target.value })} /></label>
            <label>Starts on<input type="date" value={form.validFrom} onChange={(e) => setForm({ ...form, validFrom: e.target.value })} /></label>
            <label>Ends on<input type="date" value={form.validTo} min={form.validFrom || undefined} onChange={(e) => setForm({ ...form, validTo: e.target.value })} /></label>
            <label className="full">Description<textarea rows="4" maxLength={3000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
            <label className="full">Inclusions<input value={form.inclusions} onChange={(e) => setForm({ ...form, inclusions: e.target.value })} placeholder="Breakfast, late checkout, spa access" /><small className="field-help">Separate inclusions with commas.</small></label>
            <label className="full">Terms<textarea rows="3" value={form.terms} onChange={(e) => setForm({ ...form, terms: e.target.value })} placeholder="One condition per line" /></label>
            <div className="full"><MediaImageField label="Package image" title={form.name ? `${form.name} package image` : "Hotel package image"} category="experiences" value={form.imageUrl} onChange={(imageUrl) => setForm((current) => ({ ...current, imageUrl }))} /></div>
            <label className="full">Who can reserve this offer?
              <select value={form.audienceAccess} onChange={(e) => setForm({ ...form, audienceAccess: e.target.value })}>
                <option value="all">For all guests (guest sign-in required)</option>
                <option value="room-guests">Only guests with a confirmed room reservation</option>
              </select>
              <small className="field-help">Room-only offers are checked against the guest’s room reservation dates by the server.</small>
            </label>
            <label><input type="checkbox" checked={form.isFeatured} onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })} /> Feature on offers page</label>
            <label><input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> Publicly available</label>
          </div>
          <button className="btn btn-primary" disabled={saving}>{saving ? "Saving…" : editingId ? "Save package" : "Create package"} <Plus size={15} /></button>
        </form>

        <section className="room-type-list-panel">
          <div className="panel-heading"><div><span className="eyebrow">Database records</span><h2>{packages.length} offers</h2></div></div>
          {loading ? <Loader /> : !packages.length ? <EmptyState title="No packages created" text="Create an offer to publish it on The Grandelle website." /> : (
            <div className="service-catalog">
              {packages.map((item) => (
                <article className="service-item" key={item._id}>
                  <div className="service-icon"><Sparkles size={19} strokeWidth={1.5} /></div>
                  <div>
                    <span className="eyebrow">{item.priceBasis?.replace("-", " ") || "per stay"}{item.isFeatured ? " · Featured" : ""} · {item.audienceAccess === "room-guests" ? "Room guests only" : "For all guests"}</span>
                    <h3>{item.name}</h3>
                    <p>{item.summary || item.description || "No summary provided."}</p>
                    <StatusBadge value={item.isActive === false ? "archived" : "active"} />
                    {(item.validFrom || item.validTo) && <small className="field-help">{item.validFrom ? new Date(item.validFrom).toLocaleDateString() : "Open start"} – {item.validTo ? new Date(item.validTo).toLocaleDateString() : "No end date"}</small>}
                  </div>
                  <div className="service-action">
                    <strong>{money(item.price || 0)}{item.discountPercent ? ` · ${item.discountPercent}% off` : ""}</strong>
                    <button className="btn btn-outline" type="button" onClick={() => edit(item)} title="Edit package"><Pencil size={15} /></button>
                    <button className="btn btn-outline" type="button" onClick={() => toggleActive(item)} title={item.isActive === false ? "Restore package" : "Archive package"}>{item.isActive === false ? <RotateCcw size={15} /> : <Archive size={15} />}</button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
}

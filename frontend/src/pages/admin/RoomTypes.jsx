import { useEffect, useState } from "react";
import { Pencil, Plus, Archive, RotateCcw, Sparkles } from "lucide-react";
import { toast } from "react-toastify";
import PageHeader from "../../components/common/PageHeader";
import Loader from "../../components/common/Loader";
import EmptyState from "../../components/common/EmptyState";
import StatusBadge from "../../components/common/StatusBadge";
import { money } from "../../utils/helpers";
import { getAdminRoomTypes, createRoomType, updateRoomType, archiveRoomType } from "../../services/roomTypeService";

const initialForm = { name: "", description: "", basePrice: "", capacity: 2, amenities: "", isActive: true };

export default function RoomTypesAdmin() {
  const [types, setTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(initialForm);

  const load = async () => {
    setLoading(true);
    try {
      const response = await getAdminRoomTypes();
      setTypes(Array.isArray(response?.roomTypes) ? response.roomTypes : []);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not load room categories.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const reset = () => { setEditingId(null); setForm(initialForm); };
  const edit = (type) => {
    setEditingId(type._id);
    setForm({
      name: type.name || "",
      description: type.description || "",
      basePrice: type.basePrice ?? "",
      capacity: type.capacity ?? 1,
      amenities: (type.amenities || []).join(", "),
      isActive: type.isActive !== false,
    });
    document.getElementById("room-type-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const submit = async (event) => {
    event.preventDefault();
    const payload = {
      ...form,
      name: form.name.trim(),
      description: form.description.trim(),
      basePrice: Number(form.basePrice),
      capacity: Number(form.capacity),
      amenities: form.amenities.split(",").map((item) => item.trim()).filter(Boolean),
    };
    if (!payload.name || !Number.isFinite(payload.basePrice) || payload.basePrice < 0 || !Number.isInteger(payload.capacity) || payload.capacity < 1 || payload.capacity > 20) {
      toast.error("Enter a category name, valid rate and capacity between 1 and 20.");
      return;
    }
    setSaving(true);
    try {
      if (editingId) await updateRoomType(editingId, payload);
      else await createRoomType(payload);
      toast.success(editingId ? "Room category updated." : "Room category created.");
      reset();
      await load();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not save room category.");
    } finally {
      setSaving(false);
    }
  };

  const setActive = async (type) => {
    try {
      if (type.isActive === false) await updateRoomType(type._id, { isActive: true });
      else {
        if (!window.confirm(`Archive ${type.name}? Existing rooms and reservations will keep their references.`)) return;
        await archiveRoomType(type._id);
      }
      toast.success(type.isActive === false ? "Room category restored." : "Room category archived.");
      await load();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not update room category.");
    }
  };

  return (
    <>
      <PageHeader eyebrow="Inventory configuration" title="Room categories" text="Manage the categories, default nightly rates, guest capacity and inclusions used by the live room inventory." />
      <div className="two-col room-type-admin-layout">
        <form id="room-type-form" className="form-card" onSubmit={submit}>
          <div className="panel-heading">
            <div><span className="eyebrow">{editingId ? "Update category" : "New category"}</span><h2>{editingId ? "Edit room category" : "Create a category"}</h2></div>
            {editingId && <button className="btn btn-outline" type="button" onClick={reset}>Cancel</button>}
          </div>
          <div className="form-grid">
            <label className="full">Category name<input maxLength={80} required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Garden Suite" /></label>
            <label>Base rate / night<input type="number" min="0" step="0.01" required value={form.basePrice} onChange={(e) => setForm({ ...form, basePrice: e.target.value })} /></label>
            <label>Maximum guests<input type="number" min="1" max="20" required value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} /></label>
            <label className="full">Description<textarea rows="4" maxLength={1200} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
            <label className="full">Included amenities<input value={form.amenities} onChange={(e) => setForm({ ...form, amenities: e.target.value })} placeholder="Breakfast, Wi-Fi, King bed" /><small className="field-help">Separate amenities with commas. Individual rooms can add their own amenities.</small></label>
            {editingId && <label className="full"><input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> Publicly bookable</label>}
          </div>
          <button className="btn btn-primary" disabled={saving}>{saving ? "Saving…" : editingId ? "Save category" : "Create category"} <Plus size={15} /></button>
        </form>

        <section className="room-type-list-panel">
          <div className="panel-heading"><div><span className="eyebrow">Database records</span><h2>{types.length} categories</h2></div></div>
          {loading ? <Loader /> : !types.length ? <EmptyState title="No room categories yet" text="Create the first category to start adding rooms to the live inventory." /> : (
            <div className="service-catalog">
              {types.map((type) => (
                <article className="service-item" key={type._id}>
                  <div className="service-icon"><Sparkles size={19} strokeWidth={1.5} /></div>
                  <div>
                    <span className="eyebrow">{type.capacity} guest capacity</span>
                    <h3>{type.name}</h3>
                    <p>{type.description || "No description provided."}</p>
                    <StatusBadge value={type.isActive === false ? "archived" : "active"} />
                  </div>
                  <div className="service-action">
                    <strong>{money(type.basePrice || 0)} / night</strong>
                    <button className="btn btn-outline" type="button" onClick={() => edit(type)} title="Edit category"><Pencil size={15} /></button>
                    <button className="btn btn-outline" type="button" onClick={() => setActive(type)} title={type.isActive === false ? "Restore category" : "Archive category"}>{type.isActive === false ? <RotateCcw size={15} /> : <Archive size={15} />}</button>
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

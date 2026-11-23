import { toast } from "react-toastify";
import { useEffect, useMemo, useState } from "react";
import { Plus, Pencil, Trash2, Sparkles, X } from "lucide-react";
import PageHeader from "../../components/common/PageHeader";
import MediaImageField from "../../components/admin/MediaImageField";
import Loader from "../../components/common/Loader";
import EmptyState from "../../components/common/EmptyState";
import StatusBadge from "../../components/common/StatusBadge";
import { money } from "../../utils/helpers";
import { getAdminServices, createService, updateService, deleteService } from "../../services/serviceService";

const notifyError = (setter, value) => {
  setter(value);
  if (value) toast.error(value, { toastId: `grandelle-error-${String(value).trim()}` });
};
const notifySuccess = (setter, value) => {
  if (value) toast.success(value);
  if (setter) setter("");
};

const initialForm = {
  name: "",
  subtitle: "",
  description: "",
  category: "other",
  price: "",
  imageUrl: "",
  hours: "",
  location: "",
  notes: "",
  menuSections: [],
  gallery: [],
  displayOrder: 0,
  isFeatured: false,
  isAvailable: true,
};

const emptyMenuItem = () => ({ name: "", description: "", price: "" });
const emptyMenuSection = () => ({ title: "", items: [emptyMenuItem()] });

const CATEGORY_OPTIONS = [
  ["dining", "Dining & restaurants"],
  ["experience", "Experiences & activities"],
  ["facility", "Hotel facilities"],
  ["outdoor", "Outdoor spaces"],
  ["wellness", "Wellness & spa"],
  ["room-service", "Room service"],
  ["laundry", "Laundry"],
  ["transportation", "Transportation"],
  ["wake-up-call", "Wake-up call"],
  ["other", "Other"],
];

const CATEGORY_LABELS = Object.fromEntries(CATEGORY_OPTIONS);

const typeLabel = (category) => CATEGORY_LABELS[category] || category || "Other";

export default function ServicesAdmin() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setErrorState] = useState("");
  const [message, setMessageState] = useState("");
  const [form, setForm] = useState(initialForm);
  const [editingId, setEditingId] = useState(null);
  const [filter, setFilter] = useState("all");

  const load = async () => {
    setLoading(true);
    try {
      const response = await getAdminServices();
      const rows = response?.services ?? response?.data ?? response ?? [];
      setServices(Array.isArray(rows) ? rows : []);
    } catch (err) {
      notifyError(setErrorState, err.response?.data?.message || "Failed to load services.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const change = (event) => {
    const { name, value, type, checked } = event.target;
    setForm((current) => ({ ...current, [name]: type === "checkbox" ? checked : value }));
  };

  const reset = () => {
    setEditingId(null);
    setForm(initialForm);
  };

  const edit = (service) => {
    setEditingId(service._id);
    setForm({
      name: service.name || "",
      subtitle: service.subtitle || "",
      description: service.description || "",
      category: service.category || "other",
      price: service.price ?? "",
      imageUrl: service.imageUrl || "",
      hours: service.hours || "",
      location: service.location || "",
      notes: (service.notes || []).join(", "),
      menuSections: Array.isArray(service.menuSections)
        ? service.menuSections.map((section) => ({
            title: section.title || "",
            items: Array.isArray(section.items) && section.items.length
              ? section.items.map((item) => ({
                  name: item.name || "",
                  description: item.description || "",
                  price: item.price ?? "",
                }))
              : [emptyMenuItem()],
          }))
        : [],
      gallery: Array.isArray(service.gallery) ? service.gallery : [],
      displayOrder: service.displayOrder ?? 0,
      isFeatured: service.isFeatured === true,
      isAvailable: service.isAvailable !== false,
    });
    notifyError(setErrorState, "");
    notifySuccess(setMessageState, "");
    document.getElementById("service-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const addMenuSection = () => {
    setForm((current) => ({ ...current, menuSections: [...current.menuSections, emptyMenuSection()] }));
  };

  const updateMenuSection = (sectionIndex, patch) => {
    setForm((current) => ({
      ...current,
      menuSections: current.menuSections.map((section, index) =>
        index === sectionIndex ? { ...section, ...patch } : section,
      ),
    }));
  };

  const removeMenuSection = (sectionIndex) => {
    setForm((current) => ({
      ...current,
      menuSections: current.menuSections.filter((_, index) => index !== sectionIndex),
    }));
  };

  const addMenuItem = (sectionIndex) => {
    setForm((current) => ({
      ...current,
      menuSections: current.menuSections.map((section, index) =>
        index === sectionIndex
          ? { ...section, items: [...section.items, emptyMenuItem()] }
          : section,
      ),
    }));
  };

  const updateMenuItem = (sectionIndex, itemIndex, patch) => {
    setForm((current) => ({
      ...current,
      menuSections: current.menuSections.map((section, index) =>
        index === sectionIndex
          ? {
              ...section,
              items: section.items.map((item, position) =>
                position === itemIndex ? { ...item, ...patch } : item,
              ),
            }
          : section,
      ),
    }));
  };

  const removeMenuItem = (sectionIndex, itemIndex) => {
    setForm((current) => ({
      ...current,
      menuSections: current.menuSections.map((section, index) =>
        index === sectionIndex
          ? { ...section, items: section.items.filter((_, position) => position !== itemIndex) }
          : section,
      ),
    }));
  };

  const addGalleryImage = () => {
    setForm((current) => ({ ...current, gallery: [...current.gallery, ""] }));
  };

  const updateGalleryImage = (index, value) => {
    setForm((current) => ({
      ...current,
      gallery: current.gallery.map((item, position) => (position === index ? value : item)),
    }));
  };

  const removeGalleryImage = (index) => {
    setForm((current) => ({
      ...current,
      gallery: current.gallery.filter((_, position) => position !== index),
    }));
  };

  const submit = async (event) => {
    event.preventDefault();
    notifyError(setErrorState, "");
    notifySuccess(setMessageState, "");
    if (!form.name.trim() || form.price === "" || Number(form.price) < 0) {
      notifyError(setErrorState, "Enter a service name and a valid non-negative price.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        name: form.name.trim(),
        subtitle: form.subtitle.trim(),
        price: Number(form.price),
        displayOrder: Number(form.displayOrder),
        notes: form.notes
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
        gallery: form.gallery.map((item) => item.trim()).filter(Boolean),
        menuSections: form.menuSections
          .map((section) => ({
            title: section.title.trim(),
            items: section.items
              .map((item) => ({
                name: item.name.trim(),
                description: item.description.trim(),
                price: Number(item.price) || 0,
              }))
              .filter((item) => item.name),
          }))
          .filter((section) => section.title || section.items.length),
      };
      if (editingId) await updateService(editingId, payload);
      else await createService(payload);
      notifySuccess(
        setMessageState,
        editingId ? "Service updated successfully." : "Service created successfully.",
      );
      reset();
      await load();
    } catch (err) {
      notifyError(setErrorState, err.response?.data?.message || "Could not save service.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id) => {
    if (!window.confirm("Archive this service? Existing guest service requests will be preserved.")) return;
    try {
      await deleteService(id);
      notifySuccess(setMessageState, "Service archived successfully.");
      if (editingId === id) reset();
      await load();
    } catch (err) {
      notifyError(setErrorState, err.response?.data?.message || "Could not delete service.");
    }
  };

  const visibleServices = useMemo(
    () => (filter === "all" ? services : services.filter((service) => service.category === filter)),
    [services, filter],
  );

  return (
    <>
      <PageHeader
        eyebrow="Website management"
        title="Dining, experiences & facilities"
        text="Publish dining venues with menus, guest experiences, hotel facilities and outdoor spaces. Everything you save here appears on the public website."
        action={
          <button
            className="btn btn-primary"
            type="button"
            onClick={() => {
              reset();
              document.getElementById("service-form")?.scrollIntoView({ behavior: "smooth" });
            }}
          >
            <Plus size={16} /> Add listing
          </button>
        }
      />
      {error && <div className="notice error">{error}</div>}
      {message && <div className="notice">{message}</div>}

      <div className="two-col room-type-admin-layout">
        <form id="service-form" className="form-card" onSubmit={submit}>
          <div className="panel-heading">
            <div>
              <span className="eyebrow">{editingId ? "Edit" : "New"}</span>
              <h2>{editingId ? "Edit listing" : "Add a listing"}</h2>
            </div>
            {editingId && (
              <button type="button" className="btn btn-outline" onClick={reset}>
                <X size={15} /> Cancel
              </button>
            )}
          </div>
          <div className="form-grid">
            <label>
              Name
              <input name="name" value={form.name} onChange={change} required />
            </label>
            <label>
              Category
              <select name="category" value={form.category} onChange={change}>
                {CATEGORY_OPTIONS.map(([value, label]) => (
                  <option value={value} key={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="full">
              Short tagline
              <input
                name="subtitle"
                maxLength={160}
                value={form.subtitle}
                onChange={change}
                placeholder="e.g. All-day dining beside the garden"
              />
            </label>
            <label>
              Price
              <input name="price" type="number" min="0" step="0.01" value={form.price} onChange={change} required />
              <small className="field-help">Use 0 when the price is available on request.</small>
            </label>
            <label>
              Display order
              <input
                name="displayOrder"
                type="number"
                min="0"
                max="999"
                value={form.displayOrder}
                onChange={change}
              />
            </label>
            <label>
              Opening hours
              <input
                name="hours"
                maxLength={120}
                value={form.hours}
                onChange={change}
                placeholder="e.g. Daily, 9 am – 8 pm"
              />
            </label>
            <label>
              Location
              <input
                name="location"
                maxLength={120}
                value={form.location}
                onChange={change}
                placeholder="Where guests can find it"
              />
            </label>
            <div className="full">
              <MediaImageField
                label="Main image"
                title={form.name ? `${form.name} listing image` : "Hotel listing image"}
                category={form.category === "dining" ? "dining" : form.category === "experience" ? "experiences" : "gallery"}
                value={form.imageUrl}
                onChange={(imageUrl) => setForm((current) => ({ ...current, imageUrl }))}
              />
            </div>
            <label className="full">
              Description
              <textarea name="description" rows="4" value={form.description} onChange={change} />
            </label>
            <label className="full">
              Highlights
              <input
                name="notes"
                value={form.notes}
                onChange={change}
                placeholder="Seasonal menu, private dining, family friendly"
              />
              <small className="field-help">Separate highlights with commas.</small>
            </label>
            <div className="full">
              <label>
                <input name="isFeatured" type="checkbox" checked={form.isFeatured} onChange={change} />{" "}
                Feature in the public catalogue
              </label>
              <label>
                <input name="isAvailable" type="checkbox" checked={form.isAvailable} onChange={change} />{" "}
                Visible to guests
              </label>
            </div>
          </div>

          <section className="service-form-section">
            <div className="service-form-section-head">
              <div>
                <h3>Additional photographs</h3>
                <p>Optional images shown beneath the main listing photograph.</p>
              </div>
              <button type="button" className="btn btn-outline btn-sm" onClick={addGalleryImage}>
                <Plus size={14} /> Add image
              </button>
            </div>
            {form.gallery.length === 0 && (
              <p className="muted">No additional photographs added.</p>
            )}
            {form.gallery.map((value, index) => (
              <div className="service-gallery-field" key={`gallery-${index}`}>
                <MediaImageField
                  label={`Photograph ${index + 1}`}
                  title={form.name ? `${form.name} photograph ${index + 1}` : "Listing photograph"}
                  category={form.category === "dining" ? "dining" : form.category === "experience" ? "experiences" : "gallery"}
                  value={value}
                  onChange={(imageUrl) => updateGalleryImage(index, imageUrl)}
                />
                <button
                  type="button"
                  className="btn btn-outline danger-btn btn-sm"
                  onClick={() => removeGalleryImage(index)}
                >
                  <Trash2 size={14} /> Remove
                </button>
              </div>
            ))}
          </section>

          <section className="service-form-section">
            <div className="service-form-section-head">
              <div>
                <h3>Dining menu</h3>
                <p>Add menu sections and dishes so guests can read the menu on the Dining page.</p>
              </div>
              <button type="button" className="btn btn-outline btn-sm" onClick={addMenuSection}>
                <Plus size={14} /> Add section
              </button>
            </div>
            {form.menuSections.length === 0 && (
              <p className="muted">No menu sections added yet.</p>
            )}
            {form.menuSections.map((section, sectionIndex) => (
              <div className="service-menu-editor" key={`section-${sectionIndex}`}>
                <div className="service-menu-editor-head">
                  <label>
                    Section title
                    <input
                      value={section.title}
                      maxLength={80}
                      placeholder="e.g. Breakfast"
                      onChange={(event) => updateMenuSection(sectionIndex, { title: event.target.value })}
                    />
                  </label>
                  <button
                    type="button"
                    className="btn btn-outline danger-btn btn-sm"
                    onClick={() => removeMenuSection(sectionIndex)}
                  >
                    <Trash2 size={14} /> Remove section
                  </button>
                </div>
                {section.items.map((item, itemIndex) => (
                  <div className="service-menu-item-editor" key={`item-${sectionIndex}-${itemIndex}`}>
                    <label>
                      Dish
                      <input
                        value={item.name}
                        maxLength={120}
                        placeholder="Dish name"
                        onChange={(event) => updateMenuItem(sectionIndex, itemIndex, { name: event.target.value })}
                      />
                    </label>
                    <label>
                      Description
                      <input
                        value={item.description}
                        maxLength={240}
                        placeholder="Optional description"
                        onChange={(event) => updateMenuItem(sectionIndex, itemIndex, { description: event.target.value })}
                      />
                    </label>
                    <label>
                      Price
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={item.price}
                        placeholder="0"
                        onChange={(event) => updateMenuItem(sectionIndex, itemIndex, { price: event.target.value })}
                      />
                    </label>
                    <button
                      type="button"
                      className="btn btn-outline danger-btn btn-sm"
                      onClick={() => removeMenuItem(sectionIndex, itemIndex)}
                      aria-label="Remove dish"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => addMenuItem(sectionIndex)}
                >
                  <Plus size={14} /> Add dish
                </button>
              </div>
            ))}
          </section>

          <button className="btn btn-primary" disabled={saving}>
            {saving ? "Saving..." : editingId ? "Update listing" : "Publish listing"}
          </button>
        </form>

        <section className="room-type-list-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">Published catalogue</span>
              <h2>{services.length} listings</h2>
            </div>
          </div>
          <div className="service-admin-filters">
            {[["all", "All"], ...CATEGORY_OPTIONS].map(([value, label]) => (
              <button
                type="button"
                key={value}
                className={`btn btn-sm ${filter === value ? "btn-primary" : "btn-outline"}`}
                onClick={() => setFilter(value)}
              >
                {label}
              </button>
            ))}
          </div>
          {loading ? (
            <Loader />
          ) : !visibleServices.length ? (
            <EmptyState
              title={filter === "all" ? "No listings" : "Nothing in this category"}
              text={
                filter === "all"
                  ? "Create your first dining venue, experience or facility."
                  : "Add a listing in this category to see it here."
              }
            />
          ) : (
            <div className="service-catalog">
              {visibleServices.map((service) => (
                <article className="service-item" key={service._id}>
                  <div className="service-icon">
                    <Sparkles size={19} strokeWidth={1.5} />
                  </div>
                  <div>
                    <span className="eyebrow">{typeLabel(service.category)}</span>
                    <h3>{service.name}</h3>
                    <p>{service.subtitle || service.description || "No description provided."}</p>
                    <div className="table-actions">
                      <StatusBadge value={service.isAvailable ? "active" : "inactive"} />
                      {Array.isArray(service.menuSections) && service.menuSections.length > 0 && (
                        <StatusBadge value={`${service.menuSections.length} menu sections`} />
                      )}
                    </div>
                  </div>
                  <div className="service-action">
                    <strong>{money(service.price || 0)}</strong>
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => edit(service)}
                      title="Edit"
                      aria-label={`Edit ${service.name}`}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline danger-btn"
                      onClick={() => remove(service._id)}
                      title="Archive"
                      aria-label={`Archive ${service.name}`}
                    >
                      <Trash2 size={15} />
                    </button>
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

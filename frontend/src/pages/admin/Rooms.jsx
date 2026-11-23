import { toast } from "react-toastify";
import { useEffect, useRef, useState } from "react";
import { Archive, ImagePlus, Pencil, Plus, RotateCcw, X } from "lucide-react";
import { getRooms, createRoom, updateRoom, deleteRoom } from "../../services/roomService";
import { getAdminRoomTypes } from "../../services/roomTypeService";
import { Link } from "react-router-dom";
import PageHeader from "../../components/common/PageHeader";
import Loader from "../../components/common/Loader";
import DataTable from "../../components/common/DataTable";
import StatusBadge from "../../components/common/StatusBadge";
import { money } from "../../utils/helpers";

const notifyError = (value) => { if (value) toast.error(value, { toastId: `grandelle-error-${String(value).trim()}` }); };
const notifySuccess = (value) => { if (value) toast.success(value); };

const emptyForm = {
    roomNumber: "",
    roomType: "",
    floor: 1,
    pricePerNight: 0,
    status: "available",
    description: "",
    amenities: "",
};

export default function RoomsAdmin() {
    const [rows, setRows] = useState([]);
    const [roomTypes, setRoomTypes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [showForm, setShowForm] = useState(false);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState(emptyForm);
    const [roomImages, setRoomImages] = useState([]);
    const fileRef = useRef(null);

    const loadRooms = async () => {
        try {
            setLoading(true);
            const [response, typeResponse] = await Promise.all([getRooms(), getAdminRoomTypes()]);
            setRows(Array.isArray(response?.rooms) ? response.rooms : []);
            setRoomTypes(Array.isArray(typeResponse?.roomTypes) ? typeResponse.roomTypes : []);
        } catch (err) {
            setRows([]);
            notifyError( err.response?.data?.message || "Failed to load rooms.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { loadRooms(); }, []);

    const openCreate = () => {
        setEditing(null);
        const activeType = roomTypes.find((type) => type.isActive !== false);
        setForm({
            ...emptyForm,
            roomType: activeType?._id || "",
            pricePerNight: Number(activeType?.basePrice || 0),
            description: activeType?.description || "",
            amenities: (activeType?.amenities || []).join(", "),
        });
        setRoomImages([]);
        if (fileRef.current) fileRef.current.value = "";
        setShowForm(true);
    };

    const openEdit = (room) => {
        const type = typeof room.roomType === "object" ? room.roomType : null;
        setEditing(room);
        setForm({
            roomNumber: room.roomNumber || "",
            roomType: type?._id || room.roomType || "",
            floor: room.floor ?? 1,
            pricePerNight: room.pricePerNight ?? type?.basePrice ?? 0,
            status: room.status || "available",
            description: room.description || type?.description || "",
            amenities: (room.amenities || type?.amenities || []).join(", "),
        });
        setRoomImages((room.images || []).slice(0, 4).map((url) => ({ url, file: null, preview: url })));
        if (fileRef.current) fileRef.current.value = "";
        setShowForm(true);
    };

    const closeForm = () => {
        if (saving) return;
        setShowForm(false);
        setEditing(null);
        roomImages.forEach((item) => {
            if (item.preview?.startsWith("blob:")) URL.revokeObjectURL(item.preview);
        });
        setRoomImages([]);
        if (fileRef.current) fileRef.current.value = "";
    };

    const chooseImages = (fileList) => {
        const files = Array.from(fileList || []);
        if (!files.length) return;
        const availableSlots = Math.max(0, 4 - roomImages.length);
        if (!availableSlots) {
            notifyError("A room can have up to four images.");
            return;
        }
        if (files.length > availableSlots) notifyError(`You can add ${availableSlots} more image${availableSlots === 1 ? "" : "s"}.`);
        const accepted = files.slice(0, availableSlots).filter((file) => {
            if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
                notifyError(`${file.name}: only JPG, PNG or WEBP images are allowed.`);
                return false;
            }
            if (file.size > 5 * 1024 * 1024) {
                notifyError(`${file.name}: image must be 5 MB or smaller.`);
                return false;
            }
            return true;
        }).map((file) => ({ file, preview: URL.createObjectURL(file), url: "" }));
        setRoomImages((current) => [...current, ...accepted].slice(0, 4));
        if (fileRef.current) fileRef.current.value = "";
    };

    const removeRoomImage = (index) => {
        setRoomImages((current) => {
            const selected = current[index];
            if (selected?.preview?.startsWith("blob:")) URL.revokeObjectURL(selected.preview);
            return current.filter((_, itemIndex) => itemIndex !== index);
        });
    };

    const handleTypeChange = (name) => {
        const selected = roomTypes.find((item) => item._id === name && item.isActive !== false);
        setForm((current) => ({
            ...current,
            roomType: name,
            pricePerNight: selected ? Number(selected.basePrice || 0) : current.pricePerNight,
            description: selected ? (selected.description || "") : current.description,
            amenities: selected ? (Array.isArray(selected.amenities) ? selected.amenities.join(", ") : "") : current.amenities,
        }));
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (!form.roomNumber.trim()) return notifyError( "Room number is required.");

        const data = new FormData();
        Object.entries(form).forEach(([key, value]) => {
            if (key === "amenities") data.append(key, JSON.stringify(value.split(",").map((item) => item.trim()).filter(Boolean)));
            else if (value !== undefined && value !== null) data.append(key, value);
        });
        data.append("existingImages", JSON.stringify(roomImages.filter((item) => !item.file).map((item) => item.url)));
        roomImages.filter((item) => item.file).forEach((item) => data.append("images", item.file));

        try {
            setSaving(true);
            if (editing) await updateRoom(editing._id, data);
            else await createRoom(data);
            notifySuccess( editing ? "Room updated successfully." : "Room created successfully.");
            await loadRooms();
            setTimeout(closeForm, 450);
        } catch (err) {
            notifyError( err.response?.data?.error ? `${err.response?.data?.message || "Could not save room."} ${err.response.data.error}` : (err.response?.data?.message || "Could not save room."));
        } finally {
            setSaving(false);
        }
    };

    const handleArchive = async (roomId) => {
        if (!window.confirm("Archive this room? Historical reservations will be preserved.")) return;
        try {
            await deleteRoom(roomId);
            notifySuccess("Room archived. Historical reservations were preserved.");
            await loadRooms();
        } catch (err) {
            notifyError(err.response?.data?.message || "Failed to archive room.");
        }
    };

    const handleRestore = async (room) => {
        try {
            const data = new FormData();
            data.append("isActive", "true");
            await updateRoom(room._id, data);
            notifySuccess("Room restored to the inventory.");
            await loadRooms();
        } catch (err) {
            notifyError(err.response?.data?.message || "Failed to restore room.");
        }
    };

    return (
        <>
            <div className="rooms-admin-intro"><PageHeader eyebrow="Operations" title="Room inventory" text="Create, update and manage hotel rooms and their Cloudinary images." /></div>

            <div className="room-toolbar rooms-admin-toolbar">
                <div><strong>{rows.filter((room) => room.isActive !== false).length}</strong> active rooms · {rows.length} total records</div>
                <div className="room-toolbar-actions"><Link to="/dashboard/room-types" className="btn btn-outline">Manage categories</Link><button type="button" className="btn btn-primary" onClick={openCreate}><Plus size={16} /> Add room</button></div>
            </div>

            {loading ? <Loader /> : (
                <div className="rooms-admin-table-shell"><DataTable
                    rows={rows}
                    columns={[
                        { key: "roomNumber", label: "Room", render: (row) => row.roomNumber || "—" },
                        { key: "roomType", label: "Type", render: (row) => row.roomType?.name || row.roomType || "—" },
                        { key: "floor", label: "Floor", render: (row) => row.floor ?? "—" },
                        { key: "pricePerNight", label: "Rate", render: (row) => money(row.pricePerNight || 0) },
                        { key: "image", label: "Image", render: (row) => row.images?.[0] ? <img className="room-thumb" src={row.images[0]} alt={`Room ${row.roomNumber}`} /> : <span className="image-missing">No image</span> },
                        { key: "status", label: "Status", render: (row) => <StatusBadge value={row.isActive === false ? "archived" : row.status || "unknown"} /> },
                        { key: "actions", label: "Actions", render: (row) => <div className="table-actions"><button type="button" onClick={() => openEdit(row)} title="Edit"><Pencil size={14} /> Edit</button>{row.isActive === false ? <button type="button" onClick={() => handleRestore(row)} title="Restore"><RotateCcw size={14} /> Restore</button> : <button type="button" onClick={() => handleArchive(row._id)} title="Archive"><Archive size={14} /> Archive</button>}</div> },
                    ]}
                />
                </div>
            )}

            {showForm && (
                <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && closeForm()}>
                    <div className="modal room-form-modal">
                        <div className="modal-head"><div><span className="eyebrow">Room management</span><h3>{editing ? "Edit room" : "Add room"}</h3></div><button type="button" onClick={closeForm}><X /></button></div>
                        <form onSubmit={handleSubmit} className="room-form">
                            <div className="form-grid">
                                <label>Room number<input required value={form.roomNumber} onChange={(e) => setForm({ ...form, roomNumber: e.target.value })} placeholder="e.g. 106" /></label>
                                <label>Room category<select required value={form.roomType} onChange={(e) => handleTypeChange(e.target.value)} disabled={!roomTypes.length}><option value="">Choose a category</option>{roomTypes.map((type) => <option key={type._id} value={type._id} disabled={type.isActive === false && !editing}>{type.name}{type.isActive === false ? " (archived)" : ""}</option>)}</select>{!roomTypes.length && <small className="field-help">Create a category in <Link to="/dashboard/room-types">Room categories</Link> first.</small>}</label>
                                <label>Floor<input type="number" min="1" value={form.floor} onChange={(e) => setForm({ ...form, floor: Number(e.target.value) })} /></label>
                                <label>Category guest capacity<input readOnly value={roomTypes.find((type) => type._id === form.roomType)?.capacity ? `${roomTypes.find((type) => type._id === form.roomType).capacity} guests` : "Select a category"} /></label>
                                <label>Price / night<input type="number" min="0" value={form.pricePerNight} onChange={(e) => setForm({ ...form, pricePerNight: Number(e.target.value) })} /></label>
                                <label>Status<select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}><option value="available">Available</option><option value="cleaning">Cleaning</option><option value="maintenance">Maintenance</option><option value="reserved">Reserved</option><option value="occupied">Occupied</option></select></label>
                                <label className="full">Description<textarea rows="3" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Describe this room..." /></label>
                                <label className="full">Amenities<input value={form.amenities} onChange={(e) => setForm({ ...form, amenities: e.target.value })} placeholder="Wi-Fi, Breakfast, King bed" /><small className="field-help">Separate amenities with commas.</small></label>
                            </div>

                            <div className="image-upload-box room-images-upload-box">
                                <div><strong>Room photography</strong><p>Add up to four images. JPG, PNG or WEBP · maximum 5 MB each · stored securely in Cloudinary</p></div>
                                {roomImages.length > 0 && <div className="room-image-preview-grid">
                                    {roomImages.map((item, index) => <div className="room-image-preview-card" key={`${item.url || item.preview}-${index}`}>
                                        <img src={item.preview || item.url} alt={`Room preview ${index + 1}`} />
                                        <span>{index === 0 ? "Main image" : `Additional image ${index}`}</span>
                                        <button type="button" aria-label={`Remove image ${index + 1}`} onClick={() => removeRoomImage(index)}><X size={14} /></button>
                                    </div>)}
                                </div>}
                                <div className="room-image-upload-actions">
                                    <button type="button" className="image-picker" disabled={roomImages.length >= 4} onClick={() => fileRef.current?.click()}><ImagePlus size={20} /><span>{roomImages.length ? "Add more images" : "Choose room images"}</span></button>
                                    <small>{roomImages.length} of 4 images selected</small>
                                </div>
                                <input ref={fileRef} hidden type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(e) => chooseImages(e.target.files)} />
                            </div>

                            <div className="modal-actions"><button type="button" className="btn" onClick={closeForm}>Cancel</button><button disabled={saving || !roomTypes.some((type) => type.isActive !== false) || (form.roomType && roomTypes.some((type) => type._id === form.roomType && type.isActive === false))} className="btn btn-primary">{saving ? "Saving..." : editing ? "Update room" : "Create room"}</button></div>
                        </form>
                    </div>
                </div>
            )}
        </>
    );
}

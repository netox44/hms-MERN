import { toast } from "react-toastify";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Search, UserPlus } from "lucide-react";
import {
  createUser, getUsers, updateUser, deactivateUser, activateUser,
  deleteUser,
} from "../../services/userService";
import PageHeader from "../../components/common/PageHeader";
import Loader from "../../components/common/Loader";
import StatusBadge from "../../components/common/StatusBadge";
import Modal from "../../components/common/Modal";

const roleNames = { manager: "Hotel Manager", receptionist: "Reception Desk", housekeeping: "Housekeeping Staff", guest: "Guest" };
const emptyForm = { name: "", email: "", phone: "", role: "manager", password: "" };
const notifyError = (value) => { if (value) toast.error(value, { toastId: `grandelle-error-${String(value).trim()}` }); };
const statusOf = (user) => user.archivedAt ? "archived" : user.isActive ? "active" : "inactive";

export default function Users() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await getUsers();
      const users = Array.isArray(response) ? response : response?.users || response?.data?.users || response?.data || [];
      setRows(Array.isArray(users) ? users : []);
    } catch (err) {
      setRows([]);
      setError(err?.response?.data?.message || "Unable to load users. Please try again.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const visibleRows = useMemo(() => rows.filter((user) => {
    const matchesSearch = !search || `${user.name} ${user.email} ${user.phone || ""}`.toLowerCase().includes(search.toLowerCase());
    const matchesRole = !roleFilter || user.role === roleFilter;
    const status = statusOf(user);
    const matchesStatus = statusFilter === "all" || (statusFilter === "active" ? status === "active" : statusFilter === "inactive" ? status === "inactive" : status === "archived");
    return matchesSearch && matchesRole && matchesStatus;
  }), [rows, search, roleFilter, statusFilter]);

  const openCreate = () => {
    setError(""); setEditingUser(null); setForm(emptyForm); setModalOpen(true);
  };
  const openEdit = (user) => {
    setError(""); setEditingUser(user);
    setForm({ name: user.name || "", email: user.email || "", phone: user.phone || "", role: user.role || "guest", password: "" });
    setModalOpen(true);
  };
  const changeRole = (role) => setForm((current) => ({ ...current, role }));

  const submitAccount = async (event) => {
    event.preventDefault(); setError("");
    if (!editingUser && form.password.length < 10) { setError("Use a password with at least 10 characters."); return; }
    setSaving(true);
    try {
      const payload = { name: form.name.trim(), email: form.email.trim().toLowerCase(), phone: form.phone.trim(), role: form.role };
      if (editingUser) {
        await updateUser(editingUser._id, payload);
        toast.success("Account details updated.");
      } else {
        await createUser({ ...payload, password: form.password });
        toast.success(`${roleNames[form.role] || "Account"} created successfully.`);
      }
      setModalOpen(false); setEditingUser(null); setForm(emptyForm); await load();
    } catch (err) {
      setError(err?.response?.data?.message || "Unable to save this account. Check the details and try again.");
    } finally { setSaving(false); }
  };

  const toggleStatus = async (user) => {
    try {
      if (user.isActive && !user.archivedAt) await deactivateUser(user._id);
      else await activateUser(user._id);
      toast.success(user.isActive && !user.archivedAt ? "Account deactivated." : "Account restored and activated.");
      await load();
    } catch (err) { notifyError(err?.response?.data?.message || "Unable to update this account."); }
  };

  const archiveAccount = async (user) => {
    if (!window.confirm(`Archive ${user.name}'s account? They will lose access, but all reservations, invoices and activity history will be preserved.`)) return;
    try { await deleteUser(user._id); toast.success("Account archived. Historical records were preserved."); await load(); }
    catch (err) { notifyError(err?.response?.data?.message || "Unable to archive this account."); }
  };

  return (
    <>
      <PageHeader eyebrow="Administration" title="Users & Accounts" text="Create as many staff and guest accounts as your hotel needs. Manage role access and account status." action={<button type="button" className="btn btn-primary" onClick={openCreate}><UserPlus size={16} /> Create account</button>} />
      {error && !modalOpen && <div className="notice error" role="alert">{error}</div>}

      <section className="dashboard-panel">
        <div className="panel-heading"><div><span className="eyebrow">Account directory</span><h2>{visibleRows.length} accounts shown</h2></div><span className="muted">{rows.length} total</span></div>
        <div className="filters-row">
          <label className="search-field"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by name, email or phone" /></label>
          <label><span className="sr-only">Filter by role</span><select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)}><option value="">All roles</option><option value="admin">Admin</option><option value="manager">Manager</option><option value="receptionist">Receptionist</option><option value="housekeeping">Housekeeping</option><option value="guest">Guest</option></select></label>
          <label><span className="sr-only">Filter by account status</span><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="all">All accounts</option><option value="active">Active accounts</option><option value="inactive">Deactivated accounts</option><option value="archived">Archived accounts</option></select></label>
        </div>
        {loading ? <Loader /> : !visibleRows.length ? <p className="muted">No accounts match these filters.</p> : (
          <div className="table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Created</th><th>Actions</th></tr></thead><tbody>
            {visibleRows.map((user) => <tr key={user._id}>
              <td><strong>{user.name}</strong>{user.phone && <small className="table-subtext">{user.phone}</small>}</td>
              <td>{user.email}</td>
              <td><StatusBadge value={user.role} /></td>
              <td><StatusBadge value={statusOf(user)} /></td>
              <td>{user.createdAt ? new Date(user.createdAt).toLocaleDateString() : "—"}</td>
              <td><div className="table-actions">{user.role === "admin" ? <span className="muted">Protected account</span> : <>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => openEdit(user)}>Edit</button>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => toggleStatus(user)}>{user.isActive && !user.archivedAt ? "Deactivate" : "Activate"}</button>
                {!user.archivedAt && <button type="button" className="btn btn-outline btn-sm" onClick={() => archiveAccount(user)}>Archive</button>}
              </>}</div></td>
            </tr>)}
          </tbody></table></div>
        )}
      </section>

      <Modal open={modalOpen} title={editingUser ? "Edit account" : "Create an account"} onClose={() => !saving && setModalOpen(false)}>
        <form className="stack-form" onSubmit={submitAccount} noValidate>
          <label>Account type<select value={form.role} onChange={(event) => changeRole(event.target.value)} required><option value="manager">Manager</option><option value="receptionist">Receptionist</option><option value="housekeeping">Housekeeping</option><option value="guest">Guest</option></select></label>
          <label>Full name<input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} minLength={2} maxLength={50} autoComplete="name" required /></label>
          <label>Email address<input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} maxLength={254} autoComplete="email" required /><small>Each account needs a unique email. Add multiple people under the same role by using a separate email for each person.</small></label>
          <label>Phone number <span className="muted">(optional)</span><input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} maxLength={20} autoComplete="tel" /></label>
          {!editingUser && <label>Initial password<input type="password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} minLength={10} maxLength={128} autoComplete="new-password" required /><small>At least 10 characters. It is hashed by the backend and will not be shown again.</small></label>}
          {error && <div className="notice error" role="alert">{error}</div>}
          <div className="modal-actions"><button type="button" className="btn btn-outline" onClick={() => setModalOpen(false)} disabled={saving}>Cancel</button><button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Saving…" : editingUser ? "Save changes" : "Create account"}</button></div>
        </form>
      </Modal>
    </>
  );
}

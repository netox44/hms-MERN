import { toast } from "react-toastify";
import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import {
  getMyGuestProfile,
  updateMyGuestProfile,
  createGuestProfile,
} from "../../services/guestService";
import PageHeader from "../../components/common/PageHeader";
import Loader from "../../components/common/Loader";
export default function Profile() {
  const { user } = useAuth();
  const [form, setForm] = useState({
      address: "",
      nationality: "",
      identificationType: "",
      identificationNumber: "",
      dateOfBirth: "",
      preferences: { roomType: "", floorPreference: "", specialRequests: "" },
    }),
    [message, setMessageState] = useState(null),
    [loading, setLoading] = useState(true),
    [saving, setSaving] = useState(false);
  useEffect(() => {
    let active = true;
    getMyGuestProfile()
      .then((r) => {
        if (!active) return;
        const g = r.guest || r.data || r;
        if (g)
          setForm((current) => ({
            ...current,
            ...g,
            preferences: { ...current.preferences, ...g.preferences },
          }));
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  const save = async (e) => {
    e.preventDefault();
    setMessageState(null);
    setSaving(true);
    try {
      await updateMyGuestProfile(form);
      setMessageState({ text: "Profile saved successfully.", failed: false });
      toast.success("Profile saved successfully.");
    } catch {
      try {
        await createGuestProfile(form);
        setMessageState({ text: "Profile created successfully.", failed: false });
        toast.success("Profile created successfully.");
      } catch {
        setMessageState({ text: "Unable to save profile.", failed: true });
        toast.error("Unable to save profile.");
      }
    } finally {
      setSaving(false);
    }
  };
  if (loading)
    return (
      <>
        <PageHeader
          eyebrow="Guest portal"
          title="Your profile"
          text={`Account: ${user?.email || ""}`}
        />
        <Loader />
      </>
    );
  return (
    <>
      <PageHeader
        eyebrow="Guest portal"
        title="Your profile"
        text={`Account: ${user?.email || ""}`}
      />
      <form className="form-card" onSubmit={save}>
        <div className="form-grid">
          <label>
            Address
            <input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </label>
          <label>
            Nationality
            <input
              value={form.nationality}
              onChange={(e) =>
                setForm({ ...form, nationality: e.target.value })
              }
            />
          </label>
          <label>
            Date of birth
            <input
              type="date"
              value={form.dateOfBirth?.slice?.(0, 10) || ""}
              onChange={(e) =>
                setForm({ ...form, dateOfBirth: e.target.value })
              }
            />
          </label>
          <label>
            Identification type
            <select
              value={form.identificationType}
              onChange={(e) =>
                setForm({ ...form, identificationType: e.target.value })
              }
            >
              <option value="">Select</option>
              <option>CNIC</option>
              <option>Passport</option>
              <option>Driving License</option>
            </select>
          </label>
          <label>
            Identification number
            <input
              value={form.identificationNumber}
              onChange={(e) =>
                setForm({ ...form, identificationNumber: e.target.value })
              }
            />
          </label>
          <label>
            Preferred room type
            <input
              value={form.preferences.roomType}
              onChange={(e) =>
                setForm({
                  ...form,
                  preferences: {
                    ...form.preferences,
                    roomType: e.target.value,
                  },
                })
              }
            />
          </label>
          <label>
            Floor preference
            <input
              value={form.preferences.floorPreference}
              onChange={(e) =>
                setForm({
                  ...form,
                  preferences: {
                    ...form.preferences,
                    floorPreference: e.target.value,
                  },
                })
              }
            />
          </label>
          <label className="full">
            Special requests
            <textarea
              value={form.preferences.specialRequests}
              onChange={(e) =>
                setForm({
                  ...form,
                  preferences: {
                    ...form.preferences,
                    specialRequests: e.target.value,
                  },
                })
              }
            />
          </label>
        </div>
        {message && (
          <div className={message.failed ? "notice error" : "notice"}>
            {message.text}
          </div>
        )}
        <button className="btn btn-primary" type="submit" disabled={saving}>
          {saving ? "Saving…" : "Save profile"}
        </button>
      </form>
    </>
  );
}

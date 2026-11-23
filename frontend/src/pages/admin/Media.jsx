import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";
import { ImagePlus, Loader2, Trash2, UploadCloud, X } from "lucide-react";
import PageHeader from "../../components/common/PageHeader";
import Loader from "../../components/common/Loader";
import EmptyState from "../../components/common/EmptyState";
import { getMedia, uploadMedia, deleteMedia } from "../../services/mediaService";

const CATEGORIES = [
  ["gallery", "Gallery"],
  ["hotel", "The House"],
  ["rooms", "Rooms & Suites"],
  ["dining", "Dining"],
  ["gardens", "Gardens & Pool"],
  ["wellness", "Spa & Wellness"],
  ["experiences", "Experiences"],
];

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_FILES = 10;

export default function MediaLibrary() {
  const [media, setMedia] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState("");
  const [form, setForm] = useState({
    title: "",
    alt: "",
    category: "gallery",
  });
  const [files, setFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const inputRef = useRef(null);

  useEffect(() => {
    const next = files.map((file) => ({ file, url: URL.createObjectURL(file) }));
    setPreviews(next);
    return () => next.forEach((preview) => URL.revokeObjectURL(preview.url));
  }, [files]);

  const load = async () => {
    try {
      const data = await getMedia();
      setMedia(Array.isArray(data?.media) ? data.media : []);
    } catch (error) {
      toast.error(
        error?.response?.data?.message || "Unable to load the media library.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const counts = useMemo(() => {
    return media.reduce((map, item) => {
      map[item.category] = (map[item.category] || 0) + 1;
      return map;
    }, {});
  }, [media]);

  const pickFiles = (event) => {
    const selected = Array.from(event.target.files || []);
    if (!selected.length) return;

    const valid = [];
    for (const file of selected) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        toast.error(`${file.name} is not a JPG, PNG or WEBP image.`);
        continue;
      }
      if (file.size > MAX_BYTES) {
        toast.error(`${file.name} is larger than 5 MB.`);
        continue;
      }
      valid.push(file);
    }

    if (!valid.length) {
      event.target.value = "";
      return;
    }

    const next = [...files, ...valid].slice(0, MAX_FILES);
    if (files.length + valid.length > MAX_FILES) {
      toast.info(`You can upload up to ${MAX_FILES} images at a time.`);
    }
    setFiles(next);
    event.target.value = "";

    if (!form.title && next.length) {
      const clean = next[0].name
        .replace(/\.[a-z0-9]+$/i, "")
        .replace(/[-_]+/g, " ")
        .trim();
      setForm((current) => ({ ...current, title: clean.slice(0, 120) }));
    }
  };

  const removeFile = (index) => {
    setFiles((current) => current.filter((_, position) => position !== index));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!files.length) {
      toast.error("Choose at least one image to upload first.");
      return;
    }

    setUploading(true);
    try {
      const data = new FormData();
      files.forEach((file) => data.append("image", file));
      data.append("title", form.title.trim());
      data.append("alt", form.alt.trim() || form.title.trim());
      data.append("category", form.category);

      const response = await uploadMedia(data);
      const created = Array.isArray(response?.items)
        ? response.items
        : response?.media
          ? [response.media]
          : [];
      if (created.length) setMedia((items) => [...created, ...items]);
      toast.success(
        response?.message ||
          (created.length > 1 ? `${created.length} images uploaded.` : "Image uploaded."),
      );
      setForm({ title: "", alt: "", category: "gallery" });
      setFiles([]);
      if (inputRef.current) inputRef.current.value = "";
    } catch (error) {
      toast.error(
        error?.response?.data?.message || "The upload could not be completed.",
      );
    } finally {
      setUploading(false);
    }
  };

  const remove = async (item) => {
    if (!window.confirm(`Remove “${item.title}” from the gallery?`)) return;
    setDeleting(item._id);
    try {
      await deleteMedia(item._id);
      setMedia((items) => items.filter((entry) => entry._id !== item._id));
      toast.success("Image removed.");
    } catch (error) {
      toast.error(
        error?.response?.data?.message || "Unable to remove this image.",
      );
    } finally {
      setDeleting("");
    }
  };

  return (
    <div className="page-container media-library">
      <PageHeader
        eyebrow="Public website"
        title="Media Library"
        text="Choose a category and upload up to ten JPG, PNG or WEBP images at once. Images are stored in the shared library and can be used across the website."
      />

      <form className="media-upload-card" onSubmit={submit}>
        <div className="panel-heading">
          <div>
            <span className="eyebrow">New upload</span>
            <h2>Upload images</h2>
          </div>
          <span className="muted">JPG, PNG or WEBP · up to 5 MB each · {MAX_FILES} files</span>
        </div>

        <div className="media-upload-grid">
          <label>
            Title
            <input
              type="text"
              value={form.title}
              onChange={(event) =>
                setForm((current) => ({ ...current, title: event.target.value }))
              }
              maxLength={120}
              placeholder="The pool at first light"
            />
            <small className="field-help">
              Used for the first image. Multiple uploads are numbered automatically.
            </small>
          </label>
          <label>
            Category
            <select
              value={form.category}
              onChange={(event) =>
                setForm((current) => ({ ...current, category: event.target.value }))
              }
            >
              {CATEGORIES.map(([value, label]) => (
                <option value={value} key={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Images
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={pickFiles}
            />
            <small className="field-help">Select several files at once from your device.</small>
          </label>
          <label className="media-upload-full">
            Alt text
            <input
              type="text"
              value={form.alt}
              onChange={(event) =>
                setForm((current) => ({ ...current, alt: event.target.value }))
              }
              maxLength={180}
              placeholder="Describe the images for screen readers (optional)"
            />
          </label>
        </div>

        <div className="media-upload-actions">
          <div className="media-preview-stack">
            {previews.length ? (
              <div className="media-preview-row">
                {previews.map((preview, index) => (
                  <div className="media-preview-thumb" key={`${preview.file.name}-${index}`}>
                    <img src={preview.url} alt={`Selected upload preview ${index + 1}`} />
                    <button
                      type="button"
                      onClick={() => removeFile(index)}
                      aria-label={`Remove ${preview.file.name}`}
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <ImagePlus size={22} color="var(--muted)" />
            )}
            <small>
              {files.length
                ? `${files.length} image${files.length === 1 ? "" : "s"} selected`
                : "No files selected"}
            </small>
          </div>
          <button type="submit" className="btn btn-primary" disabled={uploading || !files.length}>
            {uploading ? <Loader2 size={16} className="spin" /> : <UploadCloud size={16} />}
            {uploading
              ? "Uploading…"
              : files.length > 1
                ? `Upload ${files.length} images`
                : "Upload image"}
          </button>
        </div>
      </form>

      <div className="panel-heading">
        <div>
          <span className="eyebrow">Shared image library</span>
          <h2>{media.length} image{media.length === 1 ? "" : "s"}</h2>
        </div>
        <div className="muted">
          {CATEGORIES.filter(([value]) => counts[value])
            .map(([value, label]) => `${label} ${counts[value]}`)
            .join(" · ") || "No uploads yet"}
        </div>
      </div>

      {loading ? (
        <Loader />
      ) : media.length === 0 ? (
        <EmptyState
          title="The library is empty"
          text="No images have been added to the shared library yet."
        />
      ) : (
        <div className="media-grid">
          {media.map((item) => (
            <article className="media-tile" key={item._id}>
              <img src={item.imageUrl} alt={item.alt || item.title} loading="lazy" />
              <div className="media-tile-body">
                <div>
                  <strong>{item.title}</strong>
                  <small>{item.category}</small>
                </div>
                <button
                  type="button"
                  className="media-delete"
                  aria-label={`Delete ${item.title}`}
                  onClick={() => remove(item)}
                  disabled={deleting === item._id}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

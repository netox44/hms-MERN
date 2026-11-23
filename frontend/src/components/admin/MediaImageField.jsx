import { useState } from "react";
import { ImagePlus, Loader2, UploadCloud } from "lucide-react";
import { toast } from "react-toastify";
import { uploadMedia } from "../../services/mediaService";

const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];


export default function MediaImageField({
  label = "Image",
  value = "",
  onChange,
  title = "Website image",
  category = "gallery",
  onUploaded,
  helperText = "",
  required = false,
}) {
  const [uploading, setUploading] = useState(false);

  const handleFile = async (event) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;

    if (!ACCEPTED_TYPES.includes(file.type)) {
      toast.error("Choose a JPG, PNG or WEBP image.");
      input.value = "";
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error("Choose an image smaller than 5 MB.");
      input.value = "";
      return;
    }

    const data = new FormData();
    data.append("image", file);
    data.append("title", String(title || file.name).trim().slice(0, 120) || "Website image");
    data.append("alt", String(title || file.name).trim().slice(0, 180) || "Website image");
    data.append("category", category);

    setUploading(true);
    try {
      const response = await uploadMedia(data);
      const created = response?.media;
      if (!created?.imageUrl) throw new Error("The upload completed without an image URL.");
      onChange?.(created.imageUrl);
      onUploaded?.(created);
      toast.success("Image uploaded and assigned to this position.");
    } catch (error) {
      toast.error(error?.response?.data?.message || error.message || "Image upload failed. Please try again.");
    } finally {
      setUploading(false);
      input.value = "";
    }
  };

  return (
    <div className="media-image-field">
      {value ? (
        <div className="media-image-field-preview">
          <img src={value} alt={`${label} preview`} loading="lazy" />
          <span>Current image preview</span>
        </div>
      ) : (
        <div className="media-image-field-empty">
          <ImagePlus size={19} aria-hidden="true" />
          <span>No image selected</span>
        </div>
      )}

      <label className="media-image-field-url">
        {label} URL
        <input
          type="url"
          required={required}
          value={value || ""}
          onChange={(event) => onChange?.(event.target.value)}
          placeholder="https://example.com/image.webp"
        />
      </label>

      <label className={`media-image-upload ${uploading ? "is-uploading" : ""}`}>
        <span>
          {uploading ? <Loader2 size={15} className="spin" /> : <UploadCloud size={15} />}
          {uploading ? "Uploading image…" : "Upload from device"}
        </span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleFile}
          disabled={uploading}
        />
      </label>
      {helperText ? <small className="media-image-field-help">{helperText}</small> : null}
    </div>
  );
}

// Admin: edits one home page hero (site-wide or one country's). Files go
// straight from the browser to Cloudinary (signed by
// /api/admin/cloudinary-signature); Save sends the result to /api/admin/hero.
import { useEffect, useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import { Film, ImageIcon, ImagePlus, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { optimizeImage } from "@/lib/images";

const MAX_VIDEO_MB = 100; // Cloudinary's per-video limit on the free plan
const MAX_IMAGE_MB = 10;
const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];

// Uploads one file to Cloudinary with a fresh signature; reports progress 0–100.
async function uploadDirect(file, resourceType, onProgress) {
  const { data: sig } = await axios.post("/api/admin/cloudinary-signature");
  const body = new FormData();
  body.append("file", file);
  body.append("api_key", sig.api_key);
  body.append("timestamp", String(sig.timestamp));
  body.append("folder", sig.folder);
  body.append("signature", sig.signature);
  const url = `https://api.cloudinary.com/v1_1/${sig.cloud_name}/${resourceType}/upload`;
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      let json = {};
      try {
        json = JSON.parse(xhr.responseText);
      } catch {
        // handled below
      }
      if (xhr.status >= 200 && xhr.status < 300 && json.secure_url) {
        resolve({ url: json.secure_url, public_id: json.public_id, duration: json.duration });
      } else {
        reject(new Error(json.error?.message || "The upload failed."));
      }
    };
    xhr.onerror = () => reject(new Error("The upload failed: check the connection."));
    xhr.send(body);
  });
}

// A still frame Cloudinary makes from the video (no file of its own).
const firstFrame = (video) =>
  video?.url ? { url: video.url.replace(/\.[a-z0-9]+(\?.*)?$/i, ".jpg").replace("/video/upload/", "/video/upload/so_0/"), public_id: "" } : null;

const MODES = [
  { value: "property_photo", label: "Newest listing photo", icon: ImageIcon },
  { value: "image", label: "Image", icon: ImagePlus },
  { value: "video", label: "Video", icon: Film },
];

const blank = (h) => ({
  mode: h?.mode || "property_photo",
  overlay_opacity: typeof h?.overlay_opacity === "number" ? h.overlay_opacity : 0.35,
  video: h?.video?.url ? { ...h.video } : null,
  image: h?.image?.url ? { ...h.image } : null,
  poster: h?.poster?.url ? { ...h.poster } : null,
});

function UploadButton({ id, label, accept, busy, progress, onFile }) {
  return (
    <label
      htmlFor={id}
      className={`inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium ${
        busy ? "cursor-wait opacity-70" : "cursor-pointer hover:bg-muted"
      }`}
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
      {busy ? `Uploading… ${progress}%` : label}
      <input
        id={id}
        type="file"
        accept={accept}
        className="sr-only"
        disabled={busy}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) onFile(f);
        }}
      />
    </label>
  );
}

export default function HeroEditor({ target, value, fallbackNote, onSaved }) {
  const [hero, setHero] = useState(() => blank(value));
  const [busy, setBusy] = useState(null); // "video" | "image" | "poster"
  const [progress, setProgress] = useState(0);
  const [saving, setSaving] = useState(false);
  const id = (f) => `hero-${target}-${f}`;

  useEffect(() => setHero(blank(value)), [value]);

  const upload = async (slot, file) => {
    const isVideo = slot === "video";
    const types = isVideo ? VIDEO_TYPES : IMAGE_TYPES;
    const maxMb = isVideo ? MAX_VIDEO_MB : MAX_IMAGE_MB;
    if (!types.includes(file.type)) {
      return toast.error(isVideo ? "Choose an MP4, WebM or MOV video." : "Choose a JPEG, PNG, WebP or AVIF image.");
    }
    if (file.size > maxMb * 1024 * 1024) return toast.error(`The file must be ${maxMb} MB or smaller.`);
    setBusy(slot);
    setProgress(0);
    try {
      const uploaded = await uploadDirect(file, isVideo ? "video" : "image", setProgress);
      setHero((h) => {
        const next = { ...h, [slot]: uploaded };
        // A new video gets its first frame as the poster unless one was uploaded.
        if (isVideo && (!h.poster || !h.poster.public_id)) next.poster = firstFrame(uploaded);
        return next;
      });
      toast.success("Uploaded. Save to put it on the site.");
    } catch (error) {
      toast.error(error.response?.data?.message || error.message);
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    setSaving(true);
    try {
      const { data } = await axios.put("/api/admin/hero", { target, hero });
      toast.success(data.message || "Saved.");
      onSaved?.();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not save the hero.");
    } finally {
      setSaving(false);
    }
  };

  const overlayPct = Math.round(hero.overlay_opacity * 100);

  return (
    <div className="space-y-4">
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Behind the search bar</legend>
        <div className="flex flex-wrap gap-2">
          {MODES.map(({ value: v, label, icon: Icon }) => (
            <label
              key={v}
              className={`flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium ${
                hero.mode === v ? "border-primary bg-primary/10 text-primary" : "hover:bg-muted"
              }`}
            >
              <input
                type="radio"
                name={id("mode")}
                value={v}
                checked={hero.mode === v}
                onChange={() => setHero((h) => ({ ...h, mode: v }))}
                className="sr-only"
              />
              <Icon className="h-4 w-4" /> {label}
            </label>
          ))}
        </div>
        {hero.mode === "property_photo" && fallbackNote && (
          <p className="mt-2 text-xs text-muted-foreground">{fallbackNote}</p>
        )}
      </fieldset>

      {hero.mode === "video" && (
        <div className="space-y-3">
          <div className="relative aspect-[16/9] overflow-hidden rounded-xl border bg-ink">
            {hero.video?.url ? (
              <video
                key={hero.video.url}
                src={hero.video.url}
                poster={hero.poster?.url ? optimizeImage(hero.poster.url, 1200) : undefined}
                muted
                loop
                playsInline
                controls
                preload="metadata"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center p-4 text-center text-sm text-white/70">
                No video yet. MP4 works best: 10–30 seconds, landscape, no sound needed (it plays muted).
              </div>
            )}
            <div className="pointer-events-none absolute inset-0 bg-black" style={{ opacity: hero.overlay_opacity }} />
          </div>
          <div className="flex flex-wrap gap-2">
            <UploadButton
              id={id("video")}
              label={hero.video?.url ? "Replace video" : "Upload video"}
              accept={VIDEO_TYPES.join(",")}
              busy={busy === "video"}
              progress={progress}
              onFile={(f) => upload("video", f)}
            />
            <UploadButton
              id={id("poster")}
              label={hero.poster?.public_id ? "Replace poster" : "Upload poster"}
              accept={IMAGE_TYPES.join(",")}
              busy={busy === "poster"}
              progress={progress}
              onFile={(f) => upload("poster", f)}
            />
            {hero.video?.url && hero.poster?.public_id && (
              <Button type="button" variant="outline" size="sm" className="h-auto py-2" onClick={() => setHero((h) => ({ ...h, poster: firstFrame(h.video) }))}>
                Use the first frame as poster
              </Button>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Up to {MAX_VIDEO_MB} MB. The poster shows while the video loads, and instead of it on slow connections, with
            data saver on, or when the visitor has asked for less motion. Without an uploaded poster, the video&apos;s first
            frame is used.
          </p>
        </div>
      )}

      {hero.mode === "image" && (
        <div className="space-y-3">
          <div className="relative aspect-[16/9] overflow-hidden rounded-xl border bg-muted">
            {hero.image?.url ? (
              // eslint-disable-next-line @next/next/no-img-element -- Cloudinary URL with its own resizing
              <img src={optimizeImage(hero.image.url, 1200)} alt="" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">No image yet.</div>
            )}
            <div className="pointer-events-none absolute inset-0 bg-black" style={{ opacity: hero.overlay_opacity }} />
          </div>
          <UploadButton
            id={id("image")}
            label={hero.image?.url ? "Replace image" : "Upload image"}
            accept={IMAGE_TYPES.join(",")}
            busy={busy === "image"}
            progress={progress}
            onFile={(f) => upload("image", f)}
          />
          <p className="text-xs text-muted-foreground">Wide landscape photo, up to {MAX_IMAGE_MB} MB.</p>
        </div>
      )}

      {hero.mode !== "property_photo" && (
        <div className="sm:max-w-sm">
          <div className="mb-1.5 flex items-baseline justify-between">
            <Label htmlFor={id("overlay")}>Darken for legibility</Label>
            <span className="text-xs tabular-nums text-muted-foreground">{overlayPct}%</span>
          </div>
          <input
            id={id("overlay")}
            type="range"
            min={0}
            max={0.9}
            step={0.05}
            value={hero.overlay_opacity}
            onChange={(e) => setHero((h) => ({ ...h, overlay_opacity: Number(e.target.value) }))}
            className="w-full accent-primary"
          />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-3">
        {(hero.video || hero.image) && hero.mode === "property_photo" && (
          <span className="text-xs text-muted-foreground">The uploaded files stay saved; switch back any time.</span>
        )}
        <Button type="button" onClick={save} disabled={saving || Boolean(busy)}>
          {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Save hero
        </Button>
      </div>
    </div>
  );
}

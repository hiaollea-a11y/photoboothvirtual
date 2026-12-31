"use client";
import { useState } from "react";
import { Check, Palette, Type, Image as ImageIcon } from "lucide-react";
import "@/app/frame-templates.css";

type FrameTemplate = "classic" | "editorial" | "botanical" | "burgundy" | "mono" | "love-1" | "love-2" | "love-3";
type EventRecord = { id: string; couple_names: string; event_date: string | null; welcome_title: string | null; welcome_message: string | null; settings: Record<string, unknown>; package_key: string | null };

const frameTemplates: Array<{ id: FrameTemplate; name: string; description: string }> = [
  { id: "classic", name: "Classic Film", description: "Nuansa photobooth klasik dengan sentuhan film." },
  { id: "editorial", name: "Soft Editorial", description: "Tampilan clean, ivory, dan elegan." },
  { id: "botanical", name: "Botanical Garden", description: "Warna sage dengan detail natural." },
  { id: "burgundy", name: "Burgundy Romance", description: "Warna burgundy untuk kesan romantis." },
  { id: "mono", name: "Modern Monochrome", description: "Hitam-putih minimalis dan timeless." },
  { id: "love-1", name: "Love Always · 1 Photo", description: "Artwork Maroon floral original, satu foto portrait." },
  { id: "love-2", name: "Love Always · 2 Photos", description: "Artwork Maroon floral original, dua foto vertikal." },
  { id: "love-3", name: "Love Always · 3 Photos", description: "Artwork Maroon floral original, tiga foto dalam satu strip." },
];

export function EventSettingsForm({ event }: { event: EventRecord }) {
  const [names, setNames] = useState(event.couple_names);
  const [date, setDate] = useState(event.event_date || "");
  const [title, setTitle] = useState(event.welcome_title || "Be part of our story.");
  const [message, setMessage] = useState(event.welcome_message || "We are so happy you are here. Capture a moment and become part of our memories.");
  const [allowVoice, setAllowVoice] = useState(event.package_key !== "bronze" && Boolean(event.settings.allow_voice_message));
  const [allowDownload, setAllowDownload] = useState(event.settings.allow_guest_download !== false);
  const [frameTemplate, setFrameTemplate] = useState<FrameTemplate>(
    frameTemplates.some((item) => item.id === event.settings.frame_template)
      ? event.settings.frame_template as FrameTemplate
      : "classic"
  );
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function save() {
    setBusy(true); setNotice(""); setError("");
    try {
      const response = await fetch(`/api/events/${event.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          couple_names: names, event_date: date || null, welcome_title: title || null, welcome_message: message || null,
          settings: {
            allow_camera: true,
            allow_voice_message: allowVoice,
            allow_guest_download: allowDownload,
            max_photos_per_submission: 1,
            max_voice_duration_seconds: 60,
            gallery_visibility: "private",
            frame_template: frameTemplate,
          },
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Pengaturan gagal disimpan.");
      setNotice("Pengaturan event berhasil disimpan.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally { setBusy(false); }
  }

  return <div className="settings-layout">
    <section className="panel settings-panel">
      <p className="eyebrow">EVENT IDENTITY</p><h2>Personalise your event.</h2>
      <p className="muted">Perubahan akan langsung tersimpan ke pengaturan event.</p>
      <label>Couple names</label><input value={names} onChange={e => setNames(e.target.value)} maxLength={100}/>
      <label>Event date</label><input type="date" value={date} onChange={e => setDate(e.target.value)}/>
      <label>Welcome title</label><input value={title} onChange={e => setTitle(e.target.value)} maxLength={100}/>
      <label>Welcome message</label><textarea value={message} onChange={e => setMessage(e.target.value)} maxLength={500}/>
      <div className="setting-section">
        <div className="setting-title"><Palette size={17}/> Guest experience</div>
        <label className="setting-toggle"><input type="checkbox" checked={allowVoice} disabled={event.package_key === "bronze"} onChange={e => setAllowVoice(e.target.checked)}/> Allow voice messages {event.package_key === "bronze" ? "(Silver/Gold only)" : ""}</label>
        <label className="setting-toggle"><input type="checkbox" checked={allowDownload} onChange={e => setAllowDownload(e.target.checked)}/> Allow guest photo download</label>
      </div>
      <div className="setting-section">
        <div className="setting-title"><Type size={17}/> Privacy</div>
        <div className="template-choice"><strong>Private gallery</strong><span>Only authorised workspace members can view submitted media.</span><b>Always on</b></div>
      </div>
      <div className="setting-section frame-template-section">
        <div className="setting-title"><ImageIcon size={17}/> Choose your photo frame</div>
        <p className="frame-template-help">Pilih satu template untuk event ini. Setiap tamu akan mengambil 3 foto, lalu sistem menyusunnya otomatis ke dalam satu frame.</p>
        <div className="frame-template-grid">
          {frameTemplates.map((template) => <button
            type="button"
            key={template.id}
            className={`frame-template-option ${frameTemplate === template.id ? "is-selected" : ""}`}
            onClick={() => setFrameTemplate(template.id)}
            aria-pressed={frameTemplate === template.id}
          >
            <span className={`frame-template-preview frame-${template.id}`}>
              <i/><i/><i/>
              <b>{template.id.startsWith("love-") ? "Love Always" : (names || "A & B")}</b>
            </span>
            <span className="frame-template-option-copy"><strong>{template.name}</strong><small>{template.description}</small></span>
            {frameTemplate === template.id && <Check className="frame-template-check" size={16}/>}
          </button>)}
        </div>
      </div>
      {error && <p className="error-text">{error}</p>}
      {notice && <p className="success-text"><Check size={14}/> {notice}</p>}
      <button className="button button-dark" onClick={save} disabled={busy || !names.trim()}>{busy ? "Saving…" : "Save changes"}</button>
    </section>
    <aside className="settings-preview"><p className="eyebrow">LIVE PREVIEW</p><div className="preview-paper"><span className="preview-kicker">A SPECIAL DAY TO REMEMBER</span><h2>{names.split("&").map((part, index) => <span key={index}>{part.trim()}{index === 0 && names.includes("&") ? <><br/><i>&</i></> : null}</span>)}</h2><div className="preview-rule"/><p>{date ? new Intl.DateTimeFormat("id-ID", { dateStyle: "long" }).format(new Date(`${date}T12:00:00`)).toUpperCase() : "YOUR WEDDING DATE"}</p><small>{title.toUpperCase()}</small></div></aside>
  </div>;
}

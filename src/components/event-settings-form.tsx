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

export function EventSettingsForm({ event, customArtworkEnabled = false }: { event: EventRecord; customArtworkEnabled?: boolean }) {
  const [names, setNames] = useState(event.couple_names);
  const [date, setDate] = useState(event.event_date || "");
  const [title, setTitle] = useState(event.welcome_title || "Be part of our story.");
  const [message, setMessage] = useState(event.welcome_message || "We are so happy you are here. Capture a moment and become part of our memories.");
  const [allowVoice, setAllowVoice] = useState(event.package_key !== "bronze" && Boolean(event.settings.allow_voice_message));
  const [allowDownload, setAllowDownload] = useState(event.settings.allow_guest_download !== false);
  const [weddingTheme, setWeddingTheme] = useState<"classic"|"editorial"|"botanical"|"burgundy"|"mono">(
    ["classic","editorial","botanical","burgundy","mono"].includes(String(event.settings.wedding_theme)) ? event.settings.wedding_theme as "classic"|"editorial"|"botanical"|"burgundy"|"mono" : "classic"
  );
  const [frameTemplate, setFrameTemplate] = useState<FrameTemplate>(
    frameTemplates.some((item) => item.id === event.settings.frame_template)
      ? event.settings.frame_template as FrameTemplate
      : "classic"
  );
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState<string | null>(null);
  const [artworkNotice, setArtworkNotice] = useState("");
  const [couplePhoto, setCouplePhoto] = useState<string>(String((event.settings.couple_profile as any)?.photo_url || ""));
  const [couplePhotoPosition, setCouplePhotoPosition] = useState<string>(String((event.settings.couple_profile as any)?.photo_position || "center"));
  const [couplePhotoUploading, setCouplePhotoUploading] = useState(false);
  const [artworks, setArtworks] = useState<Record<string, any>>((event.settings.custom_artworks as Record<string, any>) || {});
  const [editLayout, setEditLayout] = useState<"one"|"two"|"three">("one");
  const [slot, setSlot] = useState({x:270,y:650,w:540,h:585});
  const [textY, setTextY] = useState(1610);

  async function uploadArtwork(layout: "one" | "two" | "three", file?: File) {
    if (!file) return;
    setUploading(layout); setArtworkNotice(""); setError("");
    try {
      const form = new FormData(); form.append("layout", layout); form.append("artwork", file);
      const response = await fetch(`/api/events/${event.id}/artwork`, { method: "POST", body: form });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Artwork gagal diunggah.");
      setArtworks(current => ({ ...current, [layout]: result.artwork }));
      setArtworkNotice(`Artwork ${layout === "one" ? "1 foto" : layout === "two" ? "2 foto" : "3 foto"} berhasil diunggah.`);
    } catch (err) { setError(err instanceof Error ? err.message : "Upload gagal."); }
    finally { setUploading(null); }
  }

  async function uploadCouplePhoto(file?: File) {
    if (!file) return;
    if (!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size > 8 * 1024 * 1024) { setError("Gunakan JPG, PNG, atau WebP maksimal 8 MB."); return; }
    setCouplePhotoUploading(true); setError(""); setArtworkNotice("");
    try {
      const form = new FormData(); form.append("photo", file); form.append("photoPosition", couplePhotoPosition);
      const response = await fetch(`/api/events/${event.id}/couple-profile`, { method:"POST", body:form });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Foto pasangan gagal diunggah.");
      setCouplePhoto(result.photo_url); setArtworkNotice("Foto pasangan berhasil diperbarui.");
    } catch (err) { setError(err instanceof Error ? err.message : "Upload foto gagal."); }
    finally { setCouplePhotoUploading(false); }
  }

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
            wedding_theme: weddingTheme,
            frame_template: frameTemplate,
            couple_profile: { photo_url: couplePhoto || null, photo_position: couplePhotoPosition },
            custom_artworks: artworks,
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
      <div className="setting-section couple-profile-section">
        <div className="setting-title"><ImageIcon size={17}/> Couple profile</div>
        <p className="frame-template-help">Foto ini tampil setelah tamu membuka undangan. Admin maupun pasangan dapat mengunggah atau menggantinya dari dashboard event.</p>
        {couplePhoto && <img className="couple-profile-upload-preview" src={couplePhoto} alt="Foto pasangan"/>}
        <label className="button button-outline couple-photo-upload">{couplePhotoUploading ? "Mengunggah…" : couplePhoto ? "Ganti foto pasangan" : "Upload foto pasangan"}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={couplePhotoUploading} hidden onChange={e=>{void uploadCouplePhoto(e.target.files?.[0]);e.currentTarget.value="";}}/></label>
        <label>Posisi foto</label><select value={couplePhotoPosition} onChange={e=>setCouplePhotoPosition(e.target.value)}><option value="center">Tengah</option><option value="top">Atas</option><option value="bottom">Bawah</option></select>
      </div>
      <div className="setting-section">
        <div className="setting-title"><Palette size={17}/> Guest experience</div>
        <label className="setting-toggle"><input type="checkbox" checked={allowVoice} disabled={event.package_key === "bronze"} onChange={e => setAllowVoice(e.target.checked)}/> Allow voice messages {event.package_key === "bronze" ? "(Silver/Gold only)" : ""}</label>
        <label className="setting-toggle"><input type="checkbox" checked={allowDownload} onChange={e => setAllowDownload(e.target.checked)}/> Allow guest photo download</label>
      </div>
      <div className="setting-section">
        <div className="setting-title"><Type size={17}/> Privacy</div>
        <div className="template-choice"><strong>Private gallery</strong><span>Only authorised workspace members can view submitted media.</span><b>Always on</b></div>
      </div>
      <div className="setting-section wedding-theme-section">
        <div className="setting-title"><Palette size={17}/> Wedding website theme</div>
        <p className="frame-template-help">Tema ini mengatur tampilan seluruh perjalanan tamu. Pilihan frame foto tetap terpisah dan artwork tidak akan diubah.</p>
        <div className="frame-template-grid">
          {frameTemplates.filter(item => ["classic","editorial","botanical","burgundy","mono"].includes(item.id)).map(template => <button type="button" key={template.id} className={`frame-template-option frame-${template.id} ${weddingTheme===template.id?"is-selected":""}`} onClick={()=>setWeddingTheme(template.id as typeof weddingTheme)} aria-pressed={weddingTheme===template.id}>
            <span className={`frame-template-preview frame-${template.id}`}><i/><i/><i/><b>{names || "A & B"}</b></span>
            <span className="frame-template-option-copy"><strong>{template.name}</strong><small>{template.description}</small></span>
            {weddingTheme===template.id && <Check className="frame-template-check" size={16}/>}
          </button>)}
        </div>
      </div>
      <div className="setting-section frame-template-section">
        <div className="setting-title"><ImageIcon size={17}/> Choose your photo frame</div>
        <p className="frame-template-help">Pilih desain frame untuk event ini. Tamu dapat memilih susunan 1, 2, atau 3 foto sebelum mengambil gambar.</p>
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
      <div className="setting-section custom-artwork-section">
        <div className="setting-title"><ImageIcon size={17}/> Custom Artwork Studio</div>
        {customArtworkEnabled ? <>
          <p className="frame-template-help">Upload artwork PNG, JPG, atau WebP maksimal 8 MB. Artwork disimpan khusus untuk event ini.</p>
          <div className="custom-artwork-upload-grid">
            {([{ id: "one", label: "Artwork 1 foto" }, { id: "two", label: "Artwork 2 foto" }, { id: "three", label: "Artwork 3 foto" }] as const).map(item => <div className="custom-artwork-upload" key={item.id}>
              <strong>{item.label}</strong>
              {artworks[item.id]?.url && <img src={artworks[item.id].url} alt={item.label}/>}
              <label className="button button-outline">
                {uploading === item.id ? "Mengunggah…" : artworks[item.id] ? "Ganti artwork" : "Upload artwork"}
                <input type="file" accept="image/png,image/jpeg,image/webp" disabled={uploading !== null} onChange={e => { void uploadArtwork(item.id, e.target.files?.[0]); e.currentTarget.value = ""; }} hidden/>
              </label>
            </div>)}
          </div>
          {artworkNotice && <p className="success-text">{artworkNotice}</p>}
          <div className="artwork-calibrator">
            <label>Layout yang diedit</label>
            <select value={editLayout} onChange={e => { const v=e.target.value as "one"|"two"|"three"; setEditLayout(v); setSlot(v==="one"?{x:270,y:650,w:540,h:585}:v==="two"?{x:300,y:414,w:480,h:482}:{x:290,y:356,w:500,h:334}); }}>
              <option value="one">1 foto</option><option value="two">2 foto (atur slot pertama)</option><option value="three">3 foto (atur slot pertama)</option>
            </select>
            <div className="artwork-calibrator-preview" style={{backgroundImage:artworks[editLayout]?.url? 'url('+artworks[editLayout].url+')':undefined}}>
              <div style={{left:(slot.x/1080*100)+'%',top:(slot.y/1920*100)+'%',width:(slot.w/1080*100)+'%',height:(slot.h/1920*100)+'%'}}/>
              <span style={{top:(textY/1920*100)+'%'}}>Nama Pengantin · Tanggal</span>
            </div>
            <div className="artwork-calibrator-fields">
              {(["x","y","w","h"] as const).map(k=><label key={k}>{k.toUpperCase()}<input type="number" value={slot[k]} onChange={e=>setSlot(v=>({...v,[k]:Number(e.target.value)}))}/></label>)}
              <label>Posisi nama (Y)<input type="number" value={textY} onChange={e=>setTextY(Number(e.target.value))}/></label>
            </div>
            <button type="button" className="button button-outline" onClick={async()=>{const next={...artworks,[editLayout]:{...artworks[editLayout],slot,text_y:textY}};setArtworks(next);const res=await fetch('/api/events/'+event.id+'/artwork/config',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({layout:editLayout,slot,textY})});if(!res.ok)setError('Konfigurasi artwork gagal disimpan.');else setArtworkNotice('Posisi artwork berhasil disimpan.');}}>Simpan posisi layout</button>
          </div>

        </> : <div className="template-choice"><strong>Custom Artwork terkunci</strong><span>Fitur ini terbuka setelah add-on Custom Desain Frame dibeli dan pembayaran diverifikasi admin.</span><b>Add-on required</b></div>}
      </div>
      {error && <p className="error-text">{error}</p>}
      {notice && <p className="success-text"><Check size={14}/> {notice}</p>}
      <button className="button button-dark" onClick={save} disabled={busy || !names.trim()}>{busy ? "Saving…" : "Save changes"}</button>
    </section>
    <aside className="settings-preview"><p className="eyebrow">LIVE PREVIEW</p><div className="preview-paper"><span className="preview-kicker">A SPECIAL DAY TO REMEMBER</span><h2>{names.split("&").map((part, index) => <span key={index}>{part.trim()}{index === 0 && names.includes("&") ? <><br/><i>&</i></> : null}</span>)}</h2><div className="preview-rule"/><p>{date ? new Intl.DateTimeFormat("id-ID", { dateStyle: "long" }).format(new Date(`${date}T12:00:00`)).toUpperCase() : "YOUR WEDDING DATE"}</p><small>{title.toUpperCase()}</small></div></aside>
  </div>;
}

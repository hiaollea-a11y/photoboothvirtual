
"use client";

import { useEffect, useRef, useState } from "react";
import "@/app/frame-templates.css";
import {
  Camera,
  ChevronRight,
  Download,
  Heart,
  Mic,
  Printer,
  Check,
  RefreshCw,
  Square,
  Upload,
} from "lucide-react";

const FRAME_STYLES = {
  classic: { background: "#f4eee5", paper: "#fffdf8", ink: "#453a34", accent: "#9b765b", border: "#d7c5b2", title: "THE PHOTOBOOTH EDITION" },
  editorial: { background: "#f7f4ef", paper: "#fffefa", ink: "#302b2a", accent: "#9a806b", border: "#e3d9ce", title: "A DAY TO REMEMBER" },
  botanical: { background: "#e9eee6", paper: "#f8faf5", ink: "#34483c", accent: "#718a72", border: "#b9c9b7", title: "GARDEN MEMORIES" },
  burgundy: { background: "#542d37", paper: "#713d49", ink: "#fff7ef", accent: "#e4c9a7", border: "#b88d7e", title: "FOREVER & ALWAYS" },
  mono: { background: "#eeeeeb", paper: "#ffffff", ink: "#202020", accent: "#555555", border: "#bdbdb8", title: "THE WEDDING ARCHIVE" },
} as const;

type LayoutDefinition = {
  label: string; format: "strip" | "landscape" | "portrait";
  width: number; height: number; captureCount: number;
  positions: { x: number; y: number; w: number; h: number; photoIndex: number }[];
};
const PHOTO_LAYOUTS: Record<string, LayoutDefinition> = {
  // Layouts follow the supplied Maroon / Rose Gold wedding frame.
  P: { label: "Portrait · single photo", format: "portrait", width: 1200, height: 1800, captureCount: 1, positions: [
    {x:285,y:500,w:630,h:700,photoIndex:0},
  ]},
  K: { label: "Wedding frame · two photos", format: "portrait", width: 1200, height: 1800, captureCount: 2, positions: [
    {x:285,y:455,w:630,h:340,photoIndex:0},{x:285,y:820,w:630,h:340,photoIndex:1},
  ]},
  A: { label: "Wedding frame · three photos", format: "portrait", width: 1200, height: 1800, captureCount: 3, positions: [
    {x:285,y:420,w:630,h:225,photoIndex:0},
    {x:285,y:660,w:630,h:225,photoIndex:1},
    {x:285,y:900,w:630,h:225,photoIndex:2},
  ]},
  "love-1": { label: "Love Always · single portrait", format: "portrait", width: 1080, height: 1920, captureCount: 1, positions: [{x:270,y:650,w:540,h:585,photoIndex:0}] },
  "love-2": { label: "Love Always · two photos", format: "portrait", width: 1080, height: 1920, captureCount: 2, positions: [{x:300,y:414,w:480,h:482,photoIndex:0},{x:300,y:916,w:480,h:484,photoIndex:1}] },
  "love-3": { label: "Love Always · three photos", format: "portrait", width: 1080, height: 1920, captureCount: 3, positions: [{x:290,y:356,w:500,h:334,photoIndex:0},{x:290,y:737,w:500,h:333,photoIndex:1},{x:290,y:1117,w:500,h:333,photoIndex:2}] },
};

type PhotoAdjustment = { scale: number; x: number; y: number };

function PhotoAdjuster({
  source, index, filter, aspectRatio, value, onChange,
}: {
  source: string; index: number; filter: "original" | "mono" | "warm";
  aspectRatio: string; value: PhotoAdjustment; onChange: (next: PhotoAdjustment) => void;
}) {
  const pointers = useRef<Map<number, { x: number; y: number }>>(new Map());
  const gesture = useRef<{ x: number; y: number; distance: number; scale: number; offsetX: number; offsetY: number } | null>(null);
  const distance = (a: {x:number;y:number}, b: {x:number;y:number}) => Math.hypot(a.x-b.x,a.y-b.y);
  const midpoint = (a: {x:number;y:number}, b: {x:number;y:number}) => ({x:(a.x+b.x)/2,y:(a.y+b.y)/2});

  return (
    <div className="photo-adjust-card">
      <div
        className="photo-adjust-viewport"
        style={{ aspectRatio }}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          pointers.current.set(event.pointerId, {x:event.clientX,y:event.clientY});
          const pts = Array.from(pointers.current.values());
          const mid = pts.length > 1 ? midpoint(pts[0],pts[1]) : pts[0];
          gesture.current = {x:mid.x,y:mid.y,distance:pts.length>1?distance(pts[0],pts[1]):0,scale:value.scale,offsetX:value.x,offsetY:value.y};
        }}
        onPointerMove={(event) => {
          if (!pointers.current.has(event.pointerId)) return;
          pointers.current.set(event.pointerId,{x:event.clientX,y:event.clientY});
          const pts = Array.from(pointers.current.values());
          const start = gesture.current;
          if (!start || !pts.length) return;
          const mid = pts.length>1?midpoint(pts[0],pts[1]):pts[0];
          const zoom = pts.length>1 && start.distance>0 ? distance(pts[0],pts[1])/start.distance : 1;
          onChange({
            scale:Math.max(1,Math.min(3,start.scale*zoom)),
            x:Math.max(-100,Math.min(100,start.offsetX+(mid.x-start.x)/Math.max(1,event.currentTarget.clientWidth)*100)),
            y:Math.max(-100,Math.min(100,start.offsetY+(mid.y-start.y)/Math.max(1,event.currentTarget.clientHeight)*100)),
          });
        }}
        onPointerUp={(event) => {
          pointers.current.delete(event.pointerId);
          const pts=Array.from(pointers.current.values());
          if (pts.length) {
            const mid=pts.length>1?midpoint(pts[0],pts[1]):pts[0];
            gesture.current={x:mid.x,y:mid.y,distance:pts.length>1?distance(pts[0],pts[1]):0,scale:value.scale,offsetX:value.x,offsetY:value.y};
          } else gesture.current=null;
        }}
        onPointerCancel={(event) => { pointers.current.delete(event.pointerId); gesture.current=null; }}
      >
        <img
          src={source}
          alt={`Adjust photo ${index+1}`}
          className={`photo-adjust-image filter-${filter}`}
          draggable={false}
          style={{transform:`translate(${value.x}%, ${value.y}%) scale(${value.scale})`}}
        />
      </div>
      <div className="photo-adjust-footer"><span>PHOTO {String(index+1).padStart(2,"0")}</span></div>
    </div>
  );
}

async function composePhotoFrame(
  photoSources: string[],
  coupleNames: string,
  dateLabel: string,
  template: keyof typeof FRAME_STYLES,
  layoutId: string,
  photoFilter: "original" | "mono" | "warm",
  adjustments: PhotoAdjustment[]
): Promise<string> {
  // Custom artwork is the top layer: photos are painted into its openings first,
  // then the original 1080x1920 PNG is drawn unchanged over them.
  const customFrames: Record<string, { src: string; slots: { x: number; y: number; w: number; h: number }[] }> = {
    "love-1": { src: "/frames/custom/love-always-1-photo.png", slots: [{ x: 270, y: 650, w: 540, h: 585 }] },
    "love-2": { src: "/frames/custom/love-always-2-photo.png", slots: [{ x: 300, y: 414, w: 480, h: 482 }, { x: 300, y: 916, w: 480, h: 484 }] },
    "love-3": { src: "/frames/custom/love-always-3-photo.png", slots: [{ x: 290, y: 356, w: 500, h: 334 }, { x: 290, y: 737, w: 500, h: 333 }, { x: 290, y: 1117, w: 500, h: 333 }] },
  };
  const custom = customFrames[layoutId];
  const images = await Promise.all(photoSources.map((source) => new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = source;
  })));
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");

  if (custom) {
    canvas.width = 1080;
    canvas.height = 1920;
    const artwork = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = custom.src;
    });
    // Draw the complete artwork first, then place each guest photo over
    // only its calibrated photo opening. This also works with opaque PNG artwork.
    ctx.drawImage(artwork, 0, 0, 1080, 1920);
    custom.slots.forEach((slot, index) => {
      const source = images[index];
      if (!source) return;
      const cover = Math.max(slot.w/source.width,slot.h/source.height);
      const adjustment = adjustments[index] || {scale:1,x:0,y:0};
      const drawW = source.width*cover*adjustment.scale;
      const drawH = source.height*cover*adjustment.scale;
      const drawX = slot.x+(slot.w-drawW)/2+(adjustment.x/100)*slot.w;
      const drawY = slot.y+(slot.h-drawH)/2+(adjustment.y/100)*slot.h;
      ctx.save();
      ctx.beginPath();
      ctx.rect(slot.x, slot.y, slot.w, slot.h);
      ctx.clip();
      ctx.filter = photoFilter === "mono" ? "grayscale(1)" : photoFilter === "warm" ? "sepia(.22) saturate(1.12) contrast(1.03)" : "none";
      ctx.drawImage(source,drawX,drawY,drawW,drawH);
      ctx.restore();
    });
    ctx.filter = "none";

    // The newly uploaded artwork is the clean master. Keep every pixel of it intact;
    // only draw the event-specific names and date in its reserved footer area.
    // Wait for the matching webfonts before drawing event-specific text.
    await Promise.all([
      document.fonts.load('italic 112px "Bodoni Moda"'),
      document.fonts.load('300 30px "Jost"'),
    ]);

    const names = coupleNames.trim().slice(0, 48) || "Bride & Groom";
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#fff5e9";
    let nameSize = 104;
    ctx.font = `italic ${nameSize}px "Bodoni Moda", "Cormorant Garamond", Georgia, serif`;
    while (ctx.measureText(names).width > 620 && nameSize > 44) {
      nameSize -= 2;
      ctx.font = `italic ${nameSize}px "Bodoni Moda", "Cormorant Garamond", Georgia, serif`;
    }
    ctx.fillText(names, 540, 1610, 620);

    ctx.fillStyle = "#f5e9dc";
    ctx.font = '300 29px "Jost", "Helvetica Neue", Arial, sans-serif';
    ctx.fillText(dateLabel.toUpperCase(), 540, 1708, 620);

    return canvas.toDataURL("image/jpeg", 0.95);
  }

  // Existing built-in templates remain available for older events.
  canvas.width = 1200;
  canvas.height = 1800;
  const layout = PHOTO_LAYOUTS[layoutId] || PHOTO_LAYOUTS.K;
  const ink = "#f5e9dc";
  const gold = "#d8bda9";
  const maroon = "#35151b";
  const names = coupleNames.trim().slice(0, 48) || "Bride & Groom";
  const date = dateLabel.toUpperCase();
  const bg = ctx.createLinearGradient(0, 0, 1200, 1800);
  bg.addColorStop(0, "#4a2028"); bg.addColorStop(.48, maroon); bg.addColorStop(1, "#421b23");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 1200, 1800);
  ctx.strokeStyle = "#cba995"; ctx.lineWidth = 2; ctx.strokeRect(22, 22, 1156, 1756);
  ctx.textAlign = "center"; ctx.fillStyle = ink;
  ctx.font = 'italic 74px "Brush Script MT", "Segoe Script", cursive'; ctx.fillText("Love Always", 600, 265, 780);
  const top = Math.min(...layout.positions.map(p => p.y)) - 24;
  const bottom = Math.max(...layout.positions.map(p => p.y + p.h)) + 24;
  ctx.fillStyle = "#f7f0e7"; ctx.fillRect(260, top, 680, bottom - top);
  layout.positions.forEach(({x,y,w,h,photoIndex}) => {
    const source = images[photoIndex]; if (!source) return;
    const cover = Math.max(w/source.width,h/source.height);
    const adjustment = adjustments[photoIndex] || {scale:1,x:0,y:0};
    const drawW=source.width*cover*adjustment.scale, drawH=source.height*cover*adjustment.scale;
    const drawX=x+(w-drawW)/2+(adjustment.x/100)*w, drawY=y+(h-drawH)/2+(adjustment.y/100)*h;
    ctx.save(); ctx.beginPath(); ctx.rect(x,y,w,h); ctx.clip();
    ctx.filter = photoFilter === "mono" ? "grayscale(1)" : photoFilter === "warm" ? "sepia(.22) saturate(1.12) contrast(1.03)" : "none";
    ctx.drawImage(source,drawX,drawY,drawW,drawH); ctx.restore();
  });
  ctx.fillStyle = ink; ctx.font = 'italic 82px "Brush Script MT", "Segoe Script", cursive'; ctx.fillText("Bride & Groom", 600, 1430, 930);
  ctx.font = '500 58px Georgia, "Times New Roman", serif'; ctx.fillText(names, 600, 1515, 900);
  ctx.fillStyle = gold; ctx.font = "500 27px Arial, sans-serif"; ctx.fillText(date, 600, 1585, 900);
  return canvas.toDataURL("image/jpeg", 0.94);
}

type PublicEvent = {
  id: string;
  slug: string;
  couple_names: string;
  event_date: string | null;
  welcome_title: string | null;
  welcome_message: string | null;
  status: string;
  package_key: string | null;
  settings: {
    allow_camera?: boolean;
    allow_voice_message?: boolean;
    max_voice_duration_seconds?: number;
    frame_template?: "classic" | "editorial" | "botanical" | "burgundy" | "mono" | "love-1" | "love-2" | "love-3";
    wedding_theme?: "classic" | "editorial" | "botanical" | "burgundy" | "mono";
    couple_profile?: { photo_url?: string; photo_path?: string; photo_position?: string; welcome_kicker?: string };
  };
};

export function GuestPhotobooth({
  event,
  demo = false,
}: {
  event: PublicEvent;
  demo?: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const voiceTimerRef = useRef<number | null>(null);
  const recordDurationRef = useRef(0);

  const [step, setStep] = useState<
    "invitation" | "welcome" | "name" | "layout" | "camera" | "review" | "developing" | "result" | "sending"
  >("invitation");
  const [guest, setGuest] = useState("");
  const frameTemplate: keyof typeof FRAME_STYLES = event.settings?.frame_template && event.settings.frame_template in FRAME_STYLES ? event.settings.frame_template as keyof typeof FRAME_STYLES : "classic";
  const weddingTheme = event.settings?.wedding_theme && event.settings.wedding_theme in FRAME_STYLES ? event.settings.wedding_theme : "classic";
  const [layoutId, setLayoutId] = useState(event.settings?.frame_template === "love-2" ? "love-2" : event.settings?.frame_template === "love-3" ? "love-3" : "love-1");
  const layoutCount = layoutId === "love-1" ? 1 : layoutId === "love-2" ? 2 : layoutId === "love-3" ? 3 : PHOTO_LAYOUTS[layoutId].captureCount;
  const [photoFilter, setPhotoFilter] = useState<"original" | "mono" | "warm">("original");
  const [countdown, setCountdown] = useState<number | null>(null);
  const [capturing, setCapturing] = useState(false);
  const [consent, setConsent] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [photos, setPhotos] = useState<string[]>([]);
  const [photoAdjustments, setPhotoAdjustments] = useState<PhotoAdjustment[]>([]);
  const [cameraError, setCameraError] = useState("");
  const [cameraFacing, setCameraFacing] = useState<"user" | "environment">("user");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [voiceUploading, setVoiceUploading] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [saved, setSaved] = useState(false);
  const [voicePreviewUrl, setVoicePreviewUrl] = useState<string | null>(null);

  const voiceAllowed =
    event.package_key !== "bronze" &&
    Boolean(event.settings?.allow_voice_message);

  const dateLabel = event.event_date
    ? new Intl.DateTimeFormat("id-ID", {
        dateStyle: "long",
        timeZone: "Asia/Jakarta",
      }).format(new Date(`${event.event_date}T12:00:00+07:00`))
    : "OUR WEDDING DAY";

  // Membersihkan kamera dan mikrofon saat komponen ditutup.
  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());

      if (voiceTimerRef.current) {
        window.clearInterval(voiceTimerRef.current);
      }

      if (recorderRef.current?.state === "recording") {
        recorderRef.current.stop();
      }
    };
  }, []);

  // Memasang stream setelah elemen video benar-benar tersedia.
  useEffect(() => {
    if (step !== "camera") return;

    const video = videoRef.current;
    const stream = streamRef.current;

    if (!video || !stream) return;

    video.srcObject = stream;
    video.muted = true;
    video.playsInline = true;

    video.play().catch((error) => {
      console.error("Video playback error:", error);
      setCameraError(
        "Kamera berhasil diakses, tetapi video gagal ditampilkan. Coba kembali."
      );
    });

    return () => {
      if (video.srcObject === stream) {
        video.srcObject = null;
      }
    };
  }, [step]);

  async function startCamera() {
    try {
      setCameraError("");
      setMessage("");

      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Browser tidak mendukung akses kamera.");
      }

      const media = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: cameraFacing },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      streamRef.current = media;
      setStep("camera");
    } catch (error) {
      console.error("Camera error:", error);

      setCameraError(
        error instanceof Error &&
          error.message === "Browser tidak mendukung akses kamera."
          ? error.message
          : "Kamera tidak dapat diakses. Izinkan akses kamera lalu coba lagi."
      );
    }
  }

  async function switchCamera() {
    const nextFacing = cameraFacing === "user" ? "environment" : "user";
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraFacing(nextFacing);
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { exact: nextFacing },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      streamRef.current = media;
      setCameraError("");
      const video = videoRef.current;
      if (video) {
        video.srcObject = media;
        video.muted = true;
        video.playsInline = true;
        await video.play();
      }
    } catch (error) {
      console.error("Switch camera error:", error);
      setCameraError("Kamera tersebut tidak tersedia di perangkat ini. Kamera sebelumnya akan dicoba kembali.");
      const fallback = cameraFacing;
      try {
        const media = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: fallback }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        streamRef.current = media;
        if (videoRef.current) {
          videoRef.current.srcObject = media;
          await videoRef.current.play();
        }
      } catch {
        setCameraError("Kamera tidak dapat diaktifkan. Periksa izin kamera browser.");
      }
    }
  }

  function handleGalleryFiles(files: FileList | null) {
    if (!files?.length) return;
    const remaining = Math.max(0, layoutCount - photos.length);
    const selected = Array.from(files).filter((file) => file.type.startsWith("image/")).slice(0, remaining);
    if (!selected.length) {
      setCameraError("Pilih file gambar yang valid.");
      return;
    }
    Promise.all(selected.map((file) => new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Foto gagal dibaca."));
      reader.readAsDataURL(file);
    }))).then((sources) => {
      const nextPhotos = [...photos, ...sources];
      setPhotos(nextPhotos);
      setPhotoAdjustments(nextPhotos.map((_,i)=>photoAdjustments[i] || {scale:1,x:0,y:0}));
      setCameraError("");
      if (nextPhotos.length >= layoutCount) {
        stopCamera();
        setStep("review");
      }
    }).catch(() => setCameraError("Foto dari galeri gagal dibaca. Coba pilih ulang."));
  }

  function stopCamera() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }

  async function capturePhoto() {
    const video = videoRef.current;
    const canvas = canvasRef.current;

    if (!video || !canvas || !video.videoWidth) {
      setCameraError("Kamera belum siap. Tunggu sebentar lalu coba lagi.");
      return;
    }

    const width = 900;
    const height = 1350;
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) return;

    const sourceRatio = video.videoWidth / video.videoHeight;
    const targetRatio = width / height;
    let sx = 0, sy = 0, sw = video.videoWidth, sh = video.videoHeight;
    if (sourceRatio > targetRatio) {
      sw = video.videoHeight * targetRatio;
      sx = (video.videoWidth - sw) / 2;
    } else {
      sh = video.videoWidth / targetRatio;
      sy = (video.videoHeight - sh) / 2;
    }

    context.save();
    if (cameraFacing === "user") {
      context.translate(width, 0);
      context.scale(-1, 1);
    }
    context.drawImage(video, sx, sy, sw, sh, 0, 0, width, height);
    context.restore();

    const captured = canvas.toDataURL("image/jpeg", 0.82);
    const nextPhotos = [...photos, captured];
    setPhotos(nextPhotos);
    setPhotoAdjustments(nextPhotos.map((_,i)=>photoAdjustments[i] || {scale:1,x:0,y:0}));
    setCameraError("");

    if (nextPhotos.length < layoutCount) return;

    stopCamera();
    setStep("review");
    setMessage("");
  }

  function finishGuestSession() {
    setSaved(false);
    setPhoto(null);
    setPhotos([]);
    setPhotoAdjustments([]);
    setGuest("");
    setConsent(false);
    setVoicePreviewUrl(null);
    setMessage("");
    setStep("invitation");
  }

  async function savePhoto() {
    if (!photo || !consent || busy || saved) return;

    if (demo) {
      setSaved(true);
      setStep("sending");
      return;
    }

    setBusy(true);
    setMessage("");

    try {
      const blob = await (await fetch(photo)).blob();

      const form = new FormData();
      form.append("guestName", guest);
      form.append("consent", "true");
      form.append(
        "photo",
        new File([blob], "memory.jpg", { type: "image/jpeg" })
      );

      const response = await fetch(
        `/api/public/events/${event.slug}/photos`,
        {
          method: "POST",
          body: form,
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Foto gagal disimpan.");
      }

      setSaved(true);
      setStep("sending");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Foto gagal disimpan."
      );
    } finally {
      setBusy(false);
    }
  }

  async function startVoice() {
    if (!consent) {
      setMessage("Mohon setujui penyimpanan kenangan terlebih dahulu.");
      return;
    }

    try {
      const media = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });

      const mime = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4",
        "audio/ogg",
      ].find((type) => MediaRecorder.isTypeSupported(type));

      const recorder = new MediaRecorder(
        media,
        mime ? { mimeType: mime } : undefined
      );

      chunksRef.current = [];

      recorder.ondataavailable = (eventData) => {
        if (eventData.data.size) {
          chunksRef.current.push(eventData.data);
        }
      };

      recorder.onstop = async () => {
        media.getTracks().forEach((track) => track.stop());

        const normalizedAudioType = (
          recorder.mimeType || "audio/webm"
        ).split(";")[0];

        const blob = new Blob(chunksRef.current, {
          type: normalizedAudioType,
        });

        if (voicePreviewUrl) URL.revokeObjectURL(voicePreviewUrl);
        setVoicePreviewUrl(URL.createObjectURL(blob));

        if (demo) {
          setMessage("Rekaman demo selesai. Audio tidak disimpan.");
          return;
        }

        setVoiceUploading(true);

        try {
          const form = new FormData();
          form.append("guestName", guest);
          form.append("consent", "true");
          form.append(
            "duration",
            String(recordDurationRef.current)
          );
          form.append(
            "audio",
            new File([blob], "voice-message.webm", {
              type: blob.type,
            })
          );

          const response = await fetch(
            `/api/public/events/${event.slug}/voice`,
            {
              method: "POST",
              body: form,
            }
          );

          const result = await response.json();

          if (!response.ok) {
            throw new Error(
              result.error || "Voice message gagal disimpan."
            );
          }

          setMessage("Voice message berhasil disimpan. Terima kasih!");
        } catch (error) {
          setMessage(
            error instanceof Error
              ? error.message
              : "Voice message gagal disimpan."
          );
        } finally {
          setVoiceUploading(false);
        }
      };

      recorderRef.current = recorder;
      recorder.start();

      setRecording(true);
      setRecordSeconds(0);
      recordDurationRef.current = 0;

      const started = Date.now();

      voiceTimerRef.current = window.setInterval(() => {
        const seconds = Math.floor((Date.now() - started) / 1000);

        setRecordSeconds(seconds);
        recordDurationRef.current = seconds;

        if (seconds >= 60) {
          if (voiceTimerRef.current) {
            window.clearInterval(voiceTimerRef.current);
          }

          voiceTimerRef.current = null;
          recorder.stop();
          setRecording(false);
        }
      }, 500);
    } catch (error) {
      console.error("Microphone error:", error);
      setMessage(
        "Mikrofon tidak dapat diakses. Periksa izin mikrofon browser."
      );
    }
  }

  function stopVoice() {
    if (voiceTimerRef.current) {
      window.clearInterval(voiceTimerRef.current);
    }

    voiceTimerRef.current = null;

    if (recorderRef.current?.state === "recording") {
      recorderRef.current.stop();
      setRecording(false);
    }
  }

  return (
    <main className={`guest-page guest-theme-${weddingTheme}`} data-wedding-theme={weddingTheme}>
      <div className="guest-top">
        <span className="guest-monogram">
          {event.couple_names
            .split("&")
            .map((part) => part.trim()[0])
            .join(" & ")}
        </span>

        <span className="eyebrow">{dateLabel.toUpperCase()}</span>

        <span className="demo-disclaimer">
          {demo
            ? "DEMO EXPERIENCE · NOT SAVED"
            : "A PRIVATE WEDDING MEMORY"}
        </span>
      </div>

      <div className="guest-content">
        {step === "invitation" && (
          <section className="guest-invitation" aria-label="Wedding invitation">
            <p className="eyebrow">A PRIVATE INVITATION</p>
            <div className="invitation-seal" aria-hidden="true">{event.couple_names.split("&").map((part) => part.trim()[0]).filter(Boolean).join(" & ")}</div>
            <div className="invitation-envelope" aria-hidden="true">
              <div className="invitation-letter">
                <span className="invitation-script">{event.couple_names}</span>
                <small>WITH LOVE, WE INVITE YOU</small>
              </div>
              <div className="invitation-flap" />
            </div>
            <h1>Open our <em>little story.</em></h1>
            <p>Setiap momen bersama kamu berarti bagi kami. Buka undangan ini dan tinggalkan kenangan untuk hari istimewa kami.</p>
            <button className="button button-dark button-full invitation-open" onClick={() => setStep("welcome")}>
              Buka Undangan <ChevronRight size={17}/>
            </button>
          </section>
        )}

        {step === "welcome" && (
          <section className="guest-welcome">
            <p className="eyebrow">{event.settings?.couple_profile?.welcome_kicker || "A LITTLE SOMETHING TO REMEMBER"}</p>
            {event.settings?.couple_profile?.photo_url && <div className="guest-couple-portrait"><img src={event.settings.couple_profile.photo_url} alt={event.couple_names} style={{objectPosition:event.settings.couple_profile.photo_position || "center"}} /></div>}
            <h1 className="guest-couple-names">{event.couple_names}</h1>
            <h2>{event.welcome_title || "Be part of our story."}</h2>
            <p>
              {event.welcome_message ||
                `We are so happy you are here to celebrate ${event.couple_names}.`}
            </p>

            <button
              className="button button-dark button-full"
              onClick={() => setStep("name")}
            >
              Let's begin <ChevronRight size={17} />
            </button>
          </section>
        )}

        {step === "name" && (
          <section className="guest-welcome">
            <p className="eyebrow">FIRST, INTRODUCE YOURSELF</p>
            <h1>
              Hello,
              <br />
              <em>lovely human.</em>
            </h1>
            <p>What should we call you?</p>

            <input
              value={guest}
              onChange={(e) => setGuest(e.target.value)}
              placeholder="Nama kamu"
              maxLength={50}
            />

            <button
              className="button button-dark button-full"
              disabled={!guest.trim()}
              onClick={() => setStep("layout")}
            >
              Continue <ChevronRight size={17} />
            </button>

            {cameraError && (
              <p className="error-text">{cameraError}</p>
            )}
          </section>
        )}

        {step === "layout" && (
          <section className="guest-welcome guest-layout-step">
            <p className="eyebrow">MAKE YOUR MEMORY</p>
            <h1>Choose your <em>layout.</em></h1>
            <p>Pilih bentuk cetakan dan susunan foto favoritmu.</p>
            <p className="layout-swipe-hint">Geser untuk melihat pilihan layout <span aria-hidden="true">→</span></p>
            <div className="guest-layout-gallery">
              {(Object.entries(PHOTO_LAYOUTS) as [string, LayoutDefinition][]).filter(([id]) => id.startsWith("love-")).map(([id, layout]) => (
                <button type="button" key={id} className={`guest-layout-option ${layoutId === id ? "is-selected" : ""}`} onClick={() => setLayoutId(id)} aria-pressed={layoutId === id}>
                  <span className={`layout-thumb layout-thumb-${layout.format} layout-thumb-${id.toLowerCase()}`}>
                    <span className="layout-thumb-paper">
                      {layout.positions.map((position, index) => <i key={index} style={{ left: `${position.x / layout.width * 100}%`, top: `${position.y / layout.height * 100}%`, width: `${position.w / layout.width * 100}%`, height: `${position.h / layout.height * 100}%` }} />)}
                    </span>
                  </span>
                  <strong>{layout.captureCount} {layout.captureCount === 1 ? "Photo" : "Photos"}</strong>
                  <small>{layout.label}</small>
                </button>
              ))}
            </div>
            <button className="button button-dark button-full" onClick={startCamera}>Continue <ChevronRight size={17}/></button>
            <button className="text-link" onClick={() => setStep("name")}>Back</button>
          </section>
        )}

        {step === "camera" && (
          <section className="guest-camera">
            <p className="eyebrow">
              A MOMENT WITH {guest.toUpperCase()} · PHOTO {photos.length + 1} OF {layoutCount}
            </p>

            <h1>
              Ready when
              <br />
              <em>you are.</em>
            </h1>

            <div className="guest-video">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
              />
              <div className="camera-corners" />
            </div>

            {cameraError && (
              <p className="error-text">{cameraError}</p>
            )}

            <div className="guest-camera-actions">
              <button type="button" className="button button-outline" onClick={switchCamera} disabled={capturing || busy} aria-label="Ganti kamera">
                <RefreshCw size={15} /> Balik kamera
              </button>
              <button type="button" className="button button-outline" onClick={() => galleryInputRef.current?.click()} disabled={capturing || busy || photos.length >= layoutCount}>
                <Upload size={15} /> Upload galeri
              </button>
              <input
                ref={galleryInputRef}
                type="file"
                accept="image/*"
                multiple
                hidden
                onChange={(e) => {
                  handleGalleryFiles(e.target.files);
                  e.currentTarget.value = "";
                }}
              />
            </div>

            <button
              className={`shutter ${capturing ? "is-capturing" : ""}`}
              onClick={async () => {
                if (capturing || busy) return;
                setCapturing(true);
                for (const value of [3, 2, 1]) {
                  setCountdown(value);
                  await new Promise((resolve) => window.setTimeout(resolve, 750));
                }
                setCountdown(null);
                await capturePhoto();
                setCapturing(false);
              }}
              disabled={busy || capturing}
              aria-label="Take photo"
            >
              {countdown !== null ? <span className="camera-countdown">{countdown}</span> : <Camera size={23} />}
            </button>

            <div className="photo-progress" aria-label={`${photos.length} dari ${layoutCount} foto diambil`}>{Array.from({ length: layoutCount }, (_, index) => <i key={index} className={photos.length > index ? "is-done" : ""} />)}</div>
            <p className="muted">
              {photos.length === 0 ? "Ambil foto pertama." : `Bagus! ${layoutCount - photos.length} foto lagi untuk melengkapi frame.`}
            </p>
            {message && <p className="guest-feedback">{message}</p> }

            <button
              className="text-link"
              onClick={() => {
                stopCamera();
                setCameraError("");
                setPhotos([]);
                setPhoto(null);
                setCountdown(null);
                setCapturing(false);
                setStep("name");
              }}
            >
              <RefreshCw size={14} /> Back
            </button>
          </section>
        )}

        {step === "review" && (
          <section className="guest-welcome guest-review-step">
            <p className="eyebrow">YOUR MOMENT, YOUR STYLE</p>
            <h1>Looking <em>lovely.</em></h1>
            <p>Periksa hasil jepretanmu, lalu pilih nuansa foto sebelum disusun ke dalam frame.</p>
            <p className="photo-adjust-instruction">Geser untuk mengatur posisi foto, lalu cubit dengan dua jari untuk zoom.</p>
            <div className="photo-adjust-grid">
              {photos.map((source, index) => {
                const slots = layoutId.startsWith("love-")
                  ? (layoutId === "love-1" ? [{w:540,h:585}] : layoutId === "love-2" ? [{w:480,h:482},{w:480,h:484}] : [{w:500,h:334},{w:500,h:333},{w:500,h:333}])
                  : PHOTO_LAYOUTS[layoutId].positions.map(({w,h})=>({w,h}));
                return <PhotoAdjuster key={index} source={source} index={index} filter={photoFilter} aspectRatio={`${slots[index]?.w || 4}/${slots[index]?.h || 5}`} value={photoAdjustments[index] || {scale:1,x:0,y:0}} onChange={(next)=>setPhotoAdjustments(current=>current.map((item,i)=>i===index?next:item))} />;
              })}
            </div>
            <div className="photo-filter-options" aria-label="Photo filters">
              <button type="button" className={photoFilter === "original" ? "is-selected" : ""} onClick={() => setPhotoFilter("original")}><i className="filter-swatch filter-original"/>Original</button>
              <button type="button" className={photoFilter === "mono" ? "is-selected" : ""} onClick={() => setPhotoFilter("mono")}><i className="filter-swatch filter-mono"/>Black &amp; White</button>
              <button type="button" className={photoFilter === "warm" ? "is-selected" : ""} onClick={() => setPhotoFilter("warm")}><i className="filter-swatch filter-warm"/>Warm</button>
            </div>
            <button className="button button-dark button-full" disabled={busy} onClick={async () => {
              setBusy(true);
              setMessage("Menyusun kenanganmu…");
              try {
                const framed = await composePhotoFrame(photos, event.couple_names, dateLabel, frameTemplate, layoutId, photoFilter, photoAdjustments);
                setPhoto(framed);
                setMessage("");
                setStep("developing");
                window.setTimeout(() => setStep("result"), 1750);
              } catch {
                setMessage("Frame gagal dibuat. Coba ulangi sesi foto.");
              } finally {
                setBusy(false);
              }
            }}>{busy ? "Menyusun…" : "Create my memory"} <ChevronRight size={17}/></button>
            <button className="text-link" onClick={() => { setPhotos([]); setPhotoAdjustments([]); setPhoto(null); setPhotoFilter("original"); startCamera(); }}><RefreshCw size={14}/> Retake photos</button>
          </section>
        )}

        {step === "developing" && (
          <section className="photo-developing" aria-live="polite">
            <p className="eyebrow">A LITTLE MEMORY IS DEVELOPING</p>
            <div className="memory-envelope" aria-hidden="true">
              <div className="envelope-card"><span>♡</span><small>EVERMEMORY</small></div>
              <div className="envelope-flap" />
            </div>
            <h1>Just a <em>moment.</em></h1>
            <p>Your memories are being arranged with love.</p>
          </section>
        )}

        {step === "sending" && (
          <section className="memory-print-result" aria-live="polite">
            <div className="memory-printer-scene" aria-label="Kertas foto sedang keluar dari printer">
              <div className="memory-printer">
                <div className="memory-printer-top"><span /><span /><span /></div>
                <div className="memory-printer-display"><Printer size={19} /><small>EVERMEMORY</small></div>
                <div className="memory-printer-slot" />
                <div className="memory-printed-sheet">
                  {photo && <img src={photo} alt="Foto kenangan yang baru dicetak" />}
                  <small>{event.couple_names}</small>
                </div>
                <div className="memory-printer-base" />
              </div>
            </div>

            {voiceAllowed && voicePreviewUrl && (
              <div className="memory-print-voice">
                <div className="memory-print-heading">
                  <Mic size={16} />
                  <strong>Voice note</strong>
                </div>
                <audio controls preload="metadata" src={voicePreviewUrl} />
              </div>
            )}
            <a className="button button-outline frame-download memory-final-download" href={photo || "#"} download={`evermemory-${event.slug}-memory.jpg`}><Download size={15}/> Download photo</a>
            <button className="memory-finish-button" onClick={finishGuestSession}>Selesai</button>
          </section>
        )}

        {step === "result" && photo && (
          <section className="guest-welcome">
            <p className="eyebrow">YOUR PHOTOBOOTH MEMORY</p>

            <h1>
              Lovely,
              <br />
              <em>{guest}.</em>
            </h1>

            <img
              className="captured-photo framed-result"
              src={photo}
              alt={`Your Evermemory layout ${layoutId} wedding frame`}
            />
            <p className="frame-result-caption">Kenanganmu siap disimpan ke galeri privat pasangan.</p>
            
            {!saved && <button className="text-link frame-retake" onClick={() => { setPhoto(null); setPhotos([]); setPhotoAdjustments([]); setMessage(""); startCamera(); }}><RefreshCw size={14}/> Ambil ulang foto</button> }

            <label className="consent-line">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
              />
              Saya setuju foto dan rekaman disimpan secara privat.
            </label>

            {voiceAllowed && (
              <div className="voice-recorder">
                <p className="eyebrow">LEAVE A VOICE WISH</p>
                <p>Rekam ucapan singkat hingga 60 detik.</p>

                {recording ? (
                  <button
                    className="button button-outline"
                    onClick={stopVoice}
                  >
                    <Square size={14} /> Stop · {recordSeconds}s
                  </button>
                ) : (
                  <button
                    className="button button-outline"
                    disabled={busy}
                    onClick={startVoice}
                  >
                    <Mic size={15} /> Record voice message
                  </button>
                )}
                {voicePreviewUrl && (
                  <div className="voice-preview">
                    <span>Preview ucapan kamu</span>
                    <audio controls preload="metadata" src={voicePreviewUrl} />
                  </div>
                )}
              </div>
            )}

            <button
              className="button button-dark button-full"
              disabled={busy || voiceUploading || recording || saved || !consent}
              onClick={savePhoto}
            >
              {busy ? "Mengirim…" : "Kirim Memory"}
              <Upload size={16} />
            </button>

            {message && (
              <p className="guest-feedback">{message}</p>
            )}

            {saved && (
              <p className="muted guest-private">
                <Heart size={14} /> Thank you for sharing this moment.
              </p>
            )}

          </section>
        )}
      </div>

      <canvas ref={canvasRef} hidden />

      <footer className="guest-footer">
        MADE WITH LOVE · EVERMEMORY
      </footer>
    </main>
  );
}

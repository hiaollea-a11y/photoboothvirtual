
"use client";

import { useEffect, useRef, useState } from "react";
import "@/app/frame-templates.css";
import {
  Camera,
  ChevronRight,
  Download,
  Heart,
  Mic,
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
  // Display order is intentional: 1 photo, 2 photos, then 3 photos.
  P: { label: "Portrait · single photo", format: "portrait", width: 1200, height: 1800, captureCount: 1, positions: [
    {x:145,y:315,w:910,h:1135,photoIndex:0},
  ]},
  K: { label: "Portrait · two photos", format: "portrait", width: 1200, height: 1800, captureCount: 2, positions: [
    {x:95,y:385,w:475,h:690,photoIndex:0},{x:630,y:385,w:475,h:690,photoIndex:1},
  ]},
  A: { label: "Single strip · three photos", format: "strip", width: 600, height: 1800, captureCount: 3, positions: [
    {x:150,y:245,w:300,h:390,photoIndex:0},
    {x:150,y:665,w:300,h:390,photoIndex:1},
    {x:150,y:1085,w:300,h:390,photoIndex:2},
  ]},
};

async function composePhotoFrame(
  photoSources: string[],
  coupleNames: string,
  dateLabel: string,
  template: keyof typeof FRAME_STYLES,
  layoutId: string,
  photoFilter: "original" | "mono" | "warm"
): Promise<string> {
  const style = FRAME_STYLES[template] || FRAME_STYLES.classic;
  const images = await Promise.all(photoSources.map((source) => new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = source;
  })));

  const canvas = document.createElement("canvas");
  const layout = PHOTO_LAYOUTS[layoutId] || PHOTO_LAYOUTS.P;
  canvas.width = layout.width;
  canvas.height = layout.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");

  ctx.fillStyle = style.background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = style.paper;
  ctx.fillRect(34, 34, canvas.width - 68, canvas.height - 68);
  ctx.strokeStyle = style.border;
  ctx.lineWidth = 3;
  ctx.strokeRect(50, 50, canvas.width - 100, canvas.height - 100);

  const photoPositions = layout.positions;

  // Javanese wedding ornament: a restrained gunungan silhouette in the clear header zone.
  // All ornament strokes stay outside photo and typography safe areas.
  const drawGunungan = (cx: number, top: number, width: number, height: number) => {
    ctx.save();
    ctx.translate(cx, top);
    ctx.strokeStyle = style.accent;
    ctx.fillStyle = style.accent;
    ctx.lineWidth = Math.max(1.5, canvas.width * 0.0022);
    ctx.globalAlpha = 0.9;
    const half = width / 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-width * 0.07, height * 0.2, -half * 0.18, height * 0.25, -half * 0.36, height * 0.42);
    ctx.bezierCurveTo(-half * 0.58, height * 0.61, -half * 0.9, height * 0.75, -half, height);
    ctx.lineTo(half, height);
    ctx.bezierCurveTo(half * 0.9, height * 0.75, half * 0.58, height * 0.61, half * 0.36, height * 0.42);
    ctx.bezierCurveTo(half * 0.18, height * 0.25, width * 0.07, height * 0.2, 0, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, height * 0.16);
    ctx.bezierCurveTo(-width * 0.12, height * 0.36, -width * 0.2, height * 0.58, -width * 0.37, height * 0.88);
    ctx.moveTo(0, height * 0.16);
    ctx.bezierCurveTo(width * 0.12, height * 0.36, width * 0.2, height * 0.58, width * 0.37, height * 0.88);
    ctx.moveTo(-width * 0.32, height * 0.68);
    ctx.quadraticCurveTo(0, height * 0.52, width * 0.32, height * 0.68);
    ctx.moveTo(-width * 0.42, height * 0.86);
    ctx.quadraticCurveTo(0, height * 0.73, width * 0.42, height * 0.86);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, height * 0.32, Math.max(2, width * 0.018), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const drawJasmineSprig = (x: number, y: number, scale: number, flip = 1) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(flip * scale, scale);
    ctx.strokeStyle = style.accent;
    ctx.fillStyle = style.accent;
    ctx.lineWidth = Math.max(1.2, canvas.width * 0.0018);
    ctx.globalAlpha = 0.78;
    ctx.beginPath();
    ctx.moveTo(0, 42);
    ctx.quadraticCurveTo(18, 18, 44, 0);
    ctx.moveTo(15, 29);
    ctx.quadraticCurveTo(2, 13, 0, 5);
    ctx.moveTo(27, 17);
    ctx.quadraticCurveTo(42, 14, 50, 20);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(5, 9, 5, 11, -0.7, 0, Math.PI * 2);
    ctx.ellipse(43, 18, 5, 11, 1.0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(44, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // A single central gunungan gives the frame a clear Javanese identity.
  const ornamentWidth = layoutId === "A" ? 62 : 92;
  const ornamentHeight = layoutId === "A" ? 78 : 112;
  drawGunungan(canvas.width / 2, 92, ornamentWidth, ornamentHeight);
  // Small jasmine sprigs sit only in the outer top corners, clear of content.
  const sprigScale = layoutId === "A" ? 0.62 : 0.82;
  drawJasmineSprig(92, 110, sprigScale, 1);
  drawJasmineSprig(canvas.width - 92, 110, sprigScale, -1);

  // Typography is kept in dedicated header/footer zones for each print format.
  ctx.textAlign = "center";
  const textMaxWidth = canvas.width - Math.max(150, canvas.width * 0.22);
  const fitFont = (text: string, family: string, baseSize: number, minSize: number) => {
    let size = baseSize;
    while (size > minSize) {
      ctx.font = `${size}px ${family}`;
      if (ctx.measureText(text).width <= textMaxWidth) break;
      size -= 1;
    }
    return size;
  };
  const titleText = style.title;
  const dateText = dateLabel.toUpperCase();
  const namesText = coupleNames.trim().slice(0, 48);
  const footerText = "MADE WITH LOVE · EVERMEMORY";
  const drawWeddingText = (titleY: number, dateY: number, namesY: number, footerY: number, scale: number) => {
    ctx.fillStyle = style.accent;
    ctx.font = `600 ${fitFont(titleText, "Arial, sans-serif", scale * 20, scale * 11)}px Arial, sans-serif`;
    ctx.letterSpacing = `${Math.max(0.5, scale)}px`;
    ctx.fillText(titleText, canvas.width / 2, titleY, textMaxWidth);
    ctx.letterSpacing = "0px";
    ctx.font = `600 ${fitFont(dateText, "Arial, sans-serif", scale * 14, scale * 8)}px Arial, sans-serif`;
    ctx.fillText(dateText, canvas.width / 2, dateY, textMaxWidth);
    ctx.fillStyle = style.ink;
    ctx.font = `italic ${fitFont(namesText, "Georgia, serif", scale * 29, scale * 12)}px Georgia, serif`;
    ctx.fillText(namesText, canvas.width / 2, namesY, textMaxWidth);
    ctx.fillStyle = style.accent;
    ctx.font = `${fitFont(footerText, "Arial, sans-serif", scale * 10, scale * 7)}px Arial, sans-serif`;
    ctx.fillText(footerText, canvas.width / 2, footerY, textMaxWidth);
  };

  if (layoutId === "A") {
    // Three-photo strip: title above the photo column, date and names below.
    drawWeddingText(245, 1540, 1590, 1640, 1.7);
  } else if (layoutId === "K") {
    // Two-photo layout: clean header and footer zones, no rules crossing content.
    drawWeddingText(205, 1190, 1260, 1310, 2);
  } else {
    // Single-photo layout: keep the ornamental header above the portrait.
    drawWeddingText(245, 1510, 1580, 1640, 2.1);
  }

  photoPositions.forEach(({ x, y, w: photoW, h: photoH, photoIndex }) => {
    const sourceImage = images[photoIndex];
    if (!sourceImage) return;
    ctx.fillStyle = style.border;
    ctx.fillRect(x - 7, y - 7, photoW + 14, photoH + 14);

    const sourceRatio = sourceImage.width / sourceImage.height;
    const targetRatio = photoW / photoH;
    let sx = 0, sy = 0, sw = sourceImage.width, sh = sourceImage.height;
    if (sourceRatio > targetRatio) {
      sw = sourceImage.height * targetRatio;
      sx = (sourceImage.width - sw) / 2;
    } else {
      sh = sourceImage.width / targetRatio;
      sy = (sourceImage.height - sh) / 2;
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, photoW, photoH);
    ctx.clip();
    ctx.filter = photoFilter === "mono" ? "grayscale(1)" : photoFilter === "warm" ? "sepia(.22) saturate(1.12) contrast(1.03)" : "none";
    ctx.drawImage(sourceImage, sx, sy, sw, sh, x, y, photoW, photoH);
    ctx.filter = "none";
    ctx.restore();

  });

  return canvas.toDataURL("image/jpeg", 0.9);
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
    frame_template?: "classic" | "editorial" | "botanical" | "burgundy" | "mono";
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
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const voiceTimerRef = useRef<number | null>(null);
  const recordDurationRef = useRef(0);

  const [step, setStep] = useState<
    "welcome" | "name" | "layout" | "camera" | "review" | "developing" | "result"
  >("welcome");
  const [guest, setGuest] = useState("");
  const frameTemplate: keyof typeof FRAME_STYLES = event.settings?.frame_template || "classic";
  const [layoutId, setLayoutId] = useState("P");
  const layoutCount = PHOTO_LAYOUTS[layoutId].captureCount;
  const [photoFilter, setPhotoFilter] = useState<"original" | "mono" | "warm">("original");
  const [countdown, setCountdown] = useState<number | null>(null);
  const [capturing, setCapturing] = useState(false);
  const [consent, setConsent] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [photos, setPhotos] = useState<string[]>([]);
  const [cameraError, setCameraError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [saved, setSaved] = useState(false);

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
          facingMode: "user",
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
    context.translate(width, 0);
    context.scale(-1, 1);
    context.drawImage(video, sx, sy, sw, sh, 0, 0, width, height);
    context.restore();

    const captured = canvas.toDataURL("image/jpeg", 0.82);
    const nextPhotos = [...photos, captured];
    setPhotos(nextPhotos);
    setCameraError("");

    if (nextPhotos.length < layoutCount) return;

    stopCamera();
    setStep("review");
    setMessage("");
  }

  async function savePhoto() {
    if (!photo || !consent) return;

    if (demo) {
      setSaved(true);
      setMessage("Ini hanya demo. Foto tidak dikirim ke server.");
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
      setMessage(
        "Foto berhasil disimpan. Terima kasih sudah menjadi bagian dari cerita ini!"
      );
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

        if (demo) {
          setMessage("Rekaman demo selesai. Audio tidak disimpan.");
          return;
        }

        setBusy(true);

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
          setBusy(false);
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
    <main className="guest-page">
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
        {step === "welcome" && (
          <section className="guest-welcome">
            <p className="eyebrow">A LITTLE SOMETHING TO REMEMBER</p>
            <h1>{event.welcome_title || "Be part of our story."}</h1>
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

            <label className="consent-line">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
              />
              Saya setuju foto dan/atau pesan suara saya disimpan dalam
              galeri privat pasangan.
            </label>

            <button
              className="button button-dark button-full"
              disabled={!guest.trim() || !consent}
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
              {(Object.entries(PHOTO_LAYOUTS) as [string, LayoutDefinition][]).map(([id, layout]) => (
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
            <div className="review-photo-grid">
              {photos.map((source, index) => (
                <div className="review-photo" key={index}>
                  <img src={source} alt={`Photo ${index + 1}`} className={`filter-${photoFilter}`} />
                  <span>{String(index + 1).padStart(2, "0")}</span>
                </div>
              ))}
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
                const framed = await composePhotoFrame(photos, event.couple_names, dateLabel, frameTemplate, layoutId, photoFilter);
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
            <button className="text-link" onClick={() => { setPhotos([]); setPhoto(null); setPhotoFilter("original"); startCamera(); }}><RefreshCw size={14}/> Retake photos</button>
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
            <a className="button button-outline frame-download" href={photo} download={`evermemory-${event.slug}-memory.jpg`}>Download photo <Download size={15}/></a>
            {!saved && <button className="text-link frame-retake" onClick={() => { setPhoto(null); setPhotos([]); setMessage(""); startCamera(); }}><RefreshCw size={14}/> Ambil ulang foto</button> }

            <label className="consent-line">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
              />
              Saya setuju foto dan rekaman disimpan secara privat.
            </label>

            <button
              className="button button-dark button-full"
              disabled={busy || saved || !consent}
              onClick={savePhoto}
            >
              {busy
                ? "Menyimpan…"
                : saved
                  ? "Foto tersimpan"
                  : "Simpan foto"}
              <Upload size={16} />
            </button>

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
              </div>
            )}

            {message && (
              <p className="guest-feedback">{message}</p>
            )}

            {saved && (
              <p className="muted guest-private">
                <Heart size={14} /> Thank you for sharing this moment.
              </p>
            )}

            <button
              className="text-link"
              onClick={() => {
                setPhoto(null);
                setPhotos([]);
                setSaved(false);
                setMessage("");
                setCameraError("");
                setStep("welcome");
              }}
            >
              <RefreshCw size={14} /> Finish
            </button>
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

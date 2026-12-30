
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

type LayoutDefinition = { label: string; format: "strip" | "landscape" | "portrait"; width: number; height: number; positions: { x: number; y: number; w: number; h: number }[]; };
const PHOTO_LAYOUTS: Record<string, LayoutDefinition> = {
  A: { label: "Strip · 6 poses", format: "strip", width: 600, height: 1800, positions: [ {x:38,y:90,w:220,h:475},{x:342,y:90,w:220,h:475},{x:38,y:662,w:220,h:475},{x:342,y:662,w:220,h:475},{x:38,y:1200,w:220,h:400},{x:342,y:1200,w:220,h:400} ] },
  B: { label: "Strip · 6 poses", format: "strip", width: 600, height: 1800, positions: [ {x:38,y:125,w:220,h:465},{x:342,y:125,w:220,h:465},{x:38,y:665,w:220,h:465},{x:342,y:665,w:220,h:465},{x:38,y:1190,w:220,h:400},{x:342,y:1190,w:220,h:400} ] },
  C: { label: "Strip · 8 poses", format: "strip", width: 600, height: 1800, positions: [ {x:38,y:75,w:220,h:380},{x:342,y:75,w:220,h:380},{x:38,y:485,w:220,h:380},{x:342,y:485,w:220,h:380},{x:38,y:895,w:220,h:380},{x:342,y:895,w:220,h:380},{x:38,y:1190,w:220,h:390},{x:342,y:1190,w:220,h:390} ] },
  D: { label: "Strip · 8 poses", format: "strip", width: 600, height: 1800, positions: [ {x:38,y:105,w:220,h:375},{x:342,y:105,w:220,h:375},{x:38,y:510,w:220,h:375},{x:342,y:510,w:220,h:375},{x:38,y:915,w:220,h:375},{x:342,y:915,w:220,h:375},{x:38,y:1190,w:220,h:390},{x:342,y:1190,w:220,h:390} ] },
  E: { label: "4R · 4 poses", format: "landscape", width: 1800, height: 1200, positions: [ {x:70,y:75,w:950,h:650},{x:70,y:755,w:520,h:365},{x:610,y:755,w:520,h:365},{x:1150,y:755,w:580,h:365} ] },
  F: { label: "4R · 4 poses", format: "landscape", width: 1800, height: 1200, positions: [ {x:70,y:70,w:810,h:490},{x:920,y:70,w:810,h:490},{x:70,y:590,w:810,h:540},{x:920,y:590,w:810,h:540} ] },
  G: { label: "4R · 3 poses", format: "landscape", width: 1800, height: 1200, positions: [ {x:70,y:70,w:810,h:490},{x:70,y:590,w:810,h:540},{x:920,y:70,w:810,h:1060} ] },
  H: { label: "4R · 3 poses", format: "landscape", width: 1800, height: 1200, positions: [ {x:70,y:70,w:810,h:490},{x:920,y:70,w:810,h:490},{x:70,y:590,w:1660,h:540} ] },
  I: { label: "4R · 2 poses", format: "landscape", width: 1800, height: 1200, positions: [ {x:70,y:70,w:810,h:1060},{x:920,y:70,w:810,h:1060} ] },
  J: { label: "4R · 2 poses", format: "landscape", width: 1800, height: 1200, positions: [ {x:70,y:190,w:810,h:820},{x:920,y:190,w:810,h:820} ] },
  K: { label: "4R · 2 poses", format: "portrait", width: 1200, height: 1800, positions: [ {x:90,y:100,w:1020,h:700},{x:90,y:850,w:1020,h:700} ] },
  L: { label: "4R · 1 pose", format: "landscape", width: 1800, height: 1200, positions: [ {x:70,y:80,w:1660,h:900} ] },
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
  const layout = PHOTO_LAYOUTS[layoutId] || PHOTO_LAYOUTS.A;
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

  // Decorative wedding stationery details: double keyline, corner ornaments and fine separators.
  ctx.strokeStyle = style.accent;
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = 2;
  ctx.strokeRect(72, 72, canvas.width - 144, canvas.height - 144);
  ctx.globalAlpha = 1;
  const ornament = (x: number, y: number, sx: number, sy: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sx, sy);
    ctx.strokeStyle = style.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 44); ctx.bezierCurveTo(0, 8, 18, 0, 44, 0);
    ctx.moveTo(8, 34); ctx.bezierCurveTo(16, 20, 20, 16, 34, 8);
    ctx.moveTo(17, 43); ctx.quadraticCurveTo(22, 28, 43, 17);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(12, 12, 4, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  };
  ornament(92, 92, 1, 1); ornament(canvas.width - 92, 92, -1, 1);
  ornament(92, canvas.height - 92, 1, -1); ornament(canvas.width - 92, canvas.height - 92, -1, -1);

  // Keep branding in a dedicated footer band so it never covers a photo window.
  ctx.textAlign = "center";
  ctx.fillStyle = style.accent;
  ctx.font = `600 ${Math.max(12, Math.min(20, canvas.width * .018))}px Arial, sans-serif`;
  ctx.letterSpacing = "2px";
  ctx.fillText(style.title, canvas.width / 2, canvas.height - 142);
  ctx.letterSpacing = "0px";
  ctx.fillStyle = style.ink;
  ctx.font = `italic ${Math.max(20, Math.min(48, canvas.width * .04))}px Georgia, serif`;
  ctx.fillText(coupleNames.slice(0, 48), canvas.width / 2, canvas.height - 105);
  ctx.fillStyle = style.accent;
  ctx.font = `600 ${Math.max(10, Math.min(17, canvas.width * .014))}px Arial, sans-serif`;
  ctx.fillText(dateLabel.toUpperCase(), canvas.width / 2, canvas.height - 72);
  ctx.font = `${Math.max(9, Math.min(14, canvas.width * .012))}px Arial, sans-serif`;
  ctx.fillText("MADE WITH LOVE · EVERMEMORY", canvas.width / 2, canvas.height - 48);

  images.forEach((image, index) => {
    const { x, y, w: photoW, h: photoH } = photoPositions[index];
    ctx.fillStyle = style.border;
    ctx.fillRect(x - 7, y - 7, photoW + 14, photoH + 14);

    const sourceRatio = image.width / image.height;
    const targetRatio = photoW / photoH;
    let sx = 0, sy = 0, sw = image.width, sh = image.height;
    if (sourceRatio > targetRatio) {
      sw = image.height * targetRatio;
      sx = (image.width - sw) / 2;
    } else {
      sh = image.width / targetRatio;
      sy = (image.height - sh) / 2;
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, photoW, photoH);
    ctx.clip();
    ctx.filter = photoFilter === "mono" ? "grayscale(1)" : photoFilter === "warm" ? "sepia(.22) saturate(1.12) contrast(1.03)" : "none";
    ctx.drawImage(image, sx, sy, sw, sh, x, y, photoW, photoH);
    ctx.filter = "none";
    ctx.restore();

  });

  ctx.fillStyle = style.ink;
  ctx.font = "600 19px Arial, sans-serif";
  ctx.fillText(dateLabel.toUpperCase(), canvas.width / 2, canvas.height - 90);
  ctx.fillStyle = style.accent;
  ctx.font = "16px Arial, sans-serif";
  ctx.fillText("MADE WITH LOVE · EVERMEMORY", canvas.width / 2, canvas.height - 55);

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
  const [layoutId, setLayoutId] = useState("E");
  const layoutCount = PHOTO_LAYOUTS[layoutId].positions.length;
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
            <div className="guest-layout-gallery">
              {(Object.entries(PHOTO_LAYOUTS) as [string, LayoutDefinition][]).map(([id, layout]) => (
                <button type="button" key={id} className={`guest-layout-option ${layoutId === id ? "is-selected" : ""}`} onClick={() => setLayoutId(id)} aria-pressed={layoutId === id}>
                  <span className={`layout-thumb layout-thumb-${layout.format} layout-thumb-${id.toLowerCase()}`}>
                    <span className="layout-thumb-paper">
                      {layout.positions.map((position, index) => <i key={index} style={{ left: `${position.x / layout.width * 100}%`, top: `${position.y / layout.height * 100}%`, width: `${position.w / layout.width * 100}%`, height: `${position.h / layout.height * 100}%` }} />)}
                    </span>
                  </span>
                  <strong>Layout {id}</strong>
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

            <div className="photo-progress" aria-label={`${photos.length} dari ${layoutCount} foto diambil`}><i className={photos.length > 0 ? "is-done" : ""}/>{layoutCount >= 2 && <i className={photos.length > 1 ? "is-done" : ""}/>} {layoutCount >= 3 && <i className={photos.length > 2 ? "is-done" : ""}/>}</div>
            <p className="muted">
              {photos.length === 0 ? "Ambil foto pertama." : photos.length === 1 ? "Bagus! Lanjutkan ke foto berikutnya." : "Satu foto lagi untuk melengkapi frame."}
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

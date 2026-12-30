
"use client";

import { useEffect, useRef, useState } from "react";
import "@/app/frame-templates.css";
import {
  Camera,
  ChevronRight,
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

async function composePhotoFrame(
  photoSources: string[],
  coupleNames: string,
  dateLabel: string,
  template: keyof typeof FRAME_STYLES,
  photoCount: 1 | 2 | 3
): Promise<string> {
  const style = FRAME_STYLES[template] || FRAME_STYLES.classic;
  const images = await Promise.all(photoSources.map((source) => new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = source;
  })));

  const canvas = document.createElement("canvas");
  // Standard 4×6 inch portrait print ratio (2:3), at 300 DPI.
  canvas.width = 1200;
  canvas.height = 1800;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");

  ctx.fillStyle = style.background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = style.paper;
  ctx.fillRect(34, 34, 1132, 1732);
  ctx.strokeStyle = style.border;
  ctx.lineWidth = 3;
  ctx.strokeRect(50, 50, 1100, 1700);

  ctx.textAlign = "center";
  ctx.fillStyle = style.accent;
  ctx.font = "600 22px Arial, sans-serif";
  ctx.fillText(style.title, 600, 145);
  ctx.fillStyle = style.ink;
  ctx.font = "italic 48px Georgia, serif";
  ctx.fillText(coupleNames.slice(0, 48), 600, 235);

  // Every captured image is 2:3 portrait. Keep each print slot at the
  // same ratio so the final 4×6 output never turns the photos landscape.
  const slotSizes = {
    1: { width: 760, height: 1140, gap: 0 },
    2: { width: 430, height: 645, gap: 42 },
    3: { width: 300, height: 450, gap: 25 },
  } as const;
  const { width: photoW, height: photoH, gap } = slotSizes[photoCount];
  const totalW = photoCount * photoW + (photoCount - 1) * gap;
  const startX = (canvas.width - totalW) / 2;
  const photoY = photoCount === 1 ? 340 : photoCount === 2 ? 590 : 690;
  const photoPositions = Array.from({ length: photoCount }, (_, index) => ({
    x: startX + index * (photoW + gap),
    y: photoY,
  }));

  images.forEach((image, index) => {
    const { x, y } = photoPositions[index];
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
    ctx.drawImage(image, sx, sy, sw, sh, x, y, photoW, photoH);
    ctx.restore();

    ctx.fillStyle = style.accent;
    ctx.font = "17px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`0${index + 1}`, x + photoW / 2, y + photoH + 27);
  });

  ctx.fillStyle = style.ink;
  ctx.font = "600 19px Arial, sans-serif";
  ctx.fillText(dateLabel.toUpperCase(), 600, 1585);
  ctx.fillStyle = style.accent;
  ctx.font = "16px Arial, sans-serif";
  ctx.fillText("MADE WITH LOVE · EVERMEMORY", 600, 1640);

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
    "welcome" | "name" | "frame" | "camera" | "developing" | "result"
  >("welcome");
  const [guest, setGuest] = useState("");
  const frameTemplate = event.settings?.frame_template || "classic";
  const [photoCount, setPhotoCount] = useState<1 | 2 | 3>(3);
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

    // Capture in the same 2:3 portrait ratio as a standard 4×6 print.
    const width = 1200;
    const height = 1800;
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

    if (nextPhotos.length < photoCount) return;

    stopCamera();
    setBusy(true);
    setMessage("");
    setStep("developing");
    try {
      const framed = await composePhotoFrame(
        nextPhotos,
        event.couple_names,
        dateLabel,
        frameTemplate,
        photoCount
      );
      setPhoto(framed);
      // Give the envelope/developing transition a moment before revealing the print.
      await new Promise((resolve) => window.setTimeout(resolve, 1100));
      setStep("result");
    } catch {
      setCameraError("Frame gagal dibuat. Silakan ulangi sesi foto.");
      setPhotos([]);
      setStep("name");
    } finally {
      setBusy(false);
    }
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
              onClick={() => setStep("frame")}
            >
              Continue <ChevronRight size={17} />
            </button>

            {cameraError && (
              <p className="error-text">{cameraError}</p>
            )}
          </section>
        )}

        {step === "frame" && (
          <section className="guest-welcome guest-frame-step">
            <p className="eyebrow">PERSONALIZE YOUR PRINT</p>
            <h1>How many <em>photos?</em></h1>
            <p>Desain frame tetap mengikuti konsep acara. Pilih jumlah foto yang ingin kamu masukkan.</p>
            <div className="guest-layout-carousel" role="group" aria-label="Pilih jumlah foto">
              {([1, 2, 3] as const).map((count) => (
                <button
                  type="button"
                  key={count}
                  className={`guest-layout-option ${photoCount === count ? "is-selected" : ""}`}
                  onClick={() => setPhotoCount(count)}
                  aria-pressed={photoCount === count}
                >
                  <span className={`guest-layout-preview layout-count-${count}`}>
                    {Array.from({ length: count }, (_, index) => <i key={index} />)}
                  </span>
                  <strong>{count} {count === 1 ? "Photo" : "Photos"}</strong>
                  <small>{photoCount === count ? "Dipilih" : "Pilih layout"}</small>
                </button>
              ))}
            </div>
            <p className="guest-layout-note">Ukuran cetak 4 × 6 inci · Portrait 2:3</p>
            <button className="button button-dark button-full" onClick={startCamera}>Lanjut ke kamera <ChevronRight size={17}/></button>
            <button className="text-link" onClick={() => setStep("name")}>Back</button>
          </section>
        )}

        {step === "camera" && (
          <section className="guest-camera">
            <p className="eyebrow">
              A MOMENT WITH {guest.toUpperCase()} · PHOTO {photos.length + 1} OF {photoCount}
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

            <div className="photo-progress" aria-label={`${photos.length} dari ${photoCount} foto diambil`}>
              {Array.from({ length: photoCount }, (_, index) => <i key={index} className={photos.length > index ? "is-done" : ""} />)}
            </div>
            <p className="muted">
              {photos.length === 0 ? "Ambil foto pertama." : photos.length < photoCount ? `Bagus! Sekarang ambil foto ke-${photos.length + 1}.` : "Menyiapkan hasil fotomu…"}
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

        {step === "developing" && (
          <section className="guest-developing" aria-live="polite">
            <div className="memory-envelope">
              <div className="envelope-card">
                <span className="envelope-monogram">{event.couple_names.split("&").map((part) => part.trim()[0]).join(" & ")}</span>
                <span className="envelope-caption">A MEMORY FOR YOU</span>
              </div>
              <div className="envelope-flap" />
              <div className="envelope-seal">♡</div>
            </div>
            <p className="eyebrow">A LITTLE MEMORY IS DEVELOPING</p>
            <h1>Almost <em>there.</em></h1>
            <p>Menyiapkan hasil fotomu dalam frame kenangan.</p>
          </section>
        )}

        {step === "result" && photo && (
          <section className="guest-welcome">
            <p className="eyebrow">A MEMORY TO KEEP · {photoCount} PHOTO{photoCount > 1 ? "S" : ""}</p>

            <h1>
              Lovely,
              <br />
              <em>{guest}.</em>
            </h1>

            <img
              className="captured-photo framed-result"
              src={photo}
              alt="Your three-photo wedding frame"
            />
            <p className="frame-result-caption">{photoCount} {photoCount === 1 ? "momen" : "momen"} dalam satu frame cetak 4 × 6 inci. Siap disimpan ke galeri privat pasangan.</p>
            {!saved && <button className="text-link frame-retake" onClick={() => { setPhoto(null); setPhotos([]); setMessage(""); startCamera(); }}><RefreshCw size={14}/> Ambil ulang 3 foto</button> }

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

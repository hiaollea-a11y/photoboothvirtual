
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
  P: { label: "Portrait · single photo", format: "portrait", width: 1080, height: 1920, captureCount: 1, positions: [
    {x:299,y:412,w:428,h:987,photoIndex:0},
  ]},
  K: { label: "Wedding frame · two photos", format: "portrait", width: 1080, height: 1920, captureCount: 2, positions: [
    {x:299,y:412,w:428,h:483,photoIndex:0},{x:299,y:915,w:428,h:484,photoIndex:1},
  ]},
  A: { label: "Wedding frame · three photos", format: "portrait", width: 1080, height: 1920, captureCount: 3, positions: [
    {x:299,y:412,w:428,h:323,photoIndex:0},
    {x:299,y:747,w:428,h:321,photoIndex:1},
    {x:299,y:1080,w:428,h:319,photoIndex:2},
  ]},
};

const ORIGINAL_CANVA_FRAME_URL = "https://media.canva.com/v2/document-image/hash:1769074137/height:596/id:DAHfK3TiEdE/type:B/width:335?brand=BAHCdsAggZI&csig=AAAAAAAAAAAAAAAAAAAAABt8gb-ylC8jfW7JU3pM0t-OJDJLg22USCvnCbo2vPef&exp=1798634640&fallback=https%3A%2F%2Fs3.amazonaws.com%2Fstatic.canva.com%2Fdefault_thumbnail.gif%3FX-Amz-Algorithm%3DAWS4-HMAC-SHA256%26X-Amz-Credential%3DAKIAQYCGKMUH3A453UCI%252F20261229%252Fus-east-1%252Fs3%252Faws4_request%26X-Amz-Date%3D20261229T192734Z%26X-Amz-Expires%3D59629%26X-Amz-Signature%3D66679a457b842ae448f44a1c68ef27e8bf506d4cf9c00e8c6debd2bc2f2008e7%26X-Amz-SignedHeaders%3Dhost%26response-expires%3DWed%252C%252030%2520Dec%25202026%252012%253A01%3A23%2520GMT&fallbackstale=T&osig=AAAAAAAAAAAAAAAAAAAAAH6cXiOjfxKDEQ1tlS2DsY2UAE4kkuVdo6KJzFIc0w3v&page=1&signed=brand%2Cfallback%2Cfallbackstale%2Cpage%2Cversion&signer=document-rpc&version=17";

async function composePhotoFrame(
  photoSources: string[],
  coupleNames: string,
  dateLabel: string,
  template: keyof typeof FRAME_STYLES,
  layoutId: string,
  photoFilter: "original" | "mono" | "warm"
): Promise<string> {
  void template;
  const loadImage = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Frame artwork could not be loaded"));
    image.src = src;
  });
  const [frame, photos] = await Promise.all([
    loadImage(ORIGINAL_CANVA_FRAME_URL),
    Promise.all(photoSources.map(loadImage)),
  ]);

  const width = 1080;
  const height = 1920;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas unavailable");

  // Measured against the supplied 1080×1920 Canva artwork.
  // The two printable photo windows are x=299..727, y=412..895 and y=915..1399.
  const slotsByLayout: Record<string, {x:number;y:number;w:number;h:number;photoIndex:number}[]> = {
    P: [
      {x:299,y:412,w:428,h:987,photoIndex:0},
    ],
    K: [
      {x:299,y:412,w:428,h:483,photoIndex:0},
      {x:299,y:915,w:428,h:484,photoIndex:1},
    ],
    A: [
      {x:299,y:412,w:428,h:323,photoIndex:0},
      {x:299,y:747,w:428,h:321,photoIndex:1},
      {x:299,y:1080,w:428,h:319,photoIndex:2},
    ],
  };
  const slots = slotsByLayout[layoutId] || slotsByLayout.K;

  // Render the supplied artwork into a separate overlay. Clearing the
  // placeholder windows here keeps the guest photos on the canvas underneath.
  const overlay = document.createElement("canvas");
  overlay.width = width;
  overlay.height = height;
  const overlayCtx = overlay.getContext("2d", { willReadFrequently: true });
  if (!overlayCtx) throw new Error("Frame overlay unavailable");
  overlayCtx.drawImage(frame,0,0,width,height);
  const imageData = overlayCtx.getImageData(0,0,width,height);
  const data = imageData.data;
  const regions = [{x:299,y:412,w:481,h:483},{x:299,y:915,w:481,h:484}];
  for (const region of regions) {
    const x0=Math.max(0,Math.floor(region.x)), x1=Math.min(width,Math.ceil(region.x+region.w));
    const y0=Math.max(0,Math.floor(region.y)), y1=Math.min(height,Math.ceil(region.y+region.h));
    for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++) data[(y*width+x)*4+3]=0;
    // Restore the original ivory lace and dark film label along the right edge,
    // but discard the stock sky/green placeholder that sits behind that lace.
    for(let y=y0;y<y1;y++) for(let x=727;x<780;x++) {
      const i=(y*width+x)*4, r=data[i], g=data[i+1], b=data[i+2];
      const max=Math.max(r,g,b), min=Math.min(r,g,b), saturation=max-min;
      if ((saturation < 25 && max > 205) || max < 70) data[i+3]=255;
    }
  }
  if (layoutId === "A" || layoutId === "P") {
    for (let y=895; y<915; y++) {
      for (let x=299; x<727; x++) data[(y*width+x)*4+3]=0;
    }
  }
  overlayCtx.putImageData(imageData,0,0);

  const drawCover = (image: HTMLImageElement, x:number,y:number,w:number,h:number) => {
    const ratio = image.width / image.height;
    const target = w / h;
    let sx=0, sy=0, sw=image.width, sh=image.height;
    if (ratio > target) { sw=image.height*target; sx=(image.width-sw)/2; }
    else { sh=image.width/target; sy=(image.height-sh)/2; }
    ctx.save();
    ctx.beginPath(); ctx.rect(x,y,w,h); ctx.clip();
    ctx.filter = photoFilter === "mono" ? "grayscale(1)" : photoFilter === "warm" ? "sepia(.22) saturate(1.12) contrast(1.03)" : "none";
    ctx.drawImage(image,sx,sy,sw,sh,x,y,w,h);
    ctx.restore();
  };

  // Cream backing is visible in the narrow gutters between the three rows.
  ctx.fillStyle = "#f7f0e7";
  ctx.fillRect(299,412,481,987);
  slots.forEach(slot => {
    const source = photos[slot.photoIndex] || photos[0];
    if (source) drawCover(source,slot.x,slot.y,slot.w,slot.h);
  });
  ctx.drawImage(overlay,0,0);
 
  // Replace the printed sample couple title/date with event-specific text.
  // The blank burgundy strip above the footer is repeated to cover only the
  // central typography area while keeping the original corner florals intact.
  for (let y = 1460; y < 1810; y += 20) {
    ctx.drawImage(overlay, 360, 1440, 360, 20, 360, y, 360, 20);
  }

  const names = coupleNames.trim().slice(0,48) || "Bride & Groom";
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#f7eee5";
  ctx.shadowColor = "rgba(30, 8, 12, .18)";
  ctx.shadowBlur = 1;
  ctx.font = '500 64px Georgia, "Times New Roman", serif';
  ctx.fillText(names, 540, 1600, 340);
  ctx.shadowBlur = 0;
  ctx.font = "500 27px Arial, sans-serif";
  ctx.fillText(dateLabel.toUpperCase(), 540, 1690, 340);
  ctx.restore();
  return canvas.toDataURL("image/jpeg",0.94);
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
              } catch (error) {
                console.error("Create memory failed:", error);
                setStep("review");
                setMessage(
                  error instanceof Error
                    ? `Gagal menyusun frame: ${error.message}. Muat ulang halaman lalu coba lagi.`
                    : "Gagal menyusun frame. Muat ulang halaman lalu coba lagi."
                );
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

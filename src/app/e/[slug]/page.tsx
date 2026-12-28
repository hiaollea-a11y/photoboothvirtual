"use client";

import { useRef, useState } from "react";
import { Camera, Check, ChevronRight, Heart, RefreshCw } from "lucide-react";

export default function GuestPhotobooth({ params }: { params: Promise<{ slug: string }> }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [step, setStep] = useState<"welcome"|"name"|"camera"|"result">("welcome");
  const [guest, setGuest] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState("");
  const [stream, setStream] = useState<MediaStream | null>(null);

  async function startCamera() {
    try {
      const media = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
      setStream(media);
      if (videoRef.current) { videoRef.current.srcObject = media; await videoRef.current.play(); }
      setCameraError("");
      setStep("camera");
    } catch {
      setCameraError("We couldn't access your camera. Please allow camera access and try again.");
    }
  }

  function capture() {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !video.videoWidth) return;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.translate(canvas.width, 0);
    context.scale(-1, 1);
    context.drawImage(video, 0, 0);
    const data = canvas.toDataURL("image/jpeg", .9);
    setPhoto(data);
    stream?.getTracks().forEach(track => track.stop());
    setStream(null);
    setStep("result");
  }

  return <main className="guest-page">
    <div className="guest-top"><span className="guest-monogram">A <i>&</i> B</span><span className="eyebrow">OUR WEDDING DAY · 14 FEBRUARY 2027</span></div>
    <div className="guest-content">
      {step === "welcome" && <section className="guest-welcome"><p className="eyebrow">A LITTLE SOMETHING TO REMEMBER</p><h1>Be part of<br/><em>our story.</em></h1><p>We are so happy you are here. Take a photo, keep a moment, and celebrate with us.</p><button className="button button-dark button-full" onClick={()=>setStep("name")}>Let's begin <ChevronRight size={17}/></button></section>}
      {step === "name" && <section className="guest-welcome"><p className="eyebrow">FIRST, INTRODUCE YOURSELF</p><h1>Hello,<br/><em>lovely human.</em></h1><p>What should we call you?</p><input value={guest} onChange={e=>setGuest(e.target.value)} placeholder="Your name" maxLength={40}/><button className="button button-dark button-full" disabled={!guest.trim()} onClick={startCamera}>Continue <ChevronRight size={17}/></button>{cameraError && <p className="error-text">{cameraError}</p>}</section>}
      {step === "camera" && <section className="guest-camera"><p className="eyebrow">A MOMENT WITH {guest.toUpperCase()}</p><h1>Ready when<br/><em>you are.</em></h1><div className="guest-video"><video ref={videoRef} autoPlay playsInline muted/><div className="camera-corners"/></div><button className="shutter" onClick={capture} aria-label="Take photo"><Camera size={23}/></button><p className="muted">Tap the button to capture your photo.</p><button className="text-link" onClick={()=>{stream?.getTracks().forEach(t=>t.stop());setStep("name")}}><RefreshCw size={14}/> Back</button></section>}
      {step === "result" && photo && <section className="guest-welcome"><p className="eyebrow">A MOMENT TO KEEP</p><h1>Lovely,<br/><em>{guest}.</em></h1><img className="captured-photo" src={photo} alt="Your captured memory"/><button className="button button-dark button-full" onClick={()=>{setPhoto(null);startCamera()}}>Take another photo <Camera size={16}/></button><p className="muted guest-private"><Heart size={14}/> Your photo will be privately shared with the couple after submission is connected.</p></section>}
    </div>
    <canvas ref={canvasRef} hidden/>
    <footer className="guest-footer">MADE WITH LOVE · EVERMEMORY</footer>
  </main>;
}

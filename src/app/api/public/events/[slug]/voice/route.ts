import { NextResponse } from "next/server";
import { createHash, randomUUID } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
const ALLOWED = new Set(["audio/webm", "audio/ogg", "audio/mp4", "audio/mpeg"]);
const MAX_AUDIO_BYTES = 10 * 1024 * 1024;

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "Upload service is not configured." }, { status: 503 });
  try {
    const { slug } = await params;
    const form = await request.formData();
    const guestName = String(form.get("guestName") || "").trim().slice(0, 50);
    const consent = form.get("consent") === "true";
    const audio = form.get("audio");
    const duration = Number(form.get("duration") || 0);
    if (!guestName || !consent || !(audio instanceof File)) return NextResponse.json({ error: "Nama, persetujuan, dan rekaman wajib diisi." }, { status: 400 });
    if (!ALLOWED.has(audio.type) || audio.size < 1 || audio.size > MAX_AUDIO_BYTES || duration < 1 || duration > 60) return NextResponse.json({ error: "Rekaman harus berdurasi maksimal 60 detik dan berformat audio yang didukung." }, { status: 400 });
    const { data: event, error: eventError } = await admin.from("events").select("id,status,settings,package_key").eq("slug", slug).single();
    if (eventError || !event || event.status !== "active") return NextResponse.json({ error: "Event tidak ditemukan atau belum aktif." }, { status: 404 });
    if (event.package_key === "bronze" || !(event.settings as Record<string, unknown>)?.allow_voice_message) return NextResponse.json({ error: "Voice message tidak tersedia untuk event ini." }, { status: 403 });
    const maxDuration = Math.max(10, Math.min(60, Number((event.settings as Record<string, unknown>)?.max_voice_duration_seconds || 60)));
    if (duration > maxDuration) return NextResponse.json({ error: `Durasi rekaman maksimal ${maxDuration} detik.` }, { status: 400 });
    const audioBytes = new Uint8Array(await audio.arrayBuffer());
    const startsWith = (signature: string) => signature.split(" ").every((byte, index) => audioBytes[index] === parseInt(byte, 16));
    const isWebm = audioBytes.length > 4 && startsWith("1A 45 DF A3");
    const isOgg = audioBytes.length > 4 && String.fromCharCode(...audioBytes.slice(0, 4)) === "OggS";
    const isMp3 = audioBytes.length > 3 && (String.fromCharCode(...audioBytes.slice(0, 3)) === "ID3" || (audioBytes[0] === 0xff && (audioBytes[1] & 0xe0) === 0xe0));
    const isMp4 = audioBytes.length > 12 && String.fromCharCode(...audioBytes.slice(4, 8)) === "ftyp";
    if (!(isWebm || isOgg || isMp3 || isMp4)) return NextResponse.json({ error: "Isi file bukan rekaman audio yang valid." }, { status: 400 });
    const ip = (request.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim();
    const ipHash = createHash("sha256").update(`${process.env.UPLOAD_RATE_LIMIT_SALT || "evermemory"}:${ip}`).digest("hex");
    const { count } = await admin.from("guest_upload_attempts").select("id", { count: "exact", head: true }).eq("event_id", event.id).eq("ip_hash", ipHash).gte("created_at", new Date(Date.now() - 10 * 60 * 1000).toISOString());
    if ((count || 0) >= 20) return NextResponse.json({ error: "Terlalu banyak percobaan. Silakan tunggu beberapa menit." }, { status: 429 });
    await admin.from("guest_upload_attempts").insert({ event_id: event.id, ip_hash: ipHash });

    const { data: guest, error: guestError } = await admin.from("guests").insert({ event_id: event.id, display_name: guestName, consented_at: new Date().toISOString() }).select("id").single();
    if (guestError || !guest) return NextResponse.json({ error: "Tidak dapat menyimpan data tamu." }, { status: 500 });
    const { data: submission, error: submissionError } = await admin.from("submissions").insert({ event_id: event.id, guest_id: guest.id, status: "approved" }).select("id").single();
    if (submissionError || !submission) { await admin.from("guests").delete().eq("id", guest.id); return NextResponse.json({ error: "Tidak dapat membuat kiriman suara." }, { status: 500 }); }
    const ext = audio.type === "audio/ogg" ? "ogg" : audio.type === "audio/mp4" ? "m4a" : audio.type === "audio/mpeg" ? "mp3" : "webm";
    const path = `${event.id}/${submission.id}/${randomUUID()}.${ext}`;
    const { error: uploadError } = await admin.storage.from("event-photos").upload(path, audioBytes, { contentType: audio.type, upsert: false });
    if (uploadError) { await admin.from("submissions").delete().eq("id", submission.id); return NextResponse.json({ error: "Rekaman gagal diunggah." }, { status: 500 }); }
    const { error: rowError } = await admin.from("voice_messages").insert({ submission_id: submission.id, event_id: event.id, storage_path: path, duration_seconds: Math.round(duration) });
    if (rowError) { await admin.storage.from("event-photos").remove([path]); await admin.from("submissions").delete().eq("id", submission.id); return NextResponse.json({ error: "Tidak dapat menyimpan rekaman." }, { status: 500 }); }
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Terjadi kesalahan saat menyimpan voice message." }, { status: 500 });
  }
}

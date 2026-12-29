import { NextResponse } from "next/server";
import { createHash, randomUUID } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const ALLOWED = new Set([
  "audio/webm",
  "audio/ogg",
  "audio/mp4",
  "audio/mpeg",
]);

const MAX_AUDIO_BYTES = 4 * 1024 * 1024;
const MAX_REQUEST_BYTES = 4.25 * 1024 * 1024;

function getIpHash(request: Request) {
  const ip =
    request.headers.get("x-real-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    "unknown";

  const salt =
    process.env.UPLOAD_RATE_LIMIT_SALT ||
    process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!salt) return null;

  return createHash("sha256")
    .update(`${salt}:${ip}`)
    .digest("hex");
}

function hasValidAudioSignature(bytes: Uint8Array, mime: string) {
  const startsWithText = (value: string) =>
    String.fromCharCode(...bytes.slice(0, value.length)) === value;

  if (mime === "audio/webm") {
    return bytes.length >= 4 &&
      bytes[0] === 0x1a &&
      bytes[1] === 0x45 &&
      bytes[2] === 0xdf &&
      bytes[3] === 0xa3;
  }

  if (mime === "audio/ogg") {
    return bytes.length >= 4 && startsWithText("OggS");
  }

  if (mime === "audio/mpeg") {
    return bytes.length >= 3 && (
      startsWithText("ID3") ||
      (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)
    );
  }

  if (mime === "audio/mp4") {
    return bytes.length >= 12 &&
      String.fromCharCode(...bytes.slice(4, 8)) === "ftyp";
  }

  return false;
}

async function readBoundedRequest(request: Request, maxBytes: number): Promise<Request | null> {
  if (!request.body) return null;

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }

  const headers = new Headers(request.headers);
  headers.delete("content-length");

  return new Request(request.url, {
    method: request.method,
    headers,
    body: body as BodyInit,
  });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const admin = createAdminClient();

  if (!admin) {
    return NextResponse.json(
      { error: "Upload service is not configured." },
      { status: 503 }
    );
  }

  try {
    const contentType = request.headers.get("content-type") || "";

    if (!contentType.toLowerCase().includes("multipart/form-data")) {
      return NextResponse.json(
        { error: "Format request tidak valid." },
        { status: 415 }
      );
    }

    const contentLengthHeader = request.headers.get("content-length");
    const contentLength = contentLengthHeader === null ? null : Number(contentLengthHeader);

    if (
      (contentLengthHeader !== null && (!Number.isSafeInteger(contentLength) || contentLength! < 0)) ||
      (contentLength !== null && contentLength > MAX_REQUEST_BYTES)
    ) {
      return NextResponse.json(
        { error: "Ukuran request terlalu besar atau tidak valid." },
        { status: 413 }
      );
    }

    const { slug } = await params;

    const { data: event, error: eventError } = await admin
      .from("events")
      .select("id,status,settings,package_key")
      .eq("slug", slug)
      .single();

    if (eventError || !event || event.status !== "active") {
      return NextResponse.json(
        { error: "Event tidak ditemukan atau belum aktif." },
        { status: 404 }
      );
    }

    const settings = (event.settings || {}) as Record<string, unknown>;

    if (settings.allow_voice_message !== true) {
      return NextResponse.json(
        { error: "Voice message tidak tersedia untuk event ini." },
        { status: 403 }
      );
    }

    if (!event.package_key) {
      return NextResponse.json(
        { error: "Paket event tidak ditemukan." },
        { status: 403 }
      );
    }

    const { data: eventPackage, error: packageError } = await admin
      .from("event_packages")
      .select("features")
      .eq("package_key", event.package_key)
      .eq("is_active", true)
      .single();

    const features = (eventPackage?.features || {}) as Record<string, unknown>;

    if (
      packageError ||
      !eventPackage ||
      features.voice_messages !== true
    ) {
      return NextResponse.json(
        { error: "Paket event ini tidak mencakup fitur voice message." },
        { status: 403 }
      );
    }

    const ipHash = getIpHash(request);

    if (!ipHash) {
      return NextResponse.json(
        { error: "Konfigurasi keamanan upload belum lengkap." },
        { status: 503 }
      );
    }

    const { data: allowed, error: limitError } = await admin.rpc(
      "consume_guest_upload_attempt",
      {
        p_event_id: event.id,
        p_ip_hash: ipHash,
        p_max_attempts: 20,
        p_window_seconds: 600,
      }
    );

    if (limitError) {
      return NextResponse.json(
        { error: "Layanan upload sedang bermasalah. Silakan coba lagi." },
        { status: 503 }
      );
    }

    if (allowed !== true) {
      return NextResponse.json(
        { error: "Terlalu banyak percobaan. Silakan tunggu beberapa menit." },
        { status: 429 }
      );
    }

    const boundedRequest = await readBoundedRequest(request, MAX_REQUEST_BYTES);
    if (!boundedRequest) {
      return NextResponse.json(
        { error: "Ukuran request terlalu besar atau tidak valid." },
        { status: 413 }
      );
    }

    const form = await boundedRequest.formData();
    const guestName = String(form.get("guestName") || "").trim().slice(0, 50);
    const consent = form.get("consent") === "true";
    const audio = form.get("audio");
    const duration = Number(form.get("duration") || 0);

    if (!guestName || !consent || !(audio instanceof File)) {
      return NextResponse.json(
        { error: "Nama, persetujuan, dan rekaman wajib diisi." },
        { status: 400 }
      );
    }

    if (
      !ALLOWED.has(audio.type) ||
      audio.size < 1 ||
      audio.size > MAX_AUDIO_BYTES ||
      !Number.isFinite(duration) ||
      duration < 1 ||
      duration > 60
    ) {
      return NextResponse.json(
        { error: "Rekaman harus berdurasi maksimal 60 detik, berukuran maksimal 4 MB, dan berformat audio yang didukung." },
        { status: 400 }
      );
    }

    const maxDuration = Math.max(
      10,
      Math.min(60, Number(settings.max_voice_duration_seconds || 60))
    );

    if (duration > maxDuration) {
      return NextResponse.json(
        { error: `Durasi rekaman maksimal ${maxDuration} detik.` },
        { status: 400 }
      );
    }

    const audioBytes = new Uint8Array(await audio.arrayBuffer());

    if (!hasValidAudioSignature(audioBytes, audio.type)) {
      return NextResponse.json(
        { error: "Isi file bukan rekaman audio yang valid." },
        { status: 400 }
      );
    }

    const { data: guest, error: guestError } = await admin
      .from("guests")
      .insert({
        event_id: event.id,
        display_name: guestName,
        consented_at: new Date().toISOString(),
      })
      .select("id")
      .single();

    if (guestError || !guest) {
      return NextResponse.json(
        { error: "Tidak dapat menyimpan data tamu." },
        { status: 500 }
      );
    }

    const { data: submission, error: submissionError } = await admin
      .from("submissions")
      .insert({
        event_id: event.id,
        guest_id: guest.id,
        status: "approved",
      })
      .select("id")
      .single();

    if (submissionError || !submission) {
      await admin.from("guests").delete().eq("id", guest.id);

      return NextResponse.json(
        { error: "Tidak dapat membuat kiriman suara." },
        { status: 500 }
      );
    }

    const ext =
      audio.type === "audio/ogg"
        ? "ogg"
        : audio.type === "audio/mp4"
          ? "m4a"
          : audio.type === "audio/mpeg"
            ? "mp3"
            : "webm";

    const path = `${event.id}/${submission.id}/${randomUUID()}.${ext}`;

    const { error: uploadError } = await admin.storage
      .from("event-photos")
      .upload(path, audioBytes, {
        contentType: audio.type,
        upsert: false,
      });

    if (uploadError) {
      await admin.from("submissions").delete().eq("id", submission.id);
      await admin.from("guests").delete().eq("id", guest.id);

      return NextResponse.json(
        { error: "Rekaman gagal diunggah." },
        { status: 500 }
      );
    }

    const { error: rowError } = await admin
      .from("voice_messages")
      .insert({
        submission_id: submission.id,
        event_id: event.id,
        storage_path: path,
        duration_seconds: Math.round(duration),
      });

    if (rowError) {
      await admin.storage.from("event-photos").remove([path]);
      await admin.from("submissions").delete().eq("id", submission.id);
      await admin.from("guests").delete().eq("id", guest.id);

      return NextResponse.json(
        { error: "Tidak dapat menyimpan rekaman." },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Terjadi kesalahan saat menyimpan voice message." },
      { status: 500 }
    );
  }
}

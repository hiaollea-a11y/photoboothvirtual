import { NextResponse } from "next/server";
import { createHash, randomUUID } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const MAX_PHOTO_BYTES = 4 * 1024 * 1024;
const MAX_REQUEST_BYTES = 4.25 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);

function hasValidImageSignature(bytes: Uint8Array, mime: string) {
  if (mime === "image/jpeg") {
    return bytes.length >= 3 &&
      bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }

  if (mime === "image/png") {
    const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    return signature.every((byte, index) => bytes[index] === byte);
  }

  if (mime === "image/webp") {
    return bytes.length >= 12 &&
      String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
      String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  }

  return false;
}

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
      .select("id,status,settings")
      .eq("slug", slug)
      .single();

    if (eventError || !event || event.status !== "active") {
      return NextResponse.json(
        { error: "Event tidak ditemukan atau belum aktif." },
        { status: 404 }
      );
    }

    const settings = (event.settings || {}) as Record<string, unknown>;

    if (settings.allow_camera === false) {
      return NextResponse.json(
        { error: "Photobooth sedang dinonaktifkan oleh pemilik event." },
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
    const primaryPhoto = form.get("photo");

    if (!guestName || !consent || !(primaryPhoto instanceof File)) {
      return NextResponse.json(
        { error: "Nama, persetujuan, dan foto wajib diisi." },
        { status: 400 }
      );
    }

    const maxPhotos = Math.max(
      1,
      Math.min(5, Number(settings.max_photos_per_submission || 3))
    );

    const extraPhotos = form
      .getAll("photos")
      .filter((item): item is File => item instanceof File);

    const files = [primaryPhoto, ...extraPhotos];

    if (files.length > maxPhotos) {
      return NextResponse.json(
        { error: `Maksimal ${maxPhotos} foto dalam satu kiriman.` },
        { status: 400 }
      );
    }

    const prepared: Array<{ file: File; bytes: Uint8Array }> = [];
    let totalBytes = 0;

    for (const file of files) {
      if (
        !ALLOWED.has(file.type) ||
        file.size < 1 ||
        file.size > MAX_PHOTO_BYTES
      ) {
        return NextResponse.json(
          { error: "Foto harus JPG, PNG, atau WebP dengan ukuran maksimal 4 MB per foto." },
          { status: 400 }
        );
      }

      totalBytes += file.size;

      if (totalBytes > MAX_REQUEST_BYTES - 64 * 1024) {
        return NextResponse.json(
          { error: "Total ukuran foto terlalu besar. Silakan kurangi ukuran atau jumlah foto." },
          { status: 413 }
        );
      }

      const bytes = new Uint8Array(await file.arrayBuffer());

      if (!hasValidImageSignature(bytes, file.type)) {
        return NextResponse.json(
          { error: "Isi salah satu file bukan gambar yang valid." },
          { status: 400 }
        );
      }

      prepared.push({ file, bytes });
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
        { error: "Tidak dapat membuat kiriman foto." },
        { status: 500 }
      );
    }

    const savedPaths: string[] = [];

    for (const item of prepared) {
      const ext =
        item.file.type === "image/png"
          ? "png"
          : item.file.type === "image/webp"
            ? "webp"
            : "jpg";

      const path = `${event.id}/${submission.id}/${randomUUID()}.${ext}`;

      const { error: uploadError } = await admin.storage
        .from("event-photos")
        .upload(path, item.bytes, {
          contentType: item.file.type,
          upsert: false,
        });

      if (uploadError) continue;

      const { error: rowError } = await admin
        .from("photo_assets")
        .insert({
          submission_id: submission.id,
          event_id: event.id,
          storage_path: path,
          mime_type: item.file.type,
          size_bytes: item.file.size,
        });

      if (rowError) {
        await admin.storage.from("event-photos").remove([path]);
        continue;
      }

      savedPaths.push(path);
    }

    if (savedPaths.length === 0) {
      await admin.from("submissions").delete().eq("id", submission.id);
      await admin.from("guests").delete().eq("id", guest.id);

      return NextResponse.json(
        { error: "Foto gagal disimpan. Silakan coba lagi." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      saved: savedPaths.length,
    });
  } catch {
    return NextResponse.json(
      { error: "Terjadi kesalahan saat mengunggah foto." },
      { status: 500 }
    );
  }
}

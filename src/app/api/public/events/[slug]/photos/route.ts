import { NextResponse } from "next/server";
import { createHash, randomUUID } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "Upload service is not configured." }, { status: 503 });
  try {
    const { slug } = await params;
    const form = await request.formData();
    const guestName = String(form.get("guestName") || "").trim().slice(0, 50);
    const consent = form.get("consent") === "true";
    const file = form.get("photo");
    if (!guestName || !consent || !(file instanceof File)) return NextResponse.json({ error: "Nama, persetujuan, dan foto wajib diisi." }, { status: 400 });
    if (!ALLOWED.has(file.type) || file.size < 1 || file.size > MAX_PHOTO_BYTES) return NextResponse.json({ error: "Foto harus JPG, PNG, atau WebP dengan ukuran maksimal 8 MB." }, { status: 400 });

    const { data: event, error: eventError } = await admin.from("events").select("id,status,settings").eq("slug", slug).single();
    if (eventError || !event || event.status !== "active") return NextResponse.json({ error: "Event tidak ditemukan atau belum aktif." }, { status: 404 });
    if ((event.settings as Record<string, unknown>)?.allow_camera === false) return NextResponse.json({ error: "Photobooth sedang dinonaktifkan oleh pemilik event." }, { status: 403 });
    const photoBytes = new Uint8Array(await file.arrayBuffer());
    const isJpeg = photoBytes[0] === 0xff && photoBytes[1] === 0xd8 && photoBytes[2] === 0xff;
    const isPng = photoBytes.length > 8 && photoBytes[0] === 0x89 && photoBytes[1] === 0x50 && photoBytes[2] === 0x4e && photoBytes[3] === 0x47;
    const isWebp = photoBytes.length > 12 && String.fromCharCode(...photoBytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...photoBytes.slice(8, 12)) === "WEBP";
    if (!(isJpeg || isPng || isWebp)) return NextResponse.json({ error: "Isi file bukan gambar yang valid." }, { status: 400 });
    const ip = (request.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim();
    const ipHash = createHash("sha256").update(`${process.env.UPLOAD_RATE_LIMIT_SALT || "evermemory"}:${ip}`).digest("hex");
    const { count } = await admin.from("guest_upload_attempts").select("id", { count: "exact", head: true }).eq("event_id", event.id).eq("ip_hash", ipHash).gte("created_at", new Date(Date.now() - 10 * 60 * 1000).toISOString());
    if ((count || 0) >= 20) return NextResponse.json({ error: "Terlalu banyak percobaan. Silakan tunggu beberapa menit." }, { status: 429 });
    await admin.from("guest_upload_attempts").insert({ event_id: event.id, ip_hash: ipHash });

    const maxPhotos = Math.max(1, Math.min(5, Number((event.settings as Record<string, unknown>)?.max_photos_per_submission || 3)));
    const files = [file, ...form.getAll("photos").filter((item): item is File => item instanceof File)].slice(0, maxPhotos);
    const { data: guest, error: guestError } = await admin.from("guests").insert({ event_id: event.id, display_name: guestName, consented_at: new Date().toISOString() }).select("id").single();
    if (guestError || !guest) return NextResponse.json({ error: "Tidak dapat menyimpan data tamu." }, { status: 500 });
    const { data: submission, error: submissionError } = await admin.from("submissions").insert({ event_id: event.id, guest_id: guest.id, status: "approved" }).select("id").single();
    if (submissionError || !submission) { await admin.from("guests").delete().eq("id", guest.id); return NextResponse.json({ error: "Tidak dapat membuat kiriman foto." }, { status: 500 }); }

    const saved: string[] = [];
    for (const image of files) {
      if (!ALLOWED.has(image.type) || image.size < 1 || image.size > MAX_PHOTO_BYTES) continue;
      const ext = image.type === "image/png" ? "png" : image.type === "image/webp" ? "webp" : "jpg";
      const path = `${event.id}/${submission.id}/${randomUUID()}.${ext}`;
      const bytes = image === file ? photoBytes : new Uint8Array(await image.arrayBuffer());
      const { error: uploadError } = await admin.storage.from("event-photos").upload(path, bytes, { contentType: image.type, upsert: false });
      if (uploadError) continue;
      const { error: rowError } = await admin.from("photo_assets").insert({ submission_id: submission.id, event_id: event.id, storage_path: path, mime_type: image.type, size_bytes: image.size });
      if (rowError) { await admin.storage.from("event-photos").remove([path]); continue; }
      saved.push(path);
    }
    if (!saved.length) {
      await admin.from("submissions").delete().eq("id", submission.id);
      return NextResponse.json({ error: "Foto gagal disimpan. Silakan coba lagi." }, { status: 500 });
    }
    return NextResponse.json({ success: true, saved: saved.length });
  } catch {
    return NextResponse.json({ error: "Terjadi kesalahan saat mengunggah foto." }, { status: 500 });
  }
}

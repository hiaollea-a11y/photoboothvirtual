import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient, isConfiguredAdmin } from "@/lib/supabase/admin";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await createClient();
  const admin = createAdminClient();
  if (!session || !admin) return NextResponse.json({ error: "Layanan belum dikonfigurasi." }, { status: 503 });
  const { data: { user } } = await session.auth.getUser();
  if (!user) return NextResponse.json({ error: "Silakan login kembali." }, { status: 401 });

  const { id } = await params;
  const { data: event } = await session.from("events").select("id,organization_id,settings").eq("id", id).maybeSingle();
  if (!event) return NextResponse.json({ error: "Event tidak ditemukan." }, { status: 404 });
  const { data: membership } = await session.from("memberships").select("role").eq("user_id", user.id).eq("organization_id", event.organization_id).in("role", ["owner", "admin"]).maybeSingle();
  if (!membership && !isConfiguredAdmin(user.email)) return NextResponse.json({ error: "Akses event ditolak." }, { status: 403 });

  try {
    const form = await request.formData();
    const file = form.get("photo");
    const photoPosition = String(form.get("photoPosition") || "center");
    if (!(file instanceof File)) return NextResponse.json({ error: "Pilih foto pasangan terlebih dahulu." }, { status: 400 });
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 8 * 1024 * 1024) {
      return NextResponse.json({ error: "Gunakan JPG, PNG, atau WebP maksimal 8 MB." }, { status: 400 });
    }
    if (!["center", "top", "bottom"].includes(photoPosition)) return NextResponse.json({ error: "Posisi foto tidak valid." }, { status: 400 });

    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const path = `${id}/couple-profile-${Date.now()}.${ext}`;
    const bytes = new Uint8Array(await file.arrayBuffer());
    const { error: uploadError } = await admin.storage.from("event-artworks").upload(path, bytes, { contentType: file.type, upsert: true });
    if (uploadError) return NextResponse.json({ error: "Foto pasangan gagal diunggah. Pastikan bucket event-artworks sudah tersedia." }, { status: 500 });
    const { data: publicData } = admin.storage.from("event-artworks").getPublicUrl(path);
    const settings = (event.settings || {}) as Record<string, unknown>;
    const previous = (settings.couple_profile || {}) as Record<string, unknown>;
    const couple_profile = { ...previous, photo_url: publicData.publicUrl, photo_path: path, photo_position: photoPosition };
    const { error: updateError } = await admin.from("events").update({ settings: { ...settings, couple_profile }, updated_at: new Date().toISOString() }).eq("id", id);
    if (updateError) return NextResponse.json({ error: "Foto terunggah, tetapi profil event gagal diperbarui." }, { status: 500 });
    return NextResponse.json({ success: true, photo_url: publicData.publicUrl, photo_path: path });
  } catch {
    return NextResponse.json({ error: "Foto tidak dapat diproses." }, { status: 400 });
  }
}

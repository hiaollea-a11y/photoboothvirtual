import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient, isConfiguredAdmin } from "@/lib/supabase/admin";

const layouts = ["one", "two", "three"] as const;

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
  const adminUser = isConfiguredAdmin(user.email);
  if (!membership && !adminUser) return NextResponse.json({ error: "Akses event ditolak." }, { status: 403 });

  // Custom artwork is unlocked only when the linked paid order contains custom_frame.
  const { data: order } = await admin.from("event_orders").select("addon_items,status").eq("event_id", id).maybeSingle();
  const purchased = Array.isArray(order?.addon_items) && order.addon_items.some((item: { addon_key?: string; quantity?: number }) => item.addon_key === "custom_frame" && Number(item.quantity || 0) > 0);
  if (!adminUser && (!order || !["active", "paid"].includes(order.status) || !purchased)) {
    return NextResponse.json({ error: "Fitur Custom Artwork hanya tersedia untuk event dengan add-on Custom Desain Frame." }, { status: 403 });
  }

  try {
    const form = await request.formData();
    const layout = String(form.get("layout") || "");
    const file = form.get("artwork");
    if (!layouts.includes(layout as typeof layouts[number]) || !(file instanceof File)) {
      return NextResponse.json({ error: "Pilih layout dan file artwork yang valid." }, { status: 400 });
    }
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 8 * 1024 * 1024) {
      return NextResponse.json({ error: "Gunakan PNG, JPG, atau WebP maksimal 8 MB." }, { status: 400 });
    }
    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const path = `${id}/${layout}-${Date.now()}.${ext}`;
    const bytes = new Uint8Array(await file.arrayBuffer());
    const { error: uploadError } = await admin.storage.from("event-artworks").upload(path, bytes, { contentType: file.type, upsert: true });
    if (uploadError) return NextResponse.json({ error: "Artwork gagal diunggah." }, { status: 500 });
    const { data: publicData } = admin.storage.from("event-artworks").getPublicUrl(path);
    const current = (event.settings || {}) as Record<string, unknown>;
    const artworks = (current.custom_artworks || {}) as Record<string, unknown>;
    const nextSettings = { ...current, custom_artworks: { ...artworks, [layout]: { url: publicData.publicUrl, path, uploaded_at: new Date().toISOString() } } };
    const { error: updateError } = await admin.from("events").update({ settings: nextSettings, updated_at: new Date().toISOString() }).eq("id", id);
    if (updateError) return NextResponse.json({ error: "Artwork terunggah, tetapi pengaturan event gagal diperbarui." }, { status: 500 });
    return NextResponse.json({ success: true, artwork: nextSettings.custom_artworks && (nextSettings.custom_artworks as Record<string, unknown>)[layout] });
  } catch {
    return NextResponse.json({ error: "File artwork tidak dapat diproses." }, { status: 400 });
  }
}

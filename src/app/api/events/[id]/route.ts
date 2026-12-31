import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { readBoundedBody } from "@/lib/http/read-bounded-body";

const schema = z.object({
  couple_names: z.string().trim().min(2).max(100),
  event_date: z.string().nullable(),
  welcome_title: z.string().trim().max(100).nullable(),
  welcome_message: z.string().trim().max(500).nullable(),
  settings: z.object({
    allow_camera: z.boolean(), allow_voice_message: z.boolean(), allow_guest_download: z.boolean(),
    max_photos_per_submission: z.number().int().min(1).max(5), max_voice_duration_seconds: z.number().int().min(10).max(60),
    gallery_visibility: z.literal("private"),
    frame_template: z.enum(["classic", "editorial", "botanical", "burgundy", "mono", "love-1", "love-2", "love-3"]),
    wedding_theme: z.enum(["classic", "editorial", "botanical", "burgundy", "mono"]).default("classic"),
    couple_profile: z.object({ photo_url: z.string().url().nullable().optional(), photo_position: z.enum(["center", "top", "bottom"]).optional() }).optional(),
    custom_artworks: z.record(z.string(), z.unknown()).optional(),
  }),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  if (!supabase) return NextResponse.json({ error: "Supabase belum dikonfigurasi." }, { status: 503 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Silakan login kembali." }, { status: 401 });
  try {
    const { id } = await params;
    const bounded = await readBoundedBody(request, 32 * 1024);
    if (bounded.tooLarge || !bounded.body) {
      return NextResponse.json({ error: "Permintaan terlalu besar." }, { status: 413 });
    }
    const bodyRequest = new Request(request.url, {
      method: "PATCH",
      headers: request.headers,
      body: bounded.body,
    });
    const body = schema.parse(await bodyRequest.json());
    const { data: event } = await supabase
      .from("events")
      .select("id,organization_id")
      .eq("id", id)
      .maybeSingle();

    if (!event) {
      return NextResponse.json({ error: "Event tidak ditemukan." }, { status: 404 });
    }

    const { data: membership } = await supabase
      .from("memberships")
      .select("organization_id")
      .eq("user_id", user.id)
      .eq("organization_id", event.organization_id)
      .in("role", ["owner", "admin"])
      .maybeSingle();

    if (!membership) {
      return NextResponse.json({ error: "Akses workspace ditolak." }, { status: 403 });
    }

    const { data, error } = await supabase
      .from("events")
      .update({ ...body, updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("organization_id", event.organization_id)
      .select("id")
      .single();
    if (error || !data) return NextResponse.json({ error: "Perubahan event gagal disimpan." }, { status: 400 });
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({ error: "Periksa kembali data pengaturan." }, { status: 400 });
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
}

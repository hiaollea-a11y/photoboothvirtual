import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { GuestPhotobooth } from "@/components/guest-photobooth";

export const dynamic = "force-dynamic";

export default async function GuestEventPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (slug === "alya-bima") {
    return <GuestPhotobooth event={{ id: "demo", slug, couple_names: "Alya & Bima", event_date: "2027-02-14", welcome_title: "Be part of our story.", welcome_message: "We are so happy you are here. Take a photo and celebrate with us.", status: "demo", package_key: "gold", settings: { allow_camera: true, allow_voice_message: true, max_voice_duration_seconds: 60 } }} demo />;
  }
  const admin = createAdminClient();
  if (!admin) notFound();
  const { data: event } = await admin.from("events").select("id,slug,couple_names,event_date,welcome_title,welcome_message,status,settings,package_key").eq("slug", slug).maybeSingle();
  if (!event || event.status !== "active") notFound();
  return <GuestPhotobooth event={event} />;
}

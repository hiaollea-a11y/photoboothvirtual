import { DashboardShell } from "@/components/dashboard-shell";
import { EventSettingsForm } from "@/components/event-settings-form";
import { getWorkspaceContext } from "@/lib/supabase/workspace";
import { createAdminClient } from "@/lib/supabase/admin";

export default async function SettingsPage() {
  const { supabase, organizationId } = await getWorkspaceContext();
  const { data: event } = supabase && organizationId ? await supabase.from("events").select("id,couple_names,event_date,welcome_title,welcome_message,settings,status,package_key").eq("organization_id", organizationId).in("status", ["draft", "scheduled", "active"]).order("created_at", { ascending: false }).limit(1).maybeSingle() : { data: null };
  let customArtworkEnabled = false;
  if (event?.id) {
    const admin = createAdminClient();
    if (admin) {
      const { data: order } = await admin.from("event_orders").select("addon_items,status").eq("event_id", event.id).maybeSingle();
      customArtworkEnabled = ["active", "paid"].includes(order?.status || "") && Array.isArray(order?.addon_items) && order.addon_items.some((item: { addon_key?: string; quantity?: number }) => item.addon_key === "custom_frame" && Number(item.quantity || 0) > 0);
    }
  }
  return <DashboardShell title="Make it yours." subtitle="Set the tone for your guests’ photobooth experience.">
    {event ? <EventSettingsForm event={event as { id: string; couple_names: string; event_date: string | null; welcome_title: string | null; welcome_message: string | null; settings: Record<string, unknown>; package_key: string | null }} customArtworkEnabled={customArtworkEnabled}/> : <div className="empty-state"><h2>No active event to customise.</h2><p>Pengaturan akan tersedia setelah paketmu diverifikasi dan event dibuat.</p></div>}
  </DashboardShell>;
}

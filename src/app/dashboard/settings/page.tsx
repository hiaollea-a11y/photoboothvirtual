import { DashboardShell } from "@/components/dashboard-shell";
import { EventSettingsForm } from "@/components/event-settings-form";
import { getWorkspaceContext } from "@/lib/supabase/workspace";

export default async function SettingsPage() {
  const { supabase, organizationId } = await getWorkspaceContext();
  const { data: event } = supabase && organizationId ? await supabase.from("events").select("id,couple_names,event_date,welcome_title,welcome_message,settings,status,package_key").eq("organization_id", organizationId).in("status", ["draft", "scheduled", "active"]).order("created_at", { ascending: false }).limit(1).maybeSingle() : { data: null };
  return <DashboardShell title="Make it yours." subtitle="Set the tone for your guests’ photobooth experience.">
    {event ? <EventSettingsForm event={event as { id: string; couple_names: string; event_date: string | null; welcome_title: string | null; welcome_message: string | null; settings: Record<string, unknown>; package_key: string | null }}/> : <div className="empty-state"><h2>No active event to customise.</h2><p>Pengaturan akan tersedia setelah paketmu diverifikasi dan event dibuat.</p></div>}
  </DashboardShell>;
}

import { CalendarDays, Plus } from "lucide-react";
import { DashboardShell } from "@/components/dashboard-shell";

export default function EventsPage() {
  return <DashboardShell title="Your events." subtitle="Every celebration, thoughtfully brought together.">
    <div className="page-toolbar"><div><p className="eyebrow">EVENT MANAGEMENT</p><h2>All events</h2></div><button className="button button-dark"><Plus size={16}/> Create event</button></div>
    <article className="event-list-card"><div className="event-thumb"><span> A <i>&</i> B </span><small>14 FEBRUARY 2027</small></div><div className="event-list-info"><span className="pill pill-muted">DRAFT PREVIEW</span><h3>Alya & Bima</h3><p><CalendarDays size={14}/> 14 February 2027 · Jakarta, Indonesia</p><span className="muted small">Guest page · /e/alya-bima</span></div><button className="text-link">Manage →</button></article>
    <div className="empty-hint">This is sample event content for the UI foundation. Connect Supabase to create and manage real events.</div>
  </DashboardShell>;
}

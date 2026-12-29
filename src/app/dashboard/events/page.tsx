
import Link from "next/link";
import { CalendarDays, ExternalLink, QrCode } from "lucide-react";
import { DashboardShell } from "@/components/dashboard-shell";
import { getWorkspaceContext } from "@/lib/supabase/workspace";

export default async function EventsPage() {
  const { supabase, organizationId } = await getWorkspaceContext();

  const { data: events } =
    supabase && organizationId
      ? await supabase
          .from("events")
          .select(
            "id,slug,couple_names,event_date,status,package_key,created_at"
          )
          .eq("organization_id", organizationId)
          .order("created_at", { ascending: false })
      : { data: [] };

  return (
    <DashboardShell
      title="Your events."
      subtitle="Every celebration, thoughtfully brought together."
    >
      <div className="page-toolbar">
        <div>
          <p className="eyebrow">EVENT MANAGEMENT</p>
          <h2>All events</h2>
        </div>

        <Link className="button button-dark" href="/#pricing">
          Explore packages
        </Link>
      </div>

      {events?.length ? (
        <div className="real-event-list">
          {events.map((event) => {
            const url = `${
              process.env.NEXT_PUBLIC_APP_URL ||
              "https://photoboothvirtual-phi.vercel.app"
            }/e/${event.slug}`;

            const qr = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(
              url
            )}`;

            return (
              <article className="real-event-card" key={event.id}>
                <div className="event-thumb">
                  <span>
                    {event.couple_names
                      .split("&")
                      .map((x: string) => x.trim()[0])
                      .join(" & ")}
                  </span>
                  <small>
                    {event.event_date || "DATE TO BE CONFIRMED"}
                  </small>
                </div>

                <div className="real-event-info">
                  <span className={`order-status status-${event.status}`}>
                    {event.status}
                  </span>

                  <h3>{event.couple_names}</h3>

                  <p>
                    <CalendarDays size={14} />{" "}
                    {event.event_date || "Tanggal belum ditentukan"} ·{" "}
                    {(event.package_key || "").toUpperCase()}
                  </p>

                  <span className="small-muted">/e/{event.slug}</span>

                  <div className="real-event-actions">
                    <Link href={`/e/${event.slug}`} target="_blank">
                      <ExternalLink size={14} /> Guest page
                    </Link>

                    <Link href="/dashboard/settings">
                      Edit settings
                    </Link>
                  </div>
                </div>

                <div className="event-qr-mini">
                  <img src={qr} alt={`QR ${event.couple_names}`} />
                  <span>
                    <QrCode size={13} /> Event QR
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="empty-state">
          <p className="eyebrow">YOUR FIRST CHAPTER</p>
          <h2>Belum ada event.</h2>
          <p>
            Event akan dibuat dan ditautkan ke akunmu setelah admin
            memverifikasi pesanan WhatsApp.
          </p>
          <Link href="/#pricing" className="button button-dark">
            Lihat paket
          </Link>
        </div>
      )}

      <p className="empty-hint">
        Event yang sudah selesai tetap tersimpan dalam riwayat akun.
        Satu workspace hanya dapat memiliki satu event yang belum selesai.
      </p>
    </DashboardShell>
  );
}

import Link from "next/link";
import { ArrowUpRight, CalendarDays, Camera, Images, Mic2, QrCode } from "lucide-react";
import { DashboardShell } from "@/components/dashboard-shell";
import { getWorkspaceContext } from "@/lib/supabase/workspace";

const money = (n: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);

export default async function DashboardPage() {
  const { supabase, organizationId, user } = await getWorkspaceContext();
  if (!supabase || !user) return <DashboardShell title="Welcome to Evermemory." subtitle="Hubungkan akun untuk mulai mengelola kenangan."><div className="empty-state">Supabase belum dikonfigurasi.</div></DashboardShell>;
  if (!organizationId) return <DashboardShell title="Workspace belum tersedia." subtitle="Akun berhasil login, tetapi workspace belum dibuat."><div className="empty-state"><h2>Workspace belum ditemukan.</h2><p>Pastikan trigger on_auth_user_created sudah aktif di Supabase, lalu logout dan daftar/login kembali.</p></div></DashboardShell>;
  const { data: events } = await supabase.from("events").select("id,slug,couple_names,event_date,status,package_key").eq("organization_id", organizationId).order("created_at", { ascending: false });
  const event = (events || []).find(item => ["draft", "scheduled", "active"].includes(item.status)) || events?.[0] || null;
  let photos = 0; let voices = 0;
  if (event) {
    const [{ count: photoCount }, { count: voiceCount }] = await Promise.all([
      supabase.from("photo_assets").select("id", { count: "exact", head: true }).eq("event_id", event.id),
      supabase.from("voice_messages").select("id", { count: "exact", head: true }).eq("event_id", event.id),
    ]);
    photos = photoCount || 0; voices = voiceCount || 0;
  }
  const eventUrl = event ? `${process.env.NEXT_PUBLIC_APP_URL || "https://photoboothvirtual-phi.vercel.app"}/e/${event.slug}` : "";
  const qrUrl = event ? `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=12&data=${encodeURIComponent(eventUrl)}` : "";
  return <DashboardShell title={`Welcome back, ${user.user_metadata?.full_name || "there"}.`} subtitle="Your wedding memories, all in one place.">
    {event ? <section className="event-hero-card"><div><p className="eyebrow">YOUR CURRENT EVENT</p><h2>{event.couple_names}</h2><p className="event-date"><CalendarDays size={14}/> {event.event_date ? new Intl.DateTimeFormat("id-ID", { dateStyle: "long" }).format(new Date(`${event.event_date}T12:00:00`)) : "Tanggal belum ditentukan"}</p><div className="event-status"><i/> {event.status.toUpperCase()} · {(event.package_key || "PACKAGE").toUpperCase()}</div></div><div className="event-hero-actions"><Link href={`/e/${event.slug}`} className="button button-light">Preview guest page <ArrowUpRight size={15}/></Link><Link href="/dashboard/events" className="button button-light">Manage event</Link></div></section> : <section className="empty-state"><h2>Belum ada event aktif.</h2><p>Setelah pesanan diverifikasi admin, event kamu akan muncul di sini.</p><Link className="button button-dark" href="/#pricing">Pilih paket</Link></section>}
    <div className="section-heading"><div><p className="eyebrow">AT A GLANCE</p><h2>Your memories, so far.</h2></div><Link href="/dashboard/gallery" className="text-link">Open gallery <span>→</span></Link></div>
    <div className="stats-grid"><Stat icon={<Camera/>} value={String(photos)} label="Photos captured" note="Foto dari tamu event"/><Stat icon={<Mic2/>} value={String(voices)} label="Voice wishes" note="Pesan suara yang tersimpan"/><Stat icon={<Images/>} value={String(events?.length || 0)} label="Total events" note="Termasuk event terdahulu"/></div>
    <div className="dashboard-columns"><section className="panel"><div className="panel-heading"><div><p className="eyebrow">QUICK ACCESS</p><h3>Make it yours.</h3></div></div><div className="quick-list"><Quick href="/dashboard/settings" title="Personalise your event" desc="Edit nama pasangan dan pesan sambutan."/><Quick href="/dashboard/events" title="Manage your events" desc="Lihat status dan tautan event."/><Quick href="/dashboard/gallery" title="Visit your memory gallery" desc="Foto dan voice message dari tamu."/></div></section><section className="panel storage-panel"><p className="eyebrow">YOUR EVENT QR</p><h3>{event ? "Ready to share?" : "QR akan tersedia"}</h3>{event ? <><p className="muted">Tamu dapat scan QR ini untuk membuka photobooth.</p><img className="event-qr-image" src={qrUrl} alt={`QR code ${event.couple_names}`} /><a className="text-link" href={qrUrl} target="_blank" rel="noreferrer">Open / download QR <ArrowUpRight size={14}/></a><div className="link-placeholder"><span>{eventUrl}</span><QrCode size={19}/></div></> : <p className="muted">QR event akan muncul setelah event diaktifkan.</p>}</section></div>
  </DashboardShell>;
}
function Stat({icon,value,label,note}:{icon:React.ReactNode;value:string;label:string;note:string}) { return <div className="stat-card"><div className="stat-icon">{icon}</div><strong>{value}</strong><span>{label}</span><small>{note}</small></div>; }
function Quick({href,title,desc}:{href:string;title:string;desc:string}) { return <Link href={href} className="quick-item"><div><strong>{title}</strong><span>{desc}</span></div><ArrowUpRight size={17}/></Link>; }

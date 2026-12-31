import { Images, LockKeyhole, Mic2 } from "lucide-react";
import { DashboardShell } from "@/components/dashboard-shell";
import { getWorkspaceContext } from "@/lib/supabase/workspace";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export default async function GalleryPage() {
  const { supabase, organizationId } = await getWorkspaceContext();
  if (!supabase || !organizationId) {
    return <DashboardShell title="Your memories." subtitle="A private home for every photo and voice wish from your celebration."><div className="empty-state"><h2>Workspace belum tersedia.</h2><p>Login kembali menggunakan akun pemilik event.</p></div></DashboardShell>;
  }

  // Resolve the user's events with their authenticated session first. Only then use
  // the service role to read the media rows for those exact event IDs.
  const { data: events, error: eventError } = await supabase
    .from("events")
    .select("id,couple_names,slug")
    .eq("organization_id", organizationId)
    .order("created_at", { ascending: false });

  if (eventError) {
    return <DashboardShell title="Your memories." subtitle="A private home for every photo and voice wish from your celebration."><div className="empty-state"><h2>Galeri belum bisa dimuat.</h2><p>Gagal membaca daftar event. Coba refresh halaman atau login kembali.</p></div></DashboardShell>;
  }

  const eventIds = (events || []).map(event => event.id);
  if (!eventIds.length) {
    return <DashboardShell title="Your memories." subtitle="A private home for every photo and voice wish from your celebration."><div className="private-banner"><LockKeyhole size={18}/><div><strong>Your gallery is private.</strong><span>Foto dan voice message akan tampil setelah event memiliki kiriman tamu.</span></div></div><div className="empty-state"><div className="empty-icon"><Images size={27}/></div><p className="eyebrow">NO EVENT FOUND</p><h2>Belum ada event di workspace ini.</h2><p>Pastikan kamu login dengan akun yang memiliki event tersebut.</p></div></DashboardShell>;
  }

  const admin = createAdminClient();
  if (!admin) {
    return <DashboardShell title="Your memories." subtitle="A private home for every photo and voice wish from your celebration."><div className="empty-state"><h2>Layanan galeri belum siap.</h2><p>Konfigurasi server belum lengkap. Hubungi admin Evermemory.</p></div></DashboardShell>;
  }

  const [{ data: photos, error: photoError }, { data: voices, error: voiceError }] = await Promise.all([
    admin.from("photo_assets").select("id,event_id,submission_id,storage_path,mime_type,created_at").in("event_id", eventIds).order("created_at", { ascending: false }).limit(300),
    admin.from("voice_messages").select("id,event_id,submission_id,storage_path,duration_seconds,created_at").in("event_id", eventIds).order("created_at", { ascending: false }).limit(200),
  ]);

  if (photoError || voiceError) {
    console.error("Gallery query failed", { photoError, voiceError });
    return <DashboardShell title="Your memories." subtitle="A private home for every photo and voice wish from your celebration."><div className="empty-state"><h2>Data galeri gagal dibaca.</h2><p>Media mungkin sudah tersimpan, tetapi server gagal mengambil daftar file. Coba refresh; jika masih terjadi, periksa log server dan relasi tabel Supabase.</p></div></DashboardShell>;
  }

  const submissionIds = [...new Set([...(photos || []), ...(voices || [])].map(item => item.submission_id))];
  const { data: submissions, error: submissionError } = submissionIds.length
    ? await admin.from("submissions").select("id,guest_id").in("id", submissionIds)
    : { data: [], error: null };
  if (submissionError) console.error("Gallery guest lookup failed", submissionError);

  const guestIds = [...new Set((submissions || []).map(item => item.guest_id))];
  const { data: guests } = guestIds.length
    ? await admin.from("guests").select("id,display_name").in("id", guestIds)
    : { data: [] };
  const guestNameBySubmission = new Map((submissions || []).map(submission => [
    submission.id,
    guests?.find(guest => guest.id === submission.guest_id)?.display_name || "Guest",
  ]));

  const makeSignedUrl = async (path: string) => {
    const { data, error } = await admin.storage.from("event-photos").createSignedUrl(path, 60 * 60);
    if (error) console.error("Gallery signed URL failed", { path, error });
    return data?.signedUrl || null;
  };

  const photoCards = await Promise.all((photos || []).map(async item => ({
    ...item,
    url: await makeSignedUrl(item.storage_path),
    eventName: events?.find(event => event.id === item.event_id)?.couple_names || "Event",
    guestName: guestNameBySubmission.get(item.submission_id) || "Guest",
  })));
  const voiceCards = await Promise.all((voices || []).map(async item => ({
    ...item,
    url: await makeSignedUrl(item.storage_path),
    eventName: events?.find(event => event.id === item.event_id)?.couple_names || "Event",
    guestName: guestNameBySubmission.get(item.submission_id) || "Guest",
  })));

  const photosWithUrl = photoCards.filter(item => item.url);
  const voicesWithUrl = voiceCards.filter(item => item.url);

  return <DashboardShell title="Your memories." subtitle="A private home for every photo and voice wish from your celebration.">
    <div className="private-banner"><LockKeyhole size={18}/><div><strong>Your gallery is private.</strong><span>Media links are temporary and only generated for authorised workspace members.</span></div></div>
    <div className="gallery-section-head"><div><p className="eyebrow">PHOTO COLLECTION</p><h2><Images size={18}/> Photos <span>{photosWithUrl.length}</span></h2></div></div>
    {photosWithUrl.length ? <div className="dynamic-photo-grid">{photosWithUrl.map(item => <article key={item.id} className="dynamic-photo-card"><a href={item.url!} target="_blank" rel="noreferrer"><img src={item.url!} alt={`Photo from ${item.guestName}`}/></a><div><strong>{item.guestName}</strong><span>{item.eventName}</span></div></article>)}</div> : <div className="empty-state"><div className="empty-icon"><Images size={27}/></div><p className="eyebrow">PHOTO COLLECTION</p><h2>{(photos || []).length ? "Foto tersimpan, tetapi file tidak dapat dibuka." : "Your memories will live here."}</h2><p>{(photos || []).length ? "Periksa bucket event-photos dan storage_path di Supabase." : "Foto yang dikirim tamu melalui QR event akan muncul di galeri ini."}</p></div>}
    <div className="gallery-section-head voice-head"><div><p className="eyebrow">WORDS TO KEEP</p><h2><Mic2 size={18}/> Voice wishes <span>{voicesWithUrl.length}</span></h2></div></div>
    {voicesWithUrl.length ? <div className="voice-list">{voicesWithUrl.map(item => <article key={item.id} className="voice-card"><div><strong>{item.guestName}</strong><span>{item.eventName} · {item.duration_seconds || 0}s</span></div><audio controls preload="none" src={item.url!}/></article>)}</div> : <div className="empty-hint">{(voices || []).length ? "Voice message tersimpan, tetapi file tidak dapat dibuka. Periksa bucket event-photos dan storage_path." : "Belum ada voice message yang dikirim tamu."}</div>}
  </DashboardShell>;
}

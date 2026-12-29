import { Images, LockKeyhole, Mic2 } from "lucide-react";
import { DashboardShell } from "@/components/dashboard-shell";
import { getWorkspaceContext } from "@/lib/supabase/workspace";

export default async function GalleryPage() {
  const { supabase, organizationId } = await getWorkspaceContext();
  const { data: events } = supabase && organizationId ? await supabase.from("events").select("id,couple_names,slug").eq("organization_id", organizationId).order("created_at", { ascending: false }) : { data: [] };
  const eventIds = (events || []).map(event => event.id);
  const [{ data: photos }, { data: voices }] = supabase && eventIds.length ? await Promise.all([
    supabase.from("photo_assets").select("id,event_id,storage_path,mime_type,created_at,submissions(guests(display_name))").in("event_id", eventIds).order("created_at", { ascending: false }).limit(200),
    supabase.from("voice_messages").select("id,event_id,storage_path,duration_seconds,created_at,submissions(guests(display_name))").in("event_id", eventIds).order("created_at", { ascending: false }).limit(100),
  ]) : [{ data: [] }, { data: [] }];
  const photoCards = await Promise.all((photos || []).map(async photo => {
    const { data } = await supabase!.storage.from("event-photos").createSignedUrl(photo.storage_path, 60 * 60);
    const event = events?.find(item => item.id === photo.event_id);
    const relation = photo.submissions as unknown as { guests?: { display_name?: string } } | null;
    return { ...photo, url: data?.signedUrl || null, eventName: event?.couple_names || "Event", guestName: relation?.guests?.display_name || "Guest" };
  }));
  const voiceCards = await Promise.all((voices || []).map(async voice => {
    const { data } = await supabase!.storage.from("event-photos").createSignedUrl(voice.storage_path, 60 * 60);
    const event = events?.find(item => item.id === voice.event_id);
    const relation = voice.submissions as unknown as { guests?: { display_name?: string } } | null;
    return { ...voice, url: data?.signedUrl || null, eventName: event?.couple_names || "Event", guestName: relation?.guests?.display_name || "Guest" };
  }));
  return <DashboardShell title="Your memories." subtitle="A private home for every photo and voice wish from your celebration.">
    <div className="private-banner"><LockKeyhole size={18}/><div><strong>Your gallery is private.</strong><span>Media links are temporary and only generated for authorised workspace members.</span></div></div>
    <div className="gallery-section-head"><div><p className="eyebrow">PHOTO COLLECTION</p><h2><Images size={18}/> Photos <span>{photoCards.length}</span></h2></div></div>
    {photoCards.length ? <div className="dynamic-photo-grid">{photoCards.map(photo => photo.url ? <article key={photo.id} className="dynamic-photo-card"><a href={photo.url} target="_blank" rel="noreferrer"><img src={photo.url} alt={`Photo from ${photo.guestName}`}/></a><div><strong>{photo.guestName}</strong><span>{photo.eventName}</span></div></article> : null)}</div> : <div className="empty-state"><div className="empty-icon"><Images size={27}/></div><p className="eyebrow">A COLLECTION IN THE MAKING</p><h2>Your memories will live here.</h2><p>Foto yang dikirim tamu melalui QR event akan muncul di galeri ini.</p></div>}
    <div className="gallery-section-head voice-head"><div><p className="eyebrow">WORDS TO KEEP</p><h2><Mic2 size={18}/> Voice wishes <span>{voiceCards.length}</span></h2></div></div>
    {voiceCards.length ? <div className="voice-list">{voiceCards.map(voice => <article key={voice.id} className="voice-card"><div><strong>{voice.guestName}</strong><span>{voice.eventName} · {voice.duration_seconds || 0}s</span></div>{voice.url && <audio controls preload="none" src={voice.url}/>}</article>)}</div> : <div className="empty-hint">Belum ada voice message yang dikirim tamu.</div>}
  </DashboardShell>;
}

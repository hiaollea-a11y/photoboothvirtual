import { Images, LockKeyhole } from "lucide-react";
import { DashboardShell } from "@/components/dashboard-shell";

export default function GalleryPage() {
  return <DashboardShell title="Your memories." subtitle="A private home for every photo from your celebration.">
    <div className="private-banner"><LockKeyhole size={18}/><div><strong>Your gallery is private.</strong><span>Only authorised members of your couple workspace can view submitted memories.</span></div></div>
    <div className="empty-state"><div className="empty-icon"><Images size={27}/></div><p className="eyebrow">A COLLECTION IN THE MAKING</p><h2>Your memories will live here.</h2><p>Once your event is published and guests submit photos, your private gallery will begin to fill with moments worth keeping.</p></div>
  </DashboardShell>;
}

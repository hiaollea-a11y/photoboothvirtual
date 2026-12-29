"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, CalendarDays, Images, Palette, Settings, HelpCircle, ClipboardList } from "lucide-react";
import { Brand } from "./brand";
import { signOutAction } from "@/app/auth-actions";

const links = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/events", label: "My events", icon: CalendarDays },
  { href: "/dashboard/gallery", label: "Memories", icon: Images },
  { href: "/dashboard/settings", label: "Branding", icon: Palette },
  { href: "/dashboard/admin/orders", label: "Order management", icon: ClipboardList }
];

export function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="sidebar">
      <div className="sidebar-brand"><Brand /></div>
      <div className="workspace-label">WORKSPACE</div>
      <nav className="side-nav">
        {links.map(({ href, label, icon: Icon }) => {
          const active = href === "/dashboard" ? pathname === href : pathname.startsWith(href);
          return <Link key={href} href={href} className={`side-link ${active ? "active" : ""}`}>
            <Icon size={17} strokeWidth={1.7} />{label}
          </Link>;
        })}
      </nav>
      <div className="sidebar-bottom">
        <Link href="/dashboard/settings" className="side-link"><Settings size={17}/> Settings</Link>
        <a href="mailto:support@evermemory.example" className="side-link"><HelpCircle size={17}/> Help & support</a>
        <div className="profile-mini">
          <div className="avatar">EM</div>
          <div><strong>Evermemory</strong><span>Your workspace</span></div>
        </div>
        <form action={signOutAction}><button className="side-link" type="submit" style={{ width: "100%", background: "transparent", border: 0, cursor: "pointer", textAlign: "left" }}>Sign out</button></form>
      </div>
    </aside>
  );
}

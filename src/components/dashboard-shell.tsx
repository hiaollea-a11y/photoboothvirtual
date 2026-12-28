import { Sidebar } from "./sidebar";

export function DashboardShell({ children, title, subtitle }: {
  children: React.ReactNode; title: string; subtitle?: string;
}) {
  return <div className="app-shell">
    <Sidebar />
    <main className="dashboard-main">
      <header className="dash-header">
        <div><p className="eyebrow">YOUR WORKSPACE</p><h1>{title}</h1>{subtitle && <p className="muted">{subtitle}</p>}</div>
        <div className="header-actions"><span className="status-dot"/> <span className="small-muted">Your private workspace</span><div className="avatar">EM</div></div>
      </header>
      {children}
    </main>
    <nav className="mobile-nav">
      <a href="/dashboard">Overview</a><a href="/dashboard/events">Events</a><a href="/dashboard/gallery">Memories</a><a href="/dashboard/settings">Branding</a>
    </nav>
  </div>;
}

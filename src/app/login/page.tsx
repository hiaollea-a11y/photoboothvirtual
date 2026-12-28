import Link from "next/link";
import { Brand } from "@/components/brand";

export default function LoginPage() {
  return <main className="auth-page">
    <div className="auth-aside"><Brand light/><div><p className="eyebrow">A PLACE FOR YOUR MEMORIES</p><h1>Your day.<br/><em>Your story.</em></h1><p>Everything beautiful from your celebration, gathered in one thoughtful place.</p></div><span className="auth-foot">EVERMEMORY · WEDDING MEMORIES</span></div>
    <section className="auth-content"><div className="auth-card"><Brand/><p className="eyebrow">WELCOME BACK</p><h2>Sign in to your space.</h2><p className="muted">Manage your event and revisit every little moment.</p><form action="/dashboard"><label>Email address</label><input type="email" placeholder="you@example.com" required/><label>Password</label><input type="password" placeholder="Enter your password" required/><button className="button button-dark button-full" type="submit">Continue <span>→</span></button></form><p className="auth-note">New to Evermemory? <a href="mailto:hello@evermemory.example">Get in touch</a></p><Link className="back-link" href="/">← Back to home</Link><p className="demo-warning">UI preview only — connect Supabase Auth before production use.</p></div></section>
  </main>;
}

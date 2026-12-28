import Link from "next/link";
import { Brand } from "@/components/brand";
import { signInAction } from "@/app/auth-actions";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return <main className="auth-page">
    <div className="auth-aside"><Brand light/><div><p className="eyebrow">A PLACE FOR YOUR MEMORIES</p><h1>Your day.<br/><em>Your story.</em></h1><p>Everything beautiful from your celebration, gathered in one thoughtful place.</p></div><span className="auth-foot">EVERMEMORY · WEDDING MEMORIES</span></div>
    <section className="auth-content"><div className="auth-card"><Brand/><p className="eyebrow">WELCOME BACK</p><h2>Sign in to your space.</h2><p className="muted">Manage your event and revisit every little moment.</p>
      {error && <p role="alert" className="form-error">{error === "configuration" ? "Supabase environment variables are not configured." : error}</p>}
      <form action={signInAction}><label htmlFor="email">Email address</label><input id="email" name="email" type="email" placeholder="you@example.com" autoComplete="email" required/><label htmlFor="password">Password</label><input id="password" name="password" type="password" placeholder="Enter your password" autoComplete="current-password" required/><button className="button button-dark button-full" type="submit">Continue <span>→</span></button></form>
      <p className="auth-note">New to Evermemory? <Link href="/register">Create an account</Link></p><Link className="back-link" href="/">← Back to home</Link>
    </div></section>
  </main>;
}

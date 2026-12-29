import Link from "next/link";
import { Brand } from "@/components/brand";
import { PasswordInput } from "@/components/password-input";
import { signInAction } from "@/app/auth-actions";

export default async function LoginPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string; message?: string }>;
}) {
  const { error, message } = await searchParams;

  return (
    <main className="auth-page">
      <div className="auth-aside">
        <Brand light />
        <div>
          <p className="eyebrow">A PLACE FOR YOUR MEMORIES</p>
          <h1>Your day.<br /><em>Your story.</em></h1>
          <p>Everything beautiful from your celebration, gathered in one thoughtful place.</p>
        </div>
        <span className="auth-foot">EVERMEMORY · WEDDING MEMORIES</span>
      </div>

      <section className="auth-content">
        <div className="auth-card">
          <Brand />
          <p className="eyebrow">WELCOME BACK</p>
          <h2>Sign in to your space.</h2>
          <p className="muted">Manage your event and revisit every little moment.</p>

          {error && (
            <p role="alert" className="form-error">
              {error === "configuration"
                ? "Supabase environment variables are not configured."
                : error}
            </p>
          )}
          {message && <p role="status" className="form-success">{message}</p>}

          <form action={signInAction}>
            <label htmlFor="email">Email address</label>
            <input
              id="email"
              name="email"
              type="email"
              placeholder="you@example.com"
              autoComplete="email"
              required
            />

            <label htmlFor="password">Password</label>
            <PasswordInput
              id="password"
              name="password"
              placeholder="Enter your password"
              autoComplete="current-password"
            />

            <div style={{ display: "flex", justifyContent: "flex-end", margin: "8px 0 18px" }}>
              <Link href="/forgot-password">Forgot password?</Link>
            </div>

            <button className="button button-dark button-full" type="submit">
              Continue <span>→</span>
            </button>
          </form>

          <p className="auth-note">
            New to Evermemory? <Link href="/register">Create an account</Link>
          </p>
          <Link className="back-link" href="/">← Back to home</Link>
        </div>
      </section>
    </main>
  );
}

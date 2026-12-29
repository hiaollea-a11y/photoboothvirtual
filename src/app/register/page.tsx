import Link from "next/link";
import { Brand } from "@/components/brand";
import { PasswordInput } from "@/components/password-input";
import { signUpAction } from "@/app/auth-actions";

export default async function RegisterPage({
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
          <h1>Make room<br /><em>for every moment.</em></h1>
          <p>Your celebration deserves a beautiful home for every memory.</p>
        </div>
        <span className="auth-foot">EVERMEMORY · WEDDING MEMORIES</span>
      </div>

      <section className="auth-content">
        <div className="auth-card">
          <Brand />
          <p className="eyebrow">GET STARTED</p>
          <h2>Create your space.</h2>
          <p className="muted">Start gathering the moments that matter.</p>

          {error && (
            <p role="alert" className="form-error">
              {error === "configuration"
                ? "Supabase environment variables are not configured."
                : error}
            </p>
          )}
          {message && <p role="status" className="form-success">{message}</p>}

          <form action={signUpAction}>
            <label htmlFor="fullName">Your name</label>
            <input
              id="fullName"
              name="fullName"
              type="text"
              placeholder="Your full name"
              autoComplete="name"
              required
            />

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
              placeholder="At least 8 characters"
              autoComplete="new-password"
              minLength={8}
            />

            <button className="button button-dark button-full" type="submit">
              Create account <span>→</span>
            </button>
          </form>

          <p className="auth-note">
            Already have an account? <Link href="/login">Sign in</Link>
          </p>
          <Link className="back-link" href="/">← Back to home</Link>
        </div>
      </section>
    </main>
  );
}

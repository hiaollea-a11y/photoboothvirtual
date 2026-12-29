"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { createClient } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    setError("");

    const supabase = createClient();
    if (!supabase) {
      setError("Supabase is not configured. Please try again later.");
      setLoading(false);
      return;
    }

    const redirectTo = `${window.location.origin}/auth/callback?next=/update-password`;
    const { error: requestError } = await supabase.auth.resetPasswordForEmail(
      email.trim(),
      { redirectTo }
    );

    if (requestError) {
      setError(requestError.message);
    } else {
      setMessage("If an account exists for this email, a password reset link will be sent. Check your inbox and spam folder.");
    }
    setLoading(false);
  }

  return (
    <main className="auth-page">
      <div className="auth-aside">
        <Brand light />
        <div>
          <p className="eyebrow">A PLACE FOR YOUR MEMORIES</p>
          <h1>A fresh start<br /><em>awaits you.</em></h1>
          <p>Your memories are always worth coming back to.</p>
        </div>
        <span className="auth-foot">EVERMEMORY · WEDDING MEMORIES</span>
      </div>

      <section className="auth-content">
        <div className="auth-card">
          <Brand />
          <p className="eyebrow">ACCOUNT RECOVERY</p>
          <h2>Forgot your password?</h2>
          <p className="muted">Enter your registered email address and we will send you a password reset link.</p>

          {error && <p role="alert" className="form-error">{error}</p>}
          {message && <p role="status" className="form-success">{message}</p>}

          <form onSubmit={handleSubmit}>
            <label htmlFor="email">Email address</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              required
            />
            <button className="button button-dark button-full" type="submit" disabled={loading}>
              {loading ? "Sending..." : "Send reset link"}
              {!loading && <span>→</span>}
            </button>
          </form>

          <p className="auth-note">Remember your password? <Link href="/login">Sign in</Link></p>
          <Link className="back-link" href="/">← Back to home</Link>
        </div>
      </section>
    </main>
  );
}

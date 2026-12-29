"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Brand } from "@/components/brand";
import { PasswordInput } from "@/components/password-input";
import { createClient } from "@/lib/supabase/client";

export default function UpdatePasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    const supabase = createClient();
    if (!supabase) {
      setError("Supabase is not configured.");
      setLoading(false);
      return;
    }

    const { error: updateError } = await supabase.auth.updateUser({ password });
    if (updateError) {
      setError(updateError.message);
      setLoading(false);
      return;
    }

    await supabase.auth.signOut();
    router.replace(`/login?message=${encodeURIComponent("Your password has been updated. Please sign in.")}`);
    router.refresh();
  }

  return (
    <main className="auth-page">
      <div className="auth-aside">
        <Brand light />
        <div>
          <p className="eyebrow">A PLACE FOR YOUR MEMORIES</p>
          <h1>A new chapter<br /><em>begins.</em></h1>
          <p>Keep every beautiful moment close.</p>
        </div>
        <span className="auth-foot">EVERMEMORY · WEDDING MEMORIES</span>
      </div>

      <section className="auth-content">
        <div className="auth-card">
          <Brand />
          <p className="eyebrow">ACCOUNT RECOVERY</p>
          <h2>Create a new password.</h2>
          <p className="muted">Choose a new password for your Evermemory account.</p>

          {error && <p role="alert" className="form-error">{error}</p>}

          <form onSubmit={handleSubmit}>
            <label htmlFor="newPassword">New password</label>
            <PasswordInput
              id="newPassword"
              name="newPassword"
              value={password}
              onChange={setPassword}
              placeholder="At least 8 characters"
              autoComplete="new-password"
              minLength={8}
            />

            <label htmlFor="confirmPassword">Confirm new password</label>
            <PasswordInput
              id="confirmPassword"
              name="confirmPassword"
              value={confirmPassword}
              onChange={setConfirmPassword}
              placeholder="Enter your password again"
              autoComplete="new-password"
            />

            <button className="button button-dark button-full" type="submit" disabled={loading}>
              {loading ? "Updating..." : "Update password"}
              {!loading && <span>→</span>}
            </button>
          </form>

          <Link className="back-link" href="/login">← Back to sign in</Link>
        </div>
      </section>
    </main>
  );
}

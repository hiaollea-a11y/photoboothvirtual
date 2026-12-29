import Link from "next/link";
import { Brand } from "@/components/brand";

export default function CheckEmailPage() {
  return (
    <main className="auth-page">
      <div className="auth-aside">
        <Brand light />
        <div>
          <p className="eyebrow">A PLACE FOR YOUR MEMORIES</p>
          <h1>Your story<br /><em>starts here.</em></h1>
          <p>Every beautiful memory deserves a place to stay.</p>
        </div>
        <span className="auth-foot">EVERMEMORY · WEDDING MEMORIES</span>
      </div>

      <section className="auth-content">
        <div className="auth-card">
          <Brand />
          <div aria-hidden="true" style={{ fontSize: 42, marginBottom: 20 }}>✉</div>
          <p className="eyebrow">ONE LAST STEP</p>
          <h2>Check your email.</h2>
          <p className="muted">
            Your registration request was received. Open the confirmation
            email sent by Evermemory and click its verification link to
            activate your account.
          </p>
          <div className="form-success" role="status" style={{ margin: "24px 0" }}>
            After confirming your email, return here and sign in to your account.
          </div>
          <p className="muted">
            Cannot find the email? Check your spam or junk folder.
          </p>
          <Link href="/login" className="button button-dark button-full">
            Back to sign in <span>→</span>
          </Link>
          <Link className="back-link" href="/">← Back to home</Link>
        </div>
      </section>
    </main>
  );
}

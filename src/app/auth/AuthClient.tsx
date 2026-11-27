"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { getDataMode } from "@/lib/app-config";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { useAuth } from "@/lib/auth-context";
import styles from "../section.module.css";

export default function AuthClient() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [diagnostic, setDiagnostic] = useState("");
  const [submitting, setSubmitting] = useState(false);
  if (getDataMode() === "local") return <div className={styles.page}><p className={styles.eyebrow}>Local demo mode</p><h1>Authentication is not required</h1><p className={styles.lead}>The FlowDesk demo is running with browser-local synthetic data. Set Supabase mode only when you are ready to test authentication.</p></div>;
  if (authLoading) return <div className={styles.page}><p className={styles.eyebrow}>FlowDesk authentication</p><h1>Checking your session…</h1></div>;
  if (user) return <div className={styles.page}><p className={styles.eyebrow}>FlowDesk authentication</p><h1>You are signed in</h1><p className={styles.lead}>Signed in as {user.email ?? "your authenticated account"}.</p><button className={styles.button} onClick={() => router.replace("/")}>Continue to FlowDesk</button></div>;
  async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setSubmitting(true); setMessage(""); setDiagnostic(""); try { const { error } = await getSupabaseBrowserClient().auth.signInWithPassword({ email: email.trim(), password }); if (error) { const safeMessage = error.message.replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, "[redacted-email]"); setMessage(error.message.toLowerCase().includes("invalid") ? "The email or password is incorrect." : "We could not sign you in. Check your connection and try again."); if (process.env.NODE_ENV !== "production") setDiagnostic(`Development diagnostic: status=${error.status ?? "unknown"}; code=${error.code ?? "unknown"}; message=${safeMessage}`); return; } router.replace("/"); } catch (error) { setMessage("We could not sign you in. Check your connection and try again."); if (process.env.NODE_ENV !== "production") { const safeMessage = error instanceof Error ? error.message.replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, "[redacted-email]") : "unknown error"; setDiagnostic(`Development diagnostic: network/client exception; message=${safeMessage}`); } } finally { setSubmitting(false); } }
  return <div className={styles.page}><p className={styles.eyebrow}>FlowDesk authentication</p><h1>Sign in to your workspace</h1><p className={styles.lead}>Use an authenticated Supabase account to enter database-backed mode. No password is stored by this app.</p><section className={styles.card} style={{ maxWidth: 520, marginTop: 26 }}><form className={styles.form} onSubmit={submit}><label className={styles.label}>Email<input className={styles.input} type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required /></label><label className={styles.label}>Password<input className={styles.input} type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required /></label><button className={styles.button} type="submit" disabled={submitting}>{submitting ? "Signing in…" : "Sign in"}</button></form>{message && <p className={`${styles.notice} ${styles.error}`}>{message}</p>}{diagnostic && <p className={`${styles.notice} ${styles.error}`}>{diagnostic}</p>}<p className={styles.lead}>Synthetic FlowDesk project only. No real email or external AI service is connected.</p></section></div>;
}

"use client";

import { FormEvent, useState } from "react";
import { useDemoState } from "@/lib/demo-state";
import { getDataMode } from "@/lib/app-config";
import { useDatabaseState } from "@/lib/database-context";
import styles from "../section.module.css";

export default function TeamClient() {
  const { invitations, inviteTeammate } = useDemoState();
  const database = useDatabaseState();
  const [email, setEmail] = useState(""); const [message, setMessage] = useState("");
  async function submit(event: FormEvent) { event.preventDefault(); const invitation = getDataMode() === "supabase" ? await database.inviteTeammate(email) : inviteTeammate(email); if (!invitation) { setMessage("Enter a valid, unique email address."); return; } setMessage(`Simulated invitation created for ${invitation.email}. No email was sent.`); setEmail(""); }
  const displayedInvitations = getDataMode() === "supabase" ? database.invitations : invitations;
  return <div className={styles.page}><p className={styles.eyebrow}>{getDataMode() === "supabase" ? "Database-backed workspace" : "Synthetic demo data"}</p><h1>Team</h1><p className={styles.lead}>Invite a fictional teammate. No real email will be sent.</p>{database.error && getDataMode() === "supabase" && <p className={`${styles.notice} ${styles.error}`}>{database.error}</p>}<div className={styles.content}><section className={styles.card}><h2>Invite a teammate</h2><form className={styles.form} onSubmit={submit}><label className={styles.label}>Work email<input className={styles.input} type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="teammate@company.com" /></label><button className={styles.button} type="submit" disabled={database.loading || database.mutating}>{database.loading || database.mutating ? "Saving…" : "Send simulated invite"}</button></form>{message && <p className={styles.notice}>{message}</p>}</section><section className={styles.card}><h2>Invitation history</h2>{database.loading ? <p className={styles.lead}>Loading invitations…</p> : displayedInvitations.length ? <div className={styles.list}>{displayedInvitations.map((invitation) => <div className={styles.listItem} key={invitation.id}><strong>{invitation.email}</strong><span>{new Date(invitation.createdAt).toLocaleString()}</span><span className={styles.badge}>{invitation.status}</span></div>)}</div> : <p className={styles.lead}>No simulated invitations yet.</p>}</section></div></div>;
}

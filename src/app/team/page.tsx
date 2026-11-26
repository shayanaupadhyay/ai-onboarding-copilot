"use client";

import { FormEvent, useState } from "react";
import { useDemoState } from "@/lib/demo-state";
import styles from "../section.module.css";

export default function TeamPage() {
  const { invitations, inviteTeammate } = useDemoState();
  const [email, setEmail] = useState(""); const [message, setMessage] = useState("");
  function submit(event: FormEvent) { event.preventDefault(); const invitation = inviteTeammate(email); if (!invitation) { setMessage("Enter a valid, unique email address."); return; } setMessage(`Simulated invitation created for ${invitation.email}.`); setEmail(""); }
  return <div className={styles.page}><p className={styles.eyebrow}>Synthetic demo data</p><h1>Team</h1><p className={styles.lead}>Invite a fictional teammate. No real email will be sent.</p><div className={styles.content}><section className={styles.card}><h2>Invite a teammate</h2><form className={styles.form} onSubmit={submit}><label className={styles.label}>Work email<input className={styles.input} type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="teammate@company.com" /></label><button className={styles.button} type="submit">Send simulated invite</button></form>{message && <p className={`${styles.notice} ${message.startsWith("Enter") ? styles.error : ""}`}>{message}</p>}</section><section className={styles.card}><h2>Invitation history</h2>{invitations.length ? <div className={styles.list}>{invitations.map((invitation) => <div className={styles.listItem} key={invitation.id}><strong>{invitation.email}</strong><span>{new Date(invitation.createdAt).toLocaleString()}</span><span className={styles.badge}>{invitation.status}</span></div>)}</div> : <p className={styles.lead}>No simulated invitations yet.</p>}</section></div></div>;
}

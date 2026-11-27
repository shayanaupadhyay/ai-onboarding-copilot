"use client";

import { FormEvent, useState } from "react";
import { useDemoState } from "@/lib/demo-state";
import { getDataMode } from "@/lib/app-config";
import { useDatabaseState } from "@/lib/database-context";
import styles from "../section.module.css";

export default function ProjectsClient() {
  const { projects, createProject } = useDemoState();
  const database = useDatabaseState();
  const [name, setName] = useState(""); const [description, setDescription] = useState(""); const [message, setMessage] = useState("");
  async function submit(event: FormEvent) { event.preventDefault(); const project = getDataMode() === "supabase" ? await database.createProject(name, description) : createProject(name, description); if (!project) { setMessage("Enter a unique project name to continue."); return; } setMessage(getDataMode() === "supabase" ? `Project “${project.name}” created in your workspace.` : `Project “${project.name}” created in synthetic demo state.`); setName(""); setDescription(""); }
  const displayedProjects = getDataMode() === "supabase" ? database.projects : projects;
  return <div className={styles.page}><p className={styles.eyebrow}>{getDataMode() === "supabase" ? "Database-backed workspace" : "Synthetic demo data"}</p><h1>Projects</h1><p className={styles.lead}>Create a fictional FlowDesk project and see it immediately in your workspace.</p>{database.error && getDataMode() === "supabase" && <p className={`${styles.notice} ${styles.error}`}>{database.error}</p>}<div className={styles.content}><section className={styles.card}><h2>Create a project</h2><form className={styles.form} onSubmit={submit}><label className={styles.label}>Project name<input className={styles.input} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Website launch" /></label><label className={styles.label}>Description<textarea className={styles.textarea} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="What is this project for?" /></label><button className={styles.button} type="submit" disabled={database.loading || database.mutating}>{database.loading || database.mutating ? "Saving…" : "Create project"}</button></form>{message && <p className={`${styles.notice} ${message.startsWith("Enter") ? styles.error : ""}`}>{message}</p>}</section><section className={styles.card}><h2>Your projects</h2>{database.loading ? <p className={styles.lead}>Loading projects…</p> : displayedProjects.length ? <div className={styles.list}>{displayedProjects.map((project) => <div className={styles.listItem} key={project.id}><strong>{project.name}</strong><span>{project.description || "No description provided."}</span><span className={styles.badge}>{getDataMode() === "supabase" ? "Database project" : "Synthetic project"}</span></div>)}</div> : <p className={styles.lead}>No projects yet. Create your first project to move toward activation.</p>}</section></div></div>;
}

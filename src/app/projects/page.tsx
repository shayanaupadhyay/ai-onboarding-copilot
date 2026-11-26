"use client";

import { FormEvent, useState } from "react";
import { useDemoState } from "@/lib/demo-state";
import styles from "../section.module.css";

export default function ProjectsPage() {
  const { projects, createProject } = useDemoState();
  const [name, setName] = useState(""); const [description, setDescription] = useState(""); const [message, setMessage] = useState("");
  function submit(event: FormEvent) { event.preventDefault(); const project = createProject(name, description); if (!project) { setMessage("Enter a unique project name to continue."); return; } setMessage(`Project “${project.name}” created in synthetic demo state.`); setName(""); setDescription(""); }
  return <div className={styles.page}><p className={styles.eyebrow}>Synthetic demo data</p><h1>Projects</h1><p className={styles.lead}>Create a fictional FlowDesk project and see it immediately in your workspace.</p><div className={styles.content}><section className={styles.card}><h2>Create a project</h2><form className={styles.form} onSubmit={submit}><label className={styles.label}>Project name<input className={styles.input} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Website launch" /></label><label className={styles.label}>Description<textarea className={styles.textarea} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="What is this project for?" /></label><button className={styles.button} type="submit">Create project</button></form>{message && <p className={`${styles.notice} ${message.startsWith("Enter") ? styles.error : ""}`}>{message}</p>}</section><section className={styles.card}><h2>Your projects</h2>{projects.length ? <div className={styles.list}>{projects.map((project) => <div className={styles.listItem} key={project.id}><strong>{project.name}</strong><span>{project.description || "No description provided."}</span><span className={styles.badge}>Synthetic project</span></div>)}</div> : <p className={styles.lead}>No projects yet. Create your first project to move toward activation.</p>}</section></div></div>;
}

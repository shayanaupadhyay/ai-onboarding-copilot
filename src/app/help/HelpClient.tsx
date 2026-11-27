"use client";

import { useMemo, useState } from "react";
import styles from "../section.module.css";

const articles = [
  ["Creating a workspace", "Your workspace is the shared home for your FlowDesk team. Start by confirming its name and inviting the people who need access."],
  ["Completing your profile", "Add your name and role so your workspace can provide more relevant onboarding guidance."],
  ["Creating projects", "Projects organize work around a goal. Give a project a clear name, add a short description, and invite the right teammates."],
  ["Inviting teammates", "Use Team to create a simulated invitation. In this demo, no email is sent and the invitation is stored locally."],
  ["Using project templates", "Templates are fictional starting points that help teams structure a new project without beginning from an empty page."],
  ["Understanding onboarding progress", "Checklist progress shows completed setup steps. Product activation is separate: it requires a created project and a successful simulated teammate invitation."],
];

export default function HelpClient() {
  const [query, setQuery] = useState("");
  const visibleArticles = useMemo(() => articles.filter(([title, body]) => `${title} ${body}`.toLowerCase().includes(query.toLowerCase())), [query]);
  return <div className={styles.page}><p className={styles.eyebrow}>Fictional FlowDesk documentation</p><h1>Help Center</h1><p className={styles.lead}>Browse local demo guidance. This content is not from a real company.</p><input className={`${styles.input} ${styles.search}`} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search help articles..." aria-label="Search help articles" /><div className={styles.articles}>{visibleArticles.length ? visibleArticles.map(([title, body]) => <article className={styles.article} key={title}><h3>{title}</h3><p>{body}</p></article>) : <p className={styles.lead}>No matching demo articles found.</p>}</div></div>;
}

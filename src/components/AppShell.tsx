"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useDemoState } from "@/lib/demo-state";
import { getDataMode } from "@/lib/app-config";
import { useAuth } from "@/lib/auth-context";
import { useWorkspace } from "@/lib/workspace-context";
import styles from "./AppShell.module.css";

const links = [["/", "⌂", "Overview"], ["/onboarding", "✓", "Onboarding"], ["/projects", "▣", "Projects"], ["/team", "♧", "Team"], ["/help", "?", "Help center"], ["/analytics", "◌", "Analytics"]];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { resetDemo } = useDemoState();
  const { user, loading, error, signOut } = useAuth();
  const workspaceState = useWorkspace();
  if (getDataMode() === "supabase" && pathname === "/auth") return <main>{children}</main>;
  if (getDataMode() === "supabase" && loading) return <main className={styles.main}><div className={styles.loadingState}>Checking your FlowDesk session…</div></main>;
  if (getDataMode() === "supabase" && !user) return <main className={styles.main}><div className={styles.loadingState}><strong>Sign in required</strong><p>{error ?? "Use an authenticated Supabase account to access database-backed FlowDesk features."}</p><Link href="/auth">Open sign-in</Link></div></main>;
  if (getDataMode() === "supabase" && workspaceState.loading) return <main className={styles.main}><div className={styles.loadingState}>Loading your FlowDesk workspace…</div></main>;
  if (getDataMode() === "supabase" && workspaceState.error) return <main className={styles.main}><div className={styles.loadingState}><strong>Workspace unavailable</strong><p>{workspaceState.error}</p><Link href="/auth">Return to sign-in</Link></div></main>;
  const displayEmail = user?.email ?? "";
  return <div className={styles.shell}><aside className={styles.sidebar}><Link className={styles.brand} href="/"><span className={styles.brandMark}>✦</span><span>copilot</span></Link><nav className={styles.navigation} aria-label="Main navigation">{links.map(([href, icon, label]) => <Link key={href} className={`${styles.navItem} ${pathname === href ? styles.navItemActive : ""}`} href={href}><span>{icon}</span>{label}</Link>)}</nav><div className={styles.sidebarBottom}><button className={styles.resetButton} onClick={resetDemo}>↻ Reset demo</button>{getDataMode() === "supabase" && <button className={styles.resetButton} onClick={() => void signOut()}>↪ Sign out</button>}<div className={styles.userCard}><div className={styles.avatar}>AR</div><div><strong>{getDataMode() === "supabase" ? displayEmail : "Alex Rivera"}</strong><span>{getDataMode() === "supabase" ? `${workspaceState.workspace?.name ?? "Workspace"} · ${workspaceState.membershipRole}` : "Workspace admin"}</span></div></div></div></aside><main className={styles.main}><header className={styles.topBar}><div className={styles.breadcrumbs}><span>{getDataMode() === "supabase" ? (workspaceState.workspace?.name ?? "FlowDesk workspace") : "FlowDesk workspace"}</span><span>/</span><strong>{pathname === "/" ? "Overview" : pathname.slice(1)}</strong></div><div className={styles.topAvatar}>AR</div></header>{getDataMode() === "supabase" ? <p style={{ margin: "12px 0 0", color: "#697386", fontSize: 12 }}>Connected to your authenticated FlowDesk workspace. Projects, invitations, checklist progress, and activation are loaded from Supabase.</p> : null}{children}</main></div>;
}

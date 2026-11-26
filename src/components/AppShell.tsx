"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useDemoState } from "@/lib/demo-state";
import styles from "./AppShell.module.css";

const links = [["/", "⌂", "Overview"], ["/onboarding", "✓", "Onboarding"], ["/projects", "▣", "Projects"], ["/team", "♧", "Team"], ["/help", "?", "Help center"], ["/analytics", "◌", "Analytics"]];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { resetDemo } = useDemoState();
  return <div className={styles.shell}><aside className={styles.sidebar}><Link className={styles.brand} href="/"><span className={styles.brandMark}>✦</span><span>copilot</span></Link><nav className={styles.navigation} aria-label="Main navigation">{links.map(([href, icon, label]) => <Link key={href} className={`${styles.navItem} ${pathname === href ? styles.navItemActive : ""}`} href={href}><span>{icon}</span>{label}</Link>)}</nav><div className={styles.sidebarBottom}><button className={styles.resetButton} onClick={resetDemo}>↻ Reset demo</button><div className={styles.userCard}><div className={styles.avatar}>AR</div><div><strong>Alex Rivera</strong><span>Workspace admin</span></div></div></div></aside><main className={styles.main}><header className={styles.topBar}><div className={styles.breadcrumbs}><span>FlowDesk workspace</span><span>/</span><strong>{pathname === "/" ? "Overview" : pathname.slice(1)}</strong></div><div className={styles.topAvatar}>AR</div></header>{children}</main></div>;
}

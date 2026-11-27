import HomeDashboard from "./HomeDashboard";

// The dashboard is intentionally browser-stateful while the local demo is active.
// Opt this route out of instant-navigation validation until its UI state is moved
// behind a server-rendered shell in a future data-integration phase.
export const instant = false;

export default function HomePage() {
  return <HomeDashboard />;
}

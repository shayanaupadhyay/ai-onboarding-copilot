import AnalyticsClient from "./AnalyticsClient";

// Analytics reads authenticated, client-side database state. It intentionally
// remains a blocking route until that state is placed behind an instant shell.
export const instant = false;

export default function AnalyticsPage() {
  return <AnalyticsClient />;
}

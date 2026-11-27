import TeamClient from "./TeamClient";

// This route intentionally blocks until its authenticated workspace data is
// ready. Next.js 16 documents this opt-out for routes without an instant shell.
export const instant = false;

export default function TeamPage() {
  return <TeamClient />;
}

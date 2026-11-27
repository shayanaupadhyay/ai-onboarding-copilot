import type { Metadata } from "next";
import "./globals.css";
import { AppShell } from "@/components/AppShell";
import { DemoStateProvider } from "@/lib/demo-state";
import { AuthProvider } from "@/lib/auth-context";
import { WorkspaceProvider } from "@/lib/workspace-context";
import { DatabaseProvider } from "@/lib/database-context";

export const metadata: Metadata = {
  title: "AI Onboarding Copilot",
  description: "An AI-powered onboarding assistant",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body><AuthProvider><WorkspaceProvider><DatabaseProvider><DemoStateProvider><AppShell>{children}</AppShell></DemoStateProvider></DatabaseProvider></WorkspaceProvider></AuthProvider></body>
    </html>
  );
}

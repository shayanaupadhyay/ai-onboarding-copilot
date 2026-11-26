import type { Metadata } from "next";
import "./globals.css";
import { AppShell } from "@/components/AppShell";
import { DemoStateProvider } from "@/lib/demo-state";

export const metadata: Metadata = {
  title: "AI Onboarding Copilot",
  description: "An AI-powered onboarding assistant",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body><DemoStateProvider><AppShell>{children}</AppShell></DemoStateProvider></body>
    </html>
  );
}

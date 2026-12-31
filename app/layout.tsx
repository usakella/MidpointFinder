import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Midpoint Finder",
  description: "Find a fair place for your group to meet in New York City.",
};

export const viewport: Viewport = { themeColor: "#0b2a8f" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

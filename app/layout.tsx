import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Lumen OCR — Extract Text From Images",
  description: "Instantly extract and structure text from any image using AI-powered optical character recognition.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <div className="ambient" />
        <div className="ambient-2" />
        {children}
      </body>
    </html>
  );
}

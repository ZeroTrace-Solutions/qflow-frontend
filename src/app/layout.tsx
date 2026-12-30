import type { Metadata } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/components/AuthContext";
import { ToastProvider } from "@/components/ToastContext";
import { Header } from "@/components/Header";
import { AuthModal } from "@/components/AuthModal";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "QFlow — Zero Trace Solutions",
  description:
    "Minimalist exam authoring, delivery, and live assessment platform by Zero Trace Solutions.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full`}
    >
      <body className="flex min-h-full flex-col bg-white text-[#0b0f14]">
        <AuthProvider>
          <ToastProvider>
            <Suspense
              fallback={
                <header className="sticky top-0 z-40 h-14 border-b border-[#e2e6eb] bg-white" />
              }
            >
              <Header />
            </Suspense>
            <main className="flex-1">{children}</main>
            <footer className="border-t border-[#e2e6eb] bg-white py-5">
              <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-xs text-[#5a6573] sm:flex-row sm:px-6">
                <span>QFlow · Zero Trace Solutions</span>
                <span className="font-mono text-[11px] text-[#8a94a2]">
                  qflow.ztsolutions.tech
                </span>
              </div>
            </footer>
            <AuthModal />
          </ToastProvider>
        </AuthProvider>
      </body>
    </html>
  );
}

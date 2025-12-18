import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Link from "next/link";
import { ThemeProvider } from "@/lib/theme-context";
import { ThemeToggle } from "@/components/theme-toggle";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Inventory Tracker | Professional Product Management",
  description: "Professional inventory management system with real-time stock tracking, reporting, and CSV export capabilities.",
};

<script
  dangerouslySetInnerHTML={{
    __html: `
      (function () {
        try {
          const theme = localStorage.getItem('theme');
          if (theme === 'dark' || theme === 'light') {
            document.documentElement.classList.add(theme);
          }
        } catch {}
      })();
    `,
  }}
/>

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (

    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >

        <ThemeProvider>
          <div className="min-h-screen">
            <header className="border-b border-border bg-card">
              <div className="container">
                <div className="flex items-center justify-between py-4">
                  <Link href="/" className="text-xl font-bold text-foreground">
                    📦 Inventory Tracker
                  </Link>
                  <nav className="flex items-center gap-4">
                    <Link href="/" className="nav-link">
                      Dashboard
                    </Link>
                    <Link href="/products" className="nav-link">
                      Products
                    </Link>
                    <Link href="/reports" className="nav-link">
                      Reports
                    </Link>
                    <ThemeToggle />
                  </nav>
                </div>
              </div>
            </header>
            <main className="container py-8">
              {children}
            </main>
          </div>
        </ThemeProvider>
      </body>
    </html>
  );
}

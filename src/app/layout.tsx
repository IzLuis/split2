import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { getRequestLocale } from '@/lib/i18n/server';
import { AppToaster } from '@/components/app-toaster';
import Script from 'next/script';

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], axes: ["opsz"] });

export const metadata: Metadata = {
  title: "Split2",
  description: "Simple shared expense tracking for friends and family",
};

// Applies the saved theme (or the system preference) before first paint so
// BoardUI's `.dark` tokens are in place without a light flash.
const themeInitScript = `(function(){try{var t=localStorage.getItem('boardui:theme');if(t!=='light'&&t!=='dark'){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}if(t==='dark'){document.documentElement.classList.add('dark');}}catch(e){}})();`;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getRequestLocale();

  return (
    <html lang={locale} className={`${inter.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        {/* Runs before hydration so dark mode applies without a flash. */}
        <Script id="theme-init" strategy="beforeInteractive">
          {themeInitScript}
        </Script>
      </head>
      <body className="flex min-h-full flex-col font-sans">
        {children}
        <AppToaster />
      </body>
    </html>
  );
}

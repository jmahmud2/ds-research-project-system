/**
 * Root layout. Favicon uses the DS mark. THEME_BOOT runs before React so dark mode
 * and crypto.randomUUID are in place without a flash (needed on older browsers).
 */
import type { Metadata } from "next";
import { ThemeProvider } from "@/components/ThemeProvider";
import { withBasePath } from "@/lib/basePath";
import "./globals.css";

const markIcon = withBasePath("/ds-mark.svg");

export const metadata: Metadata = {
  title: "DS Research Project System",
  description: "City University of Hong Kong Data Science research projects",
  icons: {
    icon: [{ url: markIcon, type: "image/svg+xml" }],
    shortcut: markIcon,
    apple: markIcon,
  },
};

const THEME_BOOT = `(function(){try{var c=globalThis.crypto;if(c&&!c.randomUUID&&c.getRandomValues){c.randomUUID=function(){var b=new Uint8Array(16);c.getRandomValues(b);b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;var h=Array.from(b,function(x){return x.toString(16).padStart(2,"0")}).join("");return h.slice(0,8)+"-"+h.slice(8,12)+"-"+h.slice(12,16)+"-"+h.slice(16,20)+"-"+h.slice(20);};}var t=localStorage.getItem("theme");if(t==="dark"||(t!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark");}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
      </head>
      <body className="min-h-screen antialiased" suppressHydrationWarning>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}

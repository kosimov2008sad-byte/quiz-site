import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/lib/auth-context";
import { StoreProvider } from "@/lib/store";
import { ThemeProvider } from "@/lib/theme-context";
import { XpToastProvider } from "@/components/gamification/XpToast";
import { THEME_STORAGE_KEY } from "@/lib/theme";

const manrope = Manrope({
  subsets: ["latin", "cyrillic"],
  variable: "--font-manrope",
});

export const metadata: Metadata = {
  title: "VR Concept",
  description: "Квизы, тесты и командные соревнования. Участие бесплатно.",
};

const themeInitScript = `(function(){try{var k=${JSON.stringify(THEME_STORAGE_KEY)};var m=localStorage.getItem(k)||'system';var d=m==='dark'||(m==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.dataset.theme=d?'dark':'light';document.documentElement.style.colorScheme=d?'dark':'light';}catch(e){}})();`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className={`${manrope.variable} antialiased`}>
        <ThemeProvider>
          <AuthProvider>
            <XpToastProvider>
              <StoreProvider>{children}</StoreProvider>
            </XpToastProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

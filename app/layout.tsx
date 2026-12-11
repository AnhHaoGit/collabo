import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { PreferencesProvider } from "@/components/preferences";
import { Providers } from "@/components/providers";

const googleSans = localFont({
  src: [
    {
      path: "../public/fonts/GoogleSans-Regular.ttf",
      weight: "400",
      style: "normal",
    },
    {
      path: "../public/fonts/GoogleSans-Italic.ttf",
      weight: "400",
      style: "italic",
    },
    {
      path: "../public/fonts/GoogleSans-Medium.ttf",
      weight: "500",
      style: "normal",
    },
    {
      path: "../public/fonts/GoogleSans-MediumItalic.ttf",
      weight: "500",
      style: "italic",
    },
    {
      path: "../public/fonts/GoogleSans-SemiBold.ttf",
      weight: "600",
      style: "normal",
    },
    {
      path: "../public/fonts/GoogleSans-Bold.ttf",
      weight: "700",
      style: "normal",
    },
    {
      path: "../public/fonts/GoogleSans-BoldItalic.ttf",
      weight: "700",
      style: "italic",
    },
  ],
  variable: "--font-google-sans",
  display: "swap",
  fallback: ["ui-sans-serif", "system-ui", "sans-serif"],
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  title: {
    default: "Collabo — Where brands, agencies and creators collaborate",
    template: "%s · Collabo",
  },
  description:
    "Collabo speeds up the collaboration workflow between KOLs, brands and booking agencies.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  // Android: the keyboard shrinks the layout so fixed bars sit above it.
  interactiveWidget: "resizes-content",
};

// Reads the saved theme before paint so dark mode never flashes white.
const themeBootScript = `try{var t=localStorage.getItem("collabo-theme");if(t!=="dark"&&t!=="light"){t="light";}document.documentElement.dataset.theme=t;}catch(e){}`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${googleSans.variable} h-full`}
      suppressHydrationWarning
    >
      <body className="min-h-full text-ink antialiased">
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
        <PreferencesProvider>
          <Providers>{children}</Providers>
        </PreferencesProvider>
      </body>
    </html>
  );
}

import { SessionProtector } from "@/components/layout/SessionProtector";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { ThemeProvider } from "@/components/ThemeProvider";
import { TooltipProvider } from "@/components/ui/Tooltip";
import { cn } from "@/lib/cn";
import type { Metadata } from "next";
import { Cinzel, Geist, Geist_Mono, Lora } from "next/font/google";
import "./globals.css";

const fontUI = Geist({ variable: "--font-ui", subsets: ["latin"] });

const fontLora = Lora({
  variable: "--font-lora",
  subsets: ["latin"],
});

const fontCinzel = Cinzel({
  variable: "--font-cinzel",
  subsets: ["latin"],
});

const fontMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    template: "%s | Crop & Quest",
    default: "Crop & Quest - RPG Portrait Prep Tool",
  },
  description: "A local-first portrait preparation tool for RPGs and CRPGs.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(
        fontLora.variable,
        fontUI.variable,
        fontCinzel.variable,
        fontMono.variable,
        "h-full antialiased",
      )}
    >
      <body className="flex min-h-full flex-col bg-background font-sans text-foreground">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <TooltipProvider delayDuration={300}>
            <SessionProtector />
            <SiteHeader />
            <main className="flex flex-1 flex-col">{children}</main>
            <SiteFooter />
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

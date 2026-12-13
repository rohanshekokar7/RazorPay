import type { Metadata, Viewport } from "next";
import { Inter, Manrope } from "next/font/google";
import "./globals.css";
import { CartProvider } from "@/context/CartContext";
import { AgentProvider } from "@/context/AgentContext";
import { WishlistProvider } from "@/context/WishlistContext";
import { ToastProvider } from "@/context/ToastContext";
import { CartDrawer } from "@/components/CartDrawer";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-manrope",
});

export const viewport: Viewport = {
  themeColor: "#087F8C",
};

export const metadata: Metadata = {
  title: {
    default: "BuyBuddy AI | Shop Smarter",
    template: "%s | BuyBuddy AI",
  },
  description: "Discover, compare and shop smarter with your personal AI shopping assistant.",
  applicationName: "BuyBuddy AI",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
  openGraph: {
    title: "BuyBuddy AI | Shop Smarter",
    description: "Discover, compare and shop smarter with your personal AI shopping assistant.",
    siteName: "BuyBuddy AI",
    type: "website",
    images: [
      {
        url: "/images/auth-lifestyle.jpg",
        width: 1200,
        height: 630,
        alt: "BuyBuddy AI",
      },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${manrope.variable}`}>
      <body className={`${inter.className} antialiased bg-[#FFFFFF] text-[#171717]`}>
        <ToastProvider>
          <CartProvider>
            <WishlistProvider>
              <AgentProvider>
                {children}
                <CartDrawer />
              </AgentProvider>
            </WishlistProvider>
          </CartProvider>
        </ToastProvider>
      </body>
    </html>
  );
}

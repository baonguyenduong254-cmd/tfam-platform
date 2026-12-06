import type { Metadata } from "next";
import "./globals.css";
import "./editorial-theme.css";
import "./motion.css";
import "./cursor.css";
import "./typography.css";
import "./experience-design.css";
import "./zoom-layout.css";
import "./royal-theme.css";
import "./interface-polish.css";
import './update201.css';
import './world-211.css';
import './mobile-polish.css';
import './tfam-physics.css';
import {DiscoveryProvider} from './components/DiscoveryProgress';
import RoyalTheme from "./components/RoyalTheme";
import ContentProtection from "./components/ContentProtection";
import {ReaderAccountProvider} from "./components/ReaderAccount";
import BackgroundMusic from "./components/BackgroundMusic";
import ImmersiveViewport from './components/ImmersiveViewport';
import LocalPerformanceProbe from "./components/LocalPerformanceProbe";

export const viewport={width:'device-width',initialScale:1,viewportFit:'cover'};

export const metadata: Metadata = {
  title: "Through Frost and Myth | Atlas",
  description: "Explore the atlas, chronicles and characters of Through Frost and Myth.",
  icons: {
    icon: [
      { url: "/favicon.svg?v=4", type: "image/svg+xml" },
      { url: "/favicon-32x32.png?v=4", sizes: "32x32", type: "image/png" },
    ],
    shortcut: "/favicon.ico?v=4",
    apple: "/apple-touch-icon.png?v=4",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased tfam-editorial tfam-royal"><ReaderAccountProvider><DiscoveryProvider><RoyalTheme/><LocalPerformanceProbe/>{children}<ImmersiveViewport/><ContentProtection/><BackgroundMusic/></DiscoveryProvider></ReaderAccountProvider></body>
    </html>
  );
}

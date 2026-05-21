import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NexusECM",
  description: "Nexus 工程配置管理平台",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}

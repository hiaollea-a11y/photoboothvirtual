import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Evermemory — Wedding memories, beautifully kept",
  description: "A thoughtful digital photobooth for unforgettable wedding memories."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}

"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * Sticky header frame. On the home and job pages it lies transparent over the
 * dark banner, then turns white once the visitor scrolls past the top.
 */
export default function HeaderShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  // Pages that open on a dark banner: the header lies over it until the visitor scrolls.
  const onBanner = pathname === "/" || pathname.startsWith("/jobs/");
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    if (!onBanner) return;
    const update = () => setScrolled(window.scrollY > 24);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [onBanner]);

  const overlay = onBanner && !scrolled;
  return (
    <header
      data-overlay={overlay}
      className={`group sticky top-0 z-50 border-b transition-colors duration-300 ${
        overlay ? "border-white/15 bg-transparent" : "border-[#d9e5f2] bg-white/95 backdrop-blur-md"
      }`}
    >
      {children}
    </header>
  );
}

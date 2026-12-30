"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * Sticky header frame. On the home page it lies transparent over the photo
 * banner, then turns white once the visitor scrolls past the top.
 */
export default function HeaderShell({ children }: { children: React.ReactNode }) {
  const isHome = usePathname() === "/";
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    if (!isHome) return;
    const update = () => setScrolled(window.scrollY > 24);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [isHome]);

  const overlay = isHome && !scrolled;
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

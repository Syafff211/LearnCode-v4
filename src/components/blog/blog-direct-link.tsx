"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import {
  HILLTOPADS_DIRECT_LINK_ZONE_ID,
  isBlogAdsRoute,
  triggerHilltopAdsDirectLink,
} from "@/lib/blog-ads";

export function BlogDirectLink({
  children,
}: {
  children?: React.ReactNode;
}) {
  const pathname = usePathname();
  const isBlogRoute = isBlogAdsRoute(pathname);

  useEffect(() => {
    if (!isBlogRoute) return;

    const handleClick = (event: MouseEvent) => {
      triggerHilltopAdsDirectLink({ target: event.target });
    };

    document.addEventListener("click", handleClick);
    return () => {
      document.removeEventListener("click", handleClick);
    };
  }, [isBlogRoute]);

  if (!isBlogRoute) {
    return children ? <>{children}</> : null;
  }

  return (
    <div data-hilltopads-direct-link={HILLTOPADS_DIRECT_LINK_ZONE_ID}>
      {children}
    </div>
  );
}

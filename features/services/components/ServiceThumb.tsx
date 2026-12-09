"use client";

import { useState } from "react";
import { cn } from "@/lib/utils/format";

/**
 * Service image from an arbitrary external URL (there is no upload endpoint).
 * A plain <img> is used on purpose: next/image would need every host allow-listed.
 * Falls back to the service's initials when the URL is empty or broken.
 */
export default function ServiceThumb({ url, name, className }: { url: string; name: string; className?: string }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

  if (!url || failedUrl === url) {
    return (
      <span
        aria-hidden
        className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-xs font-semibold text-stone-500", className)}
      >
        {initials}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt=""
      loading="lazy"
      onError={() => setFailedUrl(url)}
      className={cn("size-10 shrink-0 rounded-lg border border-stone-200 bg-stone-50 object-cover", className)}
    />
  );
}

"use client";

import { Check, Share2 } from "lucide-react";
import { useState } from "react";

export default function ShareButton({
  url,
  title,
  label = "Share",
}: {
  url: string;
  title: string;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);

  const share = async () => {
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // The person closed the share sheet; nothing to do.
    }
  };

  return (
    <button
      type='button'
      onClick={share}
      className='inline-flex items-center gap-2 rounded-[10px] border-2 border-orange bg-transparent px-4 py-2 text-sm font-bold text-orange-dark transition hover:bg-orange/10'
    >
      {copied ? (
        <Check
          className='h-4 w-4'
          aria-hidden='true'
        />
      ) : (
        <Share2
          className='h-4 w-4'
          aria-hidden='true'
        />
      )}
      {copied ? "Link copied" : label}
    </button>
  );
}

"use client";

import { useState } from "react";
import { track } from "@/components/Analytics";

export function Copy({ text, label = "copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      className="copy"
      onClick={() => {
        void navigator.clipboard?.writeText(text).then(() => {
          track(/^curl |install|winget|brew /.test(text) ? "copy-install" : "copy-code", { text: text.slice(0, 80), page: location.pathname });
          setDone(true);
          setTimeout(() => setDone(false), 1400);
        });
      }}
    >
      {done ? "copied" : label}
    </button>
  );
}

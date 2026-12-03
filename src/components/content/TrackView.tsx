"use client";

import { useEffect } from "react";
import { apiClient } from "@/lib/api/client";

/** Records one view of a course, book or instructor profile for Admin → Analytics. */
export default function TrackView({ entityType, entityId }: { entityType: "COURSE" | "BOOK" | "PROFILE"; entityId?: string | null }) {
  useEffect(() => {
    if (!entityId || !/^[0-9a-f-]{36}$/i.test(entityId)) return;
    const key = `aloskill.viewed.${entityType}.${entityId}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      /* Storage blocked: the server still limits repeat views. */
    }
    void apiClient.post("/platform/views", { entityType, entityId }).catch(() => undefined);
  }, [entityType, entityId]);
  return null;
}

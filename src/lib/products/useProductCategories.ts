"use client";

import { PRODUCT_CATEGORIES } from "@/components/products/catalog";
import { apiClient } from "@/lib/api/client";
import { useEffect, useState } from "react";

const CACHE_MS = 5 * 60 * 1000;
let cached: { at: number; promise: Promise<string[]> } | null = null;

/**
 * Category names for the shop menus: the admin-managed list (GET /product/categories)
 * followed by the older suggested names, so nothing already linked disappears.
 */
function load(): Promise<string[]> {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.promise;
  const promise = apiClient
    .get<{ name: string }[]>("/product/categories")
    .then(r => (r.success && Array.isArray(r.data) ? r.data.map(c => c.name) : []))
    .catch(() => {
      cached = null;
      return [] as string[];
    })
    .then(names => {
      const seen = new Set(names.map(n => n.toLowerCase()));
      return [...names, ...PRODUCT_CATEGORIES.filter(n => !seen.has(n.toLowerCase()))];
    });
  cached = { at: Date.now(), promise };
  return promise;
}

export function useProductCategories(): string[] {
  const [names, setNames] = useState<string[]>([...PRODUCT_CATEGORIES]);
  useEffect(() => {
    let active = true;
    void load().then(list => {
      if (active) setNames(list);
    });
    return () => {
      active = false;
    };
  }, []);
  return names;
}

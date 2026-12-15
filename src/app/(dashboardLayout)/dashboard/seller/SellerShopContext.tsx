"use client";

import { apiClient } from "@/lib/api/client";
import type { Shop } from "@/lib/seller/types";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

type ShopState = {
  shop: Shop | null;
  loading: boolean;
  error: string;
  reload: () => Promise<void>;
};

const ShopContext = createContext<ShopState>({
  shop: null,
  loading: true,
  error: "",
  reload: async () => {},
});

export function SellerShopProvider({ children }: { children: ReactNode }) {
  const [shop, setShop] = useState<Shop | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    const response = await apiClient.get<Shop>("/seller/me");
    if (response.success && response.data) {
      setShop(response.data);
      setError("");
    } else {
      setError(response.message || "Your shop could not be loaded.");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return <ShopContext.Provider value={{ shop, loading, error, reload }}>{children}</ShopContext.Provider>;
}

export const useSellerShop = () => useContext(ShopContext);

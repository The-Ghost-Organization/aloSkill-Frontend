import districts from "@/lib/bd-division-district/districts.json";

/** District names for the seller address (sorted A–Z). */
export const DISTRICT_NAMES: string[] = (districts as { name: string }[])
  .map(d => d.name)
  .sort((a, b) => a.localeCompare(b));

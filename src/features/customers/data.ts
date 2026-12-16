import { subDays, subMinutes } from "date-fns";

import { pick, seededRandom } from "@/lib/random";

export type CustomerTier = "member" | "silver" | "gold";

export interface Customer {
  id: string;
  name: string;
  email: string;
  tier: CustomerTier;
  visits: number;
  totalSpent: number;
  lastVisit: Date;
  marketing: boolean;
}

const FIRST = ["Aisha", "Ben", "Chen", "Diego", "Emma", "Farah", "Grace", "Hiro", "Imran", "Julia"];
const LAST = ["Khan", "Lopez", "Müller", "Nakamura", "Okafor", "Patel", "Rossi", "Silva", "Tan"];

/** Deterministic mock customers. Customers have no backend yet. */
export function generateCustomers(count: number, seed = 7): Customer[] {
  const next = seededRandom(seed);
  const now = new Date();
  return Array.from({ length: count }, (_, index) => {
    const first = pick(FIRST, next);
    const last = pick(LAST, next);
    const visits = 1 + Math.floor(next() ** 2 * 120);
    const totalSpent = Math.round(visits * (6 + next() * 30) * 100) / 100;
    return {
      id: `customer-${index + 1}`,
      name: `${first} ${last}`,
      email: `${first}.${last}${index}@example.com`
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, ""),
      tier: totalSpent > 1500 ? "gold" : totalSpent > 500 ? "silver" : "member",
      visits,
      totalSpent,
      lastVisit: subMinutes(subDays(now, Math.floor(next() ** 2 * 365)), Math.floor(next() * 600)),
      marketing: next() < 0.4,
    };
  });
}

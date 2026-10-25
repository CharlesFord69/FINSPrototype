import { projectId, publicAnonKey } from "../../../utils/supabase/info";

const BASE_URL = `https://${projectId}.supabase.co/functions/v1/make-server-d79eeaf3`;

const HEADERS = {
  "Content-Type": "application/json",
  Authorization: `Bearer ${publicAnonKey}`,
};

const DATA_KEYS = [
  "aqua_cages",
  "aqua_water_quality",
  "aqua_fish_health",
  "aqua_feeding",
  "aqua_production",
  "aqua_alerts",
  "aqua_provinces",
  "aqua_municipalities",
  "aqua_farms",
  "aqua_fish_species",
  "aqua_users",
  "aqua_restock_history",
  "aqua_harvest_history",
];

// Cagayan province (prov-2) has 6 municipalities × 3 farms each
const CAGAYAN_FARM_IDS = [
  "farm-mun-prov2-1-1", "farm-mun-prov2-1-2", "farm-mun-prov2-1-3",
  "farm-mun-prov2-2-1", "farm-mun-prov2-2-2", "farm-mun-prov2-2-3",
  "farm-mun-prov2-3-1", "farm-mun-prov2-3-2", "farm-mun-prov2-3-3",
  "farm-mun-prov2-4-1", "farm-mun-prov2-4-2", "farm-mun-prov2-4-3",
  "farm-mun-prov2-5-1", "farm-mun-prov2-5-2", "farm-mun-prov2-5-3",
  "farm-mun-prov2-6-1", "farm-mun-prov2-6-2", "farm-mun-prov2-6-3",
];

// Isabela province (prov-3) has 6 municipalities × 3 farms each
const ISABELA_FARM_IDS = [
  "farm-mun-prov3-1-1", "farm-mun-prov3-1-2", "farm-mun-prov3-1-3",
  "farm-mun-prov3-2-1", "farm-mun-prov3-2-2", "farm-mun-prov3-2-3",
  "farm-mun-prov3-3-1", "farm-mun-prov3-3-2", "farm-mun-prov3-3-3",
  "farm-mun-prov3-4-1", "farm-mun-prov3-4-2", "farm-mun-prov3-4-3",
  "farm-mun-prov3-5-1", "farm-mun-prov3-5-2", "farm-mun-prov3-5-3",
  "farm-mun-prov3-6-1", "farm-mun-prov3-6-2", "farm-mun-prov3-6-3",
];

const SEED_USERS = [
  {
    id: "admin-1",
    username: "admin",
    password: "admin123",
    role: "admin",
    assignedFarmIds: [],
    twoFactorEnabled: false,
    createdAt: new Date().toISOString(),
  },
  {
    id: "lgu-cagayan-1",
    username: "lgu_cagayan",
    password: "Cagayan@2024",
    role: "user",
    assignedFarmIds: CAGAYAN_FARM_IDS,
    twoFactorEnabled: false,
    createdAt: new Date().toISOString(),
  },
  {
    id: "lgu-isabela-1",
    username: "lgu_isabela",
    password: "Isabela@2024",
    role: "user",
    assignedFarmIds: ISABELA_FARM_IDS,
    twoFactorEnabled: false,
    createdAt: new Date().toISOString(),
  },
  {
    id: "fins-user-1",
    username: "fins_user",
    password: "Fins@2024",
    role: "user",
    assignedFarmIds: [],
    twoFactorEnabled: false,
    createdAt: new Date().toISOString(),
  },
];

export async function cloudSet(key: string, value: unknown): Promise<void> {
  await fetch(`${BASE_URL}/kv/${encodeURIComponent(key)}`, {
    method: "POST",
    headers: HEADERS,
    body: JSON.stringify({ value }),
  });
}

export async function initFromCloud(): Promise<void> {
  const res = await fetch(`${BASE_URL}/kv-bulk-get`, {
    method: "POST",
    headers: HEADERS,
    body: JSON.stringify({ keys: DATA_KEYS }),
  });

  if (!res.ok) return;

  const data: Record<string, unknown> = await res.json();

  // Reseed users if seed version changed or not yet seeded
  const SEED_VERSION = "v2";
  const storedVersion = data["aqua_seed_version"] as string | null;
  if (!data["aqua_users"] || storedVersion !== SEED_VERSION) {
    data["aqua_users"] = SEED_USERS;
    await cloudSet("aqua_users", SEED_USERS);
    await cloudSet("aqua_seed_version", SEED_VERSION);
  }

  for (const [key, value] of Object.entries(data)) {
    if (value !== null && value !== undefined) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {
        // ignore quota errors
      }
    }
  }
}

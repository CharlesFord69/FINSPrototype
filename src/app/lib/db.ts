const BASE_URL = import.meta.env.VITE_SUPABASE_FUNCTIONS_URL as string;
const ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

const HEADERS = {
  "Content-Type": "application/json",
  Authorization: `Bearer ${ANON_KEY}`,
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

// Seeded accounts — stored in Supabase on first run, local fallback removed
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
    id: "user-1",
    username: "user",
    password: "user123",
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

  // Seed users on first run if not present in cloud
  if (!data["aqua_users"]) {
    data["aqua_users"] = SEED_USERS;
    await cloudSet("aqua_users", SEED_USERS);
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

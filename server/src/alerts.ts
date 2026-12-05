export interface RegionAlertStatus {
  regionName: string;
  districtName?: string;
  isAlert: boolean;
  isOblastAlert: boolean;
  isDistrictAlert: boolean;
  alertStartedAt: string | null;
  activeDistricts: string[];
  updatedAt: number;
}

interface RawDistrictInfo {
  enabled?: boolean;
  alertnow?: boolean;
  enabled_at?: string | null;
  started_at?: string | null;
}

interface RawRegionInfo {
  enabled?: boolean;
  alertnow?: boolean;
  enabled_at?: string | null;
  started_at?: string | null;
  changed?: string | null;
  districts?: Record<string, RawDistrictInfo>;
}

const DEFAULT_REGIONS = [
  'м. Київ',
  'Київська область',
  'Дніпропетровська область',
  'Львівська область',
  'Харківська область',
  'Одеська область',
  'Запорізька область',
  'Полтавська область',
  'Вінницька область',
  'Черкаська область',
  'Чернігівська область',
  'Сумська область',
  'Житомирська область',
  'Рівненська область',
  'Волинська область',
  'Івано-Франківська область',
  'Тернопільська область',
  'Хмельницька область',
  'Чернівецька область',
  'Закарпатська область',
  'Миколаївська область',
  'Кіровоградська область',
  'Херсонська область',
  'Донецька область',
  'Луганська область',
];

let regionsCache = new Map<string, RegionAlertStatus>();
let availableRegionsList: string[] = [...DEFAULT_REGIONS];
let lastFetchedAt = 0;
let isFetching = false;

export function parseUbillingAlertsPayload(payload: unknown): Map<string, RegionAlertStatus> {
  const result = new Map<string, RegionAlertStatus>();
  if (!payload || typeof payload !== 'object') return result;

  const data = payload as {
    raw?: Record<string, RawRegionInfo>;
    states?: Record<string, RawRegionInfo | boolean>;
  };
  const now = Date.now();

  if (data.raw && typeof data.raw === 'object') {
    for (const [regionName, info] of Object.entries(data.raw)) {
      if (!info || typeof info !== 'object') continue;
      const isOblastAlert = Boolean(info.enabled);
      let alertStartedAt: string | null = isOblastAlert ? (info.enabled_at ?? null) : null;
      const activeDistricts: string[] = [];

      if (info.districts && typeof info.districts === 'object') {
        for (const [dName, dInfo] of Object.entries(info.districts)) {
          if (dInfo && typeof dInfo === 'object' && dInfo.enabled) {
            activeDistricts.push(dName);
            if (!alertStartedAt && dInfo.enabled_at) {
              alertStartedAt = dInfo.enabled_at;
            }
          }
        }
      }

      result.set(regionName, {
        regionName,
        isAlert: isOblastAlert || activeDistricts.length > 0,
        isOblastAlert,
        isDistrictAlert: activeDistricts.length > 0,
        alertStartedAt,
        activeDistricts,
        updatedAt: now,
      });
    }
  }

  if (data.states && typeof data.states === 'object') {
    for (const [regionName, info] of Object.entries(data.states)) {
      const existing = result.get(regionName);
      if (typeof info === 'boolean') {
        if (!existing) {
          result.set(regionName, {
            regionName,
            isAlert: info,
            isOblastAlert: info,
            isDistrictAlert: false,
            alertStartedAt: null,
            activeDistricts: [],
            updatedAt: now,
          });
        }
        continue;
      }
      if (!info || typeof info !== 'object') continue;
      const stateAlert = Boolean(info.alertnow ?? info.enabled);
      const changed = info.started_at || info.changed;
      const validStarted = changed && changed !== '1970-01-01 03:00:00' ? changed : null;

      if (existing) {
        if (stateAlert) {
          existing.isOblastAlert = true;
          existing.isAlert = true;
          if (!existing.alertStartedAt && validStarted) {
            existing.alertStartedAt = validStarted;
          }
        }
      } else {
        result.set(regionName, {
          regionName,
          isAlert: stateAlert,
          isOblastAlert: stateAlert,
          isDistrictAlert: false,
          alertStartedAt: stateAlert ? validStarted : null,
          activeDistricts: [],
          updatedAt: now,
        });
      }
    }
  }

  return result;
}

export async function refreshAlertsCache(): Promise<void> {
  if (isFetching) return;
  isFetching = true;
  try {
    const endpoints = [
      'https://ubilling.net.ua/aerialalerts/?raw=true',
      'https://ubilling.net.ua/aerialalerts/',
    ];
    for (const url of endpoints) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3500);
        const res = await fetch(url, {
          headers: { 'User-Agent': 'UniHub-v2/1.0', Accept: 'application/json' },
          signal: controller.signal,
        });
        clearTimeout(timer);
        if (!res.ok) continue;
        const json = await res.json();
        const parsed = parseUbillingAlertsPayload(json);
        if (parsed.size > 0) {
          regionsCache = parsed;
          availableRegionsList = Array.from(parsed.keys()).sort((a, b) => a.localeCompare(b, 'uk'));
          lastFetchedAt = Date.now();
          return;
        }
      } catch {
        continue;
      }
    }
  } finally {
    isFetching = false;
  }
}

export function startAlertsPolling(): NodeJS.Timeout {
  void refreshAlertsCache();
  return setInterval(() => {
    void refreshAlertsCache();
  }, 25_000);
}

export function getAvailableRegions(): string[] {
  return availableRegionsList;
}

export function getRegionAlertStatus(regionName?: string | null): RegionAlertStatus {
  if (Date.now() - lastFetchedAt > 30_000) {
    void refreshAlertsCache();
  }
  const target = (regionName || 'м. Київ').trim();
  const cached = regionsCache.get(target);
  if (cached) return cached;

  return {
    regionName: target,
    isAlert: false,
    isOblastAlert: false,
    isDistrictAlert: false,
    alertStartedAt: null,
    activeDistricts: [],
    updatedAt: lastFetchedAt || Date.now(),
  };
}

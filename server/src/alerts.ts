export interface DistrictOption {
  id: string;
  label: string;
}

export interface RegionAlertStatus {
  regionName: string;
  cityName: string;
  districtName: string;
  isAlert: boolean;
  isOblastAlert: boolean;
  isDistrictAlert: boolean;
  alertStartedAt: string | null;
  activeDistricts: string[];
  updatedAt: number;
}

interface CachedDistrictState {
  enabled: boolean;
  startedAt: string | null;
}

interface CachedRegionRecord {
  regionName: string;
  isOblastAlert: boolean;
  oblastStartedAt: string | null;
  districts: Record<string, CachedDistrictState>;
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

const DISTRICT_CITY_HINTS: Record<string, string> = {
  'Дніпровський район': 'м. Дніпро / Дніпровський район',
  'Криворізький район': 'м. Кривий Ріг / Криворізький район',
  "Кам'янський район": "м. Кам'янське / Кам'янський район",
  'Павлоградський район': 'м. Павлоград / Павлоградський район',
  'Нікопольський район': 'м. Нікополь / Нікопольський район',
  'Самарівський район': 'м. Самар / Самарівський район',
  'Синельниківський район': 'м. Синельникове / Синельниківський район',
  'Львівський район': 'м. Львів / Львівський район',
  'Дрогобицький район': 'м. Дрогобич / Дрогобицький район',
  'Стрийський район': 'м. Стрий / Стрийський район',
  'Харківський район': 'м. Харків / Харківський район',
  'Одеський район': 'м. Одеса / Одеський район',
  'Ізмаїльський район': 'м. Ізмаїл / Ізмаїльський район',
  'Запорізький район': 'м. Запоріжжя / Запорізький район',
  'Вінницький район': 'м. Вінниця / Вінницький район',
  'Полтавський район': 'м. Полтава / Полтавський район',
  'Кременчуцький район': 'м. Кременчук / Кременчуцький район',
  'Черкаський район': 'м. Черкаси / Черкаський район',
  'Уманський район': 'м. Умань / Уманський район',
  'Чернігівський район': 'м. Чернігів / Чернігівський район',
  'Сумський район': 'м. Суми / Сумський район',
  'Житомирський район': 'м. Житомир / Житомирський район',
  'Рівненський район': 'м. Рівне / Рівненський район',
  'Луцький район': 'м. Луцьк / Луцький район',
  'Івано-Франківський район': 'м. Івано-Франківськ / Івано-Франківський район',
  'Тернопільський район': 'м. Тернопіль / Тернопільський район',
  'Хмельницький район': 'м. Хмельницький / Хмельницький район',
  'Чернівецький район': 'м. Чернівці / Чернівецький район',
  'Ужгородський район': 'м. Ужгород / Ужгородський район',
  'Мукачівський район': 'м. Мукачево / Мукачівський район',
  'Миколаївський район': 'м. Миколаїв / Миколаївський район',
  'Кропивницький район': 'м. Кропивницький / Кропивницький район',
  'Херсонський район': 'м. Херсон / Херсонський район',
  'Бучанський район': 'м. Буча, Ірпінь / Бучанський район',
  'Броварський район': 'м. Бровари / Броварський район',
  'Білоцерківський район': 'м. Біла Церква / Білоцерківський район',
  'Бориспільський район': 'м. Бориспіль / Бориспільський район',
  'Вишгородський район': 'м. Вишгород / Вишгородський район',
  'Обухівський район': 'м. Обухів / Обухівський район',
  'Фастівський район': 'м. Фастів / Фастівський район',
};

let regionsCache = new Map<string, CachedRegionRecord>();
let availableRegionsList: string[] = [...DEFAULT_REGIONS];
let districtsByRegionCache: Record<string, DistrictOption[]> = {};
let lastFetchedAt = 0;
let isFetching = false;

function formatDistrictLabel(districtId: string): string {
  return DISTRICT_CITY_HINTS[districtId] || districtId;
}

function extractCityShortLabel(districtId: string): string {
  const hint = DISTRICT_CITY_HINTS[districtId];
  if (!hint) return districtId;
  const slashIdx = hint.indexOf('/');
  return slashIdx > 0 ? hint.slice(0, slashIdx).trim() : hint;
}

export function parseUbillingAlertsPayload(payload: unknown): Map<string, CachedRegionRecord> {
  const result = new Map<string, CachedRegionRecord>();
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
      const oblastStartedAt = isOblastAlert ? (info.enabled_at ?? null) : null;
      const districts: Record<string, CachedDistrictState> = {};
      const activeDistricts: string[] = [];

      if (info.districts && typeof info.districts === 'object') {
        for (const [dName, dInfo] of Object.entries(info.districts)) {
          if (!dInfo || typeof dInfo !== 'object') continue;
          const enabled = Boolean(dInfo.enabled);
          districts[dName] = {
            enabled,
            startedAt: enabled ? (dInfo.enabled_at ?? dInfo.started_at ?? null) : null,
          };
          if (enabled) {
            activeDistricts.push(dName);
          }
        }
      }

      result.set(regionName, {
        regionName,
        isOblastAlert,
        oblastStartedAt,
        districts,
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
            isOblastAlert: info,
            oblastStartedAt: null,
            districts: {},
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
          if (!existing.oblastStartedAt && validStarted) {
            existing.oblastStartedAt = validStarted;
          }
        }
      } else {
        result.set(regionName, {
          regionName,
          isOblastAlert: stateAlert,
          oblastStartedAt: stateAlert ? validStarted : null,
          districts: {},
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
          const nextDistrictsMap: Record<string, DistrictOption[]> = {};
          for (const [rName, rec] of parsed.entries()) {
            const keys = Object.keys(rec.districts).sort((a, b) => a.localeCompare(b, 'uk'));
            if (keys.length > 0) {
              nextDistrictsMap[rName] = keys.map((id) => ({ id, label: formatDistrictLabel(id) }));
            }
          }
          districtsByRegionCache = nextDistrictsMap;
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

export function getDistrictsByRegion(): Record<string, DistrictOption[]> {
  return districtsByRegionCache;
}

export function evaluateCachedRegionStatus(
  cached: CachedRegionRecord | undefined,
  regionName: string,
  districtName?: string | null
): RegionAlertStatus {
  const targetRegion = regionName.trim();
  const targetDistrict = (districtName || '').trim();

  if (!cached) {
    return {
      regionName: targetRegion,
      cityName: targetDistrict ? extractCityShortLabel(targetDistrict) : targetRegion,
      districtName: targetDistrict,
      isAlert: false,
      isOblastAlert: false,
      isDistrictAlert: false,
      alertStartedAt: null,
      activeDistricts: [],
      updatedAt: lastFetchedAt || Date.now(),
    };
  }

  // If a specific district/city is selected, evaluate precision status for that district + oblast-wide alerts
  if (targetDistrict) {
    const matchedKey =
      Object.keys(cached.districts).find(
        (d) => d.toLowerCase() === targetDistrict.toLowerCase()
      ) || targetDistrict;
    const distInfo = cached.districts[matchedKey];
    const isDistrictAlert = Boolean(distInfo?.enabled);
    const isAlert = cached.isOblastAlert || isDistrictAlert;
    const alertStartedAt = cached.oblastStartedAt || distInfo?.startedAt || null;
    const cityLabel = extractCityShortLabel(matchedKey);

    return {
      regionName: targetRegion,
      cityName: cityLabel,
      districtName: matchedKey,
      isAlert,
      isOblastAlert: cached.isOblastAlert,
      isDistrictAlert,
      alertStartedAt: isAlert ? alertStartedAt : null,
      activeDistricts: cached.activeDistricts,
      updatedAt: cached.updatedAt,
    };
  }

  // Whole region selected
  const anyActive = cached.isOblastAlert || cached.activeDistricts.length > 0;
  let firstStarted = cached.oblastStartedAt;
  if (!firstStarted && cached.activeDistricts.length > 0) {
    firstStarted = cached.districts[cached.activeDistricts[0]]?.startedAt || null;
  }

  return {
    regionName: targetRegion,
    cityName: targetRegion,
    districtName: '',
    isAlert: anyActive,
    isOblastAlert: cached.isOblastAlert,
    isDistrictAlert: cached.activeDistricts.length > 0,
    alertStartedAt: anyActive ? firstStarted : null,
    activeDistricts: cached.activeDistricts,
    updatedAt: cached.updatedAt,
  };
}

export function getRegionAlertStatus(
  regionName?: string | null,
  districtName?: string | null
): RegionAlertStatus {
  if (Date.now() - lastFetchedAt > 30_000) {
    void refreshAlertsCache();
  }
  const targetRegion = (regionName || 'м. Київ').trim();
  const cached = regionsCache.get(targetRegion);
  return evaluateCachedRegionStatus(cached, targetRegion, districtName);
}

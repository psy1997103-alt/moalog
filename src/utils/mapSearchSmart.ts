import { CommunityMemo, Specimen } from '../types';
import { BioBlitzCenter } from '../data/communityMapData';

export const MAP_REGION_ALIAS_GROUPS: Array<{
  triggers: string[];
  tokens: string[];
  isOverseas?: boolean;
}> = [
  {
    triggers: ['서울', '서울시', '서울특별시'],
    tokens: [
      '서울',
      '성동',
      '용산',
      '송파',
      '영등포',
      '강북',
      '남산',
      '여의도',
      '샛강',
      '올림픽',
      '몽촌',
      '북한산',
      '우이',
      '한강',
    ],
  },
  {
    triggers: ['대전', '대전시', '대전광역시', '갑천', '한밭'],
    tokens: ['대전', '갑천', '한밭', '유성', '서구 만년'],
  },
  {
    triggers: ['부산', '부산시', '부산광역시', '을숙도', '낙동강'],
    tokens: ['부산', '을숙도', '사하', '낙동강'],
  },
  {
    triggers: ['수원', '경기도', '경기', '광교'],
    tokens: ['수원', '광교', '영통', '경기'],
  },
  {
    triggers: ['강원', '강원도', '설악산', '속초', '소양호'],
    tokens: ['강원', '설악', '속초', '인제', '소양'],
  },
  {
    triggers: ['충북', '충청', '괴산'],
    tokens: ['충북', '괴산', '충청'],
  },
  {
    triggers: ['제주', '제주도', '서귀포', '곶자왈', '한라산'],
    tokens: ['제주', '서귀포', '곶자왈', '한라산'],
  },
  {
    triggers: ['한국', '대한민국', '국내'],
    tokens: ['서울', '대전', '부산', '수원', '강원', '충북', '제주', '괴산', '여의도', '남산', '북한산'],
  },
  {
    triggers: ['일본', '도쿄', '교토', '오사카', 'tokyo', 'kyoto', 'osaka', 'japan'],
    tokens: ['일본', '도쿄', '교토', '오사카', '요요기', '가모가와', '아라시야마', '시부야', 'tokyo', 'kyoto'],
    isOverseas: true,
  },
  {
    triggers: ['영국', '런던', 'london', 'uk', 'england'],
    tokens: ['영국', '런던', '큐 왕립', '리치먼드', 'london', 'kew'],
    isOverseas: true,
  },
  {
    triggers: ['프랑스', '파리', '알프스', '샤모니', 'paris', 'alps', 'france', 'chamonix'],
    tokens: ['프랑스', '파리', '뱅센', '샤모니', '몽블랑', '알프스', 'paris', 'alps'],
    isOverseas: true,
  },
  {
    triggers: ['미국', '뉴욕', '캘리포니아', '샌프란시스코', 'new york', 'california', 'usa'],
    tokens: ['미국', '뉴욕', '맨해튼', '센트럴', '캘리포니아', '뮤어', '워싱턴', 'new york'],
    isOverseas: true,
  },
  {
    triggers: ['코스타리카', '몬테베르데', 'costa rica', 'monteverde'],
    tokens: ['코스타리카', '몬테베르데', '푼타레나스', 'costa rica'],
    isOverseas: true,
  },
  {
    triggers: ['호주', '시드니', 'sydney', 'australia'],
    tokens: ['호주', '시드니', '뉴사우스웨일스', '블루마운틴', 'sydney'],
    isOverseas: true,
  },
  {
    triggers: ['케냐', '나이로비', 'kenya', 'nairobi'],
    tokens: ['케냐', '나이로비', 'kenya', 'nairobi'],
    isOverseas: true,
  },
  {
    triggers: ['전세계', '해외', '글로벌', '외국'],
    tokens: ['일본', '영국', '프랑스', '미국', '코스타리카', '호주', '케냐'],
    isOverseas: true,
  },
];

const PLACE_SUFFIX_OR_WORDS = [
  '공원',
  '수목원',
  '식물원',
  '생태원',
  '생태공원',
  '국립공원',
  '보호구역',
  '습지',
  '자생지',
  '우이령',
  '호수',
  '숲',
  '산',
  '강',
  '천',
  '도',
  '섬',
  '한강',
  '몽촌호',
  '서울숲',
  '남산',
  '여의도',
  '샛강',
  '북한산',
  '올림픽',
  'park',
  'garden',
  'forest',
  'reserve',
  'lake',
  'mountain',
  'woods',
  'bay',
];

export interface ActiveRegionContext {
  countryCode: string;
  countryLabel: string;
  isKorea: boolean;
}

export function isKoreaCoord(lat: number, lng: number): boolean {
  return lat >= 32.8 && lat <= 38.9 && lng >= 124.2 && lng <= 131.5;
}

export function detectRegionContext(lat: number, lng: number): ActiveRegionContext {
  if (isKoreaCoord(lat, lng)) {
    return { countryCode: 'KR', countryLabel: '대한민국', isKorea: true };
  }
  if (lat >= 24 && lat <= 46 && lng >= 122 && lng <= 146) {
    return { countryCode: 'JP', countryLabel: '일본', isKorea: false };
  }
  if (lat >= 49.5 && lat <= 59 && lng >= -8.5 && lng <= 2.2) {
    return { countryCode: 'GB', countryLabel: '영국', isKorea: false };
  }
  if (lat >= 41.3 && lat <= 51.3 && lng >= -5.2 && lng <= 9.7) {
    return { countryCode: 'FR', countryLabel: '프랑스 · 유럽', isKorea: false };
  }
  if (lat >= 35 && lat <= 72 && lng >= -12 && lng <= 32) {
    return { countryCode: 'EU', countryLabel: '유럽', isKorea: false };
  }
  if (lat >= 24 && lat <= 50 && lng >= -126 && lng <= -66) {
    return { countryCode: 'US', countryLabel: '미국 · 북미', isKorea: false };
  }
  if (lat >= 7 && lat <= 24 && lng >= -93 && lng <= -77) {
    return { countryCode: 'CR', countryLabel: '코스타리카 · 중미', isKorea: false };
  }
  if (lat >= -44 && lat <= -10 && lng >= 112 && lng <= 155) {
    return { countryCode: 'AU', countryLabel: '호주 · 오세아니아', isKorea: false };
  }
  if (lat >= -5 && lat <= 5.5 && lng >= 33 && lng <= 42.5) {
    return { countryCode: 'KE', countryLabel: '케냐 · 동아프리카', isKorea: false };
  }
  return { countryCode: 'INTL', countryLabel: '글로벌', isKorea: false };
}

export function formatDistanceForUser(km: number, unitSystem: 'metric' | 'imperial' = 'metric'): string {
  if (unitSystem === 'imperial') {
    const miles = km * 0.621371;
    if (miles < 0.2) {
      const feet = Math.max(100, Math.round(miles * 5280));
      return `${feet}ft`;
    }
    return `${miles.toFixed(1)}mi`;
  }
  if (km < 1) return `${Math.max(50, Math.round(km * 1000))}m`;
  return `${km.toFixed(1)}km`;
}

export function isPlaceInKorea(place: BioBlitzCenter): boolean {
  if (place.countryCode) return place.countryCode === 'KR';
  if (place.country) return place.country === 'KR';
  return isKoreaCoord(place.lat, place.lng);
}

export function isPlaceInRegion(place: BioBlitzCenter, region: ActiveRegionContext): boolean {
  if (region.isKorea) return isPlaceInKorea(place);
  if (place.countryCode && place.countryCode === region.countryCode) return true;
  const placeRegion = detectRegionContext(place.lat, place.lng);
  return placeRegion.countryCode === region.countryCode;
}

function haversineDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export interface RankedMajorPlace {
  place: BioBlitzCenter;
  recordCount: number;
  speciesCount: number;
  distKm: number;
  isSameRegion: boolean;
  reasonLabel: string;
}

/**
 * Ranks major exploration places dynamically for ANY country/region on Earth.
 * Criteria: (1) Current region match, (2) Observation & species density within 3km,
 * (3) Proximity to current map center.
 */
export function rankMajorPlacesForRegion(
  places: BioBlitzCenter[],
  memos: CommunityMemo[],
  specimens: Specimen[],
  centerLat: number,
  centerLng: number
): RankedMajorPlace[] {
  if (!places || places.length === 0) return [];
  const region = detectRegionContext(centerLat, centerLng);

  return places
    .map((place) => {
      const distKm = haversineDistanceKm(centerLat, centerLng, place.lat, place.lng);
      const nearbyMemos = memos.filter(
        (m) =>
          !m.isProtectedSpecies &&
          (m.placeName === place.name ||
            m.placeName.includes(place.name.split(' ')[0]) ||
            haversineDistanceKm(place.lat, place.lng, m.lat, m.lng) <= 3.0)
      );
      const nearbySpecimens = specimens.filter(
        (sp) =>
          sp.isCollected &&
          !sp.isPending &&
          !sp.isDeleted &&
          typeof sp.locationCoord?.lat === 'number' &&
          typeof sp.locationCoord?.lng === 'number' &&
          haversineDistanceKm(place.lat, place.lng, sp.locationCoord.lat, sp.locationCoord.lng) <= 3.0
      );

      const speciesSet = new Set<string>([
        ...nearbyMemos.map((m) => m.speciesKoreanName),
        ...nearbySpecimens.map((s) => s.koreanName),
      ]);
      const recordCount = nearbyMemos.length + nearbySpecimens.length;
      const speciesCount = speciesSet.size;
      const isSameRegion = isPlaceInRegion(place, region) || distKm <= 250;

      const reasonLabel =
        recordCount > 0
          ? `기록 ${recordCount} · ${speciesCount}종`
          : place.countryLabel || place.habitatType;

      return {
        place,
        recordCount,
        speciesCount,
        distKm,
        isSameRegion,
        reasonLabel,
      };
    })
    .sort((a, b) => {
      if (a.isSameRegion !== b.isSameRegion) return a.isSameRegion ? -1 : 1;
      const scoreA = a.recordCount * 4 + a.speciesCount * 2 - Math.min(80, a.distKm * 0.12);
      const scoreB = b.recordCount * 4 + b.speciesCount * 2 - Math.min(80, b.distKm * 0.12);
      if (Math.abs(scoreB - scoreA) > 1.5) return scoreB - scoreA;
      return a.distKm - b.distKm;
    });
}

export interface ReverseGeocodePlace {
  name: string;
  locality: string;
  city: string;
  district: string;
  countryCode?: string;
  countryLabel?: string;
  habitatType: string;
}

const reverseGeocodeCache = new Map<string, ReverseGeocodePlace>();
const nominatimSearchCache = new Map<string, BioBlitzCenter[]>();

export async function reverseGeocodeNominatim(
  lat: number,
  lng: number,
  lang: string = 'ko'
): Promise<ReverseGeocodePlace> {
  const cacheKey = `${lat.toFixed(3)},${lng.toFixed(3)},${lang}`;
  const cached = reverseGeocodeCache.get(cacheKey);
  if (cached) return cached;

  const fallbackRegion = detectRegionContext(lat, lng);
  const coordLabel = `${lat.toFixed(3)}°, ${lng.toFixed(3)}°`;
  try {
    const acceptLang = lang === 'en' ? 'en' : `${lang},en`;
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=14&addressdetails=1&accept-language=${encodeURIComponent(
        acceptLang
      )}`,
      { signal: AbortSignal.timeout(6500) }
    );
    if (!res.ok) {
      return {
        name: `${fallbackRegion.countryLabel} 일대`,
        locality: coordLabel,
        city: '',
        district: '',
        countryCode: fallbackRegion.countryCode,
        countryLabel: fallbackRegion.countryLabel,
        habitatType: '관찰 장소',
      };
    }
    const data = await res.json();
    const addr = data?.address || {};
    const countryCode = addr.country_code
      ? String(addr.country_code).toUpperCase()
      : fallbackRegion.countryCode;
    const countryLabel = addr.country ? String(addr.country) : fallbackRegion.countryLabel;
    const city = String(
      addr.city || addr.province || addr.state || addr.county || addr.region || ''
    );
    const district = String(
      addr.borough || addr.suburb || addr.quarter || addr.town || addr.village || ''
    );
    const poiName = String(
      data?.name ||
        addr.park ||
        addr.nature_reserve ||
        addr.leisure ||
        addr.natural ||
        addr.water ||
        addr.tourism ||
        addr.road ||
        district ||
        city ||
        ''
    ).trim();
    const cleanCity = city.replace(/특별시|광역시|특별자치시|도$/, '').trim();
    const displayName =
      poiName && district && poiName !== district && !poiName.includes(district)
        ? `${district} ${poiName}`
        : poiName || district || cleanCity || `${countryLabel} 일대`;
    const locality = [countryLabel, cleanCity, district]
      .filter(Boolean)
      .filter((v, i, arr) => arr.indexOf(v) === i)
      .join(' · ');
    const cat = String(data?.category || '').toLowerCase();
    const typ = String(data?.type || '').toLowerCase();
    const habitatType =
      typ.includes('wetland') || typ.includes('water') || typ.includes('river') || cat === 'waterway'
        ? '습지 · 수변'
        : typ.includes('forest') || typ.includes('wood') || typ.includes('peak') || typ.includes('mountain')
        ? '숲 · 산림'
        : typ.includes('park') || typ.includes('garden') || typ.includes('nature_reserve')
        ? '공원 · 생태 녹지'
        : typ.includes('beach') || typ.includes('coast') || typ.includes('island')
        ? '해안 · 섬'
        : '관찰 장소';

    const result: ReverseGeocodePlace = {
      name: displayName.slice(0, 40),
      locality: locality || coordLabel,
      city: cleanCity,
      district,
      countryCode,
      countryLabel,
      habitatType,
    };
    if (reverseGeocodeCache.size > 120) reverseGeocodeCache.clear();
    reverseGeocodeCache.set(cacheKey, result);
    return result;
  } catch {
    return {
      name: `${fallbackRegion.countryLabel} 일대`,
      locality: coordLabel,
      city: '',
      district: '',
      countryCode: fallbackRegion.countryCode,
      countryLabel: fallbackRegion.countryLabel,
      habitatType: '관찰 장소',
    };
  }
}

export async function searchGlobalPlacesNominatimWithStatus(
  rawQuery: string,
  lang: string = 'ko'
): Promise<{ hits: BioBlitzCenter[]; error: boolean }> {
  const q = rawQuery.trim();
  if (q.length < 2) return { hits: [], error: false };
  const searchKey = `${lang}:${q.toLowerCase()}`;
  const cached = nominatimSearchCache.get(searchKey);
  if (cached) return { hits: cached, error: false };

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { hits: [], error: true };
  }

  try {
    const acceptLang = lang === 'en' ? 'en' : `${lang},en`;
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&accept-language=${encodeURIComponent(
        acceptLang
      )}&limit=8&addressdetails=1&q=${encodeURIComponent(q)}`,
      { signal: AbortSignal.timeout(7000) }
    );
    if (!res.ok) return { hits: [], error: true };
    const data = await res.json();
    if (!Array.isArray(data)) return { hits: [], error: false };
    const parsed = data
      .map((item: any, idx: number): BioBlitzCenter | null => {
        const lat = Number(item.lat);
        const lng = Number(item.lon);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
        const addr = item.address || {};
        const countryCode = addr.country_code ? String(addr.country_code).toUpperCase() : undefined;
        const countryLabel = addr.country ? String(addr.country) : undefined;
        const parts = String(item.display_name || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        const isValidPlaceToken = (v?: string | null) => {
          const t = (v || '').trim();
          return t.length > 1 && !/^[ㄱ-ㅎㅏ-ㅣ\s]+$/.test(t);
        };
        const rawCandidateName = [item.name, parts[0], parts[1], q].find((c) => isValidPlaceToken(c));
        if (!rawCandidateName) return null;
        const name = String(rawCandidateName).trim();
        const locality = parts.slice(1, 3).join(' · ');
        const typeLabel =
          addr.city || addr.county || addr.borough || addr.state
            ? String(addr.state || addr.city || addr.county || addr.borough)
            : '글로벌 탐색 지역';
        return {
          id: `global-nom-${item.place_id || idx}`,
          name,
          description: locality || countryLabel || `${lat.toFixed(3)}°, ${lng.toFixed(3)}°`,
          lat,
          lng,
          habitatType: typeLabel,
          country: isKoreaCoord(lat, lng) ? 'KR' : 'INTL',
          countryCode,
          countryLabel,
        };
      })
      .filter((x): x is BioBlitzCenter => Boolean(x));
    if (nominatimSearchCache.size > 100) nominatimSearchCache.clear();
    nominatimSearchCache.set(searchKey, parsed);
    return { hits: parsed, error: false };
  } catch {
    return { hits: [], error: true };
  }
}

export async function searchGlobalPlacesNominatim(
  rawQuery: string,
  lang: string = 'ko'
): Promise<BioBlitzCenter[]> {
  const { hits } = await searchGlobalPlacesNominatimWithStatus(rawQuery, lang);
  return hits;
}

export function isMemoInKorea(memo: CommunityMemo): boolean {
  return isKoreaCoord(memo.lat, memo.lng);
}

export function isSpecimenInKorea(sp: Specimen, resolvedLat: number, resolvedLng: number): boolean {
  const locText = `${sp.locationCoord?.country || ''} ${sp.locationCoord?.city || ''} ${sp.locationCoord?.name || ''}`.toLowerCase();
  if (
    locText.includes('일본') ||
    locText.includes('영국') ||
    locText.includes('프랑스') ||
    locText.includes('미국') ||
    locText.includes('호주') ||
    locText.includes('케냐') ||
    locText.includes('코스타리카')
  ) {
    return false;
  }
  return isKoreaCoord(resolvedLat, resolvedLng);
}

export function isExplicitOverseasQuery(rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return false;
  return MAP_REGION_ALIAS_GROUPS.some(
    (g) => g.isOverseas && g.triggers.some((t) => q === t || q.includes(t))
  );
}

export function matchesRegionOrText(text: string | undefined, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  const target = (text || '').toLowerCase();
  if (!target) return false;
  if (target.includes(q)) return true;
  return MAP_REGION_ALIAS_GROUPS.some(
    (group) =>
      group.triggers.some((t) => q === t || q.includes(t)) &&
      group.tokens.some((tok) => target.includes(tok))
  );
}

/**
 * Classifies whether a search query clearly intends a geographic place/region
 * vs. an ambiguous keyword or creature/species search.
 */
export function classifySearchIntent(
  rawQuery: string,
  places: BioBlitzCenter[]
): 'place' | 'species' {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return 'place';

  // 1. Explicit region/city aliases
  const matchesRegionTrigger = MAP_REGION_ALIAS_GROUPS.some((group) =>
    group.triggers.some((t) => q === t || q.includes(t) || (q.length >= 2 && t.startsWith(q)))
  );
  if (matchesRegionTrigger) return 'place';

  // 2. Explicit place noun/suffix
  if (q.length >= 2 && PLACE_SUFFIX_OR_WORDS.some((w) => q.includes(w) || (w.length >= 2 && w === q))) {
    return 'place';
  }

  // 3. Direct multi-char word match against known place titles
  if (q.length >= 2) {
    const matchesPlaceName = places.some((p) => {
      const words = p.name.toLowerCase().split(/[\s·]+/);
      return words.some((w) => w.startsWith(q) || q.includes(w));
    });
    if (matchesPlaceName) return 'place';
  }

  return 'species';
}

export function getSpecimenBestScore(sp: Specimen): number {
  const scores = (sp.observations || [])
    .map((o) => (typeof o.photoScore === 'number' ? o.photoScore : 0))
    .filter((n) => n > 0);
  if (scores.length > 0) return Math.max(...scores);
  if (typeof sp.confidence === 'number' && sp.confidence > 0) return sp.confidence;
  return 78;
}

export function getMemoScore(memo: CommunityMemo, ownSpecimens: Specimen[]): number {
  const linked = ownSpecimens.find(
    (s) => (memo.specimenId && s.id === memo.specimenId) || s.koreanName === memo.speciesKoreanName
  );
  if (linked) {
    return getSpecimenBestScore(linked);
  }
  return Math.min(98, 70 + Math.round((memo.likesCount || 0) * 0.45));
}

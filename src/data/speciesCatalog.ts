/**
 * Moalog Unified Species Catalog Schema & Geo-Sharded Routing Policy
 *
 * Design Goals:
 * 1. Single unified catalog (NEVER split into separate "wild" vs "livestock" DBs,
 *    preventing catastrophic cross-domain fallbacks like magpie -> pig).
 * 2. Domestic-first (KR Core pack schema ready for NIBR 2,304종 + pets/livestock).
 * 3. Zero bottleneck for overseas travel & global launch:
 *    - Geo-routes lightweight region packs (KR / JP / TW / SEA / EU / NA / OC / GLOBAL).
 *    - Unknown overseas species escalate to the live Global Registry Bridge
 *      (GBIF Backbone + iNaturalist) and auto-promote into the shared dynamic catalog.
 * 4. Targeted RAG: injects ONLY the relevant conflictGroup disambiguation rule
 *    instead of dumping every rule into every LLM prompt.
 */

export type SpeciesDomain = 'wild' | 'livestock' | 'pet' | 'horticulture';

export type RegionPackId = 'KR' | 'JP' | 'TW' | 'SEA' | 'EU' | 'NA' | 'OC' | 'GLOBAL';

export type MatchPolicyMode = 'kr_strict_closed_set' | 'kr_core_with_global_bridge' | 'global_hybrid';

export type IdentifyMatchStatus =
  | 'MATCHED_FAST'
  | 'MATCHED_RERANKED'
  | 'MATCHED_LOCAL_CORE'
  | 'GLOBAL_REGISTRY_PROMOTED'
  | 'OUT_OF_DB'
  | 'UNVERIFIED_CANDIDATE';

export type RerankReason =
  | 'low_confidence'
  | 'narrow_margin'
  | 'conflict_group'
  | 'device_hint_mismatch'
  | 'deep_verify'
  | 'no_stage1_candidates'
  | null;

export interface Stage1Candidate {
  dbId: string;
  koreanName: string;
  scientificName: string;
  category?: string;
  score: number; // 0..1 (also accepts 0..100 normalized on server)
  domain?: SpeciesDomain;
  conflictGroup?: string;
  regionPacks?: RegionPackId[];
}

export interface ConflictGroupRule {
  id: string;
  label: string;
  memberScientificNames: string[];
  deviceHintKeywords: string[];
  disambiguationRule: string;
  /** Which domestic/wild hint words strongly favor livestock/pet over wild ancestor */
  domesticSignalKeywords?: string[];
  /** Coarse category guard so a bird hint never triggers a mammal mismatch blindly */
  allowedCategories?: string[];
}

export interface CatalogSpeciesEntry {
  dbId: string;
  koreanName: string;
  englishName?: string;
  scientificName: string;
  category: string;
  domain: SpeciesDomain;
  conflictGroup?: string;
  regionPacks: RegionPackId[];
  aliases?: string[];
  displayNote?: string;
}

export const CATALOG_SCHEMA_VERSION = '2026.12-geo-hybrid-v1';

export const REGION_PACKS: Record<
  RegionPackId,
  { label: string; description: string; defaultLanguage: string }
> = {
  KR: {
    label: '한국 핵심 팩 (NIBR + 반려·가축)',
    description: '국립생물자원관(NIBR) 국내 기준종 2,304종 및 국내 인기 반려·가축·원예 품종',
    defaultLanguage: 'ko',
  },
  JP: {
    label: '일본·동아시아 여행 팩',
    description: '일본 여행 시 빈출 야생·조류·원예종 및 한·일 공통종',
    defaultLanguage: 'ja',
  },
  TW: {
    label: '대만·아열대 여행 팩',
    description: '대만·아열대 권역 관찰 빈출종',
    defaultLanguage: 'zh',
  },
  SEA: {
    label: '동남아시아 여행 팩',
    description: '동남아 열대·해양·조류·곤충 권역 팩',
    defaultLanguage: 'en',
  },
  EU: {
    label: '유럽 권역 팩',
    description: '유럽 온대 야생종·도시 조류·원예종',
    defaultLanguage: 'en',
  },
  NA: {
    label: '북미 권역 팩',
    description: '북미 국립공원·도심 야생종 및 글로벌 공통종',
    defaultLanguage: 'en',
  },
  OC: {
    label: '오세아니아 권역 팩',
    description: '호주·뉴질랜드 고유종 및 남반구 해양 조류',
    defaultLanguage: 'en',
  },
  GLOBAL: {
    label: '글로벌 브리지 (GBIF · iNaturalist 실시간)',
    description: '지역 팩 외 해외종·희귀종을 공식 글로벌 레지스트리로 실시간 검증·승격',
    defaultLanguage: 'en',
  },
};

export const CONFLICT_GROUP_RULES: ConflictGroupRule[] = [
  {
    id: 'suid_pig',
    label: '돼지 · 멧돼지 충돌군',
    memberScientificNames: ['sus scrofa', 'sus scrofa domesticus', 'babyrousa togeanensis'],
    deviceHintKeywords: ['pig', 'hog', 'swine', 'piglet', 'livestock', 'farm', 'barn', '돼지', '축사'],
    domesticSignalKeywords: ['pig', 'piglet', 'farm', 'barn', 'pen', 'livestock', '돼지', '축사', '우리'],
    allowedCategories: ['mammals'],
    disambiguationRule:
      '축사·울타리·사료·분홍빛/얼룩 매끈한 피부·짧은 털·처진 귀·둥근 주둥이면 집돼지/미니돼지(Sus scrofa domesticus). 짙은 갈색/검은 거친 강모·긴 주둥이·엄니·야생 산림 배경이면 멧돼지(Sus scrofa).',
  },
  {
    id: 'bovid_cattle',
    label: '소 · 한우 · 젖소 충돌군',
    memberScientificNames: ['bos taurus', 'bos taurus coreanae', 'bubalus bubalis'],
    deviceHintKeywords: ['cow', 'cattle', 'calf', 'bull', 'ox', 'livestock', 'farm', '소', '한우', '젖소'],
    domesticSignalKeywords: ['cow', 'cattle', 'calf', 'farm', 'barn', 'ear tag', '젖소', '한우', '축사'],
    allowedCategories: ['mammals'],
    disambiguationRule:
      '황갈색 단모·귀표·축사/목장은 한우(Bos taurus coreanae). 흑백 얼룩무늬와 유방 발달이 뚜렷하면 홀스타인 젖소(Bos taurus). 짙은 회흑색 체형과 넓게 휜 뿔은 물소.',
  },
  {
    id: 'poultry_bird',
    label: '가금류(집닭·집오리) · 야생 조류 충돌군',
    memberScientificNames: ['gallus gallus', 'gallus gallus domesticus', 'phasianus colchicus', 'anas platyrhynchos domesticus'],
    deviceHintKeywords: ['chicken', 'rooster', 'hen', 'poultry', 'farm', '닭', '오리', '가금'],
    domesticSignalKeywords: ['chicken', 'rooster', 'hen', 'poultry', 'coop', '닭', '마당', '농장'],
    allowedCategories: ['birds'],
    disambiguationRule:
      '마당·농장·사육 환경의 흰색/통통한 체형·짧은 꼬리는 집닭(Gallus gallus domesticus) 또는 집오리. 야생 풀숲·긴 꼬리깃·금속광 목깃은 꿩·청둥오리 등 야생 조류로 구분.',
  },
  {
    id: 'anatidae_duck',
    label: '오리과 근연종 충돌군',
    memberScientificNames: ['anas platyrhynchos', 'anas zonorhyncha', 'aix galericulata', 'anas platyrhynchos domesticus'],
    deviceHintKeywords: ['duck', 'waterfowl', 'mallard', '오리'],
    allowedCategories: ['birds'],
    disambiguationRule:
      '녹색 머리·노란 부리·흰 목띠 수컷은 청둥오리. 부리 끝만 노랗고 눈선이 뚜렷하면 흰뺨검둥오리. 화려한 부채꼴 깃은 원앙. 흰 털에 통통한 사육 개체는 집오리.',
  },
  {
    id: 'canid_dog',
    label: '반려견 품종 · 야생 개과 충돌군',
    memberScientificNames: ['canis lupus familiaris', 'canis lupus', 'nyctereutes procyonoides', 'vulpes vulpes'],
    deviceHintKeywords: ['dog', 'puppy', 'pet', 'hound', 'retriever', 'terrier', 'poodle', 'indoor', '강아지', '반려견', '개'],
    domesticSignalKeywords: ['dog', 'puppy', 'pet', 'collar', 'leash', 'indoor', '반려견', '목줄', '실내'],
    allowedCategories: ['mammals'],
    disambiguationRule:
      '목줄·실내·공원·보호자 환경이면 반려견 품종(Canis lupus familiaris). 진돗개(삼각 선 귀·말린 꼬리), 시바견(여우상·붉은 황갈색), 골든 리트리버(긴 금색 이중모·처진 귀), 비숑 프리제(하얀 곱슬 털), 웰시 코기, 푸들, 포메라니안 등. 특징이 혼재하면 믹스견.',
  },
  {
    id: 'felid_cat',
    label: '반려묘 품종 · 야생 고양이과 충돌군',
    memberScientificNames: ['felis catus', 'prionailurus bengalensis'],
    deviceHintKeywords: ['cat', 'kitten', 'feline', 'pet', 'indoor', '고양이', '반려묘'],
    domesticSignalKeywords: ['cat', 'kitten', 'pet', 'indoor', 'collar', '고양이', '실내'],
    allowedCategories: ['mammals'],
    disambiguationRule:
      '실내·길가·담장·태비/삼색/턱시도 무늬는 집고양이/코리안 숏헤어(Felis catus) 또는 해당 품종묘. 뚜렷한 표범형 점무늬와 이마의 굵은 흰·검은 세로줄, 야생 산림 환경은 삵(Prionailurus bengalensis).',
  },
  {
    id: 'albatross',
    label: '알바트로스(신천옹과) 근연종 충돌군',
    memberScientificNames: [
      'phoebastria nigripes',
      'phoebastria albatrus',
      'diomedea epomophora',
      'diomedea exulans',
      'diomedeidae',
    ],
    deviceHintKeywords: ['albatross', 'seabird', 'ocean', '알바트로스', '신천옹'],
    allowedCategories: ['birds'],
    disambiguationRule:
      '전체가 짙은 그을음 갈색·검은 부리와 검은 다리면 검은발알바트로스(Phoebastria nigripes). 성체 흰 몸에 날개 윗면 검은 면적이 넓고 붉은 기 도는 분홍 부리면 나그네알바트로스(Diomedea exulans). 날개 윗면까지 넓게 하얗고 윗부리 절단선에 검은 선이 뚜렷하면 로열알바트로스(Diomedea epomophora). 북태평양 아성체/노란 정수리·분홍 부리는 알바트로스(단미신천옹, Phoebastria albatrus).',
  },
  {
    id: 'butterflies_vanessa',
    label: '멋쟁이나비류 근연종 충돌군',
    memberScientificNames: ['vanessa cardui', 'vanessa indica'],
    deviceHintKeywords: ['butterfly', 'insect', '나비'],
    allowedCategories: ['insects'],
    disambiguationRule:
      '앞날개 바탕이 넓고 밝은 주황빛이며 흑색 띠가 끊어져 보이면 작은멋쟁이나비(Vanessa cardui). 뒷날개 테두리에 주황색 띠가 짙고 앞날개 중앙 붉은 띠가 뚜렷하면 큰멋쟁이나비(Vanessa indica).',
  },
  {
    id: 'horticulture',
    label: '원예 재배 품종 충돌군',
    memberScientificNames: ['rosa hybrid', 'hydrangea macrophylla', 'tulipa gesneriana', 'phalaenopsis'],
    deviceHintKeywords: ['flowerpot', 'garden', 'bouquet', 'rose', 'tulip', 'orchid', '화분', '꽃다발', '정원'],
    domesticSignalKeywords: ['flowerpot', 'pot', 'bouquet', 'greenhouse', '화분', '온실', '재배'],
    allowedCategories: ['plants'],
    disambiguationRule:
      '화분·꽃다발·화단·개량 겹꽃 형태는 야생 근연종과 구분해 원예 품종(장미·수국·튤립·호접란 등) 또는 원예 교배종으로 표기.',
  },
];

/**
 * Single unified seed catalog (schema reference for NIBR 2,304종 + domestic breeds + global travel species).
 * In production, rows are hydrated from the reviewed DB/vector store into this exact shape.
 */
export const CORE_CATALOG_SEED: CatalogSpeciesEntry[] = [
  // --- Domestic / Livestock / Pets (Single table, tagged by domain & conflictGroup) ---
  {
    dbId: 'DOM_MAM_0001',
    koreanName: '집돼지',
    englishName: 'Domestic Pig',
    scientificName: 'Sus scrofa domesticus',
    category: 'mammals',
    domain: 'livestock',
    conflictGroup: 'suid_pig',
    regionPacks: ['KR', 'JP', 'TW', 'SEA', 'EU', 'NA', 'OC', 'GLOBAL'],
    aliases: ['돼지', '미니돼지', '사육돼지', '가축돼지', 'pig', 'domestic pig'],
    displayNote: '가축화 아종 (멧돼지/돼지 충돌군)',
  },
  {
    dbId: 'KR_MAM_0012',
    koreanName: '멧돼지',
    englishName: 'Wild Boar',
    scientificName: 'Sus scrofa',
    category: 'mammals',
    domain: 'wild',
    conflictGroup: 'suid_pig',
    regionPacks: ['KR', 'JP', 'TW', 'EU'],
    aliases: ['wild boar', '야생멧돼지'],
  },
  {
    dbId: 'DOM_MAM_0002',
    koreanName: '한우',
    englishName: 'Hanwoo Cattle',
    scientificName: 'Bos taurus coreanae',
    category: 'mammals',
    domain: 'livestock',
    conflictGroup: 'bovid_cattle',
    regionPacks: ['KR'],
    aliases: ['누렁이', '한국소', 'hanwoo'],
  },
  {
    dbId: 'DOM_MAM_0003',
    koreanName: '젖소',
    englishName: 'Dairy Cattle',
    scientificName: 'Bos taurus',
    category: 'mammals',
    domain: 'livestock',
    conflictGroup: 'bovid_cattle',
    regionPacks: ['KR', 'JP', 'EU', 'NA', 'OC', 'GLOBAL'],
    aliases: ['홀스타인', '소', 'cow', 'cattle', 'holstein'],
  },
  {
    dbId: 'DOM_BRD_0001',
    koreanName: '집닭',
    englishName: 'Domestic Chicken',
    scientificName: 'Gallus gallus domesticus',
    category: 'birds',
    domain: 'livestock',
    conflictGroup: 'poultry_bird',
    regionPacks: ['KR', 'JP', 'TW', 'SEA', 'EU', 'NA', 'OC', 'GLOBAL'],
    aliases: ['닭', '토종닭', '수탉', '암탉', 'chicken'],
  },
  {
    dbId: 'DOM_BRD_0002',
    koreanName: '집오리',
    englishName: 'Domestic Duck',
    scientificName: 'Anas platyrhynchos domesticus',
    category: 'birds',
    domain: 'livestock',
    conflictGroup: 'anatidae_duck',
    regionPacks: ['KR', 'JP', 'EU', 'NA', 'GLOBAL'],
    aliases: ['오리', '흰오리', 'domestic duck'],
  },
  {
    dbId: 'PET_MAM_0001',
    koreanName: '진돗개',
    englishName: 'Korean Jindo',
    scientificName: 'Canis lupus familiaris',
    category: 'mammals',
    domain: 'pet',
    conflictGroup: 'canid_dog',
    regionPacks: ['KR', 'GLOBAL'],
    aliases: ['jindo', '백구', '황구'],
  },
  {
    dbId: 'PET_MAM_0002',
    koreanName: '골든 리트리버',
    englishName: 'Golden Retriever',
    scientificName: 'Canis lupus familiaris',
    category: 'mammals',
    domain: 'pet',
    conflictGroup: 'canid_dog',
    regionPacks: ['KR', 'JP', 'EU', 'NA', 'OC', 'GLOBAL'],
    aliases: ['리트리버', 'golden retriever'],
  },
  {
    dbId: 'PET_MAM_0003',
    koreanName: '비숑 프리제',
    englishName: 'Bichon Frise',
    scientificName: 'Canis lupus familiaris',
    category: 'mammals',
    domain: 'pet',
    conflictGroup: 'canid_dog',
    regionPacks: ['KR', 'JP', 'EU', 'NA', 'GLOBAL'],
    aliases: ['비숑', 'bichon frise'],
  },
  {
    dbId: 'PET_MAM_0004',
    koreanName: '시바견',
    englishName: 'Shiba Inu',
    scientificName: 'Canis lupus familiaris',
    category: 'mammals',
    domain: 'pet',
    conflictGroup: 'canid_dog',
    regionPacks: ['KR', 'JP', 'EU', 'NA', 'GLOBAL'],
    aliases: ['시바', 'shiba inu'],
  },
  {
    dbId: 'PET_MAM_0005',
    koreanName: '믹스견',
    englishName: 'Mixed-breed Dog',
    scientificName: 'Canis lupus familiaris',
    category: 'mammals',
    domain: 'pet',
    conflictGroup: 'canid_dog',
    regionPacks: ['KR', 'JP', 'TW', 'SEA', 'EU', 'NA', 'OC', 'GLOBAL'],
    aliases: ['잡종견', '시골개', 'mixed breed'],
  },
  {
    dbId: 'PET_MAM_0101',
    koreanName: '코리안 숏헤어',
    englishName: 'Korean Shorthair',
    scientificName: 'Felis catus',
    category: 'mammals',
    domain: 'pet',
    conflictGroup: 'felid_cat',
    regionPacks: ['KR'],
    aliases: ['코숏', '치즈태비', '고등어태비', '길고양이', '턱시도고양이'],
  },
  {
    dbId: 'KR_MAM_0025',
    koreanName: '삵',
    englishName: 'Leopard Cat',
    scientificName: 'Prionailurus bengalensis',
    category: 'mammals',
    domain: 'wild',
    conflictGroup: 'felid_cat',
    regionPacks: ['KR', 'JP', 'TW', 'SEA'],
    aliases: ['살쾡이', 'leopard cat'],
  },
  // --- Domestic Wild Core Samples ---
  {
    dbId: 'KR_BRD_0001',
    koreanName: '까치',
    englishName: 'Oriental Magpie',
    scientificName: 'Pica serica',
    category: 'birds',
    domain: 'wild',
    regionPacks: ['KR', 'JP', 'TW'],
    aliases: ['한국까치', 'magpie'],
  },
  {
    dbId: 'KR_BRD_0010',
    koreanName: '물총새',
    englishName: 'Common Kingfisher',
    scientificName: 'Alcedo atthis',
    category: 'birds',
    domain: 'wild',
    regionPacks: ['KR', 'JP', 'TW', 'EU'],
    aliases: ['kingfisher'],
  },
  {
    dbId: 'KR_BRD_0022',
    koreanName: '청둥오리',
    englishName: 'Mallard',
    scientificName: 'Anas platyrhynchos',
    category: 'birds',
    domain: 'wild',
    conflictGroup: 'anatidae_duck',
    regionPacks: ['KR', 'JP', 'EU', 'NA', 'GLOBAL'],
    aliases: ['mallard'],
  },
  {
    dbId: 'KR_BRD_0023',
    koreanName: '흰뺨검둥오리',
    englishName: 'Eastern Spot-billed Duck',
    scientificName: 'Anas zonorhyncha',
    category: 'birds',
    domain: 'wild',
    conflictGroup: 'anatidae_duck',
    regionPacks: ['KR', 'JP', 'TW'],
  },
  {
    dbId: 'KR_INS_0104',
    koreanName: '작은멋쟁이나비',
    englishName: 'Painted Lady',
    scientificName: 'Vanessa cardui',
    category: 'insects',
    domain: 'wild',
    conflictGroup: 'butterflies_vanessa',
    regionPacks: ['KR', 'JP', 'EU', 'NA', 'GLOBAL'],
    aliases: ['painted lady'],
  },
  {
    dbId: 'KR_INS_0105',
    koreanName: '큰멋쟁이나비',
    englishName: 'Indian Red Admiral',
    scientificName: 'Vanessa indica',
    category: 'insects',
    domain: 'wild',
    conflictGroup: 'butterflies_vanessa',
    regionPacks: ['KR', 'JP', 'TW', 'SEA'],
  },
  // --- Pelagic / Overseas / Rare Lookalike Pack (Albatross 4 species) ---
  {
    dbId: 'GLB_BRD_0201',
    koreanName: '알바트로스',
    englishName: 'Short-tailed Albatross',
    scientificName: 'Phoebastria albatrus',
    category: 'birds',
    domain: 'wild',
    conflictGroup: 'albatross',
    regionPacks: ['KR', 'JP', 'NA', 'GLOBAL'],
    aliases: ['신천옹', '단미신천옹', 'short-tailed albatross'],
  },
  {
    dbId: 'GLB_BRD_0202',
    koreanName: '검은발알바트로스',
    englishName: 'Black-footed Albatross',
    scientificName: 'Phoebastria nigripes',
    category: 'birds',
    domain: 'wild',
    conflictGroup: 'albatross',
    regionPacks: ['JP', 'NA', 'OC', 'GLOBAL'],
    aliases: ['검은발신천옹', '감은발알바트루스', 'black-footed albatross'],
  },
  {
    dbId: 'GLB_BRD_0203',
    koreanName: '로열알바트로스',
    englishName: 'Royal Albatross',
    scientificName: 'Diomedea epomophora',
    category: 'birds',
    domain: 'wild',
    conflictGroup: 'albatross',
    regionPacks: ['OC', 'GLOBAL'],
    aliases: ['왕알바트로스', '남부왕신천옹', 'royal albatross'],
  },
  {
    dbId: 'GLB_BRD_0204',
    koreanName: '나그네알바트로스',
    englishName: 'Wandering Albatross',
    scientificName: 'Diomedea exulans',
    category: 'birds',
    domain: 'wild',
    conflictGroup: 'albatross',
    regionPacks: ['OC', 'GLOBAL'],
    aliases: ['왕신천옹', 'snowy albatross', 'wandering albatross'],
  },
];

/**
 * Zero-latency bounding-box region pack resolver (offline & minor-privacy safe).
 * Never sends GPS to external APIs.
 */
export function resolveRegionPackFromLocation(params: {
  lat?: number;
  lng?: number;
  language?: string;
}): { regionPack: RegionPackId; source: 'gps_bbox' | 'language_fallback' } {
  const { lat, lng, language = 'ko' } = params;
  if (typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng)) {
    // Check Korea first (narrow bbox) so Busan/Jeju never fall into Japan's wider bbox
    if (lat >= 33.0 && lat <= 38.7 && lng >= 124.5 && lng <= 131.9) {
      return { regionPack: 'KR', source: 'gps_bbox' };
    }
    if (lat >= 21.8 && lat <= 25.4 && lng >= 119.9 && lng <= 122.1) {
      return { regionPack: 'TW', source: 'gps_bbox' };
    }
    if (lat >= 24.0 && lat <= 45.7 && lng >= 129.0 && lng <= 146.0) {
      return { regionPack: 'JP', source: 'gps_bbox' };
    }
    if (lat >= -11.0 && lat <= 23.5 && lng >= 92.0 && lng <= 141.0) {
      return { regionPack: 'SEA', source: 'gps_bbox' };
    }
    if (lat >= -48.0 && lat <= -10.0 && lng >= 110.0 && lng <= 180.0) {
      return { regionPack: 'OC', source: 'gps_bbox' };
    }
    if (lat >= 35.0 && lat <= 71.5 && lng >= -11.0 && lng <= 40.0) {
      return { regionPack: 'EU', source: 'gps_bbox' };
    }
    if (lat >= 15.0 && lat <= 72.0 && lng >= -169.0 && lng <= -52.0) {
      return { regionPack: 'NA', source: 'gps_bbox' };
    }
    return { regionPack: 'GLOBAL', source: 'gps_bbox' };
  }

  const normLang = String(language || 'ko').trim().toLowerCase();
  if (normLang.startsWith('ko')) return { regionPack: 'KR', source: 'language_fallback' };
  if (normLang.startsWith('ja')) return { regionPack: 'JP', source: 'language_fallback' };
  return { regionPack: 'GLOBAL', source: 'language_fallback' };
}

export function resolveMatchPolicy(params: {
  regionPack: RegionPackId;
  strictDbOnly?: boolean;
  regionMode?: 'auto' | 'kr_core' | 'global_hybrid';
}): MatchPolicyMode {
  if (params.strictDbOnly === true) {
    return 'kr_strict_closed_set';
  }
  if (params.regionMode === 'global_hybrid') {
    return 'global_hybrid';
  }
  if (params.regionPack === 'KR') {
    return 'kr_core_with_global_bridge';
  }
  return 'global_hybrid';
}

export function normalizeStage1Score(score: number): number {
  if (!Number.isFinite(score) || score <= 0) return 0;
  return score > 1 ? Math.min(1, score / 100) : Math.min(1, score);
}

export function findCatalogEntry(
  scientificName?: string,
  koreanName?: string,
  extraEntries: CatalogSpeciesEntry[] = []
): CatalogSpeciesEntry | null {
  const sci = String(scientificName || '').trim().toLowerCase();
  const ko = String(koreanName || '').trim().toLowerCase();
  const all = [...CORE_CATALOG_SEED, ...extraEntries];

  if (ko) {
    const exactKo = all.find(
      (e) =>
        e.koreanName.toLowerCase() === ko ||
        (e.aliases || []).some((a) => a.toLowerCase() === ko)
    );
    if (exactKo) return exactKo;
  }
  if (sci) {
    // Prefer exact binomial/trinomial match; avoid collapsing domestic breeds onto wrong breed
    const exactSciMatches = all.filter((e) => e.scientificName.toLowerCase() === sci);
    if (exactSciMatches.length === 1) return exactSciMatches[0];
    if (exactSciMatches.length > 1 && ko) {
      const sub = exactSciMatches.find(
        (e) => e.koreanName.toLowerCase().includes(ko) || ko.includes(e.koreanName.toLowerCase())
      );
      if (sub) return sub;
    }
  }
  return null;
}

export function findConflictGroupsForCandidates(
  candidates: Stage1Candidate[]
): string[] {
  const groupSet = new Set<string>();
  for (const cand of candidates) {
    if (cand.conflictGroup) {
      groupSet.add(cand.conflictGroup);
      continue;
    }
    const sci = String(cand.scientificName || '').trim().toLowerCase();
    for (const rule of CONFLICT_GROUP_RULES) {
      if (rule.memberScientificNames.some((m) => sci === m || sci.startsWith(m))) {
        groupSet.add(rule.id);
      }
    }
  }
  return Array.from(groupSet);
}

export function getTargetedRagRules(params: {
  conflictGroupIds: string[];
  deviceHints?: string[];
  regionPack: RegionPackId;
  matchPolicy: MatchPolicyMode;
  hintText?: string;
}): string[] {
  const hintLower = [
    ...(params.deviceHints || []),
    params.hintText || '',
  ]
    .join(' ')
    .toLowerCase();

  const matchedRules = new Map<string, ConflictGroupRule>();
  for (const id of params.conflictGroupIds) {
    const found = CONFLICT_GROUP_RULES.find((r) => r.id === id);
    if (found) matchedRules.set(found.id, found);
  }

  // Also include rules triggered directly by on-device hints (e.g., "pig", "dog", "albatross")
  if (hintLower.trim()) {
    for (const rule of CONFLICT_GROUP_RULES) {
      if (rule.deviceHintKeywords.some((kw) => hintLower.includes(kw.toLowerCase()))) {
        matchedRules.set(rule.id, rule);
      }
    }
  }

  // When no Stage-1 candidates narrow the set yet, include the compact domestic/livestock core rules
  if (matchedRules.size === 0 && params.conflictGroupIds.length === 0) {
    for (const rule of CONFLICT_GROUP_RULES.slice(0, 6)) {
      matchedRules.set(rule.id, rule);
    }
  }

  const lines: string[] = [
    `[지역 권역: ${params.regionPack} · ${REGION_PACKS[params.regionPack].label} | 매칭 정책: ${params.matchPolicy}]`,
  ];
  for (const rule of matchedRules.values()) {
    lines.push(`- [${rule.label}] ${rule.disambiguationRule}`);
  }
  if (params.deviceHints && params.deviceHints.length > 0) {
    lines.push(
      `- [온디바이스 보조 힌트 — 덮어쓰기 금지, 교차검증 참고용]: ${params.deviceHints
        .slice(0, 10)
        .join(', ')}`
    );
  }
  return lines;
}

/**
 * Deterministic Stage-2 gate: decides whether to skip LLM (MATCHED_FAST, 0 LLM cost)
 * or invoke Stage-2 LLM Strict Re-ranking over the candidate allowlist.
 *
 * Key safety guarantee: a device hint (e.g. "pig") NEVER replaces an unrelated
 * high-confidence wild bird (e.g. magpie) unless the bird is actually low-confidence
 * or has a matching mammal candidate inside Stage-1 candidates.
 */
export function evaluateStage2Gate(params: {
  candidatesFromStage1: Stage1Candidate[];
  deviceHints?: string[];
  deepVerify?: boolean;
}): {
  shouldCallStage2: boolean;
  rerankReason: RerankReason;
  matchedConflictGroups: string[];
  deviceHintMismatch: boolean;
  sortedCandidates: Array<Stage1Candidate & { normalizedScore: number }>;
  autoAcceptedCandidate: (Stage1Candidate & { normalizedScore: number }) | null;
} {
  const sortedCandidates = [...params.candidatesFromStage1]
    .filter((c) => c && c.dbId && (c.koreanName || c.scientificName))
    .map((c) => ({ ...c, normalizedScore: normalizeStage1Score(c.score) }))
    .sort((a, b) => b.normalizedScore - a.normalizedScore);

  if (sortedCandidates.length === 0) {
    return {
      shouldCallStage2: true,
      rerankReason: 'no_stage1_candidates',
      matchedConflictGroups: [],
      deviceHintMismatch: false,
      sortedCandidates: [],
      autoAcceptedCandidate: null,
    };
  }

  const top1 = sortedCandidates[0];
  const top2 = sortedCandidates[1];
  const margin = top2 ? top1.normalizedScore - top2.normalizedScore : top1.normalizedScore;

  // Count how many candidates share a conflictGroup
  const groupCounts = new Map<string, number>();
  const matchedConflictGroups = findConflictGroupsForCandidates(sortedCandidates);
  for (const cand of sortedCandidates) {
    const groups = findConflictGroupsForCandidates([cand]);
    for (const g of groups) {
      groupCounts.set(g, (groupCounts.get(g) || 0) + 1);
    }
  }
  const hasConflictCollision = Array.from(groupCounts.values()).some((cnt) => cnt >= 2);

  // Check if on-device hints strongly suggest domestic variant inside top candidates
  const hintsLower = (params.deviceHints || []).map((h) => String(h).trim().toLowerCase()).filter(Boolean);
  let deviceHintMismatch = false;
  if (hintsLower.length > 0) {
    const top1IsWild = !top1.domain || top1.domain === 'wild';
    for (const rule of CONFLICT_GROUP_RULES) {
      const hasDomesticSignal = (rule.domesticSignalKeywords || []).some((kw) =>
        hintsLower.some((h) => h.includes(kw.toLowerCase()))
      );
      if (!hasDomesticSignal) continue;
      // Only trigger mismatch if a candidate inside Stage-1 actually belongs to this conflict group
      // (prevents turning a pure magpie photo into a pig lookup!)
      const hasGroupCandidate = sortedCandidates.some((c) =>
        findConflictGroupsForCandidates([c]).includes(rule.id)
      );
      if (top1IsWild && hasGroupCandidate) {
        deviceHintMismatch = true;
        break;
      }
    }
  }

  if (params.deepVerify) {
    return {
      shouldCallStage2: true,
      rerankReason: 'deep_verify',
      matchedConflictGroups,
      deviceHintMismatch,
      sortedCandidates,
      autoAcceptedCandidate: null,
    };
  }
  if (deviceHintMismatch) {
    return {
      shouldCallStage2: true,
      rerankReason: 'device_hint_mismatch',
      matchedConflictGroups,
      deviceHintMismatch,
      sortedCandidates,
      autoAcceptedCandidate: null,
    };
  }
  if (hasConflictCollision && top1.normalizedScore < 0.92) {
    return {
      shouldCallStage2: true,
      rerankReason: 'conflict_group',
      matchedConflictGroups,
      deviceHintMismatch,
      sortedCandidates,
      autoAcceptedCandidate: null,
    };
  }
  if (top1.normalizedScore < 0.8) {
    return {
      shouldCallStage2: true,
      rerankReason: 'low_confidence',
      matchedConflictGroups,
      deviceHintMismatch,
      sortedCandidates,
      autoAcceptedCandidate: null,
    };
  }
  if (top2 && margin < 0.15) {
    return {
      shouldCallStage2: true,
      rerankReason: 'narrow_margin',
      matchedConflictGroups,
      deviceHintMismatch,
      sortedCandidates,
      autoAcceptedCandidate: null,
    };
  }

  return {
    shouldCallStage2: false,
    rerankReason: null,
    matchedConflictGroups,
    deviceHintMismatch: false,
    sortedCandidates,
    autoAcceptedCandidate: top1,
  };
}

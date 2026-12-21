export interface ApiSourceConfig {
  tag: string;         // e.g., "iNaturalist · GBIF"
  shortTag: string;    // e.g., "iNaturalist · GBIF"
  fullLabel: string;   // e.g., "iNaturalist Taxa API · GBIF Backbone Taxonomy"
  sourceName: string;  // e.g., "iNaturalist Open REST API & GBIF Backbone Taxonomy"
  lastUpdated: string; // e.g., "2026.09.20 (실시간 동기화)"
}

export const API_SOURCES = {
  general: {
    tag: "iNaturalist · GBIF (CC BY 4.0)",
    shortTag: "iNaturalist · GBIF",
    fullLabel: "iNaturalist Taxa API · GBIF Backbone Taxonomy (CC BY 4.0)",
    sourceName: "iNaturalist Open Taxa API & GBIF Backbone Taxonomy (CC BY 4.0)",
    lastUpdated: "실시간 API 조회",
  },
  appearance: {
    tag: "GBIF · iNaturalist · NIBR",
    shortTag: "GBIF · iNaturalist",
    fullLabel: "GBIF Backbone Taxonomy (CC BY 4.0) · iNaturalist Taxa · 모아로그 생태 DB",
    sourceName: "GBIF Species Match & iNaturalist Taxa REST API",
    lastUpdated: "실시간 API 조회",
  },
  habitat: {
    tag: "iNaturalist · 모아로그 DB",
    shortTag: "iNaturalist · DB",
    fullLabel: "iNaturalist Taxa API · 국립생물자원관(NIBR) 기준 생태 DB",
    sourceName: "iNaturalist Open Taxa API & 모아로그 기준 생태 DB",
    lastUpdated: "실시간 API 조회",
  },
  dietAndBehavior: {
    tag: "AI 요약 · 모아로그 DB",
    shortTag: "생태 DB · AI 요약",
    fullLabel: "국립생물자원관(NIBR) 기준 생태 DB · AI 생태 요약",
    sourceName: "모아로그 기준 생태 DB & AI 생태 요약 (참고용)",
    lastUpdated: "실시간 조회",
  },
  etymology: {
    tag: "GBIF · Wikipedia",
    shortTag: "GBIF · Wikipedia",
    fullLabel: "GBIF Backbone Taxonomy (CC BY 4.0) · Wikipedia REST API (CC BY-SA 4.0)",
    sourceName: "GBIF Species Match API & Wikipedia Summary REST API",
    lastUpdated: "실시간 API 조회",
  },
  conservation: {
    tag: "한국의 멸종위기종 · NIBR",
    shortTag: "NIBR · 환경부",
    fullLabel: "환경부 한국의 멸종위기종 · 국립생물자원관(NIBR) 국가생물종목록 기준",
    sourceName: "환경부 한국의 멸종위기종 & 국립생물자원관(NIBR) 기준 정보",
    lastUpdated: "공공 데이터 기준",
  },
  taxonomy: {
    tag: "iNaturalist · GBIF",
    shortTag: "iNaturalist · GBIF",
    fullLabel: "iNaturalist Ancestor Hierarchy · GBIF Backbone (CC BY 4.0)",
    sourceName: "iNaturalist Ancestor Hierarchy & GBIF Backbone Taxonomy (CC BY 4.0)",
    lastUpdated: "실시간 API 조회",
  },
  fieldNotes: {
    tag: "iNaturalist · 현장 기록",
    shortTag: "iNaturalist · 기록",
    fullLabel: "iNaturalist 관찰 통계 API · 사용자 현장 관찰 노트",
    sourceName: "iNaturalist Observations API & 현장 관찰 노트",
    lastUpdated: "실시간 조회",
  },
  keyIdentification: {
    tag: "GBIF · iNaturalist · AI",
    shortTag: "GBIF · iNat · AI",
    fullLabel: "GBIF Backbone Taxonomy · iNaturalist Taxa · 동정 포인트 요약",
    sourceName: "GBIF Backbone Taxonomy & iNaturalist Taxa API",
    lastUpdated: "실시간 조회",
  },
  observationGuide: {
    tag: "모아로그 생태 DB · AI",
    shortTag: "생태 DB · AI",
    fullLabel: "국립생물자원관(NIBR) 야생생물 관찰 기준 · AI 관찰 팁",
    sourceName: "모아로그 생태 가이드 & AI 관찰 팁 (참고용)",
    lastUpdated: "실시간 조회",
  },
  phenologyHistogram: {
    tag: "iNaturalist Histogram",
    shortTag: "iNat Histogram API",
    fullLabel: "iNaturalist Observations Histogram REST API (통계 집계)",
    sourceName: "iNaturalist Monthly Phenology Histogram API",
    lastUpdated: "실시간 API 조회",
  },
  habitatField: {
    tag: "Open-Meteo · Nominatim",
    shortTag: "Open-Meteo · OSM",
    fullLabel: "Open-Meteo 기상 API · OpenStreetMap Nominatim 지명 조회",
    sourceName: "Open-Meteo Weather API & Nominatim Reverse Geocoding",
    lastUpdated: "현장 위치 조회",
  },
  fieldEtiquette: {
    tag: "NIBR 야생생물 관찰 수칙",
    shortTag: "NIBR 관찰 수칙",
    fullLabel: "국립생물자원관(NIBR) 야생생물 탐사 윤리 및 보호종 서식지 보호 수칙",
    sourceName: "국립생물자원관(NIBR) 탐사 수칙",
    lastUpdated: "상시 적용",
  },
  phenology: {
    tag: "iNaturalist Histogram",
    shortTag: "iNaturalist Histogram",
    fullLabel: "iNaturalist Monthly Observations Histogram API",
    sourceName: "iNaturalist Observations Histogram API",
    lastUpdated: "실시간 API 조회",
  },
  ecoDex: {
    tag: "GBIF · NIBR 보전지수",
    shortTag: "GBIF · NIBR",
    fullLabel: "GBIF Backbone (CC BY 4.0) · NIBR 국가생물종 보전 기준",
    sourceName: "GBIF Backbone (CC BY 4.0) & NIBR 보전 지표",
    lastUpdated: "공공 데이터 기준",
  },
  photoArtVision: {
    tag: "AI Vision 구도 분석",
    shortTag: "AI Vision 분석",
    fullLabel: "모아로그 AI Vision 사진 구도·생태 분석 (참고용)",
    sourceName: "AI Multimodal Vision 사진 구도 분석",
    lastUpdated: "실시간 비전 분석",
  },
} as const;


export type ApiSourceCategory = keyof typeof API_SOURCES;

/**
 * Helper function to retrieve standardized API source attribution metadata.
 */
export function getApiSource(category: ApiSourceCategory = 'general', customSource?: string): ApiSourceConfig {
  const config = API_SOURCES[category] || API_SOURCES.general;
  
  if (customSource && customSource.trim().length > 0) {
    return {
      ...config,
      fullLabel: customSource,
      sourceName: customSource,
    };
  }

  return config;
}

/**
 * Returns shared identification card metadata for consistent source attribution across all views.
 */
export function getIdentificationSourceMetadata(category: ApiSourceCategory = 'general', customSource?: string) {
  const source = getApiSource(category, customSource);
  return {
    sourceName: source.sourceName,
    lastUpdated: source.lastUpdated,
    fullLabel: source.fullLabel,
    tag: source.tag,
    shortTag: source.shortTag,
  };
}

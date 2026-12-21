import { NaturalistPersona, SpecimenCategory } from '../types';

export interface PersonaProfile {
  id: NaturalistPersona;
  title: string;
  badgeTitle: string;
  level: string;
  icon: string;
  description: string;
  accentColor: string;
  specialtyChips: string[];
  mcpSourceTag: string;
  recommendedCategories: SpecimenCategory[];
}

export const NATURALIST_PERSONAS: Record<NaturalistPersona, PersonaProfile> = {
  general: {
    id: 'general',
    title: '만능 탐험가',
    badgeTitle: '도시 생태 기록관',
    level: 'Lv.3 전천후 관찰자',
    icon: 'Compass',
    description: '식물, 조류, 곤충 등 다양한 생물군',
    accentColor: '#6d8911',
    specialtyChips: ['식물·조류·곤충', '다양한 생물군', '도심 생태계', '종 다양성'],
    mcpSourceTag: 'Google Places & Open Ecology Global MCP',
    recommendedCategories: ['plants', 'birds', 'insects', 'mammals'],
  },
  botanist: {
    id: 'botanist',
    title: '식물 탐험가',
    badgeTitle: '야생식물 분류학자',
    level: 'Lv.4 식물도감 큐레이터',
    icon: 'Leaf',
    description: '야생화, 나무, 풀 등 다양한 식물',
    accentColor: '#5fa800',
    specialtyChips: ['야생화', '나무', '풀', '형태학적 형질'],
    mcpSourceTag: 'Global Botanical Index & Flora of Korea MCP',
    recommendedCategories: ['plants'],
  },
  entomologist: {
    id: 'entomologist',
    title: '곤충 탐험가',
    badgeTitle: '마이크로 생태 분석관',
    level: 'Lv.3 곤충 분류학자',
    icon: 'Bug',
    description: '나비, 잠자리, 딱정벌레 등 곤충',
    accentColor: '#f2b705',
    specialtyChips: ['나비', '잠자리', '딱정벌레', '수분 매개'],
    mcpSourceTag: 'Entomological Global Species Registry MCP',
    recommendedCategories: ['insects'],
  },
  birder: {
    id: 'birder',
    title: '조류 탐험가',
    badgeTitle: '야생 조류 필드 연구원',
    level: 'Lv.4 조류 생태 마스터',
    icon: 'Feather',
    description: '텃새, 철새, 물새 등 다양한 조류',
    accentColor: '#6f9bd6',
    specialtyChips: ['텃새', '철새', '물새', '울음소리 식별'],
    mcpSourceTag: 'BirdLife International IBA & Lynx Edicions Handbook MCP',
    recommendedCategories: ['birds'],
  },
  mammalogist: {
    id: 'mammalogist',
    title: '포유류 탐험가',
    badgeTitle: '포유류 생태 추적관',
    level: 'Lv.4 야생동물 서식지 추적자',
    icon: 'Footprints',
    description: '다람쥐, 고라니 등 포유류와 동물 발자국',
    accentColor: '#c8702a',
    specialtyChips: ['다람쥐·청설모', '동물 발자국', '생태 통로', '야생동물 흔적'],
    mcpSourceTag: 'Wild Mammal Tracker & NIBR Ecosystem MCP',
    recommendedCategories: ['mammals'],
  },
  mycologist: {
    id: 'mycologist',
    title: '균류 탐험가',
    badgeTitle: '버섯 분류학 분석관',
    level: 'Lv.4 자실체·균사체 마스터',
    icon: 'Sparkles',
    description: '버섯, 곰팡이 등 다양한 균류',
    accentColor: '#7a5646',
    specialtyChips: ['야생버섯', '부생균', '자실체 형태', '독성/식용 분류'],
    mcpSourceTag: 'MycoBank & Global Fungal Index MCP',
    recommendedCategories: ['fungi'],
  },
  herpetologist: {
    id: 'herpetologist',
    title: '양서·파충류 탐험가',
    badgeTitle: '양서·파충류 생태 기록관',
    level: 'Lv.4 냉혈동물 관찰자',
    icon: 'Sun',
    description: '개구리, 도롱뇽, 도마뱀, 뱀 등 양서·파충류',
    accentColor: '#1fa38a',
    specialtyChips: ['개구리·도롱뇽', '도마뱀·뱀', '수변·습지 생태', '변온동물'],
    mcpSourceTag: 'Global Herpetology Index & AmphibiaWeb MCP',
    recommendedCategories: ['reptiles', 'amphibians'],
  },
  ichthyologist: {
    id: 'ichthyologist',
    title: '어류 탐험가',
    badgeTitle: '어류 생태 분석관',
    level: 'Lv.4 수중 생물 마스터',
    icon: 'Fish',
    description: '하천, 호수, 바다에 서식하는 다양한 어류',
    accentColor: '#2f5fd0',
    specialtyChips: ['민물고기', '바닷고기', '수중 생태', '하천 지표종'],
    mcpSourceTag: 'FishBase & Global Fish Diversity MCP',
    recommendedCategories: ['fishes'],
  },
  invertebrates: {
    id: 'invertebrates',
    title: '무척추동물 탐험가',
    badgeTitle: '무척추동물 생태 기록관',
    level: 'Lv.3 미소생태 관찰자',
    icon: 'Shell',
    description: '달팽이, 게, 거미, 해파리 등 무척추동물',
    accentColor: '#e8896a',
    specialtyChips: ['달팽이·연체동물', '게·갑각류', '거미류', '갯벌·조간대'],
    mcpSourceTag: 'Global Invertebrate & Marine Index MCP',
    recommendedCategories: ['arachnids', 'mollusks', 'crustaceans', 'others'],
  },
};

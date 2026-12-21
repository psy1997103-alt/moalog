import { Badge, Specimen, UserStats, UserAccount } from '../types';
import { getAppFeatureFlags } from '../utils/launchPolicy';

export interface ExplorerBadgeDefinition {
  id: string;
  title: string;
  icon: string;
  desc: string;
  category: string;
  targetProgress: number;
  progressUnit: string;
  tip: string;
  tier: 'bronze' | 'silver' | 'gold' | 'legend';
  xpReward: number;
  isCommunityOnly?: boolean;
}

/**
 * 5-2. 뱃지 총 45개 구성:
 * - 공통 21개 (레전드 1개 포함, 커뮤니티 전용 3개 포함)
 * - 분류 8개 × 3단계(동 · 은 · 금) = 24개
 * XP 보상 (2026-12-04 확정): 동 +20 · 은 +50 · 금 +100 · 레전드 +300
 */
export const EXPLORER_BADGES_MASTER: ExplorerBadgeDefinition[] = [
  // ========================
  // 공통 21개
  // ========================
  {
    id: 'badge-01',
    title: '첫 도감 오픈',
    icon: '🌟',
    desc: '첫 야생 생물 포착 · 등록 달성',
    category: '입문',
    targetProgress: 1,
    progressUnit: '종',
    tip: '카메라 포착으로 첫 번째 생물 도감 카드를 열어 보세요.',
    tier: 'bronze',
    xpReward: 20,
  },
  {
    id: 'badge-06',
    title: '도감 개척자',
    icon: '🛡️',
    desc: '포착으로 서로 다른 5종 수집',
    category: '도감',
    targetProgress: 5,
    progressUnit: '종',
    tip: '직접 포착한 야생 생물 5종을 모아 보세요.',
    tier: 'silver',
    xpReward: 50,
  },
  {
    id: 'badge-09',
    title: '올라운드 마스터',
    icon: '🌍',
    desc: '포착으로 도감 10종 컴플릿',
    category: '도감',
    targetProgress: 10,
    progressUnit: '종',
    tip: '10가지 생물을 포착해 나만의 자연 도감을 채워 보세요.',
    tier: 'gold',
    xpReward: 100,
  },
  {
    id: 'badge-col-20',
    title: '자연 백과사전',
    icon: '📚',
    desc: '포착으로 도감 20종 수집',
    category: '도감',
    targetProgress: 20,
    progressUnit: '종',
    tip: '공원·산·하천을 다니며 20종 이상의 도감을 쌓아 보세요.',
    tier: 'gold',
    xpReward: 100,
  },
  {
    id: 'badge-att-7',
    title: '7일 탐험 루틴',
    icon: '📅',
    desc: '연속 7일 출석 달성',
    category: '출석',
    targetProgress: 7,
    progressUnit: '일',
    tip: '매일 가볍게 앱을 열어 7일 연속 출석을 이어가 보세요.',
    tier: 'bronze',
    xpReward: 20,
  },
  {
    id: 'badge-att-14',
    title: '2주 자연 러너',
    icon: '🔥',
    desc: '연속 14일 출석 달성',
    category: '출석',
    targetProgress: 14,
    progressUnit: '일',
    tip: '14일 연속 출석하면 실버 등급과 +50 XP를 받아요.',
    tier: 'silver',
    xpReward: 50,
  },
  {
    id: 'badge-att-30',
    title: '한 달 네이처 메이트',
    icon: '🏅',
    desc: '연속 30일 출석 달성',
    category: '출석',
    targetProgress: 30,
    progressUnit: '일',
    tip: '한 달 연속 출석을 달성하면 골드 뱃지와 +100 XP를 받아요.',
    tier: 'gold',
    xpReward: 100,
  },
  {
    id: 'badge-obs-10',
    title: '성실한 관찰자',
    icon: '🔍',
    desc: '카메라 포착 누적 10회 달성',
    category: '기록',
    targetProgress: 10,
    progressUnit: '회',
    tip: '같은 생물이라도 여러 날·장소에서 포착하면 누적돼요.',
    tier: 'bronze',
    xpReward: 20,
  },
  {
    id: 'badge-08',
    title: '계절 기록가',
    icon: '🍂',
    desc: '카메라 포착 누적 25회 달성',
    category: '기록',
    targetProgress: 25,
    progressUnit: '회',
    tip: '바뀌는 계절마다 생물의 변화를 포착해 남겨 보세요.',
    tier: 'silver',
    xpReward: 50,
  },
  {
    id: 'badge-obs-50',
    title: '필드 연대기',
    icon: '📓',
    desc: '카메라 포착 누적 50회 달성',
    category: '기록',
    targetProgress: 50,
    progressUnit: '회',
    tip: '50번의 생생한 현장 포착으로 나만의 생태 연대기를 완성해요.',
    tier: 'gold',
    xpReward: 100,
  },
  {
    id: 'badge-hab-2',
    title: '동네 산책가',
    icon: '🥾',
    desc: '서로 다른 서식지 2곳 탐사',
    category: '탐사',
    targetProgress: 2,
    progressUnit: '곳',
    tip: '집 앞 공원과 하천처럼 다른 환경에서 생물을 포착해 보세요.',
    tier: 'bronze',
    xpReward: 20,
  },
  {
    id: 'badge-07',
    title: '필드 파이어니어',
    icon: '🗺️',
    desc: '서로 다른 서식지 4곳 탐사',
    category: '탐사',
    targetProgress: 4,
    progressUnit: '곳',
    tip: '도시·공원·숲·습지 등 다양한 장소에서 기록을 남겨 보세요.',
    tier: 'silver',
    xpReward: 50,
  },
  {
    id: 'badge-hab-7',
    title: '생태 탐사대',
    icon: '🧭',
    desc: '서로 다른 서식지 7곳 탐사',
    category: '탐사',
    targetProgress: 7,
    progressUnit: '곳',
    tip: '일곱 곳 이상의 서식지를 발로 뛰며 기록한 진정한 탐험가예요.',
    tier: 'gold',
    xpReward: 100,
  },
  {
    id: 'badge-div-3',
    title: '생태 호기심',
    icon: '✨',
    desc: '서로 다른 3개 분류 포착',
    category: '다양성',
    targetProgress: 3,
    progressUnit: '분류',
    tip: '식물·곤충·조류 등 3가지 다른 분류의 생물을 포착해 보세요.',
    tier: 'bronze',
    xpReward: 20,
  },
  {
    id: 'badge-div-5',
    title: '다양성 수호자',
    icon: '🌱',
    desc: '서로 다른 5개 분류 포착',
    category: '다양성',
    targetProgress: 5,
    progressUnit: '분류',
    tip: '땅·하늘·물가까지 5개 이상의 분류를 넘나들어 보세요.',
    tier: 'silver',
    xpReward: 50,
  },
  {
    id: 'badge-div-8',
    title: '모든 생명의 친구',
    icon: '💎',
    desc: '8개 생물 분류 모두 포착',
    category: '다양성',
    targetProgress: 8,
    progressUnit: '분류',
    tip: '식물부터 균류·무척추동물까지 8분류를 모두 포착해 보세요.',
    tier: 'gold',
    xpReward: 100,
  },
  {
    id: 'badge-grade-s',
    title: '명품 한 컷',
    icon: '📸',
    desc: '포착 사진 AI 점수 S등급(90점+) 달성',
    category: '품질',
    targetProgress: 1,
    progressUnit: '회',
    tip: '피사체를 가까이, 또렷하게 담아 S등급 한 컷에 도전해 보세요.',
    tier: 'silver',
    xpReward: 50,
  },
  {
    id: 'badge-comm-memo',
    title: '첫 탐험 메모',
    icon: '📝',
    desc: '탐험맵 첫 현장 메모 남기기',
    category: '커뮤니티',
    targetProgress: 1,
    progressUnit: '회',
    tip: '탐험맵에 오늘 발견한 생물 소식을 한 줄 남겨보세요.',
    tier: 'bronze',
    xpReward: 20,
    isCommunityOnly: true,
  },
  {
    id: 'badge-comm-heart',
    title: '첫 하트',
    icon: '❤️',
    desc: '탐험맵 첫 하트 누르기',
    category: '커뮤니티',
    targetProgress: 1,
    progressUnit: '회',
    tip: '이웃 탐험가의 발견 기록에 따뜻한 하트를 눌러보세요.',
    tier: 'bronze',
    xpReward: 20,
    isCommunityOnly: true,
  },
  {
    id: 'badge-comm-map',
    title: '탐험맵 둘러보기',
    icon: '📍',
    desc: '탐험맵 주변 기록 둘러보기',
    category: '커뮤니티',
    targetProgress: 1,
    progressUnit: '회',
    tip: '탐험맵에서 다른 탐험가들의 현장 메모를 살펴보세요.',
    tier: 'bronze',
    xpReward: 20,
    isCommunityOnly: true,
  },

  // ========================
  // 분류 8개 × 3단계 (동 · 은 · 금 = 24개)
  // ========================
  // 1. 식물 (plants)
  {
    id: 'badge-03',
    title: '새싹 관찰자',
    icon: '🌿',
    desc: '식물 2종 포착',
    category: '식물',
    targetProgress: 2,
    progressUnit: '종',
    tip: '길가의 들꽃이나 나무 잎 2종을 포착해 보세요.',
    tier: 'bronze',
    xpReward: 20,
  },
  {
    id: 'badge-plant-silver',
    title: '초록 수집가',
    icon: '☘️',
    desc: '식물 5종 포착',
    category: '식물',
    targetProgress: 5,
    progressUnit: '종',
    tip: '서로 다른 식물 5종을 카메라로 담아 보세요.',
    tier: 'silver',
    xpReward: 50,
  },
  {
    id: 'badge-plant-gold',
    title: '숲의 식물학자',
    icon: '🌳',
    desc: '식물 12종 포착',
    category: '식물',
    targetProgress: 12,
    progressUnit: '종',
    tip: '꽃과 나무를 12종 이상 모아 진정한 식물 마스터가 되어 보세요.',
    tier: 'gold',
    xpReward: 100,
  },

  // 2. 곤충 (insects)
  {
    id: 'badge-05',
    title: '마이크로 헌터',
    icon: '🐞',
    desc: '곤충 2종 포착',
    category: '곤충',
    targetProgress: 2,
    progressUnit: '종',
    tip: '꽃 위 나비·벌·무당벌레를 가까이 포착해 보세요.',
    tier: 'bronze',
    xpReward: 20,
  },
  {
    id: 'badge-insect-silver',
    title: '풀숲 스카우터',
    icon: '🦋',
    desc: '곤충 5종 포착',
    category: '곤충',
    targetProgress: 5,
    progressUnit: '종',
    tip: '서로 다른 곤충 5종을 관찰하고 포착해 보세요.',
    tier: 'silver',
    xpReward: 50,
  },
  {
    id: 'badge-insect-gold',
    title: '곤충 대탐험가',
    icon: '🪲',
    desc: '곤충 10종 포착',
    category: '곤충',
    targetProgress: 10,
    progressUnit: '종',
    tip: '딱정벌레·잠자리·나비 등 10종의 곤충 도감을 채워 보세요.',
    tier: 'gold',
    xpReward: 100,
  },

  // 3. 조류 (birds)
  {
    id: 'badge-04',
    title: '하늘 스카우터',
    icon: '🪶',
    desc: '조류 2종 포착',
    category: '조류',
    targetProgress: 2,
    progressUnit: '종',
    tip: '참새·까치·물새 등 주변의 새 2종을 포착해 보세요.',
    tier: 'bronze',
    xpReward: 20,
  },
  {
    id: 'badge-bird-silver',
    title: '날개 추적자',
    icon: '🐦',
    desc: '조류 5종 포착',
    category: '조류',
    targetProgress: 5,
    progressUnit: '종',
    tip: '강변과 숲을 누비며 서로 다른 새 5종을 만나 보세요.',
    tier: 'silver',
    xpReward: 50,
  },
  {
    id: 'badge-bird-gold',
    title: '하늘의 지배자',
    icon: '🦅',
    desc: '조류 10종 포착',
    category: '조류',
    targetProgress: 10,
    progressUnit: '종',
    tip: '텃새와 철새 10종을 포착하면 조류 골드 뱃지를 받아요.',
    tier: 'gold',
    xpReward: 100,
  },

  // 4. 포유류 (mammals)
  {
    id: 'badge-10',
    title: '발자국 트래커',
    icon: '🐾',
    desc: '포유류 1종 포착',
    category: '포유류',
    targetProgress: 1,
    progressUnit: '종',
    tip: '다람쥐·고라니·청설모 등 반가운 포유류를 포착해 보세요.',
    tier: 'bronze',
    xpReward: 20,
  },
  {
    id: 'badge-mammal-silver',
    title: '숲속의 친구들',
    icon: '🐿️',
    desc: '포유류 3종 포착',
    category: '포유류',
    targetProgress: 3,
    progressUnit: '종',
    tip: '서로 다른 포유류 3종을 카메라로 포착해 보세요.',
    tier: 'silver',
    xpReward: 50,
  },
  {
    id: 'badge-mammal-gold',
    title: '야생동물 전문가',
    icon: '🦊',
    desc: '포유류 6종 포착',
    category: '포유류',
    targetProgress: 6,
    progressUnit: '종',
    tip: '포유류 6종을 도감에 채우면 골드 등급이 열려요.',
    tier: 'gold',
    xpReward: 100,
  },

  // 5. 양서·파충류 (herptiles: amphibians | reptiles)
  {
    id: 'badge-herp-bronze',
    title: '돌틈 관찰가',
    icon: '🦎',
    desc: '양서·파충류 1종 포착',
    category: '양서·파충류',
    targetProgress: 1,
    progressUnit: '종',
    tip: '물가나 돌담 위 개구리·도마뱀을 조용히 포착해 보세요.',
    tier: 'bronze',
    xpReward: 20,
  },
  {
    id: 'badge-herp-silver',
    title: '수변 탐험가',
    icon: '🐸',
    desc: '양서·파충류 3종 포착',
    category: '양서·파충류',
    targetProgress: 3,
    progressUnit: '종',
    tip: '개구리·두꺼비·도마뱀 등 3종을 포착해 보세요.',
    tier: 'silver',
    xpReward: 50,
  },
  {
    id: 'badge-herp-gold',
    title: '양서·파충류 박사',
    icon: '🐢',
    desc: '양서·파충류 6종 포착',
    category: '양서·파충류',
    targetProgress: 6,
    progressUnit: '종',
    tip: '양서·파충류 6종을 모아 골드 뱃지를 획득하세요.',
    tier: 'gold',
    xpReward: 100,
  },

  // 6. 어류 (fishes)
  {
    id: 'badge-13',
    title: '물결 입문자',
    icon: '🐟',
    desc: '어류 1종 포착',
    category: '어류',
    targetProgress: 1,
    progressUnit: '종',
    tip: '맑은 하천이나 수조 속 어류 1종을 포착해 보세요.',
    tier: 'bronze',
    xpReward: 20,
  },
  {
    id: 'badge-fish-silver',
    title: '민물 탐사대',
    icon: '🐠',
    desc: '어류 3종 포착',
    category: '어류',
    targetProgress: 3,
    progressUnit: '종',
    tip: '서로 다른 어류 3종을 카메라로 담아 보세요.',
    tier: 'silver',
    xpReward: 50,
  },
  {
    id: 'badge-fish-gold',
    title: '물속 도감왕',
    icon: '🦈',
    desc: '어류 6종 포착',
    category: '어류',
    targetProgress: 6,
    progressUnit: '종',
    tip: '어류 6종을 모아 물속 생물 마스터가 되어 보세요.',
    tier: 'gold',
    xpReward: 100,
  },

  // 7. 균류 (fungi)
  {
    id: 'badge-fungi-bronze',
    title: '숲바닥 탐색가',
    icon: '🍄',
    desc: '균류 1종 포착',
    category: '균류',
    targetProgress: 1,
    progressUnit: '종',
    tip: '비 온 뒤 나무 밑동이나 그늘진 숲의 버섯을 찾아보세요.',
    tier: 'bronze',
    xpReward: 20,
  },
  {
    id: 'badge-fungi-silver',
    title: '포자 수집가',
    icon: '🪴',
    desc: '균류 3종 포착',
    category: '균류',
    targetProgress: 3,
    progressUnit: '종',
    tip: '다양한 색과 모양의 버섯 3종을 안전하게 관찰해 보세요.',
    tier: 'silver',
    xpReward: 50,
  },
  {
    id: 'badge-fungi-gold',
    title: '균류 전문가',
    icon: '🍄‍🟫',
    desc: '균류 6종 포착',
    category: '균류',
    targetProgress: 6,
    progressUnit: '종',
    tip: '균류 6종을 기록하면 골드 뱃지를 드려요.',
    tier: 'gold',
    xpReward: 100,
  },

  // 8. 무척추동물 (arachnids | mollusks | crustaceans)
  {
    id: 'badge-inv-bronze',
    title: '작은 이웃 찾기',
    icon: '🐌',
    desc: '무척추동물 1종 포착',
    category: '무척추동물',
    targetProgress: 1,
    progressUnit: '종',
    tip: '달팽이·거미·게 등 작은 무척추동물을 포착해 보세요.',
    tier: 'bronze',
    xpReward: 20,
  },
  {
    id: 'badge-inv-silver',
    title: '조심조심 관찰러',
    icon: '🦀',
    desc: '무척추동물 3종 포착',
    category: '무척추동물',
    targetProgress: 3,
    progressUnit: '종',
    tip: '거미류·연체동물·갑각류 중 3종을 포착해 보세요.',
    tier: 'silver',
    xpReward: 50,
  },
  {
    id: 'badge-inv-gold',
    title: '무척추동물 박사',
    icon: '🕸️',
    desc: '무척추동물 6종 포착',
    category: '무척추동물',
    targetProgress: 6,
    progressUnit: '종',
    tip: '서로 다른 무척추동물 6종을 도감에 모아 보세요.',
    tier: 'gold',
    xpReward: 100,
  },

  // ========================
  // 레전드 (공통 21번째)
  // ========================
  {
    id: 'badge-14',
    title: '레전드 에코마스터',
    icon: '👑',
    desc: '모든 핵심 뱃지 올클리어',
    category: '명예',
    targetProgress: 44,
    progressUnit: '개',
    tip: '전 뱃지 달성 시 최고 명예와 +300 XP 보상!',
    tier: 'legend',
    xpReward: 300,
  },
];

export const TOTAL_POLICY_BADGES_ADULT = EXPLORER_BADGES_MASTER.length; // 45
export const TOTAL_POLICY_BADGES_UNDER14 = EXPLORER_BADGES_MASTER.filter((b) => !b.isCommunityOnly).length; // 42

export interface EvaluatedBadge extends ExplorerBadgeDefinition {
  isUnlocked: boolean;
  currentProgress: number;
  progressPct: number;
  unlockedAt?: string;
}

function getLatestCollectedDate(list: Specimen[]): string | undefined {
  const dates = list
    .flatMap((s) => (s.observations || []).map((o) => o.date || ''))
    .filter((d) => /^\d{4}[.-]\d{1,2}[.-]\d{1,2}/.test(d))
    .map((d) => d.replace(/-/g, '.'))
    .sort((a, b) => b.localeCompare(a));
  return dates[0];
}

function normalizeTaxonBucket(cat: Specimen['category']): string {
  if (cat === 'amphibians' || cat === 'reptiles') return 'herptiles';
  if (cat === 'arachnids' || cat === 'mollusks' || cat === 'crustaceans') return 'invertebrates';
  return cat;
}

export function evaluateExplorerBadges(
  specimens: Specimen[] = [],
  userStats: UserStats,
  userAccount?: UserAccount
): EvaluatedBadge[] {
  const { hideCommunityBadges } = getAppFeatureFlags(userAccount);
  const safeSpecimens = specimens || [];
  const collectedList = safeSpecimens.filter((s) => s.isCollected && !s.isPending && !s.isDeleted);

  /**
   * 5-2. 뱃지 획득은 포착으로만 달성한다. 앨범 사진은 진행률에서 빠진다.
   * (isCapturedWithLens === false 인 앨범 사진은 제외, live-lens 관찰이 1개 이상 있는 종만 집계)
   */
  const lensCapturedSpecies = collectedList.filter((s) =>
    (s.observations || []).some((o) => o.isCapturedWithLens !== false)
  );
  const lensObservations = lensCapturedSpecies.flatMap((s) =>
    (s.observations || []).filter((o) => o.isCapturedWithLens !== false)
  );

  const plantList = lensCapturedSpecies.filter((s) => s.category === 'plants');
  const insectList = lensCapturedSpecies.filter((s) => s.category === 'insects');
  const birdList = lensCapturedSpecies.filter((s) => s.category === 'birds');
  const mammalList = lensCapturedSpecies.filter((s) => s.category === 'mammals');
  const herptileList = lensCapturedSpecies.filter(
    (s) => s.category === 'amphibians' || s.category === 'reptiles'
  );
  const fishList = lensCapturedSpecies.filter((s) => s.category === 'fishes');
  const fungiList = lensCapturedSpecies.filter((s) => s.category === 'fungi');
  const invertebrateList = lensCapturedSpecies.filter(
    (s) => s.category === 'arachnids' || s.category === 'mollusks' || s.category === 'crustaceans'
  );

  const distinctCategoryCount = new Set(
    lensCapturedSpecies
      .map((s) => normalizeTaxonBucket(s.category))
      .filter((c) => c !== 'others')
  ).size;

  const hasGradeS = lensObservations.some(
    (o) => o.photoGrade === 'S' || (typeof o.photoScore === 'number' && o.photoScore >= 90)
  );

  const distinctLensHabitats = new Set<string>(
    [
      ...(userStats?.exploredHabitats || []),
      ...lensCapturedSpecies
        .map((s) => s.locationCoord?.name || s.habitatType || '')
        .filter((v) => Boolean(v && v !== '미지정')),
    ].filter(Boolean)
  ).size;

  const streakDays = userStats?.streakDays || 0;
  const userUnlockedIds = new Set(userStats?.badges || []);
  const totalLensObsCount = lensObservations.length;

  let ownMemoCount = 0;
  let likedMemoCount = 0;
  let viewedMapFeed = 0;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const rawMemos = window.localStorage.getItem('ecodex_map_community_memos_v1');
      if (rawMemos) {
        const parsed = JSON.parse(rawMemos) as Array<{ authorId?: string; likedByMe?: boolean }>;
        if (Array.isArray(parsed)) {
          ownMemoCount = parsed.filter((m) => m.authorId === 'me').length;
          likedMemoCount = parsed.filter((m) => Boolean(m.likedByMe)).length;
        }
      }
      if (window.localStorage.getItem('moalog_map_visited_v1') === 'true') {
        viewedMapFeed = 1;
      }
    }
  } catch {
    // ignore storage read error
  }

  // 1단계 출시 또는 14세 미만은 커뮤니티 뱃지 3개(첫 탐험 메모 · 첫 하트 · 탐험맵 둘러보기)를 숨긴다 (N / 42)
  const visibleMaster = hideCommunityBadges
    ? EXPLORER_BADGES_MASTER.filter((b) => !b.isCommunityOnly)
    : EXPLORER_BADGES_MASTER;

  const nonLegendBadges = visibleMaster.filter((b) => b.id !== 'badge-14');
  const evaluatedNonLegend = nonLegendBadges.map((def) => {
    let rawCurrent = 0;
    let sourceList: Specimen[] = lensCapturedSpecies;

    switch (def.id) {
      // 도감 / 입문
      case 'badge-01':
      case 'badge-06':
      case 'badge-09':
      case 'badge-col-20':
        rawCurrent = lensCapturedSpecies.length;
        break;
      // 연속 출석
      case 'badge-att-7':
      case 'badge-att-14':
      case 'badge-att-30':
        rawCurrent = streakDays;
        break;
      // 누적 포착 횟수
      case 'badge-obs-10':
      case 'badge-08':
      case 'badge-obs-50':
        rawCurrent = totalLensObsCount;
        break;
      // 서식지 탐사
      case 'badge-hab-2':
      case 'badge-07':
      case 'badge-hab-7':
        rawCurrent = distinctLensHabitats;
        break;
      // 분류 다양성
      case 'badge-div-3':
      case 'badge-div-5':
      case 'badge-div-8':
        rawCurrent = distinctCategoryCount;
        break;
      // 사진 AI 점수 S등급
      case 'badge-grade-s':
        rawCurrent = hasGradeS ? 1 : 0;
        break;
      // 커뮤니티 (2단계 · 성인)
      case 'badge-comm-memo':
        rawCurrent = ownMemoCount;
        break;
      case 'badge-comm-heart':
        rawCurrent = likedMemoCount;
        break;
      case 'badge-comm-map':
        rawCurrent = viewedMapFeed;
        break;
      // 8개 분류별 3단계
      case 'badge-03':
      case 'badge-plant-silver':
      case 'badge-plant-gold':
        rawCurrent = plantList.length;
        sourceList = plantList;
        break;
      case 'badge-05':
      case 'badge-insect-silver':
      case 'badge-insect-gold':
        rawCurrent = insectList.length;
        sourceList = insectList;
        break;
      case 'badge-04':
      case 'badge-bird-silver':
      case 'badge-bird-gold':
        rawCurrent = birdList.length;
        sourceList = birdList;
        break;
      case 'badge-10':
      case 'badge-mammal-silver':
      case 'badge-mammal-gold':
        rawCurrent = mammalList.length;
        sourceList = mammalList;
        break;
      case 'badge-herp-bronze':
      case 'badge-herp-silver':
      case 'badge-herp-gold':
        rawCurrent = herptileList.length;
        sourceList = herptileList;
        break;
      case 'badge-13':
      case 'badge-fish-silver':
      case 'badge-fish-gold':
        rawCurrent = fishList.length;
        sourceList = fishList;
        break;
      case 'badge-fungi-bronze':
      case 'badge-fungi-silver':
      case 'badge-fungi-gold':
        rawCurrent = fungiList.length;
        sourceList = fungiList;
        break;
      case 'badge-inv-bronze':
      case 'badge-inv-silver':
      case 'badge-inv-gold':
        rawCurrent = invertebrateList.length;
        sourceList = invertebrateList;
        break;
      default:
        rawCurrent = 0;
    }

    const isUnlocked =
      userUnlockedIds.has(def.id) || (def.targetProgress > 0 && rawCurrent >= def.targetProgress);
    const currentProgress = isUnlocked
      ? def.targetProgress
      : Math.min(def.targetProgress, Math.max(0, rawCurrent));
    const progressPct =
      def.targetProgress > 0 ? Math.min(100, Math.round((currentProgress / def.targetProgress) * 100)) : 0;

    return {
      ...def,
      isUnlocked,
      currentProgress,
      progressPct,
      unlockedAt: isUnlocked ? getLatestCollectedDate(sourceList) : undefined,
    };
  });

  const unlockedOtherCount = evaluatedNonLegend.filter((b) => b.isUnlocked).length;

  return visibleMaster.map((def) => {
    if (def.id !== 'badge-14') {
      return evaluatedNonLegend.find((b) => b.id === def.id)!;
    }
    const legendTarget = nonLegendBadges.length;
    const isUnlocked = userUnlockedIds.has(def.id) || unlockedOtherCount >= legendTarget;
    const currentProgress = isUnlocked ? legendTarget : unlockedOtherCount;
    const progressPct = legendTarget > 0 ? Math.min(100, Math.round((currentProgress / legendTarget) * 100)) : 0;
    return {
      ...def,
      targetProgress: legendTarget,
      isUnlocked,
      currentProgress,
      progressPct,
      unlockedAt: isUnlocked ? getLatestCollectedDate(lensCapturedSpecies) : undefined,
    };
  });
}

// Backward compatibility export for legacy imports
export const INITIAL_BADGES: Badge[] = EXPLORER_BADGES_MASTER.map((b) => ({
  id: b.id,
  title: b.title,
  description: b.desc,
  icon: b.icon,
  category: 'discover',
  isUnlocked: false,
  progress: 0,
  maxProgress: b.targetProgress,
}));

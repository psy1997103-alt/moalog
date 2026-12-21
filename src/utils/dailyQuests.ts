import { QUEST_XP_REWARD } from './levelPolicy';
import { UserAccount, UserStats } from '../types';
import { getAppFeatureFlags } from './launchPolicy';

export type DailyQuestTrigger =
  | 'capture_any'
  | 'scan_two'
  | 'report_check'
  | 'detail_encyclopedia'
  | 'memo_write'
  | 'new_species_register'
  | 'grade_a_capture'
  | 'ask_dr_moa'
  | 'plant_capture'
  | 'recapture_existing';

export interface DailyQuestTemplate {
  id: string;
  title: string;
  desc: string;
  indoor: boolean;
  requiresSlot?: boolean;
  requiresPro?: boolean;
  requiresCommunity?: boolean;
  target: number;
  trigger: DailyQuestTrigger;
}

export interface EvaluatedDailyQuest extends DailyQuestTemplate {
  progress: number;
  completed: boolean;
  xpReward: number;
  isFixed?: boolean;
}

export const FIXED_DAILY_QUEST: DailyQuestTemplate = {
  id: 'q_fixed_first_capture',
  title: '오늘의 첫 포착',
  desc: '카메라로 오늘의 첫 생물을 포착해 식별 결과를 확인하세요',
  indoor: true,
  target: 1,
  trigger: 'capture_any',
};

export const DAILY_QUEST_POOL: DailyQuestTemplate[] = [
  {
    id: 'q_scan_two',
    title: '생물 2번 촬영하기',
    desc: '촬영이나 앨범 스캔으로 오늘 2번 생물을 식별해 보세요 (칸 차감 없음)',
    indoor: true,
    target: 2,
    trigger: 'scan_two',
  },
  {
    id: 'q_report_check',
    title: '리포트 확인하기',
    desc: '리포트 탭에서 내 탐험 통계와 뱃지 기록을 확인해 보세요',
    indoor: true,
    target: 1,
    trigger: 'report_check',
  },
  {
    id: 'q_detail_wiki',
    title: '생태 백과 깊이 읽기',
    desc: '도감 상세의 백과 탭에서 생물의 생태·서식 정보를 읽어 보세요',
    indoor: true,
    target: 1,
    trigger: 'detail_encyclopedia',
  },
  {
    id: 'q_memo_write',
    title: '관찰 한 줄 남기기',
    desc: '도감 상세에서 오늘 발견한 특징이나 개인 메모를 남겨 보세요',
    indoor: true,
    target: 1,
    trigger: 'memo_write',
  },
  {
    id: 'q_new_species',
    title: '새로운 종 도감 등록',
    desc: '처음 만난 생물 1종을 내 도감에 새로 등록하세요',
    indoor: false,
    requiresSlot: true,
    target: 1,
    trigger: 'new_species_register',
  },
  {
    id: 'q_high_grade',
    title: 'A등급 이상 포착하기',
    desc: 'AI 점수 80점(A등급) 이상으로 또렷하게 도감에 남겨 보세요',
    indoor: false,
    requiresSlot: true,
    target: 1,
    trigger: 'grade_a_capture',
  },
  {
    id: 'q_ask_moa',
    title: '척척박사에게 질문하기',
    desc: '생물 상세에서 척척박사 AI에게 궁금한 점을 물어보세요',
    indoor: true,
    requiresPro: true,
    target: 1,
    trigger: 'ask_dr_moa',
  },
  {
    id: 'q_plant_capture',
    title: '초록 식물 포착하기',
    desc: '집 안 화분이나 길가 식물을 1회 포착해 보세요',
    indoor: true,
    target: 1,
    trigger: 'plant_capture',
  },
  {
    id: 'q_recapture',
    title: '아는 생물 다시 만나기',
    desc: '이미 도감에 있는 생물을 다른 각도로 다시 포착해 보세요',
    indoor: false,
    target: 1,
    trigger: 'recapture_existing',
  },
];

const DAILY_QUEST_STORAGE_KEY = 'moalog_daily_quests_v1';

interface DailyQuestStorageState {
  date: string;
  counters: Partial<Record<DailyQuestTrigger, number>>;
  completedIds: string[];
}

export function getLocalDateKey(dateObj: Date = new Date()): string {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function hashDateString(str: string): number {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

function loadTodayState(dateKey: string): DailyQuestStorageState {
  if (typeof window === 'undefined') {
    return { date: dateKey, counters: {}, completedIds: [] };
  }
  try {
    const raw = window.localStorage.getItem(DAILY_QUEST_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DailyQuestStorageState;
      if (parsed && parsed.date === dateKey) {
        return {
          date: dateKey,
          counters: parsed.counters || {},
          completedIds: Array.isArray(parsed.completedIds) ? parsed.completedIds : [],
        };
      }
    }
  } catch {
    // ignore storage read error
  }
  return { date: dateKey, counters: {}, completedIds: [] };
}

function saveTodayState(state: DailyQuestStorageState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DAILY_QUEST_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage write error
  }
}

function pickTwoRandomQuestsForDate(
  dateKey: string,
  eligiblePool: DailyQuestTemplate[],
  excludeIds: Set<string>
): DailyQuestTemplate[] {
  const candidates = eligiblePool.filter((q) => !excludeIds.has(q.id));
  const pool = candidates.length >= 2 ? candidates : eligiblePool;
  if (pool.length <= 2) return pool.slice(0, 2);

  const seed = hashDateString(dateKey);
  const firstIdx = seed % pool.length;
  const first = pool[firstIdx];

  const remaining = pool.filter((_, i) => i !== firstIdx);
  // 실내 퀘스트 최소 1개 보장
  const needIndoorSecond = !first.indoor;
  const secondPool = needIndoorSecond ? remaining.filter((q) => q.indoor) : remaining;
  const finalSecondPool = secondPool.length > 0 ? secondPool : remaining;
  const secondIdx = (Math.floor(seed / 7) + 3) % finalSecondPool.length;
  return [first, finalSecondPool[secondIdx]];
}

export function getTodaysQuests(
  userStats: UserStats,
  userAccount?: UserAccount,
  isFreeSlotFull: boolean = false
): EvaluatedDailyQuest[] {
  const today = new Date();
  const todayKey = getLocalDateKey(today);
  const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
  const yesterdayKey = getLocalDateKey(yesterday);

  const { communityActive, under14 } = getAppFeatureFlags(userAccount);
  const isPro = Boolean(userStats?.isProUser);

  const eligiblePool = DAILY_QUEST_POOL.filter((q) => {
    if (q.requiresSlot && !isPro && isFreeSlotFull) return false;
    if (q.requiresPro && !isPro) return false;
    if (q.requiresCommunity && (!communityActive || under14)) return false;
    return true;
  });

  // 어제 뽑힌 2개 퀘스트 계산 후 제외
  const yesterdayPicked = pickTwoRandomQuestsForDate(yesterdayKey, eligiblePool, new Set());
  const excludeYesterday = new Set(yesterdayPicked.map((q) => q.id));

  const todayRandom = pickTwoRandomQuestsForDate(todayKey, eligiblePool, excludeYesterday);
  const activeTemplates = [FIXED_DAILY_QUEST, ...todayRandom];

  const state = loadTodayState(todayKey);

  return activeTemplates.map((tpl, index) => {
    const count = state.counters[tpl.trigger] || 0;
    const isCompleted = state.completedIds.includes(tpl.id) || count >= tpl.target;
    return {
      ...tpl,
      isFixed: index === 0,
      progress: Math.min(tpl.target, count),
      completed: isCompleted,
      xpReward: QUEST_XP_REWARD,
    };
  });
}

/**
 * 퀘스트 이벤트 기록 및 새로 완료된 퀘스트 XP 합계 반환
 */
export function recordDailyQuestProgress(
  trigger: DailyQuestTrigger,
  amount: number = 1,
  userStats: UserStats,
  userAccount?: UserAccount,
  isFreeSlotFull: boolean = false
): {
  newlyCompleted: EvaluatedDailyQuest[];
  xpGained: number;
} {
  const todayKey = getLocalDateKey(new Date());
  const state = loadTodayState(todayKey);
  const prevCount = state.counters[trigger] || 0;
  state.counters[trigger] = prevCount + amount;

  saveTodayState(state);

  const currentList = getTodaysQuests(userStats, userAccount, isFreeSlotFull);
  const newlyCompleted: EvaluatedDailyQuest[] = [];

  for (const q of currentList) {
    if (q.completed && !state.completedIds.includes(q.id)) {
      state.completedIds.push(q.id);
      newlyCompleted.push(q);
    }
  }

  if (newlyCompleted.length > 0) {
    saveTodayState(state);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('moalog_quests_updated'));
    }
  } else if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('moalog_quests_updated'));
  }

  return {
    newlyCompleted,
    xpGained: newlyCompleted.length * QUEST_XP_REWARD,
  };
}

import { Specimen, UserAccount, UserStats, EXPLORER_TITLES } from '../types';
import { getLevelFromXp, getTitleAdjectiveForLevel, NEW_SPECIES_XP_REWARD } from './levelPolicy';
import { NATURALIST_PERSONAS } from '../data/personas';

export interface ExplorerTitleOption {
  id: string;
  title: string;
  subtitle: string;
  isDefault?: boolean;
  isUnlocked: boolean;
}

export function getExplorerTitleInfo(
  specimens: Specimen[],
  userStats: UserStats,
  _userAccount?: UserAccount
) {
  const safeSpecimens = specimens || [];
  const collected = safeSpecimens.filter((s) => s.isCollected && !s.isPending && !s.isDeleted);
  const exp = Math.max(userStats.exp || 0, collected.length * NEW_SPECIES_XP_REWARD);
  const currentLevel = getLevelFromXp(exp);
  const titleAdj = getTitleAdjectiveForLevel(currentLevel);

  const personaKey = (userStats.persona || 'general') as keyof typeof EXPLORER_TITLES.ko.personas;
  const personaMeta = NATURALIST_PERSONAS[userStats.persona || 'general'] || NATURALIST_PERSONAS.general;
  const personaTitle = EXPLORER_TITLES.ko.personas[personaKey]?.title || personaMeta.title;
  const defaultTitle = `${titleAdj} ${personaTitle}`;

  // 9개 탐험가 유형 (만능 + 8분류)
  const personaTitleList = [
    { key: 'general', name: '만능 탐험가' },
    { key: 'botanist', name: '식물 탐험가' },
    { key: 'entomologist', name: '곤충 탐험가' },
    { key: 'birder', name: '조류 탐험가' },
    { key: 'mammalogist', name: '포유류 탐험가' },
    { key: 'herpetologist', name: '양서·파충류 탐험가' },
    { key: 'ichthyologist', name: '어류 탐험가' },
    { key: 'mycologist', name: '균류 탐험가' },
    { key: 'invertebrates', name: '무척추동물 탐험가' },
  ];

  const personaOptions: ExplorerTitleOption[] = personaTitleList.map((p) => ({
    id: `persona-${p.key}`,
    title: `${titleAdj} ${p.name}`,
    subtitle: `${p.name} · 레벨에 따라 수식어가 자동으로 올라가요`,
    isDefault: p.key === (userStats.persona || 'general'),
    isUnlocked: true,
  }));

  const defaultOption: ExplorerTitleOption =
    personaOptions.find((o) => o.id === `persona-${userStats.persona || 'general'}`) || {
      id: 'persona-general',
      title: defaultTitle,
      subtitle: '레벨과 탐험가 유형에 따라 자동으로 바뀌어요',
      isDefault: true,
      isUnlocked: true,
    };

  const selectedId =
    userStats.selectedTitleId && userStats.selectedTitleId !== 'default'
      ? userStats.selectedTitleId
      : `persona-${userStats.persona || 'general'}`;
  const activeOption =
    personaOptions.find((o) => o.id === selectedId) || defaultOption;

  return {
    currentLevel,
    exp,
    defaultTitle,
    activeTitle: activeOption.title,
    activeTitleId: activeOption.id,
    defaultOption,
    personaOptions,
  };
}

import React, { useState, useEffect } from 'react';
import { UserStats, Specimen, UserAccount, NaturalistPersona, SupportedLanguage } from '../types';
import { NATURALIST_PERSONAS } from '../data/hotspots';
import {
  X,
  ChevronRight,
  ArrowLeft,
  Check,
  CheckCircle2,
  ShieldCheck,
  Crown,
  Infinity as InfinityIcon,
  Bell,
  Camera,
  Image as ImageIcon,
  MapPin,
  Info,
  AlertTriangle,
  Bookmark,
  SquarePen,
  Flag,
  LogOut,
  Pencil,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { SUPPORTED_LANGUAGES } from '../utils/speciesNameHelper';
import { getTitleAdjectiveForLevel } from '../utils/levelPolicy';
import { getAppFeatureFlags } from '../utils/launchPolicy';
import { getFreeSlotSummary } from '../utils/referralEvent';
import { getExplorerTitleInfo } from '../utils/explorerTitles';
import { PersonaBadgeIcon } from './PersonaBadgeIcon';
import { DataSourcesModal } from './DataSourcesModal';

interface MyPageModalProps {
  userStats: UserStats;
  onUpdateStats: (newStats: Partial<UserStats>) => void;
  onClose: () => void;
  collectedCount: number;
  totalCount: number;
  onShowToast: (msg: string) => void;
  specimens: Specimen[];
  userAccount: UserAccount;
  onUpdateAccount?: (updated: Partial<UserAccount>) => void;
  onOpenLoginModal: () => void;
  onOpenSubscriptionModal: () => void;
  onOpenInviteEvent?: () => void;
  onOpenMapSettings?: () => void;
  onLogout?: () => void;
  onDeleteAccount?: () => void;
  initialSubPage?: 'main' | 'notifications';
}

const SETTINGS_LANGUAGE_CODES: SupportedLanguage[] = ['ko', 'en', 'ja', 'zh', 'fr', 'es', 'de'];

const COUNTRY_OPTIONS = [
  { id: 'KR', name: '대한민국', source: '국립생물자원관(NIBR) · GBIF · 공공누리' },
  { id: 'US', name: '미국', source: 'GBIF US · IUCN (CC BY 4.0)' },
  { id: 'JP', name: '일본', source: 'GBIF JP (CC BY 4.0)' },
  { id: 'CN', name: '중국', source: 'GBIF CN (CC BY 4.0)' },
  { id: 'FR', name: '프랑스', source: 'GBIF FR (CC BY 4.0)' },
  { id: 'ES', name: '스페인', source: 'GBIF ES (CC BY 4.0)' },
  { id: 'DE', name: '독일', source: 'GBIF DE (CC BY 4.0)' },
  { id: 'GLOBAL', name: '전 세계', source: 'GBIF 글로벌 · IUCN · 그 외 모든 지역' },
] as const;

const INQUIRY_CATEGORIES = [
  '계정 · 결제',
  '식별 결과',
  '척척박사 답변',
  '그 밖의 문의',
] as const;

type PermissionState = 'granted' | 'denied' | 'prompt' | 'limited';

function maskEmailAddress(email?: string | null): string {
  if (!email) return '';
  if (email.includes('icloud') || email.includes('privaterelay')) {
    return '이메일 가려짐';
  }
  const atIdx = email.indexOf('@');
  if (atIdx <= 0) return email;
  const local = email.slice(0, atIdx);
  const domain = email.slice(atIdx);
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}****${domain}`;
}

function detectSystemLanguageCode(): SupportedLanguage {
  if (typeof navigator === 'undefined') return 'ko';
  const code = (navigator.language || 'ko').slice(0, 2).toLowerCase() as SupportedLanguage;
  return SETTINGS_LANGUAGE_CODES.includes(code) ? code : 'ko';
}

export const MyPageModal: React.FC<MyPageModalProps> = ({
  userStats,
  onUpdateStats,
  onClose,
  collectedCount,
  onShowToast,
  specimens,
  userAccount,
  onUpdateAccount,
  onOpenLoginModal,
  onOpenSubscriptionModal,
  onOpenInviteEvent,
  onOpenMapSettings,
  onLogout,
  onDeleteAccount,
  initialSubPage = 'main',
}) => {
  const [isTitleSubPageOpen, setIsTitleSubPageOpen] = useState(false);
  const [isProfileEditSubPageOpen, setIsProfileEditSubPageOpen] = useState(false);
  const [editProfileName, setEditProfileName] = useState(userAccount.name || '');
  const [editProfileBio, setEditProfileBio] = useState(userStats.profileBio || '');
  const [pendingPersona, setPendingPersona] = useState<NaturalistPersona>(userStats.persona || 'general');

  const [isNotificationSubPageOpen, setIsNotificationSubPageOpen] = useState(
    initialSubPage === 'notifications'
  );
  const [isLanguageSubPageOpen, setIsLanguageSubPageOpen] = useState(false);
  const [isCountrySubPageOpen, setIsCountrySubPageOpen] = useState(false);
  const [isUnitSubPageOpen, setIsUnitSubPageOpen] = useState(false);
  const [isPermissionsSubPageOpen, setIsPermissionsSubPageOpen] = useState(false);
  const [isInquirySubPageOpen, setIsInquirySubPageOpen] = useState(false);
  const [isSubManagementSubPageOpen, setIsSubManagementSubPageOpen] = useState(false);
  const [isAccountSubPageOpen, setIsAccountSubPageOpen] = useState(false);

  const [isDataSourcesOpen, setIsDataSourcesOpen] = useState(false);
  const [legalDocType, setLegalDocType] = useState<'terms' | 'privacy' | null>(null);
  const [isConfirmLogoutOpen, setIsConfirmLogoutOpen] = useState(false);
  const [isConfirmDeleteAccountOpen, setIsConfirmDeleteAccountOpen] = useState(false);
  const [deleteStep, setDeleteStep] = useState<'confirm' | 'reason' | 'deleting'>('confirm');
  const [deleteReason, setDeleteReason] = useState<string | null>(null);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);

  const [isConfirmAdultTransitionOpen, setIsConfirmAdultTransitionOpen] = useState(false);
  const [reconsentAgeConfirmed, setReconsentAgeConfirmed] = useState(false);
  const [reconsentTerms, setReconsentTerms] = useState(false);
  const [reconsentPrivacy, setReconsentPrivacy] = useState(false);
  const [reconsentCommunity, setReconsentCommunity] = useState(false);

  // Device Permissions live states (H-03g)
  const [cameraPerm, setCameraPerm] = useState<PermissionState>('granted');
  const [photoPerm, setPhotoPerm] = useState<PermissionState>('limited');
  const [locationPerm, setLocationPerm] = useState<PermissionState>('granted');
  const [notifPerm, setNotifPerm] = useState<PermissionState>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'granted';
    if (window.Notification.permission === 'denied') return 'denied';
    if (window.Notification.permission === 'granted') return 'granted';
    return 'prompt';
  });
  const [permissionGuideTarget, setPermissionGuideTarget] = useState<string | null>(null);

  // Inquiry state (H-18)
  const [inquiryCategory, setInquiryCategory] = useState<(typeof INQUIRY_CATEGORIES)[number]>('계정 · 결제');
  const [inquiryText, setInquiryText] = useState('');
  const [inquiryEmail, setInquiryEmail] = useState(() => {
    const email = userAccount.email || '';
    if (!email || email.includes('privaterelay')) return '';
    return email;
  });

  // Linked Account conflict modal (H-11d)
  const [accountConflictProvider, setAccountConflictProvider] = useState<'google' | 'apple' | null>(null);

  useEffect(() => {
    setIsNotificationSubPageOpen(initialSubPage === 'notifications');
  }, [initialSubPage]);

  useEffect(() => {
    if (typeof window === 'undefined' || !('permissions' in navigator)) return;
    let active = true;
    (async () => {
      try {
        const camStatus = await navigator.permissions.query({ name: 'camera' as PermissionName });
        if (active) setCameraPerm(camStatus.state as PermissionState);
      } catch {}
      try {
        const locStatus = await navigator.permissions.query({ name: 'geolocation' });
        if (active) setLocationPerm(locStatus.state as PermissionState);
      } catch {}
    })();
    return () => {
      active = false;
    };
  }, [isPermissionsSubPageOpen]);

  const currentPersonaKey = userStats.persona || 'general';
  const currentPersona = NATURALIST_PERSONAS[currentPersonaKey];
  const titleInfo = getExplorerTitleInfo(specimens, userStats, userAccount);
  const nextTierLevel =
    titleInfo.currentLevel < 5
      ? 5
      : titleInfo.currentLevel < 10
      ? 10
      : titleInfo.currentLevel < 20
      ? 20
      : titleInfo.currentLevel < 30
      ? 30
      : null;
  const nextTierAdj = nextTierLevel ? getTitleAdjectiveForLevel(nextTierLevel) : null;
  const { under14: isUnder14, communityActive, friendInviteActive } = getAppFeatureFlags(userAccount);
  const slotSummary = getFreeSlotSummary(userStats, collectedCount);

  const masterAlertsOn = userStats.masterAlertsEnabled !== false;
  const marketingAlertsOn = Boolean(userStats.marketingAlertsEnabled);
  const captureBadgeAlertOn = userStats.captureBadgeAlertsEnabled !== false;
  const questAlertOn = userStats.questAlertsEnabled !== false;
  const mapNearbyAlertOn = userStats.pushDiscoveryAlerts !== false;
  const mapCommentAlertOn = userStats.mapSettings?.notifyComment !== false;
  const mapLikeAlertOn = userStats.mapSettings?.notifyLike !== false;
  const mapReplyAlertOn = Boolean(userStats.mapSettings?.notifyReply);

  const notifSummary = masterAlertsOn ? '켜짐' : '꺼짐';
  const unitSystem = userStats.unitSystem || 'metric';
  const unitSummary = unitSystem === 'imperial' ? '야드파운드법' : '미터법';

  const systemLangCode = detectSystemLanguageCode();
  const systemLangNative =
    SUPPORTED_LANGUAGES.find((l) => l.code === systemLangCode)?.nativeLabel || '한국어';
  const isSystemLanguageSelected = userStats.useSystemLanguage !== false;
  const activeLanguage: SupportedLanguage = isSystemLanguageSelected
    ? systemLangCode
    : userStats.language || 'ko';
  const languageSummary = isSystemLanguageSelected
    ? '시스템 기본'
    : SUPPORTED_LANGUAGES.find((l) => l.code === activeLanguage)?.nativeLabel || '한국어';

  const activeCountryId = userStats.country || 'KR';
  const activeCountryName =
    COUNTRY_OPTIONS.find((c) => c.id === activeCountryId)?.name || '대한민국';
  const autoDetectCountryOn = userStats.autoDetectCountry !== false;

  const allPermsGranted =
    cameraPerm === 'granted' && locationPerm === 'granted' && notifPerm !== 'denied';
  const permissionSummary = allPermsGranted ? '모두 허용' : '확인 필요';

  // Linked accounts resolution (H-11b)
  const resolvedGoogleEmail =
    userAccount.linkedProviders && 'google' in userAccount.linkedProviders
      ? userAccount.linkedProviders.google
      : userAccount.provider === 'google'
      ? userAccount.email || 'moalog@gmail.com'
      : null;
  const resolvedAppleEmail =
    userAccount.linkedProviders && 'apple' in userAccount.linkedProviders
      ? userAccount.linkedProviders.apple
      : userAccount.provider === 'apple'
      ? userAccount.email || '이메일 가려짐'
      : null;
  const linkedCount = (resolvedGoogleEmail ? 1 : 0) + (resolvedAppleEmail ? 1 : 0);

  const accountSummaryText = !userAccount.isLoggedIn
    ? '로그인 필요'
    : resolvedGoogleEmail
    ? `Google · ${maskEmailAddress(resolvedGoogleEmail)}`
    : resolvedAppleEmail
    ? `Apple · ${maskEmailAddress(resolvedAppleEmail)}`
    : `${userAccount.provider === 'apple' ? 'Apple' : 'Google'} · ${maskEmailAddress(userAccount.email)}`;

  const updateMapSettingsPatch = (patch: NonNullable<UserStats['mapSettings']>) => {
    onUpdateStats({
      mapSettings: {
        defaultVisibility: 'public',
        shareLocation: true,
        hideExactLocation: true,
        ...(userStats.mapSettings || {}),
        ...patch,
      },
    });
  };

  const renderToggle = (isOn: boolean, onClick: () => void, ariaLabel: string) => (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      aria-pressed={isOn}
      className="min-h-[44px] flex items-center shrink-0 cursor-pointer"
    >
      <span
        className={`w-12 h-7 rounded-full transition-colors p-1 flex items-center ${
          isOn ? 'bg-[#181a18] justify-end' : 'bg-[#e6e9e5] justify-start'
        }`}
      >
        <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
      </span>
    </button>
  );

  const renderRadioDot = (selected: boolean) => (
    <span
      className={`w-5 h-5 rounded-full shrink-0 transition-colors ${
        selected ? 'border-[6px] border-[#181a18] bg-white' : 'border-2 border-[#c7ccc5]'
      }`}
    />
  );

  const renderSubPageHeader = (title: string, onBack: () => void, rightAction?: React.ReactNode) => (
    <div className="px-4 pt-3 pb-3 flex items-center justify-between shrink-0 bg-[#fbfbfb]">
      <button
        type="button"
        onClick={onBack}
        className="w-10 h-10 rounded-full bg-white border border-[#e6e9e5] shadow-2xs text-[#202320] flex items-center justify-center cursor-pointer"
        aria-label="뒤로"
      >
        <ArrowLeft className="w-4.5 h-4.5" />
      </button>
      <span className="text-[16px] font-bold text-[#202320]">{title}</span>
      {rightAction ? rightAction : <div className="w-10" />}
    </div>
  );

  const formatPermLabel = (perm: PermissionState) => {
    if (perm === 'granted') return '허용됨';
    if (perm === 'limited') return '선택한 사진만';
    if (perm === 'denied') return '거부됨';
    return '확인 필요';
  };

  const handlePermissionRowClick = async (type: 'camera' | 'photo' | 'location' | 'notification') => {
    if (type === 'camera') {
      if (navigator.mediaDevices?.getUserMedia) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ video: true });
          stream.getTracks().forEach((t) => t.stop());
          setCameraPerm('granted');
          onShowToast('카메라 권한이 허용되었습니다');
          return;
        } catch {
          setCameraPerm('denied');
        }
      }
      setPermissionGuideTarget('카메라');
      return;
    }

    if (type === 'location') {
      if ('geolocation' in navigator) {
        navigator.geolocation.getCurrentPosition(
          () => {
            setLocationPerm('granted');
            onShowToast('위치 권한이 허용되었습니다');
          },
          () => {
            setLocationPerm('denied');
            setPermissionGuideTarget('위치');
          },
          { timeout: 4000 }
        );
        return;
      }
      setPermissionGuideTarget('위치');
      return;
    }

    if (type === 'notification') {
      if ('Notification' in window) {
        try {
          const res = await window.Notification.requestPermission();
          setNotifPerm(res as PermissionState);
          if (res === 'granted') {
            onUpdateStats({ masterAlertsEnabled: true });
            onShowToast('알림 권한이 허용되었습니다');
            return;
          }
        } catch {}
      }
      setPermissionGuideTarget('알림');
      return;
    }

    // photo library toggle or guide
    setPermissionGuideTarget('사진');
  };

  const handleConfirmCancellation = () => {
    onUpdateStats({ isProUser: false, planType: 'free' });
    setIsCancelModalOpen(false);
    onShowToast('구독이 해지되었습니다. 무료 플랜으로 전환되었습니다.');
  };

  const handleToggleLinkedProvider = (provider: 'google' | 'apple') => {
    const isCurrentlyLinked = provider === 'google' ? Boolean(resolvedGoogleEmail) : Boolean(resolvedAppleEmail);
    if (isCurrentlyLinked) {
      if (linkedCount <= 1) {
        onShowToast('로그인 방식은 한 가지 이상 연결되어 있어야 해요.');
        return;
      }
      const nextLinked = {
        google: resolvedGoogleEmail,
        apple: resolvedAppleEmail,
        [provider]: null,
      };
      onUpdateAccount?.({ linkedProviders: nextLinked });
      onShowToast(
        provider === 'google' ? 'Google 계정 연결이 해제되었어요.' : 'Apple 계정 연결이 해제되었어요.'
      );
      return;
    }

    // Link new provider
    const nextLinked = {
      google: resolvedGoogleEmail,
      apple: resolvedAppleEmail,
      [provider]: provider === 'google' ? userAccount.email || 'moalog@gmail.com' : '이메일 가려짐',
    };
    onUpdateAccount?.({ linkedProviders: nextLinked });
    onShowToast(provider === 'google' ? 'Google 계정이 연결되었어요.' : 'Apple 계정이 연결되었어요.');
  };

  return (
    <div
      id="mypage-modal-backdrop"
      className="fixed inset-0 z-50 bg-[#fbfbfb] sm:bg-black/45 sm:backdrop-blur-xs flex items-stretch sm:items-center justify-center sm:p-4 overflow-hidden select-none text-[#202320]"
    >
      <div className="max-w-2xl w-full h-full sm:h-[88vh] bg-[#fbfbfb] sm:rounded-[28px] sm:border sm:border-[#e6e9e5] sm:shadow-2xl flex flex-col overflow-hidden">
        <AnimatePresence mode="wait">
          {/* ================= [SUB-PAGE] 프로필 편집 ================= */}
          {isProfileEditSubPageOpen ? (
            <motion.div
              key="profile-edit-subpage"
              initial={{ x: 24, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -24, opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="flex flex-col h-full flex-1 overflow-hidden pb-6"
            >
              {renderSubPageHeader('프로필 편집', () => setIsProfileEditSubPageOpen(false))}

              <div className="px-4 py-3 space-y-5 flex-1 overflow-y-auto scrollbar-none">
                <div className="bg-white rounded-2xl border border-[#e6e9e5] p-4 flex items-center gap-3.5">
                  <PersonaBadgeIcon persona={currentPersonaKey} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-[15px] font-bold text-[#202320]">
                      <span className="truncate">{editProfileName.trim() || userAccount.name || '자연 탐험가'}</span>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold border border-[#a7e026] bg-[#f7fce8] text-[#526b07] tabular-nums shrink-0">
                        Lv.{titleInfo.currentLevel}
                      </span>
                    </div>
                    <p className="text-xs text-[#626961] mt-0.5 truncate">
                      {titleInfo.activeTitle} · 수집 {collectedCount}종
                    </p>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-[#e6e9e5] divide-y divide-[#f2f4f0] overflow-hidden">
                  <div className="px-4 py-3.5 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label htmlFor="mypage-edit-name" className="text-[13px] font-bold text-[#202320]">
                        탐험가 이름
                      </label>
                      <span className="text-[11px] text-[#8c948a] tabular-nums">{editProfileName.length}/20</span>
                    </div>
                    <input
                      id="mypage-edit-name"
                      type="text"
                      value={editProfileName}
                      maxLength={20}
                      onChange={(e) => setEditProfileName(e.target.value)}
                      placeholder="닉네임을 입력하세요"
                      className="w-full min-h-[44px] px-3 rounded-xl bg-[#fbfbfb] border border-[#e6e9e5] focus:border-[#181a18] text-[14.5px] font-semibold text-[#202320] focus:outline-none"
                    />
                  </div>

                  <div className="px-4 py-3.5 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label htmlFor="mypage-edit-bio" className="text-[13px] font-bold text-[#202320]">
                        한 줄 소개
                      </label>
                      <span className="text-[11px] text-[#8c948a] tabular-nums">{editProfileBio.length}/40</span>
                    </div>
                    <input
                      id="mypage-edit-bio"
                      type="text"
                      value={editProfileBio}
                      maxLength={40}
                      onChange={(e) => setEditProfileBio(e.target.value)}
                      placeholder="나만의 탐험 관심사를 적어 보세요 (40자 이내)"
                      className="w-full min-h-[44px] px-3 rounded-xl bg-[#fbfbfb] border border-[#e6e9e5] focus:border-[#181a18] text-[14px] text-[#202320] placeholder:text-[#9ca39a] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="px-4 pt-3 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const cleanName = editProfileName.trim() || userAccount.name || '자연 탐험가';
                    onUpdateAccount?.({ name: cleanName });
                    onUpdateStats({ profileBio: editProfileBio.trim() });
                    onShowToast('프로필 정보가 저장되었습니다');
                    setIsProfileEditSubPageOpen(false);
                  }}
                  className="w-full h-13 bg-[#181a18] hover:bg-black text-white font-bold text-[15px] rounded-2xl transition-colors cursor-pointer"
                >
                  변경 사항 저장
                </button>
              </div>
            </motion.div>
          ) : isTitleSubPageOpen ? (
            /* ================= [SUB-PAGE] 내 칭호 · 유형 ================= */
            <motion.div
              key="title-subpage"
              initial={{ x: 24, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -24, opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="flex flex-col h-full flex-1 overflow-hidden pb-6"
            >
              {renderSubPageHeader(
                '내 칭호 · 유형',
                () => setIsTitleSubPageOpen(false),
                <button
                  type="button"
                  onClick={() => {
                    setEditProfileName((userAccount.name || '자연 탐험가').slice(0, 20));
                    setEditProfileBio((userStats.profileBio || '').slice(0, 40));
                    setIsTitleSubPageOpen(false);
                    setIsProfileEditSubPageOpen(true);
                  }}
                  className="w-10 h-10 rounded-full bg-white border border-[#e6e9e5] text-[#202320] flex items-center justify-center cursor-pointer"
                  aria-label="프로필 편집"
                >
                  <Pencil className="w-4 h-4" />
                </button>
              )}

              <div className="px-4 py-3 space-y-5 flex-1 overflow-y-auto scrollbar-none">
                <div className="w-full bg-white rounded-2xl border border-[#e6e9e5] p-4 flex items-center justify-between text-left">
                  <div className="min-w-0 pr-2">
                    <div className="flex items-center gap-2 text-[15px] font-bold text-[#202320]">
                      <span className="truncate">{titleInfo.activeTitle}</span>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold border border-[#a7e026] bg-[#f7fce8] text-[#526b07] tabular-nums shrink-0">
                        Lv.{titleInfo.currentLevel}
                      </span>
                    </div>
                    <p className="text-[12px] text-[#626961] mt-1">
                      {nextTierAdj && nextTierLevel
                        ? `다음 칭호: ${nextTierAdj} ${currentPersona.title} (Lv.${nextTierLevel})`
                        : '최고 등급 칭호 구간에 도달했어요'}
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="px-1">
                    <h3 className="text-xs font-semibold text-[#8c948a]">탐험가 유형</h3>
                    <p className="text-[11px] text-[#8c948a] mt-0.5">
                      칭호 수식어는 레벨에 따라 자동으로 정해지며, 유형은 언제든 바꿀 수 있어요
                    </p>
                  </div>
                  <div className="bg-white rounded-2xl border border-[#e6e9e5] divide-y divide-[#f4f5f4] overflow-hidden">
                    {(Object.entries(NATURALIST_PERSONAS) as Array<[NaturalistPersona, (typeof NATURALIST_PERSONAS)[NaturalistPersona]]>).map(([key, p]) => {
                      const isSelected = pendingPersona === key;
                      const previewTitle = `${getTitleAdjectiveForLevel(titleInfo.currentLevel)} ${p.title}`;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setPendingPersona(key)}
                          className="w-full min-h-[60px] px-4 py-3.5 flex items-center justify-between text-left hover:bg-[#fbfbfb] transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-3 min-w-0 pr-3">
                            <PersonaBadgeIcon persona={key} size="sm" />
                            <div className="min-w-0">
                              <span className="text-[15px] font-bold text-[#202320] block truncate">
                                {previewTitle}
                              </span>
                              <span className="text-[12px] text-[#626961] mt-0.5 block truncate">
                                {p.description}
                              </span>
                            </div>
                          </div>
                          {renderRadioDot(isSelected)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="px-4 pt-3 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    onUpdateStats({ persona: pendingPersona, selectedTitleId: 'default' });
                    onShowToast('탐험가 유형과 칭호가 변경되었어요');
                    setIsTitleSubPageOpen(false);
                  }}
                  className="w-full h-13 bg-[#181a18] hover:bg-black text-white font-bold text-[15px] rounded-2xl transition-colors cursor-pointer"
                >
                  {getTitleAdjectiveForLevel(titleInfo.currentLevel)} {NATURALIST_PERSONAS[pendingPersona]?.title}로 적용
                </button>
              </div>
            </motion.div>
          ) : isNotificationSubPageOpen ? (
            /* ================= [SUB-PAGE] H-16 · 알림 설정 ================= */
            <motion.div
              key="notifications-subpage"
              initial={{ x: 24, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -24, opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="flex flex-col h-full flex-1 overflow-hidden pb-6"
            >
              {renderSubPageHeader('알림 설정', () => setIsNotificationSubPageOpen(false))}

              <div className="px-4 py-3 space-y-5 flex-1 overflow-y-auto scrollbar-none">
                {/* 마스터 알림 스위치 */}
                <div className="bg-white rounded-2xl border border-[#e6e9e5] px-4 py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="text-[15px] font-semibold text-[#202320] block">알림 받기</span>
                    <span className="text-[12px] text-[#626961] mt-0.5 block">
                      끄면 아래 알림을 모두 받지 않아요
                    </span>
                  </div>
                  {renderToggle(
                    masterAlertsOn,
                    () => {
                      const next = !masterAlertsOn;
                      onUpdateStats({ masterAlertsEnabled: next });
                      onShowToast(next ? '알림 받기가 켜졌습니다' : '알림 받기가 꺼졌습니다');
                    },
                    '알림 받기'
                  )}
                </div>

                {/* 세부 알림 카테고리 */}
                <div
                  className={`space-y-5 transition-opacity ${
                    masterAlertsOn ? 'opacity-100' : 'opacity-45 pointer-events-none'
                  }`}
                >
                  {/* 내 활동 */}
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold text-[#8c948a] px-1">내 활동</h3>
                    <div className="bg-white rounded-2xl border border-[#e6e9e5] divide-y divide-[#f2f4f0]">
                      <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                        <span className="text-[15px] font-medium text-[#202320]">포착 · 뱃지 알림</span>
                        {renderToggle(
                          captureBadgeAlertOn,
                          () => {
                            onUpdateStats({ captureBadgeAlertsEnabled: !captureBadgeAlertOn });
                            onShowToast('알림 설정이 저장되었습니다');
                          },
                          '포착 · 뱃지 알림'
                        )}
                      </div>

                      <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                        <span className="text-[15px] font-medium text-[#202320]">출석 · 퀘스트 알림</span>
                        {renderToggle(
                          questAlertOn,
                          () => {
                            onUpdateStats({ questAlertsEnabled: !questAlertOn });
                            onShowToast('알림 설정이 저장되었습니다');
                          },
                          '출석 · 퀘스트 알림'
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 탐험맵 (만 14세 이상) */}
                  {!isUnder14 && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-semibold text-[#8c948a] px-1">탐험맵</h3>
                      <div className="bg-white rounded-2xl border border-[#e6e9e5] divide-y divide-[#f2f4f0]">
                        <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                          <span className="text-[15px] font-medium text-[#202320]">댓글</span>
                          {renderToggle(
                            mapCommentAlertOn,
                            () => {
                              updateMapSettingsPatch({ notifyComment: !mapCommentAlertOn });
                              onShowToast('알림 설정이 저장되었습니다');
                            },
                            '댓글 알림'
                          )}
                        </div>

                        <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                          <span className="text-[15px] font-medium text-[#202320]">하트</span>
                          {renderToggle(
                            mapLikeAlertOn,
                            () => {
                              updateMapSettingsPatch({ notifyLike: !mapLikeAlertOn });
                              onShowToast('알림 설정이 저장되었습니다');
                            },
                            '하트 알림'
                          )}
                        </div>

                        <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                          <span className="text-[15px] font-medium text-[#202320]">답글</span>
                          {renderToggle(
                            mapReplyAlertOn,
                            () => {
                              updateMapSettingsPatch({ notifyReply: !mapReplyAlertOn });
                              onShowToast('알림 설정이 저장되었습니다');
                            },
                            '답글 알림'
                          )}
                        </div>

                        <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <span className="text-[15px] font-medium text-[#202320] block">내 주변 새 메모</span>
                            <span className="text-[12px] text-[#626961] mt-0.5 block">
                              가까운 곳에 새 메모가 올라오면
                            </span>
                          </div>
                          {renderToggle(
                            mapNearbyAlertOn,
                            () => {
                              const next = !mapNearbyAlertOn;
                              onUpdateStats({
                                pushDiscoveryAlerts: next,
                                mapSettings: { ...userStats.mapSettings, notifyNearby: next },
                              });
                              onShowToast('알림 설정이 저장되었습니다');
                            },
                            '내 주변 새 메모 알림'
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 혜택 · 소식 (만 14세 이상) */}
                  {!isUnder14 && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-semibold text-[#8c948a] px-1">혜택 · 소식</h3>
                      <div className="bg-white rounded-2xl border border-[#e6e9e5] px-4 py-3.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <span className="text-[15px] font-medium text-[#202320] block">이벤트 · 새 소식</span>
                          <span className="text-[12px] text-[#626961] mt-0.5 block">
                            광고성 알림이에요. 켜면 받는 데 동의해요
                          </span>
                        </div>
                        {renderToggle(
                          marketingAlertsOn,
                          () => {
                            const next = !marketingAlertsOn;
                            const today = new Date();
                            const formatted = `${today.getFullYear()}.${String(today.getMonth() + 1).padStart(
                              2,
                              '0'
                            )}.${String(today.getDate()).padStart(2, '0')}.`;
                            onUpdateStats({
                              marketingAlertsEnabled: next,
                              marketingConsentUpdatedAt: formatted,
                            });
                            onShowToast(next ? '이벤트 · 새 소식 알림이 켜졌습니다' : '이벤트 · 새 소식 알림이 해제되었습니다');
                          },
                          '이벤트 · 새 소식'
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          ) : isLanguageSubPageOpen ? (
            /* ================= [SUB-PAGE] H-09c · 언어 ================= */
            <motion.div
              key="language-subpage"
              initial={{ x: 24, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -24, opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="flex flex-col h-full flex-1 overflow-hidden pb-6"
            >
              {renderSubPageHeader('언어', () => setIsLanguageSubPageOpen(false))}

              <div className="px-4 py-3 space-y-4 flex-1 overflow-y-auto scrollbar-none">
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-[#8c948a] px-1">앱 언어</h3>
                  <div className="bg-white rounded-2xl border border-[#e6e9e5] divide-y divide-[#f2f4f0] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateStats({
                          useSystemLanguage: true,
                          language: systemLangCode,
                        });
                        onShowToast(`시스템 기본 언어(${systemLangNative})가 적용되었어요`);
                      }}
                      className="w-full min-h-[54px] px-4 py-3.5 flex items-center justify-between text-left hover:bg-[#fbfbfb] cursor-pointer"
                    >
                      <span className="text-[15px] font-medium text-[#202320]">
                        시스템 기본 ({systemLangNative})
                      </span>
                      {renderRadioDot(isSystemLanguageSelected)}
                    </button>

                    {SETTINGS_LANGUAGE_CODES.map((code) => {
                      const lang = SUPPORTED_LANGUAGES.find((l) => l.code === code);
                      if (!lang) return null;
                      const isSelected = !isSystemLanguageSelected && activeLanguage === code;
                      return (
                        <button
                          key={code}
                          type="button"
                          onClick={() => {
                            onUpdateStats({
                              useSystemLanguage: false,
                              language: code,
                            });
                            onShowToast(`언어가 ${lang.nativeLabel}(으)로 바뀌었어요`);
                          }}
                          className="w-full min-h-[54px] px-4 py-3.5 flex items-center justify-between text-left hover:bg-[#fbfbfb] cursor-pointer"
                        >
                          <span translate="no" className="notranslate text-[15px] font-medium text-[#202320]">
                            {lang.nativeLabel}
                          </span>
                          {renderRadioDot(isSelected)}
                        </button>
                      );
                    })}

                    {activeLanguage !== 'en' && (
                      <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                        <div className="min-w-0 pr-2">
                          <span className="text-[15px] font-medium text-[#202320] block">영어 이름 함께 보기</span>
                          <span className="text-[12px] text-[#626961] mt-0.5 block leading-relaxed">
                            상세에서 한국어 이름 아래에 영어 이름을 보여 줘요
                          </span>
                        </div>
                        {renderToggle(
                          userStats.showEnglishNameWithLocal !== false,
                          () => {
                            const currentVal = userStats.showEnglishNameWithLocal !== false;
                            onUpdateStats({ showEnglishNameWithLocal: !currentVal });
                            onShowToast(!currentVal ? '영어 이름 함께 보기가 켜졌습니다' : '영어 이름 함께 보기가 꺼졌습니다');
                          },
                          '영어 이름 함께 보기'
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="rounded-2xl bg-[#f7f8f7] px-4 py-3.5 flex items-start gap-2.5 text-[12.5px] text-[#626961] leading-relaxed">
                  <Info className="w-4 h-4 text-[#535952] shrink-0 mt-0.5" />
                  <p>
                    고르면 바로 바뀌어요. English 로 쓰면 영어 이름이 기본이라 이 설정은 숨겨져요. 학명은 언어와 관계없이 항상 보여요.
                  </p>
                </div>
              </div>
            </motion.div>
          ) : isCountrySubPageOpen ? (
            /* ================= [SUB-PAGE] H-14 · 국가 · 지역 ================= */
            <motion.div
              key="country-subpage"
              initial={{ x: 24, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -24, opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="flex flex-col h-full flex-1 overflow-hidden pb-6"
            >
              {renderSubPageHeader('국가 · 지역', () => setIsCountrySubPageOpen(false))}

              <div className="px-4 py-3 space-y-4 flex-1 overflow-y-auto scrollbar-none">
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-[#8c948a] px-1">데이터 기준 지역</h3>
                  <div className="bg-white rounded-2xl border border-[#e6e9e5] divide-y divide-[#f2f4f0] overflow-hidden">
                    {COUNTRY_OPTIONS.map((c) => {
                      const isSelected = activeCountryId === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            onUpdateStats({ country: c.id });
                            onShowToast(`데이터 기준 지역이 ${c.name}(으)로 설정되었어요`);
                          }}
                          className="w-full min-h-[60px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#fbfbfb] cursor-pointer"
                        >
                          <div className="min-w-0">
                            <span className="text-[15px] font-medium text-[#202320] block">{c.name}</span>
                            <span className="text-[12px] text-[#626961] mt-0.5 block">{c.source}</span>
                          </div>
                          {renderRadioDot(isSelected)}
                        </button>
                      );
                    })}

                    <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0 pr-2">
                        <span className="text-[15px] font-medium text-[#202320] block">위치에 따라 자동 선택</span>
                        <span className="text-[12px] text-[#626961] mt-0.5 block leading-relaxed">
                          다른 나라에 가면 그 지역 데이터로 바꿀지 물어봐요
                        </span>
                      </div>
                      {renderToggle(
                        autoDetectCountryOn,
                        () => {
                          const next = !autoDetectCountryOn;
                          onUpdateStats({ autoDetectCountry: next });
                          onShowToast(next ? '위치 기반 자동 선택이 켜졌어요' : '위치 기반 자동 선택이 꺼졌어요');
                        },
                        '위치에 따라 자동 선택'
                      )}
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl bg-[#f7f8f7] px-4 py-3.5 flex items-start gap-2.5 text-[12.5px] text-[#626961] leading-relaxed">
                  <Info className="w-4 h-4 text-[#535952] shrink-0 mt-0.5" />
                  <p>
                    고르면 식별과 해설에서 그 지역 생물 정보를 먼저 써요. 어느 나라에서든 앱을 쓸 수 있어요.
                  </p>
                </div>
              </div>
            </motion.div>
          ) : isUnitSubPageOpen ? (
            /* ================= [SUB-PAGE] H-17 · 단위 ================= */
            <motion.div
              key="unit-subpage"
              initial={{ x: 24, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -24, opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="flex flex-col h-full flex-1 overflow-hidden pb-6"
            >
              {renderSubPageHeader('단위', () => setIsUnitSubPageOpen(false))}

              <div className="px-4 py-3 space-y-4 flex-1 overflow-y-auto scrollbar-none">
                <div className="bg-white rounded-2xl border border-[#e6e9e5] divide-y divide-[#f2f4f0] overflow-hidden">
                  {[
                    {
                      id: 'metric' as const,
                      title: '미터법',
                      desc: 'km · m · cm · g',
                    },
                    {
                      id: 'imperial' as const,
                      title: '야드파운드법',
                      desc: 'mi · ft · in · oz',
                    },
                  ].map((opt) => {
                    const selected = unitSystem === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          onUpdateStats({ unitSystem: opt.id });
                          onShowToast(`${opt.title}이 적용되었습니다`);
                        }}
                        className="w-full min-h-[64px] px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#fbfbfb] cursor-pointer"
                      >
                        <div className="min-w-0">
                          <span className="text-[15px] font-medium text-[#202320] block">{opt.title}</span>
                          <span className="text-[12px] text-[#626961] mt-0.5 block">{opt.desc}</span>
                        </div>
                        {renderRadioDot(selected)}
                      </button>
                    );
                  })}
                </div>

                <div className="rounded-2xl bg-[#f7f8f7] px-4 py-3.5 flex items-center gap-2.5 text-[12.5px] text-[#626961]">
                  <Info className="w-4 h-4 text-[#535952] shrink-0" />
                  <p>크기와 거리 표시에 적용돼요.</p>
                </div>
              </div>
            </motion.div>
          ) : isPermissionsSubPageOpen ? (
            /* ================= [SUB-PAGE] H-03g · 기기 권한 ================= */
            <motion.div
              key="permissions-subpage"
              initial={{ x: 24, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -24, opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="flex flex-col h-full flex-1 overflow-hidden pb-6"
            >
              {renderSubPageHeader('기기 권한', () => setIsPermissionsSubPageOpen(false))}

              <div className="px-4 py-3 space-y-2.5 flex-1 overflow-y-auto scrollbar-none">
                <div className="bg-white rounded-2xl border border-[#e6e9e5] divide-y divide-[#f2f4f0] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => handlePermissionRowClick('camera')}
                    className="w-full min-h-[54px] px-4 py-3.5 flex items-center justify-between text-left hover:bg-[#fbfbfb] cursor-pointer"
                  >
                    <span className="flex items-center gap-3 text-[15px] font-medium text-[#202320]">
                      <Camera className="w-4.5 h-4.5 text-[#202320]" />
                      카메라
                    </span>
                    <span className="text-[13.5px] text-[#626961] flex items-center gap-1">
                      {formatPermLabel(cameraPerm)}
                      <ChevronRight className="w-4 h-4 text-[#9ca39a]" />
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handlePermissionRowClick('photo')}
                    className="w-full min-h-[54px] px-4 py-3.5 flex items-center justify-between text-left hover:bg-[#fbfbfb] cursor-pointer"
                  >
                    <span className="flex items-center gap-3 text-[15px] font-medium text-[#202320]">
                      <ImageIcon className="w-4.5 h-4.5 text-[#202320]" />
                      사진
                    </span>
                    <span className="text-[13.5px] text-[#626961] flex items-center gap-1">
                      {formatPermLabel(photoPerm)}
                      <ChevronRight className="w-4 h-4 text-[#9ca39a]" />
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handlePermissionRowClick('location')}
                    className="w-full min-h-[54px] px-4 py-3.5 flex items-center justify-between text-left hover:bg-[#fbfbfb] cursor-pointer"
                  >
                    <span className="flex items-center gap-3 text-[15px] font-medium text-[#202320]">
                      <MapPin className="w-4.5 h-4.5 text-[#202320]" />
                      위치
                    </span>
                    <span className="text-[13.5px] text-[#626961] flex items-center gap-1">
                      {formatPermLabel(locationPerm)}
                      <ChevronRight className="w-4 h-4 text-[#9ca39a]" />
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handlePermissionRowClick('notification')}
                    className="w-full min-h-[54px] px-4 py-3.5 flex items-center justify-between text-left hover:bg-[#fbfbfb] cursor-pointer"
                  >
                    <span className="flex items-center gap-3 text-[15px] font-medium text-[#202320]">
                      <Bell className="w-4.5 h-4.5 text-[#202320]" />
                      알림
                    </span>
                    <span className="text-[13.5px] text-[#626961] flex items-center gap-1">
                      {formatPermLabel(notifPerm)}
                      <ChevronRight className="w-4 h-4 text-[#9ca39a]" />
                    </span>
                  </button>
                </div>

                <p className="text-[12px] text-[#8c948a] px-1">누르면 휴대폰 설정이 열려요</p>
              </div>
            </motion.div>
          ) : isInquirySubPageOpen ? (
            /* ================= [SUB-PAGE] H-18 · 문의하기 ================= */
            <motion.div
              key="inquiry-subpage"
              initial={{ x: 24, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -24, opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="flex flex-col h-full flex-1 overflow-hidden pb-6"
            >
              {renderSubPageHeader('문의하기', () => setIsInquirySubPageOpen(false))}

              <div className="px-4 py-3 space-y-4 flex-1 overflow-y-auto scrollbar-none">
                <div className="bg-white rounded-2xl border border-[#e6e9e5] divide-y divide-[#f2f4f0] overflow-hidden">
                  {INQUIRY_CATEGORIES.map((category) => {
                    const selected = inquiryCategory === category;
                    return (
                      <button
                        key={category}
                        type="button"
                        onClick={() => setInquiryCategory(category)}
                        className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between text-left hover:bg-[#fbfbfb] cursor-pointer"
                      >
                        <span className="text-[15px] font-medium text-[#202320]">{category}</span>
                        {renderRadioDot(selected)}
                      </button>
                    );
                  })}
                </div>

                <div className="bg-white rounded-2xl border border-[#e6e9e5] p-4 space-y-2">
                  <textarea
                    value={inquiryText}
                    onChange={(e) => setInquiryText(e.target.value.slice(0, 500))}
                    maxLength={500}
                    rows={5}
                    placeholder="어떤 점이 궁금하거나 불편했는지 적어 주세요"
                    className="w-full resize-none bg-transparent text-[14.5px] text-[#202320] placeholder:text-[#9ca39a] focus:outline-none leading-relaxed"
                  />
                  <div className="text-right text-[12px] text-[#8c948a] tabular-nums">
                    {inquiryText.length} / 500
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="mypage-inquiry-email" className="text-[12px] font-medium text-[#626961] px-1 block">
                    답변 받을 이메일
                  </label>
                  <input
                    id="mypage-inquiry-email"
                    type="email"
                    value={inquiryEmail}
                    onChange={(e) => setInquiryEmail(e.target.value)}
                    placeholder="example@email.com"
                    className="w-full min-h-[48px] px-4 rounded-2xl bg-white border border-[#e6e9e5] focus:border-[#181a18] text-[14.5px] text-[#202320] placeholder:text-[#9ca39a] focus:outline-none"
                  />
                  <p className="text-[12px] text-[#626961] px-1 leading-relaxed">
                    Apple 이메일 가리기를 쓴다면, 답변 받을 이메일을 꼭 적어 주세요
                  </p>
                </div>
              </div>

              <div className="px-4 pt-3 shrink-0">
                <button
                  type="button"
                  disabled={!inquiryText.trim()}
                  onClick={() => {
                    if (inquiryEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inquiryEmail.trim())) {
                      onShowToast('답변 받을 이메일 형식을 확인해 주세요');
                      return;
                    }
                    setInquiryText('');
                    setIsInquirySubPageOpen(false);
                    onShowToast('문의가 접수되었어요. 답장은 입력하신 이메일로 드려요.');
                  }}
                  className="w-full h-13 bg-[#181a18] disabled:bg-[#ebedea] disabled:text-[#a8aea6] text-white font-bold text-[15px] rounded-2xl transition-colors cursor-pointer"
                >
                  보내기
                </button>
              </div>
            </motion.div>
          ) : isAccountSubPageOpen ? (
            /* ================= [SUB-PAGE] H-11b · 연동된 계정 ================= */
            <motion.div
              key="account-info-subpage"
              initial={{ x: 24, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -24, opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="flex flex-col h-full flex-1 overflow-hidden pb-6"
            >
              {renderSubPageHeader('연동된 계정', () => setIsAccountSubPageOpen(false))}

              <div className="px-4 py-3 space-y-2.5 flex-1 overflow-y-auto scrollbar-none">
                <h3 className="text-xs font-semibold text-[#8c948a] px-1">로그인 방식</h3>
                <div className="bg-white rounded-2xl border border-[#e6e9e5] divide-y divide-[#f2f4f0] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => handleToggleLinkedProvider('google')}
                    className="w-full min-h-[64px] px-4 py-3.5 flex items-center justify-between text-left hover:bg-[#fbfbfb] cursor-pointer"
                  >
                    <div className="min-w-0">
                      <span className="text-[15px] font-medium text-[#202320] block">Google</span>
                      <span className="text-[12.5px] text-[#626961] mt-0.5 block truncate">
                        {resolvedGoogleEmail ? maskEmailAddress(resolvedGoogleEmail) : '연결되지 않았어요'}
                      </span>
                    </div>
                    <span className="text-[13px] font-medium text-[#626961] flex items-center gap-1 shrink-0">
                      {resolvedGoogleEmail ? '연결 해제' : '연결하기'}
                      <ChevronRight className="w-4 h-4 text-[#9ca39a]" />
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleToggleLinkedProvider('apple')}
                    className="w-full min-h-[64px] px-4 py-3.5 flex items-center justify-between text-left hover:bg-[#fbfbfb] cursor-pointer"
                  >
                    <div className="min-w-0">
                      <span className="text-[15px] font-medium text-[#202320] block">Apple</span>
                      <span className="text-[12.5px] text-[#626961] mt-0.5 block truncate">
                        {resolvedAppleEmail ? maskEmailAddress(resolvedAppleEmail) : '연결되지 않았어요'}
                      </span>
                    </div>
                    <span className="text-[13px] font-medium text-[#626961] flex items-center gap-1 shrink-0">
                      {resolvedAppleEmail ? '연결 해제' : '연결하기'}
                      <ChevronRight className="w-4 h-4 text-[#9ca39a]" />
                    </span>
                  </button>
                </div>

                <p className="text-[12px] text-[#626961] px-1">
                  로그인 방식은 한 가지 이상 연결되어 있어야 해요.
                </p>
              </div>
            </motion.div>
          ) : isSubManagementSubPageOpen ? (
            /* ================= [SUB-PAGE] 이용권 관리 ================= */
            <motion.div
              key="sub-management-subpage"
              initial={{ x: 24, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -24, opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="flex flex-col h-full flex-1 overflow-hidden pb-6"
            >
              {renderSubPageHeader('이용권 관리', () => setIsSubManagementSubPageOpen(false))}

              <div className="px-4 py-3 space-y-4 flex-1 overflow-y-auto scrollbar-none">
                <div className="rounded-[24px] p-5 bg-[#181a18] text-white relative overflow-hidden space-y-4 shadow-[0_12px_28px_rgba(24,26,24,0.16)]">
                  <div className="pointer-events-none absolute -top-16 -right-16 w-44 h-44 rounded-full bg-[#c4eb43]/15 blur-2xl" />
                  <div className="relative flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-[#c4eb43]">
                      <Crown className="w-3.5 h-3.5" />
                      <span translate="no" className="notranslate">MOALOG PRO PASS</span>
                    </span>
                    <span className="text-[12px] tabular-nums text-white/70 font-medium">
                      {userStats.planType === 'lifetime'
                        ? '평생 무제한'
                        : userStats.planType === 'monthly'
                        ? '월간 정기 구독'
                        : '연간 정기 구독'}
                    </span>
                  </div>

                  <div className="relative">
                    <h4 className="text-[20px] font-bold tracking-tight">
                      {userStats.planType === 'yearly'
                        ? '연간 구독'
                        : userStats.planType === 'lifetime'
                        ? '영구 이용권 (평생 소장)'
                        : '월간 구독'}
                    </h4>
                    <p className="text-[13px] text-white/75 mt-1 tabular-nums">
                      {userStats.planType === 'yearly'
                        ? '29,000원 / 년 (월 2,417원꼴) · App Store / Google Play'
                        : userStats.planType === 'lifetime'
                        ? '58,000원 · 1회 결제로 평생 무제한'
                        : '3,300원 / 월 · App Store / Google Play'}
                    </p>
                  </div>

                  <div className="relative pt-3 border-t border-white/12 flex items-center justify-between text-[13px]">
                    <span className="text-white/70">내 도감 용량</span>
                    <span className="font-bold text-[#c4eb43] flex items-center gap-1.5">
                      <InfinityIcon className="w-4 h-4" />
                      <span>무제한 활성화됨</span>
                    </span>
                  </div>
                </div>

                <div className="bg-white rounded-[20px] p-4 border border-[#e4e7e2] divide-y divide-[#f2f4f0]">
                  <div className="pb-2.5">
                    <span className="text-[13px] font-bold text-[#535952]">적용 중인 혜택</span>
                  </div>
                  {[
                    '도감 칸 무제한 확장',
                    '원본 사진 및 Live 3초 모션·영상 편집',
                    '등록 전 촬영 앨범 30일 보관',
                    'AI 척척박사 횟수 제한 없이 이용',
                    '모은 도감 기록 평생 안전 유지',
                  ].map((benefit) => (
                    <div key={benefit} className="py-2.5 flex items-center gap-2.5 text-[13.5px]">
                      <CheckCircle2 className="w-4 h-4 text-[#526b07] shrink-0" />
                      <span className="font-semibold text-[#181a18]">{benefit}</span>
                    </div>
                  ))}
                </div>

                {userStats.isProUser && userStats.planType !== 'lifetime' && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsSubManagementSubPageOpen(false);
                      onOpenSubscriptionModal();
                    }}
                    className="w-full min-h-[48px] px-4 rounded-[18px] bg-white border border-[#e4e7e2] hover:bg-[#f2f4f0] text-[13.5px] font-bold text-[#181a18] flex items-center justify-between cursor-pointer transition-colors"
                  >
                    <span>이용권 플랜 변경하기</span>
                    <ChevronRight className="w-4 h-4 text-[#7f877d]" />
                  </button>
                )}

                {userStats.isProUser && userStats.planType !== 'lifetime' && (
                  <div className="pt-1 text-center">
                    <button
                      type="button"
                      onClick={() => setIsCancelModalOpen(true)}
                      className="min-h-[44px] text-[12px] font-semibold text-[#7f877d] hover:text-[#ff5100] underline py-2 px-4 cursor-pointer"
                    >
                      구독 서비스 해지 신청
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          ) : (
            /* ================= [MAIN PAGE] H-03a · 설정 ================= */
            <motion.div
              key="main-settings"
              initial={{ x: -24, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 24, opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="flex flex-col h-full flex-1 overflow-hidden"
            >
              {renderSubPageHeader('설정', onClose)}

              <div className="px-4 pt-2 pb-10 space-y-5 flex-1 overflow-y-auto scrollbar-none">
                {/* 1. 탐험가 칭호 카드 & 이용권 카드 */}
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setPendingPersona(currentPersonaKey);
                      setIsTitleSubPageOpen(true);
                    }}
                    className="w-full bg-white rounded-2xl border border-[#e6e9e5] px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#fbfbfb] transition-colors cursor-pointer"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <PersonaBadgeIcon persona={currentPersonaKey} size="sm" />
                        <span className="text-[15px] font-bold text-[#202320] truncate">
                          {titleInfo.activeTitle}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-bold border border-[#a7e026] bg-[#f7fce8] text-[#526b07] tabular-nums shrink-0">
                          Lv.{titleInfo.currentLevel}
                        </span>
                      </div>
                      <p className="text-[12px] text-[#626961] mt-1 truncate">
                        {nextTierAdj && nextTierLevel
                          ? `다음 칭호: ${nextTierAdj} ${currentPersona.title} (Lv.${nextTierLevel})`
                          : `수집 ${collectedCount}종 · 최고 등급 칭호`}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#9ca39a] shrink-0" />
                  </button>

                  <button
                    type="button"
                    id="btn-mypage-open-checkout"
                    onClick={() =>
                      userStats.isProUser ? setIsSubManagementSubPageOpen(true) : onOpenSubscriptionModal()
                    }
                    className={`w-full min-h-[54px] rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                      userStats.isProUser
                        ? 'bg-[#181a18] hover:bg-black text-white'
                        : 'bg-white border border-[#e6e9e5] hover:bg-[#fbfbfb] text-[#202320]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                          userStats.isProUser
                            ? 'bg-[#c4eb43] text-[#181a18]'
                            : 'bg-[#a7e026] text-[#181a18]'
                        }`}
                      >
                        {userStats.isProUser ? 'PRO' : '무료'}
                      </span>
                      <span className="text-[14.5px] font-bold tabular-nums truncate">
                        {userStats.isProUser
                          ? `MOALOG PRO · ${
                              userStats.planType === 'lifetime'
                                ? '영구 이용권'
                                : userStats.planType === 'monthly'
                                ? '월간 구독'
                                : '연간 구독'
                            }`
                          : `무료 도감 ${slotSummary.usedSlots} / ${slotSummary.totalFreeSlots}칸`}
                      </span>
                    </div>
                    <span
                      className={`text-[13px] font-medium flex items-center gap-0.5 shrink-0 whitespace-nowrap ${
                        userStats.isProUser ? 'text-[#c4eb43]' : 'text-[#626961]'
                      }`}
                    >
                      {userStats.isProUser ? '이용권 관리' : '이용권 보기'}
                      <ChevronRight className="w-4 h-4" />
                    </span>
                  </button>
                </div>

                {/* 2. 앱 설정 */}
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-[#8c948a] px-1">앱 설정</h3>
                  <div className="bg-white rounded-2xl border border-[#e6e9e5] divide-y divide-[#f2f4f0] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setIsNotificationSubPageOpen(true)}
                      className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between text-left hover:bg-[#fbfbfb] transition-colors cursor-pointer"
                    >
                      <span className="text-[15px] font-medium text-[#202320]">알림 설정</span>
                      <span className="text-[13.5px] text-[#626961] flex items-center gap-1 whitespace-nowrap shrink-0">
                        {notifSummary}
                        <ChevronRight className="w-4 h-4 text-[#9ca39a]" />
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsLanguageSubPageOpen(true)}
                      className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between text-left hover:bg-[#fbfbfb] transition-colors cursor-pointer"
                    >
                      <span className="text-[15px] font-medium text-[#202320]">언어</span>
                      <span className="text-[13.5px] text-[#626961] flex items-center gap-1 whitespace-nowrap shrink-0">
                        {languageSummary}
                        <ChevronRight className="w-4 h-4 text-[#9ca39a]" />
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsCountrySubPageOpen(true)}
                      className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between text-left hover:bg-[#fbfbfb] transition-colors cursor-pointer"
                    >
                      <span className="text-[15px] font-medium text-[#202320]">국가 · 지역</span>
                      <span className="text-[13.5px] text-[#626961] flex items-center gap-1 whitespace-nowrap shrink-0">
                        {activeCountryName}
                        <ChevronRight className="w-4 h-4 text-[#9ca39a]" />
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsUnitSubPageOpen(true)}
                      className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between text-left hover:bg-[#fbfbfb] transition-colors cursor-pointer"
                    >
                      <span className="text-[15px] font-medium text-[#202320]">단위</span>
                      <span className="text-[13.5px] text-[#626961] flex items-center gap-1 whitespace-nowrap shrink-0">
                        {unitSummary}
                        <ChevronRight className="w-4 h-4 text-[#9ca39a]" />
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsPermissionsSubPageOpen(true)}
                      className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between text-left hover:bg-[#fbfbfb] transition-colors cursor-pointer"
                    >
                      <span className="text-[15px] font-medium text-[#202320]">기기 권한</span>
                      <span className="text-[13.5px] text-[#626961] flex items-center gap-1 whitespace-nowrap shrink-0">
                        {permissionSummary}
                        <ChevronRight className="w-4 h-4 text-[#9ca39a]" />
                      </span>
                    </button>

                    {!isUnder14 && (
                      <button
                        type="button"
                        onClick={() => {
                          if (onOpenInviteEvent) {
                            onOpenInviteEvent();
                          } else {
                            onShowToast('친구 초대 이벤트가 곧 열려요.');
                          }
                        }}
                        className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between text-left hover:bg-[#fbfbfb] transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <span className="text-[15px] font-medium text-[#202320] block">친구 초대</span>
                          <span className="text-[12px] text-[#6d8911] font-medium mt-0.5 block tabular-nums">
                            {friendInviteActive
                              ? `초대 ${slotSummary.completedInvitesCount}/${slotSummary.maxInvites}명 · 도감 +1칸`
                              : '출시 이후 곧 만나보실 수 있어요'}
                          </span>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[#9ca39a] shrink-0" />
                      </button>
                    )}
                  </div>
                </div>

                {/* 3. 탐험맵 */}
                {onOpenMapSettings && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold text-[#8c948a] px-1">탐험맵</h3>
                    <div className="bg-white rounded-2xl border border-[#e6e9e5] overflow-hidden">
                      <button
                        type="button"
                        onClick={onOpenMapSettings}
                        className="w-full min-h-[58px] px-4 py-3 flex items-center justify-between text-left hover:bg-[#fbfbfb] transition-colors cursor-pointer"
                      >
                        <div className="min-w-0 pr-3">
                          <span className="text-[15px] font-medium text-[#202320] block">탐험맵 설정</span>
                          <span className="text-[12px] text-[#626961] mt-0.5 block truncate">
                            {isUnder14
                              ? '메모 기본값 · 만 14세 미만 보호 적용 중'
                              : '메모 기본값 · 공개 · 차단 관리'}
                          </span>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[#9ca39a] shrink-0" />
                      </button>
                    </div>
                  </div>
                )}

                {/* 만 14세 미만 연령 보호 (만 14세 미만일 때만 표시) */}
                {isUnder14 && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold text-[#8c948a] px-1">연령 보호</h3>
                    <div className="bg-white rounded-2xl border border-[#e6e9e5] divide-y divide-[#f2f4f0] overflow-hidden">
                      <div className="px-4 py-3.5 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[15px] font-medium text-[#202320]">현재 계정 연령</span>
                          <span className="text-xs font-bold text-[#6d8911]">만 14세 미만</span>
                        </div>
                        <p className="text-xs text-[#626961] leading-relaxed">
                          외부 공유 · 탐험맵 댓글/하트 · 친구 초대 · 랭킹 공개는 보호 정책상 제한됩니다.
                        </p>
                      </div>
                      {userAccount.isLoggedIn && onUpdateAccount && (
                        <button
                          type="button"
                          onClick={() => {
                            setReconsentAgeConfirmed(false);
                            setReconsentTerms(false);
                            setReconsentPrivacy(false);
                            setReconsentCommunity(false);
                            setIsConfirmAdultTransitionOpen(true);
                          }}
                          className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between text-left hover:bg-[#fbfbfb] transition-colors cursor-pointer"
                        >
                          <span className="text-[15px] font-semibold text-[#6d8911]">만 14세가 되었어요 · 제한 해제</span>
                          <ChevronRight className="w-4 h-4 text-[#9ca39a]" />
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* 4. 정보 */}
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-[#8c948a] px-1">정보</h3>
                  <div className="bg-white rounded-2xl border border-[#e6e9e5] divide-y divide-[#f2f4f0] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setIsInquirySubPageOpen(true)}
                      className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between text-left hover:bg-[#fbfbfb] transition-colors cursor-pointer"
                    >
                      <span className="text-[15px] font-medium text-[#202320]">문의하기</span>
                      <ChevronRight className="w-4 h-4 text-[#9ca39a] shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setLegalDocType('terms')}
                      className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between text-left hover:bg-[#fbfbfb] transition-colors cursor-pointer"
                    >
                      <span className="text-[15px] font-medium text-[#202320]">서비스 이용약관</span>
                      <ChevronRight className="w-4 h-4 text-[#9ca39a] shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setLegalDocType('privacy')}
                      className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between text-left hover:bg-[#fbfbfb] transition-colors cursor-pointer"
                    >
                      <span className="text-[15px] font-medium text-[#202320]">개인정보 처리방침</span>
                      <ChevronRight className="w-4 h-4 text-[#9ca39a] shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsDataSourcesOpen(true)}
                      className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between text-left hover:bg-[#fbfbfb] transition-colors cursor-pointer"
                    >
                      <span className="text-[15px] font-medium text-[#202320]">데이터 출처 · 라이선스</span>
                      <ChevronRight className="w-4 h-4 text-[#9ca39a] shrink-0" />
                    </button>
                  </div>
                </div>

                {/* 5. 계정 */}
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-[#8c948a] px-1">계정</h3>
                  <div className="bg-white rounded-2xl border border-[#e6e9e5] divide-y divide-[#f2f4f0] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => {
                        if (userAccount.isLoggedIn) {
                          setIsAccountSubPageOpen(true);
                        } else {
                          onOpenLoginModal();
                        }
                      }}
                      className="w-full min-h-[58px] px-4 py-3 flex items-center justify-between text-left hover:bg-[#fbfbfb] transition-colors cursor-pointer"
                    >
                      <div className="min-w-0 pr-3">
                        <span className="text-[15px] font-medium text-[#202320] block">연동된 계정</span>
                        <span className="text-[12.5px] text-[#626961] mt-0.5 block truncate">
                          {accountSummaryText}
                        </span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#9ca39a] shrink-0" />
                    </button>

                    {userAccount.isLoggedIn && (
                      <button
                        type="button"
                        id="btn-mypage-logout"
                        onClick={() => setIsConfirmLogoutOpen(true)}
                        className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between text-left hover:bg-[#fbfbfb] transition-colors cursor-pointer"
                      >
                        <span className="text-[15px] font-medium text-[#202320]">로그아웃</span>
                      </button>
                    )}

                    <button
                      type="button"
                      id="btn-mypage-delete-account"
                      onClick={() => {
                        setDeleteStep('confirm');
                        setDeleteReason(null);
                        setIsConfirmDeleteAccountOpen(true);
                      }}
                      className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between text-left hover:bg-[#fff5f4] transition-colors cursor-pointer"
                    >
                      <span className="text-[15px] font-medium text-[#d93829]">
                        {userAccount.isLoggedIn ? '계정 삭제' : '기기 기록 초기화'}
                      </span>
                    </button>
                  </div>
                </div>

                <p className="text-center text-[12px] text-[#8c948a] pt-1 pb-2 tabular-nums">
                  모아로그 v1.0.0
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ================= Confirmation & Sub-Sheet Modals ================= */}
      {permissionGuideTarget && (
        <div
          className="fixed inset-0 z-70 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setPermissionGuideTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-t-[28px] sm:rounded-[24px] max-w-sm w-full p-6 border border-[#e6e9e5] shadow-2xl space-y-4"
          >
            <div className="space-y-1.5">
              <h3 className="text-[17px] font-bold text-[#202320]">
                {permissionGuideTarget} 권한 안내
              </h3>
              <p className="text-[13px] text-[#555c54] leading-relaxed">
                브라우저 또는 기기 설정에서 모아로그의 {permissionGuideTarget} 접근 권한을 언제든 변경할 수 있어요.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPermissionGuideTarget(null)}
              className="w-full h-12 bg-[#181a18] text-white rounded-xl text-[14px] font-bold cursor-pointer"
            >
              확인
            </button>
          </div>
        </div>
      )}

      {accountConflictProvider && (
        <div
          className="fixed inset-0 z-70 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setAccountConflictProvider(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-t-[28px] sm:rounded-[24px] max-w-sm w-full p-6 border border-[#e6e9e5] shadow-2xl space-y-4"
          >
            <div className="space-y-1.5">
              <h3 className="text-[17px] font-bold text-[#202320]">이미 다른 계정에 연결돼 있어요</h3>
              <p className="text-[13px] text-[#555c54] leading-relaxed">
                이 {accountConflictProvider === 'apple' ? 'Apple' : 'Google'} 계정은 다른 모아로그 계정에서 쓰고 있어요. 그 계정으로 로그인하거나 다른 {accountConflictProvider === 'apple' ? 'Apple' : 'Google'} 계정을 선택해 주세요.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setAccountConflictProvider(null)}
                className="flex-1 h-12 bg-[#f4f5f4] text-[#202320] rounded-xl text-[14px] font-bold cursor-pointer"
              >
                닫기
              </button>
              <button
                type="button"
                onClick={() => {
                  const provider = accountConflictProvider;
                  setAccountConflictProvider(null);
                  handleToggleLinkedProvider(provider);
                }}
                className="flex-1 h-12 bg-[#181a18] text-white rounded-xl text-[14px] font-bold cursor-pointer"
              >
                다른 {accountConflictProvider === 'apple' ? 'Apple' : 'Google'} 계정 선택
              </button>
            </div>
          </div>
        </div>
      )}

      {isCancelModalOpen && (
        <div className="fixed inset-0 z-60 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-[24px] max-w-sm w-full p-6 border border-[#e6e9e5] shadow-2xl space-y-4">
            <h3 className="text-[17px] font-bold text-[#202320]">정말 구독을 해지하시겠어요?</h3>
            <p className="text-[13px] text-[#555c54] leading-relaxed tabular-nums">
              해지하셔도 이미 모은 도감은 그대로 보존되며, 새 생물 등록만 무료 {slotSummary.totalFreeSlots}칸 기준으로 전환됩니다.
            </p>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsCancelModalOpen(false)}
                className="flex-1 h-12 bg-black text-white rounded-xl text-[14px] font-bold cursor-pointer"
              >
                혜택 유지하기
              </button>
              <button
                type="button"
                onClick={handleConfirmCancellation}
                className="flex-1 h-12 bg-[#f4f5f4] text-[#555c54] rounded-xl text-[14px] font-bold cursor-pointer"
              >
                해지하기
              </button>
            </div>
          </div>
        </div>
      )}

      {isConfirmLogoutOpen && (
        <div className="fixed inset-0 z-70 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-[24px] max-w-xs w-full p-6 border border-[#e6e9e5] shadow-2xl space-y-4 text-center">
            <div className="w-12 h-12 rounded-full bg-[#f4f5f4] text-[#202320] flex items-center justify-center mx-auto">
              <LogOut className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-[16px] font-bold text-[#202320]">로그아웃 하시겠습니까?</h3>
              <p className="text-[12px] text-[#555c54] mt-1.5 leading-relaxed">
                기존 관찰 기록은 기기에 안전하게 보존됩니다.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setIsConfirmLogoutOpen(false)}
                className="flex-1 h-12 bg-[#f4f5f4] text-[#202320] rounded-xl text-[14px] font-bold cursor-pointer"
              >
                취소
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsConfirmLogoutOpen(false);
                  if (onLogout) onLogout();
                }}
                className="flex-1 h-12 bg-black text-white rounded-xl text-[14px] font-bold cursor-pointer"
              >
                로그아웃
              </button>
            </div>
          </div>
        </div>
      )}

      {isConfirmDeleteAccountOpen && (
        <div
          className="fixed inset-0 z-70 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => {
            if (deleteStep !== 'deleting') setIsConfirmDeleteAccountOpen(false);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-t-[28px] sm:rounded-[24px] max-w-sm w-full p-6 border border-[#e6e9e5] shadow-2xl space-y-4"
          >
            {deleteStep === 'confirm' && (
              <>
                <h3 className="text-[17px] font-bold text-[#202320]">
                  {userAccount.isLoggedIn ? '계정을 삭제하시겠습니까?' : '기기 기록을 초기화하시겠습니까?'}
                </h3>

                <div className="rounded-2xl bg-[#fdecee] px-4 py-3.5 flex items-start gap-3">
                  <AlertTriangle className="w-4.5 h-4.5 text-[#202320] shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="text-[13.5px] font-bold text-[#d93829]">삭제하면 복구할 수 없어요</p>
                    <p className="text-[12.5px] text-[#555c54] leading-relaxed">
                      {userAccount.isLoggedIn
                        ? '도감 · 사진 · 메모 · 랭킹 기록이 모두 지워져요'
                        : '이 기기에 저장된 도감 기록과 설정이 처음 상태로 초기화됩니다'}
                    </p>
                  </div>
                </div>

                {userAccount.isLoggedIn && (
                  <div className="rounded-2xl bg-[#f7f8f7] px-4 py-3.5 space-y-2.5">
                    <p className="text-[12.5px] text-[#626961]">함께 사라지는 기록</p>
                    <div className="space-y-2 text-[13.5px] font-medium text-[#202320]">
                      <div className="flex items-center gap-2.5">
                        <Bookmark className="w-4 h-4 text-[#202320] shrink-0" />
                        <span>도감과 사진 기록</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <SquarePen className="w-4 h-4 text-[#202320] shrink-0" />
                        <span>내가 쓴 메모와 댓글</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <Flag className="w-4 h-4 text-[#202320] shrink-0" />
                        <span>랭킹 · 레벨 · 뱃지</span>
                      </div>
                    </div>
                  </div>
                )}

                {userAccount.isLoggedIn && userStats.isProUser && userStats.planType !== 'lifetime' && (
                  <div className="rounded-2xl bg-[#fdecee] px-4 py-3.5 flex items-start gap-3">
                    <AlertTriangle className="w-4.5 h-4.5 text-[#202320] shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <p className="text-[13.5px] font-bold text-[#d93829]">유료 구독은 자동으로 해지되지 않아요</p>
                      <p className="text-[12.5px] text-[#555c54] leading-relaxed">
                        구독 중이라면 앱스토어에서 먼저 해지해 주세요. 계정을 삭제해도 결제가 이어질 수 있어요.
                      </p>
                    </div>
                  </div>
                )}

                <div className="flex flex-col gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setIsConfirmDeleteAccountOpen(false)}
                    className="w-full h-12 bg-[#181a18] text-white rounded-xl text-[14px] font-bold cursor-pointer"
                  >
                    취소
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (userAccount.isLoggedIn) {
                        setDeleteStep('reason');
                      } else {
                        setIsConfirmDeleteAccountOpen(false);
                        if (onDeleteAccount) onDeleteAccount();
                      }
                    }}
                    className="w-full h-12 bg-white border border-[#e6e9e5] text-[#d93829] rounded-xl text-[14px] font-bold cursor-pointer hover:bg-[#fff5f4]"
                  >
                    {userAccount.isLoggedIn ? '계정 삭제' : '초기화하기'}
                  </button>
                </div>
              </>
            )}

            {deleteStep === 'reason' && (
              <>
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <h3 className="text-[17px] font-bold text-[#202320]">삭제 사유를 알려 주세요</h3>
                    <p className="text-[12px] text-[#8c948a]">
                      선택 사항이에요. 서비스를 더 좋게 만드는 데만 써요.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsConfirmDeleteAccountOpen(false)}
                    className="w-8 h-8 rounded-full bg-[#f4f5f4] text-[#555c54] flex items-center justify-center shrink-0 cursor-pointer"
                    aria-label="취소"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="divide-y divide-[#f2f4f0] border-y border-[#f2f4f0]">
                  {[
                    '더 이상 사용하지 않아요',
                    '원하는 기능이 없어요',
                    '개인정보가 걱정돼요',
                    '기타',
                  ].map((reason) => {
                    const selected = deleteReason === reason;
                    return (
                      <button
                        key={reason}
                        type="button"
                        onClick={() => setDeleteReason(selected ? null : reason)}
                        className="w-full py-3.5 flex items-center justify-between text-left cursor-pointer"
                      >
                        <span className="text-[14px] font-medium text-[#202320]">{reason}</span>
                        {renderRadioDot(selected)}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-col gap-2 pt-1">
                  <button
                    type="button"
                    disabled={!deleteReason}
                    onClick={() => {
                      setDeleteStep('deleting');
                      setTimeout(() => {
                        setIsConfirmDeleteAccountOpen(false);
                        setDeleteStep('confirm');
                        if (onDeleteAccount) onDeleteAccount();
                      }, 450);
                    }}
                    className="w-full h-12 bg-[#181a18] disabled:bg-[#e6e9e5] disabled:text-[#9ca39a] text-white rounded-xl text-[14px] font-bold cursor-pointer transition-colors"
                  >
                    보내고 계정 삭제
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsConfirmDeleteAccountOpen(false);
                      setDeleteStep('confirm');
                      if (onDeleteAccount) onDeleteAccount();
                    }}
                    className="w-full h-11 text-[#555c54] hover:text-[#202320] text-[13.5px] font-semibold cursor-pointer"
                  >
                    사유 없이 계정 삭제
                  </button>
                </div>
              </>
            )}

            {deleteStep === 'deleting' && (
              <div className="py-8 text-center space-y-3">
                <div className="w-8 h-8 rounded-full border-3 border-[#e6e9e5] border-t-[#181a18] animate-spin mx-auto" />
                <div className="space-y-1">
                  <h3 className="text-[16px] font-bold text-[#202320]">사유를 보내고 있어요</h3>
                  <p className="text-[12.5px] text-[#626961]">잠시만 기다려 주세요.</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {isConfirmAdultTransitionOpen && (
        <div
          className="fixed inset-0 z-70 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setIsConfirmAdultTransitionOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-t-[28px] sm:rounded-[24px] max-w-sm w-full p-6 border border-[#e6e9e5] shadow-2xl space-y-4"
          >
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#f4fbdd] text-[#526b07] text-[11.5px] font-bold">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>만 14세 이상 일반 계정 전환</span>
              </div>
              <h3 className="text-[17px] font-bold text-[#202320]">약관에 동의하고 기능을 열까요?</h3>
              <p className="text-[12.5px] text-[#555c54] leading-relaxed break-keep">
                생년월일을 별도로 입력하거나 저장하지 않고, 아래 확인과 필수 약관 동의로 탐험맵·친구 초대·랭킹·외부 공유가 바로 열려요.
              </p>
            </div>

            <div className="bg-[#fbfbfb] rounded-2xl border border-[#e6e9e5] divide-y divide-[#f4f5f4]">
              {[
                {
                  checked: reconsentAgeConfirmed,
                  onChange: () => setReconsentAgeConfirmed((v) => !v),
                  label: '[필수] 현재 만 14세 이상입니다',
                },
                {
                  checked: reconsentTerms,
                  onChange: () => setReconsentTerms((v) => !v),
                  label: '[필수] 서비스 이용약관 동의',
                },
                {
                  checked: reconsentPrivacy,
                  onChange: () => setReconsentPrivacy((v) => !v),
                  label: '[필수] 개인정보 처리방침 동의',
                },
                {
                  checked: reconsentCommunity,
                  onChange: () => setReconsentCommunity((v) => !v),
                  label: '[필수] 커뮤니티 · 공유 이용 기준 동의',
                },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={item.onChange}
                  className="w-full min-h-[48px] px-3.5 py-3 flex items-center gap-3 text-left cursor-pointer"
                >
                  <span
                    className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 transition-colors ${
                      item.checked ? 'bg-black text-white' : 'border border-[#d2d7d1] bg-white'
                    }`}
                  >
                    {item.checked && <Check className="w-3.5 h-3.5" />}
                  </span>
                  <span className="text-[13px] font-semibold text-[#202320]">{item.label}</span>
                </button>
              ))}
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsConfirmAdultTransitionOpen(false)}
                className="flex-1 h-12 bg-[#f4f5f4] text-[#202320] rounded-xl text-[14px] font-bold cursor-pointer"
              >
                나중에
              </button>
              <button
                type="button"
                disabled={!(reconsentAgeConfirmed && reconsentTerms && reconsentPrivacy && reconsentCommunity)}
                onClick={() => {
                  const today = new Date().toISOString();
                  if (onUpdateAccount) {
                    onUpdateAccount({
                      isUnder14: false,
                      ageGroup: 'adult_or_teen14',
                      ageBand: 'teen14_17',
                      guardianConsentPending: false,
                      termsAcceptedAt: today,
                    });
                  }
                  setIsConfirmAdultTransitionOpen(false);
                  onShowToast('일반 계정(만 14세 이상)으로 전환되었습니다.');
                }}
                className="flex-1 h-12 bg-black disabled:bg-[#d2d7d1] text-white rounded-xl text-[14px] font-bold cursor-pointer transition-colors"
              >
                동의하고 제한 해제
              </button>
            </div>
          </div>
        </div>
      )}

      {legalDocType && (
        <div className="fixed inset-0 z-70 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white rounded-t-[28px] sm:rounded-[24px] max-w-md w-full p-6 border border-[#e6e9e5] shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[17px] font-bold text-[#202320]">
                {legalDocType === 'terms' ? '서비스 이용약관' : '개인정보 처리방침'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalDocType(null)}
                className="w-11 h-11 rounded-full bg-[#f4f5f4] hover:bg-[#e6e9e5] flex items-center justify-center text-[#202320] cursor-pointer"
                aria-label="닫기"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-[13px] text-[#555c54] leading-relaxed max-h-[55vh] overflow-y-auto pr-1">
              {legalDocType === 'terms' ? (
                <>
                  <div>
                    <p className="font-bold text-[#202320] mb-0.5">1. 생태 탐험 및 기록 원칙</p>
                    <p>모아로그는 자연 관찰과 야생 생물 기록을 위한 도감 서비스입니다. 훼손·포획·서식지 교란 없이 안전거리를 지켜 관찰해 주세요.</p>
                  </div>
                  <div>
                    <p className="font-bold text-[#202320] mb-0.5">2. Anthropic AI 기반 생성 정보 및 미성년자 보호</p>
                    <p>생물 판별과 도감 해설은 Anthropic 상업용 API(Claude Haiku)로 제공됩니다. 만 18세 미만 계정은 유해 질문 차단 필터와 야생 안전 수칙이 자동 적용되며, 부적절한 답변은 신고할 수 있습니다.</p>
                  </div>
                  <div>
                    <p className="font-bold text-[#202320] mb-0.5">3. 법정 보호종 위치 보호</p>
                    <p>천연기념물 및 멸종위기종으로 판별된 기록은 서식지 보호를 위해 공유 시 약 2km 단위의 광역 권역으로 자동 비식별 처리됩니다.</p>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <p className="font-bold text-[#202320] mb-0.5">1. Anthropic 상업용 API 데이터 처리 및 비학습 원칙</p>
                    <p>생물 식별·해설·척척박사 응답을 위해 Anthropic(Claude Haiku 상업용 API)에 사진(EXIF 위치 제거)과 관찰 텍스트가 전송되며, Anthropic 기본 정책상 모델 학습에 사용되지 않습니다.</p>
                  </div>
                  <div>
                    <p className="font-bold text-[#202320] mb-0.5">2. 만 14세 미만 보호자 동의 및 비식별 보호</p>
                    <p>만 14세 미만 계정은 법정대리인 동의 후 이용하며 외부 공유·커뮤니티가 제한됩니다. AI 요청 시 위치와 개인 메모는 전송되지 않고 채팅 내 연락처·이메일 입력도 자동 차단됩니다.</p>
                  </div>
                  <div>
                    <p className="font-bold text-[#202320] mb-0.5">3. 연령 확인 방식</p>
                    <p>Google·Apple 로그인은 생년월일/나이 정보를 전달하지 않으므로 가입·로그인 단계에서 직접 연령 확인과 약관 동의를 받습니다.</p>
                  </div>
                  <div className="pt-2">
                    <a
                      href="/privacy"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#526b07] underline underline-offset-2"
                    >
                      개인정보 처리방침 웹페이지(/privacy) 열기
                    </a>
                  </div>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => setLegalDocType(null)}
              className="w-full h-12 bg-black text-white rounded-xl text-[14px] font-bold cursor-pointer"
            >
              확인
            </button>
          </div>
        </div>
      )}

      <DataSourcesModal
        isOpen={isDataSourcesOpen}
        onClose={() => setIsDataSourcesOpen(false)}
      />
    </div>
  );
};

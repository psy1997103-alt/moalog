import React, { useState, useEffect } from 'react';
import {
  X,
  Check,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  Camera,
  Image as ImageIcon,
  MapPin,
  Bell,
  ShieldCheck,
  AlertCircle,
  RotateCcw,
  Pencil,
  BookOpen,
  MessageCircle,
  Disc,
  Download,
  Compass,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { NaturalistPersona, UserAccount } from '../types';
import { NATURALIST_PERSONAS } from '../data/hotspots';
import { PersonaBadgeIcon } from './PersonaBadgeIcon';
import {
  CharacterAvatar,
  CharacterPickerSheet,
  ONBOARDING_SKIN_TONES,
  QUIZ_PLACE_OPTIONS,
  QUIZ_MOMENT_OPTIONS,
  QUIZ_RAIN_OPTIONS,
  renderQuizOptionIcon,
  computeQuizPersonaResult,
} from './OnboardingCharacterPicker';
import yellowCosmosPhoto from '../assets/specimens/unsplash_4ByFHyNdoD4.png';
import monarchButterflyPhoto from '../assets/specimens/unsplash_Ja_FIdTNJaQ.png';
import { KINGFISHER_PHOTO } from '../data/specimenImages';
import { applyStickerBorder, loadImage } from '../utils/cutoutProcessor';
import { BASE_FREE_SLOTS, isValidReferralCodeFormat, normalizeReferralCode } from '../utils/referralEvent';

export type OnboardingFlowStep =
  | 'splash'
  | 'preview' // A-02 시작 화면 (3장 수집 카드 팬)
  | 'demo_camera' // A-02c 샘플 카메라 체험 (미니멀 셔터 + 스캔)
  | 'demo_reveal' // 4a 이름 알려주기 (노랑코스모스 포착)
  | 'demo_card' // 4b 첫 도감 카드/스티커 완성 미리보기
  | 'terms_age' // A-09 서비스 이용 동의 + 연령 확인
  | 'nickname' // A-04 닉네임 + 캐릭터 입력
  | 'quiz_place' // A-18 유형 질문 1
  | 'quiz_moment' // A-19 유형 질문 2
  | 'quiz_rain' // A-20 유형 질문 3
  | 'quiz_result' // A-21 유형 결과
  | 'persona' // A-07 탐험가 유형 직접 고르기 (9종)
  | 'permissions' // A-08 권한 안내
  | 'complete' // A-12 시작 완료
  | 'paywall'; // A-22 요금제 (만 14세 이상)

export interface OnboardingCompletePayload {
  selectedPersona?: NaturalistPersona;
  targetTab?: 'archive' | 'lens';
  preferredLocations?: string[];
  visitFrequency?: string;
  purposes?: string[];
  account?: UserAccount;
  isNewSignup?: boolean;
  appliedReferralCode?: string;
  selectedPlan?: 'yearly' | 'monthly' | 'lifetime';
}

export interface OnboardingModalProps {
  onComplete: (payload?: OnboardingCompletePayload) => void;
  onLoginSuccess: (account: UserAccount, options?: { isNewSignup?: boolean }) => void;
  userAccount?: UserAccount;
  initialPersona?: NaturalistPersona;
  initialStep?: OnboardingFlowStep;
  initialReferralCode?: string;
}

type AuthSheetMode =
  | null
  | 'login' // A-03 기존 계정 로그인
  | 'signup_select' // A-03s 신규 가입 계정 선택
  | 'loading' // A-03d 연결 중
  | 'error' // A-03b 로그인 실패
  | 'already_registered' // A-03c 이미 가입한 계정
  | 'expired'; // A-03e 세션 만료

const FORBIDDEN_NICKNAMES = new Set([
  '운영자',
  '관리자',
  '어드민',
  'admin',
  'moalog',
  '모아로그',
]);

const DUPLICATE_NICKNAMES = new Set([
  '달빛산책',
  '하천지기',
  '모아탐험가',
]);

interface DemoSpecimenSample {
  id: 'cosmos' | 'kingfisher' | 'butterfly';
  shortLabel: string;
  badgeLabel: string;
  badgeAccent: string;
  koreanName: string;
  scientificName: string;
  location: string;
  cardNumber: string;
  fact: string;
  imageSrc: string;
  imagePos: string;
  gradId: string;
}

const DEMO_SPECIMEN_SAMPLES: DemoSpecimenSample[] = [
  {
    id: 'cosmos',
    shortLabel: '노랑코스모스',
    badgeLabel: 'Plant · No.001',
    badgeAccent: '#90DB3F',
    koreanName: '노랑코스모스',
    scientificName: 'Cosmos sulphureus',
    location: '서울 양재천 둔치',
    cardNumber: 'No.001',
    fact: '여름부터 서리가 내릴 때까지 주황빛 꽃을 피우며 나비와 꿀벌을 불러 모아요.',
    imageSrc: yellowCosmosPhoto,
    imagePos: 'object-[50%_78%]',
    gradId: 'onbHexCenter',
  },
  {
    id: 'kingfisher',
    shortLabel: '물총새',
    badgeLabel: 'Bird · No.002',
    badgeAccent: '#7BC0F8',
    koreanName: '물총새',
    scientificName: 'Alcedo atthis',
    location: '서울 양재천 둔치',
    cardNumber: 'No.002',
    fact: '물가 가지에서 기다리다 1초 만에 물속으로 뛰어들어 작은 물고기를 낚아채요.',
    imageSrc: KINGFISHER_PHOTO,
    imagePos: 'object-center',
    gradId: 'onbHexLeft',
  },
  {
    id: 'butterfly',
    shortLabel: '제주왕나비',
    badgeLabel: 'Insect · No.008',
    badgeAccent: '#F3C75E',
    koreanName: '제주왕나비',
    scientificName: 'Danaus plexippus',
    location: '제주 곶자왈',
    cardNumber: 'No.008',
    fact: '선명한 주황 날개맥을 지녔고 계절을 따라 먼 바다를 건너 이동하기도 해요.',
    imageSrc: monarchButterflyPhoto,
    imagePos: 'object-center',
    gradId: 'onbHexRight',
  },
];

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  onComplete,
  onLoginSuccess,
  userAccount,
  initialPersona,
  initialStep = 'splash',
  initialReferralCode = '',
}) => {
  const [step, setStep] = useState<OnboardingFlowStep>(initialStep);
  const [enteredViaDemo, setEnteredViaDemo] = useState(false);
  const [skippedDemo, setSkippedDemo] = useState(false);
  const [revealManualPause, setRevealManualPause] = useState(false);
  const [activePreviewSampleId, setActivePreviewSampleId] = useState<'cosmos' | 'kingfisher' | 'butterfly'>('cosmos');
  const [demoSampleId, setDemoSampleId] = useState<'cosmos' | 'kingfisher' | 'butterfly'>('cosmos');

  // Demo camera & real die-cut cosmos sticker cache (4b)
  const [isDemoScanning, setIsDemoScanning] = useState(false);
  const [cosmosStickerUrl, setCosmosStickerUrl] = useState<string | null>(null);

  // Auth sheet state (A-03 / A-03s / A-03b / A-03c / A-03d / A-03e)
  const [authSheetMode, setAuthSheetMode] = useState<AuthSheetMode>(null);
  const [authLoadingText, setAuthLoadingText] = useState('로그인하고 있어요');
  const [pendingAccount, setPendingAccount] = useState<UserAccount | null>(null);
  const [lastTriedProvider, setLastTriedProvider] = useState<'google' | 'apple'>('google');

  // Terms & Age Band (A-09 / A-09b / A-10 / A-11)
  const [signupAgeGroup, setSignupAgeGroup] = useState<'adult_or_teen14' | 'under14' | null>(null);
  const [signupAgeBand, setSignupAgeBand] = useState<'adult18' | 'under14' | null>(null);
  const [agreeAll, setAgreeAll] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [agreePrivacy, setAgreePrivacy] = useState(false);
  const [agreeLocation, setAgreeLocation] = useState(false);
  const [agreeMarketing, setAgreeMarketing] = useState(false);
  const [legalModal, setLegalModal] = useState<'terms' | 'privacy' | null>(null);
  const [guardianAgreed, setGuardianAgreed] = useState(false);

  // Character, Nickname & Quiz (A-04 ~ A-22)
  const [characterId, setCharacterId] = useState(0);
  const [skinTone, setSkinTone] = useState<string>(ONBOARDING_SKIN_TONES[0]);
  const [isCharacterSheetOpen, setIsCharacterSheetOpen] = useState(false);
  const [nickname, setNickname] = useState('');
  const [nicknameError, setNicknameError] = useState('');
  const [referralInput, setReferralInput] = useState(initialReferralCode);
  const [referralError, setReferralError] = useState('');
  const [quizPlaceId, setQuizPlaceId] = useState('');
  const [quizMomentId, setQuizMomentId] = useState('');
  const [quizRainId, setQuizRainId] = useState('');
  const [quizReason, setQuizReason] = useState('');
  const [cameFromManualPersona, setCameFromManualPersona] = useState(false);
  const [selectedLocations, setSelectedLocations] = useState<string[]>([]);
  const [selectedPersona, setSelectedPersona] = useState<NaturalistPersona | null>(
    initialPersona && initialStep !== 'splash' ? null : null
  );
  const [selectedPlan, setSelectedPlan] = useState<'yearly' | 'monthly' | 'lifetime'>('yearly');

  // Splash auto-advance (A-01)
  useEffect(() => {
    if (step !== 'splash') return;
    const timer = setTimeout(() => {
      if (userAccount?.isLoggedIn) {
        onComplete({ selectedPersona: initialPersona || 'general', targetTab: 'archive' });
      } else {
        setStep('preview');
      }
    }, 1250);
    return () => clearTimeout(timer);
  }, [step, userAccount, initialPersona, onComplete]);

  // Pre-build the real die-cut white-bordered sticker from bundled yellowCosmosPhoto
  useEffect(() => {
    if (cosmosStickerUrl) return;
    let cancelled = false;

    const buildCosmosSticker = async () => {
      try {
        const img = await loadImage(yellowCosmosPhoto, '노랑코스모스');
        if (cancelled) return;

        const size = 440;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;

        const scale = Math.max(size / (img.naturalWidth || size), size / (img.naturalHeight || size));
        const drawW = (img.naturalWidth || size) * scale;
        const drawH = (img.naturalHeight || size) * scale;
        const offsetX = (size - drawW) * 0.5;
        const offsetY = (size - drawH) * 0.78;
        ctx.drawImage(img, offsetX, offsetY, drawW, drawH);

        const imgData = ctx.getImageData(0, 0, size, size);
        const data = imgData.data;
        const mask = new Uint8Array(size * size);

        // Identify vivid orange/golden petals + central stamens and slender green stem
        for (let y = 0; y < size; y++) {
          const ny = y / size;
          const stemCenterX =
            ny < 0.72
              ? 0.625 * size
              : 0.625 * size - ((ny - 0.72) / 0.28) * (0.145 * size);

          for (let x = 0; x < size; x++) {
            const nx = x / size;
            const pos = y * size + x;
            const idx = pos * 4;
            const r = data[idx];
            const g = data[idx + 1];
            const b = data[idx + 2];

            const inBlossomZone = nx >= 0.2 && nx <= 0.76 && ny >= 0.17 && ny <= 0.74;
            const isOrangePetal = inBlossomZone && r >= 92 && r - b >= 52 && r >= g * 0.84;

            const inCenterZone = nx >= 0.34 && nx <= 0.62 && ny >= 0.28 && ny <= 0.58;
            const isStamenDetail = inCenterZone && r >= 55 && r - b >= 22;

            const inStemCorridor = ny >= 0.53 && ny <= 0.99 && Math.abs(x - stemCenterX) <= 0.065 * size;
            const isLimeStem =
              inStemCorridor && g >= 115 && g - b >= 40 && g >= r * 0.86 && r >= 65;

            if (isOrangePetal || isStamenDetail || isLimeStem) {
              mask[pos] = 1;
            }
          }
        }

        // Keep single connected component starting from blossom seed so bokeh spots disappear
        const visited = new Uint8Array(size * size);
        const connected = new Uint8Array(size * size);
        const queue: number[] = [];

        const seedYStart = Math.floor(0.32 * size);
        const seedYEnd = Math.floor(0.56 * size);
        const seedXStart = Math.floor(0.34 * size);
        const seedXEnd = Math.floor(0.62 * size);
        for (let sy = seedYStart; sy <= seedYEnd; sy++) {
          for (let sx = seedXStart; sx <= seedXEnd; sx++) {
            const p = sy * size + sx;
            if (mask[p] && !visited[p]) {
              visited[p] = 1;
              connected[p] = 1;
              queue.push(p);
            }
          }
        }

        let head = 0;
        while (head < queue.length) {
          const p = queue[head++];
          const px = p % size;
          const py = Math.floor(p / size);
          for (let dy = -2; dy <= 2; dy++) {
            const ny = py + dy;
            if (ny < 0 || ny >= size) continue;
            for (let dx = -2; dx <= 2; dx++) {
              const nx = px + dx;
              if (nx < 0 || nx >= size) continue;
              const np = ny * size + nx;
              if (mask[np] && !visited[np]) {
                visited[np] = 1;
                connected[np] = 1;
                queue.push(np);
              }
            }
          }
        }

        // Clean 1px interior fill (morphological close on small speckles)
        const filled = new Uint8Array(connected);
        for (let y = 2; y < size - 2; y++) {
          for (let x = 2; x < size - 2; x++) {
            const p = y * size + x;
            if (!connected[p]) {
              let hits = 0;
              if (connected[p - 2]) hits++;
              if (connected[p + 2]) hits++;
              if (connected[p - size * 2]) hits++;
              if (connected[p + size * 2]) hits++;
              if (hits >= 3) filled[p] = 1;
            }
          }
        }

        // Apply alpha & tight bounding crop
        let minX = size;
        let minY = size;
        let maxX = 0;
        let maxY = 0;
        for (let y = 0; y < size; y++) {
          for (let x = 0; x < size; x++) {
            const p = y * size + x;
            const idx = p * 4;
            if (!filled[p]) {
              data[idx + 3] = 0;
            } else {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
              const isEdge =
                x === 0 ||
                x === size - 1 ||
                y === 0 ||
                y === size - 1 ||
                !filled[p - 1] ||
                !filled[p + 1] ||
                !filled[p - size] ||
                !filled[p + size];
              if (isEdge) {
                data[idx + 3] = 200;
              }
            }
          }
        }

        if (maxX <= minX || maxY <= minY) return;
        ctx.putImageData(imgData, 0, 0);

        const pad = 12;
        const cropW = maxX - minX + 1;
        const cropH = maxY - minY + 1;
        const trimmed = document.createElement('canvas');
        trimmed.width = cropW + pad * 2;
        trimmed.height = cropH + pad * 2;
        const tCtx = trimmed.getContext('2d');
        if (!tCtx) return;
        tCtx.drawImage(canvas, minX, minY, cropW, cropH, pad, pad, cropW, cropH);

        const stickerCanvas = applyStickerBorder(trimmed, 8, '#ffffff', true);
        if (!cancelled) {
          setCosmosStickerUrl(stickerCanvas.toDataURL('image/png'));
        }
      } catch {
        // Keep clean fallback preview if canvas fails
      }
    };

    buildCosmosSticker();
    return () => {
      cancelled = true;
    };
  }, [cosmosStickerUrl]);

  // Auto-advance 4a (demo_reveal) -> 4b (demo_card) smoothly unless paused by back navigation
  useEffect(() => {
    if (step !== 'demo_reveal' || revealManualPause) return;
    const timer = setTimeout(() => {
      setStep('demo_card');
    }, 1250);
    return () => clearTimeout(timer);
  }, [step, revealManualPause]);

  // Keep agreeAll synced when individual items toggle
  useEffect(() => {
    const isU14 = signupAgeBand === 'under14';
    setAgreeAll(
      isU14
        ? agreeTerms && agreePrivacy && agreeLocation && guardianAgreed
        : agreeTerms && agreePrivacy && agreeLocation && agreeMarketing
    );
  }, [agreeTerms, agreePrivacy, agreeLocation, agreeMarketing, guardianAgreed, signupAgeBand]);

  // Clear marketing consent automatically if ageBand is under14
  useEffect(() => {
    if (signupAgeBand === 'under14' || signupAgeGroup === 'under14') {
      setAgreeMarketing(false);
    } else {
      setGuardianAgreed(false);
    }
  }, [signupAgeBand, signupAgeGroup]);

  const handleToggleAgreeAll = () => {
    const next = !agreeAll;
    setAgreeAll(next);
    setAgreeTerms(next);
    setAgreePrivacy(next);
    setAgreeLocation(next);
    if (signupAgeBand === 'under14') {
      setGuardianAgreed(next);
      setAgreeMarketing(false);
    } else {
      setAgreeMarketing(next);
    }
  };

  // Demo camera shutter -> inline lime laser scan (3) -> 4a reveal
  const handleDemoShutter = () => {
    if (isDemoScanning) return;
    setIsDemoScanning(true);
    setTimeout(() => {
      setIsDemoScanning(false);
      setRevealManualPause(false);
      setStep('demo_reveal');
    }, 1200);
  };

  const handleSkipDemoToSignup = () => {
    setIsDemoScanning(false);
    setSkippedDemo(true);
    setStep('terms_age');
  };

  // Social Auth handler for both A-03 (existing login) & A-03s (new signup)
  const handleSelectAuthProvider = (
    provider: 'google' | 'apple',
    context: 'login' | 'signup_select'
  ) => {
    setLastTriedProvider(provider);
    setAuthLoadingText(context === 'login' ? '로그인하고 있어요' : '계정을 연결하고 있어요');
    setAuthSheetMode('loading');

    setTimeout(() => {
      const email =
        provider === 'google' ? 'explorer@gmail.com' : 'explorer@icloud.com';
      const isUnder14 = signupAgeGroup === 'under14';
      const resolvedBand = signupAgeBand || (isUnder14 ? 'under14' : 'adult18');
      const isMinor = isUnder14 || resolvedBand === 'under14';

      if (context === 'login') {
        const returningAccount: UserAccount = {
          isLoggedIn: true,
          id: `${provider}_returning`,
          email,
          name: provider === 'google' ? '자연 관찰자' : 'Apple 탐험가',
          nickname: '자연관찰자',
          provider,
          connectedAt: new Date().toLocaleDateString('ko-KR'),
          ageGroup: 'adult_or_teen14',
          ageBand: 'adult18',
          isUnder14: false,
          isMinor: false,
        };
        setAuthSheetMode(null);
        onLoginSuccess(returningAccount, { isNewSignup: false });
        onComplete({
          account: returningAccount,
          targetTab: 'archive',
          isNewSignup: false,
        });
        return;
      }

      // New signup account creation (A-03s -> A-03d)
      const createdAccount: UserAccount = {
        isLoggedIn: true,
        id: `${provider}_${Date.now()}`,
        email,
        name: isUnder14 ? '어린이 탐험가' : '새 탐험가',
        provider,
        connectedAt: new Date().toLocaleDateString('ko-KR'),
        ageGroup: isUnder14 ? 'under14' : 'adult_or_teen14',
        ageBand: resolvedBand,
        isUnder14,
        isMinor,
        termsAcceptedAt: new Date().toISOString(),
        minorAiPolicyVersion: 'anthropic-minor-2026',
        avatarId: characterId,
        avatarSkinTone: skinTone,
        guardianConsentPending: false,
        guardianConsent: isUnder14
          ? {
              guardianName: '보호자 동의 확인',
              guardianEmail: '',
              consentedAt: new Date().toLocaleDateString('ko-KR'),
            }
          : undefined,
      };

      setPendingAccount(createdAccount);
      setAuthSheetMode(null);
      setStep('nickname');
    }, 650);
  };

  // A-09 CTA click -> direct auth
  const handleTermsContinue = () => {
    if (!signupAgeBand || !agreeTerms || !agreePrivacy) return;
    const isUnder14 = signupAgeBand === 'under14';
    if (isUnder14 && !guardianAgreed) return;
    setSignupAgeGroup(isUnder14 ? 'under14' : 'adult_or_teen14');
    if (isUnder14) {
      setAgreeMarketing(false);
    }
    setAuthSheetMode('signup_select');
  };

  // A-04 nickname validation & submit (mandatory, no skip)
  const validateNickname = (value: string): string => {
    const trimmed = value.trim();
    if (!trimmed) return '닉네임을 입력해 주세요';
    if (trimmed.length < 2) return '2자 이상 입력해 주세요';
    if (trimmed.length > 12) return '12자 이하로 입력해 주세요';
    if (!/^[가-힣a-zA-Z0-9_]+$/.test(trimmed)) {
      return '한글, 영문, 숫자, 밑줄(_)만 사용할 수 있어요';
    }
    const lower = trimmed.toLowerCase();
    if (FORBIDDEN_NICKNAMES.has(lower)) {
      return '사용할 수 없는 닉네임이에요 · 다른 이름을 입력해 주세요';
    }
    if (DUPLICATE_NICKNAMES.has(lower)) {
      return '이미 사용 중인 닉네임이에요';
    }
    return '';
  };

  const handleNicknameSubmit = () => {
    const err = validateNickname(nickname);
    if (err) {
      setNicknameError(err);
      return;
    }
    const trimmedRef = referralInput.trim();
    if (trimmedRef && signupAgeGroup !== 'under14' && !isValidReferralCodeFormat(trimmedRef)) {
      setReferralError('초대 코드 형식을 확인해 주세요 (예: MOA-AB12)');
      return;
    }
    const cleanNick = nickname.trim();
    setNicknameError('');
    setReferralError('');
    setPendingAccount((prev) =>
      prev
        ? {
            ...prev,
            name: cleanNick,
            nickname: cleanNick,
            avatarId: characterId,
            avatarSkinTone: skinTone,
            nicknameUpdatedAt: new Date().toISOString(),
          }
        : {
            isLoggedIn: true,
            email: 'explorer@gmail.com',
            name: cleanNick,
            nickname: cleanNick,
            avatarId: characterId,
            avatarSkinTone: skinTone,
            nicknameUpdatedAt: new Date().toISOString(),
            provider: lastTriedProvider,
            ageGroup: signupAgeGroup || 'adult_or_teen14',
            ageBand: signupAgeBand || (signupAgeGroup === 'under14' ? 'under14' : 'adult18'),
            isUnder14: signupAgeGroup === 'under14',
            isMinor: signupAgeBand === 'under14' || signupAgeGroup === 'under14',
            termsAcceptedAt: new Date().toISOString(),
            minorAiPolicyVersion: 'anthropic-minor-2026',
          }
    );
    setStep('quiz_place');
  };

  // A-12 / A-22 final entry
  const handleFinishOnboarding = (
    targetTab: 'archive' | 'lens',
    chosenPlan?: 'yearly' | 'monthly' | 'lifetime'
  ) => {
    const chosenPersona: NaturalistPersona = selectedPersona || 'general';
    const cleanNick = nickname.trim() || pendingAccount?.nickname || '탐험가';
    const normalizedRef =
      signupAgeGroup !== 'under14' && referralInput.trim() && isValidReferralCodeFormat(referralInput.trim())
        ? normalizeReferralCode(referralInput.trim())
        : undefined;
    const finalAccount: UserAccount = pendingAccount
      ? {
          ...pendingAccount,
          name: cleanNick,
          nickname: cleanNick,
          avatarId: characterId,
          avatarSkinTone: skinTone,
          guardianConsentPending: false,
        }
      : {
          isLoggedIn: true,
          email: 'explorer@gmail.com',
          name: cleanNick,
          nickname: cleanNick,
          avatarId: characterId,
          avatarSkinTone: skinTone,
          provider: lastTriedProvider,
          connectedAt: new Date().toLocaleDateString('ko-KR'),
          ageGroup: signupAgeGroup || 'adult_or_teen14',
          ageBand: signupAgeBand || (signupAgeGroup === 'under14' ? 'under14' : 'adult18'),
          isUnder14: signupAgeGroup === 'under14',
          isMinor: signupAgeBand === 'under14' || signupAgeGroup === 'under14',
          termsAcceptedAt: new Date().toISOString(),
          minorAiPolicyVersion: 'anthropic-minor-2026',
          guardianConsentPending: false,
        };

    onLoginSuccess(finalAccount, { isNewSignup: true });
    onComplete({
      selectedPersona: chosenPersona,
      targetTab,
      preferredLocations: selectedLocations,
      account: finalAccount,
      isNewSignup: true,
      appliedReferralCode: normalizedRef,
      selectedPlan: signupAgeGroup === 'under14' ? undefined : chosenPlan,
    });
  };

  const activePersonaProfile = NATURALIST_PERSONAS[selectedPersona || 'general'];

  const renderProgressHeader = (stepIndex: number, onBack: () => void, totalSteps = 7) => (
    <div className="shrink-0 bg-[#fbfbfb]">
      <div className="px-4 pt-3 pb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="w-10 h-10 -ml-2 rounded-full text-[#202320] hover:bg-[#f4f5f4] flex items-center justify-center cursor-pointer transition-colors"
          aria-label="뒤로"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="w-10" />
      </div>
      <div className="w-full h-[2px] bg-[#e6e9e5]">
        <div
          className="h-full bg-black transition-all duration-300"
          style={{ width: `${Math.min(100, Math.round((stepIndex / totalSteps) * 100))}%` }}
        />
      </div>
    </div>
  );

  // Hexagonal metallic S badge rendered on collectible card footer
  const renderHexSBadge = (gradId: string, sizeClass = 'w-8 h-9') => (
    <svg viewBox="0 0 36 40" className={`${sizeClass} shrink-0 drop-shadow-[0_2px_4px_rgba(0,0,0,0.35)]`} fill="none">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="36" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#8FD0FF" />
          <stop offset="48%" stopColor="#3B93E8" />
          <stop offset="100%" stopColor="#1D67BA" />
        </linearGradient>
      </defs>
      <path
        d="M18 1.5L33 10.2V29.8L18 38.5L3 29.8V10.2L18 1.5Z"
        fill={`url(#${gradId})`}
        stroke="#E4F1FF"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M18 5.2L29.5 11.9V28.1L18 34.8L6.5 28.1V11.9L18 5.2Z"
        stroke="white"
        strokeOpacity="0.35"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <text
        x="18"
        y="25.5"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="16"
        fontWeight="800"
        fontFamily="system-ui, -apple-system, sans-serif"
      >
        S
      </text>
    </svg>
  );

  const activePreviewSample =
    DEMO_SPECIMEN_SAMPLES.find((s) => s.id === activePreviewSampleId) || DEMO_SPECIMEN_SAMPLES[0];
  const activeDemoSample =
    DEMO_SPECIMEN_SAMPLES.find((s) => s.id === demoSampleId) || DEMO_SPECIMEN_SAMPLES[0];

  // Reusable collectible dex card for the 3-card fan showcase in A-02
  const renderCollectibleCard = (params: {
    gradId: string;
    badgeLabel: string;
    badgeAccent: string;
    imageSrc: string;
    imagePos?: string;
    koreanName: string;
    scientificName: string;
    location: string;
    featured?: boolean;
  }) => (
    <div
      className={`rounded-[20px] p-[3px] bg-gradient-to-b from-[#e4eae2] via-[#a7afa6] to-[#5e635e] transition-all duration-300 ${
        params.featured
          ? 'w-[192px] shadow-[0_24px_48px_rgba(20,24,20,0.24)]'
          : 'w-[162px] shadow-[0_14px_30px_rgba(20,24,20,0.16)]'
      }`}
    >
      <div className="relative rounded-[17px] bg-[#2a2d2b] overflow-hidden border border-white/15">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/12 via-transparent to-transparent z-10" />
        <div className={params.featured ? 'p-[7px] pb-0' : 'p-[6px] pb-0'}>
          <div className="relative aspect-square rounded-[11px] overflow-hidden bg-[#1e211e]">
            <img
              src={params.imageSrc}
              alt={params.koreanName}
              referrerPolicy="no-referrer"
              className={`w-full h-full object-cover ${params.imagePos || 'object-center'}`}
            />
            <div className="absolute top-0 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-b-[10px] bg-[#2a2d2b]/95 border-x border-b border-white/10 shadow-2xs whitespace-nowrap">
              <span
                className="text-[10.5px] font-bold tracking-tight"
                style={{ color: params.badgeAccent }}
              >
                {params.badgeLabel}
              </span>
            </div>
          </div>
        </div>

        <div
          className={`flex items-end justify-between gap-2 text-left ${
            params.featured ? 'px-3 pt-2.5 pb-3' : 'px-2.5 pt-2 pb-2.5'
          }`}
        >
          <div className="min-w-0">
            <p
              className={`font-bold text-white tracking-[-0.02em] truncate leading-tight ${
                params.featured ? 'text-[16px]' : 'text-[13.5px]'
              }`}
            >
              {params.koreanName}
            </p>
            <p
              className={`font-medium italic text-[#b8bfb7] truncate leading-tight mt-0.5 ${
                params.featured ? 'text-[10.5px]' : 'text-[9px]'
              }`}
            >
              {params.scientificName}
            </p>
            <p
              className={`font-medium text-[#8d958c] truncate leading-tight mt-1 ${
                params.featured ? 'text-[9.5px]' : 'text-[8.5px]'
              }`}
            >
              {params.location}
            </p>
          </div>
          {renderHexSBadge(params.gradId, params.featured ? 'w-7 h-8' : 'w-6 h-7')}
        </div>
      </div>
    </div>
  );

  // 4-segment progress indicator bar used in Demo Steps 2, 3, 4a, 4b
  const renderDemoSegmentBar = (filledSegments: number, dark: boolean) => (
    <div className="flex-1 max-w-[200px] mx-auto flex items-center gap-1.5">
      {[1, 2, 3, 4].map((idx) => (
        <span
          key={idx}
          className={`h-[3px] flex-1 rounded-full transition-colors duration-300 ${
            idx <= filledSegments
              ? dark
                ? 'bg-white'
                : 'bg-[#202320]'
              : dark
              ? 'bg-white/25'
              : 'bg-[#e3e6e2]'
          }`}
        />
      ))}
    </div>
  );

  return (
    <div
      id="onboarding-flow-container"
      className="fixed inset-0 z-50 bg-[#fbfbfb] text-[#202320] flex flex-col overflow-hidden select-none"
    >
      <AnimatePresence mode="wait">
        {/* ================= A-01: 스플래시 ================= */}
        {step === 'splash' && (
          <motion.div
            key="a01-splash"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              if (!userAccount?.isLoggedIn) setStep('preview');
            }}
            className="relative w-full h-full flex flex-col items-center justify-between px-6 py-12 cursor-pointer bg-[#fbfbfb] overflow-hidden"
          >
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(181,242,73,0.18),transparent_62%)]" />
            <div />
            <div className="relative flex flex-col items-center space-y-5 text-center">
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.45, ease: 'easeOut' }}
                className="relative w-24 h-24 rounded-[28px] bg-[#202320] border border-[#2f352e] flex items-center justify-center shadow-[0_18px_40px_rgba(32,35,32,0.16)]"
              >
                <svg viewBox="0 0 64 64" className="w-14 h-14" fill="none">
                  <circle cx="32" cy="32" r="21" stroke="#b5f249" strokeWidth="2.2" strokeDasharray="4 4" />
                  <path
                    d="M20 40C20 26 29 19 42 20C43 33 35 42 20 40Z"
                    fill="#b5f249"
                  />
                  <path
                    d="M21 39C26 34 32 28 38 23"
                    stroke="#202320"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                  <circle cx="44" cy="44" r="4" fill="#ffffff" />
                </svg>
              </motion.div>
              <div className="space-y-1.5">
                <h1 className="text-[34px] font-bold text-[#202320] tracking-[-0.03em]">Moalog</h1>
                <p className="text-[14.5px] font-medium text-[#626961]">
                  길 위의 모든 생명이 나만의 도감이 돼요
                </p>
              </div>
            </div>
            <div className="relative w-32 h-1 rounded-full bg-[#e6e9e5] overflow-hidden">
              <motion.div
                className="h-full bg-[#202320]"
                initial={{ width: 0 }}
                animate={{ width: '100%' }}
                transition={{ duration: 1.2, ease: 'easeInOut' }}
              />
            </div>
          </motion.div>
        )}

        {/* ================= 1 · A-02: 시작 화면 (3장 수집 카드 팬 — 터치해 살펴보기) ================= */}
        {step === 'preview' && (
          <motion.div
            key="a02-start"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="relative w-full h-full max-w-md mx-auto flex flex-col justify-between px-5 pt-6 pb-8 overflow-y-auto bg-[#fbfbfb]"
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-[360px] bg-[radial-gradient(circle_at_50%_38%,rgba(181,242,73,0.16),transparent_68%)]" />

            {/* Interactive Fanned 3-card showcase */}
            <div className="relative my-auto pt-3 pb-2 flex flex-col items-center">
              <div className="relative flex items-center justify-center min-h-[296px] w-full">
                {/* Subtle soft floor glow */}
                <div className="absolute bottom-3 w-[250px] h-10 rounded-full bg-[#cdd6ca]/70 blur-xl pointer-events-none" />

                {/* Left Card: Bird No.002 물총새 */}
                <motion.button
                  type="button"
                  onClick={() => setActivePreviewSampleId('kingfisher')}
                  initial={{ opacity: 0, x: -24, rotate: 0 }}
                  animate={{
                    opacity: 1,
                    x: activePreviewSampleId === 'kingfisher' ? 0 : activePreviewSampleId === 'butterfly' ? -92 : -84,
                    y: activePreviewSampleId === 'kingfisher' ? -6 : 6,
                    scale: activePreviewSampleId === 'kingfisher' ? 1.04 : 0.94,
                    rotate: activePreviewSampleId === 'kingfisher' ? 0 : -4,
                  }}
                  transition={{ type: 'spring', stiffness: 280, damping: 24 }}
                  className={`absolute origin-bottom cursor-pointer focus:outline-none ${
                    activePreviewSampleId === 'kingfisher' ? 'z-30' : 'z-10'
                  }`}
                  aria-label="물총새 도감 카드 미리보기"
                >
                  {renderCollectibleCard({
                    gradId: 'onbHexLeft',
                    badgeLabel: 'Bird · No.002',
                    badgeAccent: '#7BC0F8',
                    imageSrc: KINGFISHER_PHOTO,
                    koreanName: '물총새',
                    scientificName: 'Alcedo atthis',
                    location: '서울 양재천 둔치',
                    featured: activePreviewSampleId === 'kingfisher',
                  })}
                </motion.button>

                {/* Right Card: Insect No.008 제주왕나비 */}
                <motion.button
                  type="button"
                  onClick={() => setActivePreviewSampleId('butterfly')}
                  initial={{ opacity: 0, x: 24, rotate: 0 }}
                  animate={{
                    opacity: 1,
                    x: activePreviewSampleId === 'butterfly' ? 0 : activePreviewSampleId === 'kingfisher' ? 92 : 84,
                    y: activePreviewSampleId === 'butterfly' ? -6 : 6,
                    scale: activePreviewSampleId === 'butterfly' ? 1.04 : 0.94,
                    rotate: activePreviewSampleId === 'butterfly' ? 0 : 4,
                  }}
                  transition={{ type: 'spring', stiffness: 280, damping: 24 }}
                  className={`absolute origin-bottom cursor-pointer focus:outline-none ${
                    activePreviewSampleId === 'butterfly' ? 'z-30' : 'z-10'
                  }`}
                  aria-label="제주왕나비 도감 카드 미리보기"
                >
                  {renderCollectibleCard({
                    gradId: 'onbHexRight',
                    badgeLabel: 'Insect · No.008',
                    badgeAccent: '#F3C75E',
                    imageSrc: monarchButterflyPhoto,
                    koreanName: '제주왕나비',
                    scientificName: 'Danaus plexippus',
                    location: '제주 곶자왈',
                    featured: activePreviewSampleId === 'butterfly',
                  })}
                </motion.button>

                {/* Center Card: Plant No.001 노랑코스모스 */}
                <motion.button
                  type="button"
                  onClick={() => setActivePreviewSampleId('cosmos')}
                  initial={{ opacity: 0, y: 12, scale: 0.96 }}
                  animate={{
                    opacity: 1,
                    x: activePreviewSampleId === 'cosmos' ? 0 : activePreviewSampleId === 'kingfisher' ? 84 : -84,
                    y: activePreviewSampleId === 'cosmos' ? -6 : 6,
                    scale: activePreviewSampleId === 'cosmos' ? 1.04 : 0.94,
                    rotate: activePreviewSampleId === 'cosmos' ? 0 : activePreviewSampleId === 'kingfisher' ? 4 : -4,
                  }}
                  transition={{ type: 'spring', stiffness: 280, damping: 24 }}
                  className={`relative origin-bottom cursor-pointer focus:outline-none ${
                    activePreviewSampleId === 'cosmos' ? 'z-30' : 'z-20'
                  }`}
                  aria-label="노랑코스모스 도감 카드 미리보기"
                >
                  {renderCollectibleCard({
                    gradId: 'onbHexCenter',
                    badgeLabel: 'Plant · No.001',
                    badgeAccent: '#90DB3F',
                    imageSrc: yellowCosmosPhoto,
                    imagePos: 'object-[50%_78%]',
                    koreanName: '노랑코스모스',
                    scientificName: 'Cosmos sulphureus',
                    location: '서울 양재천 둔치',
                    featured: activePreviewSampleId === 'cosmos',
                  })}
                </motion.button>
              </div>

              {/* Interactive Card Curiosity Peek */}
              <AnimatePresence mode="wait">
                <motion.div
                  key={activePreviewSample.id}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18 }}
                  className="mt-2 max-w-[300px] text-center px-2"
                >
                  <p className="text-[11.5px] font-semibold text-[#6d8911]">
                    {activePreviewSample.koreanName} · 카드를 눌러 다른 종도 살펴보세요
                  </p>
                  <p className="text-[12.5px] text-[#555c54] mt-0.5 leading-snug">
                    {activePreviewSample.fact}
                  </p>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Bottom Copy + Primary Experience CTA + Login Link */}
            <div className="relative space-y-5 pt-2 text-center">
              <div className="space-y-1.5">
                <p className="text-[12.5px] font-bold text-[#6d8911] tracking-[-0.01em]">
                  {BASE_FREE_SLOTS}칸까지 무료 · 나만의 자연 수집
                </p>
                <h2 className="text-[27px] font-bold text-[#202320] tracking-[-0.025em] leading-[1.22]">
                  찍으면 도감 카드가 돼요
                </h2>
                <p className="text-[13.5px] text-[#626961] leading-[1.5]">
                  이름부터 생태 이야기·소리·촬영 팁까지 한 번에 열려요
                </p>
              </div>

              <div className="space-y-3">
                <button
                  type="button"
                  id="btn-onboarding-start"
                  onClick={() => {
                    setEnteredViaDemo(true);
                    setSkippedDemo(false);
                    setDemoSampleId(activePreviewSampleId);
                    setStep('demo_camera');
                  }}
                  className="w-full h-14 bg-[#202320] hover:bg-black text-white rounded-xl text-[15px] font-bold transition-all active:scale-[0.99] cursor-pointer shadow-[0_8px_20px_rgba(32,35,32,0.16)] flex items-center justify-center gap-2"
                >
                  <Camera className="w-4 h-4 text-[#b5f249]" />
                  <span>바로 찍어 체험해 보기</span>
                </button>
                <button
                  type="button"
                  id="btn-onboarding-open-login"
                  onClick={() => setAuthSheetMode('login')}
                  className="w-full min-h-[44px] py-2 text-center text-[13.5px] font-semibold text-[#7b8379] hover:text-[#202320] transition-colors cursor-pointer"
                >
                  이미 계정이 있어요 · 로그인
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {/* ================= 2 & 3 · 샘플 카메라 & 스캔 (권한 요청 없음, 칸 차감 없음) ================= */}
        {step === 'demo_camera' && (
          <motion.div
            key="a02c-demo-camera"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="w-full h-full max-w-md mx-auto bg-black text-white flex flex-col justify-between"
          >
            {/* Minimal Top Bar: X | 4-Segment Progress (1/4) | 건너뛰기 */}
            <div className="px-4 pt-3.5 pb-2 flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setIsDemoScanning(false);
                  setStep('preview');
                }}
                className="w-10 h-10 -ml-2 rounded-full text-white/90 hover:text-white hover:bg-white/10 flex items-center justify-center cursor-pointer transition-colors"
                aria-label="닫기"
              >
                <X className="w-5 h-5" />
              </button>

              {renderDemoSegmentBar(1, true)}

              <button
                type="button"
                onClick={handleSkipDemoToSignup}
                className="text-[13px] font-semibold text-white/75 hover:text-white px-1 py-2 shrink-0 cursor-pointer transition-colors"
              >
                건너뛰기
              </button>
            </div>

            {/* Headline & Sample Switcher */}
            <div className="px-5 pt-2 pb-3 text-center shrink-0 space-y-2.5">
              <AnimatePresence mode="wait">
                {!isDemoScanning ? (
                  <motion.div
                    key="demo-cam-copy"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.18 }}
                  >
                    <h2 className="text-[23px] font-bold text-white tracking-[-0.02em]">
                      렌즈를 맞추고 찍어 보세요
                    </h2>
                    <p className="text-[13px] text-white/65 mt-0.5">
                      다른 샘플 생물을 골라 셔터를 눌러볼 수도 있어요
                    </p>
                  </motion.div>
                ) : (
                  <motion.div
                    key="demo-scan-copy"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.18 }}
                  >
                    <h2 className="text-[23px] font-bold text-white tracking-[-0.02em]">
                      생물의 특징을 살피고 있어요
                    </h2>
                    <p className="text-[13px] text-[#b5f249] mt-0.5">
                      형태 · 무늬 · 서식 정보 매칭 중
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>

              {!isDemoScanning && (
                <div className="flex items-center justify-center gap-2 pt-0.5">
                  {DEMO_SPECIMEN_SAMPLES.map((sample) => {
                    const active = demoSampleId === sample.id;
                    return (
                      <button
                        key={sample.id}
                        type="button"
                        onClick={() => setDemoSampleId(sample.id)}
                        className={`min-h-[34px] px-3 rounded-full text-[12px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#b5f249] text-[#202320]'
                            : 'bg-white/10 text-white/75 hover:bg-white/18'
                        }`}
                      >
                        {sample.shortLabel}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Optical Viewfinder + Lime Laser Sweep */}
            <div className="relative w-full aspect-square bg-[#121512] overflow-hidden shrink-0">
              <img
                src={activeDemoSample.imageSrc}
                alt={`${activeDemoSample.koreanName} 샘플 화면`}
                referrerPolicy="no-referrer"
                className={`w-full h-full object-cover transition-transform duration-300 ${activeDemoSample.imagePos} ${
                  isDemoScanning ? 'scale-[1.03]' : 'scale-100'
                }`}
              />

              {/* Optical Corner Reticle Brackets */}
              <div className="pointer-events-none absolute inset-6">
                <span className="absolute top-0 left-0 w-6 h-6 border-t-2 border-l-2 border-white/80 rounded-tl-sm" />
                <span className="absolute top-0 right-0 w-6 h-6 border-t-2 border-r-2 border-white/80 rounded-tr-sm" />
                <span className="absolute bottom-0 left-0 w-6 h-6 border-b-2 border-l-2 border-white/80 rounded-bl-sm" />
                <span className="absolute bottom-0 right-0 w-6 h-6 border-b-2 border-r-2 border-white/80 rounded-br-sm" />
              </div>

              {/* Center Focus Ring */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <motion.div
                  animate={
                    isDemoScanning
                      ? { scale: [1, 0.88, 1], borderColor: '#b5f249' }
                      : { scale: [1, 1.05, 1] }
                  }
                  transition={{ duration: isDemoScanning ? 0.6 : 2.2, repeat: Infinity, ease: 'easeInOut' }}
                  className="w-20 h-20 rounded-full border border-white/55"
                />
              </div>

              <div className="pointer-events-none absolute bottom-3 left-4 right-4 flex items-center justify-between text-[11px] font-medium text-white/75 tabular-nums">
                <span>1.0× · 자동 초점</span>
                <span>{activeDemoSample.location}</span>
              </div>

              {isDemoScanning && (
                <>
                  <div className="absolute inset-0 bg-black/15 pointer-events-none" />
                  <motion.div
                    initial={{ top: '10%' }}
                    animate={{ top: ['10%', '88%', '24%'] }}
                    transition={{ duration: 1.15, ease: 'easeInOut' }}
                    className="absolute left-0 right-0 pointer-events-none"
                  >
                    <div className="w-full h-[2.5px] bg-[#b5f249] shadow-[0_0_16px_4px_rgba(181,242,73,0.9)]" />
                    <div className="w-full h-12 -mt-12 bg-gradient-to-t from-[#b5f249]/25 to-transparent" />
                  </motion.div>
                </>
              )}
            </div>

            {/* Bottom Single Tactile Shutter Button -> Status Text */}
            <div className="flex-1 flex items-center justify-center px-6 pb-6 min-h-[112px]">
              <AnimatePresence mode="wait">
                {!isDemoScanning ? (
                  <motion.button
                    key="demo-shutter-btn"
                    type="button"
                    initial={{ opacity: 0, scale: 0.92 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.92 }}
                    onClick={handleDemoShutter}
                    className="w-[74px] h-[74px] rounded-full border-[3px] border-white p-[4px] flex items-center justify-center active:scale-95 transition-transform cursor-pointer shadow-[0_0_0_6px_rgba(255,255,255,0.08)]"
                    aria-label="샘플 촬영"
                  >
                    <span className="w-full h-full rounded-full bg-white block" />
                  </motion.button>
                ) : (
                  <motion.p
                    key="demo-scanning-label"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="text-[15px] font-bold text-white tracking-[-0.01em]"
                  >
                    어떤 생물인지 확인하고 있어요
                  </motion.p>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}

        {/* ================= 4a · 이름 알려주기 ================= */}
        {step === 'demo_reveal' && (
          <motion.div
            key="a02d-demo-reveal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="relative w-full h-full max-w-md mx-auto bg-[#fbfbfb] flex flex-col justify-between px-5 pb-8 overflow-hidden"
          >
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_42%,rgba(181,242,73,0.18),transparent_60%)]" />

            {/* Top Bar: < | 4-Segment Progress (2/4) | 건너뛰기 */}
            <div className="relative pt-3.5 pb-2 flex items-center gap-3 shrink-0 -mx-1">
              <button
                type="button"
                onClick={() => {
                  setRevealManualPause(false);
                  setStep('demo_camera');
                }}
                className="w-10 h-10 -ml-1 rounded-full text-[#202320] hover:bg-[#f4f5f4] flex items-center justify-center cursor-pointer transition-colors"
                aria-label="뒤로"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              {renderDemoSegmentBar(2, false)}

              <button
                type="button"
                onClick={handleSkipDemoToSignup}
                className="text-[13px] font-semibold text-[#7b8379] hover:text-[#202320] px-1 py-2 shrink-0 cursor-pointer transition-colors"
              >
                건너뛰기
              </button>
            </div>

            <div className="relative my-auto py-4 flex flex-col items-center text-center">
              <p className="text-[12.5px] font-bold text-[#6d8911]">포착 완료</p>
              <h2 className="text-[28px] font-bold text-[#202320] tracking-[-0.025em] mt-1">
                {activeDemoSample.koreanName}
              </h2>
              <p className="text-[13px] italic text-[#7b8379] mt-0.5">
                {activeDemoSample.scientificName}
              </p>

              <motion.button
                type="button"
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: 'spring', stiffness: 260, damping: 22 }}
                onClick={() => {
                  setRevealManualPause(false);
                  setStep('demo_card');
                }}
                className="relative mt-7 w-full max-w-[280px] aspect-square rounded-[24px] overflow-hidden bg-[#1e2619] border-4 border-white shadow-[0_18px_40px_rgba(32,35,32,0.14)] cursor-pointer focus:outline-none"
                aria-label="도감 카드 만들기 계속하기"
              >
                <img
                  src={activeDemoSample.imageSrc}
                  alt={activeDemoSample.koreanName}
                  referrerPolicy="no-referrer"
                  className={`w-full h-full object-cover ${activeDemoSample.imagePos}`}
                />
              </motion.button>

              <p className="text-[13px] text-[#626961] mt-4">
                도감 카드로 정성껏 만들고 있어요
              </p>
            </div>

            <div className="relative h-14 shrink-0 flex items-center justify-center">
              {revealManualPause && (
                <button
                  type="button"
                  onClick={() => {
                    setRevealManualPause(false);
                    setStep('demo_card');
                  }}
                  className="w-full h-14 bg-[#202320] hover:bg-black text-white rounded-xl text-[15px] font-bold transition-all active:scale-[0.99] cursor-pointer"
                >
                  도감 카드 보기
                </button>
              )}
            </div>
          </motion.div>
        )}

        {/* ================= 4b · 첫 카드 — 도감 표본 카드 & 얻는 정보 ================= */}
        {step === 'demo_card' && (
          <motion.div
            key="a02e-demo-card"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="relative w-full h-full max-w-md mx-auto bg-[#fbfbfb] flex flex-col justify-between px-5 pb-7 overflow-hidden"
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-[300px] bg-[radial-gradient(circle_at_50%_28%,rgba(181,242,73,0.14),transparent_68%)]" />

            {/* Top Bar: < | 4-Segment Progress (3/4) | 건너뛰기 */}
            <div className="relative pt-3.5 pb-2 flex items-center gap-3 shrink-0 -mx-1">
              <button
                type="button"
                onClick={() => {
                  setRevealManualPause(true);
                  setStep('demo_reveal');
                }}
                className="w-10 h-10 -ml-1 rounded-full text-[#202320] hover:bg-[#f4f5f4] flex items-center justify-center cursor-pointer transition-colors"
                aria-label="뒤로"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              {renderDemoSegmentBar(3, false)}

              <button
                type="button"
                onClick={handleSkipDemoToSignup}
                className="text-[13px] font-semibold text-[#7b8379] hover:text-[#202320] px-1 py-2 shrink-0 cursor-pointer transition-colors"
              >
                건너뛰기
              </button>
            </div>

            <div className="relative flex-1 overflow-y-auto scrollbar-none py-1.5 flex flex-col items-center justify-center text-center">
              <h2 className="text-[24px] sm:text-[26px] font-bold text-[#202320] tracking-[-0.025em]">
                나만의 도감 카드가 돼요
              </h2>
              <p className="text-[13px] text-[#626961] mt-1">
                찍은 순간의 기록과 생태 지식이 한 장의 카드로 남아요
              </p>

              {/* Collectible Botanical Specimen Plate */}
              <motion.div
                initial={{ y: 10, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ type: 'spring', damping: 22, stiffness: 260 }}
                className="mt-4 w-full max-w-[276px] rounded-[22px] bg-[#242824] p-3.5 text-left text-white shadow-[0_18px_38px_rgba(32,35,32,0.16)] border border-white/10"
              >
                <div className="flex items-center justify-between gap-2 pb-2.5">
                  <span
                    className="text-[11px] font-bold tracking-tight"
                    style={{ color: activeDemoSample.badgeAccent }}
                  >
                    {activeDemoSample.badgeLabel}
                  </span>
                  {renderHexSBadge('onbPlateHex', 'w-5 h-6')}
                </div>

                <div className="w-full h-[142px] rounded-[14px] bg-[#f7f8f6] flex items-center justify-center p-2.5 overflow-hidden">
                  {activeDemoSample.id === 'cosmos' ? (
                    <motion.img
                      src={cosmosStickerUrl || yellowCosmosPhoto}
                      alt="노랑코스모스 스티커 도감 카드"
                      initial={{ scale: 0.88, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: 'spring', damping: 20, stiffness: 260 }}
                      className={
                        cosmosStickerUrl
                          ? 'max-w-[88%] max-h-[94%] w-auto h-auto object-contain drop-shadow-[0_6px_12px_rgba(32,35,32,0.14)]'
                          : 'w-28 h-28 rounded-full object-cover object-[50%_78%] ring-4 ring-white shadow-md'
                      }
                    />
                  ) : (
                    <motion.img
                      src={activeDemoSample.imageSrc}
                      alt={activeDemoSample.koreanName}
                      referrerPolicy="no-referrer"
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="w-28 h-28 rounded-[16px] object-cover ring-4 ring-white shadow-md"
                    />
                  )}
                </div>

                <div className="pt-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-[16px] font-bold text-white tracking-tight">
                      {activeDemoSample.koreanName}
                    </p>
                    <p className="text-[10.5px] italic text-[#b8bfb7] truncate">
                      {activeDemoSample.scientificName}
                    </p>
                  </div>
                  <p className="text-[11px] text-[#cdd3cc] mt-1 leading-snug line-clamp-2">
                    {activeDemoSample.fact}
                  </p>
                </div>
              </motion.div>

              {/* Detail View Benefits & Info List */}
              <div className="mt-4 w-full bg-white rounded-2xl border border-[#e6e9e5] divide-y divide-[#f2f4f1] text-left shadow-2xs">
                <div className="px-3.5 py-2.5 flex items-start gap-3">
                  <div className="w-8 h-8 rounded-xl bg-[#f4fbdd] text-[#5e7a09] flex items-center justify-center shrink-0 mt-0.5">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[13px] font-bold text-[#202320] leading-snug">
                      이름 · 학명 · 생태 해설
                    </p>
                    <p className="text-[11.5px] text-[#626961] leading-snug mt-0.5">
                      서식지와 계절별 관찰 팁, 닮은 종 구별법까지 한눈에 봐요
                    </p>
                  </div>
                </div>

                <div className="px-3.5 py-2.5 flex items-start gap-3">
                  <div className="w-8 h-8 rounded-xl bg-[#f4fbdd] text-[#5e7a09] flex items-center justify-center shrink-0 mt-0.5">
                    <Volume2 className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[13px] font-bold text-[#202320] leading-snug">
                      AI 구도 점수 · 실제 소리 감상
                    </p>
                    <p className="text-[11.5px] text-[#626961] leading-snug mt-0.5">
                      내가 찍은 사진 점수와 촬영 피드백, 생물 소리까지 함께 열려요
                    </p>
                  </div>
                </div>

                <div className="px-3.5 py-2.5 flex items-start gap-3">
                  <div className="w-8 h-8 rounded-xl bg-[#f4fbdd] text-[#5e7a09] flex items-center justify-center shrink-0 mt-0.5">
                    <MessageCircle className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[13px] font-bold text-[#202320] leading-snug">
                      궁금한 건 척척박사에게 질문
                    </p>
                    <p className="text-[11.5px] text-[#626961] leading-snug mt-0.5">
                      만져도 되는지, 무엇을 먹는지 관찰 현장에서 바로 물어보세요
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="relative pt-3 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setSkippedDemo(false);
                  setStep('terms_age');
                }}
                className="w-full h-14 bg-[#202320] hover:bg-black text-white rounded-xl text-[15px] font-bold transition-all active:scale-[0.99] cursor-pointer shadow-[0_8px_20px_rgba(32,35,32,0.14)]"
              >
                가입하고 내 도감 만들기
              </button>
            </div>
          </motion.div>
        )}

        {/* ================= A-09: 서비스 이용 동의 ================= */}
        {step === 'terms_age' && (
          <motion.div
            key="a09-terms-age"
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            className="w-full h-full max-w-md mx-auto flex flex-col justify-between overflow-hidden"
          >
            <div className="shrink-0 bg-[#fbfbfb]">
              <div className="px-4 pt-3.5 pb-2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setStep(enteredViaDemo && !skippedDemo ? 'demo_card' : 'preview')}
                  className="w-10 h-10 -ml-2 rounded-full text-[#202320] hover:bg-[#f4f5f4] flex items-center justify-center cursor-pointer"
                  aria-label="뒤로"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                {enteredViaDemo ? renderDemoSegmentBar(4, false) : <div className="flex-1" />}
                <div className="w-10 shrink-0" />
              </div>
              {!enteredViaDemo && (
                <div className="w-full h-[2px] bg-[#e6e9e5]">
                  <div className="h-full bg-black transition-all duration-300" style={{ width: '14%' }} />
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto px-4 pt-5 pb-6 flex flex-col justify-between">
              <div className="space-y-4">
                <div>
                  <h2 className="text-[24px] font-bold text-[#202320] tracking-[-0.02em]">
                    서비스 이용 동의
                  </h2>
                  <p className="text-[13px] text-[#626961] mt-1">
                    연령 선택 후 약관에 동의해 주세요
                  </p>
                </div>

                {/* Compact 1-tap Age Band Selector */}
                <div className="space-y-1.5">
                  <span className="text-[12.5px] font-bold text-[#202320] px-0.5 block">
                    연령 <span className="text-[#ff5100]">*</span>
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    {(
                      [
                        { id: 'adult18' as const, title: '만 14세 이상' },
                        { id: 'under14' as const, title: '만 14세 미만' },
                      ] as const
                    ).map((opt) => {
                      const active = signupAgeBand === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setSignupAgeBand(opt.id)}
                          className={`min-h-[44px] rounded-xl px-3 py-3 text-center border transition-all cursor-pointer ${
                            active
                              ? 'border-2 border-black bg-[#fcfff4]'
                              : 'border-[#e6e9e5] bg-white hover:bg-[#f7f8f7]'
                          }`}
                        >
                          <div className="text-[13px] font-bold text-[#202320] tracking-tight">
                            {opt.title}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Agree All Box — initially unchecked */}
                <button
                  type="button"
                  onClick={handleToggleAgreeAll}
                  className="w-full p-3.5 rounded-2xl bg-[#f4f5f4] flex items-center gap-2.5 text-left cursor-pointer"
                >
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center transition-colors shrink-0 ${
                      agreeAll ? 'bg-black text-white' : 'bg-[#b7bdb5] text-white'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  </span>
                  <span className="text-[15px] font-bold text-[#202320]">약관 모두 동의</span>
                </button>

                {/* Individual Terms — all initially unchecked */}
                <div className="space-y-2.5 px-1">
                  {/* 1. 필수 서비스 이용약관 (opens A-10) */}
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setAgreeTerms(!agreeTerms)}
                      className="flex items-center gap-2.5 text-left cursor-pointer flex-1 py-1"
                    >
                      <Check
                        className={`w-4 h-4 stroke-[2.6] shrink-0 transition-colors ${
                          agreeTerms ? 'text-black' : 'text-[#d2d7d1]'
                        }`}
                      />
                      <span className="text-[12.5px] font-semibold text-[#8c948a]">필수</span>
                      <span className="text-[14px] text-[#202320]">서비스 이용약관</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setLegalModal('terms')}
                      className="p-1.5 text-[#202320] hover:bg-[#f4f5f4] rounded-lg cursor-pointer"
                      aria-label="서비스 이용약관 전문 보기"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  {/* 2. 필수 개인정보 처리방침 (opens A-11) */}
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setAgreePrivacy(!agreePrivacy)}
                      className="flex items-center gap-2.5 text-left cursor-pointer flex-1 py-1"
                    >
                      <Check
                        className={`w-4 h-4 stroke-[2.6] shrink-0 transition-colors ${
                          agreePrivacy ? 'text-black' : 'text-[#d2d7d1]'
                        }`}
                      />
                      <span className="text-[12.5px] font-semibold text-[#8c948a]">필수</span>
                      <span className="text-[14px] text-[#202320]">개인정보 처리방침</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setLegalModal('privacy')}
                      className="p-1.5 text-[#202320] hover:bg-[#f4f5f4] rounded-lg cursor-pointer"
                      aria-label="개인정보 처리방침 전문 보기"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  {/* 2-b. 만 14세 미만 보호자 동의 체크 */}
                  {signupAgeBand === 'under14' && (
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setGuardianAgreed(!guardianAgreed)}
                        className="flex items-center gap-2.5 text-left cursor-pointer flex-1 py-1"
                      >
                        <Check
                          className={`w-4 h-4 stroke-[2.6] shrink-0 transition-colors ${
                            guardianAgreed ? 'text-black' : 'text-[#d2d7d1]'
                          }`}
                        />
                        <span className="text-[12.5px] font-semibold text-[#ff5100]">필수</span>
                        <span className="text-[14px] text-[#202320]">보호자(법정대리인) 동의 확인</span>
                      </button>
                    </div>
                  )}

                  {/* 3. 선택 위치기반 서비스 */}
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setAgreeLocation(!agreeLocation)}
                      className="flex items-center gap-2.5 text-left cursor-pointer flex-1 py-1"
                    >
                      <Check
                        className={`w-4 h-4 stroke-[2.6] shrink-0 transition-colors ${
                          agreeLocation ? 'text-black' : 'text-[#d2d7d1]'
                        }`}
                      />
                      <span className="text-[12.5px] font-semibold text-[#8c948a]">선택</span>
                      <span className="text-[14px] text-[#202320]">위치기반 서비스</span>
                    </button>
                  </div>

                  {/* 4. 선택 마케팅 정보 수신 */}
                  {signupAgeBand !== 'under14' && (
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setAgreeMarketing(!agreeMarketing)}
                        className="flex items-center gap-2.5 text-left cursor-pointer flex-1 py-1"
                      >
                        <Check
                          className={`w-4 h-4 stroke-[2.6] shrink-0 transition-colors ${
                            agreeMarketing ? 'text-black' : 'text-[#d2d7d1]'
                          }`}
                        />
                        <span className="text-[12.5px] font-semibold text-[#8c948a]">선택</span>
                        <span className="text-[14px] text-[#202320]">마케팅 정보 수신</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <p className="text-[12px] text-[#8c948a] pt-4">
                {signupAgeBand === 'under14'
                  ? '만 14세 미만은 커뮤니티·외부 공유 기능이 제한돼요.'
                  : '선택 항목 없이도 이용할 수 있어요.'}
              </p>
            </div>

            <div className="px-4 pb-6 pt-2 bg-[#fbfbfb] shrink-0">
              <button
                type="button"
                disabled={
                  !signupAgeBand ||
                  !agreeTerms ||
                  !agreePrivacy ||
                  (signupAgeBand === 'under14' && !guardianAgreed)
                }
                onClick={handleTermsContinue}
                className="w-full h-14 rounded-xl bg-black hover:bg-[#202320] disabled:bg-[#e8e8e8] disabled:text-[#a5aca4] text-white text-[15px] font-bold transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                동의하고 계속하기
              </button>
            </div>
          </motion.div>
        )}

        {/* ================= A-04 / A-04b / A-04d / A-04f: 닉네임과 캐릭터 ================= */}
        {step === 'nickname' && (
          <motion.div
            key="a04-nickname"
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            className="w-full h-full max-w-md mx-auto flex flex-col justify-between overflow-hidden"
          >
            {renderProgressHeader(
              2,
              () => setStep('terms_age'),
              7
            )}

            <div className="flex-1 overflow-y-auto px-4 pt-6 pb-6 space-y-6">
              <div>
                <h2 className="text-[24px] font-bold text-[#202320] tracking-[-0.02em]">
                  닉네임과 캐릭터를 정해 주세요
                </h2>
                <p className="text-[13px] text-[#626961] mt-1">
                  탐험맵과 내 도감에 함께 표시돼요
                </p>
              </div>

              {/* Live Field Explorer Pass Preview */}
              <div className="rounded-2xl bg-white border border-[#e6e9e5] p-4 flex items-center gap-3.5 shadow-2xs">
                <button
                  type="button"
                  onClick={() => setIsCharacterSheetOpen(true)}
                  className="relative shrink-0 group cursor-pointer focus:outline-none"
                  aria-label="캐릭터 고르기"
                >
                  <CharacterAvatar
                    characterId={characterId}
                    skinTone={skinTone}
                    sizeClass="w-16 h-16 ring-2 ring-[#f4fbdd]"
                  />
                  <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-[#202320] text-white shadow-xs flex items-center justify-center group-hover:scale-105 transition-transform">
                    <Pencil className="w-3 h-3" />
                  </span>
                </button>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold text-[#6d8911] flex items-center gap-1">
                    <Compass className="w-3.5 h-3.5" />
                    <span>탐험가 명찰 미리보기</span>
                  </p>
                  <p className="text-[18px] font-bold text-[#202320] truncate mt-0.5">
                    {nickname.trim() || '모아로그 탐험가'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsCharacterSheetOpen(true)}
                    className="text-[12px] font-semibold text-[#626961] hover:text-[#202320] mt-0.5 underline underline-offset-2 cursor-pointer"
                  >
                    캐릭터 · 피부색 바꾸기
                  </button>
                </div>
              </div>

              <div>
                <label className="text-[12.5px] font-semibold text-[#8c948a] block mb-1.5">
                  닉네임
                </label>
                <div
                  className={`flex items-center gap-2 border-b pb-2 transition-colors ${
                    nicknameError
                      ? 'border-[#dc2626]'
                      : 'border-[#e6e9e5] focus-within:border-black'
                  }`}
                >
                  <input
                    type="text"
                    maxLength={12}
                    value={nickname}
                    onChange={(e) => {
                      const v = e.target.value;
                      setNickname(v);
                      if (nicknameError) setNicknameError(validateNickname(v));
                    }}
                    placeholder="예: 솔숲산책자"
                    autoFocus
                    className="w-full bg-transparent text-[20px] font-bold text-[#202320] placeholder:text-[#a5aca4] focus:outline-none"
                  />
                  {nickname.length > 0 && (
                    <span className="text-[12.5px] tabular-nums text-[#8c948a] shrink-0">
                      <strong className="text-[#202320]">{nickname.length}</strong>/12
                    </span>
                  )}
                </div>

                {nicknameError && (
                  <p className="text-[12px] font-semibold text-[#dc2626] mt-2">
                    {nicknameError}
                  </p>
                )}
              </div>

              {signupAgeGroup !== 'under14' && (
                <div className="pt-1 space-y-1.5">
                  <label className="text-[12.5px] font-semibold text-[#8c948a] block">
                    친구 초대 코드 <span className="font-normal">· 선택 (첫 기록 시 +1칸)</span>
                  </label>
                  <input
                    type="text"
                    maxLength={12}
                    value={referralInput}
                    onChange={(e) => {
                      setReferralInput(e.target.value.toUpperCase());
                      if (referralError) setReferralError('');
                    }}
                    placeholder="예: MOA-AB12"
                    className={`w-full py-2 bg-transparent border-b text-[15px] font-mono font-bold text-[#202320] placeholder:text-[#a5aca4] focus:outline-none transition-colors ${
                      referralError ? 'border-[#dc2626]' : 'border-[#e6e9e5] focus:border-black'
                    }`}
                  />
                  {referralError ? (
                    <p className="text-[12px] font-semibold text-[#dc2626]">{referralError}</p>
                  ) : referralInput.trim() && isValidReferralCodeFormat(referralInput.trim()) ? (
                    <p className="text-[12px] font-semibold text-[#6d8911]">
                      출시 이벤트 초대 코드 적용됨 · 첫 생물 1종 기록 시 +1칸 증정
                    </p>
                  ) : null}
                </div>
              )}
            </div>

            <div className="px-4 pb-6 pt-2 bg-[#fbfbfb] shrink-0">
              <button
                type="button"
                disabled={!nickname.trim()}
                onClick={handleNicknameSubmit}
                className="w-full h-14 rounded-xl bg-[#202320] hover:bg-black disabled:bg-[#e8e8e8] disabled:text-[#a5aca4] text-white text-[15px] font-bold transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                계속하기
              </button>
            </div>
          </motion.div>
        )}

        {/* ================= A-18 / A-18c: 유형 질문 1 · 가고 싶은 곳 ================= */}
        {step === 'quiz_place' && (
          <motion.div
            key="a18-quiz-place"
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            className="w-full h-full max-w-md mx-auto flex flex-col justify-between overflow-hidden"
          >
            {renderProgressHeader(3, () => setStep('nickname'), 7)}

            <div className="px-4 pt-5 pb-3 shrink-0">
              <p className="text-[12px] font-bold text-[#6d8911] tabular-nums">
                탐험 취향 알아보기 · 1 / 3
              </p>
              <h2 className="text-[23px] font-bold text-[#202320] tracking-[-0.02em] mt-1">
                주말에 놀러 간다면 어디가 끌려요?
              </h2>
              <p className="text-[13px] text-[#626961] mt-1">
                마음이 가는 장소 하나를 골라 주세요
              </p>
            </div>

            <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-2.5">
              {QUIZ_PLACE_OPTIONS.map((opt) => {
                const isSelected = quizPlaceId === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setQuizPlaceId(opt.id);
                      if (opt.locationTag) {
                        setSelectedLocations([opt.locationTag]);
                      }
                    }}
                    className={`w-full px-4 py-3.5 rounded-[18px] text-left flex items-center gap-3.5 transition-all active:scale-[0.99] cursor-pointer ${
                      isSelected
                        ? 'border-2 border-[#202320] bg-[#fcfff4] shadow-xs'
                        : 'border border-[#e6e9e5] bg-white hover:border-[#cdd3cc]'
                    }`}
                  >
                    <div
                      className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                        isSelected ? 'bg-[#f4fbdd]' : 'bg-[#f4f5f4]'
                      }`}
                    >
                      {renderQuizOptionIcon(opt.icon)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-[15px] font-bold text-[#202320]">{opt.title}</h3>
                      <p className="text-[12.5px] text-[#7b8379] mt-0.5">{opt.subtitle}</p>
                    </div>
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-all ${
                        isSelected
                          ? 'bg-[#202320] text-[#b5f249]'
                          : 'border border-[#d8ddd7] text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="px-4 pb-6 pt-2 bg-[#fbfbfb] shrink-0 border-t border-[#f4f5f4]">
              <button
                type="button"
                disabled={!quizPlaceId}
                onClick={() => setStep('quiz_moment')}
                className="w-full h-14 rounded-xl bg-[#202320] hover:bg-black disabled:bg-[#e8e8e8] disabled:text-[#a5aca4] text-white text-[15px] font-bold transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                계속하기
              </button>
            </div>
          </motion.div>
        )}

        {/* ================= A-19: 유형 질문 2 · 발걸음이 멈춘 이유 ================= */}
        {step === 'quiz_moment' && (
          <motion.div
            key="a19-quiz-moment"
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            className="w-full h-full max-w-md mx-auto flex flex-col justify-between overflow-hidden"
          >
            {renderProgressHeader(4, () => setStep('quiz_place'), 7)}

            <div className="px-4 pt-5 pb-3 shrink-0">
              <p className="text-[12px] font-bold text-[#6d8911] tabular-nums">
                탐험 취향 알아보기 · 2 / 3
              </p>
              <h2 className="text-[23px] font-bold text-[#202320] tracking-[-0.02em] mt-1">
                산책하다 문득 멈춰 선 이유는?
              </h2>
              <p className="text-[13px] text-[#626961] mt-1">
                고민하지 말고 직감으로 골라 보세요
              </p>
            </div>

            <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-2.5">
              {QUIZ_MOMENT_OPTIONS.map((opt) => {
                const isSelected = quizMomentId === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setQuizMomentId(opt.id)}
                    className={`w-full px-4 py-3.5 rounded-[18px] text-left flex items-center gap-3.5 transition-all active:scale-[0.99] cursor-pointer ${
                      isSelected
                        ? 'border-2 border-[#202320] bg-[#fcfff4] shadow-xs'
                        : 'border border-[#e6e9e5] bg-white hover:border-[#cdd3cc]'
                    }`}
                  >
                    <div
                      className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                        isSelected ? 'bg-[#f4fbdd]' : 'bg-[#f4f5f4]'
                      }`}
                    >
                      {renderQuizOptionIcon(opt.icon)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-[15px] font-bold text-[#202320]">{opt.title}</h3>
                      <p className="text-[12.5px] text-[#7b8379] mt-0.5">{opt.subtitle}</p>
                    </div>
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-all ${
                        isSelected
                          ? 'bg-[#202320] text-[#b5f249]'
                          : 'border border-[#d8ddd7] text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="px-4 pb-6 pt-2 bg-[#fbfbfb] shrink-0 border-t border-[#f4f5f4]">
              <button
                type="button"
                disabled={!quizMomentId}
                onClick={() => setStep('quiz_rain')}
                className="w-full h-14 rounded-xl bg-[#202320] hover:bg-black disabled:bg-[#e8e8e8] disabled:text-[#a5aca4] text-white text-[15px] font-bold transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                계속하기
              </button>
            </div>
          </motion.div>
        )}

        {/* ================= A-20: 유형 질문 3 · 비 그친 오후 ================= */}
        {step === 'quiz_rain' && (
          <motion.div
            key="a20-quiz-rain"
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            className="w-full h-full max-w-md mx-auto flex flex-col justify-between overflow-hidden"
          >
            {renderProgressHeader(5, () => setStep('quiz_moment'), 7)}

            <div className="px-4 pt-5 pb-3 shrink-0">
              <p className="text-[12px] font-bold text-[#6d8911] tabular-nums">
                탐험 취향 알아보기 · 3 / 3
              </p>
              <h2 className="text-[23px] font-bold text-[#202320] tracking-[-0.02em] mt-1">
                비가 그친 오후, 어떤 산책을 할까요?
              </h2>
              <p className="text-[13px] text-[#626961] mt-1">
                마지막 질문이에요 · 가장 끌리는 모습을 골라요
              </p>
            </div>

            <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-2.5">
              {QUIZ_RAIN_OPTIONS.map((opt) => {
                const isSelected = quizRainId === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setQuizRainId(opt.id)}
                    className={`w-full px-4 py-3.5 rounded-[18px] text-left flex items-center gap-3.5 transition-all active:scale-[0.99] cursor-pointer ${
                      isSelected
                        ? 'border-2 border-[#202320] bg-[#fcfff4] shadow-xs'
                        : 'border border-[#e6e9e5] bg-white hover:border-[#cdd3cc]'
                    }`}
                  >
                    <div
                      className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                        isSelected ? 'bg-[#f4fbdd]' : 'bg-[#f4f5f4]'
                      }`}
                    >
                      {renderQuizOptionIcon(opt.icon)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-[15px] font-bold text-[#202320]">{opt.title}</h3>
                      <p className="text-[12.5px] text-[#7b8379] mt-0.5">{opt.subtitle}</p>
                    </div>
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-all ${
                        isSelected
                          ? 'bg-[#202320] text-[#b5f249]'
                          : 'border border-[#d8ddd7] text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="px-4 pb-6 pt-2 bg-[#fbfbfb] shrink-0 border-t border-[#f4f5f4]">
              <button
                type="button"
                disabled={!quizRainId}
                onClick={() => {
                  const result = computeQuizPersonaResult(quizPlaceId, quizMomentId, quizRainId);
                  setSelectedPersona(result.persona);
                  setQuizReason(result.reason);
                  setCameFromManualPersona(false);
                  setStep('quiz_result');
                }}
                className="w-full h-14 rounded-xl bg-[#202320] hover:bg-black disabled:bg-[#e8e8e8] disabled:text-[#a5aca4] text-white text-[15px] font-bold transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                내 탐험가 유형 보기
              </button>
            </div>
          </motion.div>
        )}

        {/* ================= A-21: 유형 결과 ================= */}
        {step === 'quiz_result' && (
          <motion.div
            key="a21-quiz-result"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="relative w-full h-full max-w-md mx-auto flex flex-col justify-between bg-[#fbfbfb] overflow-hidden"
          >
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(181,242,73,0.16),transparent_60%)]" />

            <div className="relative shrink-0 bg-transparent">
              <div className="px-4 pt-3 pb-2.5">
                <button
                  type="button"
                  onClick={() => setStep('quiz_rain')}
                  className="w-10 h-10 rounded-full bg-white border border-[#e6e9e5] shadow-2xs text-[#202320] flex items-center justify-center cursor-pointer"
                  aria-label="뒤로"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              </div>
              <div className="w-full h-[2px] bg-[#e6e9e5]">
                <div className="h-full bg-[#202320] transition-all duration-300" style={{ width: '86%' }} />
              </div>
            </div>

            <div className="relative flex-1 flex items-center justify-center px-5 py-6">
              <motion.div
                initial={{ y: 12, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 250, damping: 22 }}
                className="relative w-full bg-white rounded-[28px] border border-[#e6e9e5] shadow-[0_18px_42px_rgba(20,24,20,0.08)] px-6 py-9 flex flex-col items-center text-center overflow-hidden"
              >
                <div
                  className="pointer-events-none absolute -top-16 inset-x-0 h-44 opacity-25 blur-2xl"
                  style={{ background: activePersonaProfile.accentColor }}
                />

                <p className="relative text-[12px] font-bold text-[#6d8911] flex items-center gap-1 mb-4">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>탐험 성향 분석 완료</span>
                </p>

                <PersonaBadgeIcon
                  persona={selectedPersona || 'general'}
                  size="lg"
                  className="relative ring-4 ring-[#f4fbdd]"
                />

                <p className="text-[12px] font-semibold text-[#7b8379] mt-5">
                  {activePersonaProfile.badgeTitle}
                </p>
                <h2 className="text-[25px] font-bold text-[#202320] tracking-[-0.025em] mt-1">
                  {activePersonaProfile.title}
                </h2>
                <p className="text-[14px] text-[#4c534b] mt-2.5 leading-relaxed max-w-[280px]">
                  {quizReason || activePersonaProfile.description}
                </p>

                <div className="w-full h-px bg-[#f0f2ef] my-5" />

                <p className="text-[12px] font-medium text-[#626961]">
                  주요 관심 분야 · {activePersonaProfile.specialtyChips.slice(0, 3).join(' · ')}
                </p>
              </motion.div>
            </div>

            <div className="relative px-4 pb-6 pt-2 space-y-2.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setCameFromManualPersona(false);
                  setStep('permissions');
                }}
                className="w-full h-14 rounded-xl bg-[#202320] hover:bg-black text-white text-[15px] font-bold transition-colors cursor-pointer shadow-[0_8px_20px_rgba(32,35,32,0.14)]"
              >
                이 유형으로 시작하기
              </button>
              <button
                type="button"
                onClick={() => setStep('persona')}
                className="w-full min-h-[44px] py-2 text-center text-[14px] text-[#626961] hover:text-[#202320] font-semibold cursor-pointer"
              >
                9가지 유형 직접 고르기
              </button>
            </div>
          </motion.div>
        )}

        {/* ================= A-07 / A-07c: 탐험가 유형 직접 고르기 (9종) ================= */}
        {step === 'persona' && (
          <motion.div
            key="a07-persona"
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            className="w-full h-full max-w-md mx-auto flex flex-col justify-between overflow-hidden"
          >
            {renderProgressHeader(6, () => setStep('quiz_result'), 7)}

            <div className="px-4 pt-5 pb-3 shrink-0">
              <h2 className="text-[24px] font-bold text-[#202320] tracking-[-0.02em]">
                어떤 탐험가로 시작할까요?
              </h2>
              <p className="text-[13px] text-[#626961] mt-1">
                내 칭호에서 언제든 다른 유형으로 바꿀 수 있어요
              </p>
            </div>

            <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-2.5">
              {Object.values(NATURALIST_PERSONAS).map((p) => {
                const isSelected = selectedPersona === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedPersona(p.id)}
                    className={`w-full px-4 py-3.5 rounded-[18px] text-left flex items-center gap-3.5 transition-all active:scale-[0.99] cursor-pointer ${
                      isSelected
                        ? 'border-2 border-[#202320] bg-[#fcfff4] shadow-xs'
                        : 'border border-[#e6e9e5] bg-white hover:border-[#cdd3cc]'
                    }`}
                  >
                    <PersonaBadgeIcon persona={p.id} size="md" />
                    <div className="flex-1 min-w-0">
                      <h3 className="text-[15px] font-bold text-[#202320]">{p.title}</h3>
                      <p className="text-[12.5px] text-[#7b8379] mt-0.5 truncate">{p.description}</p>
                    </div>
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-all ${
                        isSelected
                          ? 'bg-[#202320] text-[#b5f249]'
                          : 'border border-[#d8ddd7] text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="px-4 pb-6 pt-2 space-y-2 bg-[#fbfbfb] shrink-0 border-t border-[#f4f5f4]">
              <button
                type="button"
                disabled={!selectedPersona}
                onClick={() => {
                  setCameFromManualPersona(true);
                  setStep('permissions');
                }}
                className="w-full h-14 rounded-xl bg-[#202320] hover:bg-black disabled:bg-[#e8e8e8] disabled:text-[#a5aca4] text-white text-[15px] font-bold transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                계속하기
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedPersona('general');
                  setCameFromManualPersona(true);
                  setStep('permissions');
                }}
                className="w-full min-h-[44px] py-2 text-center text-[14px] text-[#8c948a] hover:text-[#202320] font-semibold cursor-pointer"
              >
                건너뛰기
              </button>
            </div>
          </motion.div>
        )}

        {/* ================= A-08: 권한 안내 (OS 팝업 미호출) ================= */}
        {step === 'permissions' && (
          <motion.div
            key="a08-permissions"
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            className="w-full h-full max-w-md mx-auto flex flex-col justify-between overflow-hidden"
          >
            <div className="px-4 pt-3 pb-1 shrink-0">
              <button
                type="button"
                onClick={() => setStep(cameFromManualPersona ? 'persona' : 'quiz_result')}
                className="w-10 h-10 -ml-2 rounded-full text-[#202320] hover:bg-[#f4f5f4] flex items-center justify-center cursor-pointer"
                aria-label="뒤로"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 pt-2 pb-6 space-y-6">
              <div>
                <h2 className="text-[26px] font-bold text-[#202320] tracking-[-0.02em] leading-[1.28]">
                  필요할 때 하나씩<br />물어볼게요
                </h2>
                <p className="text-[13.5px] text-[#626961] mt-2 leading-relaxed">
                  해당 기능을 처음 쓸 때만 요청해요 · 선택 권한을 끄고도 도감은 이용할 수 있어요
                </p>
              </div>

              <div className="bg-white rounded-[22px] border border-[#e6e9e5] divide-y divide-[#f2f4f1] shadow-2xs">
                <div className="p-4 flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-[#202320] flex items-center justify-center shrink-0 text-[#b5f249]">
                    <Camera className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[15px] font-bold text-[#202320]">
                      카메라 <span className="text-[12.5px] font-semibold text-[#6d8911]">· 필수</span>
                    </p>
                    <p className="text-[12.5px] text-[#626961] mt-0.5">
                      길에서 만난 생물을 바로 찍어 이름과 해설을 찾아요
                    </p>
                  </div>
                </div>

                <div className="p-4 flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-[#f4fbdd] flex items-center justify-center shrink-0 text-[#5e7a09]">
                    <ImageIcon className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[15px] font-bold text-[#202320]">
                      사진 <span className="text-[12.5px] font-medium text-[#8c948a]">· 선택</span>
                    </p>
                    <p className="text-[12.5px] text-[#626961] mt-0.5">
                      앨범 속 사진으로 도감을 채우고 스티커 카드를 저장해요
                    </p>
                  </div>
                </div>

                <div className="p-4 flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-[#fff1eb] flex items-center justify-center shrink-0 text-[#ef4452]">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[15px] font-bold text-[#202320]">
                      위치 정보 <span className="text-[12.5px] font-medium text-[#8c948a]">· 선택</span>
                    </p>
                    <p className="text-[12.5px] text-[#626961] mt-0.5">
                      내 주변 관찰 지점을 찾고 발견 장소를 지도에 남겨요
                    </p>
                  </div>
                </div>

                <div className="p-4 flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-[#fef8e2] flex items-center justify-center shrink-0 text-[#d97706]">
                    <Bell className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[15px] font-bold text-[#202320]">
                      알림 <span className="text-[12.5px] font-medium text-[#8c948a]">· 선택</span>
                    </p>
                    <p className="text-[12.5px] text-[#626961] mt-0.5">
                      새 뱃지 해금과 내 메모에 달린 댓글 소식을 전해드려요
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 text-[12px] text-[#7b8379] px-1">
                <ShieldCheck className="w-4 h-4 text-[#6d8911] shrink-0" />
                <span>보호종이나 민감한 위치는 공개 지도에서 자동으로 보호돼요</span>
              </div>
            </div>

            <div className="px-4 pb-6 pt-2 bg-[#fbfbfb] shrink-0">
              <button
                type="button"
                onClick={() => setStep('complete')}
                className="w-full h-14 rounded-xl bg-[#202320] hover:bg-black text-white text-[15px] font-bold transition-colors cursor-pointer"
              >
                확인했어요
              </button>
            </div>
          </motion.div>
        )}

        {/* ================= A-12: 시작 완료 (0 / 10칸) ================= */}
        {step === 'complete' && (
          <motion.div
            key="a12-complete"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="relative w-full h-full max-w-md mx-auto flex flex-col justify-between px-4 py-4 overflow-y-auto bg-[#fbfbfb]"
          >
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,rgba(181,242,73,0.18),transparent_62%)]" />

            <div className="relative shrink-0 pt-1">
              <button
                type="button"
                onClick={() => setStep('permissions')}
                className="w-10 h-10 rounded-full bg-white border border-[#e6e9e5] shadow-2xs text-[#202320] flex items-center justify-center cursor-pointer"
                aria-label="뒤로"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            </div>

            <div className="relative my-auto py-5 flex items-center justify-center">
              <motion.div
                initial={{ y: 12, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 250, damping: 22 }}
                className="w-full bg-white rounded-[28px] border border-[#e6e9e5] shadow-[0_18px_42px_rgba(20,24,20,0.08)] px-6 py-8 flex flex-col items-center text-center"
              >
                <div className="flex items-center -space-x-3">
                  <CharacterAvatar
                    characterId={characterId}
                    skinTone={skinTone}
                    sizeClass="w-18 h-18 ring-4 ring-white shadow-sm z-10"
                  />
                  <PersonaBadgeIcon
                    persona={selectedPersona || 'general'}
                    size="lg"
                    className="ring-4 ring-white shadow-sm"
                  />
                </div>

                <p className="text-[12px] font-bold text-[#6d8911] mt-5">
                  나만의 자연 도감이 열렸어요
                </p>
                <h2 className="text-[24px] font-bold text-[#202320] tracking-[-0.02em] mt-1">
                  초보 {activePersonaProfile.title}
                </h2>
                <p className="text-[14px] text-[#626961] mt-1.5">
                  <strong className="text-[#202320]">
                    {nickname.trim() || pendingAccount?.nickname || '탐험가'}
                  </strong>
                  님, 이제 첫 생물을 만나러 갈까요?
                </p>
              </motion.div>
            </div>

            <div className="relative space-y-4 pb-3 shrink-0">
              {/* Empty 0 / 10칸 Gauge Card */}
              <div className="bg-white rounded-[20px] border border-[#e6e9e5] shadow-2xs p-4 space-y-3">
                <div className="flex items-center justify-between text-[14px]">
                  <span className="font-bold text-[#202320]">내 무료 도감 칸</span>
                  <span className="tabular-nums text-[#8c948a]">
                    <strong className="text-[#202320]">0</strong> / {BASE_FREE_SLOTS}칸
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {Array.from({ length: BASE_FREE_SLOTS }).map((_, idx) => (
                    <div
                      key={idx}
                      className={`h-2 rounded-full ${
                        idx === 0 ? 'bg-[#d9ef9f]' : 'bg-[#f0f2ef]'
                      }`}
                    />
                  ))}
                </div>
                <p className="text-[12px] text-[#626961]">
                  {signupAgeGroup !== 'under14' &&
                  referralInput.trim() &&
                  isValidReferralCodeFormat(referralInput.trim())
                    ? '초대 혜택 적용 중 · 첫 생물 기록 시 무료 칸 +1칸 추가'
                    : '생물을 1종 등록할 때마다 카드와 생태 해설이 쌓여요'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (signupAgeGroup === 'under14') {
                    handleFinishOnboarding('lens');
                  } else {
                    setStep('paywall');
                  }
                }}
                className="w-full h-14 rounded-xl bg-[#202320] hover:bg-black text-white text-[15px] font-bold transition-colors cursor-pointer shadow-[0_8px_20px_rgba(32,35,32,0.16)] flex items-center justify-center gap-2"
              >
                <Camera className="w-4 h-4 text-[#b5f249]" />
                <span>첫 생물 포착하러 가기</span>
              </button>
            </div>
          </motion.div>
        )}

        {/* ================= A-22: 요금제 안내 (시작 완료 뒤 · 만 14세 이상만) ================= */}
        {step === 'paywall' && (
          <motion.div
            key="a22-paywall"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="relative w-full h-full max-w-md mx-auto flex flex-col justify-between px-4 pt-3 pb-6 overflow-y-auto bg-[#fbfbfb]"
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-[260px] bg-[radial-gradient(circle_at_50%_26%,rgba(181,242,73,0.16),transparent_65%)]" />

            {/* Top Fan Stage + Top-Left Circular X Button */}
            <div className="relative pt-2 pb-1 shrink-0">
              <button
                type="button"
                onClick={() => handleFinishOnboarding('lens')}
                className="absolute top-0 left-0 z-30 w-10 h-10 rounded-full bg-white border border-[#e6e9e5] shadow-2xs text-[#202320] hover:bg-[#f4f5f4] flex items-center justify-center cursor-pointer"
                aria-label="무료로 시작하기"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="relative flex items-center justify-center h-[196px] mt-1">
                <div className="absolute bottom-2 w-[230px] h-8 rounded-full bg-[#cdd6ca]/75 blur-lg pointer-events-none" />

                <div className="absolute -translate-x-[94px] translate-y-2 -rotate-[10deg] scale-[0.68] z-10 origin-bottom">
                  {renderCollectibleCard({
                    gradId: 'onbPaywallLeft',
                    badgeLabel: 'Plant · No.001',
                    badgeAccent: '#90DB3F',
                    imageSrc: yellowCosmosPhoto,
                    imagePos: 'object-[50%_78%]',
                    koreanName: '노랑코스모스',
                    scientificName: 'Cosmos sulphureus',
                    location: '서울 양재천 둔치',
                  })}
                </div>

                <div className="absolute translate-x-[94px] translate-y-2 rotate-[8deg] scale-[0.68] z-10 origin-bottom">
                  {renderCollectibleCard({
                    gradId: 'onbPaywallRight',
                    badgeLabel: 'Insect · No.008',
                    badgeAccent: '#F3C75E',
                    imageSrc: monarchButterflyPhoto,
                    koreanName: '제주왕나비',
                    scientificName: 'Danaus plexippus',
                    location: '제주 곶자왈',
                  })}
                </div>

                <div className="relative z-20 scale-[0.76] origin-center">
                  {renderCollectibleCard({
                    gradId: 'onbPaywallCenter',
                    badgeLabel: 'Bird · No.012',
                    badgeAccent: '#7BC0F8',
                    imageSrc: KINGFISHER_PHOTO,
                    koreanName: '물총새',
                    scientificName: 'Alcedo atthis',
                    location: '서울 양재천 둔치',
                    featured: true,
                  })}
                </div>
              </div>
            </div>

            {/* Headline & Benefits */}
            <div className="relative space-y-4 my-auto py-1">
              <div className="mx-1 px-3 py-2 rounded-xl bg-[#181a18] text-white flex items-center justify-between shadow-xs">
                <span className="text-[11.5px] font-bold text-[#c4eb43] flex items-center gap-1">
                  <span>⚡</span>
                  <span>얼리버드 특별 혜택 · 연간 27% 할인</span>
                </span>
                <span className="text-[10.5px] text-white/75 font-medium">
                  누적 1.2만명 선택
                </span>
              </div>

              <div className="text-center space-y-1">
                <p className="text-[11px] font-bold text-[#526b07] tracking-wide">
                  MOALOG PRO PASS
                </p>
                <h2 className="text-[24px] font-bold text-[#181a18] tracking-tight text-balance">
                  만난 생물, 전부 내 도감에
                </h2>
                <p className="text-[13px] text-[#535952]">
                  무료 {BASE_FREE_SLOTS}칸 이후에도 제한 없이 도감을 채워요
                </p>
              </div>

              {/* Clean 2x2 benefit grid without heavy nested box clutter */}
              <div className="grid grid-cols-2 gap-2 px-1">
                {[
                  { icon: BookOpen, label: '도감 칸 무제한 수집' },
                  { icon: Disc, label: 'Live 3초 모션·영상 편집' },
                  { icon: Download, label: '촬영 앨범 30일 보관' },
                  { icon: MessageCircle, label: '척척박사 무제한 질문' },
                ].map((item) => {
                  const IconComp = item.icon;
                  return (
                    <div
                      key={item.label}
                      className="flex items-center gap-2 rounded-xl bg-white border border-[#e4e7e2] px-2.5 py-2.5"
                    >
                      <span className="w-7 h-7 rounded-lg bg-[#f4fbdd] flex items-center justify-center text-[#526b07] shrink-0">
                        <IconComp className="w-3.5 h-3.5" />
                      </span>
                      <span className="text-[12px] font-bold text-[#181a18] leading-tight break-keep">
                        {item.label}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* 3 Clean Plan Cards matching SubscriptionModal */}
              <div className="space-y-2 pt-1">
                {[
                  {
                    id: 'yearly' as const,
                    label: '연간 구독',
                    price: '29,000원 / 년',
                    strike: '39,600원',
                    sub: '월 2,417원꼴 · 모든 PRO 혜택',
                    badge: '27% 할인 · 인기',
                    badgeStyle: 'bg-[#c4eb43] text-[#181a18]',
                  },
                  {
                    id: 'lifetime' as const,
                    label: '영구 이용권',
                    price: '58,000원',
                    sub: '한 번 결제로 평생 무제한 소장',
                    badge: '평생 소장',
                    badgeStyle: 'bg-[#eef5d8] text-[#526b07]',
                  },
                  {
                    id: 'monthly' as const,
                    label: '월 구독',
                    price: '3,300원 / 월',
                    sub: '매달 결제 · 언제든 해지 가능',
                  },
                ].map((plan) => {
                  const isSelected = selectedPlan === plan.id;
                  return (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => setSelectedPlan(plan.id)}
                      className={`w-full px-3.5 py-3 rounded-[18px] text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#fcfff3] border-2 border-[#181a18] shadow-[0_4px_12px_rgba(24,26,24,0.06)]'
                          : 'bg-white border border-[#e4e7e2] hover:border-[#cfd5cc]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                            isSelected
                              ? 'bg-[#181a18] text-[#c4eb43]'
                              : 'border-2 border-[#cfd5cc] bg-white'
                          }`}
                        >
                          {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[14px] font-bold text-[#181a18] whitespace-nowrap">
                              {plan.label}
                            </span>
                            {plan.badge && (
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-bold whitespace-nowrap ${plan.badgeStyle}`}
                              >
                                {plan.badge}
                              </span>
                            )}
                          </div>
                          <p className="text-[11.5px] text-[#535952] mt-0.5 tabular-nums truncate">
                            {plan.sub}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-[14.5px] font-bold text-[#181a18] tabular-nums whitespace-nowrap block">
                          {plan.price}
                        </span>
                        {plan.strike && (
                          <span className="text-[10.5px] text-[#7f877d] line-through tabular-nums block">
                            {plan.strike}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="relative space-y-2 pt-2 shrink-0">
              <button
                type="button"
                onClick={() => handleFinishOnboarding('lens', selectedPlan)}
                className="w-full h-14 rounded-2xl bg-[#181a18] hover:bg-black text-white text-[15px] font-bold transition-colors cursor-pointer shadow-[0_8px_20px_rgba(24,26,24,0.14)]"
              >
                {selectedPlan === 'yearly'
                  ? '연간 구독 시작하기 · 월 2,417원'
                  : selectedPlan === 'monthly'
                  ? '월 구독 시작하기 · 월 3,300원'
                  : '영구 이용권 시작하기 · 58,000원'}
              </button>
              <button
                type="button"
                onClick={() => handleFinishOnboarding('lens')}
                className="w-full min-h-[40px] text-center text-[12.5px] font-semibold text-[#535952] hover:text-[#181a18] cursor-pointer"
              >
                일단 무료 {BASE_FREE_SLOTS}칸으로 먼저 시작할게요
              </button>
              <p className="text-[11px] text-[#7f877d] text-center">
                {selectedPlan === 'yearly'
                  ? '해마다 자동 갱신 · 모은 도감은 해지 후에도 평생 보관돼요'
                  : selectedPlan === 'monthly'
                  ? '매달 자동 갱신 · 모은 도감은 해지 후에도 평생 보관돼요'
                  : '1회 결제로 평생 이용 · 추가 비용이 없어요'}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================= A-03 / A-03s / A-03b / A-03c / A-03d / A-03e Auth Sheet ================= */}
      <AnimatePresence>
        {authSheetMode && (
          <div
            className="fixed inset-0 z-70 bg-black/55 backdrop-blur-xs flex items-end justify-center"
            onClick={() => {
              if (authSheetMode !== 'loading') setAuthSheetMode(null);
            }}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 320 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-t-[28px] max-w-md w-full p-6 shadow-2xl space-y-5 pb-8 border-t border-[#e6e9e5]"
            >
              <div className="w-9 h-1 rounded-full bg-[#d2d7d1] mx-auto -mt-2" />

              {(authSheetMode === 'login' || authSheetMode === 'signup_select') && (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <h4 className="text-[20px] font-bold text-[#202320]">
                        {authSheetMode === 'login'
                          ? '다시 만나서 반가워요'
                          : '어떤 계정으로 시작할까요?'}
                      </h4>
                      <p className="text-[13px] text-[#626961]">
                        {authSheetMode === 'login'
                          ? '가입했던 계정으로 로그인해 주세요'
                          : '계정을 연결하면 도감과 기록이 안전하게 보관돼요'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAuthSheetMode(null)}
                      className="w-9 h-9 rounded-full bg-[#f4f5f4] text-[#626961] hover:text-[#202320] flex items-center justify-center shrink-0 cursor-pointer"
                      aria-label="닫기"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="space-y-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => handleSelectAuthProvider('google', authSheetMode)}
                      className="w-full h-14 px-4 rounded-xl border border-[#e6e9e5] bg-white hover:bg-[#f4f5f4] text-[#202320] text-[15px] font-bold flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                        <path
                          fill="#4285F4"
                          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                        />
                      </svg>
                      <span>Google로 계속하기</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSelectAuthProvider('apple', authSheetMode)}
                      className="w-full h-14 px-4 rounded-xl bg-black hover:bg-[#202320] text-white text-[15px] font-bold flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <span className="text-base leading-none"></span>
                      <span>Apple로 계속하기</span>
                    </button>
                  </div>

                  <p className="text-[12px] text-[#8c948a] text-center">
                    {authSheetMode === 'login'
                      ? '내 도감과 기록을 바로 불러와요'
                      : '연결한 계정으로 기록이 안전하게 저장돼요'}
                  </p>
                </>
              )}

              {authSheetMode === 'loading' && (
                <div className="py-10 flex flex-col items-center text-center space-y-3">
                  <div className="w-10 h-10 rounded-full border-3 border-black border-t-transparent animate-spin" />
                  <p className="text-[18px] font-bold text-[#202320]">{authLoadingText}</p>
                  <p className="text-[13px] text-[#8c948a]">잠시만 기다려 주세요</p>
                </div>
              )}

              {authSheetMode === 'error' && (
                <div className="py-4 text-center space-y-4">
                  <div className="w-12 h-12 rounded-full bg-[#fff1eb] text-[#ff5100] flex items-center justify-center mx-auto">
                    <AlertCircle className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-[18px] font-bold text-[#202320]">로그인하지 못했어요</h4>
                    <p className="text-[13px] text-[#626961]">다시 시도해 주세요</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAuthSheetMode('login')}
                    className="w-full h-13 rounded-xl bg-black text-white text-[14px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>다시 시도</span>
                  </button>
                </div>
              )}

              {authSheetMode === 'already_registered' && (
                <div className="py-4 text-center space-y-4">
                  <h4 className="text-[18px] font-bold text-[#202320]">이미 가입한 계정이에요</h4>
                  <p className="text-[13px] text-[#626961]">
                    기존 도감과 기록으로 바로 들어갈까요?
                  </p>
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => handleSelectAuthProvider(lastTriedProvider, 'login')}
                      className="w-full h-13 rounded-xl bg-black text-white text-[14px] font-bold cursor-pointer"
                    >
                      기존 계정으로 로그인
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuthSheetMode('signup_select')}
                      className="w-full py-2 text-[13px] text-[#8c948a] font-semibold cursor-pointer"
                    >
                      다른 계정 고르기
                    </button>
                  </div>
                </div>
              )}

              {authSheetMode === 'expired' && (
                <div className="py-4 text-center space-y-4">
                  <h4 className="text-[18px] font-bold text-[#202320]">로그인이 만료되었어요</h4>
                  <p className="text-[13px] text-[#626961]">보안을 위해 다시 로그인해 주세요</p>
                  <button
                    type="button"
                    onClick={() => setAuthSheetMode('login')}
                    className="w-full h-13 rounded-xl bg-black text-white text-[14px] font-bold cursor-pointer"
                  >
                    다시 로그인하기
                  </button>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ================= A-04e: 캐릭터 고르기 시트 ================= */}
      <CharacterPickerSheet
        isOpen={isCharacterSheetOpen}
        initialCharacterId={characterId}
        initialSkinTone={skinTone}
        onClose={() => setIsCharacterSheetOpen(false)}
        onConfirm={(nextId, nextTone) => {
          setCharacterId(nextId);
          setSkinTone(nextTone);
          setIsCharacterSheetOpen(false);
        }}
      />

      {/* ================= A-10 & A-11: 약관 / 개인정보 전문 모달 ================= */}
      <AnimatePresence>
        {legalModal && (
          <div
            className="fixed inset-0 z-80 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setLegalModal(null)}
          >
            <motion.div
              initial={{ y: 32, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 32, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-t-[28px] sm:rounded-[28px] max-w-md w-full max-h-[86vh] flex flex-col overflow-hidden border border-[#e6e9e5]"
            >
              <div className="w-9 h-1 rounded-full bg-[#d2d7d1] mx-auto mt-2.5 shrink-0" />
              <div className="px-5 py-3 flex items-center justify-between shrink-0">
                <button
                  type="button"
                  onClick={() => setLegalModal(null)}
                  className="w-9 h-9 rounded-full bg-[#f4f5f4] text-[#202320] flex items-center justify-center cursor-pointer"
                  aria-label="닫기"
                >
                  <X className="w-4 h-4" />
                </button>
                <h3 className="text-[16px] font-bold text-[#202320]">
                  {legalModal === 'terms' ? '회원 이용약관' : '개인정보 수집/이용'}
                </h3>
                <div className="w-9" />
              </div>

              <div className="flex-1 overflow-y-auto px-5 pt-2 pb-6 space-y-5 text-[13.5px] text-[#3e443d] leading-[1.65]">
                <p className="text-[15px] font-bold text-[#202320]">최종 수정일 26.12.14</p>
                {legalModal === 'terms' ? (
                  <>
                    <p>
                      모아로그 서비스를 이용해 주셔서 감사합니다. 본 약관은 모아로그 앱(이하 &lsquo;서비스&rsquo;)을 이용하는 회원과 모아로그 사이의 권리와 의무, 그리고 Anthropic 미성년자 AI 안전 가이드라인 준수 사항을 정합니다.
                    </p>
                    <div className="space-y-1.5">
                      <p className="font-bold text-[#202320]">1. 서비스 및 AI 제공 고지</p>
                      <p>
                        회원이 촬영하거나 올린 사진으로 생물의 이름과 생태 정보를 알려 주고 도감·리포트·뱃지·탐험맵을 제공합니다. AI 분석 및 척척박사 응답은 Anthropic 상업용 API(Claude Haiku)로 생성되며, 참고용 정보로서 현장 안전과 전문가 확인이 우선합니다.
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <p className="font-bold text-[#202320]">2. 연령 확인 및 미성년자 보호 (만 14세·만 18세 미만)</p>
                      <p>
                        Google·Apple 로그인은 생년월일 및 연령 정보를 제공하지 않으므로, 회원가입 단계에서 직접 연령과 약관 동의를 확인합니다. 만 14세 미만은 법정대리인(보호자) 동의 후 가입할 수 있으며 탐험맵 메모 쓰기, 외부 공유, 랭킹 노출이 제한됩니다. 만 18세 미만 미성년자 계정은 Anthropic 미성년자 가이드라인에 따라 유해·자해·성인·위험 채집 질문을 자동 차단하고 야생 안전 수칙을 안내하며, 부적절한 AI 답변은 즉시 신고할 수 있습니다.
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <p className="font-bold text-[#202320]">3. 콘텐츠</p>
                      <p>
                        회원이 올린 사진과 메모의 권리는 회원에게 있습니다. 서비스 제공과 공유 기능에 필요한 범위에서만 사용하며, 탐험맵에 공개한 내용은 다른 회원이 볼 수 있습니다.
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <p className="font-bold text-[#202320]">4. 이용권과 결제</p>
                      <p>
                        무료는 도감 {BASE_FREE_SLOTS}칸이며 촬영은 제한이 없습니다. 이용권은 도감 칸 제한 해제와 추가 기능을 제공하며, 한 번이라도 구독하면 모은 도감은 평생 보관됩니다.
                      </p>
                    </div>
                  </>
                ) : (
                  <>
                    <p>
                      모아로그(이하 &lsquo;회사&rsquo;)는 회원의 개인정보와 아동·청소년의 안전을 소중하게 다루며, 개인정보보호법 및 Anthropic 미성년자 안전 정책을 준수합니다.
                    </p>
                    <div className="space-y-1.5">
                      <p className="font-bold text-[#202320]">1. 수집하는 항목</p>
                      <p>
                        필수: Google 또는 Apple 계정 식별자·이메일(연령 정보는 소셜 로그인에서 제공되지 않아 가입 시 직접 확인), 연령 구분(만 14세 미만·만 14세 이상, 별도 생년월일 미수집), 닉네임, 촬영·업로드 사진. 만 14세 미만인 경우 보호자(법정대리인) 동의 여부를 추가로 확인합니다. 선택: 위치 정보(관찰 장소 기록), 알림 수신 정보, 마케팅 수신 동의 여부(만 14세 미만 제외).
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <p className="font-bold text-[#202320]">2. 이용 목적</p>
                      <p>
                        생물 식별, 도감·리포트·뱃지 제공, 연령대별 안전 필터링, 탐험맵 표시, 이용권 결제 확인, 공지와 고객 지원에 사용합니다.
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <p className="font-bold text-[#202320]">3. 보관과 삭제</p>
                      <p>
                        회원이 계정을 삭제하면 도감·사진·메모·랭킹 기록을 모두 삭제합니다. 결제 기록은 관련 법령에 따라 정해진 기간 동안 보관합니다.
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <p className="font-bold text-[#202320]">4. AI 처리 위탁 (Anthropic 상업용 API) 및 비식별 보호</p>
                      <p>
                        생물 식별 및 생태 질의 응답을 위해 사진·질문 텍스트가 Anthropic(Claude Haiku 상업용 API)으로 전달될 수 있으나, Anthropic의 상업용 API 정책상 기본적으로 기초 AI 모델 학습에 사용되지 않습니다. 업로드 사진의 EXIF 위치 정보는 사전 제거되며, 만 14세 미만 계정은 GPS 좌표·관찰 일시·개인 메모를 AI에 전송하지 않고 채팅 내 전화번호·이메일 등 개인정보를 자동 차단합니다.
                      </p>
                    </div>
                  </>
                )}
              </div>

              <div className="px-5 py-4 border-t border-[#e6e9e5] shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (legalModal === 'terms') setAgreeTerms(true);
                    else setAgreePrivacy(true);
                    setLegalModal(null);
                  }}
                  className="w-full h-13 rounded-xl bg-black text-white text-[14px] font-bold cursor-pointer"
                >
                  동의하고 닫기
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Specimen, SpeciesEcologyDetail, UserStats, UserAccount } from '../types';
import { SPECIES_ECOLOGY_ENCYCLOPEDIA } from '../data/hotspots';
import { getUnder14DesignFlags } from '../utils/levelPolicy';
import { getSpeciesPrimaryName } from '../utils/speciesNameHelper';
import { hasAiDataConsent, persistAiDataConsent } from '../utils/aiConsent';
import {
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Volume2,
  Apple,
  MapPin,
  Search,
  ArrowUp,
  BookOpen,
  ExternalLink,
  Leaf,
  Sparkles,
  Check,
  MoreVertical,
  ShieldCheck,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ProUpsellContext } from './SubscriptionModal';

interface AiChatbotModalProps {
  specimen: Specimen;
  ecoDetail?: SpeciesEcologyDetail | null;
  userStats?: UserStats;
  userAccount?: UserAccount;
  gbifUsageKey?: number;
  inatTaxonId?: number;
  onClose: () => void;
  onOpenEncyclopedia?: () => void;
  onOpenSubscriptionModal?: (context?: ProUpsellContext) => void;
  onUpdateStats?: (patch: Partial<UserStats>) => void;
  onUpdateAccount?: (patch: Partial<UserAccount>) => void;
  onAskedQuestion?: () => void;
}

interface DoctorSourceItem {
  id: string;
  type: 'encyclopedia' | 'external';
  title: string;
  subtitle: string;
  url?: string;
}

interface ChatMessage {
  id: string;
  sender: 'ai' | 'user';
  headline?: string;
  text: string;
  followUps?: string[];
  sources?: DoctorSourceItem[];
  questionPrompt?: string;
  reported?: boolean;
}

type ActiveSheet =
  | { type: 'paywall' }
  | { type: 'sources'; sources: DoctorSourceItem[] }
  | { type: 'report'; message: ChatMessage }
  | { type: 'ai_consent'; pendingQuery: string }
  | { type: 'ai_privacy' }
  | null;

const REPORT_REASONS = [
  '사실과 달라요',
  '위험한 내용이에요',
  '부적절한 표현이 있어요',
  '기타',
] as const;

function formatCapturePillLabel(specimen: Specimen, speciesName: string): string {
  const obsList = Array.isArray(specimen.observations) ? specimen.observations : [];
  const validDate = obsList.find((obs) => obs?.date && obs.date.trim().length > 0)?.date?.trim();

  if (specimen.isCollected && validDate) {
    const match = validDate.match(/(?:\d{4}[.\-/]\s*)?(\d{1,2})[.\-/]\s*(\d{1,2})/);
    if (match) {
      const month = Number(match[1]);
      const day = Number(match[2]);
      if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
        return `${speciesName} · ${month}월 ${day}일 포착`;
      }
    }
    return `${speciesName} · ${validDate} 포착`;
  }

  return specimen.scientificName
    ? `${speciesName} · ${specimen.scientificName}`
    : speciesName;
}

function buildStarterCards(specimen: Specimen): Array<{
  id: string;
  label: string;
  query: string;
  iconBg: string;
  kind: 'trait' | 'diet' | 'habitat' | 'compare';
}> {
  const cat = specimen.category;

  const traitCard =
    cat === 'birds'
      ? { label: '왜 그렇게\n울음소리를 내요?', query: '왜 그렇게 울음소리를 내나요?' }
      : cat === 'plants'
      ? { label: '꽃과 잎은\n언제 잘 보여요?', query: '꽃과 잎이 가장 잘 보이는 시기와 특징은 무엇인가요?' }
      : cat === 'fungi'
      ? { label: '만지거나 먹어도\n안전한가요?', query: '야생에서 만지거나 먹어도 안전한가요?' }
      : cat === 'insects' || cat === 'amphibians'
      ? { label: '어떤 소리와\n행동을 보이나요?', query: '대표적인 소리와 행동 특징이 궁금해요.' }
      : { label: '가장 눈에 띄는\n행동 특징은 뭐예요?', query: '가장 눈에 띄는 행동과 생태 특징은 무엇인가요?' };

  const dietCard =
    cat === 'plants'
      ? { label: '계절마다 어떻게\n자라고 변해요?', query: '계절마다 어떻게 자라고 변하나요?' }
      : cat === 'fungi'
      ? { label: '숲에서 어떤\n양분을 먹고 살아요?', query: '어디에서 양분을 얻고 어떤 역할을 하나요?' }
      : { label: '계절마다 주로\n뭘 먹고 살아요?', query: '계절에 따라 주로 무엇을 먹나요?' };

  const habitatCard = {
    label: '어디에 가면\n또 볼 수 있어요?',
    query: '어디에 가면 또 관찰할 수 있을까요?',
  };

  const compareCard =
    cat === 'birds' || cat === 'mammals' || cat === 'insects'
      ? { label: '암컷과 수컷,\n비슷한 종 구별법은?', query: '암컷과 수컷이나 비슷한 종과 어떻게 구별하나요?' }
      : { label: '닮은 다른 종과\n어떻게 구별해요?', query: '비슷하게 생긴 다른 종과 어떻게 구별하나요?' };

  return [
    { id: 'trait', ...traitCard, iconBg: 'bg-[#efeafd]', kind: 'trait' },
    { id: 'diet', ...dietCard, iconBg: 'bg-[#fbece6]', kind: 'diet' },
    { id: 'habitat', ...habitatCard, iconBg: 'bg-[#e6f6ec]', kind: 'habitat' },
    { id: 'compare', ...compareCard, iconBg: 'bg-[#e8f0fc]', kind: 'compare' },
  ];
}

export const AiChatbotModal: React.FC<AiChatbotModalProps> = ({
  specimen,
  ecoDetail: propEcoDetail,
  userStats,
  userAccount,
  gbifUsageKey,
  inatTaxonId,
  onClose,
  onOpenEncyclopedia,
  onOpenSubscriptionModal,
  onUpdateStats,
  onAskedQuestion,
}) => {
  const { under14, minor: isMinor } = getUnder14DesignFlags(userAccount);
  const isProUser = Boolean(userStats?.isProUser);
  const isAiChatEnabled = userStats?.aiAssistantEnabled !== false;
  const isAiChatConsentAccepted = Boolean(
    userStats?.aiChatConsentAccepted || hasAiDataConsent(userStats)
  );

  const speciesName = getSpeciesPrimaryName(specimen, userStats?.language) || specimen.koreanName;
  const currentPhoto =
    specimen.observations?.[0]?.photoUrl || specimen.originalImage || specimen.stickerImage || '';

  const staticEcoDetail = SPECIES_ECOLOGY_ENCYCLOPEDIA.find(
    (e) => e.koreanName === specimen.koreanName
  );
  const ecoDetail = propEcoDetail || staticEcoDetail;

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [failedQuery, setFailedQuery] = useState<string | null>(null);
  const [selectedReportReason, setSelectedReportReason] = useState<string>(REPORT_REASONS[0]);
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);
  const [localToast, setLocalToast] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [activeSheet, setActiveSheet] = useState<ActiveSheet>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setLocalToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setLocalToast(null);
      toastTimerRef.current = null;
    }, 2400);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading, failedQuery]);

  const realSources = useMemo<DoctorSourceItem[]>(() => {
    const items: DoctorSourceItem[] = [
      {
        id: 'moalog-encyclopedia',
        type: 'encyclopedia',
        title: '모아로그 백과',
        subtitle: `${speciesName} 백과 보기`,
      },
    ];

    if (gbifUsageKey) {
      items.push({
        id: 'gbif',
        type: 'external',
        title: 'GBIF 생물다양성정보',
        subtitle: '누리집에서 열기',
        url: `https://www.gbif.org/species/${gbifUsageKey}`,
      });
    } else if (inatTaxonId) {
      items.push({
        id: 'inat',
        type: 'external',
        title: 'iNaturalist 종 정보',
        subtitle: '누리집에서 열기',
        url: `https://www.inaturalist.org/taxa/${inatTaxonId}`,
      });
    } else if (specimen.wikiUrl && /^https?:\/\//i.test(specimen.wikiUrl)) {
      items.push({
        id: 'wiki',
        type: 'external',
        title: '위키백과',
        subtitle: '누리집에서 열기',
        url: specimen.wikiUrl,
      });
    } else if (specimen.koreanName) {
      items.push({
        id: 'nibr',
        type: 'external',
        title: '국립생물자원관',
        subtitle: '누리집에서 열기',
        url: `https://species.nibr.go.kr/home/mainHome.do?searchKeyword=${encodeURIComponent(
          specimen.koreanName
        )}`,
      });
    }

    return items;
  }, [speciesName, gbifUsageKey, inatTaxonId, specimen.wikiUrl, specimen.koreanName]);

  const starterCards = useMemo(() => buildStarterCards(specimen), [specimen]);
  const capturePillLabel = useMemo(
    () => formatCapturePillLabel(specimen, speciesName),
    [specimen, speciesName]
  );

  // Sync gate check before sending any question
  const checkPreSendGate = (pendingQuery: string): boolean => {
    if (!isProUser) {
      setActiveSheet({ type: 'paywall' });
      return false;
    }
    if (!isAiChatEnabled) {
      setActiveSheet({ type: 'ai_privacy' });
      return false;
    }
    if (userStats && !isAiChatConsentAccepted) {
      setActiveSheet({ type: 'ai_consent', pendingQuery });
      return false;
    }
    return true;
  };

  // Minor Privacy Rule: Never send photos, GPS/location, or personal user info to Claude Haiku.
  const requestDoctorAnswer = async (query: string, baseMessages: ChatMessage[]) => {
    setIsLoading(true);
    setFailedQuery(null);

    try {
      const historyPayload = baseMessages
        .slice(-6)
        .map((m) => ({
          sender: m.sender,
          text: m.sender === 'ai' && m.headline ? `${m.headline} - ${m.text}` : m.text,
        }));

      const res = await fetch('/api/species-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          isUnder14: under14,
          isMinor,
          koreanName: specimen.koreanName,
          scientificName: specimen.scientificName,
          englishName: specimen.englishName || ecoDetail?.englishName || '',
          category: specimen.category,
          family: specimen.family || ecoDetail?.family || '',
          habitatType: specimen.habitatType || '',
          habitat: ecoDetail?.habitat || '',
          seasonality: ecoDetail?.seasonality || '',
          keyIdentification: ecoDetail?.keyIdentification || '',
          tags: ecoDetail?.tags || specimen.traitChips || [],
          status: ecoDetail?.status || '',
          language: userStats?.language || 'ko',
          question: query,
          history: historyPayload,
        }),
      });

      const data = await res.json().catch(() => null);
      const answerBody =
        typeof data?.body === 'string' && data.body.trim()
          ? data.body.trim()
          : typeof data?.answer === 'string'
          ? data.answer.trim()
          : '';

      if (!res.ok || !data?.success || !answerBody) {
        throw new Error(data?.error || '답변 생성 실패');
      }

      const headline =
        typeof data?.headline === 'string' && data.headline.trim()
          ? data.headline.trim()
          : `${speciesName} 생태 안내`;

      const followUps = Array.isArray(data?.followUps)
        ? data.followUps
            .filter((q: unknown) => typeof q === 'string' && q.trim().length > 0)
            .map((q: string) => q.trim())
            .slice(0, 2)
        : [];

      const aiMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        sender: 'ai',
        headline,
        text: answerBody,
        followUps,
        sources: realSources,
        questionPrompt: query,
      };

      setMessages((prev) => [...prev, aiMsg]);
      onAskedQuestion?.();
    } catch {
      setFailedQuery(query);
    } finally {
      setIsLoading(false);
    }
  };

  const submitValidatedQuery = (query: string, clearInput: boolean) => {
    if (
      under14 &&
      (/01[016789][-.\s]?\d{3,4}[-.\s]?\d{4}|0\d{1,2}[-.\s]\d{3,4}[-.\s]\d{4}/.test(query) ||
        /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(query) ||
        /\b\d{6}[-\s]?[1-4]\d{6}\b/.test(query))
    ) {
      showToast('이름 · 학교 · 전화번호 · 이메일은 적지 마세요');
      return;
    }

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: query,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    if (clearInput) {
      setInputText('');
    }
    void requestDoctorAnswer(query, messages);
  };

  const handleSend = (overrideText?: string) => {
    if (isLoading) return;
    const query = (overrideText ?? inputText).trim();
    if (!query) return;

    if (!checkPreSendGate(query)) return;

    submitValidatedQuery(query, !overrideText);
  };

  const handleRetry = () => {
    if (!failedQuery || isLoading) return;
    if (!checkPreSendGate(failedQuery)) return;
    void requestDoctorAnswer(failedQuery, messages);
  };

  const handleSubmitReport = async (targetMsg: ChatMessage) => {
    if (isSubmittingReport) return;
    setIsSubmittingReport(true);
    try {
      const res = await fetch('/api/doctor/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reason: selectedReportReason,
          speciesName: specimen.koreanName,
          question: targetMsg.questionPrompt || '',
          headline: targetMsg.headline || '',
          answer: targetMsg.text,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || '신고 실패');
      }

      setMessages((prev) =>
        prev.map((m) => (m.id === targetMsg.id ? { ...m, reported: true } : m))
      );
      setActiveSheet(null);
      showToast('신고가 접수되었어요');
    } catch {
      showToast('신고 전송에 실패했어요. 잠시 후 다시 시도해 주세요');
    } finally {
      setIsSubmittingReport(false);
    }
  };

  const renderCardIcon = (kind: 'trait' | 'diet' | 'habitat' | 'compare') => {
    if (kind === 'trait') {
      return specimen.category === 'plants' ? (
        <Leaf className="w-4 h-4 text-[#202320]" />
      ) : specimen.category === 'fungi' ? (
        <Sparkles className="w-4 h-4 text-[#202320]" />
      ) : (
        <Volume2 className="w-4 h-4 text-[#202320]" />
      );
    }
    if (kind === 'diet') {
      return specimen.category === 'plants' || specimen.category === 'fungi' ? (
        <Leaf className="w-4 h-4 text-[#202320]" />
      ) : (
        <Apple className="w-4 h-4 text-[#202320]" />
      );
    }
    if (kind === 'habitat') {
      return <MapPin className="w-4 h-4 text-[#202320]" />;
    }
    return <Search className="w-4 h-4 text-[#202320]" />;
  };

  const hasConversation = messages.length > 0;
  const lastAiIndex = (() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].sender === 'ai') return i;
    }
    return -1;
  })();

  return (
    <div
      id="doctor-chat-modal"
      className="fixed inset-0 z-[80] bg-black/35 backdrop-blur-xs flex justify-center select-none"
    >
      <div className="relative w-full max-w-md h-full bg-[#fcfcfc] flex flex-col overflow-hidden shadow-2xl">
        {/* Top Ambient Lavender-Ice Wash */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_90%_75%_at_50%_0%,rgba(218,225,255,0.58)_0%,rgba(237,241,255,0.22)_55%,rgba(252,252,252,0)_100%)]"
        />
        {/* Bottom Subtle Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#eef2ff]/65 via-[#fcfcfc]/85 to-transparent"
        />

        {/* Header Bar */}
        <header className="relative z-10 h-14 px-4 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={() => {
              if (hasConversation || Boolean(failedQuery)) {
                setMessages([]);
                setFailedQuery(null);
                setIsLoading(false);
                setActiveSheet(null);
                setInputText('');
                return;
              }
              onClose();
            }}
            aria-label="뒤로"
            className="w-10 h-10 rounded-full bg-white shadow-[0_2px_10px_rgba(0,0,0,0.06)] border border-black/[0.04] flex items-center justify-center text-[#202320] hover:bg-[#f5f6f5] active:scale-95 transition-all cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5 stroke-[2.2]" />
          </button>
          <h1 className="text-[15px] font-bold text-[#202320] tracking-tight">척척박사</h1>
          <button
            type="button"
            onClick={() => setActiveSheet({ type: 'ai_privacy' })}
            aria-label="척척박사 AI 데이터 설정"
            className="w-10 h-10 rounded-full bg-white shadow-[0_2px_10px_rgba(0,0,0,0.06)] border border-black/[0.04] flex items-center justify-center text-[#535952] hover:bg-[#f5f6f5] active:scale-95 transition-all cursor-pointer"
          >
            <MoreVertical className="w-4.5 h-4.5" />
          </button>
        </header>

        {/* Scrollable Content Area */}
        <div className="relative z-10 flex-1 overflow-y-auto px-5 pb-4 scrollbar-none">
          {!hasConversation ? (
            /* C-19a: Empty / Welcome Screen */
            <div className="min-h-full flex flex-col justify-between pt-5 pb-2">
              <div className="flex flex-col items-center">
                <div className="relative">
                  <div className="w-[156px] h-[156px] rounded-[28px] overflow-hidden bg-[#eceeed] shadow-[0_12px_32px_rgba(0,0,0,0.08)] flex items-center justify-center">
                    {currentPhoto && !heroImgFailed ? (
                      <img
                        src={currentPhoto}
                        alt={speciesName}
                        referrerPolicy="no-referrer"
                        onError={() => setHeroImgFailed(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-[#eef2ff] to-[#e6f6ec] flex flex-col items-center justify-center text-[#626961] gap-1.5 px-3 text-center">
                        <GraduationCap className="w-9 h-9 text-[#3b3f4c]" />
                        <span className="text-[12px] font-semibold truncate max-w-full">
                          {speciesName}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="absolute -bottom-2 -right-2 w-10 h-10 rounded-full bg-[#e6eafb] border-2 border-white shadow-sm flex items-center justify-center">
                    <GraduationCap className="w-5 h-5 fill-[#181a18] text-[#181a18]" />
                  </div>
                </div>

                <h2 className="mt-5 text-center text-[25px] font-extrabold text-[#202320] leading-[1.3] tracking-tight text-balance">
                  {speciesName},
                  <br />
                  뭐가 궁금해요?
                </h2>
              </div>

              {/* 2x2 Starter Cards or Reactivation Card */}
              {!isAiChatEnabled ? (
                <div className="mt-7 bg-white rounded-[22px] border border-[#e6e9e5] p-5 space-y-3.5 shadow-[0_2px_12px_rgba(0,0,0,0.03)] text-center">
                  <div className="w-10 h-10 rounded-full bg-[#f4f5f4] text-[#535952] flex items-center justify-center mx-auto">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-[15px] font-bold text-[#202320]">
                      척척박사 AI 질문 전송이 꺼져 있어요
                    </h3>
                    <p className="text-[12.5px] text-[#626961] leading-[1.55] break-keep">
                      생물 식별과 도감 기록은 그대로 쓸 수 있어요. 궁금한 점을 물어보려면 AI 질문 전송을 다시 켜 주세요.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateStats?.({ aiAssistantEnabled: true, aiChatConsentAccepted: true });
                      showToast('척척박사 AI 질문 전송이 켜졌어요');
                    }}
                    className="w-full h-11 rounded-[14px] bg-black hover:bg-[#202320] text-white text-[13.5px] font-bold cursor-pointer transition-colors"
                  >
                    다시 켜고 질문하기
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5 mt-7">
                  {starterCards.map((card) => (
                    <button
                      key={card.id}
                      type="button"
                      disabled={isLoading}
                      onClick={() => handleSend(card.query)}
                      className="bg-white hover:bg-[#fafbfa] active:scale-[0.98] rounded-[20px] border border-[#e6e9e5] p-3.5 text-left flex flex-col justify-between gap-3 min-h-[112px] transition-all shadow-[0_1px_4px_rgba(0,0,0,0.02)] cursor-pointer disabled:opacity-50"
                    >
                      <span
                        className={`w-9 h-9 rounded-full ${card.iconBg} flex items-center justify-center shrink-0`}
                      >
                        {renderCardIcon(card.kind)}
                      </span>
                      <span className="text-[13.5px] font-semibold text-[#202320] leading-[1.38] whitespace-pre-line break-keep">
                        {card.label}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            /* C-19b / C-19b3 / C-19g / C-19k / C-19d: Active Conversation */
            <div className="space-y-5 pt-1">
              {/* Top Floating Context Pill */}
              <div className="sticky top-0 z-20 flex justify-center py-1 pointer-events-none">
                <div className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-white/95 backdrop-blur-sm border border-[#e6e9e5] shadow-[0_2px_10px_rgba(0,0,0,0.05)] max-w-full">
                  <div className="w-5 h-5 rounded-full overflow-hidden bg-[#eceeed] shrink-0 flex items-center justify-center">
                    {currentPhoto && !heroImgFailed ? (
                      <img
                        src={currentPhoto}
                        alt={speciesName}
                        referrerPolicy="no-referrer"
                        onError={() => setHeroImgFailed(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <GraduationCap className="w-3 h-3 text-[#202320]" />
                    )}
                  </div>
                  <span className="text-[12.5px] font-semibold text-[#202320] truncate">
                    {capturePillLabel}
                  </span>
                </div>
              </div>

              {/* Chat Turns */}
              <div className="space-y-5">
                {messages.map((msg, idx) => {
                  if (msg.sender === 'user') {
                    return (
                      <div key={msg.id} className="flex justify-end">
                        <div className="max-w-[82%] bg-[#e8effd] text-[#202320] rounded-[18px] rounded-tr-[6px] px-4 py-2.5 text-[14px] font-medium leading-[1.5] break-keep">
                          {msg.text}
                        </div>
                      </div>
                    );
                  }

                  const isLatestAi = idx === lastAiIndex;
                  const msgSources = msg.sources && msg.sources.length > 0 ? msg.sources : realSources;

                  return (
                    <div key={msg.id} className="space-y-3.5">
                      <div className="flex items-start gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-[#e6eafb] flex items-center justify-center shrink-0 mt-0.5">
                          <GraduationCap className="w-4 h-4 fill-[#181a18] text-[#181a18]" />
                        </div>

                        <div className="flex-1 min-w-0 space-y-2">
                          {msg.headline && (
                            <h3 className="text-[18px] font-bold text-[#202320] leading-[1.35] tracking-tight break-keep">
                              {msg.headline}
                            </h3>
                          )}
                          <p className="text-[14px] text-[#353a34] leading-[1.6] whitespace-pre-line break-keep">
                            {msg.text}
                          </p>

                          <div className="flex items-center gap-3 pt-0.5 text-[12px] text-[#8c948a]">
                            <button
                              type="button"
                              onClick={() => setActiveSheet({ type: 'sources', sources: msgSources })}
                              className="hover:text-[#202320] transition-colors cursor-pointer tabular-nums"
                            >
                              AI 답변 · 출처 {msgSources.length}곳
                            </button>
                            <button
                              type="button"
                              disabled={Boolean(msg.reported)}
                              onClick={() => {
                                setSelectedReportReason(REPORT_REASONS[0]);
                                setActiveSheet({ type: 'report', message: msg });
                              }}
                              className={`transition-colors ${
                                msg.reported
                                  ? 'text-[#a3aaa1] cursor-default'
                                  : 'underline underline-offset-2 hover:text-[#202320] cursor-pointer'
                              }`}
                            >
                              {msg.reported ? '신고됨' : '신고'}
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="border-b border-[#efefef]" />

                      {/* Follow-up Suggestion Chips under the latest AI turn */}
                      {isLatestAi &&
                        !isLoading &&
                        !failedQuery &&
                        msg.followUps &&
                        msg.followUps.length > 0 && (
                          <div className="pl-[42px] flex flex-col items-start gap-2 pt-0.5">
                            {msg.followUps.map((followUp, fIdx) => (
                              <button
                                key={fIdx}
                                type="button"
                                onClick={() => handleSend(followUp)}
                                className="inline-flex items-center gap-2 bg-[#efeafd] hover:bg-[#e5defb] active:scale-[0.98] text-[#202320] rounded-full px-3.5 py-2 text-[13px] font-medium transition-colors cursor-pointer text-left max-w-full"
                              >
                                <Search className="w-3.5 h-3.5 text-[#3b374c] shrink-0" />
                                <span className="truncate">{followUp}</span>
                              </button>
                            ))}
                          </div>
                        )}
                    </div>
                  );
                })}

                {/* C-19k: Loading State */}
                {isLoading && (
                  <div className="flex items-center gap-2.5 py-1">
                    <div className="w-8 h-8 rounded-full bg-[#e6eafb] flex items-center justify-center shrink-0">
                      <GraduationCap className="w-4 h-4 fill-[#181a18] text-[#181a18]" />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[13.5px] font-medium text-[#353a34]">
                        AI가 백과를 넘겨 보고 있어요
                      </span>
                      <span className="inline-flex items-center gap-1" aria-hidden="true">
                        <span
                          className="w-1.5 h-1.5 rounded-full bg-[#a58af8] animate-bounce"
                          style={{ animationDelay: '0ms' }}
                        />
                        <span
                          className="w-1.5 h-1.5 rounded-full bg-[#f58eb6] animate-bounce"
                          style={{ animationDelay: '150ms' }}
                        />
                        <span
                          className="w-1.5 h-1.5 rounded-full bg-[#f5c25b] animate-bounce"
                          style={{ animationDelay: '300ms' }}
                        />
                      </span>
                    </div>
                  </div>
                )}

                {/* C-19d: Error & Retry Card */}
                {failedQuery && !isLoading && (
                  <div className="flex items-start gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-[#e6eafb] flex items-center justify-center shrink-0 mt-0.5">
                      <GraduationCap className="w-4 h-4 fill-[#181a18] text-[#181a18]" />
                    </div>
                    <div className="flex-1 bg-white rounded-[20px] border border-[#e6e9e5] p-4 space-y-3.5 shadow-[0_1px_4px_rgba(0,0,0,0.03)]">
                      <p className="text-[14px] font-medium text-[#202320] leading-[1.55]">
                        답변을 가져오지 못했어요.
                        <br />
                        잠시 후 다시 시도해 주세요.
                      </p>
                      <button
                        type="button"
                        onClick={handleRetry}
                        className="w-full h-11 rounded-[12px] bg-black hover:bg-[#202320] text-white text-[14px] font-bold transition-colors cursor-pointer"
                      >
                        다시 시도
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Bottom Composer & AI Disclaimer */}
        <div className="relative z-10 px-4 pt-2 pb-4 shrink-0 space-y-2">
          {hasConversation && !isAiChatEnabled && (
            <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-[#f4f5f4] border border-[#e6e9e5]">
              <span className="text-[12.5px] font-medium text-[#535952]">
                AI 질문 전송이 꺼져 있어요
              </span>
              <button
                type="button"
                onClick={() => {
                  onUpdateStats?.({ aiAssistantEnabled: true, aiChatConsentAccepted: true });
                  showToast('척척박사 AI 질문 전송이 켜졌어요');
                }}
                className="text-[12.5px] font-bold text-[#202320] underline underline-offset-2 shrink-0 cursor-pointer"
              >
                다시 켜기
              </button>
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2 bg-white rounded-full pl-5 pr-2 py-1.5 shadow-[0_4px_20px_rgba(0,0,0,0.07)] border border-[#eceeed]"
          >
            <input
              ref={inputRef}
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              disabled={isLoading || !isAiChatEnabled}
              placeholder={
                !isAiChatEnabled
                  ? 'AI 질문 전송이 꺼져 있어요'
                  : hasConversation
                  ? '이어서 물어보세요'
                  : `${speciesName}에게 궁금한 걸 물어보세요`
              }
              className="flex-1 bg-transparent text-[14px] text-[#202320] placeholder:text-[#8c948a] focus:outline-none min-w-0 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={!inputText.trim() || isLoading || !isAiChatEnabled}
              aria-label="보내기"
              className={`w-10 h-10 rounded-full flex items-center justify-center transition-all shrink-0 ${
                inputText.trim() && !isLoading && isAiChatEnabled
                  ? 'bg-black text-white hover:bg-[#202320] cursor-pointer active:scale-95'
                  : 'bg-[#eceeed] text-[#6d746b] cursor-default'
              }`}
            >
              <ArrowUp className="w-4.5 h-4.5 stroke-[2.2]" />
            </button>
          </form>

          <div className="mt-2.5 flex items-center justify-center gap-1.5 px-2">
            <span className="px-1 py-[1.5px] rounded-[4px] border border-[#b7bdb5] text-[9.5px] font-bold text-[#6d746b] leading-none shrink-0">
              AI
            </span>
            <span className="text-[11px] text-[#7a8278] leading-tight truncate">
              척척박사는 실수할 수 있습니다. 중요한 정보는 반드시 확인하세요.
            </span>
          </div>
        </div>

        {/* Local Toast inside Modal */}
        <AnimatePresence>
          {localToast && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              className="absolute bottom-24 left-1/2 -translate-x-1/2 z-[95] bg-[#202320] text-white text-[12.5px] font-semibold px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-1.5 whitespace-nowrap"
            >
              <Check className="w-4 h-4 text-[#c4eb43]" />
              <span>{localToast}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Bottom Sheets: C-19c, C-19h, C-19j, C-19i, C-19f, C-19l */}
        <AnimatePresence>
          {activeSheet && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                if (
                  activeSheet.type === 'sources' ||
                  activeSheet.type === 'report' ||
                  activeSheet.type === 'paywall' ||
                  activeSheet.type === 'ai_consent' ||
                  activeSheet.type === 'ai_privacy'
                ) {
                  setActiveSheet(null);
                }
              }}
              className="fixed inset-0 z-[90] bg-black/45 flex items-end sm:items-center justify-center"
            >
              <motion.div
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={{ type: 'spring', damping: 28, stiffness: 320 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md bg-white rounded-t-[28px] sm:rounded-[28px] px-5 pt-3 pb-7 shadow-2xl space-y-5"
              >
                <div className="w-9 h-1 rounded-full bg-[#e0e3df] mx-auto" />

                {/* C-19c: Paywall (Free Plan Gate) */}
                {activeSheet.type === 'paywall' && (
                  <>
                    <div className="space-y-1.5">
                      <h3 className="text-[18px] font-bold text-[#202320]">
                        척척박사는 이용권 전용이에요
                      </h3>
                      <p className="text-[13.5px] text-[#626961] leading-[1.55] break-keep">
                        이용권이 있으면 횟수 제한 없이 궁금한 걸 물어볼 수 있어요.
                      </p>
                    </div>
                    <div className="flex gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => setActiveSheet(null)}
                        className="flex-1 h-12 rounded-[14px] bg-[#f4f5f4] hover:bg-[#eaede9] text-[#202320] text-[14px] font-bold cursor-pointer transition-colors"
                      >
                        닫기
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSheet(null);
                          onClose();
                          onOpenSubscriptionModal?.('chatbot_limit');
                        }}
                        className="flex-1 h-12 rounded-[14px] bg-black hover:bg-[#202320] text-white text-[14px] font-bold cursor-pointer transition-colors"
                      >
                        이용권 보기
                      </button>
                    </div>
                  </>
                )}

                {/* First-Time Just-In-Time AI Chat Consent Sheet */}
                {activeSheet.type === 'ai_consent' && (
                  <>
                    <div className="space-y-2">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#eef2ff] text-[#353a6e] text-[11.5px] font-bold">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>외부 AI 데이터 전송 안내</span>
                      </div>
                      <h3 className="text-[18px] font-bold text-[#202320]">
                        척척박사에게 질문을 보낼까요?
                      </h3>
                      <p className="text-[13.5px] text-[#626961] leading-[1.6] break-keep">
                        답변 생성을 위해 <strong className="text-[#202320]">입력하신 질문 텍스트와 생물 이름</strong>이 외부 제3자 AI 서비스인{' '}
                        <strong className="text-[#202320]">Anthropic (Claude 상업용 API)</strong>으로 전송됩니다. 사진·위치·개인정보는 보내지 않으며 AI 모델 학습에도 쓰이지 않아요.
                      </p>
                    </div>
                    <div className="flex gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSheet(null);
                          showToast('동의하지 않아 질문을 전송하지 않았어요.');
                        }}
                        className="flex-1 h-12 rounded-[14px] bg-[#f4f5f4] hover:bg-[#eaede9] text-[#202320] text-[14px] font-bold cursor-pointer transition-colors"
                      >
                        동의하지 않음
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const pending = activeSheet.pendingQuery;
                          persistAiDataConsent();
                          onUpdateStats?.({
                            aiDataConsentAccepted: true,
                            aiChatConsentAccepted: true,
                            aiAssistantEnabled: true,
                          });
                          setActiveSheet(null);
                          submitValidatedQuery(pending, pending === inputText.trim());
                        }}
                        className="flex-1 h-12 rounded-[14px] bg-black hover:bg-[#202320] text-white text-[14px] font-bold cursor-pointer transition-colors"
                      >
                        동의하고 계속하기
                      </button>
                    </div>
                  </>
                )}

                {/* In-Chat AI Privacy & Revocation Sheet */}
                {activeSheet.type === 'ai_privacy' && (
                  <>
                    <div className="space-y-1.5">
                      <h3 className="text-[18px] font-bold text-[#202320]">
                        척척박사 AI 질문 전송
                      </h3>
                      <p className="text-[13px] text-[#626961] leading-[1.55] break-keep">
                        질문 내용과 생물 이름만 Anthropic 상업용 API로 전달되며, 모델 학습에는 사용되지 않아요. 꺼도 생물 식별·도감 기록·AI 한줄평 등 기본 기능은 그대로 동작해요.
                      </p>
                    </div>
                    <div className="bg-[#f8f9f8] rounded-[16px] border border-[#e6e9e5] px-4 py-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[14px] font-bold text-[#202320]">질문 전송 허용</p>
                        <p className="text-[12px] text-[#626961] mt-0.5">
                          {isAiChatEnabled ? '척척박사 대화를 사용할 수 있어요' : '질문 전송이 중단된 상태예요'}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label="척척박사 AI 질문 전송 허용"
                        aria-pressed={isAiChatEnabled}
                        onClick={() => {
                          const next = !isAiChatEnabled;
                          onUpdateStats?.({
                            aiAssistantEnabled: next,
                            ...(next ? { aiChatConsentAccepted: true } : {}),
                          });
                          showToast(next ? '척척박사 AI 질문 전송이 켜졌어요' : '척척박사 AI 질문 전송이 꺼졌어요');
                        }}
                        className="min-h-[44px] flex items-center shrink-0 cursor-pointer"
                      >
                        <span
                          className={`w-12 h-7 rounded-full transition-colors p-1 flex items-center ${
                            isAiChatEnabled ? 'bg-[#181a18] justify-end' : 'bg-[#e6e9e5] justify-start'
                          }`}
                        >
                          <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
                        </span>
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveSheet(null)}
                      className="w-full h-12 rounded-[14px] bg-black hover:bg-[#202320] text-white text-[14px] font-bold cursor-pointer transition-colors"
                    >
                      확인
                    </button>
                  </>
                )}

                {/* C-19f: Report Answer Bottom Sheet */}
                {activeSheet.type === 'report' && (
                  <>
                    <div className="space-y-1">
                      <h3 className="text-[18px] font-bold text-[#202320]">
                        이 답변을 신고하는 이유를 알려주세요
                      </h3>
                      <p className="text-[13px] text-[#8c948a]">
                        질문과 답이 함께 전달돼요.
                      </p>
                    </div>

                    <div className="space-y-1">
                      {REPORT_REASONS.map((reason) => {
                        const selected = selectedReportReason === reason;
                        return (
                          <button
                            key={reason}
                            type="button"
                            onClick={() => setSelectedReportReason(reason)}
                            className="w-full py-3 flex items-center justify-between text-left cursor-pointer"
                          >
                            <span className="text-[14.5px] font-medium text-[#202320]">
                              {reason}
                            </span>
                            <span
                              className={`w-5 h-5 rounded-full flex items-center justify-center transition-colors ${
                                selected
                                  ? 'border-2 border-black'
                                  : 'border border-[#c7ccc6]'
                              }`}
                            >
                              {selected && (
                                <span className="w-2.5 h-2.5 rounded-full bg-black" />
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      disabled={isSubmittingReport}
                      onClick={() => void handleSubmitReport(activeSheet.message)}
                      className="w-full h-12 rounded-[14px] bg-black hover:bg-[#202320] disabled:opacity-50 text-white text-[14px] font-bold cursor-pointer transition-colors"
                    >
                      {isSubmittingReport ? '전송 중...' : '신고하기'}
                    </button>
                  </>
                )}

                {/* C-19l: Answer Sources Bottom Sheet */}
                {activeSheet.type === 'sources' && (
                  <>
                    <div className="space-y-1">
                      <h3 className="text-[18px] font-bold text-[#202320]">이 답변의 출처</h3>
                      <p className="text-[13px] text-[#626961]">
                        AI가 아래 자료를 바탕으로 정리했어요.
                      </p>
                    </div>

                    <div className="space-y-2.5">
                      {activeSheet.sources.map((src) =>
                        src.type === 'encyclopedia' ? (
                          <button
                            key={src.id}
                            type="button"
                            onClick={() => {
                              setActiveSheet(null);
                              onClose();
                              onOpenEncyclopedia?.();
                            }}
                            className="w-full bg-[#f6f7f6] hover:bg-[#eff1ef] rounded-[16px] px-4 py-3.5 flex items-center gap-3.5 text-left transition-colors cursor-pointer"
                          >
                            <BookOpen className="w-5 h-5 text-[#202320] shrink-0" />
                            <div className="flex-1 min-w-0">
                              <p className="text-[14px] font-bold text-[#202320] truncate">
                                {src.title}
                              </p>
                              <p className="text-[12.5px] text-[#626961] truncate mt-0.5">
                                {src.subtitle}
                              </p>
                            </div>
                            <ChevronRight className="w-4 h-4 text-[#8c948a] shrink-0" />
                          </button>
                        ) : (
                          <a
                            key={src.id}
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-full bg-[#f6f7f6] hover:bg-[#eff1ef] rounded-[16px] px-4 py-3.5 flex items-center gap-3.5 text-left transition-colors cursor-pointer"
                          >
                            <ExternalLink className="w-5 h-5 text-[#202320] shrink-0" />
                            <div className="flex-1 min-w-0">
                              <p className="text-[14px] font-bold text-[#202320] truncate">
                                {src.title}
                              </p>
                              <p className="text-[12.5px] text-[#626961] truncate mt-0.5">
                                {src.subtitle}
                              </p>
                            </div>
                            <ChevronRight className="w-4 h-4 text-[#8c948a] shrink-0" />
                          </a>
                        )
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setActiveSheet(null)}
                      className="w-full h-12 rounded-[14px] bg-black hover:bg-[#202320] text-white text-[14px] font-bold cursor-pointer transition-colors"
                    >
                      닫기
                    </button>
                  </>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

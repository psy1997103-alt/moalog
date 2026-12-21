import React, { useState, useEffect } from 'react';
import { X, ChevronRight, Check } from 'lucide-react';
import { motion } from 'motion/react';
import { AuthProvider, UserAccount } from '../types';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: (account: UserAccount) => void;
  onShowToast: (msg: string) => void;
}

type AgeBand = 'adult18' | 'under14';

export const LoginModal: React.FC<LoginModalProps> = ({
  isOpen,
  onClose,
  onLoginSuccess,
  onShowToast,
}) => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [ageBand, setAgeBand] = useState<AgeBand | null>(null);
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [agreePrivacy, setAgreePrivacy] = useState(false);
  const [agreeLocation, setAgreeLocation] = useState(false);
  const [agreeMarketing, setAgreeMarketing] = useState(false);
  const [guardianAgreed, setGuardianAgreed] = useState(false);
  const [legalModal, setLegalModal] = useState<'terms' | 'privacy' | null>(null);

  const isUnder14Selected = ageBand === 'under14';
  const agreeAll = isUnder14Selected
    ? agreeTerms && agreePrivacy && agreeLocation && guardianAgreed
    : agreeTerms && agreePrivacy && agreeLocation && agreeMarketing;
  const canProceedAuth = Boolean(
    ageBand && agreeTerms && agreePrivacy && (!isUnder14Selected || guardianAgreed)
  );

  useEffect(() => {
    if (isUnder14Selected) {
      setAgreeMarketing(false);
    } else {
      setGuardianAgreed(false);
    }
  }, [isUnder14Selected]);

  if (!isOpen) return null;

  const resetAndClose = () => {
    setAgeBand(null);
    setAgreeTerms(false);
    setAgreePrivacy(false);
    setAgreeLocation(false);
    setAgreeMarketing(false);
    setGuardianAgreed(false);
    setLegalModal(null);
    onClose();
  };

  const handleToggleAgreeAll = () => {
    const next = !agreeAll;
    setAgreeTerms(next);
    setAgreePrivacy(next);
    setAgreeLocation(next);
    if (isUnder14Selected) {
      setGuardianAgreed(next);
      setAgreeMarketing(false);
    } else {
      setAgreeMarketing(next);
    }
  };

  const handleSocialLogin = (provider: AuthProvider) => {
    if (!canProceedAuth || !ageBand) return;
    setIsProcessing(true);
    const isUnder14 = ageBand === 'under14';
    const isMinor = isUnder14;

    setTimeout(() => {
      let email = 'pjp1997103@gmail.com';
      let name = isUnder14 ? '어린이 탐험가' : '자연 관찰자';

      if (provider === 'apple') {
        email = 'apple_nature@icloud.com';
        name = isUnder14 ? 'Apple 어린이 탐험가' : 'Apple 탐사자';
      }

      const newAccount: UserAccount = {
        isLoggedIn: true,
        email,
        name,
        provider,
        connectedAt: new Date().toLocaleDateString('ko-KR'),
        ageGroup: isUnder14 ? 'under14' : 'adult_or_teen14',
        ageBand,
        isUnder14,
        isMinor,
        termsAcceptedAt: new Date().toISOString(),
        minorAiPolicyVersion: 'anthropic-minor-2026',
        guardianConsentPending: false,
        guardianConsent: isUnder14
          ? {
              guardianName: '보호자 동의 확인',
              guardianEmail: '',
              consentedAt: new Date().toLocaleDateString('ko-KR'),
            }
          : undefined,
      };

      setIsProcessing(false);
      onLoginSuccess(newAccount);
      onShowToast(
        provider === 'google'
          ? 'Google 계정으로 연동 및 로그인되었습니다.'
          : 'Apple 계정으로 연동 및 로그인되었습니다.'
      );
      onClose();
    }, 450);
  };

  return (
    <div
      id="login-auth-modal"
      className="fixed inset-0 z-[110] bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 select-none"
      onClick={resetAndClose}
    >
      <motion.div
        initial={{ y: 24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 24, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-t-[28px] sm:rounded-[28px] max-w-sm w-full p-6 shadow-2xl space-y-4 border border-[#e6e9e5] max-h-[92vh] overflow-y-auto"
      >
        {/* Drag handle for mobile sheet */}
        <div className="w-9 h-1 rounded-full bg-[#d2d7d1] mx-auto -mt-2 sm:hidden" />

        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-[19px] font-bold text-[#202320] tracking-tight">로그인 · 가입</h3>
            <p className="text-[12px] text-[#8c948a] mt-0.5">
              연령 선택 후 약관에 동의해 주세요
            </p>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            className="w-8 h-8 rounded-full bg-[#f4f5f4] hover:bg-[#e6e9e5] text-[#202320] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="닫기"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Age Band Selector */}
        <div className="space-y-1.5">
          <p className="text-[12px] font-semibold text-[#555c54]">
            연령 <span className="text-[#ff5100]">*</span>
          </p>

          <div className="grid grid-cols-2 gap-2.5">
            {(
              [
                { id: 'adult18' as const, title: '만 14세 이상' },
                { id: 'under14' as const, title: '만 14세 미만' },
              ] as const
            ).map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setAgeBand(option.id)}
                className={`min-h-[44px] px-3 py-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                  ageBand === option.id
                    ? 'border-2 border-black bg-[#fcfff4]'
                    : 'border-[#e6e9e5] bg-white hover:bg-[#fbfbfb]'
                }`}
              >
                <div className="text-[13px] font-bold text-[#202320] tracking-tight">
                  {option.title}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Mandatory Signup Terms Checkboxes */}
        <div className="rounded-2xl border border-[#e6e9e5] bg-[#fbfbfb] p-3 space-y-2">
          <button
            type="button"
            onClick={handleToggleAgreeAll}
            className="w-full pb-2 border-b border-[#e6e9e5] flex items-center gap-2 text-left cursor-pointer"
          >
            <span
              className={`w-4.5 h-4.5 rounded-md flex items-center justify-center transition-colors shrink-0 ${
                agreeAll ? 'bg-black text-white' : 'bg-[#d8ddd7] text-white'
              }`}
            >
              <Check className="w-3 h-3 stroke-[3]" />
            </span>
            <span className="text-[13px] font-bold text-[#202320]">약관 모두 동의</span>
          </button>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setAgreeTerms((prev) => !prev)}
                className="flex items-center gap-2 text-left cursor-pointer flex-1 py-0.5"
              >
                <span
                  className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 transition-colors ${
                    agreeTerms
                      ? 'bg-black border-black text-white'
                      : 'bg-white border-[#c8cec7] text-transparent'
                  }`}
                >
                  <Check className="w-3 h-3 stroke-[3]" />
                </span>
                <span className="text-[11px] font-bold text-[#ff5100] shrink-0">[필수]</span>
                <span className="text-[12.5px] text-[#202320]">서비스 이용약관</span>
              </button>
              <button
                type="button"
                onClick={() => setLegalModal('terms')}
                className="text-[11px] font-semibold text-[#626961] underline underline-offset-2 shrink-0 cursor-pointer"
              >
                보기
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setAgreePrivacy((prev) => !prev)}
                className="flex items-center gap-2 text-left cursor-pointer flex-1 py-0.5"
              >
                <span
                  className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 transition-colors ${
                    agreePrivacy
                      ? 'bg-black border-black text-white'
                      : 'bg-white border-[#c8cec7] text-transparent'
                  }`}
                >
                  <Check className="w-3 h-3 stroke-[3]" />
                </span>
                <span className="text-[11px] font-bold text-[#ff5100] shrink-0">[필수]</span>
                <span className="text-[12.5px] text-[#202320]">개인정보 처리방침</span>
              </button>
              <button
                type="button"
                onClick={() => setLegalModal('privacy')}
                className="text-[11px] font-semibold text-[#626961] underline underline-offset-2 shrink-0 cursor-pointer"
              >
                보기
              </button>
            </div>

            {isUnder14Selected && (
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setGuardianAgreed((prev) => !prev)}
                  className="flex items-center gap-2 text-left cursor-pointer flex-1 py-0.5"
                >
                  <span
                    className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 transition-colors ${
                      guardianAgreed
                        ? 'bg-black border-black text-white'
                        : 'bg-white border-[#c8cec7] text-transparent'
                    }`}
                  >
                    <Check className="w-3 h-3 stroke-[3]" />
                  </span>
                  <span className="text-[11px] font-bold text-[#ff5100] shrink-0">[필수]</span>
                  <span className="text-[12.5px] text-[#202320]">보호자(법정대리인) 동의 확인</span>
                </button>
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setAgreeLocation((prev) => !prev)}
                className="flex items-center gap-2 text-left cursor-pointer flex-1 py-0.5"
              >
                <span
                  className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 transition-colors ${
                    agreeLocation
                      ? 'bg-black border-black text-white'
                      : 'bg-white border-[#c8cec7] text-transparent'
                  }`}
                >
                  <Check className="w-3 h-3 stroke-[3]" />
                </span>
                <span className="text-[11px] font-semibold text-[#8c948a] shrink-0">[선택]</span>
                <span className="text-[12.5px] text-[#555c54]">위치기반 서비스</span>
              </button>
            </div>

            {!isUnder14Selected && (
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setAgreeMarketing((prev) => !prev)}
                  className="flex items-center gap-2 text-left cursor-pointer flex-1 py-0.5"
                >
                  <span
                    className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 transition-colors ${
                      agreeMarketing
                        ? 'bg-black border-black text-white'
                        : 'bg-white border-[#c8cec7] text-transparent'
                    }`}
                  >
                    <Check className="w-3 h-3 stroke-[3]" />
                  </span>
                  <span className="text-[11px] font-semibold text-[#8c948a] shrink-0">[선택]</span>
                  <span className="text-[12.5px] text-[#555c54]">마케팅 정보 수신</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Login Provider Buttons */}
        <div className="space-y-2">
          <button
            type="button"
            disabled={!canProceedAuth || isProcessing}
            onClick={() => handleSocialLogin('google')}
            className="w-full h-12 px-4 rounded-xl border border-[#e6e9e5] bg-white hover:bg-[#f4f5f4] disabled:bg-[#e8e8e8] disabled:text-[#a5aca4] disabled:border-transparent disabled:cursor-not-allowed text-[#202320] text-[14px] font-bold flex items-center justify-between transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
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
            </div>
            <ChevronRight className="w-4 h-4 text-[#8c948a]" />
          </button>

          <button
            type="button"
            disabled={!canProceedAuth || isProcessing}
            onClick={() => handleSocialLogin('apple')}
            className="w-full h-12 px-4 rounded-xl bg-black hover:bg-[#202320] disabled:bg-[#e8e8e8] disabled:text-[#a5aca4] disabled:cursor-not-allowed text-white text-[14px] font-bold flex items-center justify-between transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <span className="text-base leading-none"></span>
              <span>Apple로 계속하기</span>
            </div>
            <ChevronRight className="w-4 h-4 text-white/60" />
          </button>
        </div>
      </motion.div>

      {/* Inline Legal Modal */}
      {legalModal && (
        <div
          className="fixed inset-0 z-[120] bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={(e) => {
            e.stopPropagation();
            setLegalModal(null);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-t-[28px] sm:rounded-[28px] max-w-md w-full max-h-[82vh] flex flex-col overflow-hidden border border-[#e6e9e5] shadow-2xl"
          >
            <div className="px-5 py-3.5 border-b border-[#efefef] flex items-center justify-between shrink-0">
              <h4 className="text-[16px] font-bold text-[#202320]">
                {legalModal === 'terms'
                  ? '회원 이용약관 및 미성년자 AI 안전 규칙'
                  : '개인정보 수집·이용 및 Anthropic AI 안내'}
              </h4>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="w-9 h-9 rounded-full bg-[#f4f5f4] text-[#202320] flex items-center justify-center cursor-pointer"
                aria-label="닫기"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 text-[13px] text-[#3e443d] leading-relaxed">
              {legalModal === 'terms' ? (
                <>
                  <p>
                    본 서비스(모아로그)는 Anthropic 상업용 API(Claude Haiku)를 활용해 생물 분류와 생태 도감 해설을 제공합니다.
                  </p>
                  <div>
                    <p className="font-bold text-[#202320] mb-1">1. 연령 확인 및 미성년자 보호</p>
                    <p>
                      Google·Apple 로그인은 연령·생년월일 정보를 제공하지 않으므로 앱에서 직접 연령대를 확인합니다. 만 14세 미만은 법정대리인 동의 후 이용할 수 있으며 커뮤니티·외부 공유가 제한됩니다.
                    </p>
                  </div>
                  <div>
                    <p className="font-bold text-[#202320] mb-1">2. Anthropic 미성년자 AI 안전 기준 준수</p>
                    <p>
                      만 18세 미만 회원의 AI 이용 시 유해·위험 질문 차단 필터와 야생 생물 안전 수칙(독성·포획 금지)이 적용되며, 부적절한 AI 답변은 즉시 신고할 수 있습니다.
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <p className="font-bold text-[#202320] mb-1">1. Anthropic Claude Haiku 상업용 API 처리</p>
                    <p>
                      생물 식별 및 척척박사 질문 처리를 위해 Anthropic 상업용 API로 전송되는 텍스트·사진은 Anthropic의 기본 정책상 AI 모델 학습에 사용되지 않습니다.
                    </p>
                  </div>
                  <div>
                    <p className="font-bold text-[#202320] mb-1">2. 만 14세 미만 위치·개인정보 비전송</p>
                    <p>
                      만 14세 미만 계정은 사진의 EXIF 위치·일시 및 개인 메모를 외부 AI에 전송하지 않으며, 채팅 입력의 전화번호·이메일 등 개인정보를 자동 차단합니다.
                    </p>
                  </div>
                </>
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-[#efefef] shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (legalModal === 'terms') setAgreeTerms(true);
                  else setAgreePrivacy(true);
                  setLegalModal(null);
                }}
                className="w-full h-12 rounded-xl bg-black text-white text-[14px] font-bold cursor-pointer"
              >
                동의하고 닫기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

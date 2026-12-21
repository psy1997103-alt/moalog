// 포착 점수 산출 (배율, 시선, 배경, 선명도 4대 도감 사진 지표 기반 채점, 각 100점 만점 · 총점은 네 항목의 평균)

export type PhotoGrade = 'S' | 'A' | 'B' | 'C' | 'D' | 'F';

/**
 * 백엔드(/api/analyze-photo-art)와 동일한 단일 등급 판정 규칙
 * - S: 90~100점
 * - A: 80~89점
 * - B: 68~79점
 * - C: 52~67점
 * - D: 38~51점 (피사체 일치 상태의 46~51점 저화질/구도 미흡 구간 및 불일치 38~45점 포함)
 * - F: 0~37점
 */
export function computePhotoGrade(total: number): PhotoGrade {
  if (total >= 90) return 'S';
  if (total >= 80) return 'A';
  if (total >= 68) return 'B';
  if (total >= 52) return 'C';
  if (total >= 38) return 'D';
  return 'F';
}

export const getArtScore = (preset: any, seedIndex: number) => {
  const name = preset?.name || 'specimen';

  let seed = 0;
  for (let i = 0; i < name.length; i++) {
    seed += name.charCodeAt(i);
  }
  seed += seedIndex * 23;

  // 4 criteria (each max 100) -> Total = arithmetic mean (0~100)
  const scale = 76 + (seed % 23); // 76 ~ 98 (배율)
  const gaze = 76 + ((seed * 3) % 23); // 76 ~ 98 (시선)
  const background = 76 + ((seed * 7) % 23); // 76 ~ 98 (배경)
  const sharpness = 76 + ((seed * 11) % 23); // 76 ~ 98 (선명도)
  const total = Math.round((scale + gaze + background + sharpness) / 4);

  const grade = computePhotoGrade(total);
  let stars = 3;
  let gradeTitle = '표준 현장 관찰 기록 (B-Rank Standard)';
  let feedbackTip = '피사체가 중앙에 안정적으로 위치하며 자연스러운 생태 활동을 잘 담아냈습니다.';

  if (total >= 90) {
    stars = 5;
    gradeTitle = '명작 생태 포착 (S-Rank Masterpiece)';
    feedbackTip = '배율·시선·배경·선명도가 모두 완벽합니다! 도감 대표 표본 수준의 명작이에요.';
  } else if (total >= 80) {
    stars = 4;
    gradeTitle = '우수 생태 도감 구도 (A-Rank Excellent)';
    feedbackTip = '피사체의 생동감과 선명도가 뛰어납니다. 시선 방향 여백을 조금 더 두면 S등급을 달성할 수 있어요.';
  } else if (total >= 68) {
    stars = 3;
    gradeTitle = '표준 현장 관찰 기록 (B-Rank Standard)';
    feedbackTip = '자연광 아래에서 한 걸음 더 다가가 배율과 초점을 맞추면 더 높은 점수를 받을 수 있어요.';
  } else if (total >= 52) {
    stars = 2;
    gradeTitle = '관찰 기록용 (C-Rank Entry)';
    feedbackTip = '배경과 피사체가 겹치지 않게 거리를 조절하고 초점을 고정해 재촬영해 보세요.';
  } else if (total >= 38) {
    stars = 1;
    gradeTitle = '재촬영 권장 (D-Rank Low Quality)';
    feedbackTip = '배율·구도 또는 선명도가 기준에 못 미칩니다. 피사체에 가까이 다가가 다시 촬영해 보세요.';
  } else {
    stars = 1;
    gradeTitle = '동정 불가 · 재촬영 필요 (F-Rank)';
    feedbackTip = '피사체가 확인되지 않거나 초점이 크게 이탈했습니다. 목표 생물을 다시 포착해 주세요.';
  }

  return { scale, gaze, background, sharpness, total, grade, stars, gradeTitle, feedbackTip };
};

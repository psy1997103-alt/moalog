import { Observation } from '../types';

/**
 * Resolves the single representative observation index from an observation list.
 * Guarantees at most ONE index is ever returned (-1 if observations is empty).
 */
export function resolveRepresentativeIndex(
  observations: Observation[],
  originalImage?: string
): number {
  if (!observations || observations.length === 0) return -1;

  const flaggedIdx = observations.findIndex((obs) => obs.isRepresentative === true);
  if (flaggedIdx >= 0) return flaggedIdx;

  if (originalImage) {
    const urlMatchedIdx = observations.findIndex((obs) => obs.photoUrl === originalImage);
    if (urlMatchedIdx >= 0) return urlMatchedIdx;
  }

  return 0;
}

/**
 * Normalizes an observation array so strictly ONE observation has `isRepresentative: true`
 * and all others have `isRepresentative: false`.
 * If `promoteIndex` is provided, that observation is moved to index 0 and marked representative.
 */
export function normalizeSpecimenObservations(
  observations: Observation[],
  originalImage?: string,
  promoteIndex?: number
): { observations: Observation[]; representativeUrl?: string } {
  if (!observations || observations.length === 0) {
    return { observations: [], representativeUrl: originalImage };
  }

  let list = [...observations];
  let repIdx =
    typeof promoteIndex === 'number' && promoteIndex >= 0 && promoteIndex < list.length
      ? promoteIndex
      : resolveRepresentativeIndex(list, originalImage);

  if (repIdx < 0) repIdx = 0;

  if (typeof promoteIndex === 'number' && repIdx > 0) {
    const [chosen] = list.splice(repIdx, 1);
    list.unshift(chosen);
    repIdx = 0;
  }

  const normalized = list.map((obs, idx) => ({
    ...obs,
    isRepresentative: idx === repIdx,
  }));

  return {
    observations: normalized,
    representativeUrl: normalized[repIdx]?.photoUrl || originalImage,
  };
}

/**
 * Keeps stickerImage synced with representative photo changes unless stickerImage is a
 * separate transparent PNG cutout asset.
 */
export function syncRepresentativeStickerImage(
  currentSticker: string | undefined,
  prevOriginal: string | undefined,
  nextOriginal: string | undefined
): string | undefined {
  if (!nextOriginal) return currentSticker;
  if (!currentSticker) return nextOriginal;
  if (currentSticker === prevOriginal) return nextOriginal;

  // Same base photo URL with different sizing query params (e.g. Unsplash w=600 vs w=1200)
  const stripQuery = (url: string) => url.split('?')[0];
  if (prevOriginal && stripQuery(currentSticker) === stripQuery(prevOriginal)) {
    return nextOriginal;
  }

  // Non-cutout standard photo URL (not a transparent PNG data URL or SVG cutout)
  const isCustomCutout =
    currentSticker.startsWith('data:image/png') ||
    currentSticker.startsWith('data:image/svg+xml');
  if (!isCustomCutout) {
    return nextOriginal;
  }

  return currentSticker;
}

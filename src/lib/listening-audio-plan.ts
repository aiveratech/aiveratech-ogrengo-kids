export type ListeningAudioAssetPlan = {
  status: 'required' | 'planned' | 'available' | 'verified' | 'blocked';
  uri?: string;
  checksumSha256?: string;
  ttsFallback?: boolean;
};

/**
 * Pure source-selection policy. It deliberately does not access browser APIs,
 * fetch assets, or claim that an asset has been verified at runtime.
 */
export function getListeningAudioPlan(
  asset: ListeningAudioAssetPlan | undefined,
  transcript: string,
): 'verified_asset' | 'tts_fallback' | 'unavailable' {
  if (!asset) return transcript.trim() ? 'tts_fallback' : 'unavailable';
  if (
    asset.status === 'verified' &&
    Boolean(asset.uri) &&
    Boolean(asset.checksumSha256)
  ) return 'verified_asset';
  return asset.ttsFallback && transcript.trim() ? 'tts_fallback' : 'unavailable';
}

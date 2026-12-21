import { readLocalStorage, writeLocalStorage } from '../../../../utils/localStorage'

/** レーティング枠画像 Ver. 2 の表示設定パネル開閉状態を保存する localStorage キー */
export const RATING_IMAGE_V2_OPTIONS_OPEN_STORAGE_KEY = 'chunisupport-rating-image-v2-options-open'

/** レーティング枠画像 Ver. 2 の表示設定パネルの既定の開閉状態 */
export const RATING_IMAGE_V2_OPTIONS_OPEN_DEFAULT = true

/** レーティング枠画像の画像化設定を保存する localStorage キー */
export const RATING_IMAGE_OPTIONS_STORAGE_KEY = 'chunisupport-rating-image-options'

/** レーティング枠のジャケット画像表示を保存する localStorage キー */
export const RATING_JACKETS_VISIBLE_STORAGE_KEY = 'chunisupport-rating-jackets-visible'

/** レーティング枠のジャケット画像表示の既定値 */
export const RATING_JACKETS_VISIBLE_DEFAULT = true

/** レーティング枠画像の画像化設定 */
export type RatingImageOptions = {
  /** 保存済みのデザインバージョン。選択肢との照合は画面側で行い、未保存時は null */
  version: string | null
  /** Ver. 2 で NEW! バッジを表示するかどうか */
  showLatestUpdateBadge: boolean
  /** Ver. 2 でポゼッション色を反映するかどうか */
  applyPossession: boolean
  /** Ver. 2 でプレイヤーレベルを隠すかどうか */
  hidePlayerLevel: boolean
  /** Ver. 2 でエンブレムを隠すかどうか */
  hideClassEmblem: boolean
}

/** レーティング枠画像の画像化設定の既定値 */
export const RATING_IMAGE_OPTIONS_DEFAULT: RatingImageOptions = {
  version: null,
  showLatestUpdateBadge: true,
  applyPossession: true,
  hidePlayerLevel: false,
  hideClassEmblem: false,
}

/**
 * localStorage に文字列で保存した真偽値を読み取る。
 *
 * @param key - 読み取るキー。
 * @param fallback - 未設定・不正値・読み取り失敗時に返す値。
 * @returns 保存済みの真偽値、または fallback。
 */
const readBoolean = (key: string, fallback: boolean): boolean => {
  const value = readLocalStorage(key)
  if (value === 'true') return true
  if (value === 'false') return false
  return fallback
}

/**
 * レーティング枠画像 Ver. 2 の表示設定パネルの開閉状態を読み取る。
 *
 * @returns 保存済みの開閉状態。未設定・不正値・読み取り失敗時は既定値。
 */
export const readRatingImageV2OptionsOpen = (): boolean =>
  readBoolean(RATING_IMAGE_V2_OPTIONS_OPEN_STORAGE_KEY, RATING_IMAGE_V2_OPTIONS_OPEN_DEFAULT)

/**
 * レーティング枠画像 Ver. 2 の表示設定パネルの開閉状態を保存する。
 *
 * @param open - パネルが開いている場合は true。
 * @returns なし。
 */
export const saveRatingImageV2OptionsOpen = (open: boolean): void =>
  writeLocalStorage(RATING_IMAGE_V2_OPTIONS_OPEN_STORAGE_KEY, String(open))

/**
 * レーティング枠のジャケット画像表示を読み取る。
 *
 * @returns 保存済みの表示状態。未設定・不正値・読み取り失敗時は既定値。
 */
export const readRatingJacketsVisible = (): boolean =>
  readBoolean(RATING_JACKETS_VISIBLE_STORAGE_KEY, RATING_JACKETS_VISIBLE_DEFAULT)

/**
 * レーティング枠のジャケット画像表示を保存する。
 *
 * @param visible - ジャケット画像を表示する場合は true。
 * @returns なし。
 */
export const saveRatingJacketsVisible = (visible: boolean): void =>
  writeLocalStorage(RATING_JACKETS_VISIBLE_STORAGE_KEY, String(visible))

/**
 * レーティング枠画像の画像化設定を読み取る。
 *
 * 項目ごとに型を確かめ、欠けた項目や不正な項目は既定値で補う。
 *
 * @returns 保存済みの設定。読み取れない項目は既定値。
 */
export const readRatingImageOptions = (): RatingImageOptions => {
  let stored: Record<string, unknown> = {}
  try {
    const parsed: unknown = JSON.parse(readLocalStorage(RATING_IMAGE_OPTIONS_STORAGE_KEY) ?? '{}')
    if (parsed !== null && typeof parsed === 'object') stored = parsed as Record<string, unknown>
  } catch {
    // 壊れた JSON は既定値で扱う。
  }

  /**
   * 保存値が真偽値ならそれを、そうでなければ既定値を返す。
   *
   * @param key - 設定項目名。
   * @returns 設定値。
   */
  const pickBoolean = (key: Exclude<keyof RatingImageOptions, 'version'>): boolean => {
    const value = stored[key]
    return typeof value === 'boolean' ? value : RATING_IMAGE_OPTIONS_DEFAULT[key]
  }

  return {
    version:
      typeof stored.version === 'string' ? stored.version : RATING_IMAGE_OPTIONS_DEFAULT.version,
    showLatestUpdateBadge: pickBoolean('showLatestUpdateBadge'),
    applyPossession: pickBoolean('applyPossession'),
    hidePlayerLevel: pickBoolean('hidePlayerLevel'),
    hideClassEmblem: pickBoolean('hideClassEmblem'),
  }
}

/**
 * レーティング枠画像の画像化設定を保存する。
 *
 * @param options - 保存する設定。
 * @returns なし。
 */
export const saveRatingImageOptions = (options: RatingImageOptions): void =>
  writeLocalStorage(RATING_IMAGE_OPTIONS_STORAGE_KEY, JSON.stringify(options))

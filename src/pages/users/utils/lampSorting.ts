import { FULL_CHAIN_ORDER } from '../../../utils/goalLamp'
import { MAX_SCORE } from '../../../utils/scoreRank'

export type HardLampKey =
  | 'FAILED'
  | 'CLEAR'
  | 'HARD'
  | 'BRAVE'
  | 'ABSOLUTE'
  | 'CATASTROPHY'
  | 'NONE'
  | 'UNPLAYED'

export const HARD_LAMP_ORDER: Record<HardLampKey, number> = {
  FAILED: -1,
  CLEAR: 0,
  HARD: 1,
  BRAVE: 2,
  ABSOLUTE: 3,
  CATASTROPHY: 4,
  NONE: 5,
  UNPLAYED: 6,
}

export const NO_HARD_CLEAR_LAMPS = new Set<HardLampKey>(['NONE', 'UNPLAYED'])

export type ComboLampKey =
  | 'NONE'
  | 'FULL COMBO'
  | 'ALL JUSTICE'
  | 'ALL JUSTICE CRITICAL'
  | 'UNPLAYED'

export const COMBO_LAMP_ORDER: Record<ComboLampKey, number> = {
  NONE: 0,
  'FULL COMBO': 1,
  'ALL JUSTICE': 2,
  'ALL JUSTICE CRITICAL': 3,
  UNPLAYED: 4,
}

/**
 * コンボランプをソート用のキーに正規化する。
 *
 * @param isPlayed - プレイ済みかどうか。
 * @param comboLamp - APIのコンボランプ値。
 * @param score - AJC判定に使うスコア。
 * @returns NONE、FULL COMBO、ALL JUSTICE、ALL JUSTICE CRITICAL、UNPLAYED のいずれか。
 */
export const getComboLampKey = (
  isPlayed: boolean,
  comboLamp: string | null | undefined,
  score?: number
): ComboLampKey => {
  if (!isPlayed) {
    return 'UNPLAYED'
  }

  if (comboLamp === null || comboLamp === undefined) {
    return 'NONE'
  }

  if (comboLamp === 'ALL JUSTICE' && score === MAX_SCORE) {
    return 'ALL JUSTICE CRITICAL'
  }

  if (
    comboLamp === 'FULL COMBO' ||
    comboLamp === 'ALL JUSTICE' ||
    comboLamp === 'NONE' ||
    comboLamp === 'UNPLAYED'
  ) {
    return comboLamp as ComboLampKey
  }

  return 'NONE'
}

/**
 * コンボランプを比較する。
 *
 * @param left - 左側の比較対象。
 * @param right - 右側の比較対象。
 * @returns 比較結果と方向反転をスキップするかどうか。
 */
export const compareComboLamp = (
  left: { is_played: boolean; combo_lamp: string | null | undefined; score?: number },
  right: { is_played: boolean; combo_lamp: string | null | undefined; score?: number }
): { comparison: number; skipDirection: boolean } => {
  const leftMissing = !left.is_played
  const rightMissing = !right.is_played

  if (leftMissing && rightMissing) return { comparison: 0, skipDirection: false }
  if (leftMissing) return { comparison: 1, skipDirection: true }
  if (rightMissing) return { comparison: -1, skipDirection: true }

  const leftKey = getComboLampKey(left.is_played, left.combo_lamp, left.score)
  const rightKey = getComboLampKey(right.is_played, right.combo_lamp, right.score)

  return {
    comparison:
      (COMBO_LAMP_ORDER[leftKey] ?? Number.MAX_SAFE_INTEGER) -
      (COMBO_LAMP_ORDER[rightKey] ?? Number.MAX_SAFE_INTEGER),
    skipDirection: false,
  }
}
export const getHardLampKey = (
  isPlayed: boolean,
  clearLamp: string | null | undefined
): HardLampKey => {
  if (!isPlayed) {
    return 'UNPLAYED'
  }

  if (clearLamp === null || clearLamp === undefined) {
    return 'NONE'
  }

  return (clearLamp as HardLampKey) ?? 'NONE'
}

export const compareHardLamp = (
  left: { is_played: boolean; clear_lamp: string | null | undefined },
  right: { is_played: boolean; clear_lamp: string | null | undefined }
): { comparison: number; skipDirection: boolean } => {
  const leftKey = getHardLampKey(left.is_played, left.clear_lamp)
  const rightKey = getHardLampKey(right.is_played, right.clear_lamp)

  const leftMissing = NO_HARD_CLEAR_LAMPS.has(leftKey)
  const rightMissing = NO_HARD_CLEAR_LAMPS.has(rightKey)

  if (leftMissing && rightMissing) return { comparison: 0, skipDirection: false }
  if (leftMissing) return { comparison: 1, skipDirection: true }
  if (rightMissing) return { comparison: -1, skipDirection: true }

  return {
    comparison:
      (HARD_LAMP_ORDER[leftKey] ?? Number.MAX_SAFE_INTEGER) -
      (HARD_LAMP_ORDER[rightKey] ?? Number.MAX_SAFE_INTEGER),
    skipDirection: false,
  }
}

/** ソートで扱うFULL CHAINランプのキー。未設定はNONE、未プレイはUNPLAYED */
export type FullChainLampKey =
  | 'NONE'
  | 'FULL CHAIN GOLD'
  | 'FULL CHAIN PLATINUM'
  | 'FULL CHAIN RAINBOW'
  | 'UNPLAYED'

/** FULL CHAINランプの昇順。ランプなしを先頭、未プレイを末尾に置く */
export const FULL_CHAIN_LAMP_ORDER: Record<FullChainLampKey, number> = {
  NONE: 0,
  ...FULL_CHAIN_ORDER,
  UNPLAYED: Object.keys(FULL_CHAIN_ORDER).length + 1,
}

/**
 * FULL CHAINランプをソート用のキーに正規化する。
 * @param isPlayed プレイ済みかどうか
 * @param fullChain FULL CHAINランプ値
 * @returns 比較可能なFULL CHAINランプキー
 */
export const getFullChainLampKey = (
  isPlayed: boolean,
  fullChain: string | null | undefined
): FullChainLampKey => {
  if (!isPlayed) return 'UNPLAYED'
  if (fullChain === null || fullChain === undefined) return 'NONE'
  if (
    fullChain === 'FULL CHAIN GOLD' ||
    fullChain === 'FULL CHAIN PLATINUM' ||
    fullChain === 'FULL CHAIN RAINBOW'
  )
    return fullChain
  return 'NONE'
}

/**
 * FULL CHAINランプを比較する。
 * @param left 左側の比較対象
 * @param right 右側の比較対象
 * @returns 比較結果と方向反転をスキップするかどうか
 */
export const compareFullChainLamp = (
  left: { is_played: boolean; full_chain: string | null | undefined },
  right: { is_played: boolean; full_chain: string | null | undefined }
): { comparison: number; skipDirection: boolean } => {
  const leftMissing = !left.is_played
  const rightMissing = !right.is_played

  if (leftMissing && rightMissing) return { comparison: 0, skipDirection: false }
  if (leftMissing) return { comparison: 1, skipDirection: true }
  if (rightMissing) return { comparison: -1, skipDirection: true }

  const leftKey = getFullChainLampKey(left.is_played, left.full_chain)
  const rightKey = getFullChainLampKey(right.is_played, right.full_chain)

  return {
    comparison:
      (FULL_CHAIN_LAMP_ORDER[leftKey] ?? Number.MAX_SAFE_INTEGER) -
      (FULL_CHAIN_LAMP_ORDER[rightKey] ?? Number.MAX_SAFE_INTEGER),
    skipDirection: false,
  }
}

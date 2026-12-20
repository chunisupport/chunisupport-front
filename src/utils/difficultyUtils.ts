import {
  DIFFICULTY_BADGE_CLASS_MAP,
  DIFFICULTY_CARD_BORDER_CLASS_MAP,
  DIFFICULTY_SINGLE_LETTER_MAP,
  normalizePlayerDataDifficulty,
  PLAYER_DATA_DIFFICULTY_ORDER,
} from '../constants/difficulty'
import type { PlayerDataDifficulty } from '../types/api'

/**
 * 難易度の略称を返す。
 * @param difficulty 難易度
 * @returns 難易度の略称
 */
export function difficultyShort(difficulty: string): string {
  const normalized = normalizePlayerDataDifficulty(difficulty)
  return normalized ? DIFFICULTY_SINGLE_LETTER_MAP[normalized] : ''
}

/**
 * URLクエリから取得した難易度値を比較用の大文字値へ正規化する。
 * @param difficulty URLクエリから取得した難易度値
 * @returns 正規化済みの難易度値
 */
export function normalizeDifficultyQueryValue(
  difficulty: string | string[] | null | undefined
): PlayerDataDifficulty | '' {
  const value = Array.isArray(difficulty) ? difficulty[0] : difficulty
  return value ? (normalizePlayerDataDifficulty(value) ?? '') : ''
}

/**
 * 難易度バッジ用のTailwindクラスを返す。
 * @param difficulty 難易度
 * @returns 背景色と文字色のトークンクラス
 */
export function difficultyBadgeClass(difficulty: string): string {
  const normalized = normalizePlayerDataDifficulty(difficulty)
  return normalized ? DIFFICULTY_BADGE_CLASS_MAP[normalized] : 'bg-action-secondary text-text'
}

/**
 * UserRecordCardの左端に表示する難易度色クラスを返す。
 * @param difficulty 難易度
 * @returns 疑似要素の背景色クラス
 */
export function difficultyCardBorderColor(difficulty: string): string {
  const normalized = normalizePlayerDataDifficulty(difficulty)
  return normalized ? DIFFICULTY_CARD_BORDER_CLASS_MAP[normalized] : 'before:bg-border-strong'
}

/**
 * 通常譜面の難易度をゲーム内の順序（BASIC → ULTIMA）で比較する。
 * @param left 比較元の難易度
 * @param right 比較先の難易度
 * @returns left が先なら負数、同じなら0、後なら正数
 */
export function comparePlayerDataDifficulty(
  left: PlayerDataDifficulty,
  right: PlayerDataDifficulty
): number {
  return PLAYER_DATA_DIFFICULTY_ORDER[left] - PLAYER_DATA_DIFFICULTY_ORDER[right]
}

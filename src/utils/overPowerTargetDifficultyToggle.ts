import { THEORETICAL_OVER_POWER_TARGET_FILTER } from '../constants/chart'

/**
 * 理論値OVER POWER対象と通常難易度が同時に選ばれない次の選択状態を作る。
 *
 * @param current - 現在選択中の難易度（OP対象を含む）。
 * @param toggled - 切り替える難易度。
 * @returns 切り替え後の難易度。
 */
export const toggleOverPowerTargetDifficulty = <T extends string>(
  current: readonly T[],
  toggled: T
): T[] => {
  if (toggled === THEORETICAL_OVER_POWER_TARGET_FILTER) {
    return current.includes(toggled) ? [] : [toggled]
  }

  const withoutOpTarget = current.filter(
    (difficulty) => difficulty !== THEORETICAL_OVER_POWER_TARGET_FILTER
  )
  return withoutOpTarget.includes(toggled)
    ? withoutOpTarget.filter((difficulty) => difficulty !== toggled)
    : [...withoutOpTarget, toggled]
}

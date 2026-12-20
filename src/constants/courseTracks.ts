import type { CourseTrackSelectionType } from '../types/api'
import { COURSE_TRACK_COUNT } from '../utils/courseScoreRank'

/** 固定位置として描画する3枠のトラック番号。 */
export const COURSE_TRACK_NUMBERS = Array.from(
  { length: COURSE_TRACK_COUNT },
  (_, index) => index + 1
)

/** 選曲方式の表示名。ランダム枠は CHUNITHM-NET の表記に合わせて区別しない。 */
export const COURSE_TRACK_SELECTION_LABELS: Record<CourseTrackSelectionType, string> = {
  FIXED: '固定',
  RANDOM_FILTER: 'RANDOM',
  RANDOM_POOL: 'RANDOM',
}

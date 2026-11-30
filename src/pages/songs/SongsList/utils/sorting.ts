import type { MasterItemDTO, SongDTO } from '../../../../types/api'
import {
  compareMasterItemNamesKeepingUnknownLast,
  createMasterItemOrderMap,
} from '../../../../utils/masterData'
import { compareSongsByReading } from '../../../../utils/songTitleSorting'
import { compareNullableNumber } from '../../../../utils/sortConditions'
import type { SortDirection } from '../../../../utils/sortingQuery'
import type { SongChartDisplayMode } from '../constants'

export type SongSortKey =
  | 'title'
  | 'artist'
  | 'genre'
  | 'release'
  | 'bpm'
  | 'basic'
  | 'advanced'
  | 'expert'
  | 'master'
  | 'ultima'

const jaCollator = new Intl.Collator('ja')

const CHART_SORT_KEY_MAP = {
  basic: 'BASIC',
  advanced: 'ADVANCED',
  expert: 'EXPERT',
  master: 'MASTER',
  ultima: 'ULTIMA',
} as const satisfies Partial<Record<SongSortKey, keyof SongDTO['charts']>>

/**
 * 楽曲のリリース日を比較用のタイムスタンプへ変換する。
 *
 * @param release - 楽曲のリリース日。
 * @returns エポックミリ秒。未設定や解釈できない日付は null。
 */
export const releaseTimestamp = (release: string | null): number | null => {
  const parsed = Date.parse(release ?? '')
  return Number.isFinite(parsed) ? parsed : null
}

/**
 * 選択列と表示モードに従って楽曲を安定ソートする。
 * @param songs - 絞り込み済みの楽曲。
 * @param currentSortKey - ソート対象列。
 * @param currentSortDirection - 昇順または降順。
 * @param genres - ジャンルの表示順。
 * @param displayMode - 難易度列で比較する値。
 * @returns 未設定値を末尾に配置した楽曲一覧。ソート解除時は元の配列。
 */
export const sortSongs = (
  songs: SongDTO[],
  currentSortKey: SongSortKey | null,
  currentSortDirection: SortDirection | null,
  genres?: MasterItemDTO[],
  displayMode: SongChartDisplayMode = 'const'
): SongDTO[] => {
  if (!currentSortKey || !currentSortDirection) {
    return songs
  }

  const direction = currentSortDirection === 'asc' ? 1 : -1
  const genreOrderMap = createMasterItemOrderMap(genres)

  return songs
    .map((song, index) => ({ song, index }))
    .sort((a, b) => {
      const left = a.song
      const right = b.song
      let comparison = 0

      switch (currentSortKey) {
        case 'title':
          comparison = compareSongsByReading(left, right)
          break
        case 'artist':
          comparison = jaCollator.compare(left.artist, right.artist)
          break
        case 'genre': {
          const genreComparison = compareMasterItemNamesKeepingUnknownLast(
            left.genre,
            right.genre,
            genreOrderMap,
            currentSortDirection
          )
          if (genreComparison !== 0) return genreComparison
          break
        }
        case 'release':
          comparison = compareNullableNumber(
            releaseTimestamp(left.release),
            releaseTimestamp(right.release),
            direction
          )
          if (comparison !== 0) return comparison
          break
        case 'bpm':
          comparison = compareNullableNumber(left.bpm, right.bpm, direction)
          if (comparison !== 0) return comparison
          break
        default: {
          const difficulty = CHART_SORT_KEY_MAP[currentSortKey]
          const leftChart = left.charts[difficulty]
          const rightChart = right.charts[difficulty]
          comparison = compareNullableNumber(
            leftChart?.[displayMode],
            rightChart?.[displayMode],
            direction
          )
          if (comparison !== 0) return comparison
          break
        }
      }

      if (comparison !== 0) {
        return comparison * direction
      }

      return a.index - b.index
    })
    .map(({ song }) => song)
}

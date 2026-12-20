import type { MasterItemDTO, WorldsendSongDTO } from '../../../../types/api'
import {
  compareMasterItemNamesKeepingUnknownLast,
  createMasterItemOrderMap,
} from '../../../../utils/masterData'
import { compareSongsByReading } from '../../../../utils/songTitleSorting'
import { compareNullableNumber } from '../../../../utils/sortConditions'
import type { SortDirection } from '../../../../utils/sortingQuery'
import { releaseTimestamp } from '../../SongsList/utils/sorting'

/** WORLD'S END 楽曲一覧のソートキー */
export type WorldsendSongSortKey =
  | 'title'
  | 'artist'
  | 'genre'
  | 'release'
  | 'bpm'
  | 'attribute'
  | 'level'
  | 'notes'

const jaCollator = new Intl.Collator('ja')

const compareNullableString = (
  left: string | null | undefined,
  right: string | null | undefined,
  direction: number
): number => {
  const leftMissing = left === null || left === undefined || left === ''
  const rightMissing = right === null || right === undefined || right === ''

  if (leftMissing && rightMissing) return 0
  if (leftMissing) return 1
  if (rightMissing) return -1

  return jaCollator.compare(left, right) * direction
}

/**
 * WORLD'S END 楽曲を指定キーで安定ソートする。
 *
 * @param songs - ソート対象の楽曲。
 * @param currentSortKey - ソートキー。未指定なら入力順のまま返す。
 * @param currentSortDirection - 昇順または降順。未指定なら入力順のまま返す。
 * @param genres - ジャンルマスタ。ジャンルソート時の並び順に使う。
 * @returns ソート済みの楽曲配列。
 */
export const sortWorldsendSongs = (
  songs: WorldsendSongDTO[],
  currentSortKey: WorldsendSongSortKey | null,
  currentSortDirection: SortDirection | null,
  genres?: MasterItemDTO[]
): WorldsendSongDTO[] => {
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
      const leftChart = left.charts.WORLDSEND
      const rightChart = right.charts.WORLDSEND
      let comparison = 0

      switch (currentSortKey) {
        case 'title':
          comparison = compareSongsByReading(left, right)
          break
        case 'artist':
          comparison = jaCollator.compare(left.artist, right.artist)
          break
        case 'genre':
          if (!left.genre || !right.genre) {
            comparison = compareNullableString(left.genre, right.genre, direction)
          } else {
            comparison = compareMasterItemNamesKeepingUnknownLast(
              left.genre,
              right.genre,
              genreOrderMap,
              currentSortDirection
            )
          }
          if (comparison !== 0) return comparison
          break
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
        case 'attribute':
          comparison = compareNullableString(leftChart?.attribute, rightChart?.attribute, direction)
          if (comparison !== 0) return comparison
          break
        case 'level':
          comparison = compareNullableNumber(
            leftChart?.level_star,
            rightChart?.level_star,
            direction
          )
          if (comparison !== 0) return comparison
          break
        case 'notes':
          comparison = compareNullableNumber(leftChart?.notes, rightChart?.notes, direction)
          if (comparison !== 0) return comparison
          break
      }

      if (comparison !== 0) {
        return comparison * direction
      }

      return a.index - b.index
    })
    .map(({ song }) => song)
}

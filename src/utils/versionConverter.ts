import type { VersionDTO, VersionSummaryDTO } from '../types/api'
import { getTodayChunithmDate } from './chunithmDate'

export { getTodayChunithmDate }

type VersionLike = Pick<VersionDTO, 'name' | 'released_at'> | VersionSummaryDTO

const ORIGINAL_VERSION_NAMES = new Set(['CHUNITHM', 'CHUNITHM PLUS'])

/**
 * 稼働開始日が基準日以前のバージョンだけに絞る。
 *
 * 選択肢・初期値の生成用。楽曲リリース日からバージョンを解決する処理は
 * 全件で行い、未来曲が未来名になることで既定フィルターから外れる。
 *
 * @param versions - APIから返されたバージョン一覧。
 * @param referenceDate - 公開済み判定に使うCHUNITHM運用日（YYYY-MM-DD、JST 07:00切替）。既定は現在の運用日。
 * @returns 基準日以前に稼働開始したバージョン一覧。順序は変えない。
 */
export function filterReleasedVersions<T extends VersionLike>(
  versions: readonly T[],
  referenceDate: string = getTodayChunithmDate()
): T[] {
  return versions.filter((version) => version.released_at.slice(0, 10) <= referenceDate)
}

/**
 * バージョン一覧を稼働開始日の新しい順に並べる。
 * API の返却順に依存せず、選択肢の表示順を揃えるために使う。
 *
 * @param versions - バージョン一覧。
 * @returns 稼働開始日の降順、同日なら名前の降順に並べた新しい配列。
 */
export function sortVersionsNewestFirst<T extends VersionLike>(versions: readonly T[]): T[] {
  return [...versions].sort(
    (left, right) =>
      right.released_at.localeCompare(left.released_at) || right.name.localeCompare(left.name, 'ja')
  )
}

/**
 * バージョン名の短縮表示を返す。
 *
 * @param versionName - APIから返されたバージョン名。
 * @returns 短縮表示したバージョン名。
 */
export function getShortVersionName(versionName: string): string {
  const normalized = versionName.trim()
  if (ORIGINAL_VERSION_NAMES.has(normalized)) {
    return normalized
  }

  return normalized.replace(/^CHUNITHM\s+/, '')
}

/**
 * 公開済みバージョンの短縮名一覧を返す。
 * フィルター選択肢と、全選択を未指定へ揃える判定に使う。
 *
 * @param versions - APIから返されたバージョン一覧。
 * @param referenceDate - 公開済み判定に使うCHUNITHM運用日（YYYY-MM-DD、JST 07:00切替）。既定は現在の運用日。
 * @returns 基準日以前に稼働開始したバージョンの短縮名。順序は変えない。
 */
export function getReleasedVersionShortNames(
  versions: readonly VersionLike[],
  referenceDate?: string
): string[] {
  const released =
    referenceDate === undefined
      ? filterReleasedVersions(versions)
      : filterReleasedVersions(versions, referenceDate)
  return released.map((version) => getShortVersionName(version.name))
}

/** バージョン一覧ごとの、リリース日（YYYY-MM-DD）から解決したバージョン名のキャッシュ */
const versionNameByReleaseDateCache = new WeakMap<readonly VersionLike[], Map<string, string>>()

/**
 * リリース日から該当するバージョン名を返す。
 * 結果はバージョン一覧の配列ごとにキャッシュする。
 *
 * @param releaseDate - 楽曲のリリース日。
 * @param versions - APIから返されたバージョン一覧。未来分も含めた全件で解決する。
 * @returns 該当するバージョン名。不明な場合は「不明」。
 */
export function resolveVersionNameByReleaseDate(
  releaseDate: string | null,
  versions: readonly VersionLike[]
): string {
  if (!releaseDate) {
    return '不明'
  }

  const normalizedReleaseDate = releaseDate.slice(0, 10)
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/
  if (!dateRegex.test(normalizedReleaseDate)) {
    return '不明'
  }

  let cache = versionNameByReleaseDateCache.get(versions)
  if (!cache) {
    cache = new Map()
    versionNameByReleaseDateCache.set(versions, cache)
  }
  const cached = cache.get(normalizedReleaseDate)
  if (cached !== undefined) return cached

  // 日付順に並べたとき最後に該当するバージョン = リリース日が最も新しい該当バージョン
  let candidate: VersionLike | null = null
  for (const version of versions) {
    if (
      normalizedReleaseDate >= version.released_at.slice(0, 10) &&
      (!candidate || version.released_at >= candidate.released_at)
    ) {
      candidate = version
    }
  }

  const name = candidate?.name ?? '不明'
  cache.set(normalizedReleaseDate, name)
  return name
}

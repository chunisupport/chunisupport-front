import type { Navigator } from '@solidjs/router'
import { saveStandardRecordFilterSetting } from '../../repositories/viewSettingsRepository'
import { publishStandardRecordFilter } from '../../stores/standardRecordNavigation'
import type { FilterState } from '../../types/recordFilter'
import { buildUserProfilePagePath } from '../../utils/userProfileRoute'
import { scrollToUserProfileContent } from '../../utils/userProfileScroll'

/** 他画面から通常レコードを開くときのソート指定（URLクエリ） */
export const STANDARD_RECORD_SORT_QUERIES = {
  /** スコアの高い順。達成に近い譜面から並べる */
  scoreDesc: 'sortcol=score&sortorder=desc',
  /** OVER POWERの高い順 */
  overPowerDesc: 'sortcol=overpower&sortorder=desc',
} as const

/** 通常レコードを開くための指定 */
export type OpenStandardRecordWithFilterOptions = {
  /** 画面遷移に使う関数（useNavigate の戻り値） */
  navigate: Navigator
  /** 通常レコードを開くユーザー名 */
  username: string
  /** 遷移先で適用するフィルター */
  filter: FilterState
  /** 遷移先のソート指定 */
  sortQuery: (typeof STANDARD_RECORD_SORT_QUERIES)[keyof typeof STANDARD_RECORD_SORT_QUERIES]
}

/**
 * フィルターを通常レコードの適用中フィルターとして保存し、通常レコード画面へ引き継いで遷移する。
 * 保存に失敗した場合は遷移せずに拒否するため、呼び出し側で操作した要素の近くにエラーを表示する。
 *
 * @param options - 遷移関数、ユーザー名、フィルター、ソート指定。
 * @returns 保存と遷移の完了時に解決されるPromise。保存に失敗した場合は拒否される。
 */
export const openStandardRecordWithFilter = async (
  options: OpenStandardRecordWithFilterOptions
): Promise<void> => {
  await saveStandardRecordFilterSetting(options.filter)
  publishStandardRecordFilter(options.username, options.filter)
  options.navigate(
    `${buildUserProfilePagePath(options.username, 'record_normal')}?${options.sortQuery}`
  )
  scrollToUserProfileContent()
}

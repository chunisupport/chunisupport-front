import { queryOptions } from '@tanstack/solid-query'
import { fetchAnnouncements } from '../api/announcements'

/** ドキュメントサイトのお知らせqueryのkey factory。 */
export const announcementQueryKeys = {
  /** @returns 最新のお知らせ一覧のqueryキー。 */
  latest: () => ['docs-announcements', 'latest'] as const,
}

/**
 * ドキュメントサイトから最新のお知らせを取得するquery optionsを生成する。
 * 外部サイトへの再リクエストを避けるため、フォーカス復帰時は再取得しない。
 *
 * @returns 表示上限までのお知らせ一覧のquery options。
 */
export const announcementsQueryOptions = () =>
  queryOptions({
    queryKey: announcementQueryKeys.latest(),
    queryFn: fetchAnnouncements,
    refetchOnWindowFocus: false,
  })

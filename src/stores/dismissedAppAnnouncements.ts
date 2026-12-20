import { createSignal } from 'solid-js'
import type { AppAnnouncementDTO } from '../types/api'
import {
  type DismissedAppAnnouncements,
  getAppAnnouncementDismissKey,
  pruneDismissedAppAnnouncements,
  readDismissedAppAnnouncements,
  saveDismissedAppAnnouncements,
} from '../utils/appAnnouncement'

/** 一度読み書きしたユーザーの閉じた状態。未読込のユーザーは localStorage から読む */
// ユーザー名が `__proto__` などでも継承プロパティを拾わないよう、オブジェクトではなく Map で持つ。
const [dismissedByUser, setDismissedByUser] = createSignal<
  ReadonlyMap<string, DismissedAppAnnouncements>
>(new Map())

/**
 * 指定ユーザーの閉じた状態を返す。
 *
 * @param username - 対象ユーザー名。
 * @returns 閉じた状態。
 */
const getDismissed = (username: string): DismissedAppAnnouncements =>
  dismissedByUser().get(username) ?? readDismissedAppAnnouncements(username)

/**
 * 指定ユーザーの閉じた状態を更新し、localStorage へ保存する。
 *
 * @param username - 対象ユーザー名。
 * @param next - 新しい閉じた状態。
 * @returns なし。
 */
const updateDismissed = (username: string, next: DismissedAppAnnouncements): void => {
  setDismissedByUser((prev) => new Map(prev).set(username, next))
  saveDismissedAppAnnouncements(username, next)
}

/**
 * お知らせを閉じたかどうかを返す。
 *
 * @param username - 表示中のユーザー名。
 * @param announcement - 対象のお知らせ。
 * @returns 同じバージョンを閉じていれば true。
 */
export const isAppAnnouncementDismissed = (
  username: string,
  announcement: AppAnnouncementDTO
): boolean => getDismissed(username).includes(getAppAnnouncementDismissKey(announcement))

/**
 * お知らせを閉じた状態として記録する。
 *
 * @param username - 表示中のユーザー名。
 * @param announcement - 閉じるお知らせ。
 * @returns なし。
 */
export const dismissAppAnnouncement = (
  username: string,
  announcement: AppAnnouncementDTO
): void => {
  updateDismissed(username, [...getDismissed(username), getAppAnnouncementDismissKey(announcement)])
}

/**
 * 配信中一覧から消えたお知らせの記録を削除する。
 *
 * @param username - 表示中のユーザー名。
 * @param announcements - APIが返した配信中のお知らせ。
 * @returns なし。
 */
export const pruneDismissedAppAnnouncementsByActive = (
  username: string,
  announcements: AppAnnouncementDTO[]
): void => {
  const current = getDismissed(username)
  const next = pruneDismissedAppAnnouncements(current, announcements)
  if (next.length !== current.length) updateDismissed(username, next)
}

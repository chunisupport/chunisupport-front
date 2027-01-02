import { type Accessor, createEffect, createSignal, onCleanup } from 'solid-js'
import type { AppAnnouncementDTO } from '../types/api'

/** setTimeout に渡せる待ち時間の上限（約24.8日）。超えると即座に発火するため、ここで区切って予約し直す */
const MAX_TIMEOUT_MS = 2 ** 31 - 1

/**
 * お知らせの表示判定に使う現在時刻を提供する。
 * 画面を開いたままでも表示が切り替わるよう、お知らせの一覧が変わったときと、
 * いずれかの開始・終了時刻になったときに更新する。
 *
 * @param announcements - 表示対象のお知らせ。未取得の場合はundefined。
 * @returns 現在時刻（UNIXエポックからの経過ミリ秒）を返す Accessor。
 */
export const createAppAnnouncementClock = (
  announcements: Accessor<readonly AppAnnouncementDTO[] | undefined>
): Accessor<number> => {
  const [now, setNow] = createSignal(Date.now())

  createEffect(() => {
    const boundaries = (announcements() ?? []).flatMap((announcement) => [
      Date.parse(announcement.starts_at),
      Date.parse(announcement.expires_at),
    ])
    let timer: ReturnType<typeof setTimeout> | undefined

    /** 現在時刻を反映し、次の開始・終了時刻に再実行を予約する */
    const update = (): void => {
      const current = Date.now()
      setNow(current)
      const next = Math.min(...boundaries.filter((boundary) => boundary > current))
      if (Number.isFinite(next)) {
        timer = setTimeout(update, Math.min(next - current, MAX_TIMEOUT_MS))
      }
    }

    update()
    onCleanup(() => clearTimeout(timer))
  })

  return now
}

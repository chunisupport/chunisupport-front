import { createQuery } from '@tanstack/solid-query'
import { For, Show } from 'solid-js'
import {
  ANNOUNCEMENT_CARD_FRAME_CLASS,
  ANNOUNCEMENT_CARD_MIN_HEIGHT_CLASS,
  ANNOUNCEMENT_CATEGORY_CLASSES,
  ANNOUNCEMENT_CATEGORY_LABELS,
  ANNOUNCEMENT_LIST_MIN_HEIGHT_CLASS,
  ANNOUNCEMENTS_DISPLAY_LIMIT,
  ANNOUNCEMENTS_EMPTY_MESSAGE,
  ANNOUNCEMENTS_HEADING,
  ANNOUNCEMENTS_LIST_LINK_TEXT,
  ANNOUNCEMENTS_LIST_URL,
  ANNOUNCEMENTS_LOADING_LABEL,
} from '../../constants/announcements'
import { announcementsQueryOptions } from '../../queries/announcements'
import { formatAnnouncementDate } from '../../utils/announcementFeed'
import LoadError from '../LoadError/LoadError'
import Loading from '../Loading/Loading'

/** 読込中に高さを確保するスケルトンの件数。表示上限と同じ。 */
const ANNOUNCEMENT_SKELETON_IDS = Array.from(
  { length: ANNOUNCEMENTS_DISPLAY_LIMIT },
  (_, index) => index
)

/**
 * ドキュメントサイトから取得した最新のお知らせを表示する。
 * 読込中は表示件数分のスケルトンで高さを確保し、0〜2件や取得失敗でもその高さを維持する。
 *
 * @returns 読み込み状態を含むトップページのお知らせ欄。
 */
const Announcements = () => {
  const announcements = createQuery(announcementsQueryOptions)

  return (
    <section class="min-w-0">
      <div class="mb-3 flex items-center justify-between gap-3">
        <h2 class="text-xl font-semibold">{ANNOUNCEMENTS_HEADING}</h2>
        <a
          href={ANNOUNCEMENTS_LIST_URL}
          class="shrink-0 text-sm font-medium text-action-primary underline hover:text-action-primary-hover"
        >
          {ANNOUNCEMENTS_LIST_LINK_TEXT}
        </a>
      </div>

      <div class={ANNOUNCEMENT_LIST_MIN_HEIGHT_CLASS}>
        <Show
          when={!announcements.isPending}
          fallback={
            <div class="relative">
              <div class="space-y-2" aria-hidden="true">
                <For each={ANNOUNCEMENT_SKELETON_IDS}>
                  {() => (
                    <div
                      class={`${ANNOUNCEMENT_CARD_FRAME_CLASS} ${ANNOUNCEMENT_CARD_MIN_HEIGHT_CLASS} animate-pulse bg-surface-muted motion-reduce:animate-none`}
                    />
                  )}
                </For>
              </div>
              <div class="absolute inset-0">
                <Loading ariaLabel={ANNOUNCEMENTS_LOADING_LABEL} />
              </div>
            </div>
          }
        >
          <Show when={!announcements.isError} fallback={<LoadError error={announcements.error} />}>
            <Show
              when={(announcements.data?.length ?? 0) > 0}
              fallback={<p class="text-sm text-text-muted">{ANNOUNCEMENTS_EMPTY_MESSAGE}</p>}
            >
              <ul class="space-y-2">
                <For each={announcements.data}>
                  {(announcement) => (
                    <li>
                      <a
                        href={announcement.url}
                        class={`block ${ANNOUNCEMENT_CARD_FRAME_CLASS} ${ANNOUNCEMENT_CARD_MIN_HEIGHT_CLASS} bg-surface hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring`}
                      >
                        <div class="mb-2 flex flex-wrap items-center gap-2 text-xs text-text-muted">
                          <span
                            class={`rounded-full border px-2 py-0.5 font-medium ${ANNOUNCEMENT_CATEGORY_CLASSES[announcement.category]}`}
                          >
                            {ANNOUNCEMENT_CATEGORY_LABELS[announcement.category]}
                          </span>
                          <time dateTime={announcement.publishedAt}>
                            {formatAnnouncementDate(announcement.publishedAt)}
                          </time>
                        </div>
                        <p class="font-sans text-sm font-semibold text-text">
                          {announcement.title}
                        </p>
                        <p class="mt-1 line-clamp-2 font-sans text-sm text-text-muted">
                          {announcement.summary}
                        </p>
                      </a>
                    </li>
                  )}
                </For>
              </ul>
            </Show>
          </Show>
        </Show>
      </div>
    </section>
  )
}

export default Announcements

import Award from 'lucide-solid/icons/award'
import CalendarRange from 'lucide-solid/icons/calendar-range'
import ChartPie from 'lucide-solid/icons/chart-pie'
import DatabaseZap from 'lucide-solid/icons/database-zap'
import Music from 'lucide-solid/icons/eighth-notes'
import Flag from 'lucide-solid/icons/flag'
import ImageDown from 'lucide-solid/icons/image-down'
import Megaphone from 'lucide-solid/icons/megaphone'
import Route from 'lucide-solid/icons/route'
import Users from 'lucide-solid/icons/users'
import Wrench from 'lucide-solid/icons/wrench'
import type { JSX } from 'solid-js'
import { For } from 'solid-js'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { SelectableCardLink } from './SelectableCardButton'

/** スタッフ向けメニューカードに表示するアイコン種別 */
export type StaffMenuLinkIcon =
  | 'coverage'
  | 'maintenance'
  | 'users'
  | 'songs'
  | 'courses'
  | 'honors'
  | 'versions'
  | 'batch'
  | 'ratingImage'
  | 'announcements'
  | 'reports'

export type StaffMenuLink = {
  /** 遷移先のアプリ内パス */
  href: string
  /** カードに表示する画面名 */
  title: string
  /** カードに表示する画面の概要 */
  description: string
  /** カードに表示するアイコン種別 */
  icon: StaffMenuLinkIcon
}

type StaffMenuPageProps = {
  /** ドキュメントタイトル */
  pageTitle: string
  /** ページ上部に表示する見出し */
  heading: string
  /** ページ上部に表示するメニューの概要 */
  description: string
  /** メニューに表示する各画面へのリンク */
  links: readonly StaffMenuLink[]
  /** 見出しの下へ追加表示する権限固有の情報 */
  supplementaryContent?: JSX.Element
}

const STAFF_MENU_ICON_CLASS = 'h-5 w-5 text-action-primary'

/**
 * メニューリンクの種類に対応するアイコンを表示する。
 *
 * @param props.icon - 表示するメニューアイコンの種類。
 * @returns スタッフメニューカード用アイコン。
 */
const StaffMenuCardIcon = (props: { icon: StaffMenuLinkIcon }) => {
  switch (props.icon) {
    case 'coverage':
      return <ChartPie class={STAFF_MENU_ICON_CLASS} aria-hidden="true" />
    case 'maintenance':
      return <Wrench class={STAFF_MENU_ICON_CLASS} aria-hidden="true" />
    case 'users':
      return <Users class={STAFF_MENU_ICON_CLASS} aria-hidden="true" />
    case 'songs':
      return <Music class={STAFF_MENU_ICON_CLASS} aria-hidden="true" />
    case 'courses':
      return <Route class={STAFF_MENU_ICON_CLASS} aria-hidden="true" />
    case 'honors':
      return <Award class={STAFF_MENU_ICON_CLASS} aria-hidden="true" />
    case 'versions':
      return <CalendarRange class={STAFF_MENU_ICON_CLASS} aria-hidden="true" />
    case 'batch':
      return <DatabaseZap class={STAFF_MENU_ICON_CLASS} aria-hidden="true" />
    case 'ratingImage':
      return <ImageDown class={STAFF_MENU_ICON_CLASS} aria-hidden="true" />
    case 'announcements':
      return <Megaphone class={STAFF_MENU_ICON_CLASS} aria-hidden="true" />
    case 'reports':
      return <Flag class={STAFF_MENU_ICON_CLASS} aria-hidden="true" />
  }
}

/**
 * スタッフ権限別の管理画面リンクをカード形式で表示する。
 *
 * @param props - ページの表示文言とリンク一覧。
 * @returns 権限別のスタッフ向けメニュー。
 */
export const StaffMenuPage = (props: StaffMenuPageProps) => {
  useDocumentTitle(props.pageTitle)

  return (
    <div class="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4">
      <div>
        <h1 class="text-2xl font-semibold">{props.heading}</h1>
        <p class="mt-2 text-sm text-text-muted">{props.description}</p>
      </div>
      {props.supplementaryContent}

      <div class="grid gap-3 sm:grid-cols-2">
        <For each={props.links}>
          {(link) => (
            <SelectableCardLink
              href={link.href}
              class="min-h-24 items-center font-sans"
              icon={
                <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-surface-muted">
                  <StaffMenuCardIcon icon={link.icon} />
                </span>
              }
              title={link.title}
              titleClass="text-base"
              description={link.description}
            />
          )}
        </For>
      </div>
    </div>
  )
}

import ChevronLeft from 'lucide-solid/icons/chevron-left'
import ChevronRight from 'lucide-solid/icons/chevron-right'
import type { Accessor, JSX } from 'solid-js'
import { createMemo, For, Show } from 'solid-js'
import { buildPaginationItems, type PaginationItem } from '../../utils/pagination'
import { AppButton, AppIconButton } from './AppButton'
import { PAGINATION_NAV_COPY } from './PaginationNav.constants'

type PaginationNavProps = {
  /** 現在のページ番号（1始まり） */
  currentPage: number
  /** 総ページ数 */
  totalPages: number
  /** ページ変更を無効にするか */
  disabled?: boolean
  /** 選択したページ番号の通知先 */
  onPageChange: (page: number) => void
  /** スクリーンリーダー向けラベル。省略時は共通文言を使う */
  labels?: {
    nav: string
    previous: string
    next: string
  }
}

const COMPACT_SIBLING_COUNT = 0
const PAGE_NUMBER_BUTTON_CLASS =
  'min-h-9 min-w-9 shrink-0 px-1.5! py-1! font-jost tabular-nums sm:min-h-10 sm:min-w-10 sm:px-2! sm:py-2!'

/**
 * 先頭・末尾・現在ページ付近の番号が並ぶページネーションを表示する。
 * 狭い画面幅（sm未満）では隣接ページを省いたコンパクト表示にして1行に収める。
 *
 * @param props - 現在ページ、総ページ数、無効状態、ページ変更ハンドラー。
 * @returns 総ページ数が2以上のときだけ表示するページ番号ナビゲーション。
 */
export const PaginationNav = (props: PaginationNavProps): JSX.Element => {
  const labels = () => props.labels ?? PAGINATION_NAV_COPY
  const compactItems = createMemo(() =>
    buildPaginationItems(props.currentPage, props.totalPages, COMPACT_SIBLING_COUNT)
  )
  const items = createMemo(() => buildPaginationItems(props.currentPage, props.totalPages))

  /**
   * 指定ページへ移動する。範囲外・同一ページ・無効時は何もしない。
   *
   * @param nextPage - 移動先のページ番号。
   */
  const goToPage = (nextPage: number): void => {
    if (props.disabled) return
    if (nextPage < 1 || nextPage > props.totalPages) return
    if (nextPage === props.currentPage) return
    props.onPageChange(nextPage)
  }

  /**
   * ページ番号と省略記号のリスト項目を描画する。
   *
   * @param listItems - 表示するページネーション項目のアクセサ。
   * @returns リスト項目のJSX要素。
   */
  const renderPageItems = (listItems: Accessor<PaginationItem[]>): JSX.Element => (
    <For each={listItems()}>
      {(item) => (
        <li>
          <Show
            when={item.type === 'page' ? item.page : false}
            fallback={
              <span class="px-0.5 text-text-muted sm:px-1" aria-hidden="true">
                …
              </span>
            }
          >
            {(pageNumber) => (
              <AppButton
                variant={pageNumber() === props.currentPage ? 'primary' : 'surface'}
                size="sm"
                class={PAGE_NUMBER_BUTTON_CLASS}
                aria-current={pageNumber() === props.currentPage ? 'page' : undefined}
                disabled={props.disabled}
                onClick={() => goToPage(pageNumber())}
              >
                {pageNumber()}
              </AppButton>
            )}
          </Show>
        </li>
      )}
    </For>
  )

  return (
    <Show when={props.totalPages > 1}>
      <nav aria-label={labels().nav}>
        <div class="flex items-center justify-center gap-1 sm:justify-end">
          <AppIconButton
            size="sm"
            class="shrink-0 sm:h-10 sm:w-10"
            aria-label={labels().previous}
            disabled={props.disabled || props.currentPage <= 1}
            onClick={() => goToPage(props.currentPage - 1)}
          >
            <ChevronLeft size={20} aria-hidden="true" />
          </AppIconButton>
          <ol class="flex items-center gap-1 sm:hidden">{renderPageItems(compactItems)}</ol>
          <ol class="hidden items-center gap-1 sm:flex">{renderPageItems(items)}</ol>
          <AppIconButton
            size="sm"
            class="shrink-0 sm:h-10 sm:w-10"
            aria-label={labels().next}
            disabled={props.disabled || props.currentPage >= props.totalPages}
            onClick={() => goToPage(props.currentPage + 1)}
          >
            <ChevronRight size={20} aria-hidden="true" />
          </AppIconButton>
        </div>
      </nav>
    </Show>
  )
}

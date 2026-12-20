import { type Component, createMemo, createSignal, createUniqueId, Show } from 'solid-js'
import type { AdminUserDailyRegistrationDTO } from '../../types/api'
import { formatInteger } from '../../utils/numberFormat'
import { ADMIN_USER_STATISTICS_COPY } from './AdminUsersPage.constants'
import {
  buildRegistrationSparklineGeometry,
  formatSparklineDateLabel,
  resolveNearestSparklineIndex,
  SPARKLINE_VIEWBOX,
} from './adminUserRegistrationSparkline'

interface AdminUserTotalCardProps {
  /** 全ユーザー数 */
  totalUsers: number
  /** 日別新規登録者数の推移（古い日付順） */
  dailyRegistrations?: readonly AdminUserDailyRegistrationDTO[]
}

/**
 * 管理者向けユーザー集計の全ユーザーカード。
 * 背面に1日あたりの新規登録者数スパークラインを描画し、ホバー位置の日付と登録者数を表示する。
 *
 * @param props - 全ユーザー数と日別新規登録者数。
 * @returns 全ユーザー統計カード。
 */
export const AdminUserTotalCard: Component<AdminUserTotalCardProps> = (props) => {
  const gradientId = createUniqueId()
  const [hoveredIndex, setHoveredIndex] = createSignal<number | null>(null)

  const geometry = createMemo(() =>
    buildRegistrationSparklineGeometry(props.dailyRegistrations ?? [])
  )

  const hoveredPoint = createMemo(() => {
    const currentGeometry = geometry()
    const index = hoveredIndex()
    if (!currentGeometry || index === null) return null
    return currentGeometry.points[index] ?? null
  })

  /**
   * カード上のポインタ位置から最も近い日付のインデックスを選択する。
   *
   * @param event - カード上のポインタ移動イベント。
   */
  const handlePointerMove = (event: PointerEvent & { currentTarget: HTMLDivElement }): void => {
    const currentGeometry = geometry()
    if (!currentGeometry) return

    const rect = event.currentTarget.getBoundingClientRect()
    const nextIndex = resolveNearestSparklineIndex(
      event.clientX - rect.left,
      rect.width,
      currentGeometry.points.length
    )
    setHoveredIndex(nextIndex)
  }

  /**
   * カード外へポインタが出たときにホバー選択を解除する。
   */
  const handlePointerLeave = (): void => {
    setHoveredIndex(null)
  }

  return (
    <div
      class="relative overflow-hidden rounded-lg border border-border bg-surface p-4 shadow-sm"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onPointerCancel={handlePointerLeave}
    >
      <Show when={geometry()}>
        {(currentGeometry) => (
          <>
            <svg
              class="pointer-events-none absolute inset-0 h-full w-full text-primary-500"
              viewBox={`0 0 ${SPARKLINE_VIEWBOX.width} ${SPARKLINE_VIEWBOX.height}`}
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="currentColor" stop-opacity="0.22" />
                  <stop offset="100%" stop-color="currentColor" stop-opacity="0" />
                </linearGradient>
              </defs>
              <path d={currentGeometry().areaPath} fill={`url(#${gradientId})`} />
              <path
                d={currentGeometry().linePath}
                fill="none"
                stroke="currentColor"
                stroke-opacity="0.45"
                stroke-width="1.5"
                stroke-linejoin="round"
                stroke-linecap="round"
                vector-effect="non-scaling-stroke"
              />
            </svg>

            <Show when={hoveredPoint()}>
              {(point) => (
                <>
                  <div
                    class="pointer-events-none absolute inset-y-0 w-px -translate-x-1/2 bg-primary-500/40"
                    style={{ left: `${point().x}%` }}
                    aria-hidden="true"
                  />
                  <div
                    class="pointer-events-none absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary-500 ring-2 ring-surface"
                    style={{
                      left: `clamp(5px, ${point().x}%, calc(100% - 5px))`,
                      top: `${point().y}%`,
                    }}
                    aria-hidden="true"
                  />
                  <div
                    class="pointer-events-none absolute top-2 right-2.5 z-20 flex items-baseline gap-1.5 rounded-md border border-border bg-surface/90 px-2 py-0.5 text-xs shadow-sm backdrop-blur-xs"
                    aria-hidden="true"
                  >
                    <span class="font-jost text-text-muted tabular-nums">
                      {formatSparklineDateLabel(point().date)}
                    </span>
                    <span class="font-jost font-semibold text-text tabular-nums">
                      +{formatInteger(point().count)}
                    </span>
                  </div>
                </>
              )}
            </Show>
          </>
        )}
      </Show>

      <p class="relative z-10 text-sm text-text-muted">{ADMIN_USER_STATISTICS_COPY.totalUsers}</p>
      <p class="relative z-10 mt-1 font-jost text-3xl font-semibold text-text tabular-nums">
        {formatInteger(props.totalUsers)}
      </p>
    </div>
  )
}

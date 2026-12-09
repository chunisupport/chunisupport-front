import { Toast, toaster } from '@kobalte/core/toast'
import CheckCircle from 'lucide-solid/icons/circle-check-big'
import CircleAlert from 'lucide-solid/icons/circle-exclamation-point'
import Info from 'lucide-solid/icons/info'
import X from 'lucide-solid/icons/x'
import { type JSX, Show } from 'solid-js'
import { Portal } from 'solid-js/web'
import { navBarSide, navRailSide } from '../../stores/navPlacementPreferences'
import type { NavBarSide, NavRailSide } from '../../utils/navPlacementPreference'
import { AppButton } from './AppButton'

type AppToastTone = 'success' | 'error' | 'info'

type AppToastOptions = {
  /** トーストの見た目と読み上げ優先度を決める種別 */
  tone: AppToastTone
  /** トースト本文として表示する文言 */
  message: string
  /** 本文の下に置く操作。指定時は利用者が操作するまで自動で閉じない。 */
  action?: {
    /** ボタンの文言 */
    label: string
    /** ボタン押下時の処理 */
    onClick: () => void
  }
}

const APP_TOAST_DURATION_MS = 3000
const APP_TOAST_REGION_LABEL = '通知'
const APP_TOAST_CLOSE_LABEL = '通知を閉じる'

/** 狭い画面で、上側の横バーにトーストが重ならないよう上端からの距離を決めるクラス */
const APP_TOAST_BAR_OFFSET_CLASS: Record<NavBarSide, string> = {
  bottom: 'top-4',
  top: 'top-20 md:top-4',
}

/** 広い画面で、右側の縦レールにトーストが重ならないよう右端からの距離を決めるクラス */
const APP_TOAST_RAIL_OFFSET_CLASS: Record<NavRailSide, string> = {
  left: 'right-4',
  right: 'right-4 md:right-28',
}

const APP_TOAST_TONE_CLASS: Record<AppToastTone, string> = {
  success: 'border-success-border bg-surface-raised text-success',
  error: 'border-danger-border bg-surface-raised text-danger',
  info: 'border-border bg-surface-raised text-text',
}

/**
 * トースト種別に対応するアイコンを返す。
 *
 * @param tone - 表示するトーストの種別。
 * @returns 種別に対応するアイコン。
 */
const getAppToastIcon = (tone: AppToastTone): JSX.Element => {
  switch (tone) {
    case 'success':
      return <CheckCircle class="h-5 w-5" aria-hidden="true" />
    case 'error':
      return <CircleAlert class="h-5 w-5" aria-hidden="true" />
    case 'info':
      return <Info class="h-5 w-5" aria-hidden="true" />
  }
}

/**
 * アプリ共通のトースト領域を描画する。
 *
 * @returns Kobalte Toast の表示領域。
 */
export const AppToastRegion = (): JSX.Element => (
  <Portal>
    <Toast.Region
      aria-label={APP_TOAST_REGION_LABEL}
      duration={APP_TOAST_DURATION_MS}
      limit={4}
      pauseOnInteraction
      pauseOnPageIdle
      swipeDirection="right"
      topLayer
      class={`fixed z-100 w-[min(24rem,calc(100vw-2rem))] outline-none ${APP_TOAST_BAR_OFFSET_CLASS[navBarSide()]} ${APP_TOAST_RAIL_OFFSET_CLASS[navRailSide()]}`}
    >
      <Toast.List class="flex flex-col gap-3 outline-none" />
    </Toast.Region>
  </Portal>
)

/**
 * アプリ共通のトーストを表示する。
 *
 * @param options - 表示するトーストの種別、文言、任意の操作。
 * @returns 作成されたトーストID。
 */
export const showAppToast = (options: AppToastOptions): number =>
  toaster.show((props) => (
    <Toast
      toastId={props.toastId}
      priority={options.tone === 'error' ? 'high' : 'low'}
      persistent={options.action !== undefined}
      class={`overflow-hidden rounded-md border shadow-lg ${APP_TOAST_TONE_CLASS[options.tone]}`}
    >
      <div class="flex items-start gap-3 px-4 py-3">
        <span class="mt-0.5 shrink-0">{getAppToastIcon(options.tone)}</span>
        <div class="flex min-w-0 flex-1 flex-col items-start gap-2">
          <Toast.Description class="wrap-break-word text-sm leading-5">
            {options.message}
          </Toast.Description>
          <Show when={options.action}>
            {(action) => (
              <AppButton
                variant="primary"
                size="xs"
                onClick={(event: MouseEvent) => {
                  // スワイプで閉じた直後のクリックは Kobalte が取り消すため、操作として扱わない。
                  if (event.defaultPrevented) return
                  action().onClick()
                }}
              >
                {action().label}
              </AppButton>
            )}
          </Show>
        </div>
        <Toast.CloseButton
          aria-label={APP_TOAST_CLOSE_LABEL}
          class="shrink-0 rounded p-1 hover:bg-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
        >
          <X class="h-4 w-4" aria-hidden="true" />
        </Toast.CloseButton>
      </div>
      <Show when={!options.action}>
        <Toast.ProgressTrack class="h-1 bg-surface-muted">
          <Toast.ProgressFill class="h-full w-[var(--kb-toast-progress-fill-width)] bg-current" />
        </Toast.ProgressTrack>
      </Show>
    </Toast>
  ))

/**
 * 成功トーストを表示する。
 *
 * @param message - 表示する成功文言。
 * @returns 作成されたトーストID。
 */
export const showSuccessToast = (message: string): number =>
  showAppToast({ tone: 'success', message })

/**
 * エラートーストを表示する。
 *
 * @param message - 表示するエラー文言。
 * @returns 作成されたトーストID。
 */
export const showErrorToast = (message: string): number => showAppToast({ tone: 'error', message })

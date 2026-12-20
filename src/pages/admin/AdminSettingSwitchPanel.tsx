import type { JSX } from 'solid-js'
import { createMemo, createSignal, Show } from 'solid-js'
import { Loading } from '../../components'
import { AppButton } from '../../components/common/AppButton'
import { AppConfirmDialog } from '../../components/common/AppConfirmDialog'
import { AppSwitch } from '../../components/common/AppSwitch'
import { showSuccessToast } from '../../components/common/AppToast'
import { toUserFriendlyErrorMessage } from '../../utils/errorMessage'
import { formatJstDateTime } from '../../utils/jstDateTime'

/** 切り替え確認ダイアログと結果通知の文言 */
type AdminSettingSwitchConfirmCopy = {
  readonly title: string
  readonly description: string
  readonly confirmButton: string
  readonly success: string
  readonly failure: string
}

/** 設定スイッチパネルに表示する文言 */
export type AdminSettingSwitchCopy = {
  readonly heading: string
  readonly description: string
  readonly switchLabel: string
  /** スイッチがオンのときの状態表示 */
  readonly on: string
  /** スイッチがオフのときの状態表示 */
  readonly off: string
  readonly loading: string
  readonly loadFailed: string
  readonly retryButton: string
  readonly updatedAt: string
  readonly cancelButton: string
  readonly submitting: string
  readonly onConfirm: AdminSettingSwitchConfirmCopy
  readonly offConfirm: AdminSettingSwitchConfirmCopy
}

type AdminSettingSwitchPanelProps = {
  /** 見出しの id。aria-labelledby に使う */
  headingId: string
  copy: AdminSettingSwitchCopy
  /** 現在の設定。取得前は undefined */
  setting: { checked: boolean; updatedAt: string } | undefined
  isLoadError: boolean
  onRetry: () => void
  /** 保存中は true */
  updating: boolean
  /** 設定以外の理由でスイッチを操作できない場合は true */
  disabled?: boolean
  /** 状態表示の下に添える注意書き */
  notice?: JSX.Element
  /** 確認済みの切り替えを保存する */
  onUpdate: (checked: boolean) => Promise<unknown>
}

/**
 * ADMINが管理画面の設定1項目をオン・オフするパネルを表示する。
 * 運用に影響する操作のため、切り替えは確認ダイアログを経てから保存し、オンにする操作を危険操作として確認する。
 *
 * @param props - 設定の状態、文言、保存処理。
 * @returns 設定のスイッチと確認ダイアログ。
 */
export const AdminSettingSwitchPanel = (props: AdminSettingSwitchPanelProps): JSX.Element => {
  // 確認待ちの切り替え先。null の間は確認ダイアログを閉じている
  const [requestedChecked, setRequestedChecked] = createSignal<boolean | null>(null)
  const [actionError, setActionError] = createSignal('')

  const confirmCopy = createMemo(() =>
    requestedChecked() ? props.copy.onConfirm : props.copy.offConfirm
  )

  /**
   * 確定ボタンで、確認済みの切り替えを一度だけ保存する。
   *
   * @returns なし。
   */
  const handleConfirm = (): void => {
    const checked = requestedChecked()
    if (checked === null || props.updating) return

    const copy = confirmCopy()
    props
      .onUpdate(checked)
      .then(
        () => showSuccessToast(copy.success),
        (error: unknown) => setActionError(toUserFriendlyErrorMessage(error, copy.failure))
      )
      .finally(() => setRequestedChecked(null))
  }

  return (
    <section
      class="rounded-lg border border-border bg-surface p-4 sm:p-5"
      aria-labelledby={props.headingId}
      aria-busy={(props.setting === undefined && !props.isLoadError) || props.updating}
    >
      <h2 id={props.headingId} class="text-base font-semibold text-text">
        {props.copy.heading}
      </h2>
      <p class="mt-1 text-sm text-text-muted">{props.copy.description}</p>

      <Show
        when={props.setting}
        fallback={
          <Show
            when={props.isLoadError}
            fallback={
              <div class="mt-4 flex items-center justify-center">
                <Loading />
                <span class="sr-only">{props.copy.loading}</span>
              </div>
            }
          >
            <p class="mt-4 text-sm text-danger" role="alert">
              {props.copy.loadFailed}
            </p>
            <AppButton variant="surface" class="mt-3" onClick={() => props.onRetry()}>
              {props.copy.retryButton}
            </AppButton>
          </Show>
        }
      >
        {(setting) => (
          <>
            <div class="mt-4 flex items-center justify-between gap-3">
              <span class="font-medium text-text">
                {setting().checked ? props.copy.on : props.copy.off}
              </span>
              <AppSwitch
                label={props.copy.switchLabel}
                checked={setting().checked}
                disabled={props.updating || !!props.disabled}
                onChange={(checked) => {
                  setActionError('')
                  setRequestedChecked(checked)
                }}
              />
            </div>
            {props.notice}
            <dl class="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
              <dt class="text-text-muted">{props.copy.updatedAt}</dt>
              <dd class="font-medium text-text">
                <time datetime={setting().updatedAt}>{formatJstDateTime(setting().updatedAt)}</time>
              </dd>
            </dl>
          </>
        )}
      </Show>

      <Show when={actionError()}>
        <p class="mt-3 text-sm text-danger" role="alert">
          {actionError()}
        </p>
      </Show>

      <AppConfirmDialog
        open={requestedChecked() !== null}
        onOpenChange={(open) => {
          if (!open) setRequestedChecked(null)
        }}
        title={confirmCopy().title}
        description={confirmCopy().description}
        cancelLabel={props.copy.cancelButton}
        confirmLabel={props.updating ? props.copy.submitting : confirmCopy().confirmButton}
        confirmVariant={requestedChecked() ? 'danger' : 'primary'}
        pending={props.updating}
        onConfirm={handleConfirm}
      />
    </section>
  )
}

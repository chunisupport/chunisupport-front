import { useMutation, useQuery, useQueryClient } from '@tanstack/solid-query'
import Clock from 'lucide-solid/icons/clock'
import type { JSX } from 'solid-js'
import { createMemo, createSignal, Show } from 'solid-js'
import { updateSongBatchScheduleSetting } from '../../api/songBatch'
import { Loading } from '../../components'
import { AppButton } from '../../components/common/AppButton'
import { AppConfirmDialog } from '../../components/common/AppConfirmDialog'
import { AppSwitch } from '../../components/common/AppSwitch'
import { showSuccessToast } from '../../components/common/AppToast'
import { songBatchQueryKeys, songBatchScheduleSettingQueryOptions } from '../../queries/songBatch'
import { toUserFriendlyErrorMessage } from '../../utils/errorMessage'
import { formatJstDateTime } from '../../utils/jstDateTime'
import { SONG_BATCH_SCHEDULE_COPY as COPY } from './adminBatch.constants'

/**
 * ADMINが楽曲バッチの定期実行を有効・停止で切り替えるコンパクトな設定行を表示する。
 * スイッチは直感に合わせてオン=有効、オフ=停止中とし、切り替え前に確認ダイアログを表示する。
 *
 * @returns 定期実行設定の行と確認ダイアログ。
 */
const AdminSongBatchSchedulePanel = (): JSX.Element => {
  const queryClient = useQueryClient()
  const settingQuery = useQuery(() => songBatchScheduleSettingQueryOptions())
  const updateMutation = useMutation(() => ({
    mutationFn: updateSongBatchScheduleSetting,
    onSuccess: (setting) => queryClient.setQueryData(songBatchQueryKeys.schedule, setting),
  }))

  // 確認待ちの停止状態。null の間は確認ダイアログを閉じている
  const [requestedPaused, setRequestedPaused] = createSignal<boolean | null>(null)
  const [actionError, setActionError] = createSignal('')

  const confirmCopy = createMemo(() => (requestedPaused() ? COPY.pauseConfirm : COPY.resumeConfirm))

  /**
   * 確定ボタンで、確認済みの定期実行設定を一度だけ保存する。
   *
   * @returns なし。
   */
  const handleConfirm = (): void => {
    const paused = requestedPaused()
    if (paused === null || updateMutation.isPending) return

    const copy = confirmCopy()
    updateMutation
      .mutateAsync({ paused })
      .then(
        () => showSuccessToast(copy.success),
        (error: unknown) => setActionError(toUserFriendlyErrorMessage(error, copy.failure))
      )
      .finally(() => setRequestedPaused(null))
  }

  return (
    <div
      class="px-4 py-3.5 sm:px-5"
      aria-busy={
        (settingQuery.data === undefined && !settingQuery.isError) || updateMutation.isPending
      }
    >
      <div class="flex items-center justify-between gap-3">
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <Clock class="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
            <h3 class="text-sm font-semibold text-text">{COPY.heading}</h3>
            <Show when={settingQuery.data}>
              {(setting) => (
                <span
                  class={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${
                    setting().paused
                      ? 'border-warning-border bg-warning-bg text-warning'
                      : 'border-success-border bg-success-bg text-success'
                  }`}
                >
                  {setting().paused ? COPY.paused : COPY.enabled}
                </span>
              )}
            </Show>
          </div>
          <Show when={settingQuery.data}>
            {(setting) => (
              <p class="mt-0.5 text-xs text-text-muted tabular-nums">
                {COPY.updatedAt}{' '}
                <time datetime={setting().updated_at}>
                  {formatJstDateTime(setting().updated_at)}
                </time>
              </p>
            )}
          </Show>
        </div>

        <Show
          when={settingQuery.data}
          fallback={
            <Show
              when={settingQuery.isError}
              fallback={<Loading size="inline" ariaLabel={COPY.loading} />}
            >
              <AppButton variant="surface" size="xs" onClick={() => void settingQuery.refetch()}>
                {COPY.retryButton}
              </AppButton>
            </Show>
          }
        >
          {(setting) => (
            <AppSwitch
              label={COPY.switchLabel}
              checked={!setting().paused}
              disabled={updateMutation.isPending}
              onChange={(enabled) => {
                setActionError('')
                setRequestedPaused(!enabled)
              }}
            />
          )}
        </Show>
      </div>

      <Show when={settingQuery.isError && settingQuery.data === undefined}>
        <p class="mt-2 text-xs text-danger" role="alert">
          {COPY.loadFailed}
        </p>
      </Show>

      <Show when={actionError()}>
        <p class="mt-2 text-xs text-danger" role="alert">
          {actionError()}
        </p>
      </Show>

      <AppConfirmDialog
        open={requestedPaused() !== null}
        onOpenChange={(open) => {
          if (!open) setRequestedPaused(null)
        }}
        title={confirmCopy().title}
        description={confirmCopy().description}
        cancelLabel={COPY.cancelButton}
        confirmLabel={updateMutation.isPending ? COPY.submitting : confirmCopy().confirmButton}
        confirmVariant={requestedPaused() ? 'danger' : 'primary'}
        pending={updateMutation.isPending}
        onConfirm={handleConfirm}
      />
    </div>
  )
}

export default AdminSongBatchSchedulePanel

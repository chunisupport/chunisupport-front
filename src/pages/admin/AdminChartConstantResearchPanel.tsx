import { useMutation, useQuery, useQueryClient } from '@tanstack/solid-query'
import type { JSX } from 'solid-js'
import { createMemo, createSignal, Show } from 'solid-js'
import { updateChartConstantResearchSetting } from '../../api/chartConstantResearch'
import { Loading } from '../../components'
import { AppButton } from '../../components/common/AppButton'
import { AppConfirmDialog } from '../../components/common/AppConfirmDialog'
import { AppSwitch } from '../../components/common/AppSwitch'
import { showSuccessToast } from '../../components/common/AppToast'
import {
  chartConstantResearchQueryKeys,
  chartConstantResearchSettingQueryOptions,
} from '../../queries/chartConstantResearch'
import { toUserFriendlyErrorMessage } from '../../utils/errorMessage'
import { formatJstDateTime } from '../../utils/jstDateTime'
import { ADMIN_CHART_CONSTANT_RESEARCH_COPY } from './adminChartConstantResearch.constants'

/**
 * ADMINが譜面定数調査サイトへの送信を切り替えるパネルを表示する。
 * 外部へプレイデータを送る操作のため、切り替えは確認ダイアログを経てから保存する。
 *
 * @returns 送信設定のスイッチと確認ダイアログ。
 */
const AdminChartConstantResearchPanel = (): JSX.Element => {
  const queryClient = useQueryClient()
  const settingQuery = useQuery(() => chartConstantResearchSettingQueryOptions())
  const updateMutation = useMutation(() => ({
    mutationFn: updateChartConstantResearchSetting,
    onSuccess: (setting) =>
      queryClient.setQueryData(chartConstantResearchQueryKeys.setting, setting),
  }))

  // 確認待ちの切り替え先。null の間は確認ダイアログを閉じている
  const [requestedEnabled, setRequestedEnabled] = createSignal<boolean | null>(null)
  const [actionError, setActionError] = createSignal('')

  const confirmCopy = createMemo(() =>
    requestedEnabled()
      ? ADMIN_CHART_CONSTANT_RESEARCH_COPY.enableConfirm
      : ADMIN_CHART_CONSTANT_RESEARCH_COPY.disableConfirm
  )
  // 送信先のない環境でも、すでにオンなら停止はできるようにする
  const isSwitchDisabled = createMemo(() => {
    const setting = settingQuery.data
    return (
      setting === undefined || updateMutation.isPending || (!setting.available && !setting.enabled)
    )
  })

  /**
   * 確定ボタンで、確認済みの切り替えを一度だけ保存する。
   *
   * @returns なし。
   */
  const handleConfirm = (): void => {
    const enabled = requestedEnabled()
    if (enabled === null || updateMutation.isPending) return

    const copy = confirmCopy()
    updateMutation.mutate(
      { enabled },
      {
        onSuccess: () => showSuccessToast(copy.success),
        onError: (error) => setActionError(toUserFriendlyErrorMessage(error, copy.failure)),
        onSettled: () => setRequestedEnabled(null),
      }
    )
  }

  return (
    <section
      class="rounded-lg border border-border bg-surface p-4 sm:p-5"
      aria-labelledby="chart-constant-research-heading"
      aria-busy={settingQuery.isPending || updateMutation.isPending}
    >
      <h2 id="chart-constant-research-heading" class="text-base font-semibold text-text">
        {ADMIN_CHART_CONSTANT_RESEARCH_COPY.heading}
      </h2>
      <p class="mt-1 text-sm text-text-muted">{ADMIN_CHART_CONSTANT_RESEARCH_COPY.description}</p>

      <Show
        when={settingQuery.data}
        fallback={
          <Show
            when={settingQuery.isError}
            fallback={
              <div class="mt-4 flex items-center justify-center">
                <Loading />
                <span class="sr-only">{ADMIN_CHART_CONSTANT_RESEARCH_COPY.loading}</span>
              </div>
            }
          >
            <p class="mt-4 text-sm text-danger" role="alert">
              {ADMIN_CHART_CONSTANT_RESEARCH_COPY.loadFailed}
            </p>
            <AppButton variant="surface" class="mt-3" onClick={() => void settingQuery.refetch()}>
              {ADMIN_CHART_CONSTANT_RESEARCH_COPY.retryButton}
            </AppButton>
          </Show>
        }
      >
        {(setting) => (
          <>
            <div class="mt-4 flex items-center justify-between gap-3">
              <span class="font-medium text-text">
                {setting().enabled
                  ? ADMIN_CHART_CONSTANT_RESEARCH_COPY.enabled
                  : ADMIN_CHART_CONSTANT_RESEARCH_COPY.disabled}
              </span>
              <AppSwitch
                label={ADMIN_CHART_CONSTANT_RESEARCH_COPY.switchLabel}
                checked={setting().enabled}
                disabled={isSwitchDisabled()}
                onChange={(checked) => {
                  setActionError('')
                  setRequestedEnabled(checked)
                }}
              />
            </div>
            <Show when={!setting().available}>
              <p class="mt-2 text-sm text-warning">
                {ADMIN_CHART_CONSTANT_RESEARCH_COPY.unavailable}
              </p>
            </Show>
            <dl class="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
              <dt class="text-text-muted">{ADMIN_CHART_CONSTANT_RESEARCH_COPY.updatedAt}</dt>
              <dd class="font-medium text-text">
                <time datetime={setting().updated_at}>
                  {formatJstDateTime(setting().updated_at)}
                </time>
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
        open={requestedEnabled() !== null}
        onOpenChange={(open) => {
          if (!open) setRequestedEnabled(null)
        }}
        title={confirmCopy().title}
        description={confirmCopy().description}
        cancelLabel={ADMIN_CHART_CONSTANT_RESEARCH_COPY.cancelButton}
        confirmLabel={
          updateMutation.isPending
            ? ADMIN_CHART_CONSTANT_RESEARCH_COPY.submitting
            : confirmCopy().confirmButton
        }
        confirmVariant={requestedEnabled() ? 'danger' : 'primary'}
        pending={updateMutation.isPending}
        onConfirm={handleConfirm}
      />
    </section>
  )
}

export default AdminChartConstantResearchPanel

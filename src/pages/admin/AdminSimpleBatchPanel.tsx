import { type UseQueryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/solid-query'
import type { JSX } from 'solid-js'
import { createMemo, createSignal, Show } from 'solid-js'
import { AppConfirmDialog } from '../../components/common/AppConfirmDialog'
import { showSuccessToast } from '../../components/common/AppToast'
import type { BatchJobDTO } from '../../types/api'
import { findRunningBatchJob } from '../../utils/batchJob'
import { toUserFriendlyErrorMessage } from '../../utils/errorMessage'
import { BatchJobCard, BatchJobHistory, BatchJobRunButton } from './AdminBatchJob'
import { BATCH_JOB_COPY, type SimpleBatchCopy } from './adminBatch.constants'

type AdminSimpleBatchPanelProps<TJob extends BatchJobDTO, TKey extends readonly unknown[]> = {
  /** 見出しのidに使う接頭辞。タブごとに一意にする */
  idPrefix: string
  /** 実行履歴のquery options */
  jobsQueryOptions: UseQueryOptions<TJob[], Error, TJob[], TKey>
  /** ジョブの開始を要求する */
  startJob: () => Promise<TJob>
  /** タブに表示する文言 */
  copy: SimpleBatchCopy
}

/**
 * バッチ管理画面のうち、実行条件を持たないバッチのタブ。確認のうえバッチを実行し、実行履歴を確認する。
 * 譜面統計バッチと再計算バッチは実行条件も履歴の形式も同じため、取得先と文言だけを差し替えて使う。
 *
 * @param props - 見出しidの接頭辞、実行履歴のquery options、開始要求、文言。
 * @returns 実行ボタン、確認ダイアログ、実行履歴。
 */
const AdminSimpleBatchPanel = <TJob extends BatchJobDTO, TKey extends readonly unknown[]>(
  props: AdminSimpleBatchPanelProps<TJob, TKey>
): JSX.Element => {
  const queryClient = useQueryClient()
  const jobsQuery = useQuery(() => props.jobsQueryOptions())
  const startMutation = useMutation(() => ({
    mutationFn: props.startJob,
    onSettled: () => queryClient.invalidateQueries({ queryKey: props.jobsQueryOptions().queryKey }),
  }))

  const [confirmationOpen, setConfirmationOpen] = createSignal(false)
  const [actionError, setActionError] = createSignal('')

  const runningJob = createMemo(() => findRunningBatchJob(jobsQuery.data ?? []))
  // 実行中かどうか分からない間は実行させず、サーバー側の排他だけに頼らない
  const isRunDisabled = createMemo(
    () => jobsQuery.data === undefined || runningJob() !== null || startMutation.isPending
  )

  /**
   * 確認ダイアログを開く。
   *
   * @param event - 実行フォームの送信イベント。
   * @returns なし。
   */
  const handleSubmit = (event: SubmitEvent): void => {
    event.preventDefault()
    if (isRunDisabled()) return

    setActionError('')
    setConfirmationOpen(true)
  }

  /**
   * ジョブの開始を一度だけ要求する。成功時はトーストで通知する。
   *
   * @returns なし。
   */
  const handleConfirm = (): void => {
    if (startMutation.isPending) return

    startMutation.mutate(undefined, {
      onSuccess: () => showSuccessToast(props.copy.startSuccess),
      onError: (error) =>
        setActionError(toUserFriendlyErrorMessage(error, props.copy.startFailure)),
      onSettled: () => setConfirmationOpen(false),
    })
  }

  return (
    <div class="flex flex-col gap-4">
      <form
        class="rounded-lg border border-border bg-surface p-4 sm:p-5"
        aria-labelledby={`${props.idPrefix}-run-heading`}
        aria-busy={startMutation.isPending}
        onSubmit={handleSubmit}
      >
        <div class="flex items-center justify-between gap-3">
          <h2 id={`${props.idPrefix}-run-heading`} class="text-sm font-medium text-text-muted">
            {BATCH_JOB_COPY.runSection}
          </h2>
          <BatchJobRunButton
            running={runningJob() !== null}
            disabled={isRunDisabled()}
            variant="primary"
          />
        </div>

        <Show when={actionError()}>
          <p class="mt-3 text-sm text-danger" role="alert">
            {actionError()}
          </p>
        </Show>
      </form>

      <BatchJobHistory
        headingId={`${props.idPrefix}-history-heading`}
        query={jobsQuery}
        renderJob={(job) => <BatchJobCard job={job} />}
      />

      <AppConfirmDialog
        open={confirmationOpen()}
        onOpenChange={setConfirmationOpen}
        title={props.copy.confirmTitle}
        description={props.copy.confirmDescription}
        cancelLabel={BATCH_JOB_COPY.cancelButton}
        confirmLabel={
          startMutation.isPending ? BATCH_JOB_COPY.submitting : props.copy.confirmButton
        }
        confirmVariant="primary"
        pending={startMutation.isPending}
        onConfirm={handleConfirm}
      />
    </div>
  )
}

export default AdminSimpleBatchPanel

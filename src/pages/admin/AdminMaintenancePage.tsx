import { TextField } from '@kobalte/core/text-field'
import CircleCheck from 'lucide-solid/icons/circle-check'
import Wrench from 'lucide-solid/icons/wrench'
import type { JSX } from 'solid-js'
import { createEffect, createMemo, createSignal, onCleanup, onMount, Show } from 'solid-js'
import { updateMaintenance } from '../../api/maintenance'
import { Loading } from '../../components'
import { AppButton, type AppButtonVariant } from '../../components/common/AppButton'
import { AppConfirmDialog } from '../../components/common/AppConfirmDialog'
import {
  MAINTENANCE_COMMENT_ERROR_MESSAGES,
  MAINTENANCE_COMMENT_MAX_CODE_POINTS,
  MAINTENANCE_RECHECK_BUTTON_LABEL,
  SYSTEM_STATUS_LABELS,
} from '../../constants/maintenance'
import { ADMIN_MAINTENANCE_PAGE_TITLE } from '../../constants/pageTitles'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import {
  applySystemStatus,
  availability,
  subscribeSystemStatusApplied,
} from '../../stores/availability'
import { refreshAvailability } from '../../usecases/availability/refreshAvailability'
import { toUserFriendlyErrorMessage } from '../../utils/errorMessage'
import {
  formatJstDateTime,
  formatJstDateTimeLocalInput,
  formatJstDateTimeMinute,
} from '../../utils/jstDateTime'
import type { MaintenanceCommentValidationError } from '../../utils/maintenanceComment'
import {
  countMaintenanceCommentCodePoints,
  normalizeMaintenanceComment,
  validateMaintenanceComment,
} from '../../utils/maintenanceComment'
import AdminChartConstantResearchPanel from './AdminChartConstantResearchPanel'
import {
  ADMIN_MAINTENANCE_ACTION_COPY,
  ADMIN_MAINTENANCE_COMMENT_ROWS,
  ADMIN_MAINTENANCE_COPY,
  MAINTENANCE_SCHEDULED_START_AT_ERROR_MESSAGES,
} from './adminMaintenance.constants'
import {
  buildMaintenanceUpdateRequest,
  isMaintenanceCommentUnchanged,
  isMaintenanceScheduleCancellable,
  type MaintenanceAction,
  type MaintenanceScheduledStartAtValidationError,
  validateMaintenanceScheduledStartAt,
} from './maintenanceAction'

type MaintenanceConfirmation = {
  /** 確認する状態変更操作 */
  action: MaintenanceAction
  /** 確認画面に表示し、確定時に送信する正規化済みコメント */
  comment: string
  /** 開始予約時に確認画面へ表示し、確定時に送信するRFC3339日時。開始予約以外はnull */
  scheduledStartAt: string | null
}

type MaintenanceStatusSummaryProps = {
  /** メンテナンス中の場合はtrue */
  maintenance: boolean
  /** APIが返した最終更新日時 */
  updatedAt: string | null
  /** 予約済みのメンテナンス開始日時。予約がない場合はnull */
  scheduledStartAt: string | null
}

/** 管理操作を解放する前に行う状態同期の進行状況 */
type MaintenanceStatusSyncState = 'loading' | 'ready' | 'error'

/** メンテナンスコメント入力欄のスタイル */
const COMMENT_TEXT_AREA_CLASS =
  'min-h-48 w-full resize-y rounded-md border border-input-border bg-input-bg px-3 py-2 font-sans text-base leading-relaxed text-text outline-none transition hover:border-input-border-hover focus:border-action-primary focus:ring-2 focus:ring-focus-ring disabled:cursor-not-allowed disabled:opacity-60'

/** メンテナンス開始日時入力欄のスタイル。コメント入力欄と見た目を揃える */
const START_AT_INPUT_CLASS =
  'w-full rounded-md border border-input-border bg-input-bg px-3 py-2 font-sans text-base text-text outline-none transition hover:border-input-border-hover focus:border-action-primary focus:ring-2 focus:ring-focus-ring disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto'

/**
 * 現在の稼働状態と最終更新日時をアイコンとテキストで表示する。
 *
 * @param props - 稼働状態とAPIの最終更新日時。
 * @returns 管理画面の状態サマリー。
 */
const MaintenanceStatusSummary = (props: MaintenanceStatusSummaryProps): JSX.Element => {
  const formattedUpdatedAt = createMemo(() => formatJstDateTime(props.updatedAt))
  const formattedScheduledStartAt = createMemo(() =>
    formatJstDateTimeMinute(props.scheduledStartAt)
  )

  return (
    <section
      class="rounded-lg border border-border bg-surface p-4"
      aria-labelledby="status-heading"
    >
      <h2 id="status-heading" class="text-sm font-medium text-text-muted">
        {ADMIN_MAINTENANCE_COPY.currentStatus}
      </h2>
      <div
        class={`mt-3 flex items-center gap-3 rounded-md border px-3 py-3 ${
          props.maintenance
            ? 'border-warning-border bg-warning-bg text-warning'
            : 'border-success-border bg-success-bg text-success'
        }`}
      >
        <Show
          when={props.maintenance}
          fallback={<CircleCheck class="h-5 w-5 shrink-0" aria-hidden="true" />}
        >
          <Wrench class="h-5 w-5 shrink-0" aria-hidden="true" />
        </Show>
        <span class="font-semibold">
          {props.maintenance ? SYSTEM_STATUS_LABELS.maintenance : SYSTEM_STATUS_LABELS.operational}
        </span>
      </div>
      <dl class="mt-3 flex flex-col gap-2 text-sm">
        <Show when={formattedScheduledStartAt()}>
          {(formatted) => (
            <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <dt class="font-sans text-text-muted">{ADMIN_MAINTENANCE_COPY.scheduledStartAt}</dt>
              <dd class="font-semibold text-warning">
                <time datetime={props.scheduledStartAt ?? undefined}>{formatted()}</time>
              </dd>
            </div>
          )}
        </Show>
        <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <dt class="font-sans text-text-muted">{ADMIN_MAINTENANCE_COPY.updatedAt}</dt>
          <dd class="font-medium text-text">
            <Show when={formattedUpdatedAt()} fallback={ADMIN_MAINTENANCE_COPY.updatedAtUnknown}>
              {(formatted) => <time datetime={props.updatedAt ?? undefined}>{formatted()}</time>}
            </Show>
          </dd>
        </div>
      </dl>
    </section>
  )
}

/**
 * ADMINがメンテナンスの開始、開始予約、コメント更新、終了を行う画面を表示する。
 *
 * @returns メンテナンス状態管理フォームと確認ダイアログ。
 */
const AdminMaintenancePage = (): JSX.Element => {
  useDocumentTitle(ADMIN_MAINTENANCE_PAGE_TITLE)

  const initialState = availability.state
  const initialScheduled =
    initialState.kind === 'operational' ? initialState.scheduledMaintenance : null
  const initialComment =
    initialState.kind === 'maintenance' ? initialState.comment : (initialScheduled?.comment ?? '')
  const [comment, setComment] = createSignal(initialComment)
  const [commentError, setCommentError] = createSignal<MaintenanceCommentValidationError | null>(
    null
  )
  const [startAtInput, setStartAtInput] = createSignal(
    initialScheduled === null ? '' : formatJstDateTimeLocalInput(initialScheduled.startAt)
  )
  const [startAtError, setStartAtError] =
    createSignal<MaintenanceScheduledStartAtValidationError | null>(null)
  const [confirmation, setConfirmation] = createSignal<MaintenanceConfirmation | null>(null)
  const [pendingAction, setPendingAction] = createSignal<MaintenanceAction | null>(null)
  const [statusSyncState, setStatusSyncState] = createSignal<MaintenanceStatusSyncState>('loading')
  const [actionError, setActionError] = createSignal('')
  const [actionSuccess, setActionSuccess] = createSignal('')
  let commentTextArea: HTMLTextAreaElement | undefined
  let startAtInputElement: HTMLInputElement | undefined
  let synchronizedStateKey: string | null = null
  let disposed = false

  const isMaintenance = createMemo(() => availability.state.kind === 'maintenance')
  const currentComment = createMemo(() =>
    availability.state.kind === 'maintenance' ? availability.state.comment : ''
  )
  const scheduledMaintenance = createMemo(() =>
    availability.state.kind === 'operational' ? availability.state.scheduledMaintenance : null
  )
  const isScheduling = createMemo(() => !isMaintenance() && startAtInput().trim() !== '')
  const updatedAt = createMemo(() => {
    const state = availability.state
    return state.kind === 'operational' || state.kind === 'maintenance' ? state.updatedAt : null
  })
  const normalizedComment = createMemo(() => normalizeMaintenanceComment(comment()))
  const commentCodePointCount = createMemo(() =>
    countMaintenanceCommentCodePoints(normalizedComment())
  )
  const commentErrorMessage = createMemo(() => {
    const error = commentError()
    return error === null ? '' : MAINTENANCE_COMMENT_ERROR_MESSAGES[error]
  })
  const startAtErrorMessage = createMemo(() => {
    const error = startAtError()
    return error === null ? '' : MAINTENANCE_SCHEDULED_START_AT_ERROR_MESSAGES[error]
  })
  const isSubmitting = createMemo(() => pendingAction() !== null)
  const confirmationCopy = createMemo(() => {
    const confirmed = confirmation()
    return confirmed === null ? null : ADMIN_MAINTENANCE_ACTION_COPY[confirmed.action]
  })
  const commentPreview = createMemo(() => {
    const confirmed = confirmation()
    return confirmed === null || confirmed.action === 'end' || confirmed.action === 'cancelSchedule'
      ? null
      : confirmed.comment
  })
  const scheduledStartAtPreview = createMemo(() =>
    formatJstDateTimeMinute(confirmation()?.scheduledStartAt ?? null)
  )
  const confirmationVariant = createMemo((): AppButtonVariant => {
    const action = confirmation()?.action
    if (action === 'start' || action === 'schedule') return 'danger'
    if (action === 'end' || action === 'cancelSchedule') return 'success'
    return 'primary'
  })
  const isUpdateDisabled = createMemo(
    () => isSubmitting() || isMaintenanceCommentUnchanged(comment(), currentComment())
  )

  createEffect(() => {
    const state = availability.state
    if (state.kind !== 'operational' && state.kind !== 'maintenance') return

    const scheduled = state.kind === 'operational' ? state.scheduledMaintenance : null
    const nextStateKey =
      state.kind === 'maintenance'
        ? `${state.kind}\u0000${state.updatedAt ?? ''}\u0000${state.comment}`
        : `${state.kind}\u0000${state.updatedAt}\u0000${scheduled?.startAt ?? ''}\u0000${scheduled?.comment ?? ''}`
    if (nextStateKey === synchronizedStateKey) return

    synchronizedStateKey = nextStateKey
    setComment(state.kind === 'maintenance' ? state.comment : (scheduled?.comment ?? ''))
    setCommentError(null)
    setStartAtInput(scheduled === null ? '' : formatJstDateTimeLocalInput(scheduled.startAt))
    setStartAtError(null)
  })

  /**
   * 管理画面を開いた時点のAPI状態を取得し、操作前に共通Storeと表示を同期する。
   *
   * @returns 状態確認の完了後に解決されるPromise。
   */
  const synchronizeMaintenanceStatus = async (): Promise<void> => {
    setStatusSyncState('loading')
    const result = await refreshAvailability()
    if (disposed) return

    setStatusSyncState(result.type === 'success' ? 'ready' : 'error')
  }

  onMount(() => {
    const unsubscribeSystemStatusApplied = subscribeSystemStatusApplied(() => {
      if (!disposed && statusSyncState() === 'error') {
        setStatusSyncState('ready')
      }
    })
    void synchronizeMaintenanceStatus()

    onCleanup(() => {
      disposed = true
      unsubscribeSystemStatusApplied()
    })
  })

  /**
   * コメント入力に応じて、入力値と操作フィードバックを更新する。
   *
   * @param value - textareaへ入力された値。
   * @returns なし。
   */
  const handleCommentChange = (value: string): void => {
    setComment(value)
    setCommentError(null)
    setActionError('')
    setActionSuccess('')
  }

  /**
   * 開始日時の入力に応じて、入力値と操作フィードバックを更新する。
   *
   * @param value - `datetime-local` へ入力された値。
   * @returns なし。
   */
  const handleStartAtChange = (value: string): void => {
    setStartAtInput(value)
    setStartAtError(null)
    setActionError('')
    setActionSuccess('')
  }

  /**
   * 操作内容を検証し、API送信値を固定した確認ダイアログを開く。
   *
   * @param action - 確認する開始、開始予約、予約取り消し、コメント更新、終了操作。
   * @returns なし。
   */
  const requestConfirmation = (action: MaintenanceAction): void => {
    if (isSubmitting()) return

    setActionError('')
    setActionSuccess('')

    if (action === 'end' || action === 'cancelSchedule') {
      setConfirmation({ action, comment: '', scheduledStartAt: null })
      return
    }

    const validation = validateMaintenanceComment(comment(), { required: true })
    if (validation.error !== null) {
      setCommentError(validation.error)
      queueMicrotask(() => commentTextArea?.focus())
      return
    }

    let scheduledStartAt: string | null = null
    if (action === 'schedule') {
      const startAtValidation = validateMaintenanceScheduledStartAt(startAtInput(), Date.now())
      if (startAtValidation.error !== null) {
        setStartAtError(startAtValidation.error)
        queueMicrotask(() => startAtInputElement?.focus())
        return
      }
      scheduledStartAt = startAtValidation.value
    }

    setComment(validation.value)
    setCommentError(null)
    setStartAtError(null)
    setConfirmation({ action, comment: validation.value, scheduledStartAt })
  }

  /**
   * 状態と開始日時の入力に対応する開始、開始予約、コメント更新操作をフォーム送信から確認する。
   *
   * @param event - メンテナンスコメントフォームの送信イベント。
   * @returns なし。
   */
  const handleSubmit = (event: SubmitEvent): void => {
    event.preventDefault()
    if (isMaintenance()) {
      requestConfirmation('update')
      return
    }
    requestConfirmation(isScheduling() ? 'schedule' : 'start')
  }

  /**
   * 確認ダイアログの閉鎖要求を処理する。
   *
   * @param open - ダイアログを開く場合はtrue。
   * @returns なし。
   */
  const handleConfirmationOpenChange = (open: boolean): void => {
    if (!open) {
      setConfirmation(null)
    }
  }

  /**
   * 確認済みのメンテナンス操作を一度だけAPIへ送信する。
   *
   * @returns API処理完了後に解決するPromise。
   */
  const handleConfirm = async (): Promise<void> => {
    const confirmed = confirmation()
    if (confirmed === null || pendingAction() !== null) return

    const copy = ADMIN_MAINTENANCE_ACTION_COPY[confirmed.action]
    setPendingAction(confirmed.action)
    setActionError('')
    setActionSuccess('')

    try {
      // 確認中に予約日時を過ぎていると、取り消し（終了と同じ要求）が開始済みのメンテナンスを終了してしまう。
      // 端末の時計に頼らないよう、送信直前にAPIの状態を取り直して開始前であることを確かめる。
      if (confirmed.action === 'cancelSchedule') {
        const refreshed = await refreshAvailability()
        if (refreshed.type !== 'success') {
          setConfirmation(null)
          setActionError(copy.failure)
          return
        }
        if (!isMaintenanceScheduleCancellable(refreshed.state, Date.now())) {
          setConfirmation(null)
          setActionError(ADMIN_MAINTENANCE_COPY.cancelScheduleUnavailable)
          return
        }
      }

      const response = await updateMaintenance(
        buildMaintenanceUpdateRequest(
          confirmed.action,
          confirmed.comment,
          confirmed.scheduledStartAt
        )
      )
      applySystemStatus(response)
      setComment(response.comment)
      setCommentError(null)
      setConfirmation(null)
      setActionSuccess(copy.success)
    } catch (error) {
      setConfirmation(null)
      setActionError(toUserFriendlyErrorMessage(error, copy.failure))
    } finally {
      setPendingAction(null)
    }
  }

  return (
    <div class="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4 sm:p-6">
      <h1 class="text-2xl font-semibold text-text">{ADMIN_MAINTENANCE_COPY.heading}</h1>

      <Show
        when={statusSyncState() === 'ready'}
        fallback={
          <Show
            when={statusSyncState() === 'error'}
            fallback={
              <div class="flex min-h-48 items-center justify-center" aria-busy="true">
                <Loading />
                <span class="sr-only">{ADMIN_MAINTENANCE_COPY.loadingStatus}</span>
              </div>
            }
          >
            <section
              class="rounded-lg border border-danger-border bg-danger-bg p-4"
              aria-label={ADMIN_MAINTENANCE_COPY.statusLoadFailed}
            >
              <p class="text-sm text-danger" role="alert">
                {ADMIN_MAINTENANCE_COPY.statusLoadFailed}
              </p>
              <AppButton
                variant="surface"
                class="mt-3"
                onClick={() => void synchronizeMaintenanceStatus()}
              >
                {MAINTENANCE_RECHECK_BUTTON_LABEL}
              </AppButton>
            </section>
          </Show>
        }
      >
        <MaintenanceStatusSummary
          maintenance={isMaintenance()}
          updatedAt={updatedAt()}
          scheduledStartAt={scheduledMaintenance()?.startAt ?? null}
        />

        <form
          class="rounded-lg border border-border bg-surface p-4 sm:p-5"
          aria-busy={isSubmitting()}
          onSubmit={handleSubmit}
          novalidate
        >
          <TextField
            value={comment()}
            onChange={handleCommentChange}
            required
            disabled={isSubmitting()}
            validationState={commentError() === null ? undefined : 'invalid'}
          >
            <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <TextField.Label class="block text-sm font-medium text-text-muted">
                {ADMIN_MAINTENANCE_COPY.commentLabel}
              </TextField.Label>
              <TextField.Description
                class={`text-sm ${
                  commentCodePointCount() > MAINTENANCE_COMMENT_MAX_CODE_POINTS
                    ? 'font-semibold text-danger'
                    : 'text-text-muted'
                }`}
              >
                {commentCodePointCount()} / {MAINTENANCE_COMMENT_MAX_CODE_POINTS}
              </TextField.Description>
            </div>
            <TextField.TextArea
              ref={(element) => {
                commentTextArea = element
              }}
              name="maintenance-comment"
              rows={ADMIN_MAINTENANCE_COMMENT_ROWS}
              placeholder={ADMIN_MAINTENANCE_COPY.commentPlaceholder}
              class={`mt-2 ${COMMENT_TEXT_AREA_CLASS}`}
            />
            <TextField.ErrorMessage class="mt-2 text-sm text-danger" role="alert">
              {commentErrorMessage()}
            </TextField.ErrorMessage>
          </TextField>

          <Show when={!isMaintenance()}>
            <TextField
              class="mt-4"
              value={startAtInput()}
              onChange={handleStartAtChange}
              disabled={isSubmitting()}
              validationState={startAtError() === null ? undefined : 'invalid'}
            >
              <TextField.Label class="block text-sm font-medium text-text-muted">
                {ADMIN_MAINTENANCE_COPY.startAtLabel}
              </TextField.Label>
              <TextField.Input
                ref={(element) => {
                  startAtInputElement = element
                }}
                name="maintenance-start-at"
                type="datetime-local"
                class={`mt-2 ${START_AT_INPUT_CLASS}`}
              />
              <TextField.Description class="mt-2 text-sm text-text-muted">
                {ADMIN_MAINTENANCE_COPY.startAtDescription}
              </TextField.Description>
              <TextField.ErrorMessage class="mt-2 text-sm text-danger" role="alert">
                {startAtErrorMessage()}
              </TextField.ErrorMessage>
            </TextField>
          </Show>

          <div class="mt-5 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
            <Show
              when={isMaintenance()}
              fallback={
                <>
                  <Show when={scheduledMaintenance()}>
                    <AppButton
                      variant="surface"
                      disabled={isSubmitting()}
                      onClick={() => requestConfirmation('cancelSchedule')}
                    >
                      {ADMIN_MAINTENANCE_COPY.cancelScheduleButton}
                    </AppButton>
                  </Show>
                  <AppButton
                    type="submit"
                    variant={isScheduling() ? 'primary' : 'danger'}
                    disabled={isSubmitting()}
                  >
                    {isScheduling()
                      ? scheduledMaintenance() === null
                        ? ADMIN_MAINTENANCE_COPY.scheduleButton
                        : ADMIN_MAINTENANCE_COPY.rescheduleButton
                      : ADMIN_MAINTENANCE_COPY.startButton}
                  </AppButton>
                </>
              }
            >
              <AppButton type="submit" variant="primary" disabled={isUpdateDisabled()}>
                {ADMIN_MAINTENANCE_COPY.updateButton}
              </AppButton>
              <AppButton
                variant="success"
                disabled={isSubmitting()}
                onClick={() => requestConfirmation('end')}
              >
                {ADMIN_MAINTENANCE_COPY.endButton}
              </AppButton>
            </Show>
          </div>

          <Show when={actionError()}>
            <p class="mt-3 text-sm text-danger" role="alert">
              {actionError()}
            </p>
          </Show>
          <Show when={actionSuccess()}>
            <p class="mt-3 text-sm text-success" role="status">
              {actionSuccess()}
            </p>
          </Show>
        </form>

        <AppConfirmDialog
          open={confirmation() !== null}
          onOpenChange={handleConfirmationOpenChange}
          title={confirmationCopy()?.title ?? ''}
          description={confirmationCopy()?.description ?? ''}
          cancelLabel={ADMIN_MAINTENANCE_COPY.cancelButton}
          confirmLabel={
            isSubmitting()
              ? ADMIN_MAINTENANCE_COPY.submitting
              : (confirmationCopy()?.confirmButton ?? '')
          }
          confirmVariant={confirmationVariant()}
          pending={isSubmitting()}
          onConfirm={() => void handleConfirm()}
        >
          <Show when={scheduledStartAtPreview()}>
            {(preview) => (
              <section
                class="mt-4 rounded-md border border-border bg-surface-muted p-3"
                aria-label={ADMIN_MAINTENANCE_COPY.scheduledStartAtPreview}
              >
                <h3 class="text-xs font-semibold text-text-muted">
                  {ADMIN_MAINTENANCE_COPY.scheduledStartAtPreview}
                </h3>
                <p class="mt-2 text-sm font-semibold text-text">{preview()}</p>
              </section>
            )}
          </Show>
          <Show when={commentPreview()}>
            {(preview) => (
              <section
                class="mt-4 rounded-md border border-border bg-surface-muted p-3"
                aria-label={ADMIN_MAINTENANCE_COPY.commentPreview}
              >
                <h3 class="text-xs font-semibold text-text-muted">
                  {ADMIN_MAINTENANCE_COPY.commentPreview}
                </h3>
                <p class="mt-2 whitespace-pre-wrap wrap-break-word text-sm text-text">
                  {preview()}
                </p>
              </section>
            )}
          </Show>
        </AppConfirmDialog>
      </Show>

      <AdminChartConstantResearchPanel />
    </div>
  )
}

export default AdminMaintenancePage

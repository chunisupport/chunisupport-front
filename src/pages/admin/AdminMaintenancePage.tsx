import { TextField } from '@kobalte/core/text-field'
import CalendarClock from 'lucide-solid/icons/calendar-clock'
import CircleCheck from 'lucide-solid/icons/circle-check'
import Wrench from 'lucide-solid/icons/wrench'
import type { JSX } from 'solid-js'
import { createEffect, createMemo, createSignal, onCleanup, onMount, Show } from 'solid-js'
import { cancelMaintenanceSchedule, updateMaintenance } from '../../api/maintenance'
import { Loading } from '../../components'
import { AppButton, type AppButtonVariant } from '../../components/common/AppButton'
import { AppConfirmDialog } from '../../components/common/AppConfirmDialog'
import { type AppTabOption, SegmentedToggleGroup } from '../../components/common/AppTabs'
import { showSuccessToast } from '../../components/common/AppToast'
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
import { isConflictApiError } from '../../utils/apiError'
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
  isMaintenanceScheduleUnchanged,
  type MaintenanceAction,
  type MaintenanceScheduledStartAtValidationError,
  type MaintenanceStartMode,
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
  /** 予約取り消しボタンを無効化する場合はtrue */
  cancelDisabled: boolean
  /** 予約取り消し時に発生したエラー文言 */
  cancelError: string
  /** 予約取り消しボタン押下時の処理 */
  onCancelSchedule: () => void
}

/** 管理操作を解放する前に行う状態同期の進行状況 */
type MaintenanceStatusSyncState = 'loading' | 'ready' | 'error'

/** メンテナンスコメント入力欄のスタイル */
const COMMENT_TEXT_AREA_CLASS =
  'min-h-48 w-full resize-y rounded-md border border-input-border bg-input-bg px-3 py-2 font-sans text-base leading-relaxed text-text outline-none transition hover:border-input-border-hover focus:border-action-primary focus:ring-2 focus:ring-focus-ring disabled:cursor-not-allowed disabled:opacity-60'

/** メンテナンス開始日時入力欄のスタイル。コメント入力欄と見た目を揃える */
const START_AT_INPUT_CLASS =
  'w-full rounded-md border border-input-border bg-input-bg px-3 py-2 font-sans text-base text-text tabular-nums outline-none transition hover:border-input-border-hover focus:border-action-primary focus:ring-2 focus:ring-focus-ring disabled:cursor-not-allowed disabled:opacity-60 sm:w-64'

/**
 * 現在の稼働状態、開始予約バナー、最終更新日時を表示する。
 *
 * @param props - 稼働状態、予約情報、APIの最終更新日時、予約取り消しハンドラ。
 * @returns 管理画面の状態サマリー。
 */
const MaintenanceStatusSummary = (props: MaintenanceStatusSummaryProps): JSX.Element => {
  const formattedUpdatedAt = createMemo(() => formatJstDateTime(props.updatedAt))
  const formattedScheduledStartAt = createMemo(() =>
    formatJstDateTimeMinute(props.scheduledStartAt)
  )

  return (
    <section
      class="rounded-lg border border-border bg-surface p-4 sm:p-5"
      aria-labelledby="status-heading"
    >
      <h2 id="status-heading" class="text-sm font-medium text-text-muted">
        {ADMIN_MAINTENANCE_COPY.currentStatus}
      </h2>
      <div
        class={`mt-3 flex items-center gap-3 rounded-md border px-3.5 py-3 ${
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
      <Show when={formattedScheduledStartAt()}>
        {(formatted) => (
          <div class="mt-3 flex flex-col gap-3 rounded-md border border-warning-border bg-warning-bg px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div class="flex min-w-0 items-center gap-3 text-warning">
              <CalendarClock class="h-5 w-5 shrink-0" aria-hidden="true" />
              <div class="min-w-0">
                <p class="text-xs font-medium">{ADMIN_MAINTENANCE_COPY.scheduledStartAt}</p>
                <p class="text-base font-semibold tabular-nums">
                  <time datetime={props.scheduledStartAt ?? undefined}>{formatted()}</time>
                </p>
              </div>
            </div>
            <AppButton
              variant="surface"
              size="sm"
              class="w-full shrink-0 sm:w-auto"
              disabled={props.cancelDisabled}
              onClick={() => props.onCancelSchedule()}
            >
              {ADMIN_MAINTENANCE_COPY.cancelScheduleButton}
            </AppButton>
          </div>
        )}
      </Show>
      <Show when={props.cancelError}>
        <p
          class="mt-3 rounded-md border border-danger-border bg-danger-bg px-3 py-2 text-sm text-danger"
          role="alert"
        >
          {props.cancelError}
        </p>
      </Show>
      <dl class="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
        <dt class="font-sans text-text-muted">{ADMIN_MAINTENANCE_COPY.updatedAt}</dt>
        <dd class="font-medium text-text tabular-nums">
          <Show when={formattedUpdatedAt()} fallback={ADMIN_MAINTENANCE_COPY.updatedAtUnknown}>
            {(formatted) => <time datetime={props.updatedAt ?? undefined}>{formatted()}</time>}
          </Show>
        </dd>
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
  const [startMode, setStartMode] = createSignal<MaintenanceStartMode>(
    initialScheduled === null ? 'immediate' : 'scheduled'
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
  const [cancelScheduleError, setCancelScheduleError] = createSignal('')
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
  const isScheduling = createMemo(() => !isMaintenance() && startMode() === 'scheduled')
  const minStartAtInput = createMemo(() => {
    if (!isScheduling()) return undefined
    return formatJstDateTimeLocalInput(new Date().toISOString())
  })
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
  const startModeOptions = createMemo<readonly AppTabOption<MaintenanceStartMode>[]>(() => {
    const disabled = isSubmitting()
    return [
      {
        value: 'immediate',
        disabled,
        label: (
          <>
            <Wrench class="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{ADMIN_MAINTENANCE_COPY.startModeImmediate}</span>
          </>
        ),
      },
      {
        value: 'scheduled',
        disabled,
        label: (
          <>
            <CalendarClock class="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{ADMIN_MAINTENANCE_COPY.startModeScheduled}</span>
          </>
        ),
      },
    ]
  })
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
    if (action === 'start' || action === 'cancelSchedule') return 'danger'
    if (action === 'end') return 'success'
    return 'primary'
  })
  const isUpdateDisabled = createMemo(
    () => isSubmitting() || isMaintenanceCommentUnchanged(comment(), currentComment())
  )
  const isScheduleSubmitDisabled = createMemo(() => {
    if (isSubmitting()) return true
    const scheduled = scheduledMaintenance()
    if (scheduled === null) return false
    return isMaintenanceScheduleUnchanged(
      startAtInput(),
      comment(),
      scheduled.startAt,
      scheduled.comment
    )
  })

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
    setStartMode(scheduled === null ? 'immediate' : 'scheduled')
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
   * 開始タイミングの切替に応じて、入力モードとエラー表示を更新する。
   *
   * @param mode - 選択された開始タイミング。
   * @returns なし。
   */
  const handleStartModeChange = (mode: MaintenanceStartMode): void => {
    setStartMode(mode)
    setStartAtError(null)
    setActionError('')
  }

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
  }

  /**
   * 操作内容を検証し、API送信値を固定した確認ダイアログを開く。
   *
   * @param action - 確認する開始、開始予約、予約変更、予約取り消し、コメント更新、終了操作。
   * @returns なし。
   */
  const requestConfirmation = (action: MaintenanceAction): void => {
    if (isSubmitting()) return

    setActionError('')
    setCancelScheduleError('')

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
    if (action === 'schedule' || action === 'reschedule') {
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
   * 状態と開始タイミングの選択に対応する開始、開始予約、予約変更、コメント更新操作をフォーム送信から確認する。
   *
   * @param event - メンテナンスコメントフォームの送信イベント。
   * @returns なし。
   */
  const handleSubmit = (event: SubmitEvent): void => {
    event.preventDefault()
    if (isMaintenance()) {
      if (isUpdateDisabled()) return
      requestConfirmation('update')
      return
    }
    if (isScheduling()) {
      if (isScheduleSubmitDisabled()) return
      requestConfirmation(scheduledMaintenance() === null ? 'schedule' : 'reschedule')
      return
    }
    requestConfirmation('start')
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
    setCancelScheduleError('')

    try {
      // 予約の取り消しは専用APIで行い、確認中に予約日時を過ぎても開始済みのメンテナンスを終了しない。
      const response =
        confirmed.action === 'cancelSchedule'
          ? await cancelMaintenanceSchedule()
          : await updateMaintenance(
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
      showSuccessToast(copy.success)
    } catch (error) {
      setConfirmation(null)
      if (confirmed.action === 'cancelSchedule') {
        if (isConflictApiError(error)) {
          // 予約日時の到来などで取り消せなかったため、最新の状態を表示し直す。
          setCancelScheduleError(ADMIN_MAINTENANCE_COPY.cancelScheduleUnavailable)
          void refreshAvailability()
          return
        }
        setCancelScheduleError(toUserFriendlyErrorMessage(error, copy.failure))
        return
      }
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
          cancelDisabled={isSubmitting()}
          cancelError={cancelScheduleError()}
          onCancelSchedule={() => requestConfirmation('cancelSchedule')}
        />

        <form
          class="rounded-lg border border-border bg-surface p-4 sm:p-5"
          aria-busy={isSubmitting()}
          onSubmit={handleSubmit}
          novalidate
        >
          <Show when={!isMaintenance()}>
            <div>
              <span class="block text-sm font-medium text-text-muted">
                {ADMIN_MAINTENANCE_COPY.startModeLabel}
              </span>
              <SegmentedToggleGroup
                options={startModeOptions()}
                value={startMode()}
                onChange={handleStartModeChange}
                ariaLabel={ADMIN_MAINTENANCE_COPY.startModeLabel}
                class="mt-2 w-full sm:w-auto"
                itemClass="flex-1 whitespace-nowrap px-3 py-2 sm:flex-initial"
              />
            </div>

            <Show when={isScheduling()}>
              <TextField
                class="mt-4"
                value={startAtInput()}
                onChange={handleStartAtChange}
                required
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
                  min={minStartAtInput()}
                  class={`mt-2 ${START_AT_INPUT_CLASS}`}
                />
                <TextField.ErrorMessage class="mt-2 text-sm text-danger" role="alert">
                  {startAtErrorMessage()}
                </TextField.ErrorMessage>
              </TextField>
            </Show>
          </Show>

          <TextField
            class={isMaintenance() ? undefined : 'mt-4'}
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
                class={`text-sm tabular-nums ${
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

          <div class="mt-5 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
            <Show
              when={isMaintenance()}
              fallback={
                <Show
                  when={isScheduling()}
                  fallback={
                    <AppButton
                      type="submit"
                      variant="danger"
                      disabled={isSubmitting()}
                      leftIcon={<Wrench class="h-4 w-4 shrink-0" aria-hidden="true" />}
                    >
                      {ADMIN_MAINTENANCE_COPY.startButton}
                    </AppButton>
                  }
                >
                  <AppButton
                    type="submit"
                    variant="primary"
                    disabled={isScheduleSubmitDisabled()}
                    leftIcon={<CalendarClock class="h-4 w-4 shrink-0" aria-hidden="true" />}
                  >
                    {scheduledMaintenance() === null
                      ? ADMIN_MAINTENANCE_COPY.scheduleButton
                      : ADMIN_MAINTENANCE_COPY.rescheduleButton}
                  </AppButton>
                </Show>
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
            <p
              class="mt-3 rounded-md border border-danger-border bg-danger-bg px-3 py-2 text-sm text-danger"
              role="alert"
            >
              {actionError()}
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
                <p class="mt-2 whitespace-pre-wrap wrap-break-word font-sans text-sm text-text">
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

import { TextField } from '@kobalte/core/text-field'
import ArrowRight from 'lucide-solid/icons/arrow-right'
import CalendarClock from 'lucide-solid/icons/calendar-clock'
import CircleCheck from 'lucide-solid/icons/circle-check'
import Search from 'lucide-solid/icons/search'
import type { Component } from 'solid-js'
import { createMemo, createSignal, For, onCleanup, onMount, Show } from 'solid-js'
import { applyChunirecDateCorrection, previewChunirecDateCorrection } from '../../api/settings'
import { Loading } from '../../components'
import { AppButton } from '../../components/common/AppButton'
import { AppDialog } from '../../components/common/AppDialog'
import {
  RECORD_COMPACT_BADGE_CLASS,
  RecordDifficultyBadge,
} from '../../components/common/record/RecordBadges'
import { WORLDSEND_SCORE_LABEL, WORLDSEND_SHORT_LABEL } from '../../constants/chart'
import { normalizePlayerDataDifficulty } from '../../constants/difficulty'
import type {
  ChunirecDateCorrectionChange,
  ChunirecDateCorrectionPreviewResponse,
} from '../../types/api'
import { formatJstDate } from '../../utils/jstDateTime'
import {
  CHUNIREC_DATE_CORRECTION_LIST_VIRTUAL,
  CHUNIREC_USER_NAME_MAX_LENGTH,
  CHUNIREC_DATE_CORRECTION_COPY as COPY,
} from './ChunirecDateCorrectionSettings.constants'
import {
  isStaleChunirecDatePreviewError,
  resolveChunirecDateCorrectionErrorMessage,
} from './chunirecDateCorrectionError'
import { SETTINGS_SUBSECTION_TITLE_CLASS } from './settingsStyles'

/**
 * 日時文字列をJST固定の日付表記へ変換する。
 *
 * @param value - ISO 8601形式の日時文字列。未設定の場合はnull。
 * @returns YYYY/MM/DD形式の日付。変換できない場合はダッシュ。
 */
const formatDate = (value: string | null): string => formatJstDate(value) ?? '—'

type CorrectionDifficultyBadgeProps = {
  /** APIが返した難易度表記 */
  difficulty: string
  /** WORLD'S END の属性 */
  attribute?: string
}

/**
 * 補正対象1件の難易度を、他画面と揃えた色付きバッジで表示する。
 *
 * @param props - APIの難易度表記とWORLD'S END属性。
 * @returns 難易度バッジと必要に応じた属性チップ。
 */
const CorrectionDifficultyBadge: Component<CorrectionDifficultyBadgeProps> = (props) => {
  const normalizedDifficulty = () => normalizePlayerDataDifficulty(props.difficulty)
  const isWorldsEnd = () => {
    const upper = props.difficulty.toUpperCase()
    return upper === WORLDSEND_SCORE_LABEL || upper === 'WORLDSEND'
  }

  return (
    <span class="inline-flex shrink-0 items-center gap-1">
      <Show
        when={normalizedDifficulty()}
        fallback={
          <Show
            when={isWorldsEnd()}
            fallback={
              <span class="inline-flex h-6 items-center justify-center rounded-lg bg-action-secondary px-1.5 text-xs font-semibold text-text">
                {props.difficulty}
              </span>
            }
          >
            <span
              class={`${RECORD_COMPACT_BADGE_CLASS} bg-[image:var(--cs-color-worldsend-label-bg)] text-xs text-worldsend-label-text text-shadow-badge`}
            >
              <span aria-hidden="true">{WORLDSEND_SHORT_LABEL}</span>
              <span class="sr-only">{WORLDSEND_SCORE_LABEL}</span>
            </span>
          </Show>
        }
      >
        {(difficulty) => <RecordDifficultyBadge difficulty={difficulty()} />}
      </Show>
      <Show when={props.attribute}>
        {(attribute) => (
          <span class="inline-flex h-6 items-center rounded border border-border bg-surface-muted px-1.5 text-xs font-medium text-text-muted">
            {attribute()}
          </span>
        )}
      </Show>
    </span>
  )
}

/**
 * 確認ダイアログの見出し補足に表示する件数・初回同期日・日付不明件数の要約を作る。
 *
 * @param preview - APIから取得した補正対象の照合結果。
 * @returns ダイアログヘッダーの補足文言。
 */
const formatPreviewSummary = (preview: ChunirecDateCorrectionPreviewResponse): string => {
  const details: string[] = []
  if (preview.initial_sync_at) {
    details.push(`${COPY.initialSyncLabel} ${formatDate(preview.initial_sync_at)}`)
  }
  if (preview.unknown_date_count > 0) {
    details.push(
      `${COPY.unknownDateLabel} ${preview.unknown_date_count.toLocaleString('ja-JP')}${COPY.countUnit}`
    )
  }
  const countText = `${preview.changes.length.toLocaleString('ja-JP')}${COPY.countUnit}`
  return details.length > 0 ? `${countText}（${details.join(' / ')}）` : countText
}

type PreviewListProps = {
  /** APIから取得した補正対象の照合結果 */
  preview: ChunirecDateCorrectionPreviewResponse
}

/**
 * 確定前に譜面ごとの更新日付を比較できるように仮想スクロール一覧を表示する。
 * ネイティブの scroll イベントと ResizeObserver で表示範囲を算出し、件数が多くても軽量に描画する。
 *
 * @param props - 照合結果。
 * @returns 補正対象の譜面一覧、または対象なしの案内。
 */
const PreviewList: Component<PreviewListProps> = (props) => {
  const { rowHeight, overscan, initialViewportHeight } = CHUNIREC_DATE_CORRECTION_LIST_VIRTUAL
  const [scrollTop, setScrollTop] = createSignal(0)
  const [viewportHeight, setViewportHeight] = createSignal<number>(initialViewportHeight)
  let scrollContainer: HTMLDivElement | undefined

  onMount(() => {
    const element = scrollContainer
    if (!element) return

    const syncViewportHeight = (): void => {
      if (element.clientHeight > 0) {
        setViewportHeight(element.clientHeight)
      }
    }

    syncViewportHeight()
    const frameId = requestAnimationFrame(syncViewportHeight)
    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncViewportHeight) : undefined
    observer?.observe(element)

    onCleanup(() => {
      cancelAnimationFrame(frameId)
      observer?.disconnect()
    })
  })

  const visibleRows = createMemo(() => {
    const items = props.preview.changes
    const startIndex = Math.max(0, Math.floor(scrollTop() / rowHeight) - overscan)
    const endIndex = Math.min(
      items.length,
      Math.ceil((scrollTop() + viewportHeight()) / rowHeight) + overscan
    )
    const rows: { change: ChunirecDateCorrectionChange; index: number }[] = []
    for (let index = startIndex; index < endIndex; index += 1) {
      const change = items[index]
      if (change) rows.push({ change, index })
    }
    return rows
  })

  return (
    <Show
      when={props.preview.changes.length > 0}
      fallback={<p class="py-4 text-sm text-text-muted">{COPY.emptyPreview}</p>}
    >
      <div
        ref={(element) => {
          scrollContainer = element
        }}
        onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
        class="mt-3 min-h-0 flex-1 basis-0 overflow-y-auto rounded-lg border border-border bg-surface"
      >
        <ul
          class="relative bg-surface"
          style={{ height: `${props.preview.changes.length * rowHeight}px` }}
        >
          <For each={visibleRows()}>
            {(row) => (
              <li
                aria-setsize={props.preview.changes.length}
                aria-posinset={row.index + 1}
                class="absolute top-0 left-0 flex w-full items-center gap-2.5 px-3 text-sm text-text"
                classList={{
                  'border-b border-border': row.index < props.preview.changes.length - 1,
                }}
                style={{
                  height: `${rowHeight}px`,
                  transform: `translateY(${row.index * rowHeight}px)`,
                }}
              >
                <CorrectionDifficultyBadge
                  difficulty={row.change.difficulty}
                  attribute={row.change.attribute}
                />
                <div class="min-w-0 flex-1">
                  <div
                    class="truncate font-sans font-semibold leading-snug text-text"
                    title={row.change.title}
                  >
                    {row.change.title}
                  </div>
                  <div class="mt-0.5 flex items-center justify-between gap-2 text-xs tabular-nums">
                    <span class="font-jost text-text-muted">
                      <span class="sr-only">{COPY.scoreLabel}</span>
                      {row.change.score.toLocaleString('ja-JP')}
                    </span>
                    <span class="inline-flex shrink-0 items-center gap-1.5 font-sans">
                      <span class="whitespace-nowrap text-text-subtle">
                        <span class="sr-only">{COPY.beforeLabel}</span>
                        {formatDate(row.change.before)}
                      </span>
                      <span class="inline-flex items-center gap-1.5 whitespace-nowrap font-semibold text-text">
                        <ArrowRight
                          class="size-3.5 shrink-0 text-action-primary"
                          aria-hidden="true"
                        />
                        <span class="sr-only">{COPY.afterLabel}</span>
                        {formatDate(row.change.after)}
                      </span>
                    </span>
                  </div>
                </div>
              </li>
            )}
          </For>
        </ul>
      </div>
    </Show>
  )
}

type ChunirecDateCorrectionSettingsSectionProps = {
  /** 現在のアカウントがプレイヤーデータを保持しているか */
  hasUserData: boolean
  /** 確定後に本人のレコード関連キャッシュを更新する処理。 */
  onApplied: () => Promise<void>
}

/**
 * 設定画面でchunirecのユーザー名を入力し、確認ダイアログ上で更新日時を補正するセクション。
 *
 * @param props - プレイヤーデータ有無と補正後にデータを更新する処理。
 * @returns ユーザー名入力フォームと確認ダイアログを含む設定セクション。
 */
export const ChunirecDateCorrectionSettingsSection: Component<
  ChunirecDateCorrectionSettingsSectionProps
> = (props) => {
  const [userName, setUserName] = createSignal('')
  const [preview, setPreview] = createSignal<ChunirecDateCorrectionPreviewResponse>()
  const [previewing, setPreviewing] = createSignal(false)
  const [applying, setApplying] = createSignal(false)
  const [previewError, setPreviewError] = createSignal('')
  const [applyError, setApplyError] = createSignal('')
  const [success, setSuccess] = createSignal('')
  let previewRequestId = 0

  /** APIへ送る前後の空白を除いたユーザー名。 */
  const trimmedUserName = () => userName().trim()
  /** APIと同じくコードポイント数で上限を超えたかを判定する。 */
  const userNameTooLong = () => [...trimmedUserName()].length > CHUNIREC_USER_NAME_MAX_LENGTH
  const canSubmitUserName = () =>
    props.hasUserData && trimmedUserName() !== '' && !userNameTooLong()
  const previewChangeCount = () => preview()?.changes.length ?? 0
  /** 確認ダイアログの見出し補足に表示する件数・メタ情報の要約。 */
  const previewSummary = () => {
    const current = preview()
    return current ? formatPreviewSummary(current) : undefined
  }

  /**
   * 確認ダイアログの閉鎖時に照合結果と確定エラーを破棄する。
   *
   * @param nextOpen - ダイアログを開く場合は true。
   * @returns なし。
   */
  const handleDialogOpenChange = (nextOpen: boolean): void => {
    if (!nextOpen) {
      setPreview(undefined)
      setApplyError('')
    }
  }

  /**
   * 入力されたユーザー名でchunirecの記録と照合し、補正対象を取得して確認ダイアログを開く。
   *
   * @returns 照合完了後に解決されるPromise。
   */
  const handlePreview = async (): Promise<void> => {
    const requestUserName = trimmedUserName()
    if (!canSubmitUserName() || previewing() || applying()) return
    const requestId = ++previewRequestId
    setPreviewError('')
    setApplyError('')
    setSuccess('')
    setPreview(undefined)
    setPreviewing(true)
    try {
      const result = await previewChunirecDateCorrection(requestUserName)
      if (requestId === previewRequestId) setPreview(result)
    } catch (cause) {
      if (requestId === previewRequestId) {
        setPreviewError(resolveChunirecDateCorrectionErrorMessage(cause, COPY.previewFailure))
      }
    } finally {
      if (requestId === previewRequestId) setPreviewing(false)
    }
  }

  /**
   * ユーザー名の変更を反映し、以前の照合結果とメッセージを破棄する。
   *
   * @param value - 変更後の入力文字列。
   * @returns なし。
   */
  const handleUserNameChange = (value: string): void => {
    previewRequestId += 1
    setUserName(value)
    setPreview(undefined)
    setPreviewing(false)
    setPreviewError('')
    setApplyError('')
    setSuccess('')
  }

  /**
   * 確認済みの補正内容を確定し、キャッシュを更新したうえでダイアログを閉じる。
   *
   * @returns 補正確定とキャッシュ更新の完了後に解決されるPromise。
   */
  const handleApply = async (): Promise<void> => {
    const currentPreview = preview()
    if (!currentPreview || !canSubmitUserName() || previewing() || applying()) return
    setApplyError('')
    setApplying(true)
    try {
      const result = await applyChunirecDateCorrection(trimmedUserName(), currentPreview.preview_id)
      await props.onApplied().catch(() => undefined)
      setSuccess(COPY.success(result.updated))
      setUserName('')
      setPreview(undefined)
    } catch (cause) {
      if (isStaleChunirecDatePreviewError(cause)) {
        setPreview(undefined)
        setPreviewError(COPY.stalePreview)
      } else {
        setApplyError(resolveChunirecDateCorrectionErrorMessage(cause, COPY.applyFailure))
      }
    } finally {
      setApplying(false)
    }
  }

  return (
    <section
      id="chunirec-date-correction"
      aria-labelledby="chunirec-date-correction-title"
      class="py-2"
    >
      <h3 id="chunirec-date-correction-title" class={SETTINGS_SUBSECTION_TITLE_CLASS}>
        <CalendarClock class="h-5 w-5 shrink-0" aria-hidden="true" />
        {COPY.title}
      </h3>
      <p class="mt-2 max-w-2xl text-sm leading-relaxed text-text-muted">{COPY.description}</p>

      <form
        class="mt-4 max-w-xl"
        onSubmit={(event) => {
          event.preventDefault()
          void handlePreview()
        }}
      >
        <TextField
          value={userName()}
          onChange={handleUserNameChange}
          disabled={!props.hasUserData || applying()}
          validationState={userNameTooLong() ? 'invalid' : 'valid'}
        >
          <TextField.Label class="block text-sm font-medium text-text">
            {COPY.userNameLabel}
          </TextField.Label>
          <div class="mt-1.5 flex flex-col gap-2 sm:flex-row">
            <TextField.Input
              type="text"
              autocomplete="off"
              autocapitalize="none"
              required
              spellcheck={false}
              placeholder={COPY.userNamePlaceholder}
              class="min-w-0 flex-1 rounded-md border border-border-strong bg-surface px-3 py-2 font-sans text-sm text-text placeholder:text-text-placeholder transition focus:border-action-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:cursor-not-allowed disabled:opacity-60"
            />
            <AppButton
              type="submit"
              variant="primary"
              class="shrink-0"
              disabled={!canSubmitUserName() || previewing() || applying()}
              aria-busy={previewing()}
              leftIcon={
                previewing() ? (
                  <Loading size="inline" ariaHidden />
                ) : (
                  <Search class="size-4" aria-hidden="true" />
                )
              }
            >
              {previewing() ? COPY.previewingButton : COPY.previewButton}
            </AppButton>
          </div>
          <TextField.Description class="mt-1.5 block text-xs text-text-subtle">
            {props.hasUserData ? COPY.userNameDescription : COPY.noPlayerData}
          </TextField.Description>
          <TextField.ErrorMessage class="mt-1 block text-sm text-danger">
            {COPY.userNameTooLong}
          </TextField.ErrorMessage>
        </TextField>
      </form>

      <p class="mt-3 text-sm text-danger empty:hidden" role="alert">
        {previewError()}
      </p>

      <Show when={success()}>
        {(message) => (
          <p
            class="mt-3 inline-flex items-center gap-2 rounded-lg border border-success-border bg-success-bg px-3 py-2 text-sm text-success"
            role="status"
          >
            <CircleCheck class="size-4 shrink-0" aria-hidden="true" />
            <span>{message()}</span>
          </p>
        )}
      </Show>

      <AppDialog
        open={Boolean(preview())}
        onOpenChange={handleDialogOpenChange}
        pending={applying()}
        placement="sheet"
        size="2xl"
        height={previewChangeCount() > 0 ? 'fill90' : 'auto'}
        layer="raised"
        scroll="none"
        title={COPY.previewTitle}
        description={previewSummary()}
        closeLabel={COPY.closeButton}
        onInteractOutside={(event) => {
          if (previewChangeCount() > 0 || applying()) {
            event.preventDefault()
          }
        }}
        footer={
          <div class="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
            <AppButton
              variant="surface"
              class="w-full sm:w-auto"
              onClick={() => handleDialogOpenChange(false)}
              disabled={applying()}
            >
              {COPY.closeButton}
            </AppButton>
            <Show when={previewChangeCount() > 0}>
              <AppButton
                variant="primary"
                class="w-full sm:w-auto"
                onClick={() => void handleApply()}
                disabled={applying()}
                aria-busy={applying()}
                leftIcon={applying() ? <Loading size="inline" ariaHidden /> : undefined}
              >
                {applying() ? COPY.applyingButton : COPY.applyButton(previewChangeCount())}
              </AppButton>
            </Show>
          </div>
        }
      >
        <Show when={preview()}>
          {(currentPreview) => <PreviewList preview={currentPreview()} />}
        </Show>
        <p class="mt-2 shrink-0 text-sm text-danger empty:hidden" role="alert">
          {applyError()}
        </p>
      </AppDialog>
    </section>
  )
}

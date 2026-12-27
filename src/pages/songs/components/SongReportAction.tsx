import { Dialog } from '@kobalte/core/dialog'
import { TextField } from '@kobalte/core/text-field'
import { ToggleGroup } from '@kobalte/core/toggle-group'
import ArrowDown from 'lucide-solid/icons/arrow-down'
import Flag from 'lucide-solid/icons/flag'
import Send from 'lucide-solid/icons/send'
import { createComputed, createSignal, For, on, Show } from 'solid-js'
import { Loading } from '../../../components'
import { AppButton } from '../../../components/common/AppButton'
import { AppDialog } from '../../../components/common/AppDialog'
import { type AppTabOption, SegmentedToggleGroup } from '../../../components/common/AppTabs'
import { showSuccessToast } from '../../../components/common/AppToast'
import { NormalizedTextField } from '../../../components/common/NormalizedTextField'
import { SONG_EDIT_INPUT_LIMITS } from '../../../constants/songMaster'
import { SONG_REPORT_FIELD_LABELS, SONG_REPORT_FIELDS } from '../../../constants/songReport'
import { submitSongReport } from '../../../queries/songReports'
import type { SongReportField } from '../../../types/api'
import { difficultyBadgeClass } from '../../../utils/difficultyUtils'
import { toUserFriendlyErrorMessage } from '../../../utils/errorMessage'
import { normalizeNonNegativeIntegerInput } from '../../../utils/rangeInput'
import {
  SONG_REPORT_COPY,
  SONG_REPORT_INPUT_BASE_CLASS,
  SONG_REPORT_SECTION_LABEL_CLASS,
} from '../songReportConstants'
import {
  buildSongReportRequest,
  canSubmitSongReport,
  getSongReportCharts,
  getSongReportCurrentValue,
  type SongReportChartTarget,
  type SongReportTarget,
} from '../utils/songReport'

type Props = {
  /** 対象楽曲のID */
  songId: string
  /** WORLD'S END楽曲かどうか */
  isWorldsend: boolean
  /** 現在の楽曲名 */
  title: string
  /** 報告できる譜面。WORLD'S END は1件だけ渡す */
  charts: SongReportChartTarget[]
  /** 開いたときに選んでおく項目と譜面。閉じている場合は null */
  target: SongReportTarget | null
  /** 開閉の変更要求。閉じる場合は null を渡す */
  onTargetChange: (target: SongReportTarget | null) => void
}

/**
 * 楽曲名・ノーツ数・譜面製作者の誤りを報告するボタンとダイアログ。
 * 送信した報告は審査画面で採用されるまで楽曲に反映されない。
 *
 * @param props - 対象楽曲、報告できる譜面、開いたときに選んでおく項目と譜面。
 * @returns 報告ボタンと報告ダイアログ。
 */
const SongReportAction = (props: Props) => {
  const [field, setField] = createSignal<SongReportField>('notes')
  const [difficulty, setDifficulty] = createSignal<string>('')
  const [value, setValue] = createSignal('')
  const [submitting, setSubmitting] = createSignal(false)
  const [errorMessage, setErrorMessage] = createSignal('')
  /** 開く直前にフォーカスがあった要素。セルの報告ボタンから開いた場合の復帰先 */
  let opener: Element | null = null

  /**
   * ダイアログの開閉を要求する。枠下のボタンから開く場合は、最上位の譜面のノーツ数を選んだ状態にする。
   *
   * @param nextOpen - 次の開閉状態。
   * @returns なし。
   */
  const handleOpenChange = (nextOpen: boolean): void => {
    props.onTargetChange(
      nextOpen
        ? { field: 'notes', difficulty: props.charts[props.charts.length - 1]?.difficulty ?? '' }
        : null
    )
  }

  // 開いている間に楽曲データが再取得されても入力を消さないよう、開く対象の変化だけで初期化する。
  // ダイアログへフォーカスが移る前に元の要素を控えるため、描画前に走る createComputed を使う。
  createComputed(
    on(
      () => props.target,
      (target) => {
        if (!target) return
        opener = document.activeElement
        setField(target.field)
        setDifficulty(target.difficulty)
        setValue('')
        setErrorMessage('')
      }
    )
  )

  /**
   * 閉じたあと、開いたボタンへフォーカスを戻す。
   * Kobalte は常に枠下のボタンへ戻すため、その処理のあとで上書きする。
   *
   * @returns なし。
   */
  const handleCloseAutoFocus = (): void => {
    queueMicrotask(() => {
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true })
    })
  }

  /** @returns 送信中の無効状態を含む報告項目のセグメント選択肢。 */
  const fieldOptions = (): readonly AppTabOption<SongReportField>[] =>
    SONG_REPORT_FIELDS.map((reportField) => ({
      value: reportField,
      label: SONG_REPORT_FIELD_LABELS[reportField],
      disabled: submitting(),
    }))

  /**
   * 報告項目を切り替え、入力中の値とエラーをクリアする。
   *
   * @param nextField - 新しく選択された報告項目。
   * @returns なし。
   */
  const handleFieldChange = (nextField: SongReportField): void => {
    if (submitting() || nextField === field()) return
    setField(nextField)
    // 選択中の譜面が新しい項目で選べない場合（譜面製作者のBASIC等）は最上位の譜面に切り替える。
    const charts = getSongReportCharts(nextField, props.charts)
    if (!charts.some((chart) => chart.difficulty === difficulty())) {
      setDifficulty(charts[charts.length - 1]?.difficulty ?? '')
    }
    setValue('')
    setErrorMessage('')
  }

  /**
   * 対象譜面を切り替え、入力中の値とエラーをクリアする。
   *
   * @param nextDifficulty - 新しく選択された難易度。
   * @returns なし。
   */
  const handleDifficultyChange = (nextDifficulty: string): void => {
    if (submitting() || nextDifficulty === difficulty()) return
    setDifficulty(nextDifficulty)
    setValue('')
    setErrorMessage('')
  }

  /** @returns 選択中の項目で選べる譜面。 */
  const selectableCharts = () => getSongReportCharts(field(), props.charts)
  /** @returns 譜面の項目で選択中の譜面。楽曲名の場合は undefined。 */
  const selectedChart = () =>
    field() === 'title' ? undefined : selectableCharts().find((c) => c.difficulty === difficulty())
  /** @returns 選択中の項目の現在の登録値。未登録の場合は null。 */
  const currentValue = () => getSongReportCurrentValue(field(), props.title, selectedChart())
  /** @returns 現在の入力内容が送信可能かどうか。 */
  const canSubmit = () => canSubmitSongReport(value(), currentValue())

  /**
   * 報告を送信し、成功したらダイアログを閉じる。
   *
   * @param event - フォームの送信イベント。
   * @returns なし。
   */
  const handleSubmit = async (event: SubmitEvent): Promise<void> => {
    event.preventDefault()
    if (submitting() || !canSubmit()) return
    setSubmitting(true)
    setErrorMessage('')
    try {
      await submitSongReport(
        props.songId,
        props.isWorldsend,
        buildSongReportRequest(field(), selectedChart(), value())
      )
      showSuccessToast(SONG_REPORT_COPY.submitSuccess)
      props.onTargetChange(null)
    } catch (error) {
      setErrorMessage(toUserFriendlyErrorMessage(error, SONG_REPORT_COPY.submitError))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AppDialog
      open={props.target !== null}
      onOpenChange={handleOpenChange}
      onCloseAutoFocus={handleCloseAutoFocus}
      preventScroll={false}
      pending={submitting()}
      size="md"
      height="max90"
      overflowHidden
      title={SONG_REPORT_COPY.dialogTitle}
      description={<span class="font-sans">{props.title}</span>}
      closeLabel={SONG_REPORT_COPY.closeButton}
      trigger={
        <div class="mt-2 flex justify-end">
          <Dialog.Trigger
            as={AppButton}
            size="xs"
            variant="surface"
            leftIcon={<Flag class="h-3.5 w-3.5" aria-hidden="true" />}
          >
            {SONG_REPORT_COPY.openButton}
          </Dialog.Trigger>
        </div>
      }
    >
      <form class="mt-5 flex min-h-0 flex-col" onSubmit={handleSubmit}>
        <div class="min-h-0 space-y-5 overflow-y-auto">
          <fieldset>
            <legend class={SONG_REPORT_SECTION_LABEL_CLASS}>{SONG_REPORT_COPY.fieldLabel}</legend>
            <SegmentedToggleGroup<SongReportField>
              options={fieldOptions()}
              value={field()}
              onChange={handleFieldChange}
              ariaLabel={SONG_REPORT_COPY.fieldLabel}
              class="grid w-full grid-cols-3"
              itemClass="w-full focus-visible:ring-inset"
            />
          </fieldset>

          <Show when={field() !== 'title' && !props.isWorldsend}>
            <fieldset>
              <legend class={SONG_REPORT_SECTION_LABEL_CLASS}>{SONG_REPORT_COPY.chartLabel}</legend>
              <ToggleGroup
                value={difficulty()}
                onChange={(next) => {
                  if (typeof next === 'string' && next) handleDifficultyChange(next)
                }}
                aria-label={SONG_REPORT_COPY.chartLabel}
                class="flex flex-wrap gap-2"
              >
                <For each={selectableCharts()}>
                  {(chart) => {
                    const selected = () => difficulty() === chart.difficulty
                    return (
                      <ToggleGroup.Item
                        value={chart.difficulty}
                        disabled={submitting()}
                        class={`inline-flex cursor-pointer items-center justify-center rounded-md px-3 py-1.5 text-xs font-semibold tracking-wide transition-opacity focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring disabled:cursor-not-allowed ${difficultyBadgeClass(chart.difficulty)} ${
                          selected()
                            ? 'opacity-100 shadow-sm'
                            : 'opacity-40 hover:opacity-75 disabled:hover:opacity-40'
                        }`}
                      >
                        {chart.difficulty}
                      </ToggleGroup.Item>
                    )
                  }}
                </For>
              </ToggleGroup>
            </fieldset>
          </Show>

          <div class="space-y-3 rounded-lg border border-border bg-surface-muted p-4">
            <div>
              <p class={SONG_REPORT_SECTION_LABEL_CLASS}>{SONG_REPORT_COPY.currentValueLabel}</p>
              <div class="rounded-md border border-border bg-surface px-3 py-2">
                <Show
                  when={currentValue() !== null}
                  fallback={
                    <p class="font-sans text-sm text-text-subtle">{SONG_REPORT_COPY.emptyValue}</p>
                  }
                >
                  <p
                    class={
                      field() === 'notes'
                        ? 'font-jost text-base font-medium tabular-nums text-text'
                        : 'font-sans text-sm break-words text-text'
                    }
                  >
                    {currentValue()}
                  </p>
                </Show>
              </div>
            </div>

            {/* 下側だけラベル行がある分（22px）の半分を下げ、上下の枠の中央に見せる。 */}
            <div class="flex justify-center" aria-hidden="true">
              <ArrowDown class="h-4 w-4 translate-y-2.75 text-text-subtle" />
            </div>

            <Show
              when={field() === 'notes'}
              fallback={
                <TextField value={value()} onChange={setValue} required disabled={submitting()}>
                  <TextField.Label class={SONG_REPORT_SECTION_LABEL_CLASS}>
                    {SONG_REPORT_COPY.proposedValueLabel}
                  </TextField.Label>
                  <TextField.Input
                    placeholder={SONG_REPORT_COPY.placeholders[field()]}
                    maxLength={
                      field() === 'notes_designer'
                        ? SONG_EDIT_INPUT_LIMITS.notesDesigner
                        : undefined
                    }
                    class={`${SONG_REPORT_INPUT_BASE_CLASS} font-sans`}
                  />
                </TextField>
              }
            >
              <NormalizedTextField
                label={SONG_REPORT_COPY.proposedValueLabel}
                labelClass={SONG_REPORT_SECTION_LABEL_CLASS}
                value={value()}
                inputMode="numeric"
                placeholder={SONG_REPORT_COPY.placeholders.notes}
                inputClass={`${SONG_REPORT_INPUT_BASE_CLASS} font-jost tabular-nums`}
                normalizeInput={normalizeNonNegativeIntegerInput}
                disabled={submitting()}
                onChange={setValue}
              />
            </Show>
          </div>

          <Show when={errorMessage()}>
            <p
              class="rounded-md border border-danger-border bg-danger-bg px-3 py-2 text-sm text-danger"
              role="alert"
            >
              {errorMessage()}
            </p>
          </Show>
        </div>

        <div class="mt-5 flex shrink-0 justify-end gap-2">
          <AppButton disabled={submitting()} onClick={() => props.onTargetChange(null)}>
            {SONG_REPORT_COPY.cancelButton}
          </AppButton>
          <AppButton
            type="submit"
            variant="primary"
            disabled={submitting() || !canSubmit()}
            aria-busy={submitting()}
            leftIcon={
              <Show when={submitting()} fallback={<Send class="h-4 w-4" aria-hidden="true" />}>
                <Loading size="inline" ariaHidden />
              </Show>
            }
          >
            {submitting() ? SONG_REPORT_COPY.submittingButton : SONG_REPORT_COPY.submitButton}
          </AppButton>
        </div>
      </form>
    </AppDialog>
  )
}

export default SongReportAction

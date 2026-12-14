import { I18nProvider } from '@kobalte/core/i18n'
import { NumberField } from '@kobalte/core/number-field'
import { RadioGroup } from '@kobalte/core/radio-group'
import { TextField } from '@kobalte/core/text-field'
import { createQuery } from '@tanstack/solid-query'
import ArrowRight from 'lucide-solid/icons/arrow-right'
import CornerLeftUp from 'lucide-solid/icons/corner-left-up'
import LockKeyhole from 'lucide-solid/icons/lock-keyhole'
import Percent from 'lucide-solid/icons/percent'
import Plus from 'lucide-solid/icons/plus'
import Slash from 'lucide-solid/icons/slash'
import type { Component, JSX } from 'solid-js'
import { createMemo, createSignal, For, onMount, Show } from 'solid-js'
import { unwrap } from 'solid-js/store'
import { updateMyLockedSongsBatch } from '../../api/users'
import { LoadError, Loading } from '../../components'
import { AppButton, AppIconButton } from '../../components/common/AppButton'
import { AppTabContent, UnderlineTabs } from '../../components/common/AppTabs'
import { CheckboxField } from '../../components/common/CheckboxField'
import LockedSongsDialog from '../../components/common/lockedSongs/LockedSongsDialog'
import { ScoreField } from '../../components/common/ScoreField'
import { SelectableCardItem } from '../../components/common/SelectableCardButton'
import { OwnDataNotice } from '../../components/LoginRequiredState'
import { getPossessionClassName } from '../../constants/possession'
import { OVER_POWER_CALCULATOR_PATH } from '../../constants/routes'
import { getToolLink } from '../../constants/tools'
import { createNormalizedInput } from '../../hooks/createNormalizedInput'
import { createOverPowerCalculatorInputs } from '../../hooks/createOverPowerCalculatorInputs'
import { createPlayerDataStatus } from '../../hooks/createPlayerDataStatus'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { overPowerCalculatorImportedBaseQueryOptions } from '../../queries/overPowerCalculator'
import { useSongsData } from '../../stores/songsData'
import type { PlayerLockedSongRequest } from '../../types/api'
import { buildOverPowerCalculatorData } from '../../usecases/overpower/calculator'
import {
  buildLockedSongsBatchPayload,
  createLockedSongKey,
} from '../../usecases/overpower/lockedSongsBatch'
import { formatInteger } from '../../utils/numberFormat'
import {
  calculateOverPowerDifference,
  calculateOverPowerPercent,
  calculateRequiredOverPower,
  calculateUnplayedOverPower,
  formatOverPowerInputValue,
  normalizeOverPowerCalculatorInput,
  parseOverPowerInput,
  type UnplayedOverPowerFillMode,
} from '../../utils/overPowerCalculator'
import {
  CALCULATOR_INPUT_LOCALE,
  CALCULATOR_PERCENT_DECIMALS,
  CALCULATOR_PERCENT_MAX,
  CALCULATOR_VALUE_DECIMALS,
  REQUIRED_CHART_LAMP_COLUMNS,
} from '../../utils/overPowerCalculatorConstants'
import { formatOverPowerPercent, formatOverPowerValue } from '../../utils/overPowerFormat'
import { normalizeNonNegativeDecimalInput } from '../../utils/rangeInput'
import { calculateRequiredChartCountResult } from '../../utils/requiredChartCount'
import {
  DEFAULT_MANUAL_FILL_SCORE,
  DEFAULT_REQUIRED_CURRENT_SCORE,
  DEFAULT_REQUIRED_TARGET_SCORE,
  OVER_POWER_CALCULATOR_COPY,
  OVER_POWER_CALCULATOR_PANEL_CLASS,
  OVER_POWER_CALCULATOR_TABS,
  QUICK_TARGET_PERCENTS,
  UNPLAYED_FILL_OPTIONS,
} from './overPowerCalculator.constants'

/** 数値入力欄の表示・制約・変更通知。 */
type OverPowerFieldProps = {
  id: string
  label: string
  value: string
  min?: number
  max?: number
  step?: number
  decimalPlaces?: number
  widthClass?: string
  compact?: boolean
  inputMode?: 'numeric' | 'decimal'
  onChange: (value: string) => void
}

/** 数値入力のスタイル。 */
const INPUT_CLASS =
  'h-12 min-w-0 w-full rounded-md border border-border-strong bg-input-bg px-2 text-right font-sans text-base tabular-nums text-text hover:border-input-border-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring'

/**
 * 固定小数表示と範囲制限を持ち、ブラウザの言語に依存しない数値入力欄を描画する。
 *
 * @param props - 入力欄ID、ラベル、値、制約、小数桁数、最大幅、コンパクト表示、更新通知先。
 * @returns 固定小数の編集位置を保ち、範囲制限をKobalteで扱うNumberField。
 */
const OverPowerField: Component<OverPowerFieldProps> = (props) => {
  const decimalPlaces = () => props.decimalPlaces ?? CALCULATOR_VALUE_DECIMALS
  /**
   * 入力値を制限範囲と常時表示する小数桁数へ合わせる。
   * @param value - NumberFieldから受け取った入力文字列。
   * @returns なし。
   */
  const handleChange = (value: string): void =>
    props.onChange(normalizeOverPowerCalculatorInput(value, decimalPlaces(), props.min, props.max))
  /**
   * 小数点の入力時に編集領域を選択し、固定表示のまま数値を編集する。
   * @param event - 入力前イベント。モバイルの小数点入力にも対応する。
   * @returns なし。
   */
  const handleBeforeInput: JSX.EventHandler<HTMLInputElement, InputEvent> = (event) => {
    const input = event.currentTarget
    if (event.data === '.' || event.data === ',') {
      if (input.selectionStart === 0 && input.selectionEnd === input.value.length) {
        event.preventDefault()
        props.onChange(formatOverPowerInputValue(Math.max(props.min ?? 0, 0), decimalPlaces()))
        input.setSelectionRange(input.value.indexOf('.') + 1, input.value.length)
        return
      }
      if (input.selectionStart !== input.selectionEnd || !input.value.includes('.')) return
      event.preventDefault()
      input.setSelectionRange(input.value.indexOf('.') + 1, input.value.length)
    }
  }
  /**
   * 固定小数への再整形後も入力中のカーソル位置を保つ。
   * @param event - NumberFieldの数値処理前に通知される入力イベント。
   * @returns なし。
   */
  const handleInput: JSX.EventHandler<HTMLInputElement, InputEvent> = (event) => {
    const input = event.currentTarget
    const start = input.selectionStart
    const end = input.selectionEnd
    queueMicrotask(() => input.setSelectionRange(start, end))
  }
  return (
    <I18nProvider locale={CALCULATOR_INPUT_LOCALE}>
      <NumberField
        id={props.id}
        name={props.id}
        value={props.value}
        onChange={handleChange}
        minValue={props.min ?? 0}
        maxValue={props.max}
        step={props.step ?? 10 ** -decimalPlaces()}
        formatOptions={{
          useGrouping: false,
          minimumFractionDigits: decimalPlaces(),
          maximumFractionDigits: decimalPlaces(),
        }}
        class={`min-w-0 ${props.compact ? 'w-32 max-w-full flex-none' : 'flex-1'} ${props.widthClass ?? ''}`}
      >
        <NumberField.Label
          class={`mb-1 block font-medium text-text-muted ${props.compact ? 'text-xs' : 'text-sm'}`}
        >
          {props.label}
        </NumberField.Label>
        <NumberField.Input
          class={`${INPUT_CLASS} ${props.compact ? 'h-9! text-sm!' : ''}`}
          inputMode={props.inputMode ?? 'decimal'}
          onFocus={(event: FocusEvent & { currentTarget: HTMLInputElement }) =>
            event.currentTarget.select()
          }
          onBeforeInput={handleBeforeInput}
          onInput={handleInput}
        />
      </NumberField>
    </I18nProvider>
  )
}

/**
 * OVER POWER入力とコンパクトな理論値入力をスラッシュで区切る。
 * @param props - 左右に表示する入力欄または出力欄と読み上げラベル。
 * @returns モバイル幅に収まる比率表示。
 */
const OverPowerRatio: Component<{ left: JSX.Element; right: JSX.Element; label: string }> = (
  props
) => (
  <fieldset class="flex min-w-0 items-end gap-2" aria-label={props.label}>
    {props.left}
    <Slash class="mb-2.5 h-4 w-4 shrink-0 text-text-subtle" aria-hidden="true" />
    {props.right}
  </fieldset>
)

/**
 * OVER POWER計算機ページを表示する。
 * 自動インポートはプレイヤーデータ登録済みの場合だけ行い、
 * 未ログイン・未登録時の案内は換算タブの直下、未プレイ補完タブでは本文の代わりに表示する。
 * 必要譜面数はスコアに応じた定数範囲で計算し、収録曲数超過を警告する。
 * 必要譜面数の末尾で、定数に依存しない高スコア帯の条件を補足する。
 * 定数別平均の補間仕様は選択肢の注記と末尾の説明で補足する。
 *
 * @returns OVER POWERの数値と達成率を相互変換する計算フォーム。
 */
const OverPowerCalculatorPage = (): JSX.Element => {
  const {
    songsResponse,
    ensureSongsLoaded,
    songCount,
    isCalculationSongsLoading,
    calculationSongsError,
  } = useSongsData()
  const [addValue, setAddValue] = createSignal('')
  /** 加算値の入力欄。0 以上の小数だけを受け付け、それ以外の入力は画面に残さない */
  const addValueInput = createNormalizedInput({
    value: addValue,
    normalizeInput: normalizeNonNegativeDecimalInput,
    onChange: setAddValue,
  })
  const [excludeLockedSongs, setExcludeLockedSongs] = createSignal(true)
  const [unplayedFillMode, setUnplayedFillMode] = createSignal<UnplayedOverPowerFillMode>('none')
  const [manualFillScore, setManualFillScore] = createSignal(DEFAULT_MANUAL_FILL_SCORE)
  const [currentChartScore, setCurrentChartScore] = createSignal(DEFAULT_REQUIRED_CURRENT_SCORE)
  const [targetChartScore, setTargetChartScore] = createSignal(DEFAULT_REQUIRED_TARGET_SCORE)
  const [selectedTab, setSelectedTab] =
    createSignal<(typeof OVER_POWER_CALCULATOR_TABS)[number]['value']>('value')
  const [lockedSongsDialogOpen, setLockedSongsDialogOpen] = createSignal(false)

  const tool = getToolLink(OVER_POWER_CALCULATOR_PATH)
  useDocumentTitle(tool.title)

  onMount(ensureSongsLoaded)

  const { status: playerDataStatus, noticeStatus, ownUsername } = createPlayerDataStatus()

  const importedData = createQuery(() =>
    overPowerCalculatorImportedBaseQueryOptions(ownUsername() ?? null)
  )
  /** @returns 本人の取り込みデータ。再取得に失敗した場合も直前に取得できた内容を返す。 */
  const latestImportedData = createMemo(() => {
    // queryのデータはstoreのプロキシになるため、大量のレコードは追跡しない素のオブジェクトで読む。
    const data = unwrap(importedData.data)
    return data?.username === ownUsername() ? data : undefined
  })
  const currentData = createMemo(() => (importedData.isError ? undefined : latestImportedData()))
  const importedBase = createMemo(() => {
    const data = currentData()
    const songs =
      calculationSongsError() || isCalculationSongsLoading() ? undefined : songsResponse()
    if (!data || !songs) return undefined
    return buildOverPowerCalculatorData(
      songs.songs,
      data.record.standard,
      data.versions,
      excludeLockedSongs() ? data.lockedSongs : []
    )
  })
  const importLoading = createMemo(() => importedData.isFetching || isCalculationSongsLoading())
  const importError = createMemo(() => importedData.error ?? calculationSongsError())
  const isImportedCalculationBlocked = () =>
    ownUsername() !== undefined && (isCalculationSongsLoading() || Boolean(importError()))

  const lockedSongsSelectionKey = createMemo(() =>
    JSON.stringify(
      (excludeLockedSongs() ? (currentData()?.lockedSongs ?? []) : [])
        .map((song) => createLockedSongKey(song.id, song.is_ultima))
        .sort()
    )
  )
  const { maxValue, setMaxValue, currentValue, setCurrentValue, targetPercent, setTargetPercent } =
    createOverPowerCalculatorInputs(ownUsername, importedBase, lockedSongsSelectionKey)

  const parsedMaxValue = createMemo(() => parseOverPowerInput(maxValue()) ?? 0)
  const parsedCurrentValue = createMemo(() => parseOverPowerInput(currentValue()) ?? 0)
  const parsedTargetPercent = createMemo(() => parseOverPowerInput(targetPercent()) ?? 0)
  const importedCurrentValue = createMemo(() => importedBase()?.current ?? parsedCurrentValue())
  const currentPercent = createMemo(() =>
    calculateOverPowerPercent(parsedCurrentValue(), parsedMaxValue())
  )
  const requiredValue = createMemo(() =>
    calculateRequiredOverPower(parsedTargetPercent(), parsedMaxValue())
  )
  const targetDifference = createMemo(() =>
    calculateOverPowerDifference(requiredValue(), importedCurrentValue())
  )
  /** 各ランプの必要譜面数表示と警告状態を返す。 */
  const requiredChartCounts = createMemo(() => {
    const count = songCount()
    if (count === undefined) return []
    return REQUIRED_CHART_LAMP_COLUMNS.map((lamp) => ({
      ...lamp,
      result: calculateRequiredChartCountResult(
        {
          max: parsedMaxValue(),
          current: importedCurrentValue(),
          percent: parsedTargetPercent(),
        },
        parseOverPowerInput(targetChartScore()) ?? 0,
        lamp.value,
        parseOverPowerInput(currentChartScore()) ?? 0,
        count
      ),
    }))
  })
  /** 表示中の必要譜面数に収録曲数を超える条件があるか返す。 */
  const hasExcessiveChartCount = createMemo(() =>
    requiredChartCounts().some((cell) => cell.result.exceedsLimit)
  )
  const unplayedCalculation = createMemo(() =>
    calculateUnplayedOverPower({
      entries: importedBase()?.unplayedEntries ?? [],
      playedAverageScore: importedBase()?.playedAverageScore ?? null,
      playedAverageScoreByConst: importedBase()?.playedAverageScoreByConst ?? new Map(),
      mode: unplayedFillMode(),
      manualScore: parseOverPowerInput(manualFillScore()) ?? 0,
    })
  )
  const unplayedSongCount = createMemo(
    () => importedBase()?.unplayedEntries.filter((entry) => entry.isUnplayed).length ?? 0
  )
  /**
   * 全曲既プレイ平均を単位なしの3桁区切り整数で表示する。
   * @returns 平均スコアの表示文字列。平均がない場合は専用ラベル。
   */
  const playedAverageScoreLabel = createMemo(() => {
    const score = importedBase()?.playedAverageScore
    return score === null || typeof score === 'undefined'
      ? OVER_POWER_CALCULATOR_COPY.noPlayedAverageLabel
      : formatInteger(Math.round(score))
  })
  const lockedSongsButtonDisabled = createMemo(() => importLoading() || !importedBase())

  /**
   * 加算値を現在獲得値へ足し、加算入力欄を空に戻す。
   *
   * @returns なし。
   */
  const handleAddValue = (): void => {
    const parsedAddValue = parseOverPowerInput(addValue())
    if (parsedAddValue === null) return

    setCurrentValue(formatOverPowerInputValue(parsedCurrentValue() + parsedAddValue))
    setAddValue('')
  }

  /**
   * 未解禁楽曲設定の差分を保存し、計算用データを再取得する。
   *
   * @param nextLockedSongs - ダイアログで編集された未解禁楽曲設定一覧。
   * @returns 保存処理の完了Promise。
   */
  const handleSaveLockedSongs = async (
    nextLockedSongs: PlayerLockedSongRequest[]
  ): Promise<void> => {
    const currentLockedSongs = latestImportedData()?.lockedSongs
    if (!currentLockedSongs) return

    const payload = buildLockedSongsBatchPayload(currentLockedSongs, nextLockedSongs)
    if (!payload.add && !payload.delete) return

    await updateMyLockedSongsBatch(payload)
    await importedData.refetch()
  }

  return (
    <main class="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4">
      <header>
        <div class="flex items-start justify-between gap-3">
          <div class="flex min-w-0 items-start gap-3">
            <span class="mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-surface-muted">
              <Percent class="h-5 w-5 text-action-primary" aria-hidden="true" />
            </span>
            <div class="min-w-0">
              <h1 class="text-xl font-semibold sm:text-2xl">{tool.title}</h1>
              <p class="mt-1 font-sans text-sm text-text-muted">{tool.description}</p>
            </div>
          </div>
          <Show when={ownUsername()}>
            <AppIconButton
              size="md"
              tone="surface"
              class="shrink-0"
              aria-label={OVER_POWER_CALCULATOR_COPY.lockedSongsSettingsLabel}
              title={OVER_POWER_CALCULATOR_COPY.lockedSongsSettingsLabel}
              disabled={lockedSongsButtonDisabled()}
              onClick={() => setLockedSongsDialogOpen(true)}
            >
              <LockKeyhole class="h-5 w-5" aria-hidden="true" />
            </AppIconButton>
          </Show>
        </div>
        <Show when={ownUsername()}>
          <CheckboxField
            class="mt-4"
            checked={excludeLockedSongs()}
            onChange={setExcludeLockedSongs}
            label={OVER_POWER_CALCULATOR_COPY.excludeLockedSongsLabel}
          />
        </Show>
      </header>
      <Show when={playerDataStatus.isPending || (importLoading() && ownUsername())}>
        <Loading />
      </Show>
      <Show when={importError() && ownUsername()}>
        <LoadError error={importError()} />
      </Show>

      {/* 楽曲データの再取得中や失敗後も編集中の下書きを保つため、計算可否ではなく取得済みデータの有無で表示する。 */}
      <Show when={songsResponse() && latestImportedData()}>
        {(data) => (
          <LockedSongsDialog
            open={lockedSongsDialogOpen()}
            songs={songsResponse()?.songs ?? []}
            records={data().record.standard}
            genres={data().genres}
            versions={data().versions}
            nameFolders={data().nameFolders}
            officialOverPower={data().player?.official_overpower ?? 0}
            officialOverPowerPercent={data().player?.official_overpower_percent ?? null}
            lockedSongs={data().lockedSongs}
            onOpenChange={setLockedSongsDialogOpen}
            onSaveLockedSongs={handleSaveLockedSongs}
          />
        )}
      </Show>

      <UnderlineTabs
        class={isImportedCalculationBlocked() ? 'hidden' : undefined}
        options={OVER_POWER_CALCULATOR_TABS}
        value={selectedTab()}
        onChange={setSelectedTab}
        listClass="gap-0 sm:gap-2"
        triggerClass="whitespace-nowrap px-2! text-sm! sm:px-3! data-selected:bg-transparent!"
      >
        <Show when={selectedTab() !== 'unplayed'}>
          <div class="mt-4">
            <OwnDataNotice status={noticeStatus()} />
          </div>
        </Show>
        <AppTabContent value="value" class={OVER_POWER_CALCULATOR_PANEL_CLASS}>
          <p class="mb-1 text-sm text-text-muted">{OVER_POWER_CALCULATOR_COPY.resultLabel}</p>
          <output
            aria-live="polite"
            class="block font-jost text-4xl font-bold tabular-nums text-action-primary"
          >
            {formatOverPowerPercent(currentPercent())}%
          </output>
          <div class="mt-5">
            <OverPowerRatio
              label={OVER_POWER_CALCULATOR_COPY.ratioLabel}
              left={
                <OverPowerField
                  id="over-power-current-value"
                  label={OVER_POWER_CALCULATOR_COPY.currentLabel}
                  value={currentValue()}
                  onChange={setCurrentValue}
                />
              }
              right={
                <OverPowerField
                  compact
                  id="over-power-max-value"
                  label={OVER_POWER_CALCULATOR_COPY.maxLabel}
                  value={maxValue()}
                  onChange={setMaxValue}
                />
              }
            />
          </div>
          <form
            class="mt-2 flex items-center gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              handleAddValue()
            }}
          >
            <CornerLeftUp class="h-6 w-6 shrink-0 text-text-subtle" aria-hidden="true" />
            <div class="flex min-w-0 flex-1">
              <TextField {...addValueInput.rootProps} class="min-w-0 flex-1">
                <TextField.Label class="sr-only">
                  {OVER_POWER_CALCULATOR_COPY.addValueLabel}
                </TextField.Label>
                <TextField.Input
                  id="over-power-add-value"
                  inputMode="decimal"
                  autocomplete="off"
                  class={`${INPUT_CLASS} rounded-r-none! border-r-0!`}
                  {...addValueInput.inputProps}
                />
              </TextField>
              <AppButton
                type="submit"
                variant="primary"
                class="min-h-12 shrink-0 rounded-l-none!"
                leftIcon={<Plus class="h-4 w-4" aria-hidden="true" />}
              >
                {OVER_POWER_CALCULATOR_COPY.addButtonLabel}
              </AppButton>
            </div>
          </form>
          <p class="mt-2 text-sm text-text-muted">
            {OVER_POWER_CALCULATOR_COPY.addValueDescription}
          </p>
        </AppTabContent>

        <AppTabContent value="percent" class={OVER_POWER_CALCULATOR_PANEL_CLASS}>
          <p class="mb-1 text-sm text-text-muted">{OVER_POWER_CALCULATOR_COPY.resultLabel}</p>
          <output
            aria-live="polite"
            class="block font-jost text-4xl font-bold tabular-nums text-action-primary"
          >
            {formatOverPowerValue(requiredValue())}
          </output>
          <div class="mt-1 flex flex-wrap items-start justify-between gap-2">
            <p class="text-lg font-bold text-action-primary">
              {OVER_POWER_CALCULATOR_COPY.differenceLabel}{' '}
              <output aria-live="polite" class="font-jost tabular-nums">
                {formatOverPowerValue(Math.max(targetDifference(), 0))}
              </output>
            </p>
            <div class="ml-auto mt-0 flex items-end gap-2">
              <Slash class="mb-2.5 h-4 w-4 shrink-0 text-text-subtle" aria-hidden="true" />
              <OverPowerField
                compact
                id="over-power-max-value-percent"
                label={OVER_POWER_CALCULATOR_COPY.maxLabel}
                value={maxValue()}
                onChange={setMaxValue}
              />
            </div>
          </div>
          <div class="mt-1 flex flex-wrap items-end gap-2">
            <div class="min-w-40 flex-1">
              <OverPowerField
                id="over-power-target-percent"
                label={OVER_POWER_CALCULATOR_COPY.targetPercentLabel}
                value={targetPercent()}
                max={CALCULATOR_PERCENT_MAX}
                decimalPlaces={CALCULATOR_PERCENT_DECIMALS}
                onChange={setTargetPercent}
              />
            </div>
            <div class="ml-auto flex shrink-0 justify-end gap-2">
              <For each={QUICK_TARGET_PERCENTS}>
                {(target) => (
                  <AppButton
                    variant="ghost"
                    class={`h-12 border ${getPossessionClassName(target.possession)} text-[var(--cs-color-possession-text)]! hover:brightness-95`}
                    size="sm"
                    onClick={() =>
                      setTargetPercent(
                        formatOverPowerInputValue(target.value, CALCULATOR_PERCENT_DECIMALS)
                      )
                    }
                  >
                    {target.label}
                  </AppButton>
                )}
              </For>
            </div>
          </div>
          <section class="mt-6 border-t border-border pt-5">
            <div class="mb-4 flex items-center gap-2">
              <h2 class="text-base font-semibold">
                {OVER_POWER_CALCULATOR_COPY.requiredChartCountTitle}
              </h2>
            </div>
            <p class="mb-4 text-sm text-text-muted">
              {OVER_POWER_CALCULATOR_COPY.requiredChartCountDescription}
            </p>
            <div class="mt-4 flex items-end gap-2">
              <ScoreField
                id="over-power-current-chart-score"
                label={OVER_POWER_CALCULATOR_COPY.currentScoreLabel}
                value={currentChartScore()}
                inputClass={INPUT_CLASS}
                onChange={setCurrentChartScore}
              />
              <ArrowRight class="mb-3 h-6 w-6 shrink-0 text-text-subtle" aria-hidden="true" />
              <ScoreField
                id="over-power-target-chart-score"
                label={OVER_POWER_CALCULATOR_COPY.targetScoreLabel}
                value={targetChartScore()}
                inputClass={INPUT_CLASS}
                onChange={setTargetChartScore}
              />
            </div>
            <Show
              when={songCount() !== undefined}
              fallback={
                <div class="mt-4">
                  <Show when={calculationSongsError()} fallback={<Loading />}>
                    <LoadError error={calculationSongsError()} />
                  </Show>
                </div>
              }
            >
              <div class="mt-4 overflow-x-auto">
                <table class="w-full text-sm">
                  <thead class="border-b border-border text-text-muted">
                    <tr>
                      <th scope="col" class="px-2 py-2 text-left font-medium">
                        {OVER_POWER_CALCULATOR_COPY.lampLabel}
                      </th>
                      <th scope="col" class="px-2 py-2 text-right font-medium">
                        {OVER_POWER_CALCULATOR_COPY.requiredCountLabel}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <For each={requiredChartCounts()}>
                      {(cell) => (
                        <tr class="border-b border-border last:border-0">
                          <th scope="row" class="px-2 py-3 text-left font-medium">
                            {cell.label}
                          </th>
                          <td class="px-2 py-3 text-right font-jost tabular-nums">
                            {cell.result.label}
                          </td>
                        </tr>
                      )}
                    </For>
                  </tbody>
                </table>
              </div>
              <Show when={hasExcessiveChartCount()}>
                <p
                  role="status"
                  class="mt-3 rounded-md border border-warning-border bg-warning-bg px-3 py-2 text-sm text-warning"
                >
                  {OVER_POWER_CALCULATOR_COPY.excessiveCountWarning}
                </p>
              </Show>
            </Show>
            <p class="mt-3 font-sans text-xs text-text-muted">
              {OVER_POWER_CALCULATOR_COPY.requiredChartCountNote}
            </p>
          </section>
        </AppTabContent>

        <AppTabContent value="unplayed" class={OVER_POWER_CALCULATOR_PANEL_CLASS}>
          <Show
            when={ownUsername()}
            fallback={
              <Show when={!playerDataStatus.isPending} fallback={<Loading />}>
                <OwnDataNotice status={noticeStatus()} />
              </Show>
            }
          >
            <p class="mb-1 text-sm text-text-muted">{OVER_POWER_CALCULATOR_COPY.resultLabel}</p>
            <output class="block font-jost text-4xl font-bold tabular-nums text-action-primary">
              {formatOverPowerPercent(unplayedCalculation().percent)}%
            </output>
            <p class="mt-0 font-jost text-sm tabular-nums text-text-muted">
              {formatOverPowerValue(unplayedCalculation().current)} /{' '}
              {formatOverPowerValue(unplayedCalculation().max)}
            </p>
            <RadioGroup
              name="unplayed-over-power-mode"
              value={unplayedFillMode()}
              onChange={(value) => setUnplayedFillMode(value as UnplayedOverPowerFillMode)}
              class="mt-5 space-y-2"
            >
              <RadioGroup.Label class="block text-sm font-medium text-text-muted">
                {OVER_POWER_CALCULATOR_COPY.unplayedModeLabel(unplayedSongCount())}
              </RadioGroup.Label>
              <div class="grid gap-2">
                <For each={UNPLAYED_FILL_OPTIONS}>
                  {(option) => (
                    <SelectableCardItem
                      value={option.value}
                      title={
                        <>
                          {option.label}
                          <Show when={option.value === 'targetConstAverage'}>
                            <sup class="ml-0.5 text-xs text-text-muted">
                              {OVER_POWER_CALCULATOR_COPY.constAverageNoteMarker}
                            </sup>
                          </Show>
                        </>
                      }
                      ariaLabel={option.label}
                      density="compact"
                      titleClass="font-normal!"
                      class="flex-wrap"
                      footer={
                        option.value === 'manual' && unplayedFillMode() === 'manual' ? (
                          <ScoreField
                            id="unplayed-over-power-manual-score"
                            label={OVER_POWER_CALCULATOR_COPY.manualScoreLabel}
                            labelVariant="srOnly"
                            value={manualFillScore()}
                            inputClass={INPUT_CLASS}
                            onChange={setManualFillScore}
                          />
                        ) : undefined
                      }
                    >
                      <Show when={option.value === 'playedAverage'}>
                        <span class="font-jost text-xs tabular-nums text-text-muted">
                          {playedAverageScoreLabel()}
                        </span>
                      </Show>
                    </SelectableCardItem>
                  )}
                </For>
              </div>
            </RadioGroup>
            <p class="mt-3 font-sans text-xs text-text-muted">
              {OVER_POWER_CALCULATOR_COPY.constAverageNoteMarker}
              {OVER_POWER_CALCULATOR_COPY.constAverageNote}
            </p>
          </Show>
        </AppTabContent>
      </UnderlineTabs>
    </main>
  )
}

export default OverPowerCalculatorPage

import { Button } from '@kobalte/core/button'
import { Popover } from '@kobalte/core/popover'
import { Tooltip } from '@kobalte/core/tooltip'
import { A } from '@solidjs/router'
import { createQuery } from '@tanstack/solid-query'
import ChartColumnIncreasing from 'lucide-solid/icons/chart-column-increasing'
import Settings from 'lucide-solid/icons/settings'
import {
  type Component,
  createEffect,
  createMemo,
  createSignal,
  For,
  type JSX,
  onCleanup,
  onMount,
  Show,
} from 'solid-js'
import { fetchUserRatingRank } from '../../../api/users'
import { HONOR_TYPE_CLASS_NAMES } from '../../../constants/honors'
import { getPossessionClassName } from '../../../constants/possession'
import { isFeatureEnabled } from '../../../lib/featureFlags'
import { authSession } from '../../../stores/authSession'
import {
  profileLevelVisible,
  profileRankTotalVisible,
  profileRankVisible,
} from '../../../stores/profileDisplayPreferences'
import { useSongsData } from '../../../stores/songsData'
import type {
  HonorDTO,
  PlayerDTO,
  PlayerRecordDTO,
  PossessionName,
  UserRatingDTO,
} from '../../../types/api'
import { formatOverPowerPercent, formatOverPowerValue } from '../../../utils/overPowerFormat'
import { formatPlayerLevelLabel } from '../../../utils/playerLevel'
import { normalizePossessionName } from '../../../utils/possession'
import { getRankingOrdinalSuffix } from '../../../utils/rankingPosition'
import { formatNullablePlayerRating } from '../../../utils/ratingFormat'
import { buildTheoreticalOverPowerTargetDifficultyBySongId } from '../../../utils/theoreticalOverPowerTarget'
import {
  hasUnknownChartConstants,
  hasUnknownOverPowerChartConstants,
  hasUnknownOverPowerPercentChartConstants,
} from '../../../utils/unknownChartConstant'
import { getAppButtonClass } from '../AppButton'
import { ClassEmblem } from './ClassEmblem'
import { ProfileDisplaySettings } from './ProfileDisplaySettings'
import {
  PROFILE_DISPLAY_SETTINGS_COPY,
  USER_NAMEPLATE_HIDDEN_LEVEL_LABEL,
  USER_NAMEPLATE_HISTORY_LINK_LABEL,
  USER_NAMEPLATE_METRIC_LABELS,
  USER_NAMEPLATE_UNKNOWN_CONST_HINT,
  USER_NAMEPLATE_UNKNOWN_CONST_MARKER,
  USER_NAMEPLATE_WIDTH_CLASS,
} from './UserNameplate.constants'

const HONOR_ROTATION_INTERVAL_MS = 4000
const SCROLL_AMOUNT_CSS_VARIABLE = '--honor-title-scroll-amount'
const SCROLL_DURATION_CSS_VARIABLE = '--honor-title-scroll-duration'
const VISIBLE_HONOR_LIMIT = 3

type Props = {
  /** カード配置先に合わせた幅。省略時はマイページの既定幅 */
  widthClass?: string
  /** カード下部に表示する操作導線。区切り線と余白は呼び出し側で付与する */
  footer?: JSX.Element
  playerInfo: PlayerDTO
  honors: HonorDTO[]
  rating: UserRatingDTO
  /** 計算レートと計算OVER POWERの順位を取得する公開ユーザー名。プレビューでは省略する。 */
  ratingRankUsername?: string
  /** RATING・OVER POWER・OP%履歴ページへのリンク先。省略時は履歴ボタンを表示しない */
  historyHref?: string
  /** 表示設定を開くボタンを表示するか。省略時は表示しない */
  showDisplaySettings?: boolean
  /** 通常譜面レコード。未取得時はOVER POWER値・達成率の定数未判明判定を行わない */
  records?: readonly PlayerRecordDTO[]
  /** マスタ解決を省略して適用するポゼッション名。確認画面向け */
  possessionName?: PossessionName
}

type HonorTitleProps = {
  honor: HonorDTO
  isRotating?: boolean
}

type UnknownConstMetricValueProps = {
  /** 表示する指標文字列 */
  value: string
  /** 定数未判明の譜面を含むか */
  unknown: boolean
}

/**
 * 定数未判明の譜面を含む指標値を薄く表示し、ホバーまたはタップで理由を示す。
 *
 * @param props - 表示する指標文字列と未判明状態。
 * @returns 通常時は数値、未判明時はヒント付きの数値。
 */
const UnknownConstMetricValue: Component<UnknownConstMetricValueProps> = (props) => {
  const [isHintOpen, setIsHintOpen] = createSignal(false)
  let ignoreCloseOnClick = false

  return (
    <Show when={props.unknown} fallback={props.value}>
      <Tooltip
        open={isHintOpen()}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && ignoreCloseOnClick) {
            ignoreCloseOnClick = false
            return
          }
          setIsHintOpen(nextOpen)
        }}
        placement="top"
        gutter={4}
        openDelay={400}
      >
        <Tooltip.Trigger
          type="button"
          class="relative inline-block cursor-help rounded-sm p-0 align-baseline leading-none text-inherit opacity-70 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          aria-label={`${props.value}。${USER_NAMEPLATE_UNKNOWN_CONST_HINT}`}
          onClick={() => {
            ignoreCloseOnClick = true
            setIsHintOpen((current) => !current)
            queueMicrotask(() => {
              ignoreCloseOnClick = false
            })
          }}
        >
          {props.value}
          <sup class="font-sans text-[0.55em] leading-none" aria-hidden="true">
            {USER_NAMEPLATE_UNKNOWN_CONST_MARKER}
          </sup>
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content class="z-60 rounded-md border border-border-strong bg-surface-raised px-2 py-1 font-sans text-xs text-text shadow-lg">
            {USER_NAMEPLATE_UNKNOWN_CONST_HINT}
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip>
    </Show>
  )
}

/**
 * プレイヤー名札に表示する称号一覧を最大表示件数へ絞り込む。
 *
 * @param honors - APIから取得した称号一覧。
 * @returns ローテーション表示対象の称号一覧。
 */
const getVisibleHonors = (honors: HonorDTO[]): HonorDTO[] => {
  return honors.slice(0, VISIBLE_HONOR_LIMIT)
}

/**
 * 称号配列の範囲内に収まる表示インデックスへ正規化する。
 *
 * @param index - 正規化前の表示インデックス。
 * @param length - 称号配列の件数。
 * @returns 有効な表示インデックス。称号がない場合は 0。
 */
const normalizeHonorIndex = (index: number, length: number): number => {
  return length === 0 ? 0 : index % length
}

/**
 * 要素の表示幅に対する横方向のはみ出し割合を計算する。
 *
 * @param element - 横スクロール量を測定する称号テキスト要素。
 * @returns CSS translateX に渡すための負のパーセント値。はみ出しがない場合は `null`。
 */
const calculateOverflowTranslatePercent = (element: HTMLElement): string | null => {
  if (element.clientWidth === 0 || element.scrollWidth <= element.clientWidth) return null

  const overflowPercentage =
    ((element.scrollWidth - element.clientWidth) / element.clientWidth) * 100

  return `-${overflowPercentage}%`
}

/**
 * APIの称号種別を称号背景のCSSクラス名へ変換する。
 */
const honorTypeClassNames: Record<HonorDTO['type_name'], string> = HONOR_TYPE_CLASS_NAMES

/**
 * 称号種別に応じた装飾を付けて称号名を表示する。
 *
 * @param props - 表示対象の称号とローテーションアニメーションの有無。
 * @returns 称号表示の JSX 要素。
 */
export const HonorTitle: Component<HonorTitleProps> = (props) => {
  const [shouldScroll, setShouldScroll] = createSignal(false)
  let titleTextRef: HTMLSpanElement | undefined

  /**
   * 称号テキストが表示幅を超える場合だけ横スクロール用のCSS変数を更新する。
   *
   * @returns なし。
   */
  const updateScrollAnimation = (): void => {
    if (!titleTextRef) return

    const scrollAmount = calculateOverflowTranslatePercent(titleTextRef)

    if (!scrollAmount) {
      titleTextRef.style.removeProperty(SCROLL_AMOUNT_CSS_VARIABLE)
      titleTextRef.style.removeProperty(SCROLL_DURATION_CSS_VARIABLE)
      setShouldScroll(false)
      return
    }

    titleTextRef.style.setProperty(SCROLL_AMOUNT_CSS_VARIABLE, scrollAmount)
    titleTextRef.style.setProperty(SCROLL_DURATION_CSS_VARIABLE, `${HONOR_ROTATION_INTERVAL_MS}ms`)
    setShouldScroll(true)
  }

  // DOM上の実寸が必要なため、マウント後に称号テキストのはみ出し量を測定する。
  onMount(updateScrollAnimation)

  return (
    <span
      class={`user-honor-title${props.isRotating ? ' user-honor-title--rotating' : ''} ${
        honorTypeClassNames[props.honor.type_name]
      }`}
      data-honor-type={props.honor.type_name}
    >
      <span
        ref={titleTextRef}
        class={`user-honor-title__text${shouldScroll() ? ' user-honor-title__text--scrolling' : ''}${
          props.isRotating ? ' user-honor-title__text--rotating' : ''
        }`}
      >
        {props.honor.name}
      </span>
    </span>
  )
}

/**
 * 副指標が折り返す場合に、順位を主指標の横へ移す。
 * @param rank - 表示する順位。
 * @param elements - 描画後の指標行、主指標、副指標。
 * @returns 順位を主指標の横へ表示するかを示すアクセサー。
 */
const useRankBesideValue = (
  rank: () => number | null,
  elements: () => readonly [HTMLElement, HTMLElement, HTMLElement]
) => {
  const [besideValue, setBesideValue] = createSignal(false)

  createEffect(() => {
    if (!rank() || typeof ResizeObserver === 'undefined') return

    const [metrics, value, secondary] = elements()
    const updatePlacement = () => {
      // 順位を含めて測ると、順位を移動するたびに折り返しの判定が変わる。
      const gap = Number.parseFloat(getComputedStyle(metrics).columnGap)
      const width =
        value.getBoundingClientRect().width + gap + secondary.getBoundingClientRect().width
      setBesideValue(width > metrics.getBoundingClientRect().width)
    }

    let frameID = 0
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frameID)
      frameID = requestAnimationFrame(updatePlacement)
    })
    for (const element of [metrics, value, secondary]) observer.observe(element)
    updatePlacement()
    onCleanup(() => {
      observer.disconnect()
      cancelAnimationFrame(frameID)
    })
  })

  return besideValue
}

/**
 * 指標の区切りに使うスラッシュを表示する。
 * Jostのスラッシュはベースラインより下へ伸びるため、数字と上下の中心が揃うよう持ち上げる。
 * @returns 前後に空白を含むスラッシュ。
 */
const MetricSlash: Component = () => <span class="relative -top-[0.075em]">{' / '}</span>

type MetricRankProps = {
  label: string
  rank: number
  /** 順位の母数。省略時は順位だけを表示する。 */
  total?: number
  besideValue: boolean
}

/**
 * 計算指標の順位を英語ラベルと序数で表示し、母数があれば小さく添える。
 * @param props - 指標のラベルと順位、母数、主指標の横へ表示するかどうか。
 * @returns 指標欄に配置する順位。
 */
const MetricRank: Component<MetricRankProps> = (props) => (
  <span
    class="font-jost text-sm leading-none"
    classList={{ 'order-first': props.besideValue, 'basis-full': !props.besideValue }}
    lang="en"
  >
    <span class="text-xs font-medium">{props.label}:</span>{' '}
    <span class="font-semibold">
      {props.rank.toLocaleString('en-US')}
      <span class="text-xs font-medium">{getRankingOrdinalSuffix(props.rank)}</span>
    </span>
    <Show when={props.total}>
      {(total) => (
        <span class="user-nameplate-metric-secondary text-xs font-medium">
          <MetricSlash />
          {total().toLocaleString('en-US')}
        </span>
      )}
    </Show>
  </span>
)

/**
 * ユーザーの称号、レベル、指標とRATING・OVER POWER・OP%履歴への導線を表示する。
 * カード背景色はポゼッションに応じて切り替える。
 *
 * @param props - プレイヤー情報、称号、指標、履歴リンク、表示設定の有無、配置幅と下部の操作導線。
 * @returns プロフィールカードの JSX 要素。
 */
export const UserNameplate: Component<Props> = (props) => {
  const { songsResponse, ensureSongsLoaded } = useSongsData()

  createEffect(() => {
    if (props.records) ensureSongsLoaded()
  })
  /** 明示指定、またはプレイヤー情報のポゼッション名 */
  const possessionName = createMemo(
    () => props.possessionName ?? normalizePossessionName(props.playerInfo.possession)
  )
  const ratingRankQuery = createQuery(() => {
    const username = props.ratingRankUsername ?? ''
    const viewer = authSession.user?.username ?? null
    const status = authSession.status
    return {
      queryKey: ['user-rating-rank', username, status, viewer],
      queryFn: ({ signal }) => fetchUserRatingRank(username, signal),
      enabled: username !== '' && status !== 'unknown' && profileRankVisible(),
      gcTime: 0,
    }
  })
  const ratingRank = createMemo(() =>
    profileRankVisible() && ratingRankQuery.isSuccess ? ratingRankQuery.data.rating_rank : null
  )
  const overPowerRank = createMemo(() =>
    profileRankVisible() && ratingRankQuery.isSuccess
      ? (ratingRankQuery.data.overpower_rank ?? null)
      : null
  )
  /** 順位の母数にする全ユーザー数。非表示の設定、無効な環境、旧APIでは undefined */
  const rankTotalUsers = createMemo(() =>
    isFeatureEnabled('rank_total_users') && profileRankTotalVisible() && ratingRankQuery.isSuccess
      ? ratingRankQuery.data.total_users
      : undefined
  )
  let ratingMetrics!: HTMLElement
  let ratingValue!: HTMLElement
  let ratingAverages!: HTMLSpanElement
  let overPowerMetrics!: HTMLElement
  let overPowerValue!: HTMLElement
  let overPowerPercent!: HTMLSpanElement
  const ratingRankBesideValue = useRankBesideValue(ratingRank, () => [
    ratingMetrics,
    ratingValue,
    ratingAverages,
  ])
  const overPowerRankBesideValue = useRankBesideValue(overPowerRank, () => [
    overPowerMetrics,
    overPowerValue,
    overPowerPercent,
  ])

  const playerRatingText = createMemo(() => formatNullablePlayerRating(props.rating.rating))
  const bestRatingText = createMemo(() => formatNullablePlayerRating(props.rating.best_average))
  const newRatingText = createMemo(() => formatNullablePlayerRating(props.rating.new_average))
  const bestHasUnknownChartConstants = createMemo(() => hasUnknownChartConstants(props.rating.best))
  const newHasUnknownChartConstants = createMemo(() => hasUnknownChartConstants(props.rating.new))
  const ratingHasUnknownChartConstants = createMemo(
    () => bestHasUnknownChartConstants() || newHasUnknownChartConstants()
  )
  /** 現在OVER POWER集計対象に定数未判明の譜面が含まれるか */
  const overPowerHasUnknownChartConstants = createMemo(() =>
    hasUnknownOverPowerChartConstants(props.records ?? [])
  )
  /** 曲IDごとの理論値OVER POWER対象難易度 */
  const theoreticalTargetDifficultyBySongId = createMemo(() =>
    buildTheoreticalOverPowerTargetDifficultyBySongId(songsResponse()?.songs ?? [])
  )
  /** 理論値OVER POWER対象譜面に定数未判明が含まれるか */
  const overPowerPercentHasUnknownChartConstants = createMemo(() => {
    const records = props.records
    if (!records || !songsResponse()) return false
    return hasUnknownOverPowerPercentChartConstants(records, theoreticalTargetDifficultyBySongId())
  })
  /** OVER POWER値の表示文字列。未設定時は undefined */
  const overPowerValueText = createMemo(() =>
    props.playerInfo.overpower_value == null
      ? undefined
      : formatOverPowerValue(props.playerInfo.overpower_value)
  )
  /** OVER POWER達成率の表示文字列。未設定時は undefined */
  const overPowerPercentText = createMemo(() =>
    props.playerInfo.overpower_percent == null
      ? undefined
      : formatOverPowerPercent(props.playerInfo.overpower_percent)
  )
  const [activeHonorIndex, setActiveHonorIndex] = createSignal(0)
  const [isHonorListExpanded, setIsHonorListExpanded] = createSignal(false)
  const visibleHonors = createMemo(() => getVisibleHonors(props.honors))
  const hasMultipleVisibleHonors = createMemo(() => visibleHonors().length > 1)
  const activeHonor = createMemo(() => {
    const honors = visibleHonors()

    return honors[normalizeHonorIndex(activeHonorIndex(), honors.length)]
  })

  /**
   * 複数称号の表示モードをローテーションと縦並びで切り替える。
   *
   * @returns なし。
   */
  const toggleHonorDisplay = (): void => {
    setIsHonorListExpanded((current) => !current)
  }

  // 称号一覧や展開状態に応じて、表示中の称号インデックスと自動切り替えを同期する。
  createEffect(() => {
    const honorsLength = visibleHonors().length

    setActiveHonorIndex((current) => normalizeHonorIndex(current, honorsLength))

    if (honorsLength <= 1 || isHonorListExpanded()) return

    const intervalId = window.setInterval(() => {
      setActiveHonorIndex((current) => normalizeHonorIndex(current + 1, visibleHonors().length))
    }, HONOR_ROTATION_INTERVAL_MS)

    onCleanup(() => window.clearInterval(intervalId))
  })

  return (
    <div
      class={`user-nameplate relative mb-2 rounded-md px-3 py-3 shadow-sm ${props.widthClass ?? USER_NAMEPLATE_WIDTH_CLASS} ${getPossessionClassName(
        possessionName()
      )}`}
      data-possession={possessionName()}
    >
      <Show when={visibleHonors().length > 0}>
        <Show
          when={hasMultipleVisibleHonors()}
          fallback={
            <Show when={activeHonor()} keyed>
              {(honor) => <HonorTitle honor={honor} />}
            </Show>
          }
        >
          <Button
            type="button"
            class="user-honor-toggle"
            aria-expanded={isHonorListExpanded()}
            aria-label={
              isHonorListExpanded() ? '称号をローテーション表示に戻す' : '称号を縦に表示する'
            }
            onClick={toggleHonorDisplay}
          >
            <Show
              when={isHonorListExpanded()}
              fallback={
                <Show when={activeHonor()} keyed>
                  {(honor) => <HonorTitle honor={honor} isRotating />}
                </Show>
              }
            >
              <span class="user-honor-list">
                <For each={visibleHonors()}>{(honor) => <HonorTitle honor={honor} />}</For>
              </span>
            </Show>
          </Button>
        </Show>
      </Show>
      <div class="mb-2 flex flex-row items-end justify-between gap-2">
        <p>
          {profileLevelVisible()
            ? formatPlayerLevelLabel(props.playerInfo.level)
            : USER_NAMEPLATE_HIDDEN_LEVEL_LABEL}
        </p>
        <h1 class="min-w-0 flex-1 wrap-break-word text-center font-sans text-xl font-medium">
          {props.playerInfo.name}
        </h1>
        <ClassEmblem
          emblem={props.playerInfo.class_emblem}
          base={props.playerInfo.class_emblem_base}
        />
      </div>
      <hr class="mb-2 border-t" />
      <dl class="space-y-2">
        <div>
          <dt class="text-sm font-medium leading-tight">{USER_NAMEPLATE_METRIC_LABELS.rating}</dt>
          <dd ref={ratingMetrics} class="flex flex-wrap items-baseline gap-x-2 leading-none">
            <strong
              ref={ratingValue}
              class="order-first font-jost text-2xl/none font-semibold tracking-tight"
            >
              <UnknownConstMetricValue
                value={playerRatingText()}
                unknown={ratingHasUnknownChartConstants()}
              />
            </strong>
            <span
              ref={ratingAverages}
              class="user-nameplate-metric-secondary font-jost text-base/none font-semibold"
            >
              {USER_NAMEPLATE_METRIC_LABELS.best}{' '}
              <UnknownConstMetricValue
                value={bestRatingText()}
                unknown={bestHasUnknownChartConstants()}
              />
              <MetricSlash />
              {USER_NAMEPLATE_METRIC_LABELS.new}{' '}
              <UnknownConstMetricValue
                value={newRatingText()}
                unknown={newHasUnknownChartConstants()}
              />
            </span>
            <Show when={ratingRank()}>
              {(rank) => (
                <MetricRank
                  label={USER_NAMEPLATE_METRIC_LABELS.ratingRank}
                  rank={rank()}
                  total={rankTotalUsers()}
                  besideValue={ratingRankBesideValue()}
                />
              )}
            </Show>
          </dd>
        </div>
        <div>
          <dt class="text-sm font-medium leading-tight">
            {USER_NAMEPLATE_METRIC_LABELS.overPower}
          </dt>
          <dd ref={overPowerMetrics} class="flex flex-wrap items-baseline gap-x-2 leading-none">
            <strong
              ref={overPowerValue}
              class="order-first font-jost text-2xl/none font-semibold tracking-tight"
            >
              <Show when={overPowerValueText() !== undefined}>
                <UnknownConstMetricValue
                  value={overPowerValueText() ?? ''}
                  unknown={overPowerHasUnknownChartConstants()}
                />
              </Show>
            </strong>
            <span
              ref={overPowerPercent}
              class="user-nameplate-metric-secondary font-jost text-base/none font-semibold"
            >
              <Show when={overPowerPercentText() !== undefined} fallback="%">
                <UnknownConstMetricValue
                  value={`${overPowerPercentText() ?? ''}%`}
                  unknown={overPowerPercentHasUnknownChartConstants()}
                />
              </Show>
            </span>
            <Show when={overPowerRank()}>
              {(rank) => (
                <MetricRank
                  label={USER_NAMEPLATE_METRIC_LABELS.overPowerRank}
                  rank={rank()}
                  total={rankTotalUsers()}
                  besideValue={overPowerRankBesideValue()}
                />
              )}
            </Show>
          </dd>
        </div>
      </dl>
      <Show when={props.showDisplaySettings || props.historyHref}>
        <div class="mt-2 flex flex-wrap justify-end gap-2">
          <Show when={props.showDisplaySettings}>
            <Popover placement="bottom-end" gutter={6}>
              <Popover.Trigger
                type="button"
                class={getAppButtonClass({
                  variant: 'surface',
                  size: 'xs',
                  shape: 'pill',
                })}
                aria-label={PROFILE_DISPLAY_SETTINGS_COPY.triggerLabel}
                title={PROFILE_DISPLAY_SETTINGS_COPY.triggerLabel}
              >
                <Settings class="h-4 w-4" aria-hidden="true" />
                <span>{PROFILE_DISPLAY_SETTINGS_COPY.triggerText}</span>
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Content class="z-60 rounded-md border border-border-strong bg-surface-raised p-3 font-sans text-text shadow-lg focus:outline-none">
                  <Popover.Title class="sr-only">
                    {PROFILE_DISPLAY_SETTINGS_COPY.triggerLabel}
                  </Popover.Title>
                  <ProfileDisplaySettings />
                </Popover.Content>
              </Popover.Portal>
            </Popover>
          </Show>
          <Show when={props.historyHref}>
            {(href) => (
              <A
                href={href()}
                class={getAppButtonClass({
                  variant: 'surface',
                  size: 'xs',
                  shape: 'pill',
                })}
              >
                <ChartColumnIncreasing class="h-4 w-4" aria-hidden="true" />
                <span>{USER_NAMEPLATE_HISTORY_LINK_LABEL}</span>
              </A>
            )}
          </Show>
        </div>
      </Show>
      {props.footer}
    </div>
  )
}

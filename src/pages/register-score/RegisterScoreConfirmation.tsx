import ShieldExclamationPoint from 'lucide-solid/icons/shield-exclamation-point'
import { createSignal, For, Show } from 'solid-js'
import { AppButton } from '../../components/common/AppButton'
import { CheckboxField } from '../../components/common/CheckboxField'
import { ClassEmblem } from '../../components/common/profile/ClassEmblem'
import { HonorTitle } from '../../components/common/profile/UserNameplate'
import {
  USER_NAMEPLATE_METRIC_LABELS,
  USER_NAMEPLATE_WIDTH_CLASS,
} from '../../components/common/profile/UserNameplate.constants'
import { getPossessionClassName } from '../../constants/possession'
import type { HonorDTO, PossessionName } from '../../types/api'
import { formatTruncatedFixed } from '../../utils/numberFormat'
import {
  REGISTER_SCORE_CONFIRMATION_COPY,
  REGISTER_SCORE_OFFICIAL_METRIC_DECIMAL_PLACES,
} from './constants'

/** 確認画面に表示する、一時保存データに含まれる公式プロフィール。 */
export type RegisterScoreConfirmationProfile = {
  /** プレイヤー名 */
  name: string
  /** プレイヤーレベル */
  level: number
  /** 公式RATING。取得できなかった場合は null */
  rating: number | null
  /** 公式OVER POWER。取得できなかった場合は null */
  overpower_value: number | null
  /** 公式OP%。取得できなかった場合は null */
  overpower_percent: number | null
  /** クラスエンブレムのマスタ名。未設定・解決不能時は null */
  class_emblem: string | null
  /** クラスエンブレムベースのマスタ名。未設定・解決不能時は null */
  class_emblem_base: string | null
  /** ポゼッション名 */
  possession: PossessionName
  /** チーム名。未所属の場合は null */
  team_name: string | null
  /** 称号（スロット順） */
  honors: HonorDTO[]
  /** 最終プレイ日時（CHUNITHM-NETの表記のまま）。取得できなかった場合は null */
  last_played: string | null
}

const METRIC_VALUE_CLASS = 'font-jost text-2xl/none font-semibold tracking-tight'
const METRIC_SECONDARY_CLASS =
  'user-nameplate-metric-secondary font-jost text-base/none font-semibold'

/**
 * 公式の指標値を CHUNITHM-NET と同じ小数点以下2桁で表示する。
 *
 * @param value - 公式の指標値。取得できなかった場合は null。
 * @returns 表示文字列。取得できなかった場合は未取得を示す文字列。
 */
const formatOfficialMetric = (value: number | null): string =>
  value === null
    ? REGISTER_SCORE_CONFIRMATION_COPY.noData
    : formatTruncatedFixed(value, REGISTER_SCORE_OFFICIAL_METRIC_DECIMAL_PLACES)

/**
 * CHUNITHM-NET から取得した公式プロフィールを、プロフィールカードと同じ見た目で表示する。
 * 計算値ではなく公式値だけを並べ、本人が自分のデータか見分けられるようにする。
 *
 * @param props - 表示する公式プロフィール。
 * @returns 公式プロフィールのカード。
 */
const OfficialProfileCard = (props: { profile: RegisterScoreConfirmationProfile }) => (
  <div
    class={`user-nameplate relative rounded-md px-3 py-3 shadow-sm ${USER_NAMEPLATE_WIDTH_CLASS} ${getPossessionClassName(
      props.profile.possession
    )}`}
    data-possession={props.profile.possession}
  >
    <Show when={props.profile.honors.length > 0}>
      <span class="user-honor-list">
        <For each={props.profile.honors}>{(honor) => <HonorTitle honor={honor} />}</For>
      </span>
    </Show>
    <div class="mb-2 flex flex-row items-end justify-between gap-2">
      <p>Lv. {props.profile.level}</p>
      <p class="min-w-0 flex-1 wrap-break-word text-center font-sans text-xl font-medium">
        {props.profile.name}
      </p>
      <ClassEmblem emblem={props.profile.class_emblem} base={props.profile.class_emblem_base} />
    </div>
    <hr class="mb-2 border-t" />
    <dl class="space-y-2">
      <div>
        <dt class="text-sm font-medium leading-tight">{USER_NAMEPLATE_METRIC_LABELS.rating}</dt>
        <dd class="leading-none">
          <strong class={METRIC_VALUE_CLASS}>{formatOfficialMetric(props.profile.rating)}</strong>
        </dd>
      </div>
      <div>
        <dt class="text-sm font-medium leading-tight">{USER_NAMEPLATE_METRIC_LABELS.overPower}</dt>
        <dd class="flex flex-wrap items-baseline gap-x-2 leading-none">
          <strong class={METRIC_VALUE_CLASS}>
            {formatOfficialMetric(props.profile.overpower_value)}
          </strong>
          <span class={METRIC_SECONDARY_CLASS}>
            {formatOfficialMetric(props.profile.overpower_percent)}%
          </span>
        </dd>
      </div>
    </dl>
    <Show when={props.profile.team_name || props.profile.last_played}>
      <dl class="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 border-t border-current/20 pt-2 text-sm">
        <Show when={props.profile.team_name}>
          {(teamName) => (
            <>
              <dt class="font-medium">{REGISTER_SCORE_CONFIRMATION_COPY.teamLabel}</dt>
              <dd class="min-w-0 truncate font-sans">{teamName()}</dd>
            </>
          )}
        </Show>
        <Show when={props.profile.last_played}>
          {(lastPlayed) => (
            <>
              <dt class="font-medium">{REGISTER_SCORE_CONFIRMATION_COPY.lastPlayedLabel}</dt>
              <dd class="font-jost tabular-nums">{lastPlayed()}</dd>
            </>
          )}
        </Show>
      </dl>
    </Show>
  </div>
)

/**
 * 一時保存データの確定前に、公式プロフィールを見せて本人のデータか確かめる。
 * 第三者が用意した登録用URLを開かされても、本人が確認項目をすべて満たして操作しない限り登録されないようにする。
 *
 * @param props - 表示する公式プロフィールと操作。
 * @returns 登録内容の確認画面。
 */
export const RegisterScoreConfirmation = (props: {
  profile: RegisterScoreConfirmationProfile
  submitting: boolean
  onConfirm: () => void
  onCancel: () => void
}) => {
  const checklist = REGISTER_SCORE_CONFIRMATION_COPY.checklist
  /** 確認項目ごとのチェック状態 */
  const [checkedItems, setCheckedItems] = createSignal<readonly boolean[]>(
    checklist.map(() => false)
  )
  /** すべての確認項目にチェックが入っているか */
  const allChecked = () => checkedItems().every(Boolean)

  return (
    <section class="flex flex-col gap-4 py-2">
      <div class={`flex flex-col gap-2 ${USER_NAMEPLATE_WIDTH_CLASS}`}>
        <h2 class="flex items-center justify-center gap-2 text-xl font-bold">
          <ShieldExclamationPoint class="h-6 w-6 shrink-0 text-warning" aria-hidden="true" />
          {REGISTER_SCORE_CONFIRMATION_COPY.heading}
        </h2>
        <p class="text-sm">
          {REGISTER_SCORE_CONFIRMATION_COPY.description}
          <strong class="font-bold text-danger">
            {REGISTER_SCORE_CONFIRMATION_COPY.descriptionWarning}
          </strong>
        </p>
      </div>
      <OfficialProfileCard profile={props.profile} />
      <fieldset class={`flex flex-col gap-2 ${USER_NAMEPLATE_WIDTH_CLASS}`}>
        <legend class="mb-2 text-sm font-bold">
          {REGISTER_SCORE_CONFIRMATION_COPY.checklistTitle}
        </legend>
        <For each={checklist}>
          {(item, index) => (
            <CheckboxField
              checked={checkedItems()[index()]}
              label={item}
              disabled={props.submitting}
              onChange={(checked) =>
                setCheckedItems((current) =>
                  current.map((value, itemIndex) => (itemIndex === index() ? checked : value))
                )
              }
            />
          )}
        </For>
      </fieldset>
      <div class={`flex flex-col-reverse gap-2 sm:flex-row ${USER_NAMEPLATE_WIDTH_CLASS}`}>
        <AppButton
          variant="surface"
          class="sm:flex-1"
          disabled={props.submitting}
          onClick={() => props.onCancel()}
        >
          {REGISTER_SCORE_CONFIRMATION_COPY.cancel}
        </AppButton>
        <AppButton
          variant="primary"
          class="sm:flex-1"
          disabled={props.submitting || !allChecked()}
          onClick={() => props.onConfirm()}
        >
          {props.submitting
            ? REGISTER_SCORE_CONFIRMATION_COPY.submitting
            : REGISTER_SCORE_CONFIRMATION_COPY.confirm}
        </AppButton>
      </div>
    </section>
  )
}

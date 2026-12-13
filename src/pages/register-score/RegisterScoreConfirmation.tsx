import ShieldExclamationPoint from 'lucide-solid/icons/shield-exclamation-point'
import { Show } from 'solid-js'
import { AppButton } from '../../components/common/AppButton'
import { REGISTER_SCORE_CONFIRMATION_COPY } from './constants'
import { formatRegisterScoreNullableRating } from './registerScoreDisplay'

/** 確認画面に表示する、一時保存データの要約。 */
export type RegisterScoreConfirmationSummary = {
  /** プレイヤー名 */
  player_name: string
  /** 送信データに含まれる公式RATING。取得できなかった場合は null */
  rating: number | null
  /** 送信データに含まれる最終プレイ日時（CHUNITHM-NETの表記のまま）。空の場合は null */
  last_played: string | null
  /** 通常譜面のレコード件数 */
  standard_record_count: number
  /** WORLD'S END のレコード件数 */
  worldsend_record_count: number
}

const LABEL_CLASS = 'whitespace-nowrap font-extrabold text-text-muted'
const VALUE_CLASS = 'font-jost text-base font-normal leading-6 tabular-nums'

/**
 * アップロード時と確定時の送信元が異なる場合に、登録内容を見せて本人の操作で確定させる。
 * 第三者が用意した登録用URLを開かされても、内容を確認しない限り登録されないようにする。
 *
 * @param props - 表示する要約と操作。
 * @returns 登録内容の確認画面。
 */
export const RegisterScoreConfirmation = (props: {
  summary: RegisterScoreConfirmationSummary
  submitting: boolean
  onConfirm: () => void
  onCancel: () => void
}) => (
  <section class="rounded-lg border border-warning-border bg-warning-bg p-4 sm:p-5">
    <div class="flex items-start gap-3 text-warning">
      <ShieldExclamationPoint class="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
      <div class="min-w-0">
        <h2 class="text-base font-bold">{REGISTER_SCORE_CONFIRMATION_COPY.title}</h2>
        <p class="mt-1 text-sm">{REGISTER_SCORE_CONFIRMATION_COPY.description}</p>
      </div>
    </div>

    <div class="mt-4 overflow-hidden rounded-md border border-border bg-surface">
      <p class="truncate border-b border-border bg-surface-muted px-3 py-2.5 text-center text-xl font-extrabold leading-none">
        {props.summary.player_name}
      </p>
      <dl class="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 px-5 py-3 text-base leading-6">
        <dt class={LABEL_CLASS}>{REGISTER_SCORE_CONFIRMATION_COPY.ratingLabel}</dt>
        <dd class={VALUE_CLASS}>{formatRegisterScoreNullableRating(props.summary.rating)}</dd>
        <Show when={props.summary.last_played}>
          {(lastPlayed) => (
            <>
              <dt class={LABEL_CLASS}>{REGISTER_SCORE_CONFIRMATION_COPY.lastPlayedLabel}</dt>
              <dd class={VALUE_CLASS}>{lastPlayed()}</dd>
            </>
          )}
        </Show>
        <dt class={LABEL_CLASS}>{REGISTER_SCORE_CONFIRMATION_COPY.standardRecordsLabel}</dt>
        <dd class={VALUE_CLASS}>
          {props.summary.standard_record_count.toLocaleString('ja-JP')}
          {REGISTER_SCORE_CONFIRMATION_COPY.recordUnit}
        </dd>
        <dt class={LABEL_CLASS}>{REGISTER_SCORE_CONFIRMATION_COPY.worldsendRecordsLabel}</dt>
        <dd class={VALUE_CLASS}>
          {props.summary.worldsend_record_count.toLocaleString('ja-JP')}
          {REGISTER_SCORE_CONFIRMATION_COPY.recordUnit}
        </dd>
      </dl>
    </div>

    <div class="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
      <AppButton variant="surface" disabled={props.submitting} onClick={() => props.onCancel()}>
        {REGISTER_SCORE_CONFIRMATION_COPY.cancel}
      </AppButton>
      <AppButton variant="primary" disabled={props.submitting} onClick={() => props.onConfirm()}>
        {props.submitting
          ? REGISTER_SCORE_CONFIRMATION_COPY.submitting
          : REGISTER_SCORE_CONFIRMATION_COPY.confirm}
      </AppButton>
    </div>
  </section>
)

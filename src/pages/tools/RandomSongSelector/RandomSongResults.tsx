import { A } from '@solidjs/router'
import { For, type JSX, Show } from 'solid-js'
import { DifficultyBadge } from '../../../components/common/DifficultyBadge'
import {
  DefaultRecordLampBadges,
  RECORD_CARD_HOVER_CLASS,
} from '../../../components/common/record/RecordDisplayParts'
import { SCORE_RANK_TEXT_CLASS } from '../../../components/common/record/recordStyleClasses'
import type { RandomSongSelectorModel } from '../../../hooks/createRandomSongSelectorModel'
import type { PlayerRecordDTO } from '../../../types/api'
import { formatChartConst } from '../../../utils/chartConstFormat'
import { getScoreRank } from '../../../utils/scoreRank'
import { RANDOM_SONG_SELECTOR_COPY } from '../randomSongSelector.constants'
import { RandomSongCheckbox } from './RandomSongFields'

/** 選曲結果カード全体を譜面詳細へのリンクにするためのクラス */
const RESULT_CARD_LINK_CLASS =
  'group block rounded-lg text-inherit focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2'
const RESULT_CARD_CLASS =
  'grid gap-3 rounded-lg border border-border bg-surface p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center'
const RESULT_RECORD_BADGE_CLASS =
  'inline-flex min-h-7 items-center rounded px-2 py-1 text-xs font-semibold'

/** 選曲結果で未プレイを示すバッジのクラス */
const RESULT_RECORD_NO_PLAY_BADGE_CLASS = `${RESULT_RECORD_BADGE_CLASS} bg-surface-hover text-text-subtle`
const RESULT_RECORD_SCORE_BADGE_CLASS = `${RESULT_RECORD_BADGE_CLASS} bg-surface-muted text-text`

type RandomSongResultsProps = {
  model: RandomSongSelectorModel['results']
  hasCandidates: boolean
}

/**
 * ランダム選曲結果で表示するレコードバッジを生成する。
 *
 * @param record - 選曲された譜面に対応する自分のレコード。
 * @returns スコア、ランク、レコード表と共通のランプバッジ表示。
 */
const renderRandomSongRecordSummary = (record: PlayerRecordDTO | undefined): JSX.Element => {
  if (record?.is_played !== true) {
    return <span class={RESULT_RECORD_NO_PLAY_BADGE_CLASS}>未プレイ</span>
  }

  const scoreRank = getScoreRank(record.score)

  return (
    <>
      <span class={RESULT_RECORD_SCORE_BADGE_CLASS}>
        {record.score.toLocaleString('ja-JP')}
        <span class={`ml-1 ${SCORE_RANK_TEXT_CLASS[scoreRank]}`}>{scoreRank}</span>
      </span>
      <DefaultRecordLampBadges record={record} />
    </>
  )
}

/**
 * 選曲結果を譜面詳細へのリンクとして表示する。
 * @param props - 選曲済み譜面とレコードの表示設定、候補の有無。
 * @returns 選曲結果の一覧。
 */
export const RandomSongResults = (props: RandomSongResultsProps): JSX.Element => (
  <section class="rounded-lg border border-border bg-surface-muted p-4 sm:p-6">
    <div class="mb-3 flex flex-wrap items-center justify-between gap-3">
      <h2 class="text-lg font-semibold">{RANDOM_SONG_SELECTOR_COPY.resultLabel}</h2>
      <RandomSongCheckbox
        id="random-song-show-record"
        checked={props.model.shouldShowRecord()}
        label={RANDOM_SONG_SELECTOR_COPY.recordVisibleLabel}
        disabled={!props.model.hasMyRecordData()}
        onChange={(checked) => props.model.setShowRecord(props.model.hasMyRecordData() && checked)}
      />
    </div>
    <Show
      when={props.model.results().length > 0}
      fallback={
        <p class="rounded border border-border bg-surface p-4 text-sm text-text-muted">
          {!props.hasCandidates
            ? RANDOM_SONG_SELECTOR_COPY.noCandidatesMessage
            : RANDOM_SONG_SELECTOR_COPY.noResultsMessage}
        </p>
      }
    >
      <div class="flex flex-col gap-2">
        <For each={props.model.results()}>
          {(candidate) => (
            <A
              href={`/songs/${encodeURIComponent(candidate.song.id)}?diff=${encodeURIComponent(candidate.difficulty)}`}
              class={RESULT_CARD_LINK_CLASS}
            >
              <article class={`${RESULT_CARD_CLASS} ${RECORD_CARD_HOVER_CLASS}`}>
                <div class="min-w-0">
                  <div class="mb-2 flex flex-wrap items-center gap-2">
                    <DifficultyBadge difficulty={candidate.difficulty} compact />
                    <span class="rounded bg-surface-muted px-2 py-0.5 text-xs font-medium text-text-muted">
                      {candidate.levelLabel}
                    </span>
                    <span class="text-xs tabular-nums text-text-muted">
                      {formatChartConst(candidate.chartConst)}
                    </span>
                  </div>
                  <h3 class="truncate font-sans font-semibold text-link group-hover:underline">
                    {candidate.song.title}
                  </h3>
                  <p class="truncate font-sans text-sm text-text-muted">
                    {candidate.song.artist}
                  </p>
                </div>
                <Show when={props.model.shouldShowRecord()}>
                  <div class="flex flex-col gap-2 sm:items-end">
                    <div class="flex flex-wrap items-center gap-2 sm:justify-end">
                      {renderRandomSongRecordSummary(props.model.recordForCandidate(candidate))}
                    </div>
                  </div>
                </Show>
              </article>
            </A>
          )}
        </For>
      </div>
    </Show>
  </section>
)

import { For, Show } from 'solid-js'
import {
  RECORD_STATISTIC_COLUMN_BACKGROUNDS,
  RECORD_STATISTIC_FCH_COLUMN_LABELS,
  RECORD_STATISTIC_FCH_COLUMN_TEXT,
  RECORD_STATISTIC_LAMP_COLUMNS,
  RECORD_STATISTIC_SCORE_COLUMNS,
  type RecordStatisticColumn,
} from '../../components/common/record/recordStatisticColumns'
import { formatInteger } from '../../utils/numberFormat'
import {
  REGISTER_SCORE_COPY,
  REGISTER_SCORE_INCREASE_TEXT_CLASS,
  REGISTER_SCORE_STATISTIC_BORDER_COLOR_CLASS,
} from './constants'
import {
  formatRegisterScoreStatisticDelta,
  getRegisterScoreStatisticColumnDividerClass,
  getRegisterScoreStatisticDifficultyTextClass,
  getRegisterScoreTotalHighScoreDeltaClass,
  REGISTER_SCORE_NO_DATA_TEXT,
} from './registerScoreDisplay'
import {
  getRegisterScoreStatisticDisplayDelta,
  type RegisterScoreStatisticRow,
  type RegisterScoreTotalHighScoreRow,
} from './registerScoreStatistics'

/**
 * SCOREまたはLAMPの集計を、列をバッジの配色で塗った表で表示する。
 *
 * @param props - 表の見出し、表示する列、表示対象の統計行。
 * @returns 表示領域内へ列を均等配置した集計表。
 */
const RegisterScoreStatisticsTable = (props: {
  caption: string
  columns: readonly RecordStatisticColumn[]
  rows: RegisterScoreStatisticRow[]
}) => (
  <table class="w-full table-fixed border-collapse text-center text-sm">
    <caption class="mb-1 text-left text-sm font-semibold">{props.caption}</caption>
    <colgroup>
      <col class="w-12" />
      <For each={props.columns}>
        {(column) => <col style={RECORD_STATISTIC_COLUMN_BACKGROUNDS[column]} />}
      </For>
    </colgroup>
    <thead class={`border-b text-xs font-extrabold ${REGISTER_SCORE_STATISTIC_BORDER_COLOR_CLASS}`}>
      <tr>
        <th scope="col" class={`border-r ${REGISTER_SCORE_STATISTIC_BORDER_COLOR_CLASS}`}>
          <span class="sr-only">{REGISTER_SCORE_COPY.recordStatsDifficultyHeader}</span>
        </th>
        <For each={props.columns}>
          {(column) => (
            <th
              scope="col"
              class={`whitespace-nowrap px-1 py-1 align-middle ${REGISTER_SCORE_STATISTIC_BORDER_COLOR_CLASS} ${getRegisterScoreStatisticColumnDividerClass(column)}`}
              title={RECORD_STATISTIC_FCH_COLUMN_LABELS[column]}
              aria-label={RECORD_STATISTIC_FCH_COLUMN_LABELS[column]}
            >
              {RECORD_STATISTIC_FCH_COLUMN_LABELS[column]
                ? RECORD_STATISTIC_FCH_COLUMN_TEXT
                : column}
            </th>
          )}
        </For>
      </tr>
    </thead>
    <tbody>
      <For each={props.rows}>
        {(row) => (
          <tr class={`align-top not-last:border-b ${REGISTER_SCORE_STATISTIC_BORDER_COLOR_CLASS}`}>
            <th
              scope="row"
              class={`border-r px-1 py-2 text-center text-sm font-extrabold ${REGISTER_SCORE_STATISTIC_BORDER_COLOR_CLASS} ${getRegisterScoreStatisticDifficultyTextClass(row.difficulty)}`}
            >
              {row.label}
            </th>
            <For each={props.columns}>
              {(column) => (
                <td
                  class={`whitespace-nowrap px-1 py-2 font-jost leading-4 ${REGISTER_SCORE_STATISTIC_BORDER_COLOR_CLASS} ${getRegisterScoreStatisticColumnDividerClass(column)}`}
                >
                  <div>{row.values[column].after ?? REGISTER_SCORE_NO_DATA_TEXT}</div>
                  <Show when={getRegisterScoreStatisticDisplayDelta(row.values[column])}>
                    {(delta) => (
                      <div class={`text-[0.65rem] font-bold ${REGISTER_SCORE_INCREASE_TEXT_CLASS}`}>
                        {formatRegisterScoreStatisticDelta(delta())}
                      </div>
                    )}
                  </Show>
                </td>
              )}
            </For>
          </tr>
        )}
      </For>
    </tbody>
  </table>
)

/**
 * 登録後の通常譜面およびWORLD'S END集計を表示する。
 *
 * @param props - 表示設定を反映済みのTOTAL HIGH SCORE行・RECORD STATISTICS行と、各セクションをレポートへ表示するか。
 * @returns 集計値セクション。
 */
export const RegisterScoreAggregateSummary = (props: {
  totalHighScoreRows: RegisterScoreTotalHighScoreRow[]
  statisticRows: RegisterScoreStatisticRow[]
  totalHighScoreDisplayed: boolean
  recordStatisticsDisplayed: boolean
}) => (
  <>
    <Show when={props.totalHighScoreDisplayed}>
      <section class="py-4">
        <h2 class="mb-3 whitespace-nowrap text-xl font-extrabold leading-6">
          {REGISTER_SCORE_COPY.totalHighScoreTitle}
        </h2>
        <div class="grid grid-cols-3 gap-x-4 gap-y-1 text-sm">
          <For each={props.totalHighScoreRows}>
            {(row) => (
              <p class="grid grid-cols-[2.25rem_1fr] items-baseline gap-1">
                <span
                  class={`font-extrabold ${getRegisterScoreStatisticDifficultyTextClass(row.difficulty)}`}
                >
                  {row.label}
                </span>
                <span class="min-w-0">
                  <span class="block font-jost font-medium">{formatInteger(row.value.after)}</span>
                  <Show when={row.value.delta !== 0}>
                    <span
                      class={`block font-jost text-xs font-bold ${getRegisterScoreTotalHighScoreDeltaClass(row.value.delta)}`}
                    >
                      ({formatRegisterScoreStatisticDelta(row.value.delta)})
                    </span>
                  </Show>
                </span>
              </p>
            )}
          </For>
        </div>
      </section>
    </Show>

    <Show when={props.recordStatisticsDisplayed}>
      <section class="py-4">
        <h2 class="mb-3 whitespace-nowrap text-xl font-extrabold leading-6">
          {REGISTER_SCORE_COPY.recordStatsTitle}
        </h2>
        <div class="space-y-4">
          <RegisterScoreStatisticsTable
            caption={REGISTER_SCORE_COPY.recordStatsScoreTitle}
            columns={RECORD_STATISTIC_SCORE_COLUMNS}
            rows={props.statisticRows}
          />
          <RegisterScoreStatisticsTable
            caption={REGISTER_SCORE_COPY.recordStatsLampTitle}
            columns={RECORD_STATISTIC_LAMP_COLUMNS}
            rows={props.statisticRows}
          />
        </div>
      </section>
    </Show>
  </>
)

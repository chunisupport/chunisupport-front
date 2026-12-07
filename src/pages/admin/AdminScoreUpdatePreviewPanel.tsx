import { For, Show } from 'solid-js'
import { formatInteger } from '../../utils/numberFormat'
import {
  SCORE_UPDATE_PREVIEW_COLUMN_BACKGROUNDS,
  SCORE_UPDATE_PREVIEW_COLUMNS,
  SCORE_UPDATE_PREVIEW_COPY,
  SCORE_UPDATE_PREVIEW_DIVIDERS,
  SCORE_UPDATE_PREVIEW_FCH_COLUMN_LABELS,
  SCORE_UPDATE_PREVIEW_FCH_COLUMNS,
  SCORE_UPDATE_PREVIEW_LAYOUTS,
  SCORE_UPDATE_PREVIEW_ROWS,
  type ScoreUpdatePreviewTableKind,
} from './AdminScoreUpdatePreviewPanel.constants'

/**
 * 同じ難易度のサンプルを、表の列順に合わせる。
 *
 * @param row - 難易度ごとのサンプル件数。
 * @param kind - 表に表示する統計の種類。
 * @returns 表示順の件数と増減。
 */
const getPreviewCounts = (
  row: (typeof SCORE_UPDATE_PREVIEW_ROWS)[number],
  kind: ScoreUpdatePreviewTableKind
) => {
  const [aj, fc, , platinum, rainbow] = row.lamps
  switch (kind) {
    case 'current':
      return [aj, fc, ...row.scores]
    case 'singleFch':
      return [aj, fc, platinum, ...row.scores]
    case 'twoFch':
      return [aj, fc, rainbow, platinum, ...row.scores]
    case 'lamps':
      return row.lamps
    case 'scores':
      return row.scores
  }
}

/**
 * 難易度別の更新後件数と増減を、指定した列構成の表で表示する。
 *
 * @param props - 表に表示する統計の種類。
 * @returns ランプまたはスコアの集計表。
 */
const ScoreUpdatePreviewTable = (props: { kind: ScoreUpdatePreviewTableKind }) => (
  <table class="w-full table-fixed border-collapse text-center text-sm">
    <caption
      class={
        props.kind === 'lamps' || props.kind === 'scores'
          ? 'mb-1 text-left text-sm font-semibold'
          : 'sr-only'
      }
    >
      {SCORE_UPDATE_PREVIEW_COPY[props.kind]}
    </caption>
    <Show when={props.kind === 'lamps'}>
      <colgroup>
        <col class="w-12" />
        <col span={SCORE_UPDATE_PREVIEW_COLUMNS.lamps.length} />
      </colgroup>
      <colgroup>
        <col span={SCORE_UPDATE_PREVIEW_FCH_COLUMNS.length} class="w-16" />
      </colgroup>
    </Show>
    <Show when={props.kind === 'twoFch'}>
      <colgroup>
        <col class="w-12" />
        <For each={SCORE_UPDATE_PREVIEW_COLUMNS.twoFch}>
          {(column) => <col style={SCORE_UPDATE_PREVIEW_COLUMN_BACKGROUNDS[column]} />}
        </For>
      </colgroup>
    </Show>
    <thead class="border-b border-border text-xs font-extrabold">
      <tr>
        <th
          scope="col"
          rowSpan={props.kind === 'lamps' ? 2 : undefined}
          class="w-12 border-r border-border"
        >
          <span class="sr-only">{SCORE_UPDATE_PREVIEW_COPY.difficulty}</span>
        </th>
        <For each={SCORE_UPDATE_PREVIEW_COLUMNS[props.kind]}>
          {(column) => (
            <th
              scope="col"
              rowSpan={props.kind === 'lamps' ? 2 : undefined}
              class="whitespace-nowrap px-1 py-1 align-middle"
              classList={{
                'border-l border-border':
                  SCORE_UPDATE_PREVIEW_DIVIDERS[props.kind].includes(column),
              }}
              title={SCORE_UPDATE_PREVIEW_FCH_COLUMN_LABELS[column]}
              aria-label={SCORE_UPDATE_PREVIEW_FCH_COLUMN_LABELS[column]}
            >
              {SCORE_UPDATE_PREVIEW_FCH_COLUMN_LABELS[column]
                ? SCORE_UPDATE_PREVIEW_COPY.fullChain
                : column}
            </th>
          )}
        </For>
        <Show when={props.kind === 'lamps'}>
          <th
            scope="colgroup"
            colSpan={SCORE_UPDATE_PREVIEW_FCH_COLUMNS.length}
            class="border-b border-border px-1 pb-0.5 pt-1"
          >
            {SCORE_UPDATE_PREVIEW_COPY.fullChain}
          </th>
        </Show>
      </tr>
      <Show when={props.kind === 'lamps'}>
        <tr>
          <For each={SCORE_UPDATE_PREVIEW_FCH_COLUMNS}>
            {(column) => (
              <th scope="col" class="whitespace-nowrap px-1 pb-1 pt-0.5">
                {column}
              </th>
            )}
          </For>
        </tr>
      </Show>
    </thead>
    <tbody>
      <For each={SCORE_UPDATE_PREVIEW_ROWS}>
        {(row) => (
          <tr class="align-top not-last:border-b not-last:border-border">
            <th
              scope="row"
              class={`border-r border-border px-1 py-2 font-extrabold ${row.labelClass ?? ''}`}
            >
              {row.label}
            </th>
            <For each={getPreviewCounts(row, props.kind)}>
              {([total, delta], index) => (
                <td
                  class="whitespace-nowrap px-1 py-2 font-jost leading-4"
                  classList={{
                    'border-l border-border': SCORE_UPDATE_PREVIEW_DIVIDERS[props.kind].includes(
                      SCORE_UPDATE_PREVIEW_COLUMNS[props.kind][index()]
                    ),
                  }}
                >
                  <div>{total}</div>
                  <Show when={delta}>
                    {(change) => (
                      <div
                        class={`text-[0.65rem] font-bold ${change() > 0 ? 'text-info' : 'text-danger'}`}
                      >
                        {change() > 0 ? '+' : ''}
                        {formatInteger(change())}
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
 * 同じサンプルと論理幅で、現行とFULL CHAIN追加案を比較する。
 *
 * @returns 管理者向けの更新差分デザインプレビュー。
 */
const AdminScoreUpdatePreviewPanel = () => (
  <div class="flex flex-wrap items-start justify-center gap-4">
    <For each={SCORE_UPDATE_PREVIEW_LAYOUTS}>
      {(layout) => (
        <div class="w-full min-w-0 max-w-[31rem]">
          <h2 id={`score-update-preview-${layout.id}`} class="mb-2 text-base font-semibold">
            {SCORE_UPDATE_PREVIEW_COPY[layout.id]}
          </h2>
          <section
            aria-labelledby={`score-update-preview-${layout.id}`}
            class="overflow-x-auto focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-inset"
            // biome-ignore lint/a11y/noNoninteractiveTabindex: 横スクロール領域をキーボードで操作できるようにする
            tabindex={0}
          >
            <div
              data-theme="light"
              class="w-[31rem] rounded-md border border-border bg-surface px-4 py-4 font-sans text-text shadow-sm"
            >
              <h3 class="mb-3 text-xl font-extrabold leading-6">
                {SCORE_UPDATE_PREVIEW_COPY.heading}
              </h3>
              <div class="space-y-4">
                <For each={layout.tables}>{(kind) => <ScoreUpdatePreviewTable kind={kind} />}</For>
              </div>
            </div>
          </section>
        </div>
      )}
    </For>
  </div>
)

export default AdminScoreUpdatePreviewPanel

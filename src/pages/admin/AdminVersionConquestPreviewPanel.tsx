import type { JSX } from 'solid-js'
import { createSignal, For } from 'solid-js'
import { SegmentedToggleGroup } from '../../components/common/AppTabs'
import {
  VERSION_CONQUEST_DIFFICULTIES,
  VERSION_CONQUEST_TITLES,
  type VersionConquestDifficulty,
  type VersionConquestProgress,
  type VersionConquestTitle,
} from '../../utils/versionConquest'
import { VersionConquestCard } from '../tools/VersionConquest/VersionConquestCard'
import {
  ADMIN_VERSION_CONQUEST_PREVIEW_COPY,
  ADMIN_VERSION_CONQUEST_TITLE_OPTIONS,
  VERSION_CONQUEST_PREVIEW_SAMPLES,
  type VersionConquestPreviewSample,
} from './AdminVersionConquestPreviewPanel.constants'

/**
 * サンプルの譜面数から、バージョン1件分の制覇状況を作る。
 *
 * @param sample - 難易度ごとの譜面数と未達成譜面数を持つサンプル。
 * @returns カードに渡す制覇状況。
 */
const toSampleProgress = (sample: VersionConquestPreviewSample): VersionConquestProgress => {
  const byDifficulty = Object.fromEntries(
    VERSION_CONQUEST_DIFFICULTIES.map((difficulty) => [
      difficulty,
      {
        count: sample.totals[difficulty] - sample.remaining[difficulty],
        total: sample.totals[difficulty],
      },
    ])
  ) as Record<VersionConquestDifficulty, { count: number; total: number }>
  const counts = Object.values(byDifficulty)
  return {
    version: sample.version,
    count: counts.reduce((sum, item) => sum + item.count, 0),
    total: counts.reduce((sum, item) => sum + item.total, 0),
    byDifficulty,
  }
}

/**
 * サンプルで制覇済みとして塗る称号を決める。
 * 稼働中のバージョンは称号が未追加のため、実画面と同じく塗らない。
 *
 * @param sample - 制覇済みにする称号の指定を持つサンプル。
 * @param selectedTitle - 表示中の称号。
 * @param conquered - 表示中の称号で制覇済みか。
 * @returns 制覇済みの称号。
 */
const toSampleConqueredTitles = (
  sample: VersionConquestPreviewSample,
  selectedTitle: VersionConquestTitle,
  conquered: boolean
): ReadonlySet<VersionConquestTitle> => {
  if (sample.current) return new Set()
  const titles = new Set<VersionConquestTitle>(
    sample.otherTitles === 'all'
      ? VERSION_CONQUEST_TITLES.filter((title) => title !== selectedTitle)
      : []
  )
  if (conquered) titles.add(selectedTitle)
  return titles
}

/**
 * バージョン制覇カードの制覇済み・未制覇・稼働中の見た目を、実画面と同じ2列グリッドで確認する。
 *
 * @returns 表示中の称号を切り替えられるバージョン制覇カードの確認画面。
 */
const AdminVersionConquestPreviewPanel = (): JSX.Element => {
  const [selectedTitle, setSelectedTitle] = createSignal<VersionConquestTitle>('spirit')

  return (
    <div class="mx-auto flex w-full max-w-7xl flex-col gap-4">
      <SegmentedToggleGroup
        options={ADMIN_VERSION_CONQUEST_TITLE_OPTIONS}
        value={selectedTitle()}
        onChange={setSelectedTitle}
        ariaLabel={ADMIN_VERSION_CONQUEST_PREVIEW_COPY.titleSelectLabel}
        class="self-start"
      />
      <div class="grid grid-cols-1 items-start gap-3 lg:grid-cols-2">
        <For each={VERSION_CONQUEST_PREVIEW_SAMPLES}>
          {(sample) => {
            const progress = toSampleProgress(sample)
            return (
              <section class="flex flex-col gap-1.5">
                <h2 class="font-sans text-xs font-semibold text-text-muted">{sample.label}</h2>
                <VersionConquestCard
                  progress={progress}
                  conqueredTitles={toSampleConqueredTitles(
                    sample,
                    selectedTitle(),
                    progress.count === progress.total
                  )}
                  selectedTitle={selectedTitle()}
                  current={sample.current}
                  onSelect={() => undefined}
                />
              </section>
            )
          }}
        </For>
      </div>
    </div>
  )
}

export default AdminVersionConquestPreviewPanel

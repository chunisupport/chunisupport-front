import { For, type JSX, Show } from 'solid-js'
import { toMultiSelectOptions } from '../../../components/common/AppMultiSelect'
import ChartConstRangeField from '../../../components/common/ChartConstRangeField'
import { CheckboxField } from '../../../components/common/CheckboxField'
import {
  GenreMultiSelect,
  NameFolderFilterMultiSelect,
  VersionMultiSelect,
} from '../../../components/common/DomainMultiSelect'
import type { RandomSongSelectorModel } from '../../../hooks/createRandomSongSelectorModel'
import type { NameFolderDTO } from '../../../types/api'
import {
  toNullableAllDisplaySelection,
  toNullableAllFilterSelection,
} from '../../../utils/filterSelection'
import {
  RANDOM_SONG_OP_TARGET_FILTER,
  RANDOM_SONG_SELECTOR_DIFFICULTY_FILTERS,
  type RandomSongDifficultyFilter,
} from '../../../utils/randomSongSelector'
import { normalizeNonNegativeIntegerInput } from '../../../utils/rangeInput'
import {
  RANDOM_SONG_SELECTOR_COPY,
  RANDOM_SONG_SELECTOR_DIFFICULTY_FILTER_LABELS,
} from '../randomSongSelector.constants'
import { RandomSongTextField } from './RandomSongFields'

const RANDOM_SONG_DIFFICULTY_FILTER_CHECKBOX_ID_PREFIX = 'random-song-difficulty-filter'

type RandomSongBasicFiltersProps = {
  model: RandomSongSelectorModel['basic']
  goalFilterActive: boolean
  favoriteLoadFailed: boolean
  nameFolders: readonly NameFolderDTO[]
}

/**
 * OP対象選択中に通常難易度のチェックボックスを操作不可にするか判定する。
 *
 * @param difficulty - 判定対象の難易度絞り込み値。
 * @param selectedDifficulties - 現在選択中の難易度絞り込み値。
 * @returns OP対象選択中の通常難易度であればtrue。
 */
const isRandomSongDifficultyFilterDisabled = (
  difficulty: RandomSongDifficultyFilter,
  selectedDifficulties: readonly RandomSongDifficultyFilter[]
): boolean =>
  selectedDifficulties.includes(RANDOM_SONG_OP_TARGET_FILTER) &&
  difficulty !== RANDOM_SONG_OP_TARGET_FILTER

/**
 * 曲数と、楽曲・譜面に対する基本条件を表示する。
 * @param props - 基本条件の状態、目標の適用状態、お気に入り取得状態、楽曲名順の選択肢。
 * @returns 曲数と基本条件フォーム。
 */
export const RandomSongBasicFilters = (props: RandomSongBasicFiltersProps): JSX.Element => (
  <>
    <div class="grid items-end gap-x-6 gap-y-2 sm:grid-cols-[8rem_minmax(0,1fr)]">
      <div class="max-w-32">
        <RandomSongTextField
          id="random-song-count"
          label={RANDOM_SONG_SELECTOR_COPY.countLabel}
          value={props.model.count()}
          inputMode="numeric"
          normalizeInput={normalizeNonNegativeIntegerInput}
          onChange={props.model.setCount}
        />
      </div>
      <div class="mt-2 flex min-h-10 items-center sm:mt-0">
        <CheckboxField
          id="random-song-favorite-only"
          checked={props.model.favoriteOnly()}
          disabled={props.goalFilterActive || !props.model.hasMyFavoriteData()}
          onChange={props.model.setFavoriteOnly}
          class="relative flex items-center gap-2"
          textVariant="large"
          label={RANDOM_SONG_SELECTOR_COPY.favoriteOnlyLabel}
        />
      </div>
      <Show when={props.favoriteLoadFailed}>
        <p class="text-xs text-danger sm:col-start-2">
          {RANDOM_SONG_SELECTOR_COPY.favoriteFetchErrorMessage}
        </p>
      </Show>
    </div>

    <div class="grid gap-4 lg:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
      <div>
        <span class="mb-1 block text-sm font-medium text-text-muted">
          {RANDOM_SONG_SELECTOR_COPY.difficultyLabel}
        </span>
        <div class="flex flex-col gap-2">
          <For each={RANDOM_SONG_SELECTOR_DIFFICULTY_FILTERS}>
            {(difficulty, index) => {
              const id = `${RANDOM_SONG_DIFFICULTY_FILTER_CHECKBOX_ID_PREFIX}-${index()}`
              return (
                <CheckboxField
                  id={id}
                  checked={props.model.selectedDifficulties().includes(difficulty)}
                  disabled={
                    props.goalFilterActive ||
                    isRandomSongDifficultyFilterDisabled(
                      difficulty,
                      props.model.selectedDifficulties()
                    )
                  }
                  onChange={() => props.model.handleDifficultyFilterToggle(difficulty)}
                  class="relative flex items-center gap-2"
                  textVariant="large"
                  label={RANDOM_SONG_SELECTOR_DIFFICULTY_FILTER_LABELS[difficulty]}
                />
              )
            }}
          </For>
        </div>
      </div>
      <div class="grid gap-4 sm:grid-cols-2">
        <div>
          <GenreMultiSelect
            label={RANDOM_SONG_SELECTOR_COPY.genreLabel}
            options={toMultiSelectOptions(props.model.genreOptions())}
            selected={props.model.selectedGenres()}
            placeholder={RANDOM_SONG_SELECTOR_COPY.genreLabel}
            selectedPreviewLimit={6}
            disabled={props.goalFilterActive}
            onChange={props.model.setSelectedGenres}
          />
        </div>
        <div>
          <VersionMultiSelect
            label={RANDOM_SONG_SELECTOR_COPY.versionLabel}
            options={toMultiSelectOptions(props.model.versionOptions())}
            selected={toNullableAllDisplaySelection(
              props.model.selectedVersions(),
              props.model.versionOptions()
            )}
            placeholder={RANDOM_SONG_SELECTOR_COPY.versionLabel}
            selectedPreviewLimit={6}
            disabled={props.goalFilterActive}
            onChange={(selected) =>
              props.model.setSelectedVersions(
                toNullableAllFilterSelection(selected, props.model.versionOptions())
              )
            }
          />
        </div>
        <div>
          <NameFolderFilterMultiSelect
            label={RANDOM_SONG_SELECTOR_COPY.nameFolderLabel}
            nameFolders={props.nameFolders}
            selected={props.model.selectedNameFolders()}
            placeholder={RANDOM_SONG_SELECTOR_COPY.nameFolderLabel}
            selectedPreviewLimit={6}
            disabled={props.goalFilterActive}
            onChange={props.model.setSelectedNameFolders}
          />
        </div>
        <div class="sm:col-span-2">
          <ChartConstRangeField
            idPrefix="random-song-const"
            {...props.model.constRangeField}
            disabled={props.goalFilterActive}
            errorMessage={props.goalFilterActive ? null : props.model.constRangeError()}
          />
        </div>
      </div>
    </div>
  </>
)

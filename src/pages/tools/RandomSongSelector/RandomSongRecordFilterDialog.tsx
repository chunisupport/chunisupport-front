import { Dialog } from '@kobalte/core/dialog'
import Funnel from 'lucide-solid/icons/funnel'
import { createSignal, type JSX, Show } from 'solid-js'
import { getAppButtonClass } from '../../../components/common/AppButton'
import { AppDialog } from '../../../components/common/AppDialog'
import { MultiSelectField } from '../../../components/common/AppMultiSelect'
import {
  RANDOM_SONG_BEST_FRAME_OPTIONS,
  RANDOM_SONG_LAMP_OPTIONS,
  RANDOM_SONG_PLAY_STATUS_OPTIONS,
} from '../../../constants/randomSongSelector'
import type { RandomSongSelectorModel } from '../../../hooks/createRandomSongSelectorModel'
import { normalizeScoreRangeInput } from '../../../utils/rangeInput'
import {
  RANDOM_SONG_SELECTOR_COPY,
  RANDOM_SONG_SELECTOR_FIELD_LABELS,
} from '../randomSongSelector.constants'
import { RandomSongRangeField, RandomSongSelect } from './RandomSongFields'

type RandomSongRecordFilterDialogProps = {
  model: RandomSongSelectorModel['record']
  disabled: boolean
  loadFailed: boolean
  /** 閉じるときにトリガーへ戻れない場合のフォーカス復帰。 */
  onCloseAutoFocus: (event: Event) => void
}

/**
 * レコード条件の設定と解除を表示する。解除はレコードを利用できない間も行える。
 * @param props - レコード条件、利用可否、取得エラーとフォーカス復帰。
 * @returns レコード条件のボタンとダイアログ。
 */
export const RandomSongRecordFilterDialog = (
  props: RandomSongRecordFilterDialogProps
): JSX.Element => {
  const [open, setOpen] = createSignal(false)

  return (
    <AppDialog
      open={open()}
      onOpenChange={setOpen}
      onCloseAutoFocus={props.onCloseAutoFocus}
      placement="viewport"
      size="2xl"
      height="viewportCap"
      layer="raised"
      scroll="grow"
      bodyClass="mt-4 pr-1 sm:max-h-[65dvh] sm:flex-none"
      title={RANDOM_SONG_SELECTOR_COPY.recordFilterSettingsLabel}
      footer={
        <div class="mt-4 flex flex-wrap justify-end gap-2">
          <Show when={props.model.isRecordFilterActive()}>
            <Dialog.CloseButton
              class={getAppButtonClass({ variant: 'secondary' })}
              aria-label={RANDOM_SONG_SELECTOR_COPY.clearRecordFiltersLabel}
              onClick={props.model.clearRecordFilters}
            >
              {RANDOM_SONG_SELECTOR_COPY.clearRecordFiltersLabel}
            </Dialog.CloseButton>
          </Show>
          <Dialog.CloseButton
            class={getAppButtonClass({ variant: 'secondary' })}
            aria-label={RANDOM_SONG_SELECTOR_COPY.closeButtonLabel}
          >
            {RANDOM_SONG_SELECTOR_COPY.closeButtonLabel}
          </Dialog.CloseButton>
        </div>
      }
      trigger={
        <Dialog.Trigger
          as="button"
          type="button"
          class={getAppButtonClass({
            variant: props.model.isRecordFilterActive() ? 'primary' : 'surface',
            class: 'min-h-10 rounded-md',
          })}
          disabled={props.disabled}
          aria-pressed={props.model.isRecordFilterActive()}
        >
          <Funnel size={16} aria-hidden="true" />
          {RANDOM_SONG_SELECTOR_COPY.recordFilterSettingsLabel}
        </Dialog.Trigger>
      }
    >
      <div class="grid gap-3">
        <div class="grid gap-3 sm:grid-cols-2">
          <RandomSongSelect
            id="random-song-play-status"
            label={RANDOM_SONG_SELECTOR_COPY.playStatusLabel}
            value={props.model.playStatus()}
            options={RANDOM_SONG_PLAY_STATUS_OPTIONS}
            disabled={!props.model.hasMyRecordData()}
            onChange={props.model.setPlayStatus}
          />
          <RandomSongSelect
            id="random-song-best-frame"
            label={RANDOM_SONG_SELECTOR_COPY.bestFrameLabel}
            value={props.model.bestFrame()}
            options={RANDOM_SONG_BEST_FRAME_OPTIONS}
            disabled={!props.model.hasMyRecordData()}
            onChange={props.model.setBestFrame}
          />
          <RandomSongRangeField
            idPrefix="random-song-score"
            label={RANDOM_SONG_SELECTOR_FIELD_LABELS.score}
            minLabel={RANDOM_SONG_SELECTOR_COPY.minScoreLabel}
            maxLabel={RANDOM_SONG_SELECTOR_COPY.maxScoreLabel}
            minValue={props.model.minScore()}
            maxValue={props.model.maxScore()}
            inputMode="numeric"
            disabled={!props.model.hasMyRecordData()}
            error={props.model.scoreRangeError()}
            normalizeInput={normalizeScoreRangeInput}
            onMinChange={props.model.setMinScore}
            onMaxChange={props.model.setMaxScore}
          />
        </div>
        <div>
          <MultiSelectField
            label={RANDOM_SONG_SELECTOR_COPY.lampLabel}
            options={RANDOM_SONG_LAMP_OPTIONS}
            selected={props.model.selectedLamps()}
            placeholder={RANDOM_SONG_SELECTOR_COPY.lampLabel}
            disabled={!props.model.hasMyRecordData()}
            onChange={props.model.setSelectedLamps}
          />
        </div>
        <Show when={props.loadFailed}>
          <p class="text-xs text-danger">{RANDOM_SONG_SELECTOR_COPY.recordFetchErrorMessage}</p>
        </Show>
      </div>
    </AppDialog>
  )
}

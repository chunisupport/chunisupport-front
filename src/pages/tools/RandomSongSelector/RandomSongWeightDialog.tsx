import { Dialog } from '@kobalte/core/dialog'
import SlidersHorizontal from 'lucide-solid/icons/sliders-horizontal'
import { createSignal, For, type JSX, Show } from 'solid-js'
import { getAppButtonClass } from '../../../components/common/AppButton'
import { AppDialog } from '../../../components/common/AppDialog'
import { RANDOM_SONG_SELECTOR_DEFAULTS } from '../../../constants/randomSongSelector'
import type { RandomSongSelectorModel } from '../../../hooks/createRandomSongSelectorModel'
import { resolveRandomSongLevelWeightEnabledState } from '../../../utils/randomSongSelector'
import {
  RANDOM_SONG_SELECTOR_COPY,
  RANDOM_SONG_SELECTOR_FIELD_LABELS,
} from '../randomSongSelector.constants'
import { RandomSongCheckbox, RandomSongWeightField } from './RandomSongFields'

type RandomSongWeightDialogProps = {
  model: RandomSongSelectorModel['weights']
  disabled: boolean
}

/**
 * 難易度・レベル・譜面定数ごとの出やすさを設定するダイアログを表示する。
 * @param props - 抽選倍率の状態と、設定を無効化するかどうか。
 * @returns 高度な設定のボタンとダイアログ。
 */
export const RandomSongWeightDialog = (props: RandomSongWeightDialogProps): JSX.Element => {
  const [open, setOpen] = createSignal(false)

  return (
    <AppDialog
      open={open()}
      onOpenChange={setOpen}
      placement="viewport"
      size="3xl"
      height="viewportCap"
      layer="raised"
      scroll="grow"
      bodyClass="mt-4 pr-1 sm:max-h-[65dvh] sm:flex-none"
      title={RANDOM_SONG_SELECTOR_COPY.advancedSettingsLabel}
      footer={
        <div class="mt-4 flex justify-end">
          <Dialog.CloseButton class={getAppButtonClass({ variant: 'secondary' })}>
            {RANDOM_SONG_SELECTOR_COPY.closeButtonLabel}
          </Dialog.CloseButton>
        </div>
      }
      trigger={
        <Dialog.Trigger
          as="button"
          type="button"
          class={getAppButtonClass({
            variant: 'surface',
            class: 'min-h-10 rounded-md',
          })}
          disabled={props.disabled}
        >
          <SlidersHorizontal size={16} aria-hidden="true" />
          {RANDOM_SONG_SELECTOR_COPY.advancedSettingsLabel}
        </Dialog.Trigger>
      }
    >
      <section class="space-y-3">
        <h3 class="text-sm font-semibold text-text">
          {RANDOM_SONG_SELECTOR_COPY.drawRateLabel}
        </h3>
        <div class="grid gap-4">
          <div>
            <div class="mb-2 text-sm font-medium text-text-muted">
              {RANDOM_SONG_SELECTOR_COPY.difficultyWeightLabel}
            </div>
            <div class="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
              <For each={props.model.selectedDifficultyWeightOptions()}>
                {(difficulty) => (
                  <RandomSongWeightField
                    id={`random-song-difficulty-weight-${difficulty}`}
                    label={difficulty}
                    value={props.model.difficultyWeights()[difficulty]}
                    percentLabel={props.model.difficultyWeightPercentLabel(difficulty)}
                    onChange={(value) =>
                      props.model.handleDifficultyWeightChange(difficulty, value)
                    }
                  />
                )}
              </For>
            </div>
          </div>
          <Show when={props.model.completeLevelWeightOptions().length > 0}>
            <div>
              <div class="mb-2 text-sm font-medium text-text-muted">
                {RANDOM_SONG_SELECTOR_COPY.levelWeightLabel}
              </div>
              <div class="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
                <For each={props.model.completeLevelWeightOptions()}>
                  {(option) => {
                    const enabledState = () =>
                      resolveRandomSongLevelWeightEnabledState(
                        option.chartConsts,
                        props.model.constWeightEnabled()
                      )
                    const isEnabled = () => enabledState() === 'enabled'
                    const isIndeterminate = () => enabledState() === 'mixed'
                    const weightValue = () => props.model.levelWeightValue(option)
                    const checkboxId = `random-song-level-enabled-${option.levelLabel.replace('+', 'plus')}`
                    return (
                      <div
                        class="relative flex h-full min-h-32 flex-col gap-2 rounded border p-3"
                        classList={{
                          'border-action-primary bg-action-primary-muted':
                            isEnabled(),
                          'border-action-primary bg-surface-muted':
                            isIndeterminate(),
                          'border-border bg-surface-muted':
                            enabledState() === 'disabled',
                        }}
                      >
                        <label
                          for={checkboxId}
                          class="absolute inset-0 z-10 cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring"
                        >
                          <span class="sr-only">{option.levelLabel}</span>
                        </label>
                        <div class="pointer-events-none relative z-20">
                          <RandomSongCheckbox
                            id={checkboxId}
                            checked={isEnabled()}
                            indeterminate={isIndeterminate()}
                            label={option.levelLabel}
                            onChange={(enabled) =>
                              props.model.handleLevelWeightEnabledChange(option, enabled)
                            }
                          />
                        </div>
                        <div class="pointer-events-auto relative z-20 mt-auto">
                          <RandomSongWeightField
                            id={`random-song-level-weight-${option.levelLabel.replace('+', 'plus')}`}
                            label={RANDOM_SONG_SELECTOR_FIELD_LABELS.drawRate}
                            value={weightValue()}
                            placeholder={
                              weightValue() === ''
                                ? RANDOM_SONG_SELECTOR_COPY.mixedWeightPlaceholder
                                : undefined
                            }
                            percentLabel={props.model.levelWeightPercentLabel(option)}
                            disabled={enabledState() === 'disabled'}
                            onChange={(value) =>
                              props.model.handleLevelWeightChange(option, value)
                            }
                          />
                        </div>
                      </div>
                    )
                  }}
                </For>
              </div>
            </div>
          </Show>
          <div>
            <div class="mb-2 text-sm font-medium text-text-muted">
              {RANDOM_SONG_SELECTOR_COPY.constWeightLabel}
            </div>
            <div class="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
              <For each={props.model.constWeightOptions()}>
                {(chartConst) => {
                  const isEnabled = () => props.model.constWeightEnabled()[chartConst] ?? true
                  const checkboxId = `random-song-const-enabled-${chartConst.replace('.', '-')}`
                  return (
                    <div
                      class="relative flex h-full min-h-32 flex-col gap-2 rounded border p-3"
                      classList={{
                        'border-action-primary bg-action-primary-muted':
                          isEnabled(),
                        'border-border bg-surface-muted': !isEnabled(),
                      }}
                    >
                      <label
                        for={checkboxId}
                        class="absolute inset-0 z-10 cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring"
                      >
                        <span class="sr-only">{chartConst}</span>
                      </label>
                      <div class="pointer-events-none relative z-20">
                        <RandomSongCheckbox
                          id={checkboxId}
                          checked={isEnabled()}
                          label={chartConst}
                          onChange={(enabled) =>
                            props.model.handleConstWeightEnabledChange(chartConst, enabled)
                          }
                        />
                      </div>
                      <div class="pointer-events-auto relative z-20 mt-auto">
                        <RandomSongWeightField
                          id={`random-song-const-weight-${chartConst.replace('.', '-')}`}
                          label={RANDOM_SONG_SELECTOR_FIELD_LABELS.drawRate}
                          value={
                            props.model.constWeights()[chartConst] ??
                            RANDOM_SONG_SELECTOR_DEFAULTS.defaultWeight
                          }
                          percentLabel={props.model.constWeightPercentLabel(chartConst)}
                          disabled={!isEnabled()}
                          onChange={(value) =>
                            props.model.handleConstWeightChange(chartConst, value)
                          }
                        />
                      </div>
                    </div>
                  )
                }}
              </For>
            </div>
          </div>
        </div>
      </section>
    </AppDialog>
  )
}

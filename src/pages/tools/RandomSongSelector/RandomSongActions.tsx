import { AlertDialog } from '@kobalte/core/alert-dialog'
import Dices from 'lucide-solid/icons/dices'
import RotateCcw from 'lucide-solid/icons/rotate-ccw'
import { type JSX, Show } from 'solid-js'
import { AppButton, getAppButtonClass } from '../../../components/common/AppButton'
import { RANDOM_SONG_SELECTOR_COPY } from '../randomSongSelector.constants'

type RandomSongActionsProps = {
  validationMessage: string | null
  candidateCount: number
  /** 楽曲一覧の再取得中など、条件に関係なく選曲を止める場合は true。 */
  drawDisabled: boolean
  onReset: () => void
  onDraw: () => void
  /** ダイアログを閉じた後のフォーカス先にも使うクリアボタン。 */
  resetButtonRef: (element: HTMLButtonElement) => void
}

/**
 * 候補数と、抽選・条件クリアの操作を表示する。
 * @param props - 候補数、選曲の制限理由と停止状態、各操作とクリアボタンの参照。
 * @returns 候補数、選曲ボタン、初期化の確認ダイアログ。
 */
export const RandomSongActions = (props: RandomSongActionsProps): JSX.Element => (
  <div>
    <Show when={props.validationMessage}>
      {(message) => (
        <p role="status" class="text-sm text-danger mb-1 text-right">
          {message()}
        </p>
      )}
    </Show>
    <div class="flex flex-wrap items-center gap-2 lg:justify-end">
      <p class="flex-1 text-sm text-text-muted">
        {RANDOM_SONG_SELECTOR_COPY.candidateCountLabel}:{' '}
        <span class="font-medium tabular-nums text-text">
          {props.candidateCount.toLocaleString('ja-JP')}
        </span>
        曲
      </p>
      <AlertDialog>
        <AlertDialog.Trigger
          as="button"
          type="button"
          ref={props.resetButtonRef}
          class={getAppButtonClass({
            variant: 'dangerOutline',
            class: 'min-h-10 rounded-md',
          })}
        >
          <RotateCcw size={16} aria-hidden="true" />
          {RANDOM_SONG_SELECTOR_COPY.resetButtonLabel}
        </AlertDialog.Trigger>
        <AlertDialog.Portal>
          <AlertDialog.Overlay class="fixed inset-0 z-50 bg-overlay" />
          <AlertDialog.Content class="fixed left-1/2 top-1/2 z-60 w-[90vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-lg bg-surface p-6 shadow-lg">
            <AlertDialog.Title class="mb-2 text-lg font-bold">
              {RANDOM_SONG_SELECTOR_COPY.resetConfirmTitle}
            </AlertDialog.Title>
            <AlertDialog.Description class="mb-4 text-sm text-text-muted">
              {RANDOM_SONG_SELECTOR_COPY.resetConfirmDescription}
            </AlertDialog.Description>
            <div class="flex justify-end gap-2">
              <AlertDialog.CloseButton
                as="button"
                class={getAppButtonClass({ variant: 'secondary' })}
              >
                {RANDOM_SONG_SELECTOR_COPY.resetCancelLabel}
              </AlertDialog.CloseButton>
              <AlertDialog.CloseButton
                as="button"
                class={getAppButtonClass({ variant: 'danger' })}
                onClick={props.onReset}
              >
                {RANDOM_SONG_SELECTOR_COPY.resetConfirmLabel}
              </AlertDialog.CloseButton>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog>
      <AppButton
        variant="primary"
        class="min-h-10 rounded-md"
        disabled={
          props.drawDisabled || props.validationMessage !== null || props.candidateCount === 0
        }
        onClick={props.onDraw}
        leftIcon={<Dices size={16} aria-hidden="true" />}
      >
        {RANDOM_SONG_SELECTOR_COPY.drawButtonLabel}
      </AppButton>
    </div>
  </div>
)

import assert from 'node:assert/strict'
import test from 'node:test'
import { scrollToUserProfileContent, scrollToUserProfileTabsStickyStart } from './userProfileScroll'

test('プロフィール画面を下へスクロールしている場合は画面先頭へ戻す', () => {
  // Given
  const originalDocument = globalThis.document
  let scrollOptions: ScrollToOptions | undefined
  const scrollTarget = {
    scrollTop: 500,
    scrollTo: (options: ScrollToOptions) => {
      scrollOptions = options
    },
  }
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: { getElementById: (id: string) => (id === 'app-main' ? scrollTarget : null) },
  })

  try {
    // When
    scrollToUserProfileContent()

    // Then
    assert.deepEqual(scrollOptions, { top: 0, behavior: 'auto' })
  } finally {
    Object.defineProperty(globalThis, 'document', {
      configurable: true,
      value: originalDocument,
    })
  }
})

test('スクロール位置が先頭の場合はスクロールしないこと', () => {
  // Given
  const originalDocument = globalThis.document
  let called = false
  const scrollTarget = {
    scrollTop: 0,
    scrollTo: () => {
      called = true
    },
  }
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: { getElementById: (id: string) => (id === 'app-main' ? scrollTarget : null) },
  })

  try {
    // When
    scrollToUserProfileContent()

    // Then
    assert.equal(called, false)
  } finally {
    Object.defineProperty(globalThis, 'document', {
      configurable: true,
      value: originalDocument,
    })
  }
})

test('スクロール対象が存在しない場合は何もしないこと', () => {
  // Given
  const originalDocument = globalThis.document
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: { getElementById: () => null },
  })

  try {
    // When & Then
    assert.doesNotThrow(() => scrollToUserProfileContent())
  } finally {
    Object.defineProperty(globalThis, 'document', {
      configurable: true,
      value: originalDocument,
    })
  }
})

/**
 * `#app-main` と目印要素のモックを用意してテスト本体を実行する。
 *
 * @param scrollTop - `#app-main` の現在の縦スクロール位置。
 * @param anchorTop - 目印要素の画面上の上端位置（`#app-main` の上端は 0）。
 * @param run - 目印要素と記録されたスクロール指定を受け取るテスト本体。
 */
const withStickyAnchor = (
  scrollTop: number,
  anchorTop: number,
  run: (anchor: HTMLElement, scrollCalls: ScrollToOptions[]) => void
) => {
  const originalDocument = globalThis.document
  const scrollCalls: ScrollToOptions[] = []
  const scrollTarget = {
    scrollTop,
    getBoundingClientRect: () => ({ top: 0 }),
    scrollTo: (options: ScrollToOptions) => {
      scrollCalls.push(options)
    },
  }
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: { getElementById: (id: string) => (id === 'app-main' ? scrollTarget : null) },
  })
  const anchor = { getBoundingClientRect: () => ({ top: anchorTop }) } as HTMLElement

  try {
    run(anchor, scrollCalls)
  } finally {
    Object.defineProperty(globalThis, 'document', {
      configurable: true,
      value: originalDocument,
    })
  }
}

test('タブ一覧が固定表示中の場合は固定され始める位置まで戻すこと', () => {
  // Given: 本来の位置が 400px のタブ一覧を越えて 3000px までスクロールしている
  withStickyAnchor(3000, -2600, (anchor, scrollCalls) => {
    // When
    const result = scrollToUserProfileTabsStickyStart(anchor)

    // Then
    assert.equal(result, 400)
    assert.deepEqual(scrollCalls, [{ top: 400, behavior: 'auto' }])
  })
})

test('タブ一覧が固定されていない場合は現在位置を維持すること', () => {
  // Given: 本来の位置が 400px のタブ一覧より上の 100px にいる
  withStickyAnchor(100, 300, (anchor, scrollCalls) => {
    // When
    const result = scrollToUserProfileTabsStickyStart(anchor)

    // Then
    assert.equal(result, 100)
    assert.deepEqual(scrollCalls, [])
  })
})

import assert from 'node:assert/strict'
import test from 'node:test'
import {
  RATING_IMAGE_OPTIONS_DEFAULT,
  RATING_IMAGE_OPTIONS_STORAGE_KEY,
  RATING_IMAGE_V2_OPTIONS_OPEN_DEFAULT,
  RATING_IMAGE_V2_OPTIONS_OPEN_STORAGE_KEY,
  RATING_JACKETS_VISIBLE_DEFAULT,
  RATING_JACKETS_VISIBLE_STORAGE_KEY,
  readRatingImageOptions,
  readRatingImageV2OptionsOpen,
  readRatingJacketsVisible,
  saveRatingImageOptions,
  saveRatingImageV2OptionsOpen,
  saveRatingJacketsVisible,
} from './ratingImageOptionsStorage'

/**
 * テスト中だけ window.localStorage を差し替える。
 *
 * @param localStorage - 差し込む localStorage 相当オブジェクト。
 * @param run - 差し替え中に実行する処理。
 * @returns なし。
 */
const withMockedLocalStorage = (
  localStorage: {
    getItem?: (key: string) => string | null
    setItem?: (key: string, value: string) => void
  },
  run: () => void
): void => {
  const previousWindow = globalThis.window
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { localStorage },
  })

  try {
    run()
  } finally {
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: previousWindow,
    })
  }
}

test('保存済みの開閉状態を読み取ること', () => {
  // Given: キーを区別するメモリ上のStorage。
  const stored = new Map<string, string>()
  withMockedLocalStorage(
    {
      getItem: (key) => stored.get(key) ?? null,
      setItem: (key, value) => {
        stored.set(key, value)
      },
    },
    () => {
      // When: 閉じた状態を保存し、同じStorageから読み戻す。
      saveRatingImageV2OptionsOpen(false)
      const result = readRatingImageV2OptionsOpen()

      // Then: 閉じた状態になる。
      assert.equal(result, false)
    }
  )
})

test('未設定や不正値は既定の開いた状態を返すこと', () => {
  // Given: 未設定と不正値。
  for (const stored of [null, 'yes']) {
    withMockedLocalStorage(
      {
        getItem: () => stored,
      },
      () => {
        // When: 開閉状態を読み取る。
        const result = readRatingImageV2OptionsOpen()

        // Then: 既定値になる。
        assert.equal(result, RATING_IMAGE_V2_OPTIONS_OPEN_DEFAULT)
        assert.equal(result, true)
      }
    )
  }
})

test('localStorageを読み取れない場合は既定値を返すこと', () => {
  // Given: 読み取りが失敗する。
  withMockedLocalStorage(
    {
      getItem: () => {
        throw new Error('blocked')
      },
    },
    () => {
      // When: 開閉状態を読み取る。
      const result = readRatingImageV2OptionsOpen()

      // Then: 例外を投げず既定値になる。
      assert.equal(result, RATING_IMAGE_V2_OPTIONS_OPEN_DEFAULT)
    }
  )
})

test('開閉状態をlocalStorageへ保存すること', () => {
  // Given: 保存先を記録できる localStorage。
  const stored = new Map<string, string>()

  withMockedLocalStorage(
    {
      setItem: (key, value) => {
        stored.set(key, value)
      },
    },
    () => {
      // When: 閉じた状態を保存する。
      saveRatingImageV2OptionsOpen(false)

      // Then: 所定キーへ文字列で保存される。
      assert.equal(stored.get(RATING_IMAGE_V2_OPTIONS_OPEN_STORAGE_KEY), 'false')
    }
  )
})

test('localStorageへ保存できない場合でも例外を投げないこと', () => {
  // Given: 保存が失敗する。
  withMockedLocalStorage(
    {
      setItem: () => {
        throw new Error('blocked')
      },
    },
    () => {
      // When / Then: 例外を投げない。
      assert.doesNotThrow(() => saveRatingImageV2OptionsOpen(true))
    }
  )
})

test('保存済みの画像化設定を読み戻すこと', () => {
  // Given: キーを区別するメモリ上のStorage。
  const stored = new Map<string, string>()
  const options = {
    version: 'v1',
    showLatestUpdateBadge: false,
    applyPossession: false,
    hidePlayerLevel: true,
    hideClassEmblem: true,
  } as const

  withMockedLocalStorage(
    {
      getItem: (key) => stored.get(key) ?? null,
      setItem: (key, value) => {
        stored.set(key, value)
      },
    },
    () => {
      // When: 設定を保存し、同じStorageから読み戻す。
      saveRatingImageOptions(options)
      const result = readRatingImageOptions()

      // Then: 保存した設定になる。
      assert.ok(stored.has(RATING_IMAGE_OPTIONS_STORAGE_KEY))
      assert.deepEqual(result, options)
    }
  )
})

test('画像化設定の未設定・壊れたJSON・不正な項目は既定値で補うこと', () => {
  // Given: 未設定、壊れたJSON、JSONのnull、型が合わない項目と欠けた項目。
  const cases: [string | null, object][] = [
    [null, RATING_IMAGE_OPTIONS_DEFAULT],
    ['{', RATING_IMAGE_OPTIONS_DEFAULT],
    ['null', RATING_IMAGE_OPTIONS_DEFAULT],
    [
      JSON.stringify({ version: 2, hidePlayerLevel: 'yes', hideClassEmblem: true }),
      { ...RATING_IMAGE_OPTIONS_DEFAULT, hideClassEmblem: true },
    ],
  ]

  for (const [stored, expected] of cases) {
    withMockedLocalStorage({ getItem: () => stored }, () => {
      // When: 設定を読み取る。
      const result = readRatingImageOptions()

      // Then: 正しい項目だけ反映され、残りは既定値になる。
      assert.deepEqual(result, expected)
    })
  }
})

test('ジャケット画像表示を保存して読み戻し、未設定なら表示にすること', () => {
  // Given: キーを区別するメモリ上のStorage。
  const stored = new Map<string, string>()
  withMockedLocalStorage(
    {
      getItem: (key) => stored.get(key) ?? null,
      setItem: (key, value) => {
        stored.set(key, value)
      },
    },
    () => {
      // When: 未設定で読み、非表示を保存して読み戻す。
      const initial = readRatingJacketsVisible()
      saveRatingJacketsVisible(false)

      // Then: 未設定は表示、保存後は非表示になる。
      assert.equal(initial, RATING_JACKETS_VISIBLE_DEFAULT)
      assert.equal(stored.get(RATING_JACKETS_VISIBLE_STORAGE_KEY), 'false')
      assert.equal(readRatingJacketsVisible(), false)
    }
  )
})

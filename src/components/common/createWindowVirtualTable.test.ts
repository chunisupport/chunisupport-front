import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import test from 'node:test'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

const BROWSER_SOLID_TEST_SETUP = `
import assert from 'node:assert/strict'
import { createRoot, createSignal } from 'solid-js'
import { createWindowVirtualTable } from './src/components/common/createWindowVirtualTable.ts'

const nextTask = () => new Promise((resolve) => setTimeout(resolve, 0))

class FakeResizeObserver {
  constructor(callback) {
    this.callback = callback
  }

  observe(element) {
    this.callback([
      {
        borderBoxSize: [
          {
            inlineSize: element.offsetWidth ?? 100,
            blockSize: element.offsetHeight ?? 100,
          },
        ],
      },
    ])
  }

  unobserve() {}

  disconnect() {
    globalThis.__resizeObserverDisconnectCount =
      (globalThis.__resizeObserverDisconnectCount ?? 0) + 1
  }
}

const fakeWindow = {
  ResizeObserver: FakeResizeObserver,
  addEventListener() {},
  removeEventListener() {},
  requestAnimationFrame: (callback) => setTimeout(callback, 0),
  cancelAnimationFrame: (id) => clearTimeout(id),
  setTimeout,
  clearTimeout,
  performance: { now: () => Date.now() },
}
const fakeDocument = {
  documentElement: { scrollHeight: 1000, clientHeight: 100 },
  defaultView: fakeWindow,
}

globalThis.document = {
  getElementById: () => null,
  ...fakeDocument,
}
globalThis.window = fakeWindow
globalThis.ResizeObserver = FakeResizeObserver

const createFakeScrollElement = (scrollTop = 40) => {
  const scrollElement = {
    scrollCalls: [],
    scrollTop,
    scrollHeight: 1000,
    clientHeight: 100,
    offsetHeight: 100,
    offsetWidth: 100,
    ownerDocument: fakeDocument,
    getBoundingClientRect: () => ({ top: 10, height: 100, width: 100 }),
    scrollTo: (options) => {
      scrollElement.scrollCalls.push(options)
      scrollElement.scrollTop = options.top
    },
    addEventListener() {},
    removeEventListener() {},
  }
  return scrollElement
}

const createFakeElement = (top, height = 30) => ({
  offsetHeight: height,
  offsetWidth: 100,
  getBoundingClientRect: () => ({ top, height, width: 100 }),
})
`

/**
 * browser条件のSolidJSテストスクリプトを独立したNode.jsプロセスで実行する。
 * @param testScript 共通セットアップの後に実行するテスト本体。
 * @returns 子プロセスの完了を表すPromise。
 */
const runBrowserSolidTest = async (testScript: string) => {
  const { stderr } = await execFileAsync(
    process.execPath,
    [
      '--conditions=browser',
      '--import',
      './scripts/register-ts-extension-loader.mjs',
      '--disable-warning=ExperimentalWarning',
      '--input-type=module',
      '--eval',
      `${BROWSER_SOLID_TEST_SETUP}\n${testScript}`,
    ],
    { cwd: process.cwd() }
  )

  assert.equal(stderr, '')
}

/** browser条件で確認する仮想テーブルの挙動。 */
const BROWSER_SOLID_TEST_CASES = [
  {
    name: 'createWindowVirtualTableは本文位置からscrollMarginを算出すること',
    script: `
await new Promise((resolve) =>
  createRoot(async (dispose) => {
    const [rowCount] = createSignal(3)
    const scrollElement = createFakeScrollElement(40)
    const table = createWindowVirtualTable({
      rowCount,
      rowHeight: 10,
      getScrollElement: () => scrollElement,
    })

    table.setTableBodyRef(createFakeElement(25))
    table.setTableContainerRef(createFakeElement(20))

    // When: レイアウト監視とmicrotaskを反映する
    await nextTask()
    await nextTask()

    // Then: 本文top - scroll要素top + scrollTop がscrollMarginになる
    assert.equal(table.scrollMargin(), 15)
    dispose()
    resolve()
  })
)
`,
  },
  {
    name: 'createWindowVirtualTableのresetToTopは先頭へスクロールすること',
    script: `
await new Promise((resolve) =>
  createRoot(async (dispose) => {
    const [rowCount] = createSignal(3)
    const scrollElement = createFakeScrollElement(120)
    const table = createWindowVirtualTable({
      rowCount,
      rowHeight: 10,
      getScrollElement: () => scrollElement,
    })

    table.setTableBodyRef(createFakeElement(25))
    table.setTableContainerRef(createFakeElement(20))
    await nextTask()

    // When: 先頭スクロールを要求する
    table.resetToTop()
    await nextTask()
    await nextTask()

    // Then: スクロール位置が先頭へ戻る
    assert.equal(scrollElement.scrollTop, 0)
    dispose()
    resolve()
  })
)
`,
  },
  {
    name: 'initialOffset指定時は初回アタッチでその位置へスクロールし先頭リセットしないこと',
    script: `
await new Promise((resolve) =>
  createRoot(async (dispose) => {
    const [rowCount] = createSignal(3)
    const scrollElement = createFakeScrollElement(0)
    const table = createWindowVirtualTable({
      rowCount,
      rowHeight: 10,
      resetOnRowCountChange: true,
      initialOffset: 120,
      getScrollElement: () => scrollElement,
    })

    table.setTableBodyRef(createFakeElement(25))
    table.setTableContainerRef(createFakeElement(20))

    // When: 初回マウントのeffectを反映する
    await nextTask()
    await nextTask()

    // Then: 指定オフセットを維持する
    assert.equal(scrollElement.scrollTop, 120)
    dispose()
    resolve()
  })
)
`,
  },
  {
    name: 'resetOnRowCountChange有効時は同じ行数の再計算では先頭へスクロールしないこと',
    script: `
await new Promise((resolve) =>
  createRoot(async (dispose) => {
    const [rows, setRows] = createSignal([1, 2, 3])
    const scrollElement = createFakeScrollElement(120)
    const table = createWindowVirtualTable({
      rowCount: () => rows().length,
      rowHeight: 10,
      resetOnRowCountChange: true,
      getScrollElement: () => scrollElement,
    })

    table.setTableBodyRef(createFakeElement(25))
    table.setTableContainerRef(createFakeElement(20))
    await nextTask()
    await nextTask()
    scrollElement.scrollTop = 120
    const callCountBeforeSameLengthUpdate = scrollElement.scrollCalls.length

    // When: 行数は同じまま配列だけ更新する
    setRows([4, 5, 6])
    await nextTask()
    await nextTask()

    // Then: 先頭スクロールしない
    assert.equal(scrollElement.scrollCalls.length, callCountBeforeSameLengthUpdate)
    assert.equal(scrollElement.scrollTop, 120)
    dispose()
    resolve()
  })
)
`,
  },
  {
    name: 'resetOnRowCountChange有効時は行数変化で先頭へスクロールすること',
    script: `
await new Promise((resolve) =>
  createRoot(async (dispose) => {
    const [rowCount, setRowCount] = createSignal(3)
    const scrollElement = createFakeScrollElement(120)
    const table = createWindowVirtualTable({
      rowCount,
      rowHeight: 10,
      resetOnRowCountChange: true,
      getScrollElement: () => scrollElement,
    })

    table.setTableBodyRef(createFakeElement(25))
    table.setTableContainerRef(createFakeElement(20))
    await nextTask()
    await nextTask()
    scrollElement.scrollTop = 120
    const callCountBeforeRowCountChange = scrollElement.scrollCalls.length

    // When: フィルター適用などで行数が変化する
    setRowCount(1)
    await nextTask()
    await nextTask()

    // Then: 先頭スクロールが要求される
    assert.equal(scrollElement.scrollCalls.length, callCountBeforeRowCountChange + 1)
    dispose()
    resolve()
  })
)
`,
  },
  {
    name: 'resetOnRowCountChange有効時は行数変化で先頭行が表示領域の上端に来る位置へスクロールすること',
    script: `
const view = createRoot((dispose) => {
  const [rowCount, setRowCount] = createSignal(100)
  const scrollElement = createFakeScrollElement(0)
  scrollElement.scrollHeight = 10000
  const table = createWindowVirtualTable({
    rowCount,
    rowHeight: 10,
    initialOffset: 500,
    resetOnRowCountChange: true,
    getScrollElement: () => scrollElement,
  })
  // Given: 本文の上端はスクロール領域の内容先頭から15pxの位置にあり、先頭行より下まで読み進めている
  table.setTableBodyRef({
    getBoundingClientRect: () => ({ top: 25 - scrollElement.scrollTop }),
  })
  table.setTableContainerRef(createFakeElement(20))
  return { dispose, setRowCount, scrollElement, table }
})
await nextTask()
await nextTask()
assert.equal(view.scrollElement.scrollTop, 500)
const callCountBeforeRowCountChange = view.scrollElement.scrollCalls.length

// When: フィルター適用などで行数が変化する
view.setRowCount(50)
await nextTask()
await nextTask()

// Then: 先頭行の位置 (本文の上端) へのスクロールが1回だけ要求される
assert.deepEqual(
  view.scrollElement.scrollCalls.slice(callCountBeforeRowCountChange).map((call) => call.top),
  [15]
)
assert.equal(view.scrollElement.scrollTop, 15)
view.dispose()
`,
  },
  {
    name: 'virtualRowsは現在の行数を超えた仮想行を除外すること',
    script: `
await new Promise((resolve) =>
  createRoot(async (dispose) => {
    const [rowCount, setRowCount] = createSignal(3)
    const scrollElement = createFakeScrollElement(0)
    const table = createWindowVirtualTable({
      rowCount,
      rowHeight: 10,
      resetOnRowCountChange: true,
      getScrollElement: () => scrollElement,
    })

    table.setTableBodyRef(createFakeElement(25))
    table.setTableContainerRef(createFakeElement(20))
    await nextTask()
    await nextTask()

    // When: 行数が仮想化済み範囲より少なくなる
    setRowCount(1)
    await nextTask()
    await nextTask()

    // Then: 現在の行数に収まる仮想行だけが返る
    assert.deepEqual(
      table.virtualRows().map((virtualRow) => virtualRow.index),
      [0]
    )
    dispose()
    resolve()
  })
)
`,
  },
  {
    name: '非表示テーブルは初期化と行数変更で共有スクロール領域を動かさない',
    script: `
const view = createRoot((dispose) => {
  const [rowCount, setRowCount] = createSignal(100)
  const [enabled, setEnabled] = createSignal(false)
  const scrollElement = createFakeScrollElement(640)
  const table = createWindowVirtualTable({
    rowCount,
    rowHeight: 10,
    enabled,
    initialOffset: () => scrollElement.scrollTop,
    resetOnRowCountChange: true,
    getScrollElement: () => scrollElement,
  })
  table.setTableBodyRef(createFakeElement(25))
  table.setTableContainerRef(createFakeElement(20))
  return { dispose, setRowCount, setEnabled, scrollElement, table }
})
await nextTask()
view.setRowCount(50)
await nextTask()
assert.deepEqual(view.scrollElement.scrollCalls, [])
assert.equal(view.scrollElement.scrollTop, 640)

view.setEnabled(true)
await nextTask()
await nextTask()
assert.equal(view.scrollElement.scrollTop, 640)
assert.ok(view.table.virtualRows().length > 0)

view.setEnabled(false)
await nextTask()
view.scrollElement.scrollTop = 240
view.setEnabled(true)
await nextTask()
await nextTask()
assert.equal(view.scrollElement.scrollTop, 240)
view.dispose()
`,
  },
  {
    name: 'スクロール要素がない場合はscrollMarginを更新しないこと',
    script: `
await new Promise((resolve) =>
  createRoot(async (dispose) => {
    // Given: スクロール要素がなく本文だけあるテーブル
    const [rowCount] = createSignal(3)
    const table = createWindowVirtualTable({
      rowCount,
      rowHeight: 10,
      getScrollElement: () => null,
    })
    table.setTableBodyRef(createFakeElement(25))
    table.setTableContainerRef(createFakeElement(20))

    // When: レイアウト監視とmicrotaskを反映する
    await nextTask()
    await nextTask()

    // Then: scrollMarginは初期値のままになる
    assert.equal(table.scrollMargin(), 0)
    dispose()
    resolve()
  })
)
`,
  },
  {
    name: '本文位置の差がちょうど1pxのときscrollMarginを更新すること',
    script: `
await new Promise((resolve) =>
  createRoot(async (dispose) => {
    // Given: 差が1pxになる配置のテーブル
    const [rowCount] = createSignal(3)
    const scrollElement = createFakeScrollElement(0)
    const table = createWindowVirtualTable({
      rowCount,
      rowHeight: 10,
      getScrollElement: () => scrollElement,
    })
    table.setTableBodyRef(createFakeElement(11))
    table.setTableContainerRef(createFakeElement(20))

    // When: レイアウト監視とmicrotaskを反映する
    await nextTask()
    await nextTask()

    // Then: 1pxの差でも更新される
    assert.equal(table.scrollMargin(), 1)
    dispose()
    resolve()
  })
)
`,
  },
  {
    name: '予約された次フレームの更新で変わった本文位置を反映すること',
    script: `
await new Promise((resolve) =>
  createRoot(async (dispose) => {
    // Given: 初期位置が確定したテーブル
    const [rowCount] = createSignal(3)
    const scrollElement = createFakeScrollElement(0)
    const table = createWindowVirtualTable({
      rowCount,
      rowHeight: 10,
      getScrollElement: () => scrollElement,
    })
    let bodyTop = 25
    table.setTableBodyRef({
      offsetHeight: 30,
      offsetWidth: 100,
      getBoundingClientRect: () => ({ top: bodyTop, height: 30, width: 100 }),
    })
    table.setTableContainerRef(createFakeElement(20))
    const nextMicrotask = () => new Promise((done) => queueMicrotask(done))
    await nextMicrotask()
    await nextMicrotask()
    assert.equal(table.scrollMargin(), 15)

    // When: 次フレームの更新を待つ間に本文位置が変わる
    bodyTop = 35
    await nextTask()
    await nextTask()

    // Then: 予約された更新で新しい位置が反映される
    assert.equal(table.scrollMargin(), 25)
    dispose()
    resolve()
  })
)
`,
  },
  {
    name: '破棄時は予約中の次フレーム更新を取り消すこと',
    script: `
let bodyTop = 25
const view = createRoot((dispose) => {
  // Given: 更新が次フレームに予約されたテーブル
  const [rowCount] = createSignal(3)
  const scrollElement = createFakeScrollElement(0)
  const table = createWindowVirtualTable({
    rowCount,
    rowHeight: 10,
    getScrollElement: () => scrollElement,
  })
  table.setTableBodyRef({
    offsetHeight: 30,
    offsetWidth: 100,
    getBoundingClientRect: () => ({ top: bodyTop, height: 30, width: 100 }),
  })
  table.setTableContainerRef(createFakeElement(20))
  return { dispose, table }
})
const nextMicrotask = () => new Promise((done) => queueMicrotask(done))
await nextMicrotask()
await nextMicrotask()
assert.equal(view.table.scrollMargin(), 15)

// When: 予約された更新が動く前に破棄する
bodyTop = 35
view.dispose()
await nextTask()
await nextTask()

// Then: 破棄後の更新で位置は変わらない
assert.equal(view.table.scrollMargin(), 15)
`,
  },
  {
    name: '非同期に行が揃った仮想テーブルで深い位置を復元し、末尾付近の行を描画する',
    script: `
const view = createRoot((dispose) => {
  const [rowCount, setRowCount] = createSignal(0)
  const [enabled, setEnabled] = createSignal(false)
  const scrollElement = createFakeScrollElement(0)
  scrollElement.scrollHeight = 10000
  const table = createWindowVirtualTable({
    rowCount,
    rowHeight: 10,
    enabled,
    initialOffset: 9500,
    resetOnRowCountChange: true,
    getScrollElement: () => scrollElement,
  })
  table.setTableBodyRef({
    getBoundingClientRect: () => ({ top: 10 - scrollElement.scrollTop }),
  })
  table.setTableContainerRef(createFakeElement(10))
  return { dispose, setRowCount, setEnabled, scrollElement, table }
})
await nextTask()
view.setRowCount(1000)
await nextTask()
view.setEnabled(true)
await nextTask()
await nextTask()
assert.equal(view.scrollElement.scrollTop, 9500)
assert.equal(view.table.scrollMargin(), 0)
assert.ok(view.table.virtualRows().some((row) => row.index === 950))
view.dispose()
`,
  },
] as const

for (const { name, script } of BROWSER_SOLID_TEST_CASES) {
  test(name, async () => {
    await runBrowserSolidTest(script)
  })
}

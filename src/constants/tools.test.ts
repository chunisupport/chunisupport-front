import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CHART_CONSTANT_CALCULATOR_PATH,
  CHART_STATS_PATH,
  FRIEND_VS_PATH,
  LOCKED_SONG_DISCOVERY_PATH,
  ONLINE_WEAK_CHART_INSPECTOR_PATH,
  RANDOM_SONG_SELECTOR_PATH,
  RATING_CALCULATOR_PATH,
  UNI_FILL_MATRIX_PATH,
  VERSION_CONQUEST_PATH,
  WEAK_CHART_INSPECTOR_PATH,
} from './routes'
import { STAFF_ROLES } from './staffRoles'
import {
  API_INDEPENDENT_TOOL_LINKS,
  getToolLink,
  isApiIndependentToolPath,
  isPublicToolLink,
  isToolLinkListed,
  TOOL_CATEGORIES,
  TOOL_LINKS,
  type ToolLink,
} from './tools'

const publicTool: ToolLink = {
  title: '公開ツール',
  href: '/tools/public',
  icon: 'chart',
  category: 'analysis',
  description: '公開ツールの説明',
}

const staffOnlyTool: ToolLink = {
  ...publicTool,
  title: 'スタッフ限定ツール',
  href: '/tools/staff-only',
  allowedRoles: STAFF_ROLES,
}

const disabledTool: ToolLink = {
  ...publicTool,
  title: '無効ツール',
  href: '/tools/disabled',
  disabled: true,
}

test('苦手譜面インスペクターは全アカウント種別に表示する公開ツールとして定義されていること', () => {
  // Given
  const tool = getToolLink(WEAK_CHART_INSPECTOR_PATH)

  // When / Then
  assert.equal(isPublicToolLink(tool), true)
  for (const accountType of [undefined, 'PLAYER', 'EDITOR', 'ADMIN', 'EXTDEV'] as const) {
    assert.equal(isToolLinkListed(tool, accountType), true)
  }
})

test('isToolLinkListed は通常ツールをアカウント種別に関係なく表示すること', () => {
  // Given
  const accountTypes = [undefined, 'PLAYER', 'EDITOR', 'ADMIN', 'EXTDEV'] as const

  // When & Then
  for (const accountType of accountTypes) {
    assert.equal(isToolLinkListed(publicTool, accountType), true)
  }
})

test('isToolLinkListed は利用者を限定したツールを許可されたアカウント種別だけに表示すること', () => {
  // Given
  const deniedAccountTypes = [undefined, 'PLAYER', 'EXTDEV'] as const

  // When & Then
  for (const accountType of deniedAccountTypes) {
    assert.equal(isToolLinkListed(staffOnlyTool, accountType), false)
  }
  assert.equal(isToolLinkListed(staffOnlyTool, 'EDITOR'), true)
  assert.equal(isToolLinkListed(staffOnlyTool, 'ADMIN'), true)
})

test('isPublicToolLink は無効または利用者を限定したツールを公開対象外とすること', () => {
  // Given / When / Then
  assert.equal(isPublicToolLink(publicTool), true)
  assert.equal(isPublicToolLink(disabledTool), false)
  assert.equal(isPublicToolLink(staffOnlyTool), false)
})

test('レーティング計算機とバージョン制覇はEDITOR以上に限定したツールとして定義されていること', () => {
  for (const href of [RATING_CALCULATOR_PATH, VERSION_CONQUEST_PATH]) {
    // Given
    const tool = getToolLink(href)

    // When / Then
    assert.deepEqual(tool.allowedRoles, ['ADMIN', 'EDITOR'])
    assert.equal(isPublicToolLink(tool), false)
  }
})

test('未解禁曲ディスカバーは全アカウント種別に表示する公開ツールとして定義されていること', () => {
  // Given
  const lockedSongDiscovery = getToolLink(LOCKED_SONG_DISCOVERY_PATH)

  // When / Then
  assert.equal(lockedSongDiscovery.allowedRoles, undefined)
  assert.equal(isPublicToolLink(lockedSongDiscovery), true)
  for (const accountType of [undefined, 'PLAYER', 'EDITOR', 'ADMIN', 'EXTDEV'] as const) {
    assert.equal(isToolLinkListed(lockedSongDiscovery, accountType), true)
  }
})

test('ランダム選曲と未解禁曲ディスカバーは便利ツールに分類されること', () => {
  // Given
  const utilityCategory = TOOL_CATEGORIES.find((category) => category.id === 'utility')

  // When / Then
  assert.equal(utilityCategory?.title, '便利ツール')
  assert.equal(getToolLink(RANDOM_SONG_SELECTOR_PATH).category, 'utility')
  assert.equal(getToolLink(LOCKED_SONG_DISCOVERY_PATH).category, 'utility')
})

test('ウニ埋めマトリックスは通常ユーザーにも表示する公開ツールとして定義されていること', () => {
  // Given
  const uniFillMatrix = TOOL_LINKS.find((tool) => tool.href === UNI_FILL_MATRIX_PATH)
  const publicTools = TOOL_LINKS.filter(isPublicToolLink)

  // When / Then
  assert.ok(uniFillMatrix)
  assert.equal(uniFillMatrix.title, 'ウニ埋めマトリックス')
  assert.ok(publicTools.includes(uniFillMatrix))
  assert.equal(uniFillMatrix.allowedRoles, undefined)
  assert.equal(isPublicToolLink(uniFillMatrix), true)
  for (const accountType of [undefined, 'PLAYER', 'EDITOR', 'ADMIN', 'EXTDEV'] as const) {
    assert.equal(isToolLinkListed(uniFillMatrix, accountType), true)
  }
})

test('フレンドVSは通常ユーザーにも表示するツールとして定義されていること', () => {
  // Given
  const friendVs = getToolLink(FRIEND_VS_PATH)

  // When / Then
  assert.equal(friendVs.allowedRoles, undefined)
  assert.equal(isPublicToolLink(friendVs), true)
  assert.equal(isToolLinkListed(friendVs, undefined), true)
  assert.equal(isToolLinkListed(friendVs, 'PLAYER'), true)
  assert.equal(isToolLinkListed(friendVs, 'ADMIN'), true)
})

test('苦手譜面インスペクター Online はログインユーザー向けの公開ツールとして定義されていること', () => {
  // Given
  const onlineWeakChartInspector = TOOL_LINKS.find(
    (tool) => tool.href === ONLINE_WEAK_CHART_INSPECTOR_PATH
  )

  // When / Then
  assert.ok(onlineWeakChartInspector)
  assert.equal(onlineWeakChartInspector.allowedRoles, undefined)
  assert.equal(onlineWeakChartInspector.icon, 'globe')
  assert.equal(isPublicToolLink(onlineWeakChartInspector), true)
  assert.equal(isToolLinkListed(onlineWeakChartInspector, undefined), true)
  assert.equal(isToolLinkListed(onlineWeakChartInspector, 'PLAYER'), true)
})

test('レコード統計は公開ツールとして定義されていること', () => {
  // Given
  const chartStats = TOOL_LINKS.find((tool) => tool.href === CHART_STATS_PATH)

  // When / Then
  assert.ok(chartStats)
  assert.equal(isPublicToolLink(chartStats), true)
  assert.equal(isToolLinkListed(chartStats, undefined), true)
  assert.equal(isToolLinkListed(chartStats, 'PLAYER'), true)
  assert.equal(isToolLinkListed(chartStats, 'ADMIN'), true)
  assert.equal(chartStats.icon, 'distribution')
})

test('getToolLink は全ツールパスに対応するツール情報を返すこと', () => {
  // Given / When / Then
  for (const tool of TOOL_LINKS) {
    assert.equal(getToolLink(tool.href), tool)
  }
})

test('getToolLink は未知のパスでエラーをスローすること', () => {
  // Given
  const unknownPath = '/tools/unknown-tool-for-test'

  // When & Then
  assert.throws(() => getToolLink(unknownPath), new Error(`Unknown tool link: ${unknownPath}`))
})

test('メンテナンス中・API接続不能時に利用できるツールは譜面定数計算機だけであること', () => {
  // Given / When
  const hrefs = API_INDEPENDENT_TOOL_LINKS.map((tool) => tool.href)

  // Then
  assert.deepEqual(hrefs, [CHART_CONSTANT_CALCULATOR_PATH])
  assert.equal(isApiIndependentToolPath(CHART_CONSTANT_CALCULATOR_PATH), true)
  assert.equal(isApiIndependentToolPath(RANDOM_SONG_SELECTOR_PATH), false)
})

test('メンテナンス中・API接続不能時に利用できるツールはすべて公開ツールであること', () => {
  // Given / When / Then
  for (const tool of API_INDEPENDENT_TOOL_LINKS) {
    assert.equal(isPublicToolLink(tool), true)
  }
})

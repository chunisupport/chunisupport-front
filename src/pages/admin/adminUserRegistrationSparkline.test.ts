import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildRegistrationSparklineGeometry,
  formatSparklineDateLabel,
  resolveNearestSparklineIndex,
  SPARKLINE_VIEWBOX,
} from './adminUserRegistrationSparkline.ts'

test('空配列の場合はスパークラインジオメトリを null で返す', () => {
  // Given
  const entries = [] as const

  // When
  const result = buildRegistrationSparklineGeometry(entries)

  // Then
  assert.equal(result, null)
})

test('複数日の登録者数から最小値・最大値に応じた座標とパスを生成する', () => {
  // Given
  const entries = [
    { date: '2026-11-01', count: 0 },
    { date: '2026-11-02', count: 10 },
    { date: '2026-11-03', count: 5 },
  ]

  // When
  const result = buildRegistrationSparklineGeometry(entries)

  // Then
  assert.ok(result !== null)
  assert.deepEqual(
    result.points.map(({ x, y }) => ({ x, y })),
    [
      { x: 0, y: SPARKLINE_VIEWBOX.height - SPARKLINE_VIEWBOX.paddingBottom },
      { x: 50, y: SPARKLINE_VIEWBOX.paddingTop },
      {
        x: 100,
        y:
          SPARKLINE_VIEWBOX.height -
          SPARKLINE_VIEWBOX.paddingBottom -
          (SPARKLINE_VIEWBOX.height -
            SPARKLINE_VIEWBOX.paddingTop -
            SPARKLINE_VIEWBOX.paddingBottom) /
            2,
      },
    ]
  )
  assert.equal(result.linePath, 'M 0,94 L 50,38 L 100,66')
  assert.equal(result.areaPath, 'M 0,100 L 0,94 L 50,38 L 100,66 L 100,100 Z')
})

test('全日0人の場合は下端のフラットな線として計算する', () => {
  // Given
  const entries = [
    { date: '2026-11-01', count: 0 },
    { date: '2026-11-02', count: 0 },
  ]

  // When
  const result = buildRegistrationSparklineGeometry(entries)

  // Then
  assert.ok(result !== null)
  assert.equal(result.points[0].y, SPARKLINE_VIEWBOX.height - SPARKLINE_VIEWBOX.paddingBottom)
  assert.equal(result.points[1].y, SPARKLINE_VIEWBOX.height - SPARKLINE_VIEWBOX.paddingBottom)
})

test('1日分のみの場合は中央点と水平パスを生成する', () => {
  // Given
  const entries = [{ date: '2026-11-01', count: 4 }]

  // When
  const result = buildRegistrationSparklineGeometry(entries)

  // Then
  assert.ok(result !== null)
  assert.equal(result.points.length, 1)
  assert.equal(result.points[0].x, 50)
  assert.equal(result.points[0].y, SPARKLINE_VIEWBOX.paddingTop)
  assert.equal(result.linePath, 'M 0,38 L 100,38')
})

test('ポインタX座標から最も近いデータ点インデックスを範囲内にクランプして返す', () => {
  // Given & When & Then
  assert.equal(resolveNearestSparklineIndex(-10, 300, 30), 0)
  assert.equal(resolveNearestSparklineIndex(0, 300, 30), 0)
  assert.equal(resolveNearestSparklineIndex(150, 300, 3), 1)
  assert.equal(resolveNearestSparklineIndex(350, 300, 30), 29)
  assert.equal(resolveNearestSparklineIndex(100, 300, 0), null)
})

test('YYYY-MM-DD 形式の日付を MM/DD へ整形し、不正値はそのまま返す', () => {
  // Given & When & Then
  assert.equal(formatSparklineDateLabel('2026-11-05'), '11/05')
  assert.equal(formatSparklineDateLabel('invalid'), 'invalid')
})

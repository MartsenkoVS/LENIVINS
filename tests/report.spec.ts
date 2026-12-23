import { test, expect, type Page } from '@playwright/test'

async function fits(page: Page) {
  expect(await page.evaluate(() => {
    const width = document.documentElement.clientWidth
    return Array.from(document.querySelectorAll('body, section, button, dialog[open], input, summary, .team-grid'))
      .filter(el => el.scrollWidth > el.clientWidth + 1 || el.getBoundingClientRect().right > width + 1)
      .map(el => el.tagName + '.' + el.className)
  })).toEqual([])
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await fits(page)
})

test('Навигация, сводка и возврат фокуса из рекомендации', async ({ page }, info) => {
  await expect(page.locator('section')).toHaveCount(6)
  await expect(page.locator('.highlights strong')).toHaveText(['7', '10', '12'])
  await page.screenshot({path: info.outputPath('overview.png'), fullPage: true})
  for (const id of ['flow', 'funnel', 'team', 'overview']) {
    const link = page.locator('a[href="#' + id + '"]')
    await link.click()
    await expect(link).toHaveAttribute('aria-current', 'location')
    await expect(page.locator('#' + id + ' h1, #' + id + ' h2').first()).toBeInViewport()
  }
  const open = page.getByRole('button', { name: 'Показать рекомендацию' })
  const close = page.getByRole('button', { name: 'Закрыть' })
  const dialog = page.getByRole('dialog')
  await open.press('Enter')
  await expect(close).toBeFocused()
  await expect(dialog).toContainText('Сравнить команды')
  await fits(page)
  await page.screenshot({path: info.outputPath('advice.png')})
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(open).toBeFocused()
  await open.click()
  await close.click()
  await expect(dialog).toBeHidden()
})

test('Суточные показатели, выделение периода, раскрытие данных подрядчика', async ({ page }) => {
  for (const [month, warm, hot, comparison] of [
    ['Июнь', '92', '9', 'Первый месяц'],
    ['Июль', '127+38%', '14+55,6%', 'Рост к июню'],
    ['Август', '176+38,6%', '18+28,6%', 'Рост к июлю'],
  ]) {
    const button = page.getByRole('button', { name: month })
    await button.click()
    await expect(button).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('.selected .month')).toHaveText(month)
    await expect(page.locator('.flow-kpi .value')).toHaveText([warm, hot])
    await expect(page.locator('.chart-caption')).toContainText(comparison)
    await expect(page.getByRole('slider')).toHaveValue('7')
    await expect(page.locator('.calculator dd')).toHaveText(['49 ч', '+1 ч', '98%'])
    await fits(page)
  }
  await expect(page.locator('.processing .track-row b')).toHaveText(['6%', '34%'])
  await expect(page.locator('.processing .value')).toHaveText('8 ч 40 мин')
  await expect(page.locator('.alert')).toContainText('65%')
  const details = page.locator('summary')
  await details.press('Enter')
  await expect(page.locator('details dd')).toHaveText(['12', '9,2', '96', '118', '128 мин', '6,2 ч'])
  await expect(page.locator('details dl').first()).toBeVisible()
  await fits(page)
  await details.click()
  await expect(page.locator('details dl').first()).toBeHidden()
  await expect(page.locator('.peak dd')).toHaveText(['обычно 2 дня', 'в среднем 420', '690', '86'])
})

test('Воронка на 100 входов не зависит от месяца', async ({ page }) => {
  for (const [name, values] of [
    ['Горячие', ['100%', '82%', '61%', '43%']],
    ['Тёплые', ['100%', '64%', '18%', '7%']],
  ] as const) {
    await page.getByRole('button', { name }).press('Space')
    await expect(page.locator('#funnel .track-row b')).toHaveText([...values])
    await expect(page.locator('#funnel .track-row').first()).toContainText(name)
    await page.getByRole('button', { name: 'Июнь' }).click()
    await expect(page.locator('#funnel .track-row b')).toHaveText([...values])
    await fits(page)
  }
})

test('Сценарии смены, кнопки, ползунок и крайние значения', async ({ page }, info) => {
  const less = page.getByRole('button', { name: 'Убрать менеджера' })
  const more = page.getByRole('button', { name: 'Добавить менеджера' })
  const slider = page.getByRole('slider', { name: 'Менеджеров в смене' })
  const check = async (count: number, hours: string, status: string, metrics: string[]) => {
    await expect(slider).toHaveValue(String(count))
    await expect(page.locator('.result strong')).toContainText(hours + ' ч')
    await expect(page.locator('.status')).toHaveText(status)
    await expect(page.locator('.calculator dd')).toHaveText(metrics)
    await fits(page)
  }
  await expect(page.locator('.plan dd')).toHaveText(['9 человек', '10 человек', '12 человек'])
  await less.click()
  await check(6, '8', 'Дефицит', ['42 ч', '−6 ч', '114,3%'])
  await more.click()
  await check(7, '6,9', 'Баланс', ['49 ч', '+1 ч', '98%'])
  await slider.press('ArrowRight')
  await check(8, '6', 'Резерв', ['56 ч', '+8 ч', '85,7%'])
  await slider.press('ArrowRight')
  await check(9, '5,3', 'Резерв', ['63 ч', '+15 ч', '76,2%'])
  await slider.press('Home')
  await check(4, '12', 'Дефицит', ['28 ч', '−20 ч', '171,4%'])
  await expect(less).toBeDisabled()
  await page.screenshot({path: info.outputPath('deficit.png')})
  await slider.press('End')
  await check(12, '4', 'Резерв', ['84 ч', '+36 ч', '57,1%'])
  await expect(more).toBeDisabled()
  if (info.project.name === 'mobile') await slider.tap()
  else await slider.click()
  await check(8, '6', 'Резерв', ['56 ч', '+8 ч', '85,7%'])
})

test('Все элементы доступны по Tab в порядке чтения', async ({ page }) => {
  const controls = page.locator('nav a, main button:visible, summary, input')
  await expect(controls).toHaveCount(14)
  for (const control of await controls.all()) {
    await page.keyboard.press('Tab')
    await expect(control).toBeFocused()
    await expect(control).toBeInViewport()
    expect(await control.evaluate(el => getComputedStyle(el).outlineStyle)).not.toBe('none')
  }
})

import { expect, type Page, test } from '@playwright/test';
import { expectAccessible, expectNoSidewaysScroll } from '../support/axe.js';
import { Editor } from '../support/editor.js';
import { createPageViaApi, setUpSite, uniqueId } from '../support/setup.js';
import { siteOrigin } from '../urls.js';

/*
 * TP7a (ADR-038, milestone 2): an offer with a deadline, an installment price list that states its
 * total cost, and a location whose "Chỉ đường" opens Google Maps. The offer counts down on the
 * live page and ends on its own once its deadline has passed.
 */

const MAPS = 'https://maps.app.goo.gl/smilecare123';
const PLANS = ['Gói cơ bản', 'Gói tiêu chuẩn', 'Gói toàn diện'];
const TOTALS = ['18.000.000đ', '34.800.000đ', '54.000.000đ'];

function escaped(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** "Thêm section": opens a category, picks a card and adds it, before the footer. */
async function addSection(page: Page, editor: Editor, category: string, card: string) {
  await editor.structure.getByRole('button', { name: 'Thêm section', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Thêm section' });
  await dialog
    .getByRole('navigation', { name: 'Nhóm section' })
    .getByRole('button', { name: new RegExp(`^${escaped(category)}`) })
    .click();
  await dialog.getByRole('button', { name: new RegExp(`^${escaped(card)}`) }).click();
  await dialog.getByRole('button', { name: `Thêm “${card}”` }).click();
  await expect(dialog).toBeHidden();
}

/** A day 20 days from now in Vietnam, "YYYY-MM-DD". */
function deadlineAhead(): string {
  const vietnam = new Date(Date.now() + 7 * 60 * 60 * 1000 + 20 * 24 * 60 * 60 * 1000);
  return vietnam.toISOString().slice(0, 10);
}

test.describe('TP7a · offer, pricing and location', () => {
  test('add an offer with a deadline, installments and a location, publish, see the offer end', async ({
    page,
    browser,
  }) => {
    const { site } = await setUpSite(page.request);
    const slug = `uu-dai-${uniqueId()}`;
    const created = await createPageViaApi(page.request, site.id, {
      title: 'Niềng răng trả góp',
      slug,
      start: {
        kind: 'goal',
        goal: 'product',
        brief: { offer: 'Niềng răng trả góp', audience: '', phone: '0901 234 567' },
        style: 'calm',
      },
    });
    const editor = new Editor(page);
    await editor.goto(site.id, created.page.id);

    // Ưu đãi · Có hạn chót: the deadline is a day from the date picker.
    const deadline = deadlineAhead();
    await addSection(page, editor, 'Ưu đãi & bảng giá', 'Có hạn chót');
    const offer = page.getByRole('complementary', { name: 'Ưu đãi' });
    await offer.getByLabel(/^Hạn chót/).fill(deadline);
    const button = offer.getByRole('group', { name: 'Nút' });
    await button.getByRole('combobox', { name: 'Khi bấm, đưa tới' }).selectOption('url');
    await button.getByRole('textbox', { name: 'Đường dẫn' }).fill('https://example.com/dat-lich');
    await button.getByRole('textbox', { name: 'Đường dẫn' }).press('Tab');
    const [year, month, day] = deadline.split('-');
    await expect(editor.canvas.getByText(`Hạn chót: ${day}/${month}/${year}`)).toBeVisible();

    // Bảng giá · Trả góp: publishing waits for the total cost of every plan.
    await addSection(page, editor, 'Ưu đãi & bảng giá', 'Trả góp');
    await editor.expectSaved();
    const dialog = await editor.openPublishDialog();
    await expect(
      dialog.getByText('Gói 1 trong section “Bảng giá” chưa có tổng chi phí'),
    ).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    const pricing = page.getByRole('complementary', { name: 'Bảng giá' });
    for (const [index, plan] of PLANS.entries()) {
      await pricing.getByRole('button', { name: new RegExp(`^${plan}`) }).click();
      const item = pricing.getByRole('listitem').nth(index);
      await item.getByRole('textbox', { name: /^Tổng chi phí/ }).fill(TOTALS[index] ?? '');
      await item.getByRole('textbox', { name: /^Số tiền mỗi kỳ/ }).fill('1.500.000đ/tháng');
    }

    // Địa điểm: "Chỉ đường" takes a Google Maps link only, and names itself.
    await addSection(page, editor, 'Form & liên hệ', 'Địa chỉ & giờ mở cửa');
    const location = page.getByRole('complementary', { name: 'Địa điểm' });
    await location.getByRole('button', { name: /^Địa điểm 1/ }).click();
    await location.getByRole('textbox', { name: /^Địa chỉ/ }).fill('12 Lê Lợi, Quận 1, TP.HCM');
    const maps = location.getByRole('textbox', { name: /^Link Google Maps/ });
    await maps.fill('https://example.com/ban-do');
    await maps.press('Enter');
    await expect(
      location.getByText('Link bản đồ phải là link https của Google Maps'),
    ).toBeVisible();
    await maps.fill(MAPS);
    await maps.press('Enter');
    await expect(editor.canvas.getByText('Chỉ đường')).toBeVisible();
    await editor.expectSaved();

    // Only sample text is left: warnings, skipped one by one.
    await editor.publish(1, 'Ưu đãi niềng răng trả góp');

    const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
    const visitor = await context.newPage();
    const scripts: string[] = [];
    visitor.on('request', (request) => {
      if (request.resourceType() === 'script') {
        scripts.push(new URL(request.url()).origin);
      }
    });
    const liveUrl = `${siteOrigin(site.subdomain)}/${slug}`;
    await visitor.goto(liveUrl);
    const live = visitor.locator('[data-section-type="offer"]');
    await expect(live.getByRole('timer')).toHaveText(/^Còn \d+ ngày \d\d:\d\d:\d\d$/);
    await expect(live.getByText(`Hạn chót: ${day}/${month}/${year}`)).toBeVisible();
    await expect(live.getByRole('link', { name: 'Nhận ưu đãi' })).toBeVisible();

    const terms = visitor.locator('[data-section-type="pricing"]');
    for (const total of TOTALS) {
      await expect(terms.getByText(total)).toBeVisible();
    }
    const directions = visitor.getByRole('link', { name: 'Chỉ đường' });
    await expect(directions).toHaveAttribute('href', MAPS);
    await expect(directions).toHaveAttribute('target', '_blank');
    await expect(visitor.locator('iframe')).toHaveCount(0);
    // Every script comes from the page's own origin: no map or widget of a third party.
    expect(new Set(scripts)).toEqual(new Set([new URL(liveUrl).origin]));
    await expectNoSidewaysScroll(visitor, 'TP7a · ưu đãi, bảng giá, địa điểm · 375 px');
    await expectAccessible(visitor, 'TP7a · ưu đãi, bảng giá, địa điểm · 375 px');

    // Past the deadline the cached page ends the offer itself: no countdown, no button.
    const later = await browser.newContext({ viewport: { width: 375, height: 812 } });
    const afterDeadline = await later.newPage();
    await afterDeadline.clock.install({
      time: new Date(`${deadline}T17:00:01.000Z`),
    });
    await afterDeadline.goto(liveUrl);
    const ended = afterDeadline.locator('[data-section-type="offer"]');
    await expect(ended.getByText(`Ưu đãi đã kết thúc ngày ${day}/${month}/${year}`)).toBeVisible();
    await expect(ended.getByRole('timer')).toHaveCount(0);
    await expect(ended.getByRole('link', { name: 'Nhận ưu đãi' })).toHaveCount(0);
    await later.close();
    await context.close();
  });
});

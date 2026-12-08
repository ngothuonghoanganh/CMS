import { expect, test } from '@playwright/test';
import { Editor } from '../support/editor.js';
import { setUpLeadCaptureViaApi, setUpSite, uniqueId } from '../support/setup.js';
import { siteOrigin } from '../urls.js';

/*
 * The navigation bar with a menu (ADR-039, slice TH1): a template brings a sticky "Logo · menu ·
 * nút" bar whose items scroll to the page's sections; the owner picks the ☰ menu for phones; the
 * live page works with and without JavaScript. Variants, fields and render are the unit tests of
 * `navbar.spec.tsx`, the templates' menus those of `templates.spec.ts`.
 */

const TEMPLATE = 'Nhận báo giá thiết kế nội thất';
const MENU = ['Phong cách', 'Quy trình', 'Chi phí'];
const FAQ_HEADING = 'Câu hỏi về chi phí';

test.describe('TH1 · Navigation bar with a menu', () => {
  test('a template’s menu bar sticks, marks the section in view and opens as ☰ on a phone', async ({
    page,
    browser,
  }) => {
    const { site } = await setUpSite(page.request);
    await setUpLeadCaptureViaApi(page.request, site.id);

    // 1. A draft from the template opens with its menu on the canvas.
    await page.goto(`/workspaces/${site.workspaceId}/templates?site=${site.id}`);
    await page
      .getByRole('complementary', { name: 'Bộ lọc' })
      .getByRole('checkbox', { name: /Nội thất & xây dựng/ })
      .check();
    const results = page.getByRole('region', { name: 'Kết quả' });
    await results.getByRole('button', { name: `Dùng mẫu ${TEMPLATE}` }).click();
    const create = page.getByRole('dialog', { name: 'Tạo trang từ mẫu' });
    await create.getByRole('textbox', { name: /Tên trang/ }).fill(`Báo giá nội thất ${uniqueId()}`);
    await expect(create.getByText('Đường dẫn này dùng được.')).toBeVisible();
    const slug = await create.getByLabel('Đường dẫn').inputValue();
    await create.getByRole('button', { name: 'Tạo bản nháp và mở editor' }).click();
    await expect(page).toHaveURL(new RegExp(`/sites/${site.id}/pages/[a-f0-9]{24}/edit$`));
    const editor = new Editor(page);
    const canvasMenu = editor.canvas.getByRole('navigation', { name: 'Menu' }).first();
    for (const label of MENU) {
      await expect(canvasMenu.getByText(label, { exact: true })).toBeVisible();
    }

    // 2. The owner chooses the ☰ menu for phones, in the bar's own panel.
    await editor.structure
      .getByRole('button', { name: /^Thanh điều hướng/ })
      .filter({ hasNotText: 'Kéo' })
      .first()
      .click();
    const panel = page.getByRole('complementary', { name: 'Thanh điều hướng' });
    await expect(panel.getByRole('switch', { name: 'Dính khi cuộn' })).toBeChecked();
    await panel.getByLabel('Menu trên điện thoại').selectOption('burger');
    await editor.expectSaved();
    await editor.publish(1, 'Menu ☰ trên điện thoại');

    // 3. On a wide screen the menu scrolls to its section, the bar sticks and marks it.
    const visitor = await page.context().newPage();
    await visitor.setViewportSize({ width: 1280, height: 800 });
    await visitor.goto(`${siteOrigin(site.subdomain)}/${slug}`);
    const header = visitor.locator('header').first();
    const menu = visitor.getByRole('navigation', { name: 'Menu' });
    await expect(menu.getByRole('link')).toHaveText(MENU);
    await menu.getByRole('link', { name: 'Chi phí' }).click();
    await expect(visitor).toHaveURL(/#section-[a-z0-9]+$/);
    await expect(visitor.getByRole('heading', { name: FAQ_HEADING })).toBeInViewport();
    await expect(header).toHaveAttribute('data-scrolled', '');
    expect((await header.boundingBox())?.y).toBe(0);
    await expect(menu.getByRole('link', { name: 'Chi phí' })).toHaveAttribute(
      'aria-current',
      'location',
    );

    // 4. On a phone the ☰ button opens the menu, and a chosen item closes it.
    await visitor.setViewportSize({ width: 375, height: 812 });
    await visitor.goto(`${siteOrigin(site.subdomain)}/${slug}`);
    const burger = visitor.locator('header details');
    await expect(menu).toHaveCount(0);
    await burger.locator('summary[aria-label="Mở menu"]').click();
    const phoneMenu = visitor.getByRole('navigation', { name: 'Menu' });
    await expect(phoneMenu.getByRole('link')).toHaveText(MENU);
    await phoneMenu.getByRole('link', { name: 'Quy trình' }).click();
    await expect(visitor).toHaveURL(/#section-[a-z0-9]+$/);
    await expect(burger).not.toHaveAttribute('open', '');
    await visitor.close();

    // 5. Without JavaScript the links still lead to their sections.
    const noScript = await browser.newContext({ javaScriptEnabled: false });
    const plain = await noScript.newPage();
    await plain.setViewportSize({ width: 1280, height: 800 });
    await plain.goto(`${siteOrigin(site.subdomain)}/${slug}`);
    await plain
      .getByRole('navigation', { name: 'Menu' })
      .getByRole('link', { name: 'Chi phí' })
      .click();
    await expect(plain.getByRole('heading', { name: FAQ_HEADING })).toBeInViewport();
    await noScript.close();
  });
});

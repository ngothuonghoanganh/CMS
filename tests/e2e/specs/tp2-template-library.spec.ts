import { expect, test } from '@playwright/test';
import { Editor } from '../support/editor.js';
import { setUpLeadCaptureViaApi, setUpSite, uniqueId } from '../support/setup.js';
import { siteOrigin } from '../urls.js';

/*
 * The template library v2, wave A (ADR-037, §5): a template of one of the new industries starts a
 * page whose buttons all lead to its form and whose copy tells nobody what to write; wording the
 * advertising law restricts is a warning the user may skip. The catalog's rules are the unit tests
 * of `templates.spec.ts`, the check's wording those of `claims.spec.ts` and `checks.spec.ts`.
 */

const TEMPLATE = 'Nhận báo giá thiết kế nội thất';
const HERO_HEADING = 'Nội thất căn hộ theo cách bạn sống, báo giá theo từng hạng mục';
const FORM_HEADING = 'Nhận báo giá sơ bộ';

test.describe('TP2 · Template library v2', () => {
  test('a template of a new industry leads every button to its form; risky wording is a warning', async ({
    page,
  }) => {
    const { site } = await setUpSite(page.request);
    await setUpLeadCaptureViaApi(page.request, site.id);

    // 1. The library holds 43 system templates; the new industry narrows it to four.
    await page.goto(`/workspaces/${site.workspaceId}/templates?site=${site.id}`);
    await expect(page.getByRole('heading', { level: 1, name: 'Templates' })).toBeVisible();
    const tabs = page.getByRole('navigation', { name: 'Nguồn mẫu' });
    await expect(tabs.getByRole('link', { name: 'Hệ thống · 43' })).toBeVisible();
    await page
      .getByRole('complementary', { name: 'Bộ lọc' })
      .getByRole('checkbox', { name: /Nội thất & xây dựng/ })
      .check();
    const results = page.getByRole('region', { name: 'Kết quả' });
    // The second is the Nordic one of ADR-038, the last two of wave B (TP9).
    await expect(results.getByRole('heading', { level: 2 })).toHaveText([
      TEMPLATE,
      'Nội thất gỗ đóng theo đơn',
      'Báo giá dự toán trọn gói',
      'Tham quan nhà mẫu',
    ]);

    // 2. A draft from it opens in the editor.
    await results.getByRole('button', { name: `Dùng mẫu ${TEMPLATE}` }).click();
    const create = page.getByRole('dialog', { name: 'Tạo trang từ mẫu' });
    await create.getByRole('textbox', { name: /Tên trang/ }).fill(`Báo giá nội thất ${uniqueId()}`);
    await expect(create.getByText('Đường dẫn này dùng được.')).toBeVisible();
    const slug = await create.getByLabel('Đường dẫn').inputValue();
    await create.getByRole('button', { name: 'Tạo bản nháp và mở editor' }).click();
    await expect(page).toHaveURL(new RegExp(`/sites/${site.id}/pages/[a-f0-9]{24}/edit$`));
    const editor = new Editor(page);
    await expect(editor.heroCanvasHeading).toHaveText(HERO_HEADING);

    // 3. "tốt nhất" in the Hero is a warning, skipped like the sample-copy ones.
    const risky = 'Thiết kế nội thất tốt nhất Quận 7';
    await editor.setHeroHeading(risky);
    const checks = await editor.openPublishDialog();
    const claim = checks
      .getByRole('listitem')
      .filter({ hasText: 'Section “Hero” có câu quảng cáo cần kiểm tra' });
    await expect(claim).toBeVisible();
    await expect(claim).toContainText('“tốt nhất”');
    await expect(claim).toContainText('Cảnh báo');
    await editor.publishFromDialog(checks, 1);

    // The live page: the navigation, Hero and band buttons all lead to the form.
    const visitor = await page.context().newPage();
    await visitor.goto(`${siteOrigin(site.subdomain)}/${slug}`);
    await expect(visitor.getByRole('heading', { level: 1 })).toHaveText(risky);
    const hrefs = await Promise.all(
      ['Nhận báo giá', FORM_HEADING, 'Gửi mặt bằng'].map((name) =>
        visitor.getByRole('link', { name, exact: true }).first().getAttribute('href'),
      ),
    );
    const [formHref] = hrefs;
    expect(formHref).toMatch(/^#section-/);
    expect(hrefs).toEqual([formHref, formHref, formHref]);
    const form = visitor.locator(formHref ?? '#');
    await expect(form.getByRole('heading', { name: FORM_HEADING })).toBeVisible();
    await expect(form.getByRole('button', { name: 'Nhận báo giá' })).toBeVisible();
    // No sentence of the template tells the visitor what the business should have written.
    await expect(visitor.locator('body')).not.toContainText(/Một hai câu|Ghi rõ|Nêu rõ/);
    await visitor.close();
  });
});

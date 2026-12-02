import { expect, type Locator, test } from '@playwright/test';
import { publishViaApi } from '../support/board.js';
import { Editor } from '../support/editor.js';
import {
  createPageViaApi,
  promoPage,
  setUpLeadCaptureViaApi,
  setUpSite,
  uniqueId,
} from '../support/setup.js';
import { siteOrigin } from '../urls.js';

/*
 * The template library v2, wave B, milestone 1 (ADR-038, §5): the "Nhật Bản" style holds two
 * templates drawn with the "Giấy dó" theme; the owner who keeps "Dùng màu và chữ của mẫu cho cả
 * site" changes the site's theme, the editor draws with it at once, and the live pages follow as
 * each is published again (ADR-005). The catalog's rules are the unit tests of `templates.spec.ts`.
 */

const JAPANESE = ['Nhà hàng Nhật · đặt chỗ omakase', 'Homestay kiểu Nhật · đặt phòng'];
const TEMPLATE = JAPANESE[0] ?? '';
const HERO_HEADING = 'Mười hai món theo mùa, đầu bếp phục vụ từng vị khách tại quầy';
/** The accent of "Giấy dó" in its light scheme, the navigation bar's in every template. */
const WASHI_ACCENT = '#B7372B';
/** The heading font of "Giấy dó", as the browser resolves its `next/font` variable. */
const NOTO_SERIF = /"Noto Serif"/;

/** The heading font of the theme an element is drawn with (`--plp-font-heading`, ADR-038). */
function headingFont(element: Locator): Promise<string> {
  return element.evaluate((node) =>
    getComputedStyle(node).getPropertyValue('--plp-font-heading').trim(),
  );
}

test.describe('TP6 · Design styles', () => {
  test('a Japanese template brings its theme to the site; live pages follow when published again', async ({
    page,
  }) => {
    const { site } = await setUpSite(page.request);
    await setUpLeadCaptureViaApi(page.request, site.id);

    // A page published before, with the site's first theme.
    const earlierSlug = `uu-dai-${uniqueId()}`;
    const earlier = await createPageViaApi(
      page.request,
      site.id,
      promoPage(earlierSlug, 'Giảm 20% niềng răng'),
    );
    await publishViaApi(
      page.request,
      { id: earlier.page.id, siteId: site.id },
      'Trước khi đổi theme',
    );
    const visitor = await page.context().newPage();
    await visitor.goto(`${siteOrigin(site.subdomain)}/${earlierSlug}`);
    const firstFont = await headingFont(visitor.getByRole('heading', { level: 1 }));
    expect(firstFont).not.toMatch(NOTO_SERIF);

    // 1. "Phong cách: Nhật Bản" leaves its two templates, each drawn with "Giấy dó".
    await page.goto(`/workspaces/${site.workspaceId}/templates?site=${site.id}`);
    await page
      .getByRole('complementary', { name: 'Bộ lọc' })
      .getByRole('group', { name: 'PHONG CÁCH' })
      .getByRole('checkbox', { name: /Nhật Bản/ })
      .check();
    const results = page.getByRole('region', { name: 'Kết quả' });
    await expect(results.getByRole('heading', { level: 2 })).toHaveText(JAPANESE);
    for (const name of JAPANESE) {
      const thumb = results.getByRole('img', { name: `Bản xem thu nhỏ: ${name}` });
      await expect(thumb.locator('[data-type="navbar"]')).toHaveAttribute(
        'style',
        new RegExp(`--thumb-accent:\\s*${WASHI_ACCENT}`, 'i'),
      );
    }

    // 2. The owner keeps the theme of the template for the whole site.
    await results.getByRole('button', { name: `Dùng mẫu ${TEMPLATE}` }).click();
    const create = page.getByRole('dialog', { name: 'Tạo trang từ mẫu' });
    await expect(
      create.getByRole('checkbox', { name: /Dùng màu và chữ của mẫu cho cả site: “Giấy dó”/ }),
    ).toBeChecked();
    await create.getByRole('textbox', { name: /Tên trang/ }).fill(`Đặt chỗ omakase ${uniqueId()}`);
    await expect(create.getByText('Đường dẫn này dùng được.')).toBeVisible();
    const slug = await create.getByLabel('Đường dẫn').inputValue();
    await create.getByRole('button', { name: 'Tạo bản nháp và mở editor' }).click();
    await expect(page).toHaveURL(new RegExp(`/sites/${site.id}/pages/[a-f0-9]{24}/edit$`));
    const editor = new Editor(page);
    await expect(editor.heroCanvasHeading).toHaveText(HERO_HEADING);
    expect(await headingFont(editor.heroCanvasHeading)).toMatch(NOTO_SERIF);

    // 3. Published, the page uses the new theme; the page published before keeps the old one.
    await editor.publish(1, 'Mẫu Nhật Bản');
    await visitor.goto(`${siteOrigin(site.subdomain)}/${slug}`);
    const heading = visitor.getByRole('heading', { level: 1 });
    await expect(heading).toHaveText(HERO_HEADING);
    expect(await headingFont(heading)).toMatch(NOTO_SERIF);
    expect(await heading.evaluate((node) => getComputedStyle(node).fontFamily)).toMatch(NOTO_SERIF);
    await visitor.goto(`${siteOrigin(site.subdomain)}/${earlierSlug}`);
    expect(await headingFont(visitor.getByRole('heading', { level: 1 }))).toBe(firstFont);
    await visitor.close();
  });
});

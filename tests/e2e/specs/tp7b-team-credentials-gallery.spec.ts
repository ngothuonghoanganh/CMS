import { expect, type Page, test } from '@playwright/test';
import { expectAccessible, expectNoSidewaysScroll } from '../support/axe.js';
import { saveDraftViaApi, uploadImageViaApi } from '../support/board.js';
import { Editor } from '../support/editor.js';
import { createPageViaApi, setUpSite, uniqueId } from '../support/setup.js';
import { siteOrigin } from '../urls.js';

/*
 * TP7b (ADR-038, milestone 2): a team, licences with a rating and a photo gallery. A rating waits
 * for its source before publishing; on a phone the gallery scrolls sideways, the page does not.
 */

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

test.describe('TP7b · team, credentials and gallery', () => {
  test('add a team, licences with a rating and a gallery, publish, scroll it on a phone', async ({
    page,
    browser,
  }) => {
    const { site } = await setUpSite(page.request);
    const slug = `doi-ngu-${uniqueId()}`;
    const created = await createPageViaApi(page.request, site.id, {
      title: 'Nha khoa Smile Care',
      slug,
      start: {
        kind: 'goal',
        goal: 'product',
        brief: { offer: 'Niềng răng', audience: '', phone: '0901 234 567' },
        style: 'calm',
      },
    });
    const editor = new Editor(page);
    await editor.goto(site.id, created.page.id);

    await addSection(page, editor, 'Đội ngũ & uy tín', 'Lưới thẻ');
    const team = page.getByRole('complementary', { name: 'Đội ngũ' });
    await team
      .getByRole('button', { name: /^Họ và tên/ })
      .first()
      .click();
    await team.getByRole('textbox', { name: /^Họ và tên/ }).fill('BS. Nguyễn Văn An');
    await expect(editor.canvas.getByText('BS. Nguyễn Văn An')).toBeVisible();

    // A rating without its source: the panel warns, and publishing waits.
    await addSection(page, editor, 'Đội ngũ & uy tín', 'Lưới huy hiệu');
    const credentials = page.getByRole('complementary', { name: 'Giấy phép & chứng nhận' });
    await credentials.getByRole('textbox', { name: /^Điểm đánh giá/ }).fill('4,9/5');
    const source = credentials.locator('[data-field-path="ratingSource"]');
    await expect(source.getByText('Cần nhập trước khi xuất bản.')).toBeVisible();
    await editor.expectSaved();
    const dialog = await editor.openPublishDialog();
    await expect(
      dialog.getByText('Section “Giấy phép & chứng nhận” chưa có nguồn của điểm'),
    ).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await source
      .getByRole('textbox', { name: /^Nguồn của điểm/ })
      .fill('1.200 đánh giá trên Google');
    await expect(source.getByText('Cần nhập trước khi xuất bản.')).toBeHidden();

    await addSection(page, editor, 'Hình ảnh', 'Cuộn ngang');
    await editor.expectSaved();

    // Every photo of the gallery, chosen through the API like the image picker would.
    const asset = await uploadImageViaApi(page.request, site.id, 'Phòng khám Smile Care');
    await saveDraftViaApi(page.request, created.page, (draft) => ({
      composition: {
        ...draft.composition,
        sections: draft.composition.sections.map((section) =>
          section.type === 'gallery'
            ? {
                ...section,
                content: {
                  ...section.content,
                  items: Array.from({ length: 6 }, (_value, index) => ({
                    image: { assetId: asset.id, alt: `Phòng khám ${index + 1}`, decorative: false },
                    caption: '',
                  })),
                },
              }
            : section,
        ),
      },
    }));
    await editor.goto(site.id, created.page.id);
    await editor.publish(1, 'Đội ngũ, giấy phép và hình ảnh');

    const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
    const visitor = await context.newPage();
    await visitor.goto(`${siteOrigin(site.subdomain)}/${slug}`);
    await expect(visitor.getByText('BS. Nguyễn Văn An')).toBeVisible();
    const live = visitor.locator('[data-section-type="credentials"]');
    await expect(live.getByText('4,9/5')).toBeVisible();
    await expect(live.getByText('1.200 đánh giá trên Google')).toBeVisible();

    const row = visitor.getByRole('list', { name: 'Hình ảnh thực tế, cuộn ngang' });
    await expect(row.getByRole('img')).toHaveCount(6);
    const overflow = await row.evaluate((element) => element.scrollWidth - element.clientWidth);
    expect(overflow).toBeGreaterThan(0);
    await row.focus();
    await visitor.keyboard.press('ArrowRight');
    await expect.poll(() => row.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
    await expectNoSidewaysScroll(visitor, 'TP7b · đội ngũ, giấy phép, hình ảnh · 375 px');
    await expectAccessible(visitor, 'TP7b · đội ngũ, giấy phép, hình ảnh · 375 px');
    await context.close();
  });
});

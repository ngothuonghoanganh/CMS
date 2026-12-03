import { fileURLToPath } from 'node:url';
import { type Cookie, expect, type Page, test } from '@playwright/test';
import { endpoints, meResponseSchema } from '@plp/contracts';
import { fillAiBrief, openAiAssistant } from '../support/ai.js';
import { animationsSettled } from '../support/axe.js';
import { type Board, seedBoard } from '../support/board.js';
import {
  billingSummaryOf,
  dateOf,
  DAY_MS,
  MINUTE_MS,
  setBillingClock,
} from '../support/billing-clock.js';
import { Editor } from '../support/editor.js';
import {
  seedLicence,
  VERSIONED_ITEM_ID,
  VERSIONED_ITEM_NAME,
} from '../support/marketplace-catalog.js';
import { accountLink, waitForEmail } from '../support/mailpit.js';
import { TERMS_LABEL, tickAndPay } from '../support/marketplace-purchase.js';
import { joinAs } from '../support/members.js';
import {
  addCardViaGateway,
  CARD_DECLINED,
  CARD_INSUFFICIENT_FUNDS,
  CARD_OK,
  paymentsPath,
  saveCardAtGateway,
} from '../support/payments.js';
import { call, setUpSite, uniqueId } from '../support/setup.js';
import { WebhookReceiver } from '../support/webhook-receiver.js';
import { siteOrigin } from '../urls.js';

/*
 * Captures each implemented screen at the size of its board (docs/design/plp-ux-v1/screens,
 * canvas.json) with the board's data, for a side-by-side look. See visual.config.ts.
 */

const CAPTURES = fileURLToPath(new URL('../visual-captures/', import.meta.url));

let board: Board;
let session: Cookie[];

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext();
  board = await seedBoard(context.request);
  session = (await context.storageState()).cookies;
  await context.close();
});

test.beforeEach(async ({ context }) => {
  await context.addCookies(session);
});

/** Two templates of each design style but Việt Nam (ADR-038), in the catalog's order. */
const STYLE_TEMPLATES = [
  'nha-hang-nhat-omakase',
  'homestay-kieu-nhat',
  'cham-soc-da-kieu-han',
  'lop-tieng-han-khai-giang',
  'tiem-dimsum-khai-truong',
  'phong-kham-dong-y',
  'noi-that-go-bac-au',
  'studio-yoga-lop-thu',
  'khoa-hoc-online-cho-mo',
  'sua-nha-tron-goi',
  'tour-le-hoi-mua-he',
  'tiem-banh-ca-phe',
];

async function capture(page: Page, board: string): Promise<void> {
  await animationsSettled(page);
  await page.screenshot({ path: `${CAPTURES}${board}.png`, fullPage: true });
}

/**
 * Closes the toasts once the one titled `title` shows: they would cover the screen in its
 * picture. All at once from the page, so that no click waits on a toast that is already leaving.
 */
async function closeToasts(page: Page, title: string): Promise<void> {
  const toasts = page.getByRole('region', { name: 'Thông báo' });
  await expect(toasts.getByText(title, { exact: true })).toBeVisible();
  const close = toasts.getByRole('button', { name: 'Đóng' });
  await close.evaluateAll((buttons) => {
    for (const button of buttons) {
      if (button instanceof HTMLElement) {
        button.click();
      }
    }
  });
  await expect(close).toHaveCount(0);
}

function sitePath(path = ''): string {
  return `/sites/${board.site.id}${path}`;
}

test.describe('Design capture', () => {
  test('01 Main and the sidebar', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1080 });
    await page.goto(sitePath());
    await expect(page.getByRole('row').filter({ hasText: 'Tri ân khách hàng 2025' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Hoạt động xuất bản gần đây' })).toBeVisible();
    await capture(page, 'Main');

    await page.setViewportSize({ width: 1440, height: 900 });
    await animationsSettled(page);
    await page
      .getByRole('navigation', { name: 'Điều hướng chính' })
      .screenshot({ path: `${CAPTURES}Sidebar.png` });
  });

  test('02 Onboarding', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1080 });
    await page.goto(sitePath('/pages/new'));
    await page.getByRole('radio', { name: 'Thu lead tư vấn' }).check();
    await expect(page.getByRole('complementary', { name: 'Trang sẽ gồm' })).toBeVisible();
    await capture(page, 'Onboarding');
    await page.getByRole('button', { name: 'Tiếp tục' }).click();
    await page
      .getByLabel('Ưu đãi hoặc dịch vụ chính · tùy chọn')
      .fill('Niềng răng trong suốt — tư vấn miễn phí tháng 11');
    await capture(page, 'Onboarding-step2');
  });

  test('03 Editor and 04 AddSection', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1080 });
    const editor = new Editor(page);
    await editor.goto(board.site.id, board.pages.promo.id);
    await editor.heroRow.click();
    await expect(editor.heroPanel).toBeVisible();
    await capture(page, 'Editor');

    await editor.structure.getByRole('button', { name: 'Thêm section', exact: true }).click();
    const add = page.getByRole('dialog', { name: 'Thêm section' });
    await add.getByRole('button', { name: /^Bằng chứng xã hội/ }).click();
    await add.getByRole('button', { name: /^Nhận xét dạng thẻ/ }).click();
    await capture(page, 'AddSection');
  });

  test('05 Publish', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    const editor = new Editor(page);
    await editor.goto(board.site.id, board.pages.promo.id);
    const dialog = await editor.openPublishDialog();
    await expect(dialog.getByRole('button', { name: 'Sửa ngay' }).first()).toBeVisible();
    await capture(page, 'Publish');
  });

  test('06 History', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(sitePath(`/pages/${board.pages.promo.id}/history`));
    const v2 = page
      .getByRole('listitem')
      .filter({ has: page.getByRole('heading', { name: 'v2', exact: true }) });
    await v2.getByRole('button', { name: 'Khôi phục bản này' }).click();
    const panel = page.getByRole('region', { name: 'Khôi phục v2 thành bản live?' });
    await panel.getByRole('textbox', { name: /^Lý do/ }).fill('Giá ưu đãi mới chưa được duyệt');
    await capture(page, 'History');
  });

  test('07 SEO and 08 Domain', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(sitePath(`/pages/${board.pages.promo.id}/seo`));
    await expect(
      page.getByText('Niềng răng trong suốt – Tư vấn miễn phí | Smile Care').first(),
    ).toBeVisible();
    await capture(page, 'SEO');
    await page.goto(sitePath('/domain'));
    await expect(page.getByRole('heading', { level: 1, name: 'Tên miền' })).toBeVisible();
    await capture(page, 'Domain');
  });

  test('09 PublicPage', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 1720 } });
    const visitor = await context.newPage();
    await visitor.goto(`${siteOrigin(board.site.subdomain)}/uu-dai-thang-11`, {
      waitUntil: 'networkidle',
    });
    // A promotion page's form is named by its heading, "Nhận ưu đãi trước khi hết hạn".
    const form = visitor.locator('form[action="/_lead"]');
    await form.getByRole('textbox', { name: 'Họ và tên' }).fill('Nguyễn Thu Hà');
    await form.getByRole('textbox', { name: 'Số điện thoại' }).fill('090123456');
    await form.getByRole('button').click();
    await expect(form.getByRole('textbox', { name: 'Số điện thoại' })).toBeFocused();
    await visitor.evaluate(() => {
      window.scrollTo(0, 0);
    });
    await capture(visitor, 'PublicPage');
    await context.close();
  });

  test('22 Contacts', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(sitePath('/contacts'));
    const list = page.getByRole('region', { name: 'Danh sách khách hàng' });
    const rows = list.getByRole('row');
    await expect(rows.nth(1)).toBeVisible();
    // Tags and an owner on some profiles, as on the board.
    await rows.nth(1).getByRole('checkbox').check();
    await rows.nth(2).getByRole('checkbox').check();
    const bar = page.getByRole('toolbar', { name: 'Thao tác hàng loạt' });
    await bar.getByRole('button', { name: 'Gắn nhãn…' }).click();
    const tagDialog = page.getByRole('dialog', { name: 'Gắn nhãn' });
    await tagDialog.getByRole('combobox', { name: 'Nhãn' }).fill('Niềng răng');
    await tagDialog.getByRole('button', { name: 'Gắn nhãn' }).click();
    await expect(tagDialog).toBeHidden();
    await rows.nth(1).getByRole('checkbox').check();
    await bar.getByRole('button', { name: 'Giao cho…' }).click();
    await page.getByRole('menuitem').first().click();
    await expect(rows.nth(1)).not.toContainText('Chưa giao');
    await capture(page, 'Contacts');

    for (const index of [1, 2, 3]) {
      await rows.nth(index).getByRole('checkbox').check();
    }
    await capture(page, 'Contacts-bulk');
    for (const index of [1, 2, 3]) {
      await rows.nth(index).getByRole('checkbox').uncheck();
    }

    await page.getByRole('button', { name: 'Thêm khách hàng' }).click();
    const add = page.getByRole('dialog', { name: 'Thêm khách hàng' });
    await add.getByRole('textbox', { name: /Họ và tên/ }).fill('Nguyễn Thu Hà');
    await add.getByRole('textbox', { name: /Số điện thoại/ }).fill('0901 234 567');
    await add.getByRole('button', { name: 'Thêm khách hàng' }).click();
    await expect(add.getByRole('status')).toBeVisible();
    await capture(page, 'Contacts-add');
  });

  test('23 ContactProfile', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1080 });
    await page.goto(sitePath('/contacts'));
    await page
      .getByRole('region', { name: 'Danh sách khách hàng' })
      .getByRole('row')
      .nth(1)
      .getByRole('link')
      .click();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    // A call noted, two tasks (one overdue, one done) and a meeting, as on the board.
    const composer = page.getByRole('tablist', { name: 'Thêm vào hồ sơ' });
    await composer.getByRole('tab', { name: 'Công việc' }).click();
    const local = (offsetMs: number) =>
      new Date(Date.now() + 7 * 3_600_000 + offsetMs).toISOString().slice(0, 16);
    for (const [title, offset] of [
      ['Gọi lại trong 15 phút', -3 * 24 * 3_600_000],
      ['Gửi bảng giá trả góp qua Zalo', 20 * 3_600_000],
      ['Gọi xác nhận lịch hẹn', -25 * 60_000],
    ] as const) {
      await page.getByRole('textbox', { name: 'Việc cần làm' }).fill(title);
      await page.getByLabel('Hạn', { exact: true }).fill(local(offset));
      await page.getByRole('button', { name: 'Thêm công việc' }).click();
      await expect(page.getByRole('region', { name: 'Công việc' }).getByText(title)).toBeVisible();
    }
    await page
      .getByRole('region', { name: 'Công việc' })
      .getByRole('checkbox', { name: /Gọi lại trong 15 phút/ })
      .check();
    await composer.getByRole('tab', { name: 'Lịch hẹn' }).click();
    await page.getByLabel('Ngày giờ').fill(local(2 * 24 * 3_600_000));
    await page.getByRole('textbox', { name: 'Nơi' }).fill('Chi nhánh Quận 3');
    await page.getByRole('textbox', { name: /Người gặp/ }).fill('BS. Trần Minh');
    await page.getByRole('textbox', { name: /Nội dung hẹn/ }).fill('Khám và chụp phim 3D');
    await page.getByRole('button', { name: 'Đặt lịch hẹn' }).click();
    await expect(page.getByRole('region', { name: 'Lịch hẹn sắp tới' })).toContainText(
      'BS. Trần Minh',
    );
    await composer.getByRole('tab', { name: 'Ghi chú' }).click();
    await page
      .getByRole('textbox', { name: 'Ghi chú' })
      .fill('Quan tâm Invisalign, sợ đau. Hẹn gọi lại sau khi xem bảng giá trả góp.');
    await page.getByRole('button', { name: 'Lưu ghi chú' }).click();
    await expect(page.getByText('Đã lưu ghi chú', { exact: true })).toBeVisible();
    await expect(page.getByText('Đã lưu ghi chú', { exact: true })).toBeHidden({ timeout: 15_000 });
    await capture(page, 'ContactProfile');

    await page.getByRole('button', { name: 'Thao tác dữ liệu' }).click();
    await expect(page.getByRole('menu')).toBeVisible();
    await capture(page, 'ContactProfile-menu');
    await page.getByRole('menuitem', { name: 'Xóa dữ liệu của người này' }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog.getByText(/lead và bằng chứng đồng ý/)).toBeVisible();
    await capture(page, 'ContactProfile-delete');
    await dialog.getByRole('button', { name: 'Hủy' }).click();
  });

  test('24 Pipeline', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(sitePath('/contacts/pipeline'));
    await expect(page.getByRole('heading', { level: 1, name: 'Cơ hội' })).toBeVisible();
    await capture(page, 'Pipeline');

    const first = page.getByRole('button', { name: /Chuyển giai đoạn/ }).first();
    await first.click();
    await page.getByRole('menuitem', { name: 'Đánh dấu thắng…' }).click();
    await expect(page.getByRole('dialog', { name: 'Đánh dấu thắng' })).toBeVisible();
    await capture(page, 'Pipeline-won');
    await page.getByRole('button', { name: 'Hủy' }).click();

    await first.click();
    await page.getByRole('menuitem', { name: 'Đánh dấu thua…' }).click();
    const lost = page.getByRole('dialog', { name: 'Đánh dấu thua' });
    await lost.getByRole('radio', { name: 'Chọn nơi khác' }).check();
    await lost.getByRole('textbox', { name: /Ghi chú/ }).fill('Chọn phòng khám gần nhà ở Thủ Đức');
    await capture(page, 'Pipeline-lost');
    await lost.getByRole('button', { name: 'Hủy' }).click();

    await page.getByRole('button', { name: 'Danh sách' }).click();
    await expect(page.getByRole('region', { name: 'Danh sách cơ hội' })).toBeVisible();
    await capture(page, 'Pipeline-list');
  });

  test('25 Automations', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(sitePath('/automations'));
    for (const name of [
      'Giao lead mới cho người trực',
      'Nhắc khi lead chưa được gọi',
      'Báo tin khi chốt được khách',
    ]) {
      await page.getByRole('button', { name: new RegExp(name) }).click();
      await expect(
        page.getByRole('region', { name: 'Automation của site' }).getByText(name, { exact: true }),
      ).toBeVisible();
    }
    await page.getByRole('switch', { name: 'Bật Giao lead mới cho người trực' }).check();
    await page.getByRole('switch', { name: 'Bật Nhắc khi lead chưa được gọi' }).check();
    await page.getByRole('switch', { name: 'Bật Nhắc khi lead chưa được gọi' }).uncheck();
    await expect(
      page.getByRole('switch', { name: 'Bật Nhắc khi lead chưa được gọi' }),
    ).not.toBeChecked();
    await expect(page.getByRole('status').filter({ hasText: 'Đã' })).toHaveCount(0, {
      timeout: 15_000,
    });
    await capture(page, 'Automations');
  });

  test('26 AutomationEditor', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1080 });
    await page.goto(sitePath('/automations'));
    await page.getByRole('link', { name: 'Giao lead mới cho người trực' }).first().click();
    await expect(page.getByRole('textbox', { name: 'Tên automation' })).toBeVisible();
    // Enabled on screen 25: paused so its steps can change, a draft-like state as on the board.
    await page.getByRole('button', { name: 'Tạm dừng' }).click();
    await expect(page.getByRole('button', { name: 'Bật automation' })).toBeVisible();
    // A condition and an email without recipients, as on the board.
    await page.getByRole('button', { name: /Thêm điều kiện hoặc hành động/ }).click();
    await page.getByRole('menuitem', { name: 'Nếu · Nguồn chứa' }).click();
    const panel = page.getByRole('complementary', { name: 'Bảng bên phải' });
    await panel.getByRole('textbox', { name: 'Chứa' }).fill('facebook');
    await page.getByRole('button', { name: /Thêm điều kiện hoặc hành động/ }).click();
    await page.getByRole('menuitem', { name: 'Thì · Gửi email nội bộ' }).click();
    await panel.getByRole('combobox', { name: 'Người nhận' }).selectOption('members');
    await panel.getByRole('textbox', { name: /Tiêu đề/ }).fill('Lead mới từ Facebook: ');
    await panel.getByRole('button', { name: '«Tên khách»' }).click();
    await expect(page.getByText(/^Đã lưu/)).toBeVisible();
    await capture(page, 'AutomationEditor');

    await page.getByRole('button', { name: 'Chạy thử' }).click();
    await expect(page.getByText(/^Sẽ giao cho /)).toBeVisible();
    await capture(page, 'AutomationEditor-test');

    await panel
      .getByText('BƯỚC')
      .waitFor({ state: 'detached' })
      .catch(() => undefined);
    await page
      .getByRole('region', { name: 'Các bước' })
      .getByRole('button', { name: /Gửi email nội bộ/ })
      .click();
    await panel.getByRole('checkbox').first().check();
    await expect(page.getByText(/^Đã lưu/)).toBeVisible();
    await page.getByRole('button', { name: 'Bật automation' }).click();
    await expect(page.getByRole('dialog')).toContainText('lead cũ không bị ảnh hưởng');
    await capture(page, 'AutomationEditor-activate');
  });

  test('27 AutomationRuns', async ({ page }) => {
    const receiver = new WebhookReceiver();
    await receiver.start();
    try {
      await page.setViewportSize({ width: 1440, height: 1000 });
      await page.goto(sitePath('/automations'));
      await page.getByRole('button', { name: /Gửi lead sang hệ thống khác/ }).click();
      await page.getByRole('link', { name: 'Gửi lead sang hệ thống khác' }).first().click();
      await page
        .getByRole('textbox', { name: 'Tên automation' })
        .fill('Gửi lead sang CRM của phòng khám');
      const panel = page.getByRole('complementary', { name: 'Bảng bên phải' });
      await page
        .getByRole('region', { name: 'Các bước' })
        .getByRole('button', { name: /Gọi webhook/ })
        .click();
      await panel
        .getByRole('textbox', { name: /Địa chỉ nhận/ })
        .fill('https://crm.smilecare.vn/api/leads');
      await expect(panel.getByText(/^whsec_/)).toBeVisible();
      await capture(page, 'AutomationEditor-webhook');
      await expect(page.getByText(/^Đã lưu/)).toBeVisible();

      // The board's leads of the last 24 hours run it: the CRM refuses some, fails on others.
      receiver.answerNext(201, 201, 500, 201, 410, 201, 201, 404);
      await page.getByRole('button', { name: 'Bật automation' }).click();
      const dialog = page.getByRole('dialog');
      await dialog.getByRole('checkbox').check();
      await dialog.getByRole('button', { name: 'Bật automation' }).click();
      await expect(page.getByRole('button', { name: 'Tạm dừng' })).toBeVisible();
      await page.getByRole('link', { name: 'Lịch sử chạy' }).click();
      await expect(page).toHaveURL(/\/runs$/);
      const runs = page.getByRole('region', { name: 'Các lượt chạy' });
      await expect(async () => {
        await page.reload();
        await expect(
          runs.getByRole('button', { name: /^Lead mới.*Thất bại$/ }).first(),
        ).toBeVisible();
        await expect(runs.getByRole('button', { name: /Đang chờ|Đang chạy/ })).toHaveCount(0);
      }).toPass({ timeout: 30_000 });
      await runs
        .getByRole('button', { name: /^Lead mới.*Thất bại$/ })
        .first()
        .click();
      await expect(page.getByRole('button', { name: 'Thử lại bước này' })).toBeVisible();
      await capture(page, 'AutomationRuns');
    } finally {
      await receiver.stop();
    }
  });

  test('10 Leads, 11 Analytics and 12 Consent', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    const name = 'Nguyễn Thu Hà';
    await page.goto(sitePath(`/leads?lead=${board.leads.get(name) ?? ''}`));
    await expect(
      page.getByRole('complementary', { name }).getByText(/Nội dung đồng ý bản 2/),
    ).toBeVisible();
    await capture(page, 'Leads');

    await page.goto(sitePath('/analytics'));
    await expect(page.getByRole('term').filter({ hasText: 'Lượt xem' })).toBeVisible();
    await capture(page, 'Analytics');

    await page.setViewportSize({ width: 1440, height: 1080 });
    await page.goto(sitePath('/privacy'));
    await expect(
      page.getByRole('region', { name: 'Yêu cầu từ người gửi form' }).getByRole('row').nth(1),
    ).toBeVisible();
    await capture(page, 'Consent');
  });

  test('17 TemplateLibrary and 18 TemplateDetail', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1080 });
    const workspace = `/workspaces/${board.site.workspaceId}`;
    await page.goto(`${workspace}/templates`);
    await expect(page.getByRole('article').first()).toBeVisible();
    await capture(page, 'TemplateLibrary');
    await page.goto(`${workspace}/templates/nha-khoa-uu-dai?site=${board.site.id}`);
    await expect(page.getByRole('region', { name: /^Bản xem trước/ })).toBeVisible();
    await capture(page, 'TemplateDetail');
    await page.getByRole('button', { name: 'Tạo trang từ mẫu' }).click();
    await expect(page.getByRole('dialog', { name: 'Tạo trang từ mẫu' })).toBeVisible();
    await capture(page, 'TemplateDetail-create');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Áp dụng vào trang đang sửa…' }).click();
    await expect(
      page.getByRole('dialog', { name: 'Áp dụng mẫu vào trang đang sửa' }).getByText('Giữ nguyên'),
    ).toBeVisible();
    await capture(page, 'TemplateDetail-applyToPage');
    // Templates of two industries the library v2 added (ADR-037).
    for (const id of ['noi-that-bao-gia', 'goi-tho-trong-ngay']) {
      await page.goto(`${workspace}/templates/${id}?site=${board.site.id}`);
      await expect(page.getByRole('region', { name: /^Bản xem trước/ })).toBeVisible();
      await capture(page, `TemplateDetail-${id}`);
    }
    // The design styles of ADR-038: the library narrowed to one, then each style's templates.
    await page.goto(`${workspace}/templates?site=${board.site.id}`);
    await page
      .getByRole('group', { name: 'PHONG CÁCH' })
      .getByRole('checkbox', { name: /Nhật Bản/ })
      .check();
    await expect(page.getByRole('article')).toHaveCount(2);
    await capture(page, 'TemplateLibrary-japan');
    for (const id of STYLE_TEMPLATES) {
      await page.goto(`${workspace}/templates/${id}?site=${board.site.id}`);
      await expect(page.getByRole('region', { name: /^Bản xem trước/ })).toBeVisible();
      await capture(page, `TemplateDetail-${id}`);
    }
    // On a phone, the call and Zalo bar of "Thanh dính đáy" stays at the bottom of the screen.
    await page.goto(`${workspace}/templates/tiem-dimsum-khai-truong?site=${board.site.id}`);
    await page.getByRole('button', { name: 'Điện thoại' }).click();
    await expect(
      page.getByRole('region', { name: /^Bản xem trước trên điện thoại/ }),
    ).toBeVisible();
    await capture(page, 'TemplateDetail-tiem-dimsum-khai-truong-mobile');
  });

  test('18 TemplateDetail with a navbar menu (ADR-039)', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    const workspace = `/workspaces/${board.site.workspaceId}`;
    // "Logo · menu · nút", "Logo giữa" with ☰ and "Dải thông tin", each on a phone too.
    for (const id of ['noi-that-bao-gia', 'nha-hang-nhat-omakase', 'goi-tho-trong-ngay']) {
      await page.goto(`${workspace}/templates/${id}?site=${board.site.id}`);
      const preview = page.getByRole('region', { name: /^Bản xem trước/ });
      await expect(preview.getByRole('navigation', { name: 'Menu' }).first()).toBeVisible();
      await capture(page, `TemplateDetail-${id}`);
      await page.getByRole('button', { name: 'Điện thoại' }).click();
      await expect(
        page.getByRole('region', { name: /^Bản xem trước trên điện thoại/ }),
      ).toBeVisible();
      await capture(page, `TemplateDetail-${id}-mobile`);
    }
  });

  test('19 WorkspaceTemplates', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(`/workspaces/${board.site.workspaceId}/templates?source=workspace`);
    await expect(page.getByRole('table').getByRole('row').nth(1)).toBeVisible();
    await capture(page, 'WorkspaceTemplates');
    await page
      .getByRole('button', { name: /^Phiên bản của/ })
      .first()
      .click();
    await expect(page.getByRole('dialog').getByRole('listitem').first()).toBeVisible();
    await capture(page, 'WorkspaceTemplates-versions');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Lưu trang thành template' }).click();
    await expect(
      page
        .getByRole('dialog', { name: 'Lưu trang thành template' })
        .getByRole('combobox', { name: 'Lấy từ' }),
    ).toBeEnabled();
    await capture(page, 'WorkspaceTemplates-saveDialog');
  });

  test('30 Marketplace and 31 MarketplaceItem', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1080 });
    const workspace = `/workspaces/${board.site.workspaceId}`;
    await page.goto(`${workspace}/marketplace`);
    await expect(page.getByRole('article').first()).toBeVisible();
    await capture(page, 'Marketplace');
    await page.goto(`${workspace}/marketplace/mp-khai-truong-phong-tap`);
    await expect(page.getByRole('region', { name: /^Bản xem trước/ })).toBeVisible();
    await capture(page, 'MarketplaceItem');
    await page.getByRole('button', { name: 'Điều khoản giấy phép' }).click();
    await expect(page.getByRole('dialog', { name: 'Điều khoản giấy phép' })).toBeVisible();
    await capture(page, 'MarketplaceItem-terms');
  });

  test('31 MarketplaceItem when free, 32 Purchases and the library tab of owned items', async ({
    page,
  }) => {
    // A workspace of its own: a claim here must not change the boards' marketplace above.
    await page.setViewportSize({ width: 1440, height: 1080 });
    const { site } = await setUpSite(page.request);
    const workspace = `/workspaces/${site.workspaceId}`;
    const me = await call(page.request, 'GET', endpoints.me.path(), meResponseSchema);
    await seedLicence('plp_visual', site.workspaceId, me.user.id);

    await page.goto(`${workspace}/marketplace/mp-khoa-hoc-tieng-anh-tre-em`);
    await expect(page.getByRole('region', { name: /^Bản xem trước/ })).toBeVisible();
    await capture(page, 'MarketplaceItem-free');
    await page.getByRole('button', { name: 'Nhận mẫu' }).click();
    const claim = page.getByRole('dialog', { name: 'Nhận mẫu' });
    await expect(claim).toBeVisible();
    await capture(page, 'MarketplaceItem-claim');
    await claim.getByRole('checkbox', { name: 'Tôi đồng ý với điều khoản giấy phép' }).check();
    await claim.getByRole('button', { name: 'Nhận mẫu' }).click();
    await expect(page.getByText('Workspace đã sở hữu · v1')).toBeVisible();
    await capture(page, 'MarketplaceItem-owned');

    await page.goto(`${workspace}/marketplace/${VERSIONED_ITEM_ID}`);
    await expect(
      page
        .getByRole('complementary', { name: 'Giá' })
        .getByText('Mẫu đã ngừng bán. Workspace vẫn dùng và cập nhật được.'),
    ).toBeVisible();
    await capture(page, 'MarketplaceItem-withdrawn');

    await page.goto(`${workspace}/marketplace/owned`);
    await expect(page.getByRole('region', { name: 'Template đã sở hữu' })).toContainText(
      VERSIONED_ITEM_NAME,
    );
    await capture(page, 'Purchases');
    await page.getByRole('button', { name: `Cập nhật ${VERSIONED_ITEM_NAME}` }).click();
    await expect(page.getByRole('dialog', { name: /^Cập nhật/ })).toBeVisible();
    await capture(page, 'Purchases-update');
    await page.keyboard.press('Escape');

    await page.goto(`${workspace}/templates?source=marketplace&site=${site.id}`);
    await expect(page.getByRole('article').first()).toBeVisible();
    await capture(page, 'TemplateLibrary-marketplace');
    await page.goto(`${workspace}/templates?site=${site.id}`);
    await expect(page.getByRole('article').first()).toBeVisible();
    await capture(page, 'TemplateLibrary-unowned');

    // Nothing received yet: board 32's empty state.
    const empty = await setUpSite(page.request);
    await page.goto(`/workspaces/${empty.site.workspaceId}/marketplace/owned`);
    await expect(
      page.getByRole('heading', { name: 'Workspace chưa có mẫu nào từ Marketplace' }),
    ).toBeVisible();
    await capture(page, 'Purchases-empty');
  });

  test('13 Domains and 14 DomainConnect', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1080 });
    await page.goto(sitePath('/domain'));
    await page.getByRole('link', { name: 'Kết nối tên miền riêng' }).first().click();
    await page
      .getByRole('textbox', { name: 'Tên miền' })
      .fill(`go.smilecare-${uniqueId()}.e2e.test`);
    await page.getByRole('button', { name: 'Tiếp tục' }).click();
    await expect(page.getByRole('row', { name: /^TXT/ })).toBeVisible();
    await capture(page, 'DomainConnect');

    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(sitePath('/domain'));
    await expect(page.getByRole('heading', { level: 1, name: 'Tên miền' })).toBeVisible();
    await capture(page, 'Domains');
  });

  test('15 Members, 15b InviteAccept and 16 Roles', async ({ page, browser, request }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(`/workspaces/${board.site.workspaceId}/members`);
    const invited = `thu.ha-${uniqueId()}@example.com`;
    await page.getByRole('button', { name: 'Mời thành viên' }).click();
    const invite = page.getByRole('dialog', { name: 'Mời thành viên' });
    await invite.getByLabel('Email').fill(invited);
    await invite.getByRole('radio', { name: /Chăm sóc khách hàng/ }).check();
    await invite.getByRole('radio', { name: /Chỉ các site được chọn/ }).check();
    await invite.getByRole('checkbox', { name: board.site.name }).check();
    await invite.getByRole('button', { name: 'Gửi 1 lời mời' }).click();
    await expect(page.getByText('Đã gửi 1 lời mời', { exact: true })).toBeVisible();
    await capture(page, 'Members');

    const email = await waitForEmail(request, invited, 'mời bạn vào Mây Xanh Agency');
    const guest = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const phone = await guest.newPage();
    await phone.goto(accountLink(email, '/invite'));
    await expect(phone.getByLabel('Email')).toHaveValue(invited);
    await capture(phone, 'InviteAccept');
    await guest.close();

    await page.setViewportSize({ width: 1440, height: 1080 });
    await page.goto(`/workspaces/${board.site.workspaceId}/roles`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await capture(page, 'Roles');
  });

  test('28 Plan', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1200 });
    await page.goto(`/workspaces/${board.site.workspaceId}/billing`);
    await expect(page.getByRole('heading', { level: 1, name: 'Gói dịch vụ' })).toBeVisible();
    await expect(page.getByRole('list', { name: 'Mức sử dụng' })).toBeVisible();
    await capture(page, 'Plan');

    await page.getByRole('button', { name: 'Đổi gói' }).click();
    await expect(page.getByRole('dialog', { name: 'Đổi gói' })).toBeVisible();
    await capture(page, 'Plan-change');
  });

  test('20 AiCreate and 21 AiAssistant', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1080 });
    await page.goto(sitePath('/pages/new/ai'));
    await fillAiBrief(page, `nieng-rang-ai-${uniqueId()}`);
    await capture(page, 'AiCreate');
    await page.getByRole('button', { name: 'Đề xuất cấu trúc trang' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Cấu trúc đề xuất' })).toBeVisible();
    await capture(page, 'AiCreate-structure');

    const editor = new Editor(page);
    await editor.goto(board.site.id, board.pages.home.id);
    await editor.heroRow.click();
    const panel = await openAiAssistant(page);
    await panel.getByRole('button', { name: 'Viết lại' }).click();
    await expect(panel.getByRole('region', { name: 'Gợi ý cho Hero' })).toBeVisible();
    await capture(page, 'AiAssistant');
  });

  // Last: it changes the promotion page's draft, which the screens above draw.
  test('37 MotionPage, 38 MotionSection and 39 StyleLibrary', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1560 });
    const editor = new Editor(page);
    await editor.goto(board.site.id, board.pages.promo.id);
    const settings = page.getByRole('complementary', { name: 'Cài đặt trang' });
    await settings
      .getByRole('group', { name: 'Phong cách chuyển động' })
      .getByRole('button', { name: /^Mượt mà/ })
      .click();
    await editor.expectSaved();
    await capture(page, 'MotionPage');

    await page.setViewportSize({ width: 1440, height: 1200 });
    // Board 38's state: only the motion group is open, which this button leaves, and folded groups
    // stay folded on the next section.
    await settings.getByRole('button', { name: 'Chỉnh riêng cho từng section' }).click();
    await editor.rows
      .filter({ hasText: 'Lợi ích' })
      .first()
      .getByRole('button', { name: /^Lợi ích/ })
      .click();
    const enter = page.getByRole('group', { name: 'Cách xuất hiện' });
    await enter.getByRole('button', { name: /^Bật lên/ }).click();
    await enter.scrollIntoViewIfNeeded();
    await capture(page, 'MotionSection');

    await editor.canvas.getByRole('button', { name: 'Chạy thử hiệu ứng' }).click();
    await expect(page.getByText('Đã chạy thử xong', { exact: false })).toBeVisible({
      timeout: 30_000,
    });
    await capture(page, 'MotionSection-played');
    await page.getByRole('button', { name: 'Quay lại chỉnh sửa' }).click();

    await page.setViewportSize({ width: 1440, height: 1360 });
    await editor.structure.getByRole('button', { name: 'Chuyển động · Mượt mà' }).click();
    await settings.getByRole('button', { name: 'So sánh' }).click();
    const library = page.getByRole('dialog', { name: 'Phong cách chuyển động' });
    await library.getByRole('button', { name: 'Chọn Sang trọng' }).click();
    await capture(page, 'StyleLibrary');
  });

  // After the motion screens: paying moves the workspace to Gói Doanh nghiệp, which the screens
  // above draw on Gói Agency.
  test('29 Billing, the receipt and the card page of the fake gateway', async ({
    page,
    context,
  }) => {
    const workspaceId = board.site.workspaceId;
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(paymentsPath(workspaceId));
    await page.getByRole('button', { name: 'Thêm phương thức' }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Thêm phương thức thanh toán' }),
    ).toBeVisible();
    await capture(page, 'FakeGateway');
    await page.getByLabel('Số thẻ').fill(CARD_OK);
    await page.getByLabel('Hết hạn (MM/YY)').fill('12/35');
    await page.getByLabel('CVC').fill('123');
    await page.getByRole('button', { name: 'Lưu thẻ' }).click();
    await expect(page.getByText('Đã lưu thẻ', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Nhập thông tin' }).click();
    await page.getByLabel('Tên đơn vị').fill('Công ty TNHH Nha khoa Smile Care');
    await page.getByLabel('Mã số thuế').fill('0312345678');
    await page.getByLabel('Địa chỉ').fill('45 Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh');
    await page.getByLabel('Email nhận hóa đơn điện tử').fill('ketoan@smilecare.vn');
    await page.getByRole('button', { name: 'Lưu', exact: true }).click();
    await expect(page.getByText('Đã lưu thông tin xuất hóa đơn', { exact: true })).toBeVisible();

    await page.goto(`/workspaces/${workspaceId}/billing`);
    await page.getByRole('button', { name: 'Đổi gói' }).click();
    const dialog = page.getByRole('dialog', { name: 'Đổi gói' });
    await dialog.getByRole('radio', { name: /^Gói Doanh nghiệp/ }).check();
    await dialog.getByRole('button', { name: 'Theo tháng' }).click();
    await dialog.getByRole('button', { name: 'Thanh toán ngay 1.490.000 ₫' }).click();
    await expect(page.getByText('Đã đổi sang Gói Doanh nghiệp', { exact: true })).toBeVisible();

    await page.goto(paymentsPath(workspaceId));
    const history = page.getByRole('table', { name: 'Lịch sử giao dịch' });
    await expect(history.getByText('Đã thanh toán')).toBeVisible();
    await capture(page, 'Billing');

    const [receipt] = await Promise.all([
      context.waitForEvent('page'),
      history.getByRole('link', { name: /^Tải hóa đơn HD-/ }).click(),
    ]);
    await receipt.setViewportSize({ width: 1000, height: 900 });
    await expect(
      receipt.getByRole('heading', { level: 1, name: 'Biên nhận thanh toán' }),
    ).toBeVisible();
    await capture(receipt, 'Receipt');
  });
  // A workspace of its own: buying changes the plan's invoices and the licences it holds.
  test('31 MarketplaceItem when bought, and the marketplace row of 29 and its receipt', async ({
    page,
    browser,
    request,
    context,
  }) => {
    await page.setViewportSize({ width: 1440, height: 1080 });
    const { site } = await setUpSite(page.request);
    const workspaceId = site.workspaceId;
    const workspace = `/workspaces/${workspaceId}`;
    const item = `${workspace}/marketplace/mp-khai-truong-phong-tap`;
    await addCardViaGateway(page, workspaceId, CARD_OK);

    // Confirm.
    await page.goto(item);
    await page
      .getByRole('complementary', { name: 'Giá' })
      .getByRole('button', { name: 'Mua mẫu' })
      .click();
    let dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('checkbox', { name: TERMS_LABEL })).toBeVisible();
    await capture(page, 'MarketplaceItem-buy');
    await dialog.getByRole('button', { name: 'Hủy' }).click();

    // Declined: the card is changed at the gateway first.
    await addCardViaGateway(page, workspaceId, CARD_DECLINED);
    await page.goto(item);
    await page
      .getByRole('complementary', { name: 'Giá' })
      .getByRole('button', { name: 'Mua mẫu' })
      .click();
    dialog = page.getByRole('dialog');
    await tickAndPay(dialog);
    await expect(
      dialog.getByRole('alert').filter({ hasText: 'Ngân hàng từ chối thẻ' }),
    ).toBeVisible();
    await capture(page, 'MarketplaceItem-declined');
    await dialog.getByRole('button', { name: 'Đổi phương thức' }).click();
    await saveCardAtGateway(page, CARD_OK);
    dialog = page.getByRole('dialog');
    await expect(dialog.getByText('Đã lưu thẻ', { exact: true })).toBeVisible();

    // Waiting: the gateway's answer is held until the picture is taken.
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route('**/marketplace/purchases', async (route) => {
      await held;
      await route.continue();
    });
    await tickAndPay(dialog);
    await expect(dialog.getByText('Đang chờ cổng thanh toán xác nhận…')).toBeVisible();
    await capture(page, 'MarketplaceItem-waiting');
    release();
    await expect(dialog.getByText('Đã mua “Khai trương phòng tập”').first()).toBeVisible();
    await capture(page, 'MarketplaceItem-success');
    await dialog.getByRole('button', { name: 'Đóng' }).first().click();
    await expect(page.getByText('Workspace đã sở hữu · v1')).toBeVisible();
    await capture(page, 'MarketplaceItem-bought');

    // A member who cannot pay asks the owner.
    const editor = await joinAs(page.request, browser, request, workspaceId, 'editor', [site.id]);
    try {
      await editor.setViewportSize({ width: 1440, height: 1080 });
      await editor.goto(`${workspace}/marketplace/mp-mo-ban-du-an-can-ho`);
      await expect(
        editor
          .getByRole('complementary', { name: 'Giá' })
          .getByRole('button', { name: /^Đề xuất/ }),
      ).toBeVisible();
      await capture(editor, 'MarketplaceItem-notOwner');
    } finally {
      await editor.context().close();
    }

    // Board 29 with the row, and its receipt.
    await page.goto(paymentsPath(workspaceId));
    const history = page.getByRole('table', { name: 'Lịch sử giao dịch' });
    // The refused attempt stays as a voided row beside the paid one.
    const paid = history
      .getByRole('row')
      .filter({ hasText: 'Mẫu “Khai trương phòng tập” · Marketplace' })
      .filter({ hasText: 'Đã thanh toán' });
    await expect(paid).toHaveCount(1);
    await capture(page, 'Billing-marketplace');
    const [receipt] = await Promise.all([
      context.waitForEvent('page'),
      paid.getByRole('link', { name: /^Tải hóa đơn HD-/ }).click(),
    ]);
    await receipt.setViewportSize({ width: 1000, height: 900 });
    await expect(
      receipt.getByRole('heading', { level: 1, name: 'Biên nhận thanh toán' }),
    ).toBeVisible();
    await capture(receipt, 'Receipt-marketplace');
  });

  // Last: a workspace of its own whose clock is moved, so the states of T3 (ADR-035) show on
  // boards 28 and 29 without touching the board's data.
  test('28 and 29 in the life of a plan: past due, transfer, scheduled downgrade, cancel', async ({
    page,
    request,
  }) => {
    try {
      const { site } = await setUpSite(page.request);
      const workspaceId = site.workspaceId;
      const billing = `/workspaces/${workspaceId}/billing`;
      await addCardViaGateway(page, workspaceId, CARD_INSUFFICIENT_FUNDS);
      const trial = await billingSummaryOf(page.request, workspaceId);
      await setBillingClock(request, new Date(dateOf(trial.trialEndsAt).getTime() + MINUTE_MS));

      await page.setViewportSize({ width: 1440, height: 1200 });
      await page.goto(billing);
      await expect(page.getByRole('alert').filter({ hasText: 'chưa thành công' })).toBeVisible();
      await capture(page, 'Plan-past-due');

      await page.setViewportSize({ width: 1440, height: 1000 });
      await page.goto(paymentsPath(workspaceId));
      await expect(page.getByRole('alert').filter({ hasText: 'không thành công' })).toBeVisible();
      await capture(page, 'Billing-failed');
      await page.getByRole('button', { name: 'Chuyển khoản' }).click();
      await expect(
        page.getByRole('region', { name: /^Chuyển khoản hóa đơn HD-/ }).getByRole('img'),
      ).toBeVisible();
      // The toast of "Chuyển khoản" would cover the history in the picture.
      await expect(page.getByText('Đang chờ chuyển khoản', { exact: true })).toBeHidden({
        timeout: 20_000,
      });
      await capture(page, 'Billing-transfer');

      await page.setViewportSize({ width: 390, height: 844 });
      await page.reload();
      await expect(page.getByRole('region', { name: /^Chuyển khoản hóa đơn HD-/ })).toBeVisible();
      await capture(page, 'Billing-transfer-phone');
      await page.setViewportSize({ width: 1440, height: 1000 });

      await page.getByRole('link', { name: 'Mở trang chuyển khoản của cổng thanh toán' }).click();
      await expect(page.getByRole('heading', { level: 1, name: 'Chuyển khoản' })).toBeVisible();
      await capture(page, 'FakeTransfer');
      await page.getByRole('button', { name: 'Xác nhận đã nhận tiền' }).click();
      await expect(page.getByText('Đã nhận được chuyển khoản')).toBeVisible();

      // Paid, then a downgrade for the end of the period and "Hủy gói".
      await page.setViewportSize({ width: 1440, height: 1300 });
      await page.goto(billing);
      await page.getByRole('button', { name: 'Đổi gói' }).click();
      const dialog = page.getByRole('dialog', { name: 'Đổi gói' });
      await dialog.getByRole('radio', { name: /^Gói Cơ bản/ }).check();
      await expect(dialog.getByRole('list', { name: 'Điều gì thay đổi' })).toBeVisible();
      await capture(page, 'Plan-downgrade');
      await dialog.getByRole('button', { name: 'Lên lịch hạ gói' }).click();
      await expect(page.getByText(/^Chuyển sang Gói Cơ bản/)).toBeVisible();
      await closeToasts(page, 'Đã lên lịch đổi gói');
      await capture(page, 'Plan-scheduled');

      await page.getByRole('button', { name: 'Hủy gói' }).click();
      await expect(page.getByRole('alertdialog')).toBeVisible();
      await capture(page, 'Plan-cancel');
      await page.getByRole('alertdialog').getByRole('button', { name: 'Hủy gói' }).click();
      await expect(page.getByText(/^Gói sẽ dừng vào/)).toBeVisible();
      await closeToasts(page, 'Đã hủy gói');
      await capture(page, 'Plan-cancel-scheduled');
    } finally {
      await setBillingClock(request, null);
    }
  });

  // T4 (ADR-035): the renewal by bank transfer, on a workspace of its own whose clock is moved.
  test('28 and 29 with the renewal by bank transfer: the choice, the early invoice, the wait', async ({
    page,
    request,
  }) => {
    try {
      const { site } = await setUpSite(page.request);
      const workspaceId = site.workspaceId;
      await addCardViaGateway(page, workspaceId, CARD_OK);
      const trial = await billingSummaryOf(page.request, workspaceId);
      await setBillingClock(request, new Date(dateOf(trial.trialEndsAt).getTime() + MINUTE_MS));
      const periodEnd = dateOf((await billingSummaryOf(page.request, workspaceId)).periodEnd);

      await page.setViewportSize({ width: 1440, height: 1000 });
      await page.goto(paymentsPath(workspaceId));
      const group = page.getByRole('group', { name: 'Gia hạn bằng' });
      await expect(group).toBeVisible();
      await capture(page, 'Billing-renewal-method');
      // On a phone the two choices stack, each as wide as the card.
      await page.setViewportSize({ width: 390, height: 844 });
      await page.reload();
      await expect(group).toBeVisible();
      await capture(page, 'Billing-renewal-method-phone');
      await page.setViewportSize({ width: 1440, height: 1000 });
      await page.reload();
      await group.getByRole('radio', { name: /^Chuyển khoản ngân hàng/ }).click();
      await expect(page.getByRole('status').filter({ hasText: 'Hóa đơn kỳ sau' })).toBeVisible();
      await closeToasts(page, 'Gia hạn bằng chuyển khoản ngân hàng');
      await page.goto(`/workspaces/${workspaceId}/billing`);
      await expect(page.getByText(/chuyển khoản 599\.000 ₫, hóa đơn gửi/)).toBeVisible();
      await capture(page, 'Plan-transfer-renewal');

      // From the lead day the invoice exists, with its bank details and QR.
      await setBillingClock(request, new Date(periodEnd.getTime() - 7 * DAY_MS + MINUTE_MS));
      await page.goto(paymentsPath(workspaceId));
      await expect(
        page.getByRole('region', { name: /^Chuyển khoản hóa đơn gia hạn HD-/ }).getByRole('img'),
      ).toBeVisible();
      await capture(page, 'Billing-renewal-invoice');

      // The period ended with it unpaid: the workspace waits, in the grace.
      await setBillingClock(request, new Date(periodEnd.getTime() + MINUTE_MS));
      await page.goto(paymentsPath(workspaceId));
      const awaiting = page
        .getByRole('status')
        .filter({ hasText: /^Chờ chuyển khoản hóa đơn HD-/ });
      await expect(awaiting).toBeVisible();
      await capture(page, 'Billing-awaiting-transfer');
      // On a phone the banner's two actions wrap under its text, above the bank details.
      await page.setViewportSize({ width: 390, height: 844 });
      await page.reload();
      await expect(awaiting).toBeVisible();
      await expect(
        page.getByRole('region', { name: /^Chuyển khoản hóa đơn gia hạn HD-/ }).getByRole('img'),
      ).toBeVisible();
      await capture(page, 'Billing-awaiting-transfer-phone');
    } finally {
      await setBillingClock(request, null);
    }
  });
});

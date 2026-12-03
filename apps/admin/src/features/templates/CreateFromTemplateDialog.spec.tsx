import {
  type Access,
  endpoints,
  type TemplateSiteReadiness,
  type TemplateSummary,
} from '@plp/contracts';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../lib/api';
import { SITE_ID, siteFixture, WORKSPACE_ID } from '../dashboard/test-fixtures';
import { apiError, lastCallTo, renderWithProviders } from '../shell/test-utils';
import { CreateFromTemplateDialog } from './CreateFromTemplateDialog';
import { templateQueryKeys } from './queries';
import { readinessFixture, summaryFixture } from './test-fixtures';

const { router } = vi.hoisted(() => ({
  router: { push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() },
}));

vi.mock('next/navigation', () => ({ useRouter: () => router }));

vi.mock(import('../../lib/api'), async (importOriginal) => ({
  ...(await importOriginal()),
  api: vi.fn(),
}));

const apiMock = vi.mocked(api);
const KITCHEN_ID = '64b000000000000000000002';
const NEW_PAGE_ID = '64b000000000000000000777';

const smile = siteFixture({ publicOrigin: 'https://go.smilecare.vn' });
const kitchen = siteFixture({
  id: KITCHEN_ID,
  name: 'Bếp Nhà Mây',
  subdomain: 'bepnhamay',
  publicOrigin: 'https://bepnhamay.payload.site',
});

const NOT_READY = readinessFixture({
  siteId: KITCHEN_ID,
  confirmedRecipients: 0,
  recipientEmail: null,
  consentVersion: null,
  consentGaps: ['privacy', 'consent'],
});

/**
 * Slugs are free; each site answers its readiness; creating returns the new page; changing the
 * site's theme answers as `updateSite` says.
 */
function serve(
  readiness: Record<string, TemplateSiteReadiness>,
  create: () => Promise<unknown> = () => Promise.resolve({ page: { id: NEW_PAGE_ID } }),
  updateSite: () => Promise<unknown> = () => Promise.resolve(smile),
) {
  apiMock.mockImplementation((endpoint, _args, options) => {
    if (endpoint === endpoints.updateSite) {
      return updateSite();
    }
    if (endpoint === endpoints.slugAvailability) {
      const { slug } = (options as { query: { slug: string } }).query;
      return Promise.resolve({ slug, available: true, reason: null, message: null });
    }
    if (endpoint === endpoints.getTemplate) {
      const { siteId } = (options as { query: { siteId: string } }).query;
      return Promise.resolve({ site: readiness[siteId] ?? null });
    }
    if (endpoint === endpoints.createPage) {
      return create();
    }
    return Promise.reject(new Error('unexpected call'));
  });
}

function renderDialog(
  options: {
    role?: Access;
    siteId?: string;
    onTemplateChanged?: () => void;
    template?: TemplateSummary;
  } = {},
) {
  return renderWithProviders(
    <CreateFromTemplateDialog
      workspaceId={WORKSPACE_ID}
      template={options.template ?? summaryFixture('nha-khoa-uu-dai')}
      sites={[smile, kitchen]}
      initialSiteId={options.siteId ?? SITE_ID}
      role={options.role ?? 'owner'}
      open
      onOpenChange={vi.fn()}
      onTemplateChanged={options.onTemplateChanged ?? vi.fn()}
    />,
  );
}

beforeEach(() => {
  apiMock.mockReset();
  router.push.mockReset();
});

describe('CreateFromTemplateDialog', () => {
  it('starts from the template’s name, its slug and the chosen site', async () => {
    serve({ [SITE_ID]: readinessFixture() });
    renderDialog();
    const dialog = screen.getByRole('dialog', { name: 'Tạo trang từ mẫu' });
    expect(dialog).toHaveAccessibleDescription(
      'Trang mới là bản nháp. Chưa ai thấy cho tới khi bạn xuất bản.',
    );
    expect(within(dialog).getByRole('combobox', { name: 'Site' })).toHaveValue(SITE_ID);
    expect(within(dialog).getByRole('textbox', { name: /Tên trang/ })).toHaveValue(
      'Ưu đãi dịch vụ nha khoa',
    );
    expect(within(dialog).getByRole('textbox', { name: /Đường dẫn/ })).toHaveValue(
      'uu-dai-dich-vu-nha-khoa',
    );
    expect(within(dialog).getByText('go.smilecare.vn/')).toBeInTheDocument();
    // A long site address takes its own line rather than squeeze the slug (PageSlugField).
    expect(
      within(dialog).getByRole('textbox', { name: /Đường dẫn/ }).parentElement?.className,
    ).toMatch(/wrapPrefix/);
    expect(await within(dialog).findByText('Đường dẫn này dùng được.')).toBeInTheDocument();
    // The site has what the form needs: no note.
    expect(within(dialog).queryByRole('note')).toBeNull();
  });

  it('notes what a site misses for the form, and links where to set it up (createNeedsSetup)', async () => {
    const user = userEvent.setup();
    serve({ [SITE_ID]: readinessFixture(), [KITCHEN_ID]: NOT_READY });
    renderDialog();
    await user.selectOptions(screen.getByRole('combobox', { name: 'Site' }), KITCHEN_ID);

    const note = await screen.findByRole('note');
    expect(note).toHaveTextContent(
      'Bếp Nhà Mây chưa có nơi nhận lead và nội dung đồng ý. Bạn vẫn tạo được bản nháp. Trước khi xuất bản, hãy thiết lập ở Dữ liệu & đồng ý và Nơi nhận lead; checklist xuất bản sẽ chặn nếu còn thiếu.',
    );
    expect(within(note).getByRole('link', { name: 'Dữ liệu & đồng ý' })).toHaveAttribute(
      'href',
      `/sites/${KITCHEN_ID}/privacy`,
    );
    expect(within(note).getByRole('link', { name: 'Nơi nhận lead' })).toHaveAttribute(
      'href',
      `/sites/${KITCHEN_ID}/leads?recipients=open`,
    );
    expect(screen.getByText('bepnhamay.payload.site/')).toBeInTheDocument();
    expect(lastCallTo(apiMock, endpoints.getTemplate)).toMatchObject({
      args: [WORKSPACE_ID, 'nha-khoa-uu-dai'],
      options: { query: { siteId: KITCHEN_ID } },
    });
  });

  it('names who sets the site up for a role that cannot', async () => {
    serve({ [KITCHEN_ID]: NOT_READY });
    renderDialog({ role: 'editor', siteId: KITCHEN_ID });
    const note = await screen.findByRole('note');
    expect(note).toHaveTextContent('Chủ sở hữu và Quản trị cần thiết lập cho site;');
    expect(within(note).queryByRole('link')).toBeNull();
  });

  it('creates the draft from the version shown and opens the editor', async () => {
    const user = userEvent.setup();
    serve({ [SITE_ID]: readinessFixture() });
    renderDialog();
    const title = screen.getByRole('textbox', { name: /Tên trang/ });
    await user.clear(title);
    await user.type(title, 'Ưu đãi tẩy trắng');
    expect(screen.getByRole('textbox', { name: /Đường dẫn/ })).toHaveValue('uu-dai-tay-trang');
    await screen.findByText('Đường dẫn này dùng được.');
    await user.click(screen.getByRole('button', { name: 'Tạo bản nháp và mở editor' }));

    await waitFor(() => {
      expect(router.push).toHaveBeenCalledWith(`/sites/${SITE_ID}/pages/${NEW_PAGE_ID}/edit`);
    });
    expect(lastCallTo(apiMock, endpoints.createPage)).toEqual({
      args: [SITE_ID],
      options: {
        body: {
          title: 'Ưu đãi tẩy trắng',
          slug: 'uu-dai-tay-trang',
          start: {
            kind: 'template',
            source: 'system',
            templateId: 'nha-khoa-uu-dai',
            version: 3,
          },
        },
      },
    });
  });

  it('shows the address another page took on its field', async () => {
    const user = userEvent.setup();
    serve({ [SITE_ID]: readinessFixture() }, () =>
      Promise.reject(
        apiError(409, 'slug_taken', 'Đường dẫn này đã được một trang khác trong site dùng'),
      ),
    );
    renderDialog();
    await screen.findByText('Đường dẫn này dùng được.');
    await user.click(screen.getByRole('button', { name: 'Tạo bản nháp và mở editor' }));
    expect(
      await screen.findByText('Đường dẫn này đã được một trang khác trong site dùng'),
    ).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /Đường dẫn/ })).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(router.push).not.toHaveBeenCalled();
  });

  it('says what the form cannot show on a field', async () => {
    const user = userEvent.setup();
    serve({ [SITE_ID]: readinessFixture() }, () =>
      Promise.reject(
        apiError(422, 'validation_failed', 'Dữ liệu không hợp lệ', [
          { path: ['start', 'templateId'], code: 'custom', message: 'Mã mẫu không hợp lệ' },
        ]),
      ),
    );
    renderDialog();
    await screen.findByText('Đường dẫn này dùng được.');
    await user.click(screen.getByRole('button', { name: 'Tạo bản nháp và mở editor' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Mã mẫu không hợp lệ');
    expect(alert).toHaveAttribute('data-tone', 'danger');
    expect(within(alert).queryByRole('link')).toBeNull();
  });

  it('leads a read-only workspace to its plan rather than calling it a permission', async () => {
    const user = userEvent.setup();
    serve({ [SITE_ID]: readinessFixture() }, () =>
      Promise.reject(apiError(402, 'workspace_read_only', 'Workspace đang ở chế độ chỉ đọc')),
    );
    renderDialog();
    await screen.findByText('Đường dẫn này dùng được.');
    await user.click(screen.getByRole('button', { name: 'Tạo bản nháp và mở editor' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Workspace đang ở chế độ chỉ đọc');
    expect(alert).toHaveAttribute('data-tone', 'warning');
    expect(alert).toHaveTextContent('Theo gói');
    expect(within(alert).getByRole('link', { name: 'Xem gói & thanh toán' })).toHaveAttribute(
      'href',
      `/workspaces/${WORKSPACE_ID}/billing`,
    );
    expect(router.push).not.toHaveBeenCalled();
  });

  it('says the template was archived meanwhile, stops, and has the screen read it again', async () => {
    const user = userEvent.setup();
    const onTemplateChanged = vi.fn();
    serve({ [SITE_ID]: readinessFixture() }, () =>
      Promise.reject(
        apiError(409, 'template_archived', 'Mẫu “Ưu đãi dịch vụ nha khoa” đã được lưu trữ'),
      ),
    );
    const { queryClient } = renderDialog({ onTemplateChanged });
    queryClient.setQueryData(templateQueryKeys.all(WORKSPACE_ID), { items: [] });
    await screen.findByText('Đường dẫn này dùng được.');
    await user.click(screen.getByRole('button', { name: 'Tạo bản nháp và mở editor' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Mẫu “Ưu đãi dịch vụ nha khoa” đã được lưu trữ. Khôi phục mẫu ở “Template của workspace” để dùng lại.',
    );
    expect(screen.getByRole('button', { name: 'Tạo bản nháp và mở editor' })).toBeDisabled();
    expect(onTemplateChanged).toHaveBeenCalledOnce();
    expect(queryClient.getQueryState(templateQueryKeys.all(WORKSPACE_ID))?.isInvalidated).toBe(
      true,
    );
  });

  it('tells a role that cannot restore an archived template who can', async () => {
    const user = userEvent.setup();
    serve({ [SITE_ID]: readinessFixture() }, () =>
      Promise.reject(
        apiError(409, 'template_archived', 'Mẫu “Ưu đãi dịch vụ nha khoa” đã được lưu trữ'),
      ),
    );
    renderDialog({ role: 'contributor' });
    await screen.findByText('Đường dẫn này dùng được.');
    await user.click(screen.getByRole('button', { name: 'Tạo bản nháp và mở editor' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Chỉ Chủ sở hữu, Quản trị và Biên tập khôi phục được mẫu.');
    expect(alert).not.toHaveTextContent('Khôi phục mẫu');
  });

  it('offers the new version when the template changed since it was shown', async () => {
    const user = userEvent.setup();
    const onTemplateChanged = vi.fn();
    serve({ [SITE_ID]: readinessFixture() }, () =>
      Promise.reject(
        apiError(409, 'template_changed', 'Mẫu “Ưu đãi dịch vụ nha khoa” đã có phiên bản mới (v2)'),
      ),
    );
    renderDialog({ onTemplateChanged });
    await screen.findByText('Đường dẫn này dùng được.');
    await user.click(screen.getByRole('button', { name: 'Tạo bản nháp và mở editor' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Mẫu “Ưu đãi dịch vụ nha khoa” đã có phiên bản mới (v2)');
    expect(screen.getByRole('button', { name: 'Tạo bản nháp và mở editor' })).toBeDisabled();
    await user.click(within(alert).getByRole('button', { name: 'Xem phiên bản mới' }));
    expect(onTemplateChanged).toHaveBeenCalledOnce();
    expect(router.push).not.toHaveBeenCalled();
  });

  describe('the template’s own theme (ADR-038)', () => {
    // A template drawn with "Giấy dó" while the site uses "Bạc hà".
    const washi = { ...summaryFixture('nha-khoa-uu-dai'), themePresetId: 'washi' as const };
    const LABEL = 'Dùng màu và chữ của mẫu cho cả site: “Giấy dó” thay cho “Bạc hà”';

    it('is offered to the owner, on by default, and set on the site once the draft is made', async () => {
      const user = userEvent.setup();
      serve({ [SITE_ID]: readinessFixture() });
      renderDialog({ template: washi });
      const choice = screen.getByRole('checkbox', { name: LABEL });
      expect(choice).toBeChecked();
      expect(choice).toHaveAccessibleDescription(
        'Các trang khác của site đổi theo khi bạn xuất bản lại; trang đang live giữ giao diện cũ tới lúc đó.',
      );
      await screen.findByText('Đường dẫn này dùng được.');
      await user.click(screen.getByRole('button', { name: 'Tạo bản nháp và mở editor' }));

      await waitFor(() => {
        expect(router.push).toHaveBeenCalledWith(`/sites/${SITE_ID}/pages/${NEW_PAGE_ID}/edit`);
      });
      const order = apiMock.mock.calls
        .map(([endpoint]) => endpoint)
        .filter(
          (endpoint) => endpoint === endpoints.createPage || endpoint === endpoints.updateSite,
        );
      expect(order).toEqual([endpoints.createPage, endpoints.updateSite]);
      expect(lastCallTo(apiMock, endpoints.updateSite)).toEqual({
        args: [SITE_ID],
        options: { body: { themePresetId: 'washi' } },
      });
    });

    it('keeps the site’s theme when the owner turns it off', async () => {
      const user = userEvent.setup();
      serve({ [SITE_ID]: readinessFixture() });
      renderDialog({ template: washi });
      await user.click(screen.getByRole('checkbox', { name: LABEL }));
      await screen.findByText('Đường dẫn này dùng được.');
      await user.click(screen.getByRole('button', { name: 'Tạo bản nháp và mở editor' }));
      await waitFor(() => {
        expect(router.push).toHaveBeenCalledOnce();
      });
      expect(apiMock.mock.calls.some(([endpoint]) => endpoint === endpoints.updateSite)).toBe(
        false,
      );
    });

    it('is not offered when the site already uses it, nor to who cannot change site settings', () => {
      serve({ [SITE_ID]: readinessFixture() });
      const { unmount } = renderDialog({ template: summaryFixture('nha-khoa-uu-dai') });
      expect(screen.queryByRole('checkbox')).toBeNull();
      unmount();

      renderDialog({ template: washi, role: 'editor' });
      expect(screen.queryByRole('checkbox')).toBeNull();
      expect(
        screen.getByText(
          'Mẫu được thiết kế với theme “Giấy dó”, site đang dùng “Bạc hà”. Chủ sở hữu và Quản trị có thể đổi theme của site trong Cài đặt site.',
        ),
      ).toBeInTheDocument();
    });

    it('keeps the draft when only the theme failed, and opens it from there', async () => {
      const user = userEvent.setup();
      serve({ [SITE_ID]: readinessFixture() }, undefined, () =>
        Promise.reject(
          apiError(403, 'forbidden', 'Chỉ Chủ sở hữu và Quản trị được thực hiện thao tác này'),
        ),
      );
      renderDialog({ template: washi });
      await screen.findByText('Đường dẫn này dùng được.');
      await user.click(screen.getByRole('button', { name: 'Tạo bản nháp và mở editor' }));

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent('Đã tạo bản nháp nhưng chưa đổi được theme của site');
      expect(router.push).not.toHaveBeenCalled();
      // A second click would make a second page.
      expect(screen.getByRole('button', { name: 'Tạo bản nháp và mở editor' })).toBeDisabled();
      await user.click(within(alert).getByRole('button', { name: 'Mở bản nháp' }));
      expect(router.push).toHaveBeenCalledWith(`/sites/${SITE_ID}/pages/${NEW_PAGE_ID}/edit`);
    });
  });
});

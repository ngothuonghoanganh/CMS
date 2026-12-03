import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AddSectionDialog } from './AddSectionDialog';
import { makeStore, sectionIds } from './test-fixtures';
import { renderEditor } from './test-render';

function categoryNav() {
  return within(screen.getByRole('navigation', { name: 'Nhóm section' }));
}

describe('AddSectionDialog', () => {
  it('says where the section goes and lists categories with counts', () => {
    renderEditor(<AddSectionDialog open onOpenChange={vi.fn()} requestedIndex={2} />, {
      store: makeStore(),
    });
    const dialog = screen.getByRole('dialog', { name: 'Thêm section' });
    expect(dialog).toHaveAccessibleDescription('Chèn sau Hero · vị trí 3 / 6');
    const hero = categoryNav().getByRole('button', { name: /^Thanh điều hướng/ });
    expect(hero).toHaveTextContent('2');
    expect(categoryNav().getByRole('button', { name: /^Hero/ })).toHaveTextContent('4');
    expect(
      screen.getByText(
        'Section mới có nội dung mẫu được đánh dấu. Trang sẽ nhắc nếu còn nội dung mẫu khi xuất bản.',
      ),
    ).toBeInTheDocument();
  });

  it('places a new section before the footer even when the open group has nothing to add', async () => {
    const user = userEvent.setup();
    // "Thêm section" at the end of the structure asks for the last index.
    renderEditor(<AddSectionDialog open onOpenChange={vi.fn()} requestedIndex={5} />, {
      store: makeStore(),
    });
    // The page already has its footer: the group offers nothing selectable.
    await user.click(categoryNav().getByRole('button', { name: /^Chân trang/ }));
    expect(screen.getByRole('dialog', { name: 'Thêm section' })).toHaveAccessibleDescription(
      'Chèn sau Câu hỏi thường gặp · vị trí 5 / 6',
    );
  });

  it('filters by name and description, ignoring Vietnamese accents', async () => {
    const user = userEvent.setup();
    renderEditor(<AddSectionDialog open onOpenChange={vi.fn()} requestedIndex={2} />, {
      store: makeStore(),
    });
    await user.type(screen.getByRole('searchbox', { name: 'Tìm section' }), 'nhan xet');
    const categories = categoryNav().getAllByRole('button');
    expect(categories).toHaveLength(1);
    expect(categories[0]).toHaveTextContent('Bằng chứng xã hội');
    expect(screen.getByRole('button', { name: /^Nhận xét dạng thẻ/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Trích dẫn nổi bật/ })).toBeInTheDocument();
    expect(
      screen.getByText('2 section phù hợp với “nhan xet”.', { selector: '[aria-live="polite"]' }),
    ).toBeInTheDocument();

    await user.clear(screen.getByRole('searchbox', { name: 'Tìm section' }));
    await user.type(screen.getByRole('searchbox', { name: 'Tìm section' }), 'form + ban do');
    expect(
      screen.getByText('Không tìm thấy section phù hợp với “form + ban do”.', { selector: 'p' }),
    ).toBeVisible();
    // The result of typing is announced (WCAG 4.1.3).
    expect(
      screen.getByText('Không tìm thấy section phù hợp với “form + ban do”.', {
        selector: '[aria-live="polite"]',
      }),
    ).toBeInTheDocument();
  });

  it('disables singletons that are already on the page', async () => {
    const user = userEvent.setup();
    renderEditor(<AddSectionDialog open onOpenChange={vi.fn()} requestedIndex={2} />, {
      store: makeStore(),
    });
    await user.click(categoryNav().getByRole('button', { name: /^Chân trang/ }));
    const card = screen.getByRole('button', { name: /^Chân trang cơ bản/ });
    expect(card).toHaveAttribute('aria-disabled', 'true');
    expect(within(card).getByText('Đã có trên trang')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Thêm section' })).toBeDisabled();
  });

  it('marks variants recommended for the page goal', async () => {
    const user = userEvent.setup();
    renderEditor(<AddSectionDialog open onOpenChange={vi.fn()} requestedIndex={2} />, {
      store: makeStore(),
    });
    // A promotion page collects contacts with the form (ADR-016), not the band.
    await user.click(categoryNav().getByRole('button', { name: /^Form & liên hệ/ }));
    expect(
      within(screen.getByRole('button', { name: /^Form đăng ký/ })).getByText('Hợp mục tiêu'),
    ).toBeInTheDocument();
    await user.click(categoryNav().getByRole('button', { name: /^Kêu gọi hành động/ }));
    expect(
      within(screen.getByRole('button', { name: /^Dải kêu gọi/ })).queryByText('Hợp mục tiêu'),
    ).toBeNull();
  });

  it('inserts the chosen variant at the requested index and selects it', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    const store = makeStore();
    renderEditor(<AddSectionDialog open onOpenChange={onOpenChange} requestedIndex={2} />, {
      store,
    });
    await user.click(categoryNav().getByRole('button', { name: /^Bằng chứng xã hội/ }));
    const quote = screen.getByRole('button', { name: /^Trích dẫn nổi bật/ });
    await user.click(quote);
    expect(quote).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Thêm “Trích dẫn nổi bật”' }));

    const added = store.getState().draft.composition.sections[2];
    expect(added).toMatchObject({ type: 'testimonials', variant: 'quote' });
    expect(store.getState().selection.sectionId).toBe(added?.id);
    expect(sectionIds(store)).toHaveLength(6);
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(
      screen.getByText('Đã thêm Cảm nhận khách hàng “Trích dẫn nổi bật” ở vị trí 3.'),
    ).toBeInTheDocument();
  });

  it('puts a navigation bar first even when asked for another index', async () => {
    const user = userEvent.setup();
    const store = makeStore();
    store.getState().removeSection('navbar000001');
    renderEditor(<AddSectionDialog open onOpenChange={vi.fn()} requestedIndex={3} />, {
      store,
    });
    await user.click(categoryNav().getByRole('button', { name: /^Thanh điều hướng/ }));
    expect(screen.getByRole('dialog', { name: 'Thêm section' })).toHaveAccessibleDescription(
      'Chèn vào đầu trang · vị trí 1 / 5',
    );
    await user.click(screen.getByRole('button', { name: 'Thêm “Logo · nút”' }));
    expect(store.getState().draft.composition.sections[0]?.type).toBe('navbar');
  });

  it('offers the cards of the board: steps, partner logos, before and after, quick contact, stats', async () => {
    const user = userEvent.setup();
    renderEditor(<AddSectionDialog open onOpenChange={vi.fn()} requestedIndex={2} />, {
      store: makeStore(),
    });
    const cards = [
      ['Lợi ích & tính năng', 5, 'Quy trình 3 bước', 'Khách biết điều gì xảy ra sau khi đăng ký.'],
      ['Bằng chứng xã hội', 7, 'Logo đối tác', 'Hàng logo đơn sắc, tự xuống dòng trên điện thoại.'],
      ['Bằng chứng xã hội', 7, 'Trước & sau', 'Hai ảnh so sánh, có chú thích và mô tả ảnh.'],
      [
        'Bằng chứng xã hội',
        7,
        'Số liệu nổi bật',
        'Các con số lớn xếp thành hàng, hai cột trên điện thoại.',
      ],
      ['Form & liên hệ', 5, 'Gọi / Zalo nhanh', 'Hai nút liên hệ trực tiếp, không cần form.'],
      [
        'Ưu đãi & bảng giá',
        6,
        'Có hạn chót',
        'Đếm ngược tới hạn chót; hết hạn thì trang tự báo ưu đãi đã kết thúc.',
      ],
      [
        'Ưu đãi & bảng giá',
        6,
        'Trả góp',
        'Mỗi gói ghi số tiền mỗi kỳ, số kỳ và tổng chi phí phải trả.',
      ],
      [
        'Form & liên hệ',
        5,
        'Các chi nhánh',
        'Tối đa 8 chi nhánh, mỗi nơi một thẻ có nút chỉ đường.',
      ],
    ] as const;
    for (const [category, count, name, description] of cards) {
      const group = categoryNav().getByRole('button', { name: new RegExp(`^${category}`) });
      expect(group).toHaveTextContent(String(count));
      await user.click(group);
      const card = screen.getByRole('button', { name: new RegExp(`^${name}`) });
      expect(card).toHaveTextContent(description);
    }
    // "Form + bản đồ" and saved sections stay hidden (§2.1, rule 9); pricing is back (ADR-038).
    expect(screen.queryByRole('button', { name: /^Form \+ bản đồ/ })).toBeNull();
  });

  it.each([
    ['zalo', 'Gọi / Zalo nhanh'],
    ['lien he truc tiep', 'Gọi / Zalo nhanh'],
    ['logo', 'Logo đối tác'],
    ['truoc', 'Trước & sau'],
    ['quy trinh', 'Quy trình 3 bước'],
    ['so lieu', 'Số liệu nổi bật'],
    ['tra gop', 'Trả góp'],
    ['chi duong', 'Địa chỉ & giờ mở cửa'],
    ['uu dai', 'Thẻ ưu đãi'],
  ])('finds “%s” by search', async (query, name) => {
    const user = userEvent.setup();
    renderEditor(<AddSectionDialog open onOpenChange={vi.fn()} requestedIndex={2} />, {
      store: makeStore(),
    });
    await user.type(screen.getByRole('searchbox', { name: 'Tìm section' }), query);
    expect(screen.getByRole('button', { name: new RegExp(`^${name}`) })).toBeInTheDocument();
  });

  it('inserts a quick contact with its two buttons waiting for a number', async () => {
    const user = userEvent.setup();
    const store = makeStore();
    renderEditor(<AddSectionDialog open onOpenChange={vi.fn()} requestedIndex={2} />, {
      store,
    });
    await user.click(categoryNav().getByRole('button', { name: /^Form & liên hệ/ }));
    await user.click(screen.getByRole('button', { name: /^Gọi \/ Zalo nhanh/ }));
    await user.click(screen.getByRole('button', { name: 'Thêm “Gọi / Zalo nhanh”' }));
    const added = store.getState().draft.composition.sections[2];
    expect(added).toMatchObject({
      type: 'quick_contact',
      variant: 'buttons',
      content: {
        call: { label: 'Gọi ngay', link: { kind: 'phone', phone: '' } },
        zalo: { label: 'Nhắn Zalo', link: { kind: 'zalo', phone: '' } },
      },
    });
    expect(screen.getByText('Đã thêm Gọi / Zalo nhanh ở vị trí 3.')).toBeInTheDocument();
  });

  it('names a process by its section and its card, not as any benefits', async () => {
    const user = userEvent.setup();
    const store = makeStore();
    renderEditor(<AddSectionDialog open onOpenChange={vi.fn()} requestedIndex={2} />, {
      store,
    });
    await user.click(categoryNav().getByRole('button', { name: /^Lợi ích & tính năng/ }));
    await user.click(screen.getByRole('button', { name: /^Quy trình 3 bước/ }));
    await user.click(screen.getByRole('button', { name: 'Thêm “Quy trình 3 bước”' }));
    expect(store.getState().draft.composition.sections[2]).toMatchObject({
      type: 'benefits',
      variant: 'steps',
    });
    expect(screen.getByText('Đã thêm Lợi ích “Quy trình 3 bước” ở vị trí 3.')).toBeInTheDocument();
  });

  it('opens the first category with something to add', () => {
    renderEditor(<AddSectionDialog open onOpenChange={vi.fn()} requestedIndex={2} />, {
      store: makeStore(),
    });
    expect(screen.getByRole('heading', { level: 2, name: 'Hero' })).toBeInTheDocument();
    expect(categoryNav().getByRole('button', { name: /^Hero/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Thêm “Chữ · Ảnh”' })).toBeEnabled();
  });
});

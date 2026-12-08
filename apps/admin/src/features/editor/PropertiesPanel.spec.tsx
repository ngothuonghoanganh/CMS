import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { getAtPath } from '@plp/sections/schema';
import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PropertiesPanel } from './PropertiesPanel';
import {
  ASSET_ID,
  makeStore,
  OTHER_PAGE_ID,
  pageDetail,
  pageSummary,
  sampleComposition,
  sectionById,
} from './test-fixtures';
import { renderEditor } from './test-render';

const HERO = 'hero00000001';
const BENEFITS = 'benefits0001';
const FAQ = 'faq000000001';

function fieldBox(path: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(`[data-field-path="${path}"]`);
  if (!element) {
    throw new Error(`No field ${path}`);
  }
  return element;
}

describe('PropertiesPanel', () => {
  it('shows the page settings while nothing is selected: motion, and the SEO shortcut', async () => {
    const user = userEvent.setup();
    renderEditor(<PropertiesPanel />, { store: makeStore() });
    expect(screen.getByRole('heading', { name: 'Cài đặt trang', level: 2 })).toBeInTheDocument();
    expect(screen.getByText(/Chọn một section trên trang/)).toBeInTheDocument();
    const motionTab = screen.getByRole('tab', { name: 'Chuyển động' });
    expect(motionTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('group', { name: 'Phong cách chuyển động' })).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'SEO & chia sẻ' }));
    expect(screen.getByRole('link', { name: 'Cài đặt trang & SEO' })).toHaveAttribute(
      'href',
      '/sites/64b000000000000000000001/pages/64b000000000000000000002/seo',
    );
    // Arrow keys move between the tabs.
    await user.keyboard('{ArrowLeft}');
    expect(motionTab).toHaveFocus();
    expect(motionTab).toHaveAttribute('aria-selected', 'true');
  });

  it('edits a navbar menu: section targets only, the phone menu, and why it is not see-through', async () => {
    const user = userEvent.setup();
    const store = makeStore();
    const navbar = 'navbar000001';
    store.getState().setVariant(navbar, 'overlay');
    store.getState().select(navbar, 'links.0.link.label');
    renderEditor(<PropertiesPanel />, { store });

    // The next section is not a Hero "Ảnh nền" with a photo: the panel says how the bar draws.
    expect(
      screen.getByText(/Thanh chỉ trong suốt khi section ngay sau là Hero “Ảnh nền” đã có ảnh/),
    ).toBeInTheDocument();
    // A menu item only leads to a section: there is no kind to choose, only the section.
    const item = within(fieldBox('links.0.link.link'));
    expect(item.queryByLabelText(/^Khi bấm, đưa tới/)).toBeNull();
    await user.selectOptions(item.getByLabelText(/^Section đích/), FAQ);
    expect(getAtPath(sectionById(store, navbar).content, 'links.0.link.link')).toEqual({
      kind: 'section',
      sectionId: FAQ,
    });
    // An absent choice shows its first option, the chips.
    const phoneMenu = within(fieldBox('mobileMenu')).getByRole('combobox');
    expect(phoneMenu).toHaveValue('chips');
    await user.selectOptions(phoneMenu, 'burger');
    expect(getAtPath(sectionById(store, navbar).content, 'mobileMenu')).toBe('burger');
    // The strip's own fields belong to "Dải thông tin" only.
    expect(document.querySelector('[data-field-path="hotline"]')).toBeNull();
  });

  it('folds a group away, keeps it folded on the next section, and opens it for a field', async () => {
    const user = userEvent.setup();
    const store = makeStore();
    store.getState().select(HERO);
    renderEditor(<PropertiesPanel />, { store });

    const layout = screen.getByRole('button', { name: 'BỐ CỤC' });
    expect(layout).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('group', { name: 'Kiểu bố cục' })).toBeInTheDocument();
    await user.click(layout);
    expect(layout).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('group', { name: 'Kiểu bố cục' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'NỘI DUNG' }));
    expect(screen.queryByLabelText(/^Tiêu đề/)).not.toBeInTheDocument();

    act(() => {
      store.getState().select(BENEFITS);
    });
    expect(screen.getByRole('button', { name: 'BỐ CỤC' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(screen.getByRole('button', { name: 'HIỂN THỊ' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );

    // A publish check's "Sửa ngay" selects a field: its group opens again.
    act(() => {
      store.getState().select(HERO, 'heading');
    });
    expect(screen.getByRole('button', { name: 'NỘI DUNG' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(screen.getByLabelText(/^Tiêu đề/)).toBeInTheDocument();
  });

  it('opens only the section motion from "Chỉnh riêng cho từng section" (boards 37 and 38)', async () => {
    const user = userEvent.setup();
    const store = makeStore();
    store.getState().setMotionStyle('smooth');
    renderEditor(<PropertiesPanel />, { store });

    await user.click(screen.getByRole('button', { name: 'Chỉnh riêng cho từng section' }));
    expect(store.getState().selection.sectionId).toBe(BENEFITS);
    const motion = screen.getByRole('button', { name: 'HIỆU ỨNG XUẤT HIỆN' });
    expect(motion).toHaveAttribute('aria-expanded', 'true');
    for (const label of ['NỘI DUNG', 'BỐ CỤC', 'HIỂN THỊ']) {
      expect(screen.getByRole('button', { name: label })).toHaveAttribute('aria-expanded', 'false');
    }
    await vi.waitFor(() => {
      expect(motion).toHaveFocus();
    });
  });

  it('renders the hero fields with counters, and typing is one undo step', async () => {
    const user = userEvent.setup();
    const store = makeStore();
    store.getState().select(HERO);
    renderEditor(<PropertiesPanel />, { store });

    expect(screen.getByRole('heading', { name: 'Hero', level: 2 })).toBeInTheDocument();
    expect(screen.getByText('Section 2 / 5')).toBeInTheDocument();
    for (const label of ['NỘI DUNG', 'BỐ CỤC', 'HIỂN THỊ']) {
      expect(screen.getByRole('heading', { name: label })).toBeInTheDocument();
    }
    expect(screen.getByLabelText('Dòng nhỏ phía trên · nội dung mẫu')).toBeInTheDocument();
    const heading = screen.getByLabelText(/^Tiêu đề/);
    expect(within(fieldBox('heading')).getByText('46 / 80')).toBeInTheDocument();

    await user.clear(heading);
    await user.type(heading, 'Niềng răng');
    await user.tab();
    expect(sectionById(store, HERO).content.heading).toBe('Niềng răng');
    expect(within(fieldBox('heading')).getByText('10 / 80')).toBeInTheDocument();
    expect(store.getState().history.past).toHaveLength(1);
    expect(sectionById(store, HERO).samplePaths).not.toContain('heading');
  });

  it('edits a button label and its link, refusing an invalid phone number', async () => {
    const user = userEvent.setup();
    const store = makeStore();
    store.getState().select(HERO);
    renderEditor(<PropertiesPanel />, {
      store,
      sitePages: [pageSummary({ id: OTHER_PAGE_ID, title: 'Bảng giá', liveRelease: null })],
    });
    const primary = within(fieldBox('primaryCta'));
    expect(primary.getByLabelText(/^Chữ trên nút/)).toHaveValue('Đăng ký tư vấn');
    const target = primary.getByLabelText(/^Khi bấm, đưa tới/);
    expect(within(target).getByRole('option', { name: 'Gọi điện thoại' })).toBeInTheDocument();

    await user.selectOptions(target, 'phone');
    const phone = primary.getByLabelText('Số điện thoại');
    await user.type(phone, '09ab');
    await user.tab();
    expect(primary.getByText('Số điện thoại chỉ gồm chữ số, dấu + và khoảng trắng')).toBeVisible();
    expect(getAtPath(sectionById(store, HERO).content, 'primaryCta.link')).toEqual({
      kind: 'phone',
      phone: '',
    });

    await user.clear(phone);
    await user.type(phone, '0901 234 567');
    await user.tab();
    expect(getAtPath(sectionById(store, HERO).content, 'primaryCta.link')).toEqual({
      kind: 'phone',
      phone: '0901 234 567',
    });

    await user.selectOptions(primary.getByLabelText(/^Khi bấm, đưa tới/), 'page');
    expect(primary.getByRole('option', { name: 'Bảng giá (chưa live)' })).toBeInTheDocument();
    expect(getAtPath(sectionById(store, HERO).content, 'primaryCta.link')).toEqual({
      kind: 'page',
      pageId: OTHER_PAGE_ID,
    });
  });

  it('describes a chosen image and warns while its description is missing', async () => {
    const user = userEvent.setup();
    const store = makeStore();
    store
      .getState()
      .updateContent(HERO, 'image', { assetId: ASSET_ID, alt: '', decorative: false });
    store.getState().select(HERO);
    renderEditor(<PropertiesPanel />, { store });
    const image = within(fieldBox('image'));
    expect(image.getByRole('button', { name: 'Thay ảnh' })).toBeInTheDocument();
    expect(image.getByText('Cảnh báo: chưa có mô tả ảnh')).toBeInTheDocument();
    await user.type(
      image.getByLabelText(/^Mô tả ảnh cho người dùng trình đọc màn hình/),
      'Bác sĩ tư vấn',
    );
    expect(image.queryByText('Cảnh báo: chưa có mô tả ảnh')).toBeNull();
    await user.click(image.getByLabelText('Ảnh chỉ để trang trí'));
    expect(getAtPath(sectionById(store, HERO).content, 'image.decorative')).toBe(true);
  });

  it('labels a template’s sample image until another image is picked (ADR-038)', () => {
    const composition = sampleComposition();
    const sampled = {
      ...composition,
      sections: composition.sections.map((section) =>
        section.id === HERO
          ? {
              ...section,
              content: {
                ...section.content,
                image: { assetId: ASSET_ID, alt: 'Minh họa phòng nha', decorative: false },
              },
              samplePaths: [...section.samplePaths, 'image'],
            }
          : section,
      ),
    };
    const store = makeStore({ detail: pageDetail(sampled) });
    store.getState().select(HERO);
    renderEditor(<PropertiesPanel />, { store });
    const image = within(fieldBox('image'));
    expect(image.getByText('Ảnh mẫu')).toBeInTheDocument();
    expect(image.getByText(/Thay bằng ảnh thật của bạn trước khi xuất bản/)).toBeInTheDocument();
    // Editing its description keeps the sample; picking another image is what replaces it.
    act(() => {
      store.getState().updateContent(HERO, 'image.alt', 'Phòng nha của chúng tôi');
    });
    expect(image.getByText('Ảnh mẫu')).toBeInTheDocument();
    act(() => {
      store.getState().updateContent(HERO, 'image', {
        assetId: ASSET_ID,
        alt: 'Phòng nha của chúng tôi',
        decorative: false,
      });
    });
    expect(image.queryByText('Ảnh mẫu')).toBeNull();
    expect(sectionById(store, HERO).samplePaths).not.toContain('image');
  });

  it('keeps the focus on the image button after "Gỡ ảnh" removes itself', async () => {
    const user = userEvent.setup();
    const store = makeStore();
    store
      .getState()
      .updateContent(HERO, 'image', { assetId: ASSET_ID, alt: 'Bác sĩ', decorative: false });
    store.getState().select(HERO);
    renderEditor(<PropertiesPanel />, { store });
    const image = within(fieldBox('image'));
    await user.click(image.getByRole('button', { name: 'Gỡ ảnh' }));
    expect(image.getByRole('button', { name: 'Chọn ảnh' })).toHaveFocus();
    expect(getAtPath(sectionById(store, HERO).content, 'image.assetId')).toBeNull();
  });

  it('switches variants, hiding fields the variant does not use', async () => {
    const user = userEvent.setup();
    const store = makeStore();
    store.getState().select(HERO);
    renderEditor(<PropertiesPanel />, { store });
    const variants = screen.getByRole('group', { name: 'Kiểu bố cục' });
    expect(within(variants).getByRole('button', { name: 'Chữ · Ảnh' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByLabelText('Thứ tự trên điện thoại')).toBeInTheDocument();
    await user.click(within(variants).getByRole('button', { name: 'Căn giữa' }));
    expect(sectionById(store, HERO).variant).toBe('centered');
    expect(document.querySelector('[data-field-path="image"]')).toBeNull();
    expect(document.querySelector('[data-field-path="secondaryCta"]')).toBeNull();
    expect(screen.queryByLabelText('Thứ tự trên điện thoại')).toBeNull();
  });

  it('offers the mobile order only where the image and the text swap places on mobile', async () => {
    const user = userEvent.setup();
    const store = makeStore();
    store.getState().select(HERO);
    renderEditor(<PropertiesPanel />, { store });
    const variants = screen.getByRole('group', { name: 'Kiểu bố cục' });
    // "Ảnh nền" puts the photo behind the text: it keeps its image, with nothing to reorder.
    await user.click(within(variants).getByRole('button', { name: 'Ảnh nền' }));
    expect(sectionById(store, HERO).variant).toBe('background');
    expect(fieldBox('image')).toBeInTheDocument();
    expect(screen.queryByLabelText('Thứ tự trên điện thoại')).toBeNull();
    expect(store.getState().setMobileOrder(HERO, 'media-first')).toBe(false);

    await user.click(within(variants).getByRole('button', { name: 'Chữ · Ảnh' }));
    expect(screen.getByLabelText('Thứ tự trên điện thoại')).toBeInTheDocument();
  });

  it('sets color scheme, spacing and visibility through the commands', async () => {
    const user = userEvent.setup();
    const store = makeStore();
    store.getState().select(HERO);
    renderEditor(<PropertiesPanel />, { store });
    const schemes = screen.getByRole('group', { name: 'Bảng màu của section' });
    expect(within(schemes).getAllByRole('button')).toHaveLength(4);
    expect(screen.getByText('Đạt tương phản AA')).toBeInTheDocument();
    await user.click(within(schemes).getByRole('button', { name: 'Tối' }));
    await user.click(screen.getByRole('button', { name: 'Rộng' }));
    await user.click(screen.getByRole('switch', { name: 'Hiện trên điện thoại' }));
    expect(sectionById(store, HERO)).toMatchObject({
      colorScheme: 'dark',
      spacing: 'spacious',
      visibility: { desktop: true, mobile: false },
    });
    expect(
      screen.getByText(
        'Nội dung luôn giống nhau trên mọi thiết bị; chỉ thứ tự và ẩn/hiện được tùy chỉnh.',
      ),
    ).toBeInTheDocument();
  });

  it('renders list items and disables adding at the maximum', async () => {
    const user = userEvent.setup();
    const store = makeStore();
    store.getState().select(BENEFITS);
    renderEditor(<PropertiesPanel />, { store });
    const list = within(fieldBox('items'));
    expect(list.getByText('3 / 6')).toBeInTheDocument();
    expect(list.getByRole('button', { name: /Lợi ích thứ nhất/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    await user.click(list.getByRole('button', { name: /Lợi ích thứ nhất/ }));
    expect(list.getByLabelText('Biểu tượng')).toBeInTheDocument();

    const add = list.getByRole('button', { name: 'Thêm lợi ích' });
    await user.click(add);
    await user.click(add);
    await user.click(add);
    expect(list.getByText('6 / 6')).toBeInTheDocument();
    expect(add).toBeDisabled();
    expect(add).toHaveAccessibleDescription('Tối đa 6 lợi ích');
    expect(store.getState().addListItem(BENEFITS, 'items')).toBe(false);
  });

  it('disables removing items at the minimum of the variant, with the reason', async () => {
    const user = userEvent.setup();
    const store = makeStore();
    store.getState().select(BENEFITS);
    renderEditor(<PropertiesPanel />, { store });
    // "Lưới 3–6 lợi ích" keeps at least 3.
    let list = within(fieldBox('items'));
    expect(list.getByText('3 / 6')).toBeInTheDocument();
    expect(list.getByRole('button', { name: 'Xóa lợi ích 3' })).toBeDisabled();
    expect(list.getByRole('button', { name: 'Xóa lợi ích 3' })).toHaveAccessibleDescription(
      'Cần ít nhất 3 lợi ích, nên chưa xóa được.',
    );

    // "Xen kẽ ảnh và chữ" works with 2.
    await user.click(screen.getByRole('button', { name: /Xen kẽ ảnh và chữ/ }));
    list = within(fieldBox('items'));
    await user.click(list.getByRole('button', { name: 'Xóa lợi ích 3' }));
    expect(list.getByText('2 / 6')).toBeInTheDocument();
    const remove = list.getByRole('button', { name: 'Xóa lợi ích 1' });
    expect(remove).toBeDisabled();
    expect(remove).toHaveAccessibleDescription('Cần ít nhất 2 lợi ích, nên chưa xóa được.');
  });

  it('keeps keyboard focus on the list after deleting the last item', async () => {
    const user = userEvent.setup();
    const store = makeStore();
    store.getState().select(BENEFITS);
    renderEditor(<PropertiesPanel />, { store });
    const list = within(fieldBox('items'));
    await user.click(list.getByRole('button', { name: 'Thêm lợi ích' }));
    list.getByRole('button', { name: 'Xóa lợi ích 4' }).focus();
    await user.keyboard('{Enter}');
    expect(getAtPath(sectionById(store, BENEFITS).content, 'items')).toHaveLength(3);
    expect(list.getByRole('button', { name: /^Lợi ích thứ ba/ })).toHaveFocus();
  });

  it('follows the moved item with focus, so pressing again moves it further', async () => {
    const user = userEvent.setup();
    const store = makeStore();
    store.getState().select(FAQ);
    renderEditor(<PropertiesPanel />, { store });
    const list = within(fieldBox('items'));
    const first = getAtPath(sectionById(store, FAQ).content, 'items.0.question');
    list.getByRole('button', { name: 'Chuyển câu hỏi 1 xuống' }).focus();
    await user.keyboard('{Enter}');
    expect(list.getByRole('button', { name: 'Chuyển câu hỏi 2 xuống' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(getAtPath(sectionById(store, FAQ).content, 'items.2.question')).toBe(first);
    // At the end of the list "xuống" is disabled: focus moves to "lên" of the same item.
    expect(list.getByRole('button', { name: 'Chuyển câu hỏi 3 lên' })).toHaveFocus();
  });

  it('reorders list items with the arrow buttons', async () => {
    const user = userEvent.setup();
    const store = makeStore();
    store.getState().select(FAQ);
    renderEditor(<PropertiesPanel />, { store });
    const list = within(fieldBox('items'));
    expect(list.getByRole('button', { name: 'Chuyển câu hỏi 1 lên' })).toBeDisabled();
    await user.click(list.getByRole('button', { name: 'Chuyển câu hỏi 1 xuống' }));
    expect(getAtPath(sectionById(store, FAQ).content, 'items.1.question')).toBe(
      'Câu hỏi khách hàng hay hỏi nhất?',
    );
    expect(screen.getByText('Đã chuyển câu hỏi tới vị trí 2 / 3.')).toBeInTheDocument();
  });

  it('expands the list item of a focused field path', () => {
    const store = makeStore();
    store.getState().select(FAQ, 'items.2.answer');
    renderEditor(<PropertiesPanel />, { store });
    const item = within(fieldBox('items.2'));
    expect(item.getByRole('button', { name: /Tôi cần chuẩn bị gì\?/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(item.getByLabelText(/^Trả lời/)).toBeInTheDocument();
  });

  it('asks the call and Zalo buttons for a number only, and for at least one of them', async () => {
    const user = userEvent.setup();
    const store = makeStore();
    store.getState().addSection('quick_contact', 'buttons', 2);
    const id = store.getState().draft.composition.sections[2]?.id ?? '';
    renderEditor(<PropertiesPanel />, { store });

    const call = within(fieldBox('call'));
    expect(screen.getByRole('group', { name: 'Nút gọi điện' })).toBe(fieldBox('call'));
    // A call button calls: nothing else to choose, the number is what it still needs.
    expect(call.queryByLabelText(/^Khi bấm, đưa tới/)).toBeNull();
    const phone = call.getByLabelText(/^Số điện thoại/);
    expect(call.getByText('Nhập số trước khi xuất bản.')).toBeInTheDocument();
    await user.type(phone, '0901 234 567');
    await user.tab();
    expect(getAtPath(sectionById(store, id).content, 'call.link')).toEqual({
      kind: 'phone',
      phone: '0901 234 567',
    });
    expect(call.queryByText('Nhập số trước khi xuất bản.')).toBeNull();
    const zalo = within(fieldBox('zalo'));
    expect(zalo.queryByLabelText(/^Khi bấm, đưa tới/)).toBeNull();
    expect(zalo.getByLabelText(/^Số Zalo/)).toHaveValue('');

    // Without any label, neither button shows: both ask for one.
    await user.clear(call.getByLabelText(/^Chữ trên nút/));
    await user.clear(zalo.getByLabelText(/^Chữ trên nút/));
    await user.tab();
    expect(call.getByText('Cần ít nhất một nút trước khi xuất bản.')).toBeInTheDocument();
    expect(zalo.getByText('Cần ít nhất một nút trước khi xuất bản.')).toBeInTheDocument();
    // An unused button needs no number; in use again, it does.
    expect(zalo.queryByText('Nhập số trước khi xuất bản.')).toBeNull();
    await user.type(zalo.getByLabelText(/^Chữ trên nút/), 'Nhắn Zalo');
    expect(call.queryByText('Cần ít nhất một nút trước khi xuất bản.')).toBeNull();
    expect(zalo.getByText('Nhập số trước khi xuất bản.')).toBeInTheDocument();
  });

  it('asks for the source of a rating once a rating is entered (ADR-038)', async () => {
    const user = userEvent.setup();
    const store = makeStore();
    store.getState().addSection('credentials', 'badges', 2);
    renderEditor(<PropertiesPanel />, { store });
    const source = within(fieldBox('ratingSource'));
    expect(source.queryByText('Cần nhập trước khi xuất bản.')).toBeNull();
    await user.type(within(fieldBox('rating')).getByLabelText(/^Điểm đánh giá/), '4,9/5');
    expect(source.getByText('Cần nhập trước khi xuất bản.')).toBeInTheDocument();
    await user.type(source.getByLabelText(/^Nguồn của điểm/), '1.200 đánh giá trên Google');
    expect(source.queryByText('Cần nhập trước khi xuất bản.')).toBeNull();
  });

  it('names a partner logo by its description, the partner name', async () => {
    const user = userEvent.setup();
    const store = makeStore();
    store.getState().addSection('logos', 'row', 2);
    const id = store.getState().draft.composition.sections[2]?.id ?? '';
    store
      .getState()
      .updateContent(id, 'items.0.image', { assetId: ASSET_ID, alt: '', decorative: false });
    renderEditor(<PropertiesPanel />, { store });
    const list = within(fieldBox('items'));
    expect(list.getByText('4 / 12')).toBeInTheDocument();
    await user.click(list.getByRole('button', { name: /^Đối tác 1/ }));
    const name = list.getByLabelText(/^Tên đối tác/);
    expect(name).toHaveAttribute('placeholder', 'Ví dụ: Bệnh viện Hòa Bình');
    await user.type(name, 'Bệnh viện Hòa Bình');
    expect(getAtPath(sectionById(store, id).content, 'items.0.image.alt')).toBe(
      'Bệnh viện Hòa Bình',
    );
    expect(list.getByRole('button', { name: /^Bệnh viện Hòa Bình/ })).toBeInTheDocument();
  });

  it('says a logo without a partner name lacks the name the field asks for', async () => {
    const user = userEvent.setup();
    const store = makeStore();
    store.getState().addSection('logos', 'row', 2);
    const id = store.getState().draft.composition.sections[2]?.id ?? '';
    store
      .getState()
      .updateContent(id, 'items.0.image', { assetId: ASSET_ID, alt: '', decorative: false });
    renderEditor(<PropertiesPanel />, { store });
    const list = within(fieldBox('items'));
    await user.click(list.getByRole('button', { name: /^Đối tác 1/ }));
    expect(list.getByLabelText(/^Tên đối tác/)).toHaveAccessibleDescription(
      'Cảnh báo: chưa có tên đối tác 0 / 250',
    );
  });

  it('asks for the images publishing needs, on the field and on the collapsed rows', async () => {
    const user = userEvent.setup();
    const store = makeStore();
    store.getState().addSection('logos', 'row', 2);
    const logos = store.getState().draft.composition.sections[2]?.id ?? '';
    store
      .getState()
      .updateContent(logos, 'items.1.image', { assetId: ASSET_ID, alt: '', decorative: true });
    renderEditor(<PropertiesPanel />, { store });

    // Each collapsed partner without its logo says so; the one with a logo does not.
    const list = within(fieldBox('items'));
    expect(list.getByRole('button', { name: 'Đối tác 1 Chưa có logo' })).toBeInTheDocument();
    expect(list.getByRole('button', { name: 'Đối tác 2' })).toBeInTheDocument();
    expect(list.getAllByText('Chưa có logo')).toHaveLength(3);
    await user.click(list.getByRole('button', { name: /^Đối tác 1/ }));
    const logo = within(fieldBox('items.0.image'));
    expect(logo.getByRole('button', { name: 'Chọn ảnh' })).toHaveAccessibleDescription(
      'Cần chọn ảnh trước khi xuất bản.',
    );

    // A photo of a before and after is required too; once chosen, the cue goes.
    act(() => {
      store.getState().addSection('before_after', 'side_by_side', 3);
    });
    const pair = store.getState().draft.composition.sections[3]?.id ?? '';
    const before = within(fieldBox('beforeImage'));
    expect(before.getByRole('button', { name: 'Chọn ảnh' })).toHaveAccessibleDescription(
      'Cần chọn ảnh trước khi xuất bản.',
    );
    act(() => {
      store
        .getState()
        .updateContent(pair, 'beforeImage', { assetId: ASSET_ID, alt: '', decorative: false });
    });
    expect(before.getByRole('button', { name: 'Thay ảnh' })).not.toHaveAccessibleDescription();
    expect(before.queryByText('Cần chọn ảnh trước khi xuất bản.')).toBeNull();
    expect(
      within(fieldBox('afterImage')).getByText('Cần chọn ảnh trước khi xuất bản.'),
    ).toBeInTheDocument();

    // An image that is not required, as the Hero's, asks for nothing.
    act(() => {
      store.getState().select(HERO);
    });
    expect(
      within(fieldBox('image')).getByRole('button', { name: 'Chọn ảnh' }),
    ).not.toHaveAccessibleDescription();
  });

  it('keeps a process to 5 steps, and says why it cannot be chosen with more', async () => {
    const user = userEvent.setup();
    const store = makeStore();
    store.getState().select(BENEFITS);
    renderEditor(<PropertiesPanel />, { store });
    const variants = screen.getByRole('group', { name: 'Kiểu bố cục' });
    await user.click(within(variants).getByRole('button', { name: /^Quy trình 3 bước/ }));
    expect(sectionById(store, BENEFITS).variant).toBe('steps');
    let list = within(fieldBox('items'));
    expect(list.getByText('3 / 5')).toBeInTheDocument();
    // A process lists steps, in the panel's words too.
    expect(screen.getByRole('group', { name: /^Các bước/ })).toBe(fieldBox('items'));
    // The step number takes the place of the icon; there is no image either.
    await user.click(list.getByRole('button', { name: /Lợi ích thứ nhất/ }));
    expect(list.queryByLabelText('Biểu tượng')).toBeNull();
    expect(document.querySelector('[data-field-path="items.0.image"]')).toBeNull();
    const add = list.getByRole('button', { name: 'Thêm bước' });
    await user.click(add);
    expect(screen.getByText('Đã thêm bước 4.')).toBeInTheDocument();
    await user.click(add);
    expect(add).toBeDisabled();
    expect(add).toHaveAccessibleDescription('Tối đa 5 bước');
    expect(list.getByRole('button', { name: 'Xóa bước 5' })).toBeInTheDocument();

    // Six benefits in the grid: the process cannot take them all, and nothing is dropped.
    await user.click(within(variants).getByRole('button', { name: /^Lưới 3–6 lợi ích/ }));
    list = within(fieldBox('items'));
    await user.click(list.getByRole('button', { name: 'Thêm lợi ích' }));
    const steps = within(variants).getByRole('button', { name: /^Quy trình 3 bước/ });
    const blocker = '“Quy trình 3 bước” có tối đa 5 bước. Xóa bớt lợi ích để chọn bố cục này.';
    expect(steps).toHaveAttribute('aria-disabled', 'true');
    expect(steps).toHaveAccessibleDescription(blocker);
    // Pointing at it tells the same reason, not what the layout is for.
    expect(steps).toHaveAttribute('title', blocker);
    expect(within(variants).getByRole('button', { name: /^Xen kẽ ảnh và chữ/ })).toHaveAttribute(
      'title',
      'Giải thích chi tiết từng điểm mạnh, mỗi điểm một ảnh.',
    );
    await user.click(steps);
    expect(sectionById(store, BENEFITS).variant).toBe('grid');
    expect(getAtPath(sectionById(store, BENEFITS).content, 'items')).toHaveLength(6);
  });

  it('closes with the close button', async () => {
    const user = userEvent.setup();
    const store = makeStore();
    store.getState().select(HERO);
    renderEditor(<PropertiesPanel />, { store });
    await user.click(screen.getByRole('button', { name: 'Đóng bảng thuộc tính' }));
    expect(store.getState().selection.sectionId).toBeNull();
  });
});

describe('PropertiesPanel styles', () => {
  /** Declarations by selector, comments left out. */
  function rules(): Map<string, string> {
    const css = readFileSync(join(import.meta.dirname, 'PropertiesPanel.module.css'), 'utf8');
    const bySelector = new Map<string, string>();
    for (const [, selectors = '', body = ''] of css
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      for (const selector of selectors.split(',').map((part) => part.trim())) {
        bySelector.set(selector, body);
      }
    }
    return bySelector;
  }

  it('draws a layout blocked by its items as unavailable, with no hover', () => {
    const css = rules();
    const blocked = css.get(".variant[aria-disabled='true']") ?? '';
    expect(blocked).toMatch(/(?<![\w-])cursor:\s*not-allowed;/);
    expect(blocked).toMatch(/(?<![\w-])color:\s*var\(--color-muted\);/);
    expect(css.has('.variant:hover')).toBe(false);
    expect(css.has(".variant:not([aria-disabled='true']):hover")).toBe(true);
  });
  describe('dates, numbers and map links (ADR-038)', () => {
    function addAndSelect(
      store: ReturnType<typeof makeStore>,
      type: 'offer' | 'location',
      variant: string,
    ): string {
      act(() => {
        store.getState().addSection(type, variant, 3);
      });
      const id = store.getState().draft.composition.sections[3]?.id ?? '';
      act(() => {
        store.getState().select(id);
      });
      return id;
    }

    it('picks a deadline with the date input and asks for it until set', async () => {
      const user = userEvent.setup();
      const store = makeStore();
      renderEditor(<PropertiesPanel />, { store });
      const offer = addAndSelect(store, 'offer', 'deadline');
      const box = within(fieldBox('deadline'));
      const input = box.getByLabelText(/^Hạn chót/);
      expect(input).toHaveAttribute('type', 'date');
      expect(box.getByText('Cần chọn trước khi xuất bản.')).toBeInTheDocument();
      await user.type(input, '2026-12-31');
      expect(getAtPath(sectionById(store, offer).content, 'deadline')).toBe('2026-12-31');
      expect(box.queryByText('Cần chọn trước khi xuất bản.')).toBeNull();
      // The places of "Số suất có hạn" are not asked for here.
      expect(document.querySelector('[data-field-path="slots"]')).toBeNull();
    });

    it('takes whole numbers in range for the places, and an empty input clears them', async () => {
      const user = userEvent.setup();
      const store = makeStore();
      renderEditor(<PropertiesPanel />, { store });
      const offer = addAndSelect(store, 'offer', 'slots');
      const input = within(fieldBox('slots')).getByLabelText(/^Số suất còn lại/);
      await user.type(input, '2,5{Enter}');
      expect(screen.getByText('Nhập số nguyên từ 1 đến 9999.')).toBeInTheDocument();
      expect(getAtPath(sectionById(store, offer).content, 'slots')).toBeNull();
      await user.clear(input);
      await user.type(input, '20{Enter}');
      expect(getAtPath(sectionById(store, offer).content, 'slots')).toBe(20);
      await user.clear(input);
      await user.tab();
      expect(getAtPath(sectionById(store, offer).content, 'slots')).toBeNull();
    });

    it('takes only a Google Maps link for "Chỉ đường", and names the button with it', async () => {
      const user = userEvent.setup();
      const store = makeStore();
      renderEditor(<PropertiesPanel />, { store });
      const place = addAndSelect(store, 'location', 'map_hours');
      const list = within(fieldBox('items'));
      await user.click(list.getByRole('button', { name: /^Địa điểm 1/ }));
      const link = within(fieldBox('items.0.directions.link')).getByLabelText(/^Link Google Maps/);
      await user.type(link, 'https://example.com/map{Enter}');
      expect(
        screen.getByText('Link bản đồ phải là link https của Google Maps'),
      ).toBeInTheDocument();
      await user.clear(link);
      await user.type(link, 'https://maps.app.goo.gl/abc123{Enter}');
      expect(getAtPath(sectionById(store, place).content, 'items.0.directions')).toEqual({
        label: 'Chỉ đường',
        link: { kind: 'url', url: 'https://maps.app.goo.gl/abc123' },
      });
    });
  });
});

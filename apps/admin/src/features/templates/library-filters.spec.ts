import { describe, expect, it } from 'vitest';
import {
  emptyMessage,
  filterChips,
  filterGroups,
  isPaidUnowned,
  type LibraryQuery,
  matchesQuery,
  NO_FILTERS,
  sourceChip,
  tabCounts,
  tabOf,
  templateMeta,
  templateTags,
  visibleTemplates,
  withDesignStyle,
  withGoal,
  withIndustry,
} from './library-filters';
import {
  marketplaceSummaryFixture,
  summaryFixture,
  templateSummaries,
  workspaceSummaryFixture,
} from './test-fixtures';

const ALL: LibraryQuery = { tab: 'all', query: '', filters: NO_FILTERS };

/** The event templates of the catalog, in its order. */
const EVENTS = [
  'Webinar trực tuyến',
  'Sự kiện mở bán dự án',
  'Đăng ký lái thử',
  'Workshop kỹ năng cuối tuần',
  'Hội thảo du học',
  'Lớp tiếng Hàn khai giảng',
  'Tham quan nhà mẫu',
];

/** Templates per industry, in the order of the filter: the six of board 17, then ADR-037's four. */
const INDUSTRY_COUNTS = [5, 5, 7, 4, 6, 4, 4, 2, 3, 3];

function names(query: Partial<LibraryQuery>): string[] {
  return visibleTemplates(templateSummaries, { ...ALL, ...query }).map((item) => item.name);
}

describe('tabs', () => {
  it('reads the tab of `?source=`, "Tất cả" for anything else', () => {
    expect(tabOf('system')).toBe('system');
    expect(tabOf(undefined)).toBe('all');
    expect(tabOf('all')).toBe('all');
    expect(tabOf('store')).toBe('all');
  });

  it('counts the templates of each tab', () => {
    expect(tabCounts(templateSummaries)).toEqual({
      all: 43,
      system: 43,
      workspace: 0,
      marketplace: 0,
    });
    expect(names({ tab: 'system' })).toHaveLength(43);
  });

  it('lists the workspace’s own templates in “Tất cả” and in “Của workspace” (G2)', () => {
    const own = workspaceSummaryFixture();
    const library = [...templateSummaries, own];
    expect(tabOf('workspace')).toBe('workspace');
    expect(tabCounts(library)).toEqual({ all: 44, system: 43, workspace: 1, marketplace: 0 });
    expect(visibleTemplates(library, { ...ALL, tab: 'workspace' })).toEqual([own]);
    expect(visibleTemplates(library, ALL)).toContain(own);
  });

  it('lists the marketplace items held in “Đã sở hữu từ Marketplace”, all of them in “Tất cả” (ADR-036)', () => {
    const owned = marketplaceSummaryFixture({ owned: true });
    const unowned = marketplaceSummaryFixture({
      id: 'mp-spa-uu-dai-ngay-le',
      name: 'Spa ưu đãi ngày lễ',
      owned: false,
    });
    const library = [...templateSummaries, owned, unowned];
    expect(tabOf('marketplace')).toBe('marketplace');
    expect(tabCounts(library)).toEqual({ all: 45, system: 43, workspace: 0, marketplace: 1 });
    expect(visibleTemplates(library, { ...ALL, tab: 'marketplace' })).toEqual([owned]);
    expect(visibleTemplates(library, ALL)).toEqual(expect.arrayContaining([owned, unowned]));
    expect(visibleTemplates(library, { ...ALL, tab: 'system' })).not.toContain(owned);
  });
});

describe('workspace templates in the library', () => {
  it('may have no goal or industry: they are out of those filters, never out of the search', () => {
    const open = workspaceSummaryFixture({ goal: null, industry: null, name: 'Lớp thử miễn phí' });
    const library = [...templateSummaries, open];
    expect(matchesQuery(open, 'lop thu')).toBe(true);
    expect(
      visibleTemplates(library, { ...ALL, filters: withGoal(NO_FILTERS, 'lead', true) }),
    ).not.toContain(open);
    expect(
      visibleTemplates(library, {
        ...ALL,
        filters: withIndustry(NO_FILTERS, 'fitness', true),
      }),
    ).not.toContain(open);
    expect(templateTags(open)).toBe('');
  });

  it('says where a card comes from: the workspace’s name for its own', () => {
    expect(templateMeta(summaryFixture(), 'Mây Xanh Agency')).toBe('Thu lead tư vấn · 8 section');
    expect(templateMeta(workspaceSummaryFixture(), 'Mây Xanh Agency')).toBe(
      'Thu lead tư vấn · 8 section · Mây Xanh Agency',
    );
    expect(templateTags(workspaceSummaryFixture())).toBe('Thu lead tư vấn · Nha khoa & y tế');
  });
});

describe('search', () => {
  it('ignores accents and case, in names, descriptions, industries and goals', () => {
    const dental = summaryFixture('nha-khoa-uu-dai');
    expect(matchesQuery(dental, 'UU DAI nha khoa')).toBe(true);
    expect(matchesQuery(dental, 'bác sĩ')).toBe(true);
    expect(matchesQuery(dental, 'y te')).toBe(true);
    expect(matchesQuery(dental, 'thu lead')).toBe(true);
    expect(matchesQuery(dental, 'webinar')).toBe(false);
    expect(matchesQuery(dental, '   ')).toBe(true);
  });

  it('matches whole words, the last one as it is being typed', () => {
    // "cảm nhận" and "Khóa học" hold "nha" and "khoa", but not as words.
    // "Phòng khám Đông y" is found by its industry, "Nha khoa & y tế".
    const dental = [
      'Ưu đãi dịch vụ nha khoa',
      'Giới thiệu phòng khám',
      'Phòng khám Đông y',
      'Niềng răng trả góp',
      'Phòng khám minh bạch',
    ];
    expect(names({ query: 'nha khoa' })).toEqual(dental);
    expect(names({ query: 'nha kho' })).toEqual(dental);
    // The goal "Sự kiện / webinar" holds the word too.
    expect(names({ query: 'webin' })).toEqual(EVENTS);
    expect(names({ query: 'F&B' })).toEqual([
      'Thực đơn mới & đặt bàn',
      'Danh sách chờ ngày khai trương',
      'Nhà hàng Nhật · đặt chỗ omakase',
      'Tiệm dimsum khai trương',
      'Tiệm bánh và cà phê',
      'Thực đơn và đặt bàn',
    ]);
  });

  it('finds the templates of an industry by its name', () => {
    expect(names({ query: 'the hinh' })).toEqual([
      'Ưu đãi khai trương phòng tập',
      'Gói tập cá nhân với huấn luyện viên',
      'Studio yoga · lớp thử',
      'Tập thử 3 buổi',
    ]);
  });
});

describe('filters', () => {
  it('keeps any checked goal and any checked industry, and both groups at once', () => {
    expect(names({ filters: withGoal(NO_FILTERS, 'event', true) })).toEqual(EVENTS);
    const both = withIndustry(withGoal(NO_FILTERS, 'lead', true), 'spa_beauty', true);
    expect(names({ filters: both })).toEqual([
      'Đặt lịch spa & làm đẹp',
      'Buổi trải nghiệm đầu tiên',
    ]);
    expect(names({ filters: withIndustry(both, 'education', true) })).toEqual([
      'Đặt lịch spa & làm đẹp',
      'Khóa học tiếng Anh trẻ em',
      'Buổi trải nghiệm đầu tiên',
      'Kiểm tra trình độ miễn phí',
    ]);
  });

  it('keeps only templates with the lead form for "Có form thu lead"', () => {
    const withForm = visibleTemplates(templateSummaries, {
      ...ALL,
      filters: { ...NO_FILTERS, withForm: true },
    });
    expect(withForm.every((item) => item.hasForm)).toBe(true);
    expect(withForm).toHaveLength(templateSummaries.filter((item) => item.hasForm).length);
  });

  it('counts each option with the choices of the other groups', () => {
    const groups = filterGroups(templateSummaries, ALL);
    expect(groups.goals.map(({ label, count }) => [label, count])).toEqual([
      ['Thu lead tư vấn', 17],
      ['Ưu đãi có thời hạn', 9],
      ['Sự kiện / webinar', 7],
      ['Giới thiệu dịch vụ', 5],
      ['Danh sách chờ', 3],
      ['Giới thiệu doanh nghiệp', 2],
    ]);
    expect(groups.industries.map(({ count }) => count)).toEqual(INDUSTRY_COUNTS);

    // With "Bất động sản" checked, goals count within it; industries still count every one.
    const realEstate = filterGroups(templateSummaries, {
      ...ALL,
      filters: withIndustry(NO_FILTERS, 'real_estate', true),
    });
    expect(realEstate.goals.filter((option) => option.count > 0).map((o) => o.value)).toEqual([
      'lead',
      'event',
      'waitlist',
    ]);
    expect(realEstate.industries.find((option) => option.checked)?.value).toBe('real_estate');
    expect(realEstate.industries.map(({ count }) => count)).toEqual(INDUSTRY_COUNTS);
    expect(realEstate.withForm).toEqual({ count: 4, checked: false });
  });

  it('counts within the search', () => {
    const groups = filterGroups(templateSummaries, { ...ALL, query: 'spa' });
    expect(groups.industries.find((option) => option.value === 'spa_beauty')?.count).toBe(5);
    expect(groups.industries.find((option) => option.value === 'fitness')?.count).toBe(0);
  });
});

describe('chips', () => {
  it('lists every choice and removes exactly that one', () => {
    const filters = {
      designStyles: [],
      goals: ['event' as const],
      industries: ['real_estate' as const],
      withForm: true,
      hidePaid: false,
    };
    const chips = filterChips(filters);
    expect(chips.map((chip) => chip.label)).toEqual([
      'Sự kiện / webinar',
      'Bất động sản',
      'Có form thu lead',
    ]);
    expect(chips[0]?.without).toEqual({ ...filters, goals: [] });
    expect(chips[1]?.without).toEqual({ ...filters, industries: [] });
    expect(chips[2]?.without).toEqual({ ...filters, withForm: false });
    expect(filterChips(NO_FILTERS)).toEqual([]);
  });
});

describe('the empty list', () => {
  it('names the goal and the industry, as board 17 does', () => {
    expect(
      emptyMessage({
        query: '',
        filters: withIndustry(withGoal(NO_FILTERS, 'about', true), 'real_estate', true),
      }),
    ).toEqual({
      title: 'Chưa có mẫu “Giới thiệu doanh nghiệp” cho ngành Bất động sản',
      description: 'Thử bỏ bớt một bộ lọc hoặc đổi từ khóa tìm kiếm.',
    });
  });

  it('names the search, or the filters, otherwise', () => {
    expect(emptyMessage({ query: ' karaoke ', filters: NO_FILTERS })).toEqual({
      title: 'Không có mẫu nào khớp “karaoke”',
      description: 'Thử một từ khóa khác, ví dụ tên ngành hay mục tiêu của trang.',
    });
    expect(
      emptyMessage({
        query: '',
        filters: { ...withGoal(NO_FILTERS, 'about', true), withForm: true },
      }).title,
    ).toBe('Không có mẫu nào khớp bộ lọc');
  });
});

describe('marketplace cards (ADR-036)', () => {
  const owned = marketplaceSummaryFixture({ owned: true });
  const paid = marketplaceSummaryFixture({
    id: 'mp-mo-ban-du-an-can-ho',
    name: 'Mở bán dự án căn hộ',
    owned: false,
    price: 499_000,
  });
  const free = marketplaceSummaryFixture({
    id: 'mp-khoa-hoc-tieng-anh-tre-em',
    name: 'Khóa học tiếng Anh trẻ em',
    owned: false,
    price: 0,
  });
  const library = [...templateSummaries, owned, paid, free];

  it('names the source of a card as board 17 does', () => {
    expect(sourceChip(owned)).toEqual({ label: 'MARKETPLACE · ĐÃ SỞ HỮU', tone: 'success' });
    expect(sourceChip(paid)).toEqual({ label: 'MARKETPLACE · TRẢ PHÍ', tone: 'warning' });
    expect(sourceChip(free)).toEqual({ label: 'MARKETPLACE · MIỄN PHÍ', tone: 'success' });
    expect(sourceChip(workspaceSummaryFixture()).label).toBe('WORKSPACE');
    expect(sourceChip(summaryFixture('nha-khoa-uu-dai')).label).toBe('HỆ THỐNG');
  });

  it('hides only the paid items the workspace does not own', () => {
    expect([owned, paid, free].map(isPaidUnowned)).toEqual([false, true, false]);
    const shown = visibleTemplates(library, {
      ...ALL,
      filters: { ...NO_FILTERS, hidePaid: true },
    });
    expect(shown).toContain(owned);
    expect(shown).toContain(free);
    expect(shown).not.toContain(paid);
  });

  it('counts the paid items "Ẩn mẫu trả phí" would hide, and chips it', () => {
    expect(filterGroups(library, ALL).hidePaid).toEqual({ count: 1, checked: false });
    const filters = { ...NO_FILTERS, hidePaid: true };
    expect(filterGroups(library, { ...ALL, filters }).hidePaid).toEqual({
      count: 1,
      checked: true,
    });
    expect(filterChips(filters).map((chip) => chip.label)).toEqual(['Ẩn mẫu trả phí']);
    expect(filterChips(filters)[0]?.without).toEqual(NO_FILTERS);
  });
});

describe('style (ADR-038)', () => {
  const japanese = {
    ...summaryFixture('spa-dat-lich'),
    id: 'spa-kieu-nhat',
    name: 'Spa kiểu Nhật',
    designStyle: 'japan' as const,
  };
  const library = [...templateSummaries, japanese, workspaceSummaryFixture()];

  it('counts each style, leaves out templates without one, and filters by it', () => {
    const groups = filterGroups(library, ALL);
    expect(groups.designStyles.map(({ label, count }) => [label, count])).toEqual([
      ['Việt Nam', 31],
      ['Nhật Bản', 3],
      ['Hàn Quốc', 2],
      ['Trung Hoa', 2],
      ['Bắc Âu', 2],
      ['Mỹ', 2],
      ['Mỹ Latinh & Trung Đông', 2],
    ]);
    const filters = withDesignStyle(NO_FILTERS, 'japan', true);
    expect(visibleTemplates(library, { ...ALL, filters }).map((item) => item.name)).toEqual([
      'Nhà hàng Nhật · đặt chỗ omakase',
      'Homestay kiểu Nhật · đặt phòng',
      'Spa kiểu Nhật',
    ]);
    expect(filterChips(filters).map((chip) => chip.label)).toEqual(['Nhật Bản']);
    expect(filterChips(filters)[0]?.without).toEqual(NO_FILTERS);
  });

  it('is found by the search and named among the tags', () => {
    expect(matchesQuery(japanese, 'nhat ban')).toBe(true);
    expect(templateTags(japanese)).toBe('Thu lead tư vấn · Spa & làm đẹp · Nhật Bản');
    expect(templateTags(workspaceSummaryFixture())).not.toContain('Việt Nam');
  });
});

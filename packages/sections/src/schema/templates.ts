import {
  type Composition,
  DEFAULT_PAGE_MOTION,
  imageRefSchema,
  type MotionStyle,
  type PageGoal,
  type PageStyle,
  type SectionInstance,
  type SectionType,
  type TemplateDesignStyle,
  type TemplateIndustry,
  type TemplateSection,
  type ThemePresetId,
  EMPTY_IMAGE,
} from '@plp/contracts';
import { pageStyleSchemes } from './blueprints.js';
import { setAtPath } from './paths.js';
import { collectLeaves, createSectionInstance, samplePathsOf } from './registry.js';
import { sampleImage } from './sample-images.js';
import {
  benefit,
  faq,
  type SampleMenuItem,
  type SampleSection,
  testimonial,
} from './sample-sections.js';
import type { Credential } from './sections/credentials.js';
import type { GalleryContent } from './sections/gallery.js';
import type { LocationPlace } from './sections/location.js';
import type { NavbarContent } from './sections/navbar.js';
import type { OfferContent } from './sections/offer.js';
import type { PricingItem } from './sections/pricing.js';
import type { TeamPerson } from './sections/team.js';

/**
 * A template of the library that ships with the product (ADR-030). It lives in code and changes
 * through review: its `id` never changes, and its `version` goes up whenever its content does, so
 * a page records what it was made from and a user never gets a version they did not preview.
 */
export interface SystemTemplate {
  /** Stable, kebab-case with a hyphen (`systemTemplateIdSchema`). */
  id: string;
  version: number;
  /** The day this version was written, "YYYY-MM-DD". */
  updatedOn: string;
  name: string;
  /** One line for the library's card. */
  description: string;
  /** What the template is for, under its name on its own screen. */
  details: string;
  goal: PageGoal;
  industry: TemplateIndustry;
  /** The color rhythm of its sections, within the theme of the site it is used in (ADR-004). */
  style: PageStyle;
  /**
   * The theme the library draws it with and offers to the site (ADR-038). The site keeps its own
   * unless the owner or an admin takes this one.
   */
  themePresetId: ThemePresetId;
  /** "Phong cách" (ADR-038). */
  designStyle: TemplateDesignStyle;
  /** The motion style of pages made from it, one that suits its industry (ADR-032). */
  motion: MotionStyle;
  sections: readonly SampleSection[];
}

const NONE = { kind: 'none' } as const;

function cta(label: string) {
  return { label, link: NONE };
}

function navbar(label: string, role: string): SampleSection {
  return { type: 'navbar', variant: 'logo-cta', label: role, sample: { cta: cta(label) } };
}

const FOOTER_SAMPLE = {
  address: '[Số nhà, đường, phường, quận, tỉnh/thành]',
  phone: '[Số điện thoại]',
  hours: '8:00–20:00 mỗi ngày',
};

/** The navigation bar with a menu to the page's sections (ADR-039). */
function navbarMenu(
  variant: 'menu' | 'centered' | 'info_strip',
  label: string,
  role: string,
  menu: readonly SampleMenuItem[],
  sample: Partial<NavbarContent> = {},
): SampleSection {
  return { type: 'navbar', variant, label: role, sample: { cta: cta(label), ...sample }, menu };
}

/** A menu item to the `nth` section of a type (ADR-039). */
function to(label: string, target: SectionType, nth = 1): SampleMenuItem {
  return { label, target, nth };
}

const footer: SampleSection = {
  type: 'footer',
  variant: 'basic',
  label: 'Chân trang · địa chỉ, giờ mở cửa',
  sample: FOOTER_SAMPLE,
};

/**
 * A testimonial waiting for real words: a template never puts words in a customer's mouth, and
 * publishing a person's words needs their consent (ADR-037).
 */
function realTestimonial(who: string, detail: string) {
  return testimonial(
    `[Cảm nhận thật của ${who}, đăng khi đã được đồng ý]`,
    '[Tên khách hàng]',
    detail,
  );
}

/** A figure only the business knows: it starts empty and blocks publishing until filled in (ADR-031). */
function stat(label: string) {
  return { value: '', label };
}

/** A figure with the line that says where it comes from, for "Số cỡ lớn" (ADR-038). */
function sourced(label: string, source: string) {
  return { ...stat(label), source };
}

/** The navigation bar with one line of offer above it (ADR-038). */
function navbarOffer(label: string, role: string, announcement: string): SampleSection {
  return {
    type: 'navbar',
    variant: 'announcement',
    label: role,
    sample: { cta: cta(label), announcement },
  };
}

/**
 * The footer with the legal details of the business (ADR-038). A clinic also names its licence
 * and the person responsible for its medical work.
 */
function legalFooter(label: string, medical: boolean): SampleSection {
  return {
    type: 'footer',
    variant: 'legal',
    label,
    sample: {
      ...FOOTER_SAMPLE,
      legalName: '[Tên công ty hoặc hộ kinh doanh]',
      taxCode: '[Mã số doanh nghiệp]',
      license: medical
        ? '[Số giấy phép hoạt động khám bệnh, chữa bệnh, nơi cấp, ngày cấp]'
        : '[Số giấy phép kinh doanh, nơi cấp, ngày cấp]',
      responsible: medical ? '[Họ tên, chức danh]' : '',
    },
  };
}

/** The templates of wave B (ADR-038, TP9): new sections, and themes of milestone 1. */
const WAVE_B_ON = '2026-12-08';

/** A service or plan with its price; the price is the business's own. */
function priceItem(name: string, unit: string, includes: string, featured = false): PricingItem {
  return {
    name,
    price: '[Giá]',
    unit,
    includes,
    featured,
    perPeriod: '',
    periods: null,
    total: '',
    rate: '',
  };
}

/**
 * A plan paid in instalments: the business fills in each figure, and the total cost and the rate
 * stand beside the monthly amount (ADR-037), so the total is never left out.
 */
function installmentItem(name: string, includes: string, featured = false): PricingItem {
  return {
    ...priceItem(name, 'trọn gói', includes, featured),
    perPeriod: '[Số tiền]',
    total: '[Tổng chi phí]',
    rate: '[Lãi suất]',
  };
}

/** A person of the team: name and photo are the business's own. */
function member(role: string, degree: string, licence: string, bio: string): TeamPerson {
  return { photo: { ...EMPTY_IMAGE }, name: '[Họ tên]', role, degree, licence, bio };
}

/** A licence or certificate, with where and when it was issued left for the business. */
function credential(kind: Credential['kind'], name: string, issuer: string): Credential {
  return { kind, name, issuer, number: '[Số]', year: null, logo: { ...EMPTY_IMAGE } };
}

/** A place to visit, its address and phone the business's own; hours are a common default. */
function place(name: string, hours: string): LocationPlace {
  return {
    name,
    address: '[Số nhà, đường, phường, quận, tỉnh/thành]',
    hours,
    phone: '',
    directions: { label: 'Chỉ đường', link: { kind: 'url', url: '' } },
    photo: { ...EMPTY_IMAGE },
  };
}

/** Frames for the business's own photos, each with what it should show. */
function photos(...captions: string[]): GalleryContent['items'] {
  return captions.map((caption) => ({ image: { ...EMPTY_IMAGE }, caption }));
}

/** An offer card; its button leads to the contact section, like the Hero's. */
function offer(
  variant: 'card' | 'deadline' | 'slots',
  label: string,
  sample: Omit<OfferContent, 'cta' | 'deadline' | 'slots'> & { button: string },
): SampleSection {
  const { button, ...content } = sample;
  return {
    type: 'offer',
    variant,
    label,
    sample: { ...content, deadline: '', slots: null, cta: cta(button) },
  };
}

const UPDATED_ON = '2026-12-02';
/** The Hero of a template with a split layout got its sample image (TP8). */
const SAMPLE_IMAGES_ON = '2026-12-03';
/** Templates whose navbar got a menu (ADR-039). */
const MENU_UPDATED_ON = '2026-12-03';

/*
 * Every text is sample text the publish checks remind to replace. A Hero with a split layout or a
 * background photo shows a sample image, an illustration PLP drew (ADR-038); every other image
 * frame stays empty until the user picks the site's own photos (ADR-030). Only section types and variants of the registry are
 * used; `templates.spec.ts` parses each template with it.
 *
 * The copy is usable as it stands (ADR-037): what only the business knows sits in square brackets,
 * no sentence tells the user what to write, nothing promises a result or claims to be the best,
 * and a testimonial is a frame for a customer's own words.
 */
export const systemTemplates: readonly SystemTemplate[] = [
  {
    id: 'nha-khoa-uu-dai',
    version: 5,
    updatedOn: MENU_UPDATED_ON,
    name: 'Ưu đãi dịch vụ nha khoa',
    description: 'Hero ưu đãi, bác sĩ, cảm nhận khách, form đặt lịch tư vấn.',
    details:
      'Cho chiến dịch quảng cáo một dịch vụ cụ thể: nêu ưu đãi ngay đầu trang, giới thiệu bác sĩ, cảm nhận khách hàng và form đặt lịch tư vấn.',
    goal: 'lead',
    industry: 'dental_health',
    style: 'calm',
    motion: 'smooth',
    themePresetId: 'mint',
    designStyle: 'vietnam',
    sections: [
      navbarMenu(
        'menu',
        'Đặt lịch',
        'Thanh điều hướng · menu · nút đặt lịch',
        [
          to('Dịch vụ', 'benefits'),
          to('Bác sĩ', 'benefits', 2),
          to('Cảm nhận', 'testimonials'),
          to('Hỏi đáp', 'faq'),
        ],
        { sticky: true },
      ),
      {
        type: 'hero',
        variant: 'split',
        label: 'Hero · ưu đãi và nút đặt lịch',
        sample: {
          eyebrow: 'Ưu đãi đến hết [ngày] · Còn [số] suất',
          heading: 'Tẩy trắng răng giảm 30% cho khách hàng mới',
          subheading:
            'Bác sĩ khám và kiểm tra màu răng trước khi làm, báo chi phí trước, mỗi buổi khoảng 60 phút. Áp dụng cho khách đặt lịch lần đầu tại [Tên phòng khám].',
          primaryCta: cta('Đặt lịch tư vấn'),
          image: sampleImage('nha-khoa'),
        },
      },
      {
        type: 'benefits',
        variant: 'grid',
        label: 'Lợi ích · 3 lý do chọn phòng khám',
        sample: {
          heading: 'Vì sao khách chọn [Tên phòng khám]',
          items: [
            benefit(
              'shield',
              'Bác sĩ [số] năm kinh nghiệm',
              'Bác sĩ trực tiếp khám, giải thích tình trạng răng và các lựa chọn trước khi làm.',
            ),
            benefit(
              'sparkles',
              'Dụng cụ tiệt trùng theo từng ca',
              'Máy chụp phim ngay tại phòng khám, để bác sĩ xem rõ trước khi điều trị.',
            ),
            benefit(
              'clock',
              'Lịch hẹn linh hoạt',
              'Mở cửa cả cuối tuần. Đặt lịch trước để đến là được khám, không phải chờ lâu.',
            ),
          ],
        },
      },
      {
        type: 'benefits',
        variant: 'alternate',
        label: 'Giới thiệu bác sĩ',
        sample: {
          heading: 'Đội ngũ bác sĩ',
          items: [
            benefit(
              'star',
              'BS. [Họ tên]',
              'Phụ trách thẩm mỹ răng. Tốt nghiệp [trường], [số] năm làm nha khoa thẩm mỹ.',
            ),
            benefit(
              'star',
              'BS. [Họ tên]',
              'Phụ trách phục hình và chỉnh nha. Tốt nghiệp [trường], [số] năm kinh nghiệm.',
            ),
          ],
        },
      },
      {
        type: 'testimonials',
        variant: 'cards',
        label: 'Cảm nhận khách hàng',
        sample: {
          heading: 'Khách hàng nói gì sau khi điều trị',
          items: [
            realTestimonial('một khách tẩy trắng răng', 'Khách tẩy trắng răng'),
            realTestimonial('một khách niềng răng', 'Khách niềng răng'),
            realTestimonial('một khách cạo vôi răng', 'Khách cạo vôi răng'),
          ],
        },
      },
      {
        type: 'faq',
        variant: 'accordion',
        label: 'Câu hỏi thường gặp',
        sample: {
          items: [
            faq(
              'Ưu đãi áp dụng đến khi nào?',
              'Đến hết [ngày], cho [số] khách đặt lịch đầu tiên. Khi hết suất, phòng khám báo ngay trên trang này.',
            ),
            faq(
              'Tẩy trắng răng có ê buốt không?',
              'Một số người thấy ê nhẹ trong một hai ngày đầu. Bác sĩ khám trước để xem răng có hợp không và hướng dẫn cách giảm ê sau khi làm.',
            ),
            faq(
              'Màu răng giữ được bao lâu?',
              'Tùy thói quen ăn uống và cách chăm sóc của mỗi người. Bác sĩ hướng dẫn cách giữ màu răng và hẹn lịch kiểm tra lại.',
            ),
          ],
        },
      },
      {
        type: 'lead_form',
        variant: 'stacked',
        label: 'Form đăng ký tư vấn',
        sample: {
          heading: 'Đặt lịch tư vấn miễn phí',
          description:
            'Để lại tên và số điện thoại, phòng khám gọi lại xác nhận lịch trong giờ làm việc.',
          submitLabel: 'Đặt lịch',
          successTitle: 'Đã nhận lịch hẹn của bạn',
          successMessage: 'Phòng khám sẽ gọi lại để xác nhận giờ khám trong giờ làm việc.',
        },
      },
      footer,
    ],
  },
  {
    id: 'phong-kham-gioi-thieu',
    version: 5,
    updatedOn: MENU_UPDATED_ON,
    name: 'Giới thiệu phòng khám',
    description: 'Câu chuyện phòng khám, dịch vụ, quy trình khám và nút gọi, nhắn Zalo.',
    details:
      'Trang giới thiệu cho phòng khám nha khoa hay y tế: ai đứng sau phòng khám, các dịch vụ chính, một buổi khám diễn ra thế nào và cách liên hệ nhanh qua điện thoại hoặc Zalo.',
    goal: 'about',
    industry: 'dental_health',
    style: 'minimal',
    motion: 'subtle',
    themePresetId: 'mint',
    designStyle: 'vietnam',
    sections: [
      navbarMenu(
        'menu',
        'Liên hệ',
        'Thanh điều hướng · menu · nút liên hệ',
        [
          to('Giới thiệu', 'benefits'),
          to('Dịch vụ', 'benefits', 2),
          to('Quy trình', 'benefits', 3),
          to('Cảm nhận', 'testimonials'),
        ],
        { sticky: true },
      ),
      {
        type: 'hero',
        variant: 'split',
        label: 'Hero · lời giới thiệu',
        sample: {
          eyebrow: 'Về [Tên phòng khám]',
          heading: 'Chăm sóc nụ cười cho cả gia đình bạn',
          subheading:
            'Phòng khám nha khoa gia đình tại [Quận], mở cửa từ năm [năm]. Bác sĩ khám kỹ, giải thích dễ hiểu và báo chi phí trước mọi điều trị.',
          primaryCta: cta('Đặt lịch khám'),
          image: sampleImage('nha-khoa'),
        },
      },
      {
        type: 'benefits',
        variant: 'alternate',
        label: 'Câu chuyện phòng khám',
        sample: {
          heading: 'Câu chuyện của chúng tôi',
          items: [
            benefit(
              'heart',
              'Bắt đầu từ năm [năm]',
              'BS. [Họ tên] mở phòng khám để mỗi gia đình trong khu phố có một nha sĩ quen, hỏi được bất cứ lúc nào.',
            ),
            benefit(
              'heart',
              'Điều chúng tôi giữ với bệnh nhân',
              'Khám kỹ trước khi điều trị, nói rõ các lựa chọn và chi phí, để bệnh nhân tự quyết định.',
            ),
          ],
        },
      },
      {
        type: 'benefits',
        variant: 'grid',
        label: 'Dịch vụ chính',
        sample: {
          heading: 'Dịch vụ của phòng khám',
          items: [
            benefit(
              'sparkles',
              'Khám và vệ sinh răng',
              'Khám tổng quát, cạo vôi và đánh bóng, nhắc lịch kiểm tra định kỳ.',
            ),
            benefit(
              'shield',
              'Điều trị',
              'Trám răng, chữa tủy, nhổ răng khôn và phục hình răng đã mất.',
            ),
            benefit(
              'smile',
              'Thẩm mỹ nụ cười',
              'Tẩy trắng, dán sứ và niềng răng, tư vấn theo tình trạng răng của từng người.',
            ),
          ],
        },
      },
      {
        type: 'benefits',
        variant: 'steps',
        label: 'Quy trình một buổi khám',
        sample: {
          heading: 'Một buổi khám diễn ra thế nào',
          items: [
            benefit('check', 'Đặt lịch', 'Gọi điện hoặc nhắn Zalo để chọn giờ hợp với bạn.'),
            benefit(
              'check',
              'Khám và tư vấn',
              'Bác sĩ khám, chụp phim khi cần, giải thích tình trạng và báo chi phí trước.',
            ),
            benefit(
              'check',
              'Điều trị và theo dõi',
              'Điều trị theo lịch đã hẹn, phòng khám nhắn nhắc lịch tái khám.',
            ),
          ],
        },
      },
      {
        type: 'testimonials',
        variant: 'quote',
        label: 'Cảm nhận của bệnh nhân',
        sample: {
          items: [
            testimonial(
              '[Cảm nhận thật của một bệnh nhân lâu năm, đăng khi đã được đồng ý]',
              '[Tên bệnh nhân]',
              'Bệnh nhân từ năm [năm]',
            ),
          ],
        },
      },
      {
        type: 'quick_contact',
        variant: 'buttons',
        label: 'Gọi / Zalo nhanh',
        sample: {
          heading: 'Cần tư vấn ngay?',
          text: 'Gọi điện hoặc nhắn Zalo, phòng khám trả lời trong giờ làm việc.',
          call: { label: 'Gọi phòng khám', link: { kind: 'phone', phone: '' } },
          zalo: { label: 'Nhắn Zalo', link: { kind: 'zalo', phone: '' } },
        },
      },
      footer,
    ],
  },
  {
    id: 'spa-dat-lich',
    version: 4,
    updatedOn: MENU_UPDATED_ON,
    name: 'Đặt lịch spa & làm đẹp',
    description: 'Gói liệu trình, buổi chăm sóc đầu tiên, câu hỏi thường gặp và form đặt lịch.',
    details:
      'Cho spa và thẩm mỹ viện muốn nhận lịch hẹn: giới thiệu các gói liệu trình, một buổi chăm sóc diễn ra thế nào, giải đáp thắc mắc và form đặt lịch ngay trên trang.',
    goal: 'lead',
    industry: 'spa_beauty',
    style: 'calm',
    motion: 'luxe',
    themePresetId: 'sunset',
    designStyle: 'vietnam',
    sections: [
      navbarMenu(
        'centered',
        'Đặt lịch',
        'Thanh điều hướng · logo giữa · nút đặt lịch',
        [
          to('Liệu trình', 'benefits'),
          to('Buổi đầu', 'benefits', 2),
          to('Cảm nhận', 'testimonials'),
          to('Hỏi đáp', 'faq'),
        ],
        { sticky: true, mobileMenu: 'burger' },
      ),
      {
        type: 'hero',
        variant: 'centered',
        label: 'Hero · lời mời đặt lịch',
        sample: {
          eyebrow: 'Spa & chăm sóc da · [Quận]',
          heading: 'Chăm sóc da chuyên sâu, đặt lịch chỉ trong một phút',
          subheading:
            'Không gian yên tĩnh, kỹ thuật viên soi da trước mỗi liệu trình và chọn sản phẩm hợp với làn da của bạn.',
          primaryCta: cta('Đặt lịch ngay'),
        },
      },
      {
        type: 'benefits',
        variant: 'grid',
        label: 'Các gói liệu trình',
        sample: {
          heading: 'Gói liệu trình nổi bật',
          intro: 'Giá đã gồm soi da và tư vấn. Bạn có thể đổi gói sau buổi đầu.',
          items: [
            benefit(
              'leaf',
              'Chăm sóc da cơ bản',
              '60 phút · [giá]: làm sạch sâu, cấp ẩm và thư giãn vùng mặt.',
            ),
            benefit(
              'sparkles',
              'Phục hồi da',
              '90 phút · [giá]: dưỡng ẩm chuyên sâu cho da khô và da sau nắng.',
            ),
            benefit('heart', 'Thư giãn toàn thân', '90 phút · [giá]: massage đá nóng và tinh dầu.'),
          ],
        },
      },
      {
        type: 'benefits',
        variant: 'steps',
        label: 'Buổi chăm sóc đầu tiên',
        sample: {
          heading: 'Buổi chăm sóc đầu tiên',
          items: [
            benefit(
              'check',
              'Soi da và trò chuyện',
              'Kỹ thuật viên soi da, hỏi về thói quen chăm sóc và điều bạn muốn cải thiện.',
            ),
            benefit(
              'check',
              'Chăm sóc theo liệu trình',
              'Làm liệu trình bạn đã chọn, giải thích từng bước trong lúc làm.',
            ),
            benefit(
              'check',
              'Hướng dẫn tại nhà',
              'Gợi ý cách chăm sóc da tại nhà và hẹn buổi tiếp theo nếu bạn muốn.',
            ),
          ],
        },
      },
      {
        type: 'testimonials',
        variant: 'cards',
        label: 'Cảm nhận khách hàng',
        sample: {
          heading: 'Khách hàng nói gì',
          items: [
            realTestimonial('một khách chăm sóc da', 'Khách chăm sóc da'),
            realTestimonial('một khách phục hồi da', 'Khách phục hồi da'),
            realTestimonial('một khách massage', 'Khách massage'),
          ],
        },
      },
      {
        type: 'faq',
        variant: 'accordion',
        label: 'Câu hỏi thường gặp',
        sample: {
          items: [
            faq(
              'Tôi có cần đặt lịch trước không?',
              'Nên đặt trước để giữ giờ bạn muốn, nhất là buổi tối và cuối tuần. Khách đến không hẹn vẫn được phục vụ khi còn chỗ.',
            ),
            faq(
              'Liệu trình có hợp với da nhạy cảm không?',
              'Kỹ thuật viên soi da trước khi làm và chọn sản phẩm dịu nhẹ cho da nhạy cảm. Bạn cứ báo trước nếu da từng bị kích ứng.',
            ),
            faq(
              'Có thể đổi hoặc hủy lịch không?',
              'Được. Bạn báo trước ít nhất [số] giờ qua điện thoại hoặc Zalo để spa sắp xếp lại.',
            ),
          ],
        },
      },
      {
        type: 'lead_form',
        variant: 'stacked',
        label: 'Form đặt lịch',
        sample: {
          heading: 'Đặt lịch chăm sóc',
          description: 'Để lại tên và số điện thoại, spa gọi lại xác nhận giờ hẹn cho bạn.',
          showMessage: true,
          submitLabel: 'Đặt lịch',
          successTitle: 'Đã nhận lịch hẹn của bạn',
          successMessage: 'Spa sẽ gọi lại xác nhận giờ hẹn trong giờ làm việc.',
        },
      },
      footer,
    ],
  },
  {
    id: 'spa-uu-dai-lieu-trinh',
    version: 3,
    updatedOn: UPDATED_ON,
    name: 'Ưu đãi liệu trình có thời hạn',
    description: 'Ưu đãi có hạn, điều kiện áp dụng, một lời khen nổi bật và form giữ suất.',
    details:
      'Cho chương trình khuyến mãi theo mùa của spa: mức ưu đãi và hạn dùng ngay đầu trang, điều kiện rõ ràng, một cảm nhận nổi bật và form để khách giữ suất.',
    goal: 'promo',
    industry: 'spa_beauty',
    style: 'bold',
    motion: 'subtle',
    themePresetId: 'sunset',
    designStyle: 'vietnam',
    sections: [
      navbar('Nhận ưu đãi', 'Thanh điều hướng · nút nhận ưu đãi'),
      {
        type: 'hero',
        variant: 'centered',
        label: 'Hero · mức ưu đãi và hạn dùng',
        sample: {
          eyebrow: 'Đến hết [ngày] · Còn [số] suất',
          heading: 'Giảm 40% liệu trình chăm sóc da cho khách đặt trước',
          subheading:
            'Áp dụng cho khách mới đặt lịch trước [ngày]. Giữ suất trên trang này, spa gọi lại hẹn giờ cho bạn trong ngày.',
          primaryCta: cta('Giữ suất ưu đãi'),
        },
      },
      {
        type: 'benefits',
        variant: 'grid',
        label: 'Ưu đãi gồm những gì',
        sample: {
          heading: 'Ưu đãi gồm những gì',
          items: [
            benefit('star', 'Giảm 40% buổi đầu', '[Giá gốc] còn [giá ưu đãi] cho buổi đầu tiên.'),
            benefit(
              'heart',
              'Tặng buổi soi da',
              'Soi da và tư vấn miễn phí trước khi bắt đầu liệu trình.',
            ),
            benefit(
              'clock',
              'Giữ giá cả liệu trình',
              'Các buổi tiếp theo trong liệu trình giữ mức giá ưu đãi.',
            ),
          ],
        },
      },
      {
        type: 'testimonials',
        variant: 'quote',
        label: 'Cảm nhận nổi bật',
        sample: {
          items: [realTestimonial('một khách đã làm liệu trình', 'Khách liệu trình chăm sóc da')],
        },
      },
      {
        type: 'faq',
        variant: 'accordion',
        label: 'Điều kiện áp dụng',
        sample: {
          heading: 'Điều kiện áp dụng',
          items: [
            faq(
              'Ưu đãi áp dụng đến khi nào?',
              'Từ [ngày bắt đầu] đến hết [ngày kết thúc], hoặc đến khi hết [số] suất.',
            ),
            faq('Ai được nhận ưu đãi?', 'Khách lần đầu đến [Tên spa], mỗi người một suất.'),
            faq(
              'Có dùng chung với ưu đãi khác không?',
              'Không. Ưu đãi này không cộng dồn với chương trình khác đang chạy.',
            ),
          ],
        },
      },
      {
        type: 'lead_form',
        variant: 'stacked',
        label: 'Form giữ suất ưu đãi',
        sample: {
          heading: 'Giữ suất ưu đãi trước khi hết hạn',
          description:
            'Còn [số] suất. Để lại tên và số điện thoại, spa giữ suất và gọi lại hẹn giờ cho bạn.',
          submitLabel: 'Giữ suất',
          successTitle: 'Đã giữ suất cho bạn',
          successMessage: 'Spa sẽ gọi lại để hẹn giờ trong giờ làm việc.',
        },
      },
      footer,
    ],
  },
  {
    id: 'tieng-anh-hoc-thu',
    version: 5,
    updatedOn: MENU_UPDATED_ON,
    name: 'Khóa học tiếng Anh trẻ em',
    description: 'Lộ trình học, giáo viên, cảm nhận phụ huynh và form đăng ký học thử.',
    details:
      'Cho trung tâm ngoại ngữ tuyển sinh: lộ trình học theo giai đoạn, đội ngũ giáo viên, cảm nhận của phụ huynh và form đăng ký buổi học thử miễn phí.',
    goal: 'lead',
    industry: 'education',
    style: 'calm',
    motion: 'lively',
    themePresetId: 'indigo',
    designStyle: 'vietnam',
    sections: [
      navbarMenu(
        'menu',
        'Học thử',
        'Thanh điều hướng · menu · nút học thử',
        [
          to('Lộ trình', 'benefits'),
          to('Giáo viên', 'benefits', 2),
          to('Phụ huynh nói', 'testimonials'),
          to('Hỏi đáp', 'faq'),
        ],
        { sticky: true },
      ),
      {
        type: 'hero',
        variant: 'split',
        label: 'Hero · lời mời học thử',
        sample: {
          eyebrow: 'Học thử miễn phí · Lớp tối đa [số] bạn',
          heading: 'Tiếng Anh cho trẻ 6–12 tuổi, học qua nói và chơi mỗi tuần',
          subheading:
            'Giáo viên theo sát từng bạn và gửi nhận xét cho phụ huynh sau mỗi buổi. Học tại [địa chỉ] hoặc trực tuyến.',
          primaryCta: cta('Đăng ký học thử'),
          image: sampleImage('lop-hoc'),
        },
      },
      {
        type: 'benefits',
        variant: 'steps',
        label: 'Lộ trình học',
        sample: {
          heading: 'Lộ trình 3 giai đoạn',
          items: [
            benefit('check', 'Làm quen', 'Nghe và nói qua trò chơi, bài hát trong [số] tháng đầu.'),
            benefit('check', 'Giao tiếp', 'Luyện hội thoại theo những chủ đề quen thuộc với trẻ.'),
            benefit('check', 'Trình bày', 'Kể chuyện, thuyết trình ngắn và đọc hiểu đoạn văn.'),
          ],
        },
      },
      {
        type: 'cta_band',
        variant: 'band',
        label: 'Dải kêu gọi · học thử',
        sample: {
          heading: 'Cho con học thử một buổi trước khi quyết định',
          text: 'Giáo viên nhận xét trình độ của con sau buổi học. Phụ huynh được dự cùng.',
          cta: cta('Giữ chỗ học thử'),
        },
      },
      {
        type: 'benefits',
        variant: 'alternate',
        label: 'Giáo viên',
        sample: {
          heading: 'Đội ngũ giáo viên',
          items: [
            benefit(
              'star',
              'Cô [Họ tên]',
              'Giáo viên chính. [Bằng cấp, chứng chỉ giảng dạy], [số] năm dạy tiếng Anh cho trẻ em.',
            ),
            benefit(
              'star',
              'Thầy [Họ tên]',
              'Trợ giảng. Hỗ trợ các bạn trong giờ học và gửi nhận xét cho phụ huynh.',
            ),
          ],
        },
      },
      {
        type: 'testimonials',
        variant: 'cards',
        label: 'Cảm nhận phụ huynh',
        sample: {
          heading: 'Phụ huynh nói gì',
          items: [
            testimonial(
              '[Cảm nhận thật của phụ huynh, đăng khi đã được đồng ý]',
              '[Tên phụ huynh]',
              'Phụ huynh bé lớp 3',
            ),
            testimonial(
              '[Cảm nhận thật của phụ huynh, đăng khi đã được đồng ý]',
              '[Tên phụ huynh]',
              'Phụ huynh bé lớp 1',
            ),
            testimonial(
              '[Cảm nhận thật của phụ huynh, đăng khi đã được đồng ý]',
              '[Tên phụ huynh]',
              'Phụ huynh bé lớp 5',
            ),
          ],
        },
      },
      {
        type: 'faq',
        variant: 'accordion',
        label: 'Câu hỏi thường gặp',
        sample: {
          items: [
            faq(
              'Buổi học thử kéo dài bao lâu?',
              'Khoảng [số] phút. Phụ huynh được dự cùng và nhận nhận xét về trình độ của con sau buổi học.',
            ),
            faq(
              'Một lớp có bao nhiêu học sinh?',
              'Tối đa [số] bạn, để giáo viên có thời gian nói chuyện với từng bạn trong mỗi buổi.',
            ),
            faq(
              'Học phí tính như thế nào?',
              '[Số tiền] mỗi tháng, đóng theo tháng hoặc theo khóa. Trung tâm báo đủ chi phí trước khi xếp lớp.',
            ),
          ],
        },
      },
      {
        type: 'lead_form',
        variant: 'stacked',
        label: 'Form đăng ký học thử',
        sample: {
          heading: 'Đăng ký buổi học thử miễn phí',
          description:
            'Để lại tên phụ huynh và số điện thoại, trung tâm gọi lại để xếp lớp hợp với tuổi của con.',
          showMessage: true,
          submitLabel: 'Đăng ký học thử',
          successTitle: 'Đã nhận đăng ký học thử',
          successMessage: 'Trung tâm sẽ gọi lại để hẹn lịch học thử trong giờ làm việc.',
        },
      },
      footer,
    ],
  },
  {
    id: 'webinar-truc-tuyen',
    version: 4,
    updatedOn: SAMPLE_IMAGES_ON,
    name: 'Webinar trực tuyến',
    description: 'Diễn giả, nội dung buổi học, câu hỏi thường gặp và form đăng ký tham dự.',
    details:
      'Cho buổi chia sẻ hay lớp học trực tuyến: thời gian và nền tảng ngay đầu trang, nội dung từng phần, diễn giả và form đăng ký có email để gửi link tham dự.',
    goal: 'event',
    industry: 'education',
    style: 'bold',
    motion: 'smooth',
    themePresetId: 'indigo',
    designStyle: 'vietnam',
    sections: [
      navbar('Đăng ký', 'Thanh điều hướng · nút đăng ký'),
      {
        type: 'hero',
        variant: 'split',
        label: 'Hero · thời gian và nền tảng',
        sample: {
          eyebrow: '20:00 thứ Năm, [ngày] · Trực tuyến qua Zoom',
          heading: 'Lên kế hoạch nội dung 30 ngày cho cửa hàng nhỏ',
          subheading:
            'Buổi chia sẻ 90 phút cho chủ cửa hàng tự làm marketing: chọn chủ đề, viết bài và lên lịch đăng. Miễn phí, có bản ghi cho người đăng ký.',
          primaryCta: cta('Đăng ký tham dự'),
          image: sampleImage('hoc-truc-tuyen'),
        },
      },
      {
        type: 'benefits',
        variant: 'grid',
        label: 'Nội dung buổi học',
        sample: {
          heading: 'Bạn sẽ học được gì',
          items: [
            benefit(
              'sparkles',
              'Phần 1: Chọn chủ đề',
              'Tìm điều khách của bạn quan tâm và biến thành 30 ý tưởng bài đăng.',
            ),
            benefit(
              'check',
              'Phần 2: Viết và lên lịch',
              'Một khung bài đăng dùng lại được, cùng lịch đăng cho cả tháng.',
            ),
            benefit(
              'smile',
              'Phần 3: Hỏi đáp',
              'Diễn giả trả lời trực tiếp câu hỏi của người tham dự.',
            ),
          ],
        },
      },
      {
        type: 'benefits',
        variant: 'alternate',
        label: 'Diễn giả',
        sample: {
          heading: 'Diễn giả',
          items: [
            benefit(
              'star',
              '[Họ tên diễn giả]',
              '[Chức danh] tại [công ty], [số] năm làm marketing cho cửa hàng nhỏ.',
            ),
            benefit(
              'star',
              '[Họ tên khách mời]',
              '[Chức danh], chia sẻ cách [công ty] lên lịch nội dung mỗi tháng.',
            ),
          ],
        },
      },
      {
        type: 'lead_form',
        variant: 'stacked',
        label: 'Form đăng ký tham dự',
        sample: {
          heading: 'Đăng ký tham dự miễn phí',
          description: 'Link tham dự được gửi qua email một ngày trước buổi học.',
          showEmail: true,
          submitLabel: 'Đăng ký tham dự',
          successTitle: 'Bạn đã đăng ký thành công',
          successMessage: 'Link tham dự sẽ được gửi tới email của bạn trước buổi học.',
        },
      },
      {
        type: 'faq',
        variant: 'accordion',
        label: 'Câu hỏi thường gặp',
        sample: {
          items: [
            faq('Webinar có mất phí không?', 'Không, buổi chia sẻ miễn phí cho người đăng ký.'),
            faq(
              'Tôi có xem lại được không?',
              'Có. Bản ghi được gửi qua email cho người đăng ký trong vòng [số] ngày sau buổi học.',
            ),
            faq(
              'Tôi cần chuẩn bị gì?',
              'Máy tính hoặc điện thoại có cài Zoom, cùng sổ ghi chép. Tài liệu được gửi kèm link tham dự.',
            ),
          ],
        },
      },
      footer,
    ],
  },
  {
    id: 'bat-dong-san-mo-ban',
    version: 4,
    updatedOn: SAMPLE_IMAGES_ON,
    name: 'Sự kiện mở bán dự án',
    description: 'Thời gian sự kiện, tiện ích, chính sách bán hàng và form đăng ký tham dự.',
    details:
      'Cho sự kiện mở bán căn hộ hay nhà phố: thời gian và địa điểm ngay đầu trang, tiện ích nổi bật, chính sách bán hàng và form đăng ký tham dự để nhận bảng giá.',
    goal: 'event',
    industry: 'real_estate',
    style: 'bold',
    motion: 'luxe',
    themePresetId: 'indigo',
    designStyle: 'vietnam',
    sections: [
      navbar('Đăng ký', 'Thanh điều hướng · nút đăng ký'),
      {
        type: 'hero',
        variant: 'split',
        label: 'Hero · thời gian và địa điểm',
        sample: {
          eyebrow: 'Mở bán [ngày] · [Giờ] · [Địa điểm]',
          heading: 'Căn hộ 2–3 phòng ngủ cạnh công viên, mở bán ngày [ngày]',
          subheading:
            '[Tên dự án] tại [Quận], bàn giao [quý/năm]. Đăng ký tham dự để xem nhà mẫu, nghe chính sách bán hàng và nhận bảng giá tại sự kiện.',
          primaryCta: cta('Đăng ký tham dự'),
          image: sampleImage('can-ho'),
        },
      },
      {
        type: 'benefits',
        variant: 'grid',
        label: 'Tiện ích dự án',
        sample: {
          heading: 'Tiện ích nổi bật',
          items: [
            benefit(
              'leaf',
              'Không gian xanh',
              'Công viên nội khu, hồ bơi và khu vui chơi cho trẻ em.',
            ),
            benefit('shield', 'An ninh nhiều lớp', 'Bảo vệ, thẻ từ và camera tại các lối vào.'),
            benefit(
              'star',
              'Vị trí kết nối',
              '[Số] phút tới trung tâm, gần trường học, bệnh viện và chợ.',
            ),
          ],
        },
      },
      {
        type: 'cta_band',
        variant: 'band',
        label: 'Dải kêu gọi · giữ chỗ tham dự',
        sample: {
          heading: 'Xem nhà mẫu và nhận bảng giá tại sự kiện',
          text: 'Khách đăng ký trước được giữ chỗ ngồi và nhận quà tham dự.',
          cta: cta('Giữ chỗ tham dự'),
        },
      },
      {
        type: 'benefits',
        variant: 'steps',
        label: 'Chính sách bán hàng',
        sample: {
          heading: 'Chính sách bán hàng',
          items: [
            benefit(
              'check',
              'Giữ chỗ',
              'Đặt giữ chỗ [số tiền], hoàn lại nếu không ký hợp đồng trong [số] ngày.',
            ),
            benefit(
              'check',
              'Thanh toán',
              'Thanh toán theo tiến độ xây dựng, chiết khấu [số]% khi thanh toán sớm.',
            ),
            benefit(
              'check',
              'Nhận nhà',
              'Bàn giao dự kiến [quý/năm], hoàn thiện theo danh mục vật liệu trong hợp đồng.',
            ),
          ],
        },
      },
      {
        type: 'faq',
        variant: 'accordion',
        label: 'Câu hỏi thường gặp',
        sample: {
          items: [
            faq(
              'Tham dự sự kiện có mất phí không?',
              'Không. Khách đăng ký trước được giữ chỗ ngồi và nhận quà tham dự.',
            ),
            faq(
              'Tôi có được xem nhà mẫu không?',
              'Có. Nhà mẫu mở cửa trong suốt sự kiện, chuyên viên dẫn tham quan theo nhóm.',
            ),
            faq(
              'Pháp lý dự án thế nào?',
              'Dự án đã có [giấy phép xây dựng, giấy tờ đất]. Bản sao giấy tờ được trưng bày tại sự kiện.',
            ),
          ],
        },
      },
      {
        type: 'lead_form',
        variant: 'stacked',
        label: 'Form đăng ký tham dự',
        sample: {
          heading: 'Đăng ký tham dự và nhận bảng giá',
          description: 'Để lại thông tin, chuyên viên gửi bảng giá và giữ chỗ cho bạn tại sự kiện.',
          showEmail: true,
          submitLabel: 'Đăng ký tham dự',
          successTitle: 'Đã nhận đăng ký tham dự',
          successMessage: 'Chuyên viên sẽ gọi lại xác nhận chỗ và gửi bảng giá cho bạn.',
        },
      },
      footer,
    ],
  },
  {
    id: 'bat-dong-san-danh-sach-cho',
    version: 3,
    updatedOn: UPDATED_ON,
    name: 'Danh sách chờ ra mắt dự án',
    description: 'Một thông điệp, ba lợi ích khi đăng ký sớm và form để lại email.',
    details:
      'Cho dự án sắp ra mắt: một thông điệp rõ ràng, ba lý do nên đăng ký sớm và form để lại email để nhận thông tin trước ngày mở bán.',
    goal: 'waitlist',
    industry: 'real_estate',
    style: 'minimal',
    motion: 'smooth',
    themePresetId: 'indigo',
    designStyle: 'vietnam',
    sections: [
      navbar('Đăng ký sớm', 'Thanh điều hướng · nút đăng ký'),
      {
        type: 'hero',
        variant: 'centered',
        label: 'Hero · thông điệp ra mắt',
        sample: {
          eyebrow: 'Sắp ra mắt · [Quận]',
          heading: 'Căn hộ ven sông sắp ra mắt tại [Quận]',
          subheading:
            'Đăng ký danh sách chờ để nhận mặt bằng, bảng giá và lịch tham quan trước ngày mở bán.',
          primaryCta: cta('Nhận thông tin sớm'),
        },
      },
      {
        type: 'lead_form',
        variant: 'stacked',
        label: 'Form đăng ký danh sách chờ',
        sample: {
          heading: 'Nhận thông tin trước ngày mở bán',
          description: 'Để lại email và số điện thoại để có tên trong danh sách ưu tiên.',
          showEmail: true,
          submitLabel: 'Đăng ký',
          successTitle: 'Bạn đã có tên trong danh sách chờ',
          successMessage: 'Chúng tôi sẽ gửi thông tin dự án cho bạn trước ngày mở bán.',
        },
      },
      {
        type: 'benefits',
        variant: 'grid',
        label: 'Lợi ích khi đăng ký sớm',
        sample: {
          heading: 'Vì sao nên đăng ký sớm',
          items: [
            benefit(
              'star',
              'Chọn căn trước',
              'Người trong danh sách chờ được xem mặt bằng và chọn căn trước ngày mở bán.',
            ),
            benefit('heart', 'Ưu đãi riêng', 'Chiết khấu [số]% chỉ dành cho danh sách chờ.'),
            benefit('clock', 'Thông tin trước tiên', 'Nhận bảng giá ngay khi chủ đầu tư công bố.'),
          ],
        },
      },
      footer,
    ],
  },
  {
    id: 'nha-hang-thuc-don',
    version: 4,
    updatedOn: SAMPLE_IMAGES_ON,
    name: 'Thực đơn mới & đặt bàn',
    description: 'Món mới theo mùa, combo, cảm nhận thực khách và nút gọi đặt bàn.',
    details:
      'Cho nhà hàng, quán cà phê giới thiệu thực đơn mới: món nổi bật theo mùa, combo cho nhóm, cảm nhận của thực khách và nút gọi hoặc nhắn Zalo để đặt bàn.',
    goal: 'product',
    industry: 'food_beverage',
    style: 'calm',
    motion: 'playful',
    themePresetId: 'sunset',
    designStyle: 'vietnam',
    sections: [
      navbar('Đặt bàn', 'Thanh điều hướng · nút đặt bàn'),
      {
        type: 'hero',
        variant: 'split',
        label: 'Hero · món mới theo mùa',
        sample: {
          eyebrow: 'Thực đơn mùa [mùa]',
          heading: 'Món mới mỗi mùa, nấu từ nguyên liệu trong ngày',
          subheading:
            'Bếp nhà ở [Quận]: món theo mùa, combo cho nhóm và góc ngồi cho gia đình. Đặt bàn trước để có chỗ vào cuối tuần.',
          primaryCta: cta('Đặt bàn ngay'),
          image: sampleImage('ban-an'),
        },
      },
      {
        type: 'benefits',
        variant: 'alternate',
        label: 'Món nổi bật',
        sample: {
          heading: 'Món nổi bật mùa này',
          items: [
            benefit(
              'leaf',
              'Cá kho tộ · [giá]',
              'Cá kho tiêu trong niêu đất, ăn kèm canh chua và rau luộc.',
            ),
            benefit(
              'leaf',
              'Gỏi cuốn tôm thịt · [giá]',
              'Cuốn với rau sống trong ngày, chấm tương đậu phộng nhà làm.',
            ),
          ],
        },
      },
      {
        type: 'benefits',
        variant: 'grid',
        label: 'Combo cho nhóm',
        sample: {
          heading: 'Combo cho nhóm',
          items: [
            benefit(
              'heart',
              'Combo 2 người · [giá]',
              'Một món chính, một món khai vị và hai đồ uống.',
            ),
            benefit(
              'smile',
              'Combo gia đình · [giá]',
              'Cho 4–6 người: hai món chính, canh, rau và tráng miệng.',
            ),
            benefit(
              'star',
              'Combo tiệc · [giá]',
              'Cho nhóm từ 10 người, đặt trước [số] ngày để bếp chuẩn bị.',
            ),
          ],
        },
      },
      {
        type: 'testimonials',
        variant: 'cards',
        label: 'Cảm nhận thực khách',
        sample: {
          heading: 'Thực khách nói gì',
          items: [
            realTestimonial('một khách quen', 'Khách quen của quán'),
            realTestimonial('một gia đình đến ăn', 'Đi cùng gia đình'),
            realTestimonial('một khách đặt tiệc', 'Tiệc sinh nhật'),
          ],
        },
      },
      {
        type: 'quick_contact',
        variant: 'buttons',
        label: 'Gọi / Zalo đặt bàn',
        sample: {
          heading: 'Đặt bàn trước để có chỗ đẹp',
          text: 'Gọi hoặc nhắn Zalo, quán xác nhận bàn cho bạn trong giờ mở cửa.',
          call: { label: 'Gọi đặt bàn', link: { kind: 'phone', phone: '' } },
          zalo: { label: 'Nhắn Zalo', link: { kind: 'zalo', phone: '' } },
        },
      },
      footer,
    ],
  },
  {
    id: 'nha-hang-khai-truong',
    version: 3,
    updatedOn: UPDATED_ON,
    name: 'Danh sách chờ ngày khai trương',
    description: 'Ngày khai trương, ưu đãi cho khách đăng ký sớm và form nhận thư mời.',
    details:
      'Cho quán sắp khai trương: báo ngày mở cửa, ưu đãi dành cho khách đăng ký trước, vài câu hỏi thường gặp và form để lại email nhận thư mời.',
    goal: 'waitlist',
    industry: 'food_beverage',
    style: 'bold',
    motion: 'lively',
    themePresetId: 'sunset',
    designStyle: 'vietnam',
    sections: [
      navbar('Đăng ký', 'Thanh điều hướng · nút đăng ký'),
      {
        type: 'hero',
        variant: 'centered',
        label: 'Hero · ngày khai trương',
        sample: {
          eyebrow: 'Khai trương [ngày] · [Địa chỉ]',
          heading: 'Quán mới ở [Quận], mời bạn ăn thử tuần khai trương',
          subheading:
            'Giảm [số]% hóa đơn và tặng món tráng miệng cho khách trong danh sách mời. Để lại email, quán gửi thư mời trước ngày mở cửa.',
          primaryCta: cta('Nhận thư mời'),
        },
      },
      {
        type: 'benefits',
        variant: 'grid',
        label: 'Ưu đãi khi đăng ký sớm',
        sample: {
          heading: 'Đăng ký sớm để nhận',
          items: [
            benefit(
              'star',
              'Món tặng kèm',
              'Một món tráng miệng cho mỗi bàn trong tuần khai trương.',
            ),
            benefit('heart', 'Giảm giá hóa đơn', 'Giảm [số]% cho khách trong danh sách mời.'),
            benefit('clock', 'Giữ bàn trước', 'Ưu tiên giữ bàn vào tối thứ Sáu và cuối tuần.'),
          ],
        },
      },
      {
        type: 'lead_form',
        variant: 'stacked',
        label: 'Form nhận thư mời',
        sample: {
          heading: 'Nhận thư mời ngày khai trương',
          description:
            'Để lại email và số điện thoại, quán gửi thư mời và ưu đãi trước ngày mở cửa.',
          showEmail: true,
          submitLabel: 'Nhận thư mời',
          successTitle: 'Bạn đã có tên trong danh sách khách mời',
          successMessage: 'Quán sẽ gửi thư mời cho bạn trước ngày khai trương.',
        },
      },
      {
        type: 'faq',
        variant: 'accordion',
        label: 'Câu hỏi thường gặp',
        sample: {
          items: [
            faq(
              'Quán ở đâu?',
              '[Số nhà, đường, phường, quận]. Có chỗ gửi xe máy trước quán, ô tô gửi tại [bãi xe gần quán].',
            ),
            faq(
              'Có cần đặt bàn trước không?',
              'Nên đặt trước trong tuần khai trương. Gọi hoặc nhắn Zalo theo số ở cuối trang.',
            ),
          ],
        },
      },
      footer,
    ],
  },
  {
    id: 'phong-tap-khai-truong',
    version: 4,
    updatedOn: SAMPLE_IMAGES_ON,
    name: 'Ưu đãi khai trương phòng tập',
    description: 'Ưu đãi khai trương, lớp học, huấn luyện viên và form giữ chỗ.',
    details:
      'Cho phòng tập mới mở hay chi nhánh mới: ưu đãi thẻ tập có thời hạn, các lớp nổi bật, huấn luyện viên, cảm nhận hội viên và form giữ chỗ trước khi hết suất.',
    goal: 'promo',
    industry: 'fitness',
    style: 'bold',
    motion: 'lively',
    themePresetId: 'indigo',
    designStyle: 'vietnam',
    sections: [
      navbar('Giữ chỗ', 'Thanh điều hướng · nút giữ chỗ'),
      {
        type: 'hero',
        variant: 'split',
        label: 'Hero · ưu đãi khai trương',
        sample: {
          eyebrow: 'Khai trương · Ưu đãi đến hết [ngày]',
          heading: 'Tập miễn phí 7 ngày và giảm 50% thẻ tập năm',
          subheading:
            'Dành cho [số] hội viên đăng ký đầu tiên tại cơ sở [Quận]. Giữ chỗ trên trang này, phòng tập gọi lại hẹn buổi tập đầu.',
          primaryCta: cta('Giữ chỗ ngay'),
          image: sampleImage('phong-tap'),
        },
      },
      {
        type: 'benefits',
        variant: 'grid',
        label: 'Các lớp nổi bật',
        sample: {
          heading: 'Lớp học nổi bật',
          items: [
            benefit('sparkles', 'Yoga', 'Lớp sáng và tối, hợp người mới bắt đầu.'),
            benefit('heart', 'Cardio', 'Bài tập theo nhạc, 45 phút mỗi buổi.'),
            benefit('shield', 'Tập tạ', 'Huấn luyện viên hướng dẫn kỹ thuật trên sàn tập.'),
          ],
        },
      },
      {
        type: 'benefits',
        variant: 'alternate',
        label: 'Huấn luyện viên',
        sample: {
          heading: 'Huấn luyện viên',
          items: [
            benefit(
              'star',
              'HLV [Họ tên]',
              '[Chứng chỉ], chuyên yoga và giãn cơ, [số] năm huấn luyện.',
            ),
            benefit(
              'star',
              'HLV [Họ tên]',
              '[Chứng chỉ], chuyên tập sức mạnh, [số] năm huấn luyện.',
            ),
          ],
        },
      },
      {
        type: 'testimonials',
        variant: 'cards',
        label: 'Cảm nhận hội viên',
        sample: {
          heading: 'Hội viên nói gì',
          items: [
            realTestimonial('một hội viên', 'Hội viên 6 tháng'),
            realTestimonial('một hội viên', 'Hội viên 1 năm'),
            realTestimonial('một hội viên mới', 'Hội viên mới'),
          ],
        },
      },
      {
        type: 'lead_form',
        variant: 'stacked',
        label: 'Form giữ chỗ',
        sample: {
          heading: 'Giữ chỗ ưu đãi khai trương',
          description: 'Còn [số] suất. Để lại tên và số điện thoại để phòng tập giữ suất cho bạn.',
          submitLabel: 'Giữ chỗ',
          successTitle: 'Đã giữ chỗ cho bạn',
          successMessage: 'Phòng tập sẽ gọi lại để hẹn buổi tập đầu tiên.',
        },
      },
      footer,
    ],
  },
  {
    id: 'phong-tap-ca-nhan',
    version: 4,
    updatedOn: SAMPLE_IMAGES_ON,
    name: 'Gói tập cá nhân với huấn luyện viên',
    description: 'Lợi ích tập 1 kèm 1, quy trình 3 bước, trước & sau và nút gọi, nhắn Zalo.',
    details:
      'Cho huấn luyện viên hay phòng tập bán gói tập cá nhân: lợi ích của tập 1 kèm 1, quy trình bắt đầu, kết quả trước và sau, câu hỏi thường gặp và nút liên hệ nhanh.',
    goal: 'product',
    industry: 'fitness',
    style: 'minimal',
    motion: 'playful',
    themePresetId: 'mint',
    designStyle: 'vietnam',
    sections: [
      navbar('Liên hệ', 'Thanh điều hướng · nút liên hệ'),
      {
        type: 'hero',
        variant: 'split',
        label: 'Hero · lộ trình riêng',
        sample: {
          eyebrow: 'Tập 1 kèm 1',
          heading: 'Lộ trình tập riêng cho mục tiêu của bạn',
          subheading:
            'Huấn luyện viên đo chỉ số, lên bài tập và gợi ý chế độ ăn theo thể trạng, rồi điều chỉnh mỗi tuần theo tiến độ của bạn.',
          primaryCta: cta('Nhận tư vấn'),
          image: sampleImage('phong-tap'),
        },
      },
      {
        type: 'benefits',
        variant: 'grid',
        label: 'Lợi ích của tập cá nhân',
        sample: {
          heading: 'Vì sao nên tập cá nhân',
          items: [
            benefit('check', 'Bài tập riêng', 'Lịch tập theo thể trạng và mục tiêu của bạn.'),
            benefit('clock', 'Giờ tập linh hoạt', 'Chọn giờ hợp với lịch làm việc của bạn.'),
            benefit('heart', 'Theo dõi sát', 'Đo chỉ số và điều chỉnh bài tập mỗi tuần.'),
          ],
        },
      },
      {
        type: 'benefits',
        variant: 'steps',
        label: 'Quy trình 3 bước',
        sample: {
          heading: 'Bắt đầu chỉ với 3 bước',
          items: [
            benefit('check', 'Đo chỉ số', 'Kiểm tra thể trạng và trao đổi mục tiêu.'),
            benefit('check', 'Lên lộ trình', 'Huấn luyện viên lập lịch tập và gợi ý chế độ ăn.'),
            benefit('check', 'Tập và theo dõi', 'Tập theo lịch, cùng xem lại tiến độ mỗi tháng.'),
          ],
        },
      },
      {
        type: 'before_after',
        variant: 'side_by_side',
        label: 'Trước & sau',
        sample: {
          heading: 'Hành trình của học viên',
          beforeCaption: 'Tháng đầu tiên',
          afterCaption: 'Sau 3 tháng',
          note: 'Kết quả có thể khác nhau tùy từng người.',
        },
      },
      {
        type: 'faq',
        variant: 'accordion',
        label: 'Câu hỏi thường gặp',
        sample: {
          items: [
            faq(
              'Một buổi tập kéo dài bao lâu?',
              'Mỗi buổi 60 phút, thường 2–3 buổi một tuần tùy mục tiêu và lịch của bạn.',
            ),
            faq(
              'Tôi chưa tập bao giờ có theo được không?',
              'Được. Huấn luyện viên bắt đầu từ bài tập nhẹ, hướng dẫn tư thế và tăng dần theo sức của bạn.',
            ),
            faq(
              'Giá gói tập thế nào?',
              'Gói [số] buổi giá [số tiền], gói theo tháng giá [số tiền]. Buổi đo chỉ số đầu tiên miễn phí.',
            ),
          ],
        },
      },
      {
        type: 'quick_contact',
        variant: 'buttons',
        label: 'Gọi / Zalo nhanh',
        sample: {
          heading: 'Nhận tư vấn miễn phí',
          text: 'Gọi hoặc nhắn Zalo để hẹn buổi đo chỉ số đầu tiên.',
          call: { label: 'Gọi tư vấn', link: { kind: 'phone', phone: '' } },
          zalo: { label: 'Nhắn Zalo', link: { kind: 'zalo', phone: '' } },
        },
      },
      footer,
    ],
  },
  {
    id: 'goi-tho-trong-ngay',
    version: 3,
    updatedOn: MENU_UPDATED_ON,
    name: 'Gọi thợ trong ngày',
    description: 'Dịch vụ và giá tham khảo, quy trình thợ đến, số liệu thật và form gọi thợ.',
    details:
      'Cho thợ điện lạnh, điện nước hay dịch vụ vệ sinh nhà cửa: dịch vụ và giá tham khảo ngay đầu trang, thợ đến làm như thế nào, vài con số của bạn, cảm nhận khách và form để khách gọi thợ.',
    goal: 'lead',
    industry: 'home_services',
    style: 'bold',
    motion: 'subtle',
    themePresetId: 'mint',
    designStyle: 'vietnam',
    sections: [
      navbarMenu(
        'info_strip',
        'Gọi thợ',
        'Thanh điều hướng · dải hotline · nút gọi thợ',
        [to('Dịch vụ & giá', 'benefits'), to('Quy trình', 'benefits', 2), to('Hỏi đáp', 'faq')],
        { hotline: '[Số hotline]', hours: '7:00–21:00 mỗi ngày', address: '[Khu vực phục vụ]' },
      ),
      {
        type: 'hero',
        variant: 'split',
        label: 'Hero · dịch vụ và khu vực',
        sample: {
          eyebrow: 'Nhận lịch trong ngày · [Các quận]',
          heading: 'Sửa máy lạnh, điện nước tại nhà, báo giá trước khi làm',
          subheading:
            'Thợ đến kiểm tra, báo giá từng hạng mục và chỉ làm khi bạn đồng ý. Phục vụ từ [giờ] đến [giờ] mỗi ngày, cả cuối tuần.',
          primaryCta: cta('Đặt lịch thợ đến'),
          image: sampleImage('sua-chua'),
        },
      },
      {
        type: 'benefits',
        variant: 'grid',
        label: 'Dịch vụ và giá tham khảo',
        sample: {
          heading: 'Dịch vụ và giá tham khảo',
          intro: 'Giá đã gồm công thợ. Vật tư cần thay được báo riêng trước khi làm.',
          items: [
            benefit(
              'sparkles',
              'Vệ sinh máy lạnh',
              'Từ [giá] mỗi máy: rửa dàn lạnh, dàn nóng và kiểm tra gas.',
            ),
            benefit(
              'shield',
              'Sửa điện nước',
              'Từ [giá]: chập điện, rò nước, thay vòi, thay công tắc và ổ cắm.',
            ),
            benefit('check', 'Thông tắc đường ống', 'Từ [giá]: bồn rửa, thoát sàn và bồn cầu.'),
          ],
        },
      },
      {
        type: 'benefits',
        variant: 'steps',
        label: 'Quy trình gọi thợ',
        sample: {
          heading: 'Thợ đến làm như thế nào',
          items: [
            benefit(
              'check',
              'Đặt lịch',
              'Để lại số điện thoại, chúng tôi gọi lại hẹn giờ thợ đến.',
            ),
            benefit(
              'check',
              'Kiểm tra và báo giá',
              'Thợ xem tận nơi và báo giá từng hạng mục trước khi làm.',
            ),
            benefit(
              'check',
              'Làm và bảo hành',
              'Làm xong, thợ dọn sạch chỗ làm. Phần đã sửa được bảo hành [số] tháng.',
            ),
          ],
        },
      },
      {
        type: 'stats',
        variant: 'row',
        label: 'Số liệu · năm làm nghề',
        sample: {
          heading: 'Những con số của chúng tôi',
          items: [stat('năm làm nghề'), stat('kỹ thuật viên'), stat('quận đang phục vụ')],
        },
      },
      {
        type: 'testimonials',
        variant: 'cards',
        label: 'Cảm nhận khách hàng',
        sample: {
          heading: 'Khách hàng nói gì',
          items: [
            realTestimonial('một khách vệ sinh máy lạnh', 'Khách vệ sinh máy lạnh'),
            realTestimonial('một khách sửa điện nước', 'Khách sửa điện nước'),
            realTestimonial('một khách thông tắc đường ống', 'Khách thông tắc'),
          ],
        },
      },
      {
        type: 'faq',
        variant: 'accordion',
        label: 'Câu hỏi thường gặp',
        sample: {
          items: [
            faq(
              'Bao lâu thì thợ đến?',
              'Thường trong [số] giờ sau khi hẹn, tùy khu vực và lịch trong ngày. Chúng tôi báo giờ cụ thể khi gọi lại.',
            ),
            faq(
              'Có mất phí kiểm tra không?',
              'Không mất phí kiểm tra nếu bạn đồng ý làm. Nếu không làm, phí đi lại là [giá].',
            ),
            faq(
              'Có bảo hành không?',
              'Có. Phần đã sửa được bảo hành [số] tháng, ghi trên phiếu thợ đưa cho bạn.',
            ),
          ],
        },
      },
      {
        type: 'lead_form',
        variant: 'stacked',
        label: 'Form gọi thợ',
        sample: {
          heading: 'Đặt lịch thợ đến',
          description:
            'Để lại tên, số điện thoại và việc cần làm, chúng tôi gọi lại hẹn giờ cho bạn.',
          showMessage: true,
          submitLabel: 'Gọi thợ',
          successTitle: 'Đã nhận yêu cầu của bạn',
          successMessage: 'Chúng tôi sẽ gọi lại để hẹn giờ thợ đến trong giờ làm việc.',
        },
      },
      footer,
    ],
  },
  {
    id: 'noi-that-bao-gia',
    version: 3,
    updatedOn: MENU_UPDATED_ON,
    name: 'Nhận báo giá thiết kế nội thất',
    description: 'Phong cách thiết kế, quy trình 4 bước, dải kêu gọi và form nhận báo giá sơ bộ.',
    details:
      'Cho công ty thiết kế và thi công nội thất: các phong cách nhận làm, quy trình từ khảo sát tới bàn giao, câu hỏi về chi phí và form để khách nhận báo giá sơ bộ theo diện tích.',
    goal: 'lead',
    industry: 'interior_construction',
    style: 'minimal',
    motion: 'luxe',
    themePresetId: 'indigo',
    designStyle: 'vietnam',
    sections: [
      navbarMenu(
        'menu',
        'Nhận báo giá',
        'Thanh điều hướng · menu · nút nhận báo giá',
        [to('Phong cách', 'benefits'), to('Quy trình', 'benefits', 2), to('Chi phí', 'faq')],
        { sticky: true },
      ),
      {
        type: 'hero',
        variant: 'split',
        label: 'Hero · lời mời nhận báo giá',
        sample: {
          eyebrow: 'Thiết kế và thi công nội thất · [Thành phố]',
          heading: 'Nội thất căn hộ theo cách bạn sống, báo giá theo từng hạng mục',
          subheading:
            'Kiến trúc sư khảo sát tận nơi, gửi phương án 3D và bảng giá chi tiết trước khi thi công. Nhận làm căn hộ, nhà phố và văn phòng nhỏ.',
          primaryCta: cta('Nhận báo giá sơ bộ'),
          image: sampleImage('phong-khach'),
        },
      },
      {
        type: 'benefits',
        variant: 'alternate',
        label: 'Phong cách nhận làm',
        sample: {
          heading: 'Phong cách chúng tôi hay làm',
          items: [
            benefit(
              'leaf',
              'Hiện đại tối giản',
              'Màu trung tính, gỗ công nghiệp và nhiều chỗ chứa đồ cho căn hộ nhỏ.',
            ),
            benefit(
              'heart',
              'Ấm cúng kiểu Nhật',
              'Gỗ sáng màu, ánh sáng tự nhiên, đồ nội thất thấp và gọn.',
            ),
            benefit('star', 'Tân cổ điển', 'Phào chỉ, đá và đồng thau cho nhà phố và biệt thự.'),
          ],
        },
      },
      {
        type: 'benefits',
        variant: 'steps',
        label: 'Quy trình 4 bước',
        sample: {
          heading: 'Từ khảo sát đến bàn giao',
          items: [
            benefit(
              'check',
              'Khảo sát',
              'Kiến trúc sư đo đạc tận nơi và nghe bạn kể về thói quen của gia đình.',
            ),
            benefit(
              'check',
              'Thiết kế 3D',
              'Phương án mặt bằng và phối cảnh 3D, chỉnh sửa đến khi bạn ưng.',
            ),
            benefit(
              'check',
              'Báo giá chi tiết',
              'Bảng giá theo từng hạng mục, với vật liệu và thương hiệu cụ thể.',
            ),
            benefit(
              'check',
              'Thi công và bàn giao',
              'Thi công theo tiến độ trong hợp đồng, bàn giao kèm phiếu bảo hành.',
            ),
          ],
        },
      },
      {
        type: 'cta_band',
        variant: 'band',
        label: 'Dải kêu gọi · gửi mặt bằng',
        sample: {
          heading: 'Có mặt bằng căn hộ? Gửi cho chúng tôi để nhận báo giá sơ bộ',
          text: 'Báo giá sơ bộ theo diện tích và phong cách bạn chọn, gửi qua Zalo hoặc email.',
          cta: cta('Gửi mặt bằng'),
        },
      },
      {
        type: 'faq',
        variant: 'accordion',
        label: 'Câu hỏi về chi phí',
        sample: {
          heading: 'Câu hỏi về chi phí',
          items: [
            faq(
              'Phí thiết kế tính như thế nào?',
              '[Số tiền] mỗi m², được trừ vào chi phí thi công nếu bạn thi công cùng chúng tôi.',
            ),
            faq(
              'Thi công một căn hộ mất bao lâu?',
              'Căn hộ khoảng 70 m² thường mất [số] tuần kể từ ngày ký hợp đồng thi công.',
            ),
            faq(
              'Tôi có được xem vật liệu trước không?',
              'Có. Bạn chọn vật liệu từ mẫu thật tại văn phòng hoặc showroom của nhà cung cấp.',
            ),
          ],
        },
      },
      {
        type: 'lead_form',
        variant: 'stacked',
        label: 'Form nhận báo giá',
        sample: {
          heading: 'Nhận báo giá sơ bộ',
          description:
            'Cho chúng tôi biết diện tích và loại nhà, kiến trúc sư gọi lại trong giờ làm việc.',
          showEmail: true,
          showMessage: true,
          submitLabel: 'Nhận báo giá',
          successTitle: 'Đã nhận yêu cầu báo giá',
          successMessage: 'Kiến trúc sư sẽ gọi lại để hỏi thêm về căn nhà của bạn.',
        },
      },
      footer,
    ],
  },
  {
    id: 'o-to-lai-thu',
    version: 3,
    updatedOn: MENU_UPDATED_ON,
    name: 'Đăng ký lái thử',
    description: 'Mẫu xe và lịch lái thử, điểm nổi bật, các bước tham gia và form giữ suất lái.',
    details:
      'Cho đại lý ô tô hay xe máy điện tổ chức lái thử: mẫu xe và thời gian ngay đầu trang, điểm nổi bật của xe, một buổi lái thử diễn ra thế nào và form đăng ký giữ suất.',
    goal: 'event',
    industry: 'automotive',
    style: 'bold',
    motion: 'lively',
    themePresetId: 'indigo',
    designStyle: 'vietnam',
    sections: [
      navbarMenu(
        'menu',
        'Đăng ký lái thử',
        'Thanh điều hướng · menu · nút đăng ký',
        [to('Mẫu xe', 'benefits'), to('Lái thử', 'benefits', 2), to('Hỏi đáp', 'faq')],
        { sticky: true },
      ),
      {
        type: 'hero',
        variant: 'split',
        label: 'Hero · mẫu xe và lịch lái thử',
        sample: {
          eyebrow: 'Lái thử cuối tuần · [ngày] · [Đại lý]',
          heading: 'Lái thử mẫu SUV điện mới ngay cuối tuần này',
          subheading:
            'Mỗi lượt 30 phút trên cung đường quanh [khu vực], có chuyên viên đi cùng giải thích tính năng. Mang theo giấy phép lái xe hạng [B].',
          primaryCta: cta('Giữ suất lái thử'),
          image: sampleImage('o-to'),
        },
      },
      {
        type: 'benefits',
        variant: 'grid',
        label: 'Điểm nổi bật của mẫu xe',
        sample: {
          heading: 'Điểm nổi bật của mẫu xe',
          items: [
            benefit(
              'clock',
              '[Số] km mỗi lần sạc',
              'Theo công bố của hãng, đủ cho đi lại trong phố cả tuần.',
            ),
            benefit(
              'smile',
              'Không gian 5 chỗ',
              'Hàng ghế sau rộng, cốp [số] lít cho chuyến đi gia đình.',
            ),
            benefit('shield', 'Hỗ trợ lái', 'Giữ làn, phanh khẩn cấp và camera 360 độ.'),
          ],
        },
      },
      {
        type: 'benefits',
        variant: 'steps',
        label: 'Một buổi lái thử',
        sample: {
          heading: 'Một buổi lái thử',
          items: [
            benefit('check', 'Đăng ký', 'Chọn khung giờ trên form, đại lý gọi lại xác nhận.'),
            benefit(
              'check',
              'Nghe giới thiệu',
              'Chuyên viên giới thiệu xe và hướng dẫn trước khi lái.',
            ),
            benefit(
              'check',
              'Lái thử 30 phút',
              'Lái trên cung đường có phố, có đường nhanh, chuyên viên ngồi cùng.',
            ),
          ],
        },
      },
      {
        type: 'cta_band',
        variant: 'band',
        label: 'Dải kêu gọi · giữ suất',
        sample: {
          heading: 'Mỗi khung giờ chỉ có [số] suất lái thử',
          text: 'Khách lái thử nhận [quà tặng] và ưu đãi riêng khi đặt cọc trong ngày.',
          cta: cta('Chọn giờ lái thử'),
        },
      },
      {
        type: 'faq',
        variant: 'accordion',
        label: 'Câu hỏi thường gặp',
        sample: {
          items: [
            faq('Lái thử có mất phí không?', 'Không. Bạn chỉ cần mang giấy phép lái xe còn hạn.'),
            faq(
              'Tôi có thể đi cùng gia đình không?',
              'Được, xe còn [số] chỗ cho người đi cùng trong lượt lái thử.',
            ),
            faq(
              'Tôi chưa có bằng lái thì sao?',
              'Bạn vẫn có thể ngồi ghế phụ để trải nghiệm, chuyên viên sẽ lái.',
            ),
          ],
        },
      },
      {
        type: 'lead_form',
        variant: 'stacked',
        label: 'Form đăng ký lái thử',
        sample: {
          heading: 'Đăng ký lái thử',
          description: 'Để lại tên, số điện thoại và khung giờ bạn muốn, đại lý gọi lại xác nhận.',
          showMessage: true,
          submitLabel: 'Giữ suất lái thử',
          successTitle: 'Đã nhận đăng ký lái thử',
          successMessage: 'Đại lý sẽ gọi lại xác nhận khung giờ trong ngày làm việc.',
        },
      },
      footer,
    ],
  },
  {
    id: 'workshop-cuoi-tuan',
    version: 1,
    updatedOn: UPDATED_ON,
    name: 'Workshop kỹ năng cuối tuần',
    description: 'Buổi học thực hành, chương trình theo giờ, người hướng dẫn và form giữ chỗ.',
    details:
      'Cho lớp học ngắn ngày hay workshop trực tiếp: thời gian, địa điểm và số chỗ ngay đầu trang, chương trình theo giờ, người hướng dẫn, học phí và form giữ chỗ có email để gửi thư xác nhận.',
    goal: 'event',
    industry: 'education',
    style: 'calm',
    motion: 'lively',
    themePresetId: 'sunset',
    designStyle: 'vietnam',
    sections: [
      navbar('Giữ chỗ', 'Thanh điều hướng · nút giữ chỗ'),
      {
        type: 'hero',
        variant: 'centered',
        label: 'Hero · thời gian, địa điểm, số chỗ',
        sample: {
          eyebrow: 'Sáng thứ Bảy, [ngày] · [Địa điểm] · [số] chỗ',
          heading: 'Workshop chụp ảnh sản phẩm bằng điện thoại',
          subheading:
            'Ba giờ thực hành với đèn và phông có sẵn. Mang điện thoại của bạn, về nhà với bộ ảnh dùng được cho cửa hàng.',
          primaryCta: cta('Giữ chỗ'),
        },
      },
      {
        type: 'benefits',
        variant: 'steps',
        label: 'Chương trình theo giờ',
        sample: {
          heading: 'Chương trình buổi học',
          items: [
            benefit('check', '9:00 · Ánh sáng', 'Bố trí đèn và tận dụng ánh sáng cửa sổ.'),
            benefit(
              'check',
              '10:00 · Bố cục',
              'Góc chụp, phông nền và đạo cụ cho từng loại sản phẩm.',
            ),
            benefit(
              'check',
              '11:00 · Chỉnh ảnh',
              'Chỉnh màu trên điện thoại và xuất ảnh cho sàn thương mại điện tử.',
            ),
          ],
        },
      },
      {
        type: 'benefits',
        variant: 'alternate',
        label: 'Người hướng dẫn',
        sample: {
          heading: 'Người hướng dẫn',
          items: [
            benefit(
              'star',
              '[Họ tên người hướng dẫn]',
              '[Số] năm chụp ảnh sản phẩm cho [thương hiệu, cửa hàng].',
            ),
            benefit('star', '[Họ tên trợ giảng]', 'Hỗ trợ từng bàn trong giờ thực hành.'),
          ],
        },
      },
      {
        type: 'faq',
        variant: 'accordion',
        label: 'Học phí và câu hỏi',
        sample: {
          heading: 'Học phí và câu hỏi',
          items: [
            faq(
              'Học phí bao nhiêu?',
              '[Số tiền] một người, đã gồm dụng cụ, tài liệu và trà bánh giữa giờ.',
            ),
            faq('Tôi cần mang theo gì?', 'Điện thoại đã sạc đầy và hai ba sản phẩm bạn muốn chụp.'),
            faq(
              'Nếu tôi bận vào phút chót?',
              'Báo trước [số] ngày để chuyển sang buổi sau, hoặc nhường chỗ cho người khác.',
            ),
          ],
        },
      },
      {
        type: 'lead_form',
        variant: 'stacked',
        label: 'Form giữ chỗ',
        sample: {
          heading: 'Giữ chỗ workshop',
          description: 'Còn [số] chỗ. Thư xác nhận và hướng dẫn thanh toán được gửi qua email.',
          showEmail: true,
          submitLabel: 'Giữ chỗ',
          successTitle: 'Đã giữ chỗ cho bạn',
          successMessage: 'Thư xác nhận sẽ được gửi tới email của bạn.',
        },
      },
      footer,
    ],
  },
  {
    id: 'hoi-thao-du-hoc',
    version: 3,
    updatedOn: MENU_UPDATED_ON,
    name: 'Hội thảo du học',
    description: 'Thời gian, số liệu, quốc gia và trường tham dự, chương trình và form nhận vé.',
    details:
      'Cho công ty tư vấn du học tổ chức hội thảo: thời gian và địa điểm, những con số của công ty, các quốc gia và trường tham dự, chương trình buổi gặp và form đăng ký nhận vé qua email.',
    goal: 'event',
    industry: 'education',
    style: 'minimal',
    motion: 'smooth',
    themePresetId: 'mint',
    designStyle: 'vietnam',
    sections: [
      navbarMenu(
        'menu',
        'Nhận vé',
        'Thanh điều hướng · menu · nút nhận vé',
        [to('Trường tham dự', 'benefits'), to('Chương trình', 'benefits', 2), to('Hỏi đáp', 'faq')],
        { sticky: true },
      ),
      {
        type: 'hero',
        variant: 'split',
        label: 'Hero · thời gian và địa điểm',
        sample: {
          eyebrow: 'Chủ nhật, [ngày] · [Giờ] · [Địa điểm]',
          heading: 'Gặp đại diện trường Úc, Canada và Anh trong một buổi sáng',
          subheading:
            'Hỏi trực tiếp về ngành học, học phí và học bổng năm [năm]. Mang theo bảng điểm để được tư vấn lộ trình riêng.',
          primaryCta: cta('Nhận vé tham dự'),
          image: sampleImage('lop-hoc'),
        },
      },
      {
        type: 'stats',
        variant: 'row',
        label: 'Số liệu · công ty tư vấn',
        sample: {
          heading: 'Đồng hành cùng học sinh từ năm [năm]',
          items: [stat('trường đối tác'), stat('năm tư vấn du học'), stat('học sinh đã nhập học')],
        },
      },
      {
        type: 'benefits',
        variant: 'grid',
        label: 'Quốc gia và trường tham dự',
        sample: {
          heading: 'Quốc gia và trường tham dự',
          items: [
            benefit('star', 'Úc', '[Số] trường đại học và cao đẳng, có đại diện tuyển sinh.'),
            benefit('leaf', 'Canada', '[Số] trường, tư vấn chương trình vừa học vừa làm.'),
            benefit('sparkles', 'Anh', '[Số] trường, tư vấn dự bị đại học và thạc sĩ một năm.'),
          ],
        },
      },
      {
        type: 'benefits',
        variant: 'steps',
        label: 'Chương trình hội thảo',
        sample: {
          heading: 'Chương trình hội thảo',
          items: [
            benefit('check', '9:00 · Đón khách', 'Nhận vé, tài liệu và chọn bàn trường muốn gặp.'),
            benefit('check', '9:30 · Chia sẻ chung', 'Học bổng và thủ tục visa năm [năm].'),
            benefit(
              'check',
              '10:30 · Gặp trường',
              'Hỏi riêng đại diện trường, có phiên dịch khi cần.',
            ),
          ],
        },
      },
      {
        type: 'lead_form',
        variant: 'stacked',
        label: 'Form nhận vé',
        sample: {
          heading: 'Đăng ký nhận vé tham dự',
          description: 'Vé miễn phí, gửi qua email kèm sơ đồ chỗ gửi xe.',
          showEmail: true,
          showMessage: true,
          submitLabel: 'Nhận vé',
          successTitle: 'Đã nhận đăng ký của bạn',
          successMessage: 'Vé tham dự sẽ được gửi tới email của bạn trước ngày hội thảo.',
        },
      },
      {
        type: 'faq',
        variant: 'accordion',
        label: 'Câu hỏi thường gặp',
        sample: {
          items: [
            faq(
              'Phụ huynh có đi cùng được không?',
              'Được. Mỗi vé dành cho một học sinh và [số] người đi cùng.',
            ),
            faq(
              'Tôi cần chuẩn bị gì?',
              'Bảng điểm gần đây và chứng chỉ tiếng Anh nếu có, để được tư vấn sát hơn.',
            ),
            faq(
              'Có học bổng không?',
              'Đại diện trường sẽ nói về học bổng năm [năm] và điều kiện của từng loại.',
            ),
          ],
        },
      },
      footer,
    ],
  },
  {
    id: 'can-ho-bang-gia',
    version: 3,
    updatedOn: MENU_UPDATED_ON,
    name: 'Nhận bảng giá căn hộ',
    description: 'Loại căn và giá từ, tiện ích, chính sách thanh toán và form nhận bảng giá.',
    details:
      'Cho dự án đang bán: các loại căn với diện tích và giá từ, tiện ích nội khu, câu hỏi về thanh toán và pháp lý, và form để khách nhận bảng giá chi tiết qua Zalo hoặc email.',
    goal: 'lead',
    industry: 'real_estate',
    style: 'calm',
    motion: 'luxe',
    themePresetId: 'indigo',
    designStyle: 'vietnam',
    sections: [
      navbarMenu(
        'menu',
        'Nhận bảng giá',
        'Thanh điều hướng · menu · nút nhận bảng giá',
        [to('Loại căn', 'benefits'), to('Tiện ích', 'benefits', 2), to('Pháp lý', 'faq')],
        { sticky: true },
      ),
      {
        type: 'hero',
        variant: 'split',
        label: 'Hero · loại căn và lời mời',
        sample: {
          eyebrow: '[Tên dự án] · [Quận]',
          heading: 'Căn hộ 1–3 phòng ngủ, thanh toán theo tiến độ',
          subheading:
            'Bảng giá từng căn, mặt bằng tầng và chính sách tháng [tháng] được gửi qua Zalo hoặc email trong giờ làm việc.',
          primaryCta: cta('Nhận bảng giá'),
          image: sampleImage('can-ho'),
        },
      },
      {
        type: 'benefits',
        variant: 'grid',
        label: 'Loại căn và giá từ',
        sample: {
          heading: 'Loại căn và giá từ',
          intro: 'Giá đã gồm VAT, chưa gồm phí bảo trì. Bảng giá chi tiết theo tầng và hướng.',
          items: [
            benefit(
              'star',
              '1 phòng ngủ · [diện tích] m²',
              'Giá từ [số tiền]. Hợp người độc thân và cặp đôi trẻ.',
            ),
            benefit(
              'heart',
              '2 phòng ngủ · [diện tích] m²',
              'Giá từ [số tiền]. Hai phòng ngủ, hai phòng tắm.',
            ),
            benefit(
              'smile',
              '3 phòng ngủ · [diện tích] m²',
              'Giá từ [số tiền]. Căn góc, ban công hai mặt.',
            ),
          ],
        },
      },
      {
        type: 'benefits',
        variant: 'alternate',
        label: 'Tiện ích và kết nối',
        sample: {
          heading: 'Sống ở [Tên dự án]',
          items: [
            benefit(
              'leaf',
              'Tiện ích nội khu',
              'Hồ bơi, phòng gym, sân chơi trẻ em và vườn trên mái.',
            ),
            benefit(
              'clock',
              'Kết nối',
              '[Số] phút tới trung tâm, gần trường học, siêu thị và bệnh viện.',
            ),
          ],
        },
      },
      {
        type: 'cta_band',
        variant: 'band',
        label: 'Dải kêu gọi · bảng giá chi tiết',
        sample: {
          heading: 'Xem bảng giá từng căn trước khi đến nhà mẫu',
          text: 'Chọn căn và hướng bạn thích, chuyên viên giữ lịch xem nhà mẫu cho bạn.',
          cta: cta('Nhận bảng giá chi tiết'),
        },
      },
      {
        type: 'faq',
        variant: 'accordion',
        label: 'Thanh toán và pháp lý',
        sample: {
          heading: 'Thanh toán và pháp lý',
          items: [
            faq(
              'Thanh toán như thế nào?',
              'Thanh toán theo [số] đợt theo tiến độ xây dựng. Ngân hàng [tên] hỗ trợ vay theo hồ sơ của bạn.',
            ),
            faq(
              'Khi nào nhận nhà?',
              'Bàn giao dự kiến [quý/năm], hoàn thiện theo danh mục vật liệu trong hợp đồng.',
            ),
            faq(
              'Pháp lý dự án thế nào?',
              'Dự án đã có [giấy phép xây dựng, giấy tờ đất]. Chuyên viên gửi bản sao khi bạn cần.',
            ),
          ],
        },
      },
      {
        type: 'lead_form',
        variant: 'stacked',
        label: 'Form nhận bảng giá',
        sample: {
          heading: 'Nhận bảng giá chi tiết',
          description:
            'Để lại số điện thoại hoặc email, chuyên viên gửi bảng giá và mặt bằng cho bạn.',
          showEmail: true,
          submitLabel: 'Nhận bảng giá',
          successTitle: 'Đã nhận yêu cầu của bạn',
          successMessage: 'Chuyên viên sẽ gửi bảng giá qua Zalo hoặc email trong giờ làm việc.',
        },
      },
      footer,
    ],
  },
  {
    id: 'tour-tet-tron-goi',
    version: 1,
    updatedOn: UPDATED_ON,
    name: 'Tour Tết trọn gói',
    description: 'Giá tour và hạn đặt, lịch trình theo ngày, giá đã gồm gì và form giữ chỗ.',
    details:
      'Cho công ty du lịch bán tour dịp lễ Tết: giá và hạn đặt chỗ ngay đầu trang, lịch trình từng ngày, những gì đã gồm trong giá, điều kiện hủy đổi và form giữ chỗ.',
    goal: 'promo',
    industry: 'travel',
    style: 'bold',
    motion: 'playful',
    themePresetId: 'sunset',
    designStyle: 'vietnam',
    sections: [
      navbar('Giữ chỗ', 'Thanh điều hướng · nút giữ chỗ'),
      {
        type: 'hero',
        variant: 'centered',
        label: 'Hero · giá tour và hạn đặt',
        sample: {
          eyebrow: 'Khởi hành [ngày] · Còn [số] chỗ',
          heading: 'Tour Đà Lạt 3 ngày 2 đêm dịp Tết, giá từ [số tiền]',
          subheading:
            'Xe đưa đón từ [thành phố], khách sạn trung tâm và hướng dẫn viên suốt chuyến. Đặt trước [ngày] để giữ giá này.',
          primaryCta: cta('Giữ chỗ tour Tết'),
        },
      },
      {
        type: 'benefits',
        variant: 'steps',
        label: 'Lịch trình theo ngày',
        sample: {
          heading: 'Lịch trình 3 ngày',
          items: [
            benefit(
              'check',
              'Ngày 1 · Đến Đà Lạt',
              'Khởi hành sáng sớm, nhận phòng buổi chiều, dạo chợ đêm.',
            ),
            benefit(
              'check',
              'Ngày 2 · Đồi chè và thác',
              'Tham quan đồi chè, thác nước và làng hoa.',
            ),
            benefit('check', 'Ngày 3 · Trở về', 'Mua đặc sản, ăn trưa và xe đưa về trong ngày.'),
          ],
        },
      },
      {
        type: 'benefits',
        variant: 'grid',
        label: 'Giá đã gồm',
        sample: {
          heading: 'Giá tour đã gồm',
          items: [
            benefit(
              'heart',
              'Xe và khách sạn',
              'Xe khứ hồi, 2 đêm khách sạn [số] sao, phòng 2 người.',
            ),
            benefit('smile', 'Ăn uống', '[Số] bữa chính và bữa sáng tại khách sạn.'),
            benefit('shield', 'Hướng dẫn viên', 'Đi cùng đoàn suốt chuyến, kèm bảo hiểm du lịch.'),
          ],
        },
      },
      {
        type: 'cta_band',
        variant: 'band',
        label: 'Dải kêu gọi · giữ giá',
        sample: {
          heading: 'Đặt trước [ngày] để giữ giá Tết',
          text: 'Đặt cọc [số tiền] mỗi khách, phần còn lại thanh toán trước ngày khởi hành [số] ngày.',
          cta: cta('Giữ chỗ ngay'),
        },
      },
      {
        type: 'faq',
        variant: 'accordion',
        label: 'Điều kiện hủy đổi',
        sample: {
          heading: 'Điều kiện hủy đổi',
          items: [
            faq(
              'Tôi có đổi ngày được không?',
              'Được, nếu báo trước [số] ngày và chuyến khác còn chỗ. Phí đổi [số tiền] mỗi khách.',
            ),
            faq(
              'Hủy tour thì sao?',
              'Hủy trước [số] ngày được hoàn [tỷ lệ] tiền cọc. Hủy sát ngày khởi hành không hoàn cọc.',
            ),
            faq(
              'Trẻ em tính giá thế nào?',
              'Trẻ dưới [số] tuổi tính [tỷ lệ] giá tour, ngủ chung giường với bố mẹ.',
            ),
          ],
        },
      },
      {
        type: 'lead_form',
        variant: 'stacked',
        label: 'Form giữ chỗ',
        sample: {
          heading: 'Giữ chỗ tour Tết',
          description:
            'Để lại tên, số điện thoại và số khách, chúng tôi gọi lại hướng dẫn đặt cọc.',
          showMessage: true,
          submitLabel: 'Giữ chỗ',
          successTitle: 'Đã nhận yêu cầu giữ chỗ',
          successMessage: 'Chúng tôi sẽ gọi lại để xác nhận số chỗ và hướng dẫn đặt cọc.',
        },
      },
      footer,
    ],
  },
  // Wave B, milestone 1 (ADR-038): two templates per design style, each drawn with its own theme.
  {
    id: 'nha-hang-nhat-omakase',
    version: 2,
    updatedOn: MENU_UPDATED_ON,
    name: 'Nhà hàng Nhật · đặt chỗ omakase',
    description: 'Tiêu đề chữ lớn, một bữa omakase diễn ra thế nào, điều nên biết và form đặt chỗ.',
    details:
      'Cho nhà hàng Nhật phục vụ theo quầy hay theo suất: một câu mở đầu cỡ lớn, các phần của bữa ăn theo mùa, điều khách nên biết trước khi đến, câu chuyện của thực khách và form đặt chỗ theo lượt.',
    goal: 'lead',
    industry: 'food_beverage',
    style: 'minimal',
    motion: 'lively',
    themePresetId: 'washi',
    designStyle: 'japan',
    sections: [
      navbarMenu(
        'centered',
        'Đặt chỗ',
        'Thanh điều hướng · logo giữa · nút đặt chỗ',
        [
          to('Thực đơn', 'benefits'),
          to('Lưu ý', 'benefits', 2),
          to('Thực khách', 'testimonials'),
          to('Hỏi đáp', 'faq'),
        ],
        { sticky: true, mobileMenu: 'burger' },
      ),
      {
        type: 'hero',
        variant: 'statement',
        label: 'Hero chữ lớn · lời mời đến quầy',
        sample: {
          eyebrow: 'Omakase · [số] chỗ ngồi mỗi lượt',
          heading: 'Mười hai món theo mùa, đầu bếp phục vụ từng vị khách tại quầy',
          subheading:
            'Thực đơn đổi theo cá về trong tuần. Mỗi tối hai lượt, [giờ] và [giờ], tại [địa chỉ].',
          primaryCta: cta('Đặt chỗ ngồi'),
        },
      },
      {
        type: 'benefits',
        variant: 'steps',
        label: 'Một bữa omakase',
        sample: {
          heading: 'Một bữa omakase diễn ra thế nào',
          items: [
            benefit('check', 'Khai vị', 'Món nguội theo mùa và súp miso nấu với nước dùng dashi.'),
            benefit(
              'check',
              'Sashimi và nigiri',
              'Đầu bếp cắt và nắm từng miếng trước mặt bạn, theo thứ tự từ vị nhẹ tới đậm.',
            ),
            benefit('check', 'Món nóng và tráng miệng', 'Món nướng, mì hoặc cơm, rồi tráng miệng.'),
          ],
        },
      },
      {
        type: 'benefits',
        variant: 'grid',
        label: 'Điều nên biết trước khi đến',
        sample: {
          heading: 'Điều nên biết trước khi đến',
          items: [
            benefit('clock', 'Đặt trước [số] ngày', 'Mỗi lượt có [số] chỗ, giữ bàn 15 phút.'),
            benefit(
              'leaf',
              'Báo trước món bạn không dùng',
              'Dị ứng hay không ăn đồ sống, đầu bếp đổi món cho bạn.',
            ),
            benefit('heart', 'Giá [giá] một suất', 'Chưa gồm đồ uống. Có trà và sake theo món.'),
          ],
        },
      },
      {
        type: 'testimonials',
        variant: 'story',
        label: 'Câu chuyện của thực khách',
        sample: {
          heading: 'Thực khách kể lại',
          items: [
            realTestimonial('một thực khách đến lần đầu', 'Thực khách lượt [giờ]'),
            realTestimonial('một thực khách quen', 'Thực khách từ năm [năm]'),
          ],
        },
      },
      {
        type: 'faq',
        variant: 'accordion',
        label: 'Câu hỏi thường gặp',
        sample: {
          items: [
            faq(
              'Có suất cho người không ăn đồ sống không?',
              'Có. Báo khi đặt chỗ, đầu bếp thay sashimi bằng món nướng và món hấp.',
            ),
            faq(
              'Đổi hoặc hủy chỗ thế nào?',
              'Báo trước [số] giờ để đổi lượt. Hủy sát giờ, nhà hàng giữ tiền cọc [số tiền].',
            ),
            faq(
              'Có nhận nhóm đông không?',
              'Quầy nhận tối đa [số] khách một nhóm. Nhóm lớn hơn, gọi để đặt cả lượt.',
            ),
          ],
        },
      },
      {
        type: 'lead_form',
        variant: 'stacked',
        label: 'Form đặt chỗ',
        sample: {
          heading: 'Đặt chỗ ngồi tại quầy',
          description:
            'Để lại tên, số điện thoại, ngày, lượt và số khách. Nhà hàng gọi lại xác nhận trong ngày.',
          showMessage: true,
          submitLabel: 'Đặt chỗ',
          successTitle: 'Đã nhận yêu cầu đặt chỗ',
          successMessage: 'Nhà hàng sẽ gọi lại để xác nhận lượt và tiền cọc.',
        },
      },
      footer,
    ],
  },
  {
    id: 'homestay-kieu-nhat',
    version: 3,
    updatedOn: MENU_UPDATED_ON,
    name: 'Homestay kiểu Nhật · đặt phòng',
    description: 'Phòng tatami, một ngày ở homestay, số liệu có nguồn và form đặt phòng.',
    details:
      'Cho homestay hay nhà nghỉ theo phong cách Nhật: các loại phòng, một ngày ở đó diễn ra thế nào, vài con số có nguồn, câu chuyện của khách và form đặt phòng theo ngày.',
    goal: 'lead',
    industry: 'travel',
    style: 'calm',
    motion: 'smooth',
    themePresetId: 'washi',
    designStyle: 'japan',
    sections: [
      navbarMenu(
        'centered',
        'Đặt phòng',
        'Thanh điều hướng · logo giữa · nút đặt phòng',
        [
          to('Phòng', 'benefits'),
          to('Một ngày', 'benefits', 2),
          to('Câu chuyện', 'testimonials'),
          to('Hỏi đáp', 'faq'),
        ],
        { sticky: true, mobileMenu: 'burger' },
      ),
      {
        type: 'hero',
        variant: 'split',
        label: 'Hero · phòng và vị trí',
        sample: {
          eyebrow: '[Số] phòng · cách [địa điểm] [số] phút đi bộ',
          heading: 'Phòng chiếu tatami, bồn tắm gỗ và bữa sáng kiểu Nhật',
          subheading:
            'Một căn nhà gỗ yên tĩnh ở [khu vực], hợp cho cặp đôi và gia đình nhỏ. Nhận phòng từ [giờ], trả phòng trước [giờ].',
          primaryCta: cta('Đặt phòng'),
          image: sampleImage('homestay-nhat'),
        },
      },
      {
        type: 'benefits',
        variant: 'grid',
        label: 'Các loại phòng',
        sample: {
          heading: 'Chọn phòng',
          items: [
            benefit(
              'leaf',
              'Phòng đôi nhìn ra vườn',
              'Từ [giá] một đêm, gồm bữa sáng cho 2 người.',
            ),
            benefit(
              'heart',
              'Phòng gia đình',
              'Từ [giá] một đêm, ngủ được 4 người trên nệm futon.',
            ),
            benefit('star', 'Phòng có bồn tắm gỗ', 'Từ [giá] một đêm, bồn tắm riêng trong phòng.'),
          ],
        },
      },
      {
        type: 'benefits',
        variant: 'steps',
        label: 'Một ngày ở homestay',
        sample: {
          heading: 'Một ngày ở [Tên homestay]',
          items: [
            benefit('check', 'Buổi sáng', 'Bữa sáng với cơm, cá nướng và súp miso dọn tại phòng.'),
            benefit('check', 'Buổi chiều', 'Mượn xe đạp đi quanh [khu vực], hoặc đọc sách ở hiên.'),
            benefit('check', 'Buổi tối', 'Tắm bồn gỗ và trà nóng trước giờ nghỉ.'),
          ],
        },
      },
      {
        type: 'stats',
        variant: 'big',
        label: 'Số liệu cỡ lớn · có nguồn',
        sample: {
          heading: 'Vài con số của chúng tôi',
          items: [
            sourced('lượt khách năm [năm]', 'Theo sổ đặt phòng của homestay'),
            sourced('phút đi bộ ra [địa điểm]', 'Đo theo đường đi bộ ngắn nhất'),
          ],
        },
      },
      {
        type: 'testimonials',
        variant: 'story',
        label: 'Câu chuyện của khách',
        sample: {
          heading: 'Khách kể lại',
          items: [
            realTestimonial('một cặp đôi đã ở', 'Ở [số] đêm, tháng [tháng]'),
            realTestimonial('một gia đình đã ở', 'Gia đình [số] người'),
          ],
        },
      },
      {
        type: 'faq',
        variant: 'accordion',
        label: 'Câu hỏi thường gặp',
        sample: {
          items: [
            faq('Có chỗ đậu xe không?', 'Có chỗ cho [số] xe máy và [số] ô tô, báo trước khi đến.'),
            faq(
              'Trẻ em có ở được không?',
              'Được. Trẻ dưới [số] tuổi ngủ chung với bố mẹ không tính phí.',
            ),
            faq(
              'Hủy phòng thế nào?',
              'Hủy trước [số] ngày được hoàn cọc. Hủy sát ngày nhận phòng, homestay giữ tiền cọc.',
            ),
          ],
        },
      },
      {
        type: 'lead_form',
        variant: 'stacked',
        label: 'Form đặt phòng',
        sample: {
          heading: 'Đặt phòng',
          description:
            'Để lại tên, số điện thoại, ngày đến, số đêm và số khách. Homestay gọi lại báo phòng trống.',
          showMessage: true,
          submitLabel: 'Gửi yêu cầu đặt phòng',
          successTitle: 'Đã nhận yêu cầu đặt phòng',
          successMessage: 'Homestay sẽ gọi lại báo phòng trống và hướng dẫn đặt cọc.',
        },
      },
      footer,
    ],
  },
  {
    id: 'cham-soc-da-kieu-han',
    version: 1,
    updatedOn: UPDATED_ON,
    name: 'Chăm sóc da kiểu Hàn · ưu đãi khách mới',
    description: 'Thanh ưu đãi, "Da bạn đang gặp…?", liệu trình từng bước, form đặt lịch soi da.',
    details:
      'Cho spa chăm sóc da: một dòng ưu đãi trên đầu trang, những điều da khách đang gặp, một buổi chăm sóc gồm những bước nào, cảm nhận khách, câu hỏi về da nhạy cảm và form đặt lịch soi da. Chân trang có thông tin pháp lý.',
    goal: 'promo',
    industry: 'spa_beauty',
    style: 'calm',
    motion: 'luxe',
    themePresetId: 'blush',
    designStyle: 'korea',
    sections: [
      navbarOffer(
        'Đặt lịch',
        'Thanh ưu đãi · nút đặt lịch',
        'Khách mới giảm [số]% buổi đầu · đến hết [ngày]',
      ),
      {
        type: 'hero',
        variant: 'centered',
        label: 'Hero · liệu trình và ưu đãi',
        sample: {
          eyebrow: 'Liệu trình [số] bước · khoảng [số] phút',
          heading: 'Làm sạch, cấp ẩm và dưỡng da theo đúng loại da của bạn',
          subheading:
            'Chuyên viên soi da trước buổi đầu, chọn liệu trình hợp với da bạn và báo giá trước khi làm.',
          primaryCta: cta('Đặt lịch soi da'),
        },
      },
      {
        type: 'benefits',
        variant: 'problems',
        label: 'Bạn đang gặp…? · nỗi lo về da',
        sample: {
          heading: 'Da bạn đang gặp những điều này?',
          items: [
            benefit(
              'check',
              'Da khô, bong tróc trong phòng máy lạnh',
              'Kem dưỡng thấm nhanh rồi lại khô sau vài giờ.',
            ),
            benefit('check', 'Vùng chữ T đổ dầu, lỗ chân lông rõ', 'Lớp nền trôi trước giờ trưa.'),
            benefit(
              'check',
              'Da xỉn màu sau nhiều tuần thiếu ngủ',
              'Trang điểm nhiều hơn mà da vẫn mệt.',
            ),
          ],
        },
      },
      {
        type: 'benefits',
        variant: 'steps',
        label: 'Một buổi chăm sóc da',
        sample: {
          heading: 'Một buổi chăm sóc da',
          items: [
            benefit(
              'check',
              'Soi da và tư vấn',
              'Chuyên viên xem loại da và hỏi sản phẩm bạn đang dùng.',
            ),
            benefit('check', 'Làm sạch sâu', 'Tẩy trang, rửa mặt và làm sạch lỗ chân lông.'),
            benefit(
              'check',
              'Mặt nạ và massage',
              'Mặt nạ cấp ẩm, massage mặt và cổ khoảng [số] phút.',
            ),
            benefit(
              'check',
              'Dưỡng da tại nhà',
              'Bạn nhận lịch chăm sóc tại nhà ghi theo loại da.',
            ),
          ],
        },
      },
      {
        type: 'testimonials',
        variant: 'cards',
        label: 'Cảm nhận khách hàng',
        sample: {
          heading: 'Khách hàng nói gì',
          items: [
            realTestimonial('một khách da khô', 'Khách liệu trình cấp ẩm'),
            realTestimonial('một khách da dầu', 'Khách liệu trình làm sạch'),
            realTestimonial('một khách quen', 'Khách từ năm [năm]'),
          ],
        },
      },
      {
        type: 'faq',
        variant: 'accordion',
        label: 'Câu hỏi thường gặp',
        sample: {
          items: [
            faq(
              'Da nhạy cảm có làm được không?',
              'Chuyên viên hỏi tiền sử dị ứng và thử sản phẩm trên vùng da nhỏ trước. Da đang viêm hay đang điều trị thì nên hỏi bác sĩ da liễu trước.',
            ),
            faq(
              'Bao lâu nên làm một lần?',
              'Thường [số] tuần một lần, tùy loại da và mùa trong năm.',
            ),
            faq(
              'Ưu đãi khách mới áp dụng thế nào?',
              'Giảm [số]% cho buổi đầu tiên của khách chưa từng đến, đặt lịch trước [ngày].',
            ),
          ],
        },
      },
      {
        type: 'lead_form',
        variant: 'stacked',
        label: 'Form đặt lịch soi da',
        sample: {
          heading: 'Đặt lịch soi da',
          description: 'Để lại tên và số điện thoại, spa gọi lại hẹn giờ trong ngày làm việc.',
          submitLabel: 'Đặt lịch',
          successTitle: 'Đã nhận lịch hẹn của bạn',
          successMessage: 'Spa sẽ gọi lại để xác nhận giờ hẹn.',
        },
      },
      legalFooter('Chân trang · địa chỉ và thông tin pháp lý', false),
    ],
  },
  {
    id: 'lop-tieng-han-khai-giang',
    version: 2,
    updatedOn: SAMPLE_IMAGES_ON,
    name: 'Lớp tiếng Hàn khai giảng',
    description: 'Thanh khai giảng, ô bento về lớp học, số cỡ lớn có nguồn và form giữ chỗ.',
    details:
      'Cho trung tâm ngoại ngữ mở lớp mới: ngày khai giảng trên thanh đầu trang, lớp học có gì trong các ô bento, vài con số có nguồn, câu chuyện học viên và form giữ chỗ.',
    goal: 'event',
    industry: 'education',
    style: 'bold',
    motion: 'lively',
    themePresetId: 'blush',
    designStyle: 'korea',
    sections: [
      navbarOffer('Giữ chỗ', 'Thanh khai giảng · nút giữ chỗ', 'Khai giảng [ngày] · còn [số] chỗ'),
      {
        type: 'hero',
        variant: 'split',
        label: 'Hero · lớp và lịch học',
        sample: {
          eyebrow: 'Sơ cấp 1 · [số] buổi · [số] học viên mỗi lớp',
          heading: 'Học tiếng Hàn từ bảng chữ cái tới hội thoại hằng ngày',
          subheading:
            'Lớp tối thứ [thứ] và thứ [thứ], cô [Họ tên] dạy cùng trợ giảng người Hàn. Học thử buổi đầu trước khi đóng học phí.',
          primaryCta: cta('Giữ chỗ lớp mới'),
          image: sampleImage('lop-hoc'),
        },
      },
      {
        type: 'benefits',
        variant: 'bento',
        label: 'Ô bento · lớp học có gì',
        sample: {
          heading: 'Lớp học có gì',
          items: [
            benefit('smile', 'Lớp [số] học viên', 'Ai cũng được nói trong mỗi buổi học.'),
            benefit('star', 'Giáo trình [tên]', 'Kèm sách bài tập và file nghe.'),
            benefit('heart', 'Luyện nói với người Hàn', 'Mỗi tuần một buổi hội thoại.'),
            benefit('clock', 'Học bù khi vắng', 'Xem lại bài giảng và học bù ở lớp khác.'),
          ],
        },
      },
      {
        type: 'stats',
        variant: 'big',
        label: 'Số liệu cỡ lớn · có nguồn',
        sample: {
          heading: 'Trung tâm qua những con số',
          items: [
            sourced('học viên đã học tại trung tâm', 'Theo danh sách học viên từ năm [năm]'),
            sourced('khóa đã khai giảng', 'Theo lịch khai giảng của trung tâm'),
            sourced('học viên mỗi lớp', 'Sĩ số tối đa của lớp sơ cấp'),
          ],
        },
      },
      {
        type: 'testimonials',
        variant: 'story',
        label: 'Câu chuyện học viên',
        sample: {
          heading: 'Học viên kể lại',
          items: [
            realTestimonial('một học viên khóa trước', 'Học viên sơ cấp, khóa [số]'),
            realTestimonial('một học viên đi làm', 'Học viên lớp tối'),
          ],
        },
      },
      {
        type: 'faq',
        variant: 'accordion',
        label: 'Câu hỏi thường gặp',
        sample: {
          items: [
            faq(
              'Chưa biết gì về tiếng Hàn có học được không?',
              'Được. Lớp sơ cấp 1 bắt đầu từ bảng chữ cái và cách phát âm.',
            ),
            faq('Học phí đóng thế nào?', '[Số tiền] cho cả khóa, đóng một lần hoặc chia [số] đợt.'),
            faq(
              'Vắng buổi thì sao?',
              'Bạn xem lại bài giảng và học bù ở lớp cùng trình độ trong tuần.',
            ),
          ],
        },
      },
      {
        type: 'lead_form',
        variant: 'stacked',
        label: 'Form giữ chỗ',
        sample: {
          heading: 'Giữ chỗ lớp khai giảng [ngày]',
          description:
            'Để lại tên và số điện thoại, trung tâm gọi lại xếp lớp và hẹn buổi học thử.',
          showEmail: true,
          submitLabel: 'Giữ chỗ',
          successTitle: 'Đã nhận đăng ký giữ chỗ',
          successMessage: 'Trung tâm sẽ gọi lại để xếp lớp và hẹn buổi học thử.',
        },
      },
      footer,
    ],
  },
  {
    id: 'tiem-dimsum-khai-truong',
    version: 1,
    updatedOn: UPDATED_ON,
    name: 'Tiệm dimsum khai trương',
    description:
      'Thanh ưu đãi khai trương, món nên gọi, dải đặt bàn nhóm và thanh Gọi/Zalo dính đáy.',
    details:
      'Cho nhà hàng, tiệm ăn mới mở: ưu đãi tuần khai trương trên đầu trang, những món nên gọi, dải đặt bàn cho nhóm, câu hỏi về chỗ đậu xe và giao hàng, và nút Gọi, Zalo luôn ở đáy màn hình điện thoại.',
    goal: 'promo',
    industry: 'food_beverage',
    style: 'bold',
    motion: 'lively',
    themePresetId: 'lucky_red',
    designStyle: 'china',
    sections: [
      navbarOffer(
        'Đặt bàn',
        'Thanh ưu đãi khai trương · nút đặt bàn',
        'Tuần khai trương [ngày]–[ngày]: tặng [món] cho mỗi bàn',
      ),
      {
        type: 'hero',
        variant: 'centered',
        label: 'Hero · khai trương',
        sample: {
          eyebrow: 'Khai trương [ngày] · [địa chỉ]',
          heading: 'Dimsum hấp mỗi sáng, trà nóng rót tận bàn',
          subheading:
            'Hơn [số] món dimsum, mì và cháo, mở cửa từ [giờ] sáng. Tuần đầu, mỗi bàn được tặng [món].',
          primaryCta: cta('Đặt bàn'),
        },
      },
      {
        type: 'benefits',
        variant: 'grid',
        label: 'Món nên gọi',
        sample: {
          heading: 'Món nên gọi',
          items: [
            benefit('star', 'Há cảo tôm', '[Giá] một xửng 4 viên, hấp khi bạn gọi.'),
            benefit('heart', 'Xíu mại', '[Giá] một xửng, nhân thịt và tôm.'),
            benefit('smile', 'Bánh bao kim sa', '[Giá] một xửng 3 cái, nhân trứng muối.'),
          ],
        },
      },
      {
        type: 'cta_band',
        variant: 'band',
        label: 'Dải kêu gọi · đặt bàn nhóm',
        sample: {
          heading: 'Đặt bàn cho nhóm từ [số] người',
          text: 'Bàn tròn [số] chỗ và phòng riêng cho tiệc gia đình, đặt trước [số] ngày.',
          cta: cta('Đặt bàn nhóm'),
        },
      },
      {
        type: 'faq',
        variant: 'accordion',
        label: 'Câu hỏi thường gặp',
        sample: {
          items: [
            faq(
              'Ưu đãi khai trương áp dụng thế nào?',
              'Từ [ngày] đến [ngày], mỗi bàn được tặng một phần [món], không cần đặt trước.',
            ),
            faq('Có chỗ đậu xe không?', 'Có chỗ đậu xe máy trước tiệm. Ô tô đậu ở [địa điểm].'),
            faq('Có giao tận nơi không?', 'Có, trong bán kính [số] km, gọi hoặc nhắn Zalo để đặt.'),
          ],
        },
      },
      {
        type: 'quick_contact',
        variant: 'sticky_bar',
        label: 'Thanh Gọi / Zalo dính đáy',
        sample: {
          heading: 'Đặt bàn hoặc hỏi món',
          text: 'Gọi hoặc nhắn Zalo, tiệm trả lời từ [giờ] đến [giờ] mỗi ngày.',
          call: { label: 'Gọi đặt bàn', link: { kind: 'phone', phone: '' } },
          zalo: { label: 'Nhắn Zalo', link: { kind: 'zalo', phone: '' } },
        },
      },
      footer,
    ],
  },
  {
    id: 'phong-kham-dong-y',
    version: 3,
    updatedOn: MENU_UPDATED_ON,
    name: 'Phòng khám Đông y',
    description:
      'Những điều bệnh nhân đang gặp, một lần khám, số liệu có nguồn và thông tin pháp lý.',
    details:
      'Trang giới thiệu cho phòng khám y học cổ truyền: những điều bệnh nhân hay gặp, một lần khám gồm những gì, vài con số có nguồn, câu chuyện bệnh nhân, nút Gọi, Zalo dính đáy màn hình và chân trang có giấy phép, người chịu trách nhiệm chuyên môn.',
    goal: 'about',
    industry: 'dental_health',
    style: 'calm',
    motion: 'subtle',
    themePresetId: 'lucky_red',
    designStyle: 'china',
    sections: [
      navbarMenu(
        'info_strip',
        'Đặt lịch khám',
        'Thanh điều hướng · dải hotline · nút đặt lịch',
        [
          to('Bệnh thường gặp', 'benefits'),
          to('Một lần khám', 'benefits', 2),
          to('Câu chuyện', 'testimonials'),
          to('Hỏi đáp', 'faq'),
        ],
        { hotline: '[Số hotline]', hours: '8:00–20:00 mỗi ngày', address: '[Địa chỉ ngắn]' },
      ),
      {
        type: 'hero',
        variant: 'split',
        label: 'Hero · lời giới thiệu',
        sample: {
          eyebrow: 'Phòng khám y học cổ truyền · [Quận]',
          heading: 'Khám bằng y học cổ truyền, châm cứu và xoa bóp bấm huyệt',
          subheading:
            'Lương y [Họ tên] khám trực tiếp, giải thích tình trạng và hướng điều trị trước khi kê thuốc.',
          primaryCta: cta('Đặt lịch khám'),
          image: sampleImage('dong-y'),
        },
      },
      {
        type: 'benefits',
        variant: 'problems',
        label: 'Bạn đang gặp…? · điều bệnh nhân hay gặp',
        sample: {
          heading: 'Bạn đang gặp những điều này?',
          items: [
            benefit(
              'check',
              'Mỏi vai gáy khi ngồi làm việc lâu',
              'Cổ cứng và đau lan xuống vai vào cuối ngày.',
            ),
            benefit('check', 'Khó ngủ, ngủ không sâu giấc', 'Thức giấc giữa đêm và mệt khi dậy.'),
            benefit(
              'check',
              'Đau lưng khi trở trời',
              'Đau âm ỉ vùng thắt lưng, cúi người thấy khó.',
            ),
          ],
        },
      },
      {
        type: 'benefits',
        variant: 'steps',
        label: 'Một lần khám',
        sample: {
          heading: 'Một lần khám gồm những gì',
          items: [
            benefit(
              'check',
              'Bắt mạch và hỏi bệnh',
              'Lương y hỏi triệu chứng, thói quen và thuốc đang dùng.',
            ),
            benefit(
              'check',
              'Hướng điều trị và chi phí',
              'Bạn biết trước số buổi và chi phí dự kiến.',
            ),
            benefit(
              'check',
              'Châm cứu, xoa bóp hoặc thuốc',
              'Điều trị tại phòng khám hoặc mang thuốc về sắc.',
            ),
            benefit('check', 'Hẹn tái khám', 'Phòng khám nhắn nhắc lịch tái khám qua Zalo.'),
          ],
        },
      },
      {
        type: 'stats',
        variant: 'big',
        label: 'Số liệu cỡ lớn · có nguồn',
        sample: {
          heading: 'Phòng khám qua những con số',
          items: [
            sourced('năm lương y [Họ tên] hành nghề', 'Theo chứng chỉ hành nghề số [số]'),
            sourced('lượt khám năm [năm]', 'Theo sổ khám bệnh của phòng khám'),
          ],
        },
      },
      {
        type: 'testimonials',
        variant: 'story',
        label: 'Câu chuyện bệnh nhân',
        sample: {
          heading: 'Bệnh nhân kể lại',
          items: [
            realTestimonial('một bệnh nhân châm cứu', 'Bệnh nhân điều trị [số] buổi'),
            realTestimonial('một bệnh nhân lâu năm', 'Bệnh nhân từ năm [năm]'),
          ],
        },
      },
      {
        type: 'faq',
        variant: 'accordion',
        label: 'Câu hỏi thường gặp',
        sample: {
          items: [
            faq(
              'Châm cứu có đau không?',
              'Phần lớn người bệnh thấy hơi tê hoặc nặng ở chỗ châm. Lương y điều chỉnh ngay khi bạn thấy khó chịu.',
            ),
            faq(
              'Cần mang theo gì khi đi khám?',
              'Kết quả khám, phim chụp và thuốc đang dùng, để lương y xem trước khi kê đơn.',
            ),
            faq(
              'Phòng khám có nhận bảo hiểm y tế không?',
              '[Có hoặc không] nhận bảo hiểm y tế. Chi phí mỗi lần điều trị được báo trước.',
            ),
          ],
        },
      },
      {
        type: 'quick_contact',
        variant: 'sticky_bar',
        label: 'Thanh Gọi / Zalo dính đáy',
        sample: {
          heading: 'Đặt lịch khám',
          text: 'Gọi hoặc nhắn Zalo để chọn giờ khám, phòng khám trả lời trong giờ làm việc.',
          call: { label: 'Gọi đặt lịch', link: { kind: 'phone', phone: '' } },
          zalo: { label: 'Nhắn Zalo', link: { kind: 'zalo', phone: '' } },
        },
      },
      legalFooter('Chân trang · giấy phép và người chịu trách nhiệm', true),
    ],
  },
  {
    id: 'noi-that-go-bac-au',
    version: 2,
    updatedOn: MENU_UPDATED_ON,
    name: 'Nội thất gỗ đóng theo đơn',
    description: 'Tiêu đề chữ lớn, bộ sưu tập dạng bento, các bước đặt đóng và form nhận báo giá.',
    details:
      'Cho xưởng hay cửa hàng nội thất gỗ: một câu mở đầu cỡ lớn, các món trong bộ sưu tập, đặt một món đồ gồm những bước nào, câu chuyện khách hàng, câu hỏi về gỗ và bảo hành, và form nhận báo giá.',
    goal: 'product',
    industry: 'interior_construction',
    style: 'minimal',
    motion: 'smooth',
    themePresetId: 'nordic',
    designStyle: 'nordic',
    sections: [
      navbarMenu(
        'centered',
        'Nhận báo giá',
        'Thanh điều hướng · logo giữa · nút nhận báo giá',
        [
          to('Bộ sưu tập', 'benefits'),
          to('Đặt hàng', 'benefits', 2),
          to('Khách hàng', 'testimonials'),
          to('Hỏi đáp', 'faq'),
        ],
        { sticky: true, mobileMenu: 'burger' },
      ),
      {
        type: 'hero',
        variant: 'statement',
        label: 'Hero chữ lớn · xưởng gỗ',
        sample: {
          eyebrow: 'Gỗ sồi và tần bì · đóng tại xưởng [địa điểm]',
          heading: 'Bàn, ghế và kệ gỗ đóng theo kích thước nhà bạn',
          subheading:
            'Mỗi món làm theo đơn trong khoảng [số] tuần, giao và lắp tận nơi tại [khu vực].',
          primaryCta: cta('Nhận báo giá'),
        },
      },
      {
        type: 'benefits',
        variant: 'bento',
        label: 'Ô bento · bộ sưu tập',
        sample: {
          heading: 'Bộ sưu tập',
          items: [
            benefit('star', 'Bàn ăn [tên mẫu]', 'Từ [giá], dài 1,4 đến 2,2 m, cho 4 đến 8 người.'),
            benefit('leaf', 'Ghế [tên mẫu]', 'Từ [giá], lưng cong ôm người.'),
            benefit('heart', 'Kệ sách [tên mẫu]', 'Từ [giá], ghép thêm tầng khi cần.'),
            benefit('smile', 'Giường [tên mẫu]', 'Từ [giá], khung gỗ không cần dát giường.'),
            benefit('sparkles', 'Tủ đầu giường', 'Từ [giá], một ngăn kéo và một hộc mở.'),
          ],
        },
      },
      {
        type: 'benefits',
        variant: 'steps',
        label: 'Đặt một món đồ',
        sample: {
          heading: 'Đặt một món đồ',
          items: [
            benefit(
              'check',
              'Chọn mẫu và kích thước',
              'Gửi kích thước chỗ đặt, xưởng gợi ý mẫu vừa.',
            ),
            benefit('check', 'Duyệt bản vẽ và giá', 'Bạn nhận bản vẽ, màu gỗ mẫu và báo giá.'),
            benefit('check', 'Xưởng đóng', 'Khoảng [số] tuần, xưởng gửi ảnh khi làm xong.'),
            benefit('check', 'Giao và lắp', 'Giao và lắp tận nơi, thanh toán phần còn lại.'),
          ],
        },
      },
      {
        type: 'testimonials',
        variant: 'story',
        label: 'Câu chuyện khách hàng',
        sample: {
          heading: 'Khách hàng kể lại',
          items: [
            realTestimonial('một khách đặt bàn ăn', 'Khách đặt bàn ăn [tên mẫu]'),
            realTestimonial('một khách đặt kệ sách', 'Khách đặt kệ sách'),
          ],
        },
      },
      {
        type: 'faq',
        variant: 'accordion',
        label: 'Câu hỏi thường gặp',
        sample: {
          items: [
            faq(
              'Gỗ có bị cong vênh không?',
              'Gỗ được sấy tới độ ẩm khoảng [số]% trước khi đóng. Đặt xa nguồn nóng và lau bằng khăn ẩm để gỗ ổn định.',
            ),
            faq(
              'Bảo hành bao lâu?',
              '[Số] tháng cho mối ghép và phụ kiện, ghi trên phiếu giao hàng.',
            ),
            faq(
              'Có đóng theo mẫu riêng không?',
              'Có. Gửi ảnh và kích thước, xưởng báo có làm được không và giá dự kiến.',
            ),
          ],
        },
      },
      {
        type: 'lead_form',
        variant: 'stacked',
        label: 'Form nhận báo giá',
        sample: {
          heading: 'Nhận báo giá',
          description:
            'Để lại tên, số điện thoại và món bạn cần, xưởng gọi lại báo giá trong [số] ngày.',
          showMessage: true,
          submitLabel: 'Nhận báo giá',
          successTitle: 'Đã nhận yêu cầu báo giá',
          successMessage: 'Xưởng sẽ gọi lại hỏi kích thước và gửi báo giá cho bạn.',
        },
      },
      footer,
    ],
  },
  {
    id: 'studio-yoga-lop-thu',
    version: 3,
    updatedOn: MENU_UPDATED_ON,
    name: 'Studio yoga · lớp thử',
    description:
      'Các lớp và giờ tập, số cỡ lớn có nguồn, câu chuyện học viên và form đăng ký lớp thử.',
    details:
      'Cho studio yoga hay pilates: các lớp và giờ tập, vài con số có nguồn, câu chuyện học viên, câu hỏi cho người mới và form đăng ký lớp thử.',
    goal: 'lead',
    industry: 'fitness',
    style: 'calm',
    motion: 'lively',
    themePresetId: 'nordic',
    designStyle: 'nordic',
    sections: [
      navbarMenu(
        'centered',
        'Đăng ký lớp thử',
        'Thanh điều hướng · logo giữa · nút lớp thử',
        [to('Các lớp', 'benefits'), to('Học viên', 'testimonials'), to('Hỏi đáp', 'faq')],
        { sticky: true, mobileMenu: 'burger' },
      ),
      {
        type: 'hero',
        variant: 'split',
        label: 'Hero · lớp nhỏ và lớp thử',
        sample: {
          eyebrow: 'Lớp [số] người · [Quận]',
          heading: 'Yoga sáng và tối, lớp nhỏ để giáo viên chỉnh từng tư thế',
          subheading:
            'Buổi thử đầu tiên không mất phí. Thảm, gạch và dây tập có sẵn tại studio, bạn chỉ cần mang nước.',
          primaryCta: cta('Đăng ký lớp thử'),
          image: sampleImage('phong-yoga'),
        },
      },
      {
        type: 'benefits',
        variant: 'grid',
        label: 'Các lớp',
        sample: {
          heading: 'Các lớp trong tuần',
          items: [
            benefit('leaf', 'Hatha cơ bản', 'Sáng thứ [thứ] và thứ [thứ], [giờ]. Hợp người mới.'),
            benefit(
              'heart',
              'Vinyasa',
              'Tối thứ [thứ] và thứ [thứ], [giờ]. Chuỗi động tác liền mạch.',
            ),
            benefit(
              'clock',
              'Yoga phục hồi',
              'Chủ nhật, [giờ]. Kéo giãn chậm sau một tuần làm việc.',
            ),
          ],
        },
      },
      {
        type: 'stats',
        variant: 'big',
        label: 'Số liệu cỡ lớn · có nguồn',
        sample: {
          heading: 'Studio qua những con số',
          items: [
            sourced('lớp mỗi tuần', 'Theo lịch lớp tháng [tháng]'),
            sourced('học viên tối đa mỗi lớp', 'Theo số thảm của phòng tập'),
            sourced('năm giảng dạy của [Họ tên]', 'Theo chứng chỉ giảng dạy năm [năm]'),
          ],
        },
      },
      {
        type: 'testimonials',
        variant: 'story',
        label: 'Câu chuyện học viên',
        sample: {
          heading: 'Học viên kể lại',
          items: [
            realTestimonial('một học viên mới tập', 'Học viên lớp Hatha cơ bản'),
            realTestimonial('một học viên lâu năm', 'Học viên từ năm [năm]'),
          ],
        },
      },
      {
        type: 'faq',
        variant: 'accordion',
        label: 'Câu hỏi thường gặp',
        sample: {
          items: [
            faq(
              'Chưa tập bao giờ có theo được không?',
              'Được. Lớp Hatha cơ bản đi chậm, giáo viên chỉ cách dùng gạch và dây để tập vừa sức.',
            ),
            faq('Gói tập tính thế nào?', 'Gói [số] buổi giá [số tiền], dùng trong [số] tuần.'),
            faq(
              'Đang có vấn đề về lưng có tập được không?',
              'Báo giáo viên trước buổi tập. Với chấn thương đang điều trị, bạn nên hỏi bác sĩ trước.',
            ),
          ],
        },
      },
      {
        type: 'lead_form',
        variant: 'stacked',
        label: 'Form đăng ký lớp thử',
        sample: {
          heading: 'Đăng ký lớp thử',
          description: 'Để lại tên và số điện thoại, studio gọi lại xếp buổi thử hợp lịch của bạn.',
          submitLabel: 'Đăng ký',
          successTitle: 'Đã nhận đăng ký lớp thử',
          successMessage: 'Studio sẽ gọi lại để hẹn buổi thử.',
        },
      },
      footer,
    ],
  },
  {
    id: 'khoa-hoc-online-cho-mo',
    version: 1,
    updatedOn: UPDATED_ON,
    name: 'Khóa học online · danh sách chờ',
    description:
      'Tiêu đề chữ lớn, "Bạn đang gặp…?", ô bento, số có nguồn và form vào danh sách chờ.',
    details:
      'Cho khóa học online sắp mở: ngày mở đăng ký trên thanh đầu trang, một câu mở đầu cỡ lớn, những điều người học đang gặp, khóa học có gì, vài con số có nguồn, câu chuyện học viên và form vào danh sách chờ.',
    goal: 'waitlist',
    industry: 'education',
    style: 'bold',
    motion: 'lively',
    themePresetId: 'manifesto',
    designStyle: 'america',
    sections: [
      navbarOffer(
        'Vào danh sách chờ',
        'Thanh mở đăng ký · nút danh sách chờ',
        'Mở đăng ký đợt [số] ngày [ngày] · người trong danh sách chờ được báo trước',
      ),
      {
        type: 'hero',
        variant: 'statement',
        label: 'Hero chữ lớn · khóa học',
        sample: {
          eyebrow: 'Khóa học online · [số] tuần',
          heading: 'Học [kỹ năng] qua [số] dự án thật, mỗi tuần một buổi trực tiếp',
          subheading:
            'Vào danh sách chờ để nhận lịch học, học phí và ưu đãi đăng ký sớm trước khi mở bán.',
          primaryCta: cta('Vào danh sách chờ'),
        },
      },
      {
        type: 'benefits',
        variant: 'problems',
        label: 'Bạn đang gặp…? · khi tự học',
        sample: {
          heading: 'Bạn đang gặp những điều này?',
          items: [
            benefit(
              'check',
              'Xem nhiều video mà chưa làm xong dự án nào',
              'Học tới đâu quên tới đó.',
            ),
            benefit(
              'check',
              'Không biết bắt đầu từ đâu',
              'Mỗi nguồn dạy một kiểu, càng đọc càng rối.',
            ),
            benefit('check', 'Học một mình, không ai sửa bài', 'Không biết mình làm đúng hay sai.'),
          ],
        },
      },
      {
        type: 'benefits',
        variant: 'bento',
        label: 'Ô bento · khóa học có gì',
        sample: {
          heading: 'Khóa học có gì',
          items: [
            benefit('star', '[Số] dự án thật', 'Mỗi dự án có hướng dẫn và bài mẫu để so.'),
            benefit('clock', 'Buổi trực tiếp mỗi tuần', 'Hỏi đáp và chữa bài cùng giảng viên.'),
            benefit('heart', 'Nhóm học viên', 'Trao đổi bài và hỏi nhau mỗi ngày.'),
            benefit(
              'sparkles',
              'Xem lại trong [số] tháng',
              'Mọi bài giảng và buổi trực tiếp đều được ghi lại.',
            ),
          ],
        },
      },
      {
        type: 'stats',
        variant: 'big',
        label: 'Số liệu cỡ lớn · có nguồn',
        sample: {
          heading: 'Các khóa trước qua những con số',
          items: [
            sourced('học viên các khóa trước', 'Theo danh sách học viên từ năm [năm]'),
            sourced('dự án học viên đã nộp', 'Theo hệ thống nộp bài của khóa học'),
          ],
        },
      },
      {
        type: 'testimonials',
        variant: 'story',
        label: 'Câu chuyện học viên',
        sample: {
          heading: 'Học viên kể lại',
          items: [
            realTestimonial('một học viên khóa trước', 'Học viên đợt [số]'),
            realTestimonial('một học viên vừa đi làm vừa học', 'Học viên đợt [số]'),
            realTestimonial('một học viên chuyển ngành', 'Học viên đợt [số]'),
          ],
        },
      },
      {
        type: 'faq',
        variant: 'accordion',
        label: 'Câu hỏi thường gặp',
        sample: {
          items: [
            faq(
              'Khi nào mở đăng ký?',
              'Ngày [ngày]. Người trong danh sách chờ nhận email trước [số] ngày.',
            ),
            faq('Học phí bao nhiêu?', '[Số tiền] cho cả khóa. Người đăng ký sớm được giảm [số]%.'),
            faq(
              'Không theo kịp lịch học thì sao?',
              'Mọi buổi đều được ghi lại. Bạn nộp bài trễ tới [số] tuần vẫn được chữa.',
            ),
          ],
        },
      },
      {
        type: 'lead_form',
        variant: 'stacked',
        label: 'Form danh sách chờ',
        sample: {
          heading: 'Vào danh sách chờ',
          description: 'Để lại tên, số điện thoại và email để nhận lịch mở đăng ký và học phí.',
          showEmail: true,
          submitLabel: 'Vào danh sách chờ',
          successTitle: 'Bạn đã ở trong danh sách chờ',
          successMessage: 'Chúng tôi sẽ gửi email trước ngày mở đăng ký.',
        },
      },
      footer,
    ],
  },
  {
    id: 'sua-nha-tron-goi',
    version: 2,
    updatedOn: MENU_UPDATED_ON,
    name: 'Sửa nhà trọn gói · báo giá',
    description:
      'Tiêu đề chữ lớn, số cỡ lớn có nguồn, các bước thi công, dải khảo sát và form báo giá.',
    details:
      'Cho đội sửa nhà, sơn và chống thấm: một câu mở đầu cỡ lớn, vài con số có nguồn, từ khảo sát tới bàn giao, cảm nhận khách, dải đặt lịch khảo sát, câu hỏi về báo giá và form nhận báo giá. Chân trang có thông tin pháp lý.',
    goal: 'lead',
    industry: 'home_services',
    style: 'bold',
    motion: 'smooth',
    themePresetId: 'manifesto',
    designStyle: 'america',
    sections: [
      navbarMenu(
        'menu',
        'Nhận báo giá',
        'Thanh điều hướng · menu · nút nhận báo giá',
        [to('Quy trình', 'benefits'), to('Cảm nhận', 'testimonials'), to('Hỏi đáp', 'faq')],
        { sticky: true },
      ),
      {
        type: 'hero',
        variant: 'statement',
        label: 'Hero chữ lớn · cách làm việc',
        sample: {
          eyebrow: 'Sửa nhà, sơn lại, chống thấm · [Khu vực]',
          heading: 'Báo giá từng hạng mục trước khi khởi công, ảnh tiến độ gửi mỗi ngày',
          subheading:
            'Kỹ sư khảo sát tận nơi và gửi báo giá trong [số] ngày. Hợp đồng ghi rõ hạng mục, vật tư và ngày bàn giao.',
          primaryCta: cta('Nhận báo giá'),
        },
      },
      {
        type: 'stats',
        variant: 'big',
        label: 'Số liệu cỡ lớn · có nguồn',
        sample: {
          heading: 'Đội thợ qua những con số',
          items: [
            sourced('công trình đã bàn giao', 'Theo hợp đồng từ năm [năm]'),
            sourced('năm làm nghề', 'Tính từ khi thành lập năm [năm]'),
            sourced('thợ trong đội', 'Theo danh sách nhân sự tháng [tháng]'),
          ],
        },
      },
      {
        type: 'benefits',
        variant: 'steps',
        label: 'Từ khảo sát tới bàn giao',
        sample: {
          heading: 'Từ khảo sát tới bàn giao',
          items: [
            benefit('check', 'Khảo sát', 'Kỹ sư đến xem, đo đạc và chụp ảnh hiện trạng.'),
            benefit(
              'check',
              'Báo giá và hợp đồng',
              'Báo giá từng hạng mục, ký hợp đồng có ngày bàn giao.',
            ),
            benefit('check', 'Thi công', 'Ảnh tiến độ gửi qua Zalo vào cuối mỗi ngày.'),
            benefit(
              'check',
              'Nghiệm thu và bảo hành',
              'Cùng bạn kiểm tra từng hạng mục, bảo hành [số] tháng.',
            ),
          ],
        },
      },
      {
        type: 'testimonials',
        variant: 'cards',
        label: 'Cảm nhận khách hàng',
        sample: {
          heading: 'Khách hàng nói gì',
          items: [
            realTestimonial('một khách sơn lại nhà', 'Khách sơn nhà phố'),
            realTestimonial('một khách chống thấm', 'Khách chống thấm sân thượng'),
            realTestimonial('một khách sửa bếp', 'Khách sửa bếp'),
          ],
        },
      },
      {
        type: 'cta_band',
        variant: 'band',
        label: 'Dải kêu gọi · khảo sát tận nơi',
        sample: {
          heading: 'Khảo sát tận nơi trong [khu vực], không mất phí',
          text: 'Hẹn giờ kỹ sư đến, báo giá gửi cho bạn trong [số] ngày.',
          cta: cta('Đặt lịch khảo sát'),
        },
      },
      {
        type: 'faq',
        variant: 'accordion',
        label: 'Câu hỏi thường gặp',
        sample: {
          items: [
            faq(
              'Giá có thay đổi khi đang làm không?',
              'Chỉ khi bạn đổi hạng mục hay vật tư. Phần phát sinh được báo giá và bạn đồng ý trước khi làm.',
            ),
            faq(
              'Có cần dọn đồ trước không?',
              'Đội thợ che phủ và dời đồ trong khu vực làm giúp bạn.',
            ),
            faq(
              'Bảo hành thế nào?',
              '[Số] tháng cho phần thi công, ghi trong biên bản nghiệm thu.',
            ),
          ],
        },
      },
      {
        type: 'lead_form',
        variant: 'stacked',
        label: 'Form nhận báo giá',
        sample: {
          heading: 'Nhận báo giá sửa nhà',
          description:
            'Để lại tên, số điện thoại và việc cần làm, chúng tôi gọi lại hẹn lịch khảo sát.',
          showMessage: true,
          submitLabel: 'Nhận báo giá',
          successTitle: 'Đã nhận yêu cầu của bạn',
          successMessage: 'Chúng tôi sẽ gọi lại để hẹn lịch khảo sát.',
        },
      },
      legalFooter('Chân trang · địa chỉ và thông tin pháp lý', false),
    ],
  },
  {
    id: 'tour-le-hoi-mua-he',
    version: 2,
    updatedOn: SAMPLE_IMAGES_ON,
    name: 'Tour lễ hội mùa hè',
    description: 'Thanh ưu đãi nhóm, giá đã gồm, lịch trình, dải còn chỗ và form giữ chỗ.',
    details:
      'Cho công ty du lịch bán tour theo mùa lễ hội: ưu đãi nhóm trên đầu trang, giá tour đã gồm những gì, lịch trình từng ngày, cảm nhận khách, dải nhắc số chỗ còn lại, điều kiện hủy đổi và form giữ chỗ.',
    goal: 'promo',
    industry: 'travel',
    style: 'bold',
    motion: 'playful',
    themePresetId: 'sunlit',
    designStyle: 'latin_mideast',
    sections: [
      navbarOffer(
        'Giữ chỗ',
        'Thanh ưu đãi nhóm · nút giữ chỗ',
        'Nhóm từ [số] người giảm [số]% · đến hết [ngày]',
      ),
      {
        type: 'hero',
        variant: 'split',
        label: 'Hero · lễ hội và ngày khởi hành',
        sample: {
          eyebrow: '[Số] ngày [số] đêm · khởi hành [ngày]',
          heading: 'Lễ hội [tên lễ hội] ở [điểm đến]: nhạc đường phố, ẩm thực và đêm pháo hoa',
          subheading:
            'Đi cùng hướng dẫn viên nói tiếng Việt, khách sạn gần khu lễ hội. Vé vào các đêm chính đã gồm trong giá.',
          primaryCta: cta('Giữ chỗ'),
          image: sampleImage('bai-bien'),
        },
      },
      {
        type: 'benefits',
        variant: 'grid',
        label: 'Giá đã gồm',
        sample: {
          heading: 'Giá tour đã gồm',
          items: [
            benefit('star', 'Vé máy bay khứ hồi', 'Hành lý ký gửi [số] kg mỗi khách.'),
            benefit(
              'heart',
              'Khách sạn [số] sao',
              'Phòng 2 người, cách khu lễ hội [số] phút đi bộ.',
            ),
            benefit('sparkles', 'Vé lễ hội', 'Vé vào [số] đêm chính và chỗ xem pháo hoa.'),
          ],
        },
      },
      {
        type: 'benefits',
        variant: 'steps',
        label: 'Lịch trình',
        sample: {
          heading: 'Lịch trình',
          items: [
            benefit('check', 'Ngày 1 · Đến nơi', 'Nhận phòng, ăn tối và dạo khu phố cổ.'),
            benefit('check', 'Ngày 2 · Lễ hội', 'Diễu hành buổi chiều, nhạc đường phố buổi tối.'),
            benefit(
              'check',
              'Ngày 3 · Đêm pháo hoa',
              'Ăn tối trên phố ẩm thực, xem pháo hoa từ chỗ đã giữ.',
            ),
            benefit('check', 'Ngày 4 · Trở về', 'Mua quà ở chợ địa phương rồi ra sân bay.'),
          ],
        },
      },
      {
        type: 'testimonials',
        variant: 'cards',
        label: 'Cảm nhận khách hàng',
        sample: {
          heading: 'Khách đã đi nói gì',
          items: [
            realTestimonial('một khách đi cùng gia đình', 'Đoàn tháng [tháng] năm [năm]'),
            realTestimonial('một khách đi cùng bạn bè', 'Đoàn tháng [tháng] năm [năm]'),
            realTestimonial('một khách đi một mình', 'Đoàn tháng [tháng] năm [năm]'),
          ],
        },
      },
      {
        type: 'cta_band',
        variant: 'band',
        label: 'Dải kêu gọi · còn chỗ',
        sample: {
          heading: 'Còn [số] chỗ cho đoàn khởi hành [ngày]',
          text: 'Đặt cọc [số tiền] mỗi khách để giữ chỗ, phần còn lại thanh toán trước [số] ngày.',
          cta: cta('Giữ chỗ ngay'),
        },
      },
      {
        type: 'faq',
        variant: 'accordion',
        label: 'Điều kiện hủy đổi',
        sample: {
          heading: 'Câu hỏi trước khi đặt',
          items: [
            faq(
              'Có cần xin visa không?',
              '[Có hoặc không]. Nếu cần, chúng tôi hướng dẫn hồ sơ và nộp giúp bạn.',
            ),
            faq(
              'Đổi ngày khởi hành được không?',
              'Được, nếu báo trước [số] ngày và đoàn khác còn chỗ.',
            ),
            faq('Hủy tour thì sao?', 'Hủy trước [số] ngày được hoàn [tỷ lệ] tiền cọc.'),
          ],
        },
      },
      {
        type: 'lead_form',
        variant: 'stacked',
        label: 'Form giữ chỗ',
        sample: {
          heading: 'Giữ chỗ tour lễ hội',
          description:
            'Để lại tên, số điện thoại và số khách, chúng tôi gọi lại hướng dẫn đặt cọc.',
          showMessage: true,
          submitLabel: 'Giữ chỗ',
          successTitle: 'Đã nhận yêu cầu giữ chỗ',
          successMessage: 'Chúng tôi sẽ gọi lại để xác nhận số chỗ và hướng dẫn đặt cọc.',
        },
      },
      footer,
    ],
  },
  {
    id: 'tiem-banh-ca-phe',
    version: 2,
    updatedOn: SAMPLE_IMAGES_ON,
    name: 'Tiệm bánh và cà phê',
    description:
      'Thanh giờ ra lò, thực đơn dạng bento, câu chuyện khách và thanh Gọi/Zalo dính đáy.',
    details:
      'Cho tiệm bánh, quán cà phê nhỏ: giờ ra lò trên thanh đầu trang, thực đơn trong các ô bento, câu chuyện của khách quen, câu hỏi về đặt bánh và giao hàng, và nút Gọi, Zalo luôn ở đáy màn hình điện thoại.',
    goal: 'product',
    industry: 'food_beverage',
    style: 'calm',
    motion: 'playful',
    themePresetId: 'sunlit',
    designStyle: 'latin_mideast',
    sections: [
      navbarOffer(
        'Đặt bánh',
        'Thanh giờ ra lò · nút đặt bánh',
        'Bánh mới ra lò lúc [giờ] mỗi sáng',
      ),
      {
        type: 'hero',
        variant: 'split',
        label: 'Hero · tiệm và giờ mở cửa',
        sample: {
          eyebrow: 'Mở cửa [giờ]–[giờ] · [địa chỉ]',
          heading: 'Bánh nướng mỗi sáng, cà phê rang ngay tại tiệm',
          subheading:
            'Bánh mì men tự nhiên, bánh quế và bánh ngọt thay theo ngày. Bánh sinh nhật đặt trước [số] ngày.',
          primaryCta: cta('Đặt bánh'),
          image: sampleImage('banh-ca-phe'),
        },
      },
      {
        type: 'benefits',
        variant: 'bento',
        label: 'Ô bento · thực đơn',
        sample: {
          heading: 'Hôm nay có gì',
          items: [
            benefit('star', 'Bánh mì men tự nhiên', '[Giá] một ổ, ra lò lúc [giờ] mỗi sáng.'),
            benefit('heart', 'Bánh quế', '[Giá] một cái, nướng khi bạn gọi.'),
            benefit('sparkles', 'Bánh ngọt theo ngày', 'Từ [giá], đổi món mỗi ngày.'),
            benefit('leaf', 'Cà phê rang tại tiệm', 'Từ [giá] một ly, hạt rang mỗi tuần.'),
          ],
        },
      },
      {
        type: 'testimonials',
        variant: 'story',
        label: 'Câu chuyện khách quen',
        sample: {
          heading: 'Khách quen kể lại',
          items: [
            realTestimonial('một khách ghé mỗi sáng', 'Khách quen từ năm [năm]'),
            realTestimonial('một khách đặt bánh sinh nhật', 'Khách đặt bánh sinh nhật'),
          ],
        },
      },
      {
        type: 'faq',
        variant: 'accordion',
        label: 'Câu hỏi thường gặp',
        sample: {
          items: [
            faq(
              'Có nhận đặt bánh sinh nhật không?',
              'Có. Đặt trước [số] ngày, cọc [số tiền], nhận tại tiệm hoặc giao tận nơi.',
            ),
            faq('Có giao bánh không?', 'Giao trong bán kính [số] km, phí giao [số tiền].'),
            faq(
              'Có chỗ ngồi làm việc không?',
              'Có [số] bàn và ổ cắm điện, wifi không giới hạn thời gian.',
            ),
          ],
        },
      },
      {
        type: 'quick_contact',
        variant: 'sticky_bar',
        label: 'Thanh Gọi / Zalo dính đáy',
        sample: {
          heading: 'Đặt bánh hoặc hỏi món',
          text: 'Gọi hoặc nhắn Zalo, tiệm trả lời từ [giờ] đến [giờ].',
          call: { label: 'Gọi tiệm', link: { kind: 'phone', phone: '' } },
          zalo: { label: 'Nhắn Zalo', link: { kind: 'zalo', phone: '' } },
        },
      },
      footer,
    ],
  },
  // Wave B (ADR-038, TP9).
  {
    id: 'nieng-rang-tra-gop',
    version: 2,
    updatedOn: WAVE_B_ON,
    name: 'Niềng răng trả góp',
    description: 'Ưu đãi niềng răng, bảng trả góp minh bạch, bác sĩ, giấy phép và form tư vấn.',
    details:
      'Cho chiến dịch niềng răng: ưu đãi có hạn, bảng trả góp ghi đủ số tiền mỗi tháng, tổng chi phí và lãi suất, bác sĩ phụ trách, giấy phép của phòng khám và form đặt lịch khám.',
    goal: 'promo',
    industry: 'dental_health',
    style: 'calm',
    motion: 'smooth',
    themePresetId: 'porcelain',
    designStyle: 'vietnam',
    sections: [
      navbarOffer(
        'Đặt lịch khám',
        'Thanh điều hướng · dòng ưu đãi và nút đặt lịch',
        'Ưu đãi niềng răng đến hết [ngày]',
      ),
      {
        type: 'hero',
        variant: 'split',
        label: 'Hero · niềng răng trả góp',
        sample: {
          eyebrow: 'Niềng răng · trả góp theo tháng',
          heading: 'Niềng răng trả góp, biết trước tổng chi phí',
          subheading:
            'Bác sĩ khám, chụp phim và lên kế hoạch trước khi niềng. Chi phí từng giai đoạn ghi rõ trong hợp đồng tại [Tên phòng khám].',
          primaryCta: cta('Đặt lịch khám'),
          image: sampleImage('nha-khoa'),
        },
      },
      offer('deadline', 'Ưu đãi · có hạn chót', {
        name: 'Ưu đãi niềng răng tháng này',
        value: '[Mức ưu đãi]',
        conditions:
          'Áp dụng cho khách bắt đầu niềng trong thời gian ưu đãi. Không cộng dồn với ưu đãi khác.',
        gifts: [{ text: 'Khám và chụp phim lần đầu' }, { text: 'Bộ vệ sinh răng khi niềng' }],
        button: 'Giữ ưu đãi',
      }),
      {
        type: 'pricing',
        variant: 'installment',
        label: 'Bảng giá · trả góp từng loại mắc cài',
        sample: {
          heading: 'Chi phí niềng răng và trả góp',
          items: [
            installmentItem('Mắc cài kim loại', 'Khám, chụp phim, gắn mắc cài và tái khám định kỳ'),
            installmentItem(
              'Mắc cài sứ',
              'Khám, chụp phim, gắn mắc cài cùng màu răng và tái khám định kỳ',
              true,
            ),
            installmentItem('Khay trong suốt', 'Khám, quét mẫu răng, bộ khay theo kế hoạch'),
          ],
          note: 'Chi phí cuối cùng theo kế hoạch bác sĩ lập sau khi khám. Trả góp qua [đơn vị cho trả góp].',
        },
      },
      {
        type: 'team',
        variant: 'featured',
        label: 'Bác sĩ phụ trách',
        sample: {
          heading: 'Bác sĩ chỉnh nha',
          intro: 'Bác sĩ khám, lập kế hoạch và theo dõi bạn suốt quá trình niềng.',
          items: [
            member(
              'Bác sĩ chỉnh nha',
              '[Bằng cấp, nơi đào tạo]',
              '[Số chứng chỉ hành nghề]',
              '[Số] năm làm chỉnh nha tại [Tên phòng khám].',
            ),
          ],
        },
      },
      {
        type: 'credentials',
        variant: 'license_strip',
        label: 'Giấy phép phòng khám',
        sample: {
          heading: 'Giấy phép hoạt động',
          items: [
            credential('licence', 'Giấy phép hoạt động khám bệnh, chữa bệnh', '[Sở Y tế cấp]'),
          ],
        },
      },
      {
        type: 'faq',
        variant: 'accordion',
        label: 'Câu hỏi về trả góp',
        sample: {
          items: [
            faq(
              'Trả góp cần giấy tờ gì?',
              'Căn cước công dân và [giấy tờ khác theo đơn vị cho trả góp]. Phòng khám hướng dẫn khi bạn đến khám.',
            ),
            faq(
              'Niềng răng mất bao lâu?',
              'Tùy tình trạng răng của mỗi người. Bác sĩ báo thời gian dự kiến sau khi khám và chụp phim.',
            ),
            faq(
              'Tổng chi phí có thay đổi không?',
              'Chi phí ghi trong hợp đồng theo kế hoạch đã thống nhất. Nếu cần thêm việc gì, bác sĩ báo trước để bạn quyết định.',
            ),
          ],
        },
      },
      {
        type: 'lead_form',
        variant: 'stacked',
        label: 'Form đặt lịch khám niềng',
        sample: {
          heading: 'Đặt lịch khám niềng răng',
          description:
            'Trong lời nhắn, bạn có thể cho biết loại mắc cài quan tâm và giờ thuận tiện. Phòng khám gọi lại trong giờ làm việc.',
          showMessage: true,
          submitLabel: 'Đặt lịch khám',
          successTitle: 'Đã nhận lịch hẹn của bạn',
          successMessage: 'Phòng khám sẽ gọi lại để xác nhận giờ khám trong giờ làm việc.',
        },
      },
      legalFooter('Chân trang · giấy phép phòng khám', true),
    ],
  },
  {
    id: 'phong-kham-minh-bach',
    version: 1,
    updatedOn: WAVE_B_ON,
    name: 'Phòng khám minh bạch',
    description: 'Bảng giá công khai, bác sĩ và chứng chỉ, giấy phép, quy trình và form hẹn khám.',
    details:
      'Cho phòng khám muốn khách yên tâm trước khi đến: bảng giá dịch vụ công khai, đội ngũ bác sĩ kèm chứng chỉ hành nghề, giấy phép, các bước một buổi khám và form hẹn lịch.',
    goal: 'lead',
    industry: 'dental_health',
    style: 'minimal',
    motion: 'subtle',
    themePresetId: 'porcelain',
    designStyle: 'vietnam',
    sections: [
      navbar('Hẹn lịch khám', 'Thanh điều hướng · nút hẹn lịch'),
      {
        type: 'hero',
        variant: 'split',
        label: 'Hero · giá công khai, bác sĩ rõ ràng',
        sample: {
          eyebrow: '[Tên phòng khám] · [Quận, thành phố]',
          heading: 'Giá công khai, bác sĩ có tên, báo chi phí trước khi làm',
          subheading:
            'Xem bảng giá, đội ngũ bác sĩ và giấy phép ngay trên trang này. Bác sĩ khám và giải thích các lựa chọn trước khi bạn quyết định.',
          primaryCta: cta('Hẹn lịch khám'),
          image: sampleImage('nha-khoa'),
        },
      },
      {
        type: 'pricing',
        variant: 'list',
        label: 'Bảng giá dịch vụ',
        sample: {
          heading: 'Bảng giá dịch vụ',
          items: [
            priceItem('Khám và tư vấn', 'lần', 'Khám tổng quát, giải thích tình trạng răng'),
            priceItem('Cạo vôi răng', 'lần', 'Cạo vôi, đánh bóng hai hàm'),
            priceItem('Trám răng', 'răng', 'Trám thẩm mỹ một răng'),
            priceItem('Nhổ răng khôn', 'răng', 'Chụp phim, nhổ và hẹn tái khám'),
          ],
          note: 'Giá đã gồm VAT. Bác sĩ báo chi phí trước khi làm.',
        },
      },
      {
        type: 'team',
        variant: 'cards',
        label: 'Đội ngũ bác sĩ',
        sample: {
          heading: 'Bác sĩ của phòng khám',
          intro: 'Mỗi bác sĩ ghi rõ bằng cấp và số chứng chỉ hành nghề.',
          items: [
            member(
              'Bác sĩ răng hàm mặt',
              '[Bằng cấp, nơi đào tạo]',
              '[Số chứng chỉ hành nghề]',
              '',
            ),
            member('Bác sĩ phục hình', '[Bằng cấp, nơi đào tạo]', '[Số chứng chỉ hành nghề]', ''),
            member('Bác sĩ chỉnh nha', '[Bằng cấp, nơi đào tạo]', '[Số chứng chỉ hành nghề]', ''),
          ],
        },
      },
      {
        type: 'credentials',
        variant: 'license_strip',
        label: 'Giấy phép và chứng nhận',
        sample: {
          heading: 'Giấy phép và chứng nhận',
          items: [
            credential('licence', 'Giấy phép hoạt động khám bệnh, chữa bệnh', '[Sở Y tế cấp]'),
            credential('certificate', '[Tên chứng nhận]', '[Đơn vị cấp]'),
          ],
        },
      },
      {
        type: 'benefits',
        variant: 'steps',
        label: 'Quy trình một buổi khám',
        sample: {
          heading: 'Một buổi khám diễn ra thế nào',
          items: [
            benefit('clock', 'Đặt lịch', 'Chọn giờ phù hợp, phòng khám gọi lại xác nhận.'),
            benefit(
              'check',
              'Khám và chụp phim',
              'Bác sĩ khám, chụp phim khi cần và giải thích tình trạng.',
            ),
            benefit('shield', 'Báo chi phí', 'Bạn nhận chi phí từng việc trước khi đồng ý làm.'),
          ],
        },
      },
      {
        type: 'testimonials',
        variant: 'cards',
        label: 'Cảm nhận khách hàng',
        sample: {
          heading: 'Khách hàng nói gì',
          items: [
            realTestimonial('một khách khám tổng quát', 'Khách khám tổng quát'),
            realTestimonial('một khách trám răng', 'Khách trám răng'),
            realTestimonial('một khách cạo vôi răng', 'Khách cạo vôi răng'),
          ],
        },
      },
      {
        type: 'lead_form',
        variant: 'stacked',
        label: 'Form hẹn lịch khám',
        sample: {
          heading: 'Hẹn lịch khám',
          description:
            'Trong lời nhắn, bạn có thể cho biết răng đang gặp vấn đề gì. Phòng khám gọi lại trong giờ làm việc.',
          showMessage: true,
          submitLabel: 'Hẹn lịch',
          successTitle: 'Đã nhận lịch hẹn của bạn',
          successMessage: 'Phòng khám sẽ gọi lại để xác nhận giờ khám trong giờ làm việc.',
        },
      },
      legalFooter('Chân trang · giấy phép phòng khám', true),
    ],
  },
  {
    id: 'spa-trai-nghiem-dau',
    version: 1,
    updatedOn: WAVE_B_ON,
    name: 'Buổi trải nghiệm đầu tiên',
    description: 'Buổi trải nghiệm cho khách mới, các bước buổi đầu, bảng giá, không gian và form.',
    details:
      'Cho spa mời khách mới đến thử: một buổi trải nghiệm có điều kiện rõ, buổi đầu diễn ra thế nào, bảng giá các liệu trình, hình ảnh không gian và form đặt buổi.',
    goal: 'lead',
    industry: 'spa_beauty',
    style: 'calm',
    motion: 'subtle',
    themePresetId: 'terracotta',
    designStyle: 'vietnam',
    sections: [
      navbar('Đặt buổi trải nghiệm', 'Thanh điều hướng · nút đặt buổi'),
      {
        type: 'hero',
        variant: 'split',
        label: 'Hero · buổi trải nghiệm đầu tiên',
        sample: {
          eyebrow: 'Dành cho khách lần đầu đến [Tên spa]',
          heading: 'Buổi trải nghiệm đầu tiên, thong thả và vừa vặn với bạn',
          subheading:
            'Chuyên viên hỏi về làn da và thói quen của bạn trước khi làm. Buổi khoảng [số] phút, trong phòng riêng.',
          primaryCta: cta('Đặt buổi trải nghiệm'),
          image: sampleImage('spa'),
        },
      },
      offer('card', 'Ưu đãi · buổi đầu', {
        name: 'Buổi trải nghiệm cho khách mới',
        value: '[Giá buổi trải nghiệm]',
        conditions: 'Mỗi khách một lần. Đặt trước để spa giữ phòng và chuyên viên cho bạn.',
        gifts: [],
        button: 'Đặt buổi',
      }),
      {
        type: 'benefits',
        variant: 'steps',
        label: 'Buổi đầu diễn ra thế nào',
        sample: {
          heading: 'Buổi đầu của bạn',
          items: [
            benefit(
              'smile',
              'Trò chuyện',
              'Chuyên viên hỏi về làn da, thói quen và điều bạn muốn.',
            ),
            benefit(
              'leaf',
              'Liệu trình',
              'Làm trong phòng riêng, bạn có thể nói ngay khi thấy không thoải mái.',
            ),
            benefit(
              'heart',
              'Gợi ý chăm sóc',
              'Bạn nhận vài gợi ý chăm sóc tại nhà, không phải mua thêm gì.',
            ),
          ],
        },
      },
      {
        type: 'pricing',
        variant: 'list',
        label: 'Bảng giá liệu trình',
        sample: {
          heading: 'Bảng giá liệu trình',
          items: [
            priceItem('Chăm sóc da cơ bản', '60 phút', 'Làm sạch, tẩy tế bào chết, đắp mặt nạ'),
            priceItem('Massage thư giãn', '90 phút', 'Massage toàn thân với tinh dầu'),
            priceItem('Gội đầu dưỡng sinh', '45 phút', 'Gội, massage cổ vai gáy'),
          ],
          note: 'Giá đã gồm VAT.',
        },
      },
      {
        type: 'gallery',
        variant: 'grid',
        label: 'Không gian spa',
        sample: {
          heading: 'Không gian của [Tên spa]',
          items: photos('Phòng trị liệu', 'Khu chờ', 'Quầy đón khách'),
        },
      },
      {
        type: 'testimonials',
        variant: 'cards',
        label: 'Cảm nhận khách hàng',
        sample: {
          heading: 'Khách đã đến nói gì',
          items: [
            realTestimonial('một khách chăm sóc da', 'Khách chăm sóc da'),
            realTestimonial('một khách massage', 'Khách massage'),
            realTestimonial('một khách gội đầu dưỡng sinh', 'Khách gội đầu dưỡng sinh'),
          ],
        },
      },
      {
        type: 'lead_form',
        variant: 'stacked',
        label: 'Form đặt buổi trải nghiệm',
        sample: {
          heading: 'Đặt buổi trải nghiệm',
          description:
            'Trong lời nhắn, bạn có thể cho biết liệu trình quan tâm và ngày giờ muốn đến. Spa gọi lại xác nhận.',
          showMessage: true,
          submitLabel: 'Đặt buổi',
          successTitle: 'Đã nhận yêu cầu của bạn',
          successMessage: 'Spa sẽ gọi lại để xác nhận ngày giờ trong giờ làm việc.',
        },
      },
      footer,
    ],
  },
  {
    id: 'spa-uu-dai-mua',
    version: 2,
    updatedOn: WAVE_B_ON,
    name: 'Ưu đãi theo mùa cao cấp',
    description:
      'Hero ảnh nền, ưu đãi số suất có hạn, các gói liệu trình, hình ảnh và form giữ suất.',
    details:
      'Cho spa chạy ưu đãi theo mùa với tông sang: ảnh không gian làm nền, số suất có hạn, các gói liệu trình đặt cạnh nhau, hình ảnh và form giữ suất.',
    goal: 'promo',
    industry: 'spa_beauty',
    style: 'bold',
    motion: 'luxe',
    themePresetId: 'gold_night',
    designStyle: 'vietnam',
    sections: [
      navbarOffer(
        'Giữ suất',
        'Thanh điều hướng · dòng ưu đãi và nút giữ suất',
        'Ưu đãi mùa này còn [số] suất',
      ),
      {
        type: 'hero',
        variant: 'background',
        label: 'Hero · ảnh nền không gian spa',
        sample: {
          eyebrow: 'Ưu đãi theo mùa · [Tên spa]',
          heading: 'Một buổi chiều chậm lại cho riêng bạn',
          subheading:
            'Các gói liệu trình mùa này, làm trong phòng riêng, có trà và thời gian nghỉ sau buổi.',
          primaryCta: cta('Giữ suất'),
          image: sampleImage('spa'),
        },
      },
      offer('slots', 'Ưu đãi · số suất có hạn', {
        name: 'Ưu đãi gói liệu trình mùa này',
        value: '[Mức ưu đãi]',
        conditions:
          'Áp dụng khi đặt trước. Mỗi khách tối đa [số] suất. Không cộng dồn với ưu đãi khác.',
        gifts: [{ text: 'Trà và bánh sau buổi' }],
        button: 'Giữ suất',
      }),
      {
        type: 'pricing',
        variant: 'tiers',
        label: 'Các gói liệu trình',
        sample: {
          heading: 'Chọn gói của bạn',
          items: [
            priceItem('Thư giãn', 'gói 90 phút', 'Massage toàn thân, xông thảo dược'),
            priceItem(
              'Dưỡng da',
              'gói 120 phút',
              'Chăm sóc da mặt, massage toàn thân, trà nghỉ',
              true,
            ),
            priceItem(
              'Trọn buổi chiều',
              'gói 180 phút',
              'Xông, massage, chăm sóc da mặt và tay chân',
            ),
          ],
          note: 'Giá đã gồm VAT. Giá ưu đãi áp dụng trong thời gian ưu đãi.',
        },
      },
      {
        type: 'gallery',
        variant: 'bento',
        label: 'Hình ảnh không gian',
        sample: {
          heading: 'Không gian của bạn trong buổi chiều',
          items: photos('Phòng trị liệu đôi', 'Khu xông', 'Góc trà', 'Phòng thay đồ'),
        },
      },
      {
        type: 'testimonials',
        variant: 'quote',
        label: 'Một cảm nhận nổi bật',
        sample: {
          items: [realTestimonial('một khách dùng gói liệu trình', 'Khách gói liệu trình')],
        },
      },
      {
        type: 'lead_form',
        variant: 'stacked',
        label: 'Form giữ suất',
        sample: {
          heading: 'Giữ suất ưu đãi',
          description:
            'Trong lời nhắn, bạn có thể cho biết gói muốn đặt và ngày giờ dự kiến. Spa gọi lại xác nhận suất.',
          showMessage: true,
          submitLabel: 'Giữ suất',
          successTitle: 'Đã nhận yêu cầu giữ suất',
          successMessage: 'Spa sẽ gọi lại để xác nhận suất và giờ hẹn trong giờ làm việc.',
        },
      },
      legalFooter('Chân trang · thông tin doanh nghiệp', false),
    ],
  },
  {
    id: 'noi-that-bao-gia-tron-goi',
    version: 1,
    updatedOn: WAVE_B_ON,
    name: 'Báo giá dự toán trọn gói',
    description:
      'Các gói thi công kèm hạng mục, quy trình báo giá, công trình đã làm và form khảo sát.',
    details:
      'Cho công ty nội thất, xây dựng nhận yêu cầu báo giá: các gói thi công ghi rõ hạng mục, các bước từ khảo sát đến bàn giao, hình công trình đã làm và form nhận thông tin công trình.',
    goal: 'lead',
    industry: 'interior_construction',
    style: 'minimal',
    motion: 'smooth',
    themePresetId: 'editorial',
    designStyle: 'vietnam',
    sections: [
      navbar('Nhận báo giá', 'Thanh điều hướng · nút nhận báo giá'),
      {
        type: 'hero',
        variant: 'split',
        label: 'Hero · báo giá dự toán trọn gói',
        sample: {
          eyebrow: 'Thiết kế và thi công nội thất',
          heading: 'Báo giá dự toán trọn gói, chia rõ từng hạng mục',
          subheading:
            'Kỹ sư khảo sát tận nơi, gửi dự toán theo hạng mục để bạn so sánh trước khi ký. [Tên công ty] làm tại [khu vực].',
          primaryCta: cta('Nhận báo giá'),
          image: sampleImage('phong-khach'),
        },
      },
      {
        type: 'pricing',
        variant: 'tiers',
        label: 'Các gói thi công',
        sample: {
          heading: 'Các gói thi công',
          items: [
            priceItem('Cơ bản', 'm² sàn', 'Thiết kế 2D, tủ bếp, tủ quần áo, sơn hoàn thiện'),
            priceItem('Trọn gói', 'm² sàn', 'Thiết kế 3D, đồ gỗ toàn nhà, trần, đèn, rèm', true),
            priceItem(
              'Theo yêu cầu',
              'công trình',
              'Dự toán riêng theo bản vẽ và vật liệu bạn chọn',
            ),
          ],
          note: 'Giá tham khảo. Dự toán chính thức gửi sau khi khảo sát.',
        },
      },
      {
        type: 'benefits',
        variant: 'steps',
        label: 'Quy trình báo giá',
        sample: {
          heading: 'Từ khảo sát đến bàn giao',
          items: [
            benefit('check', 'Khảo sát', 'Kỹ sư đến đo đạc và nghe nhu cầu của gia đình.'),
            benefit('star', 'Dự toán', 'Bạn nhận dự toán theo từng hạng mục và vật liệu.'),
            benefit(
              'shield',
              'Ký hợp đồng',
              'Hợp đồng nêu hạng mục, tiến độ và thời gian bảo hành.',
            ),
            benefit(
              'clock',
              'Thi công và bàn giao',
              'Cập nhật tiến độ hằng tuần, nghiệm thu cùng bạn.',
            ),
          ],
        },
      },
      {
        type: 'gallery',
        variant: 'carousel',
        label: 'Công trình đã làm',
        sample: {
          heading: 'Công trình đã bàn giao',
          items: photos(
            '[Tên công trình, quận]',
            '[Tên công trình, quận]',
            '[Tên công trình, quận]',
          ),
        },
      },
      {
        type: 'testimonials',
        variant: 'cards',
        label: 'Cảm nhận chủ nhà',
        sample: {
          heading: 'Chủ nhà nói gì',
          items: [
            realTestimonial('một chủ căn hộ', 'Chủ căn hộ'),
            realTestimonial('một chủ nhà phố', 'Chủ nhà phố'),
            realTestimonial('một chủ văn phòng', 'Chủ văn phòng'),
          ],
        },
      },
      {
        type: 'lead_form',
        variant: 'stacked',
        label: 'Form nhận báo giá',
        sample: {
          heading: 'Nhận báo giá dự toán',
          description:
            'Trong lời nhắn, bạn có thể cho biết loại nhà, diện tích và hạng mục cần làm. Kỹ sư gọi lại hẹn khảo sát.',
          showEmail: true,
          showMessage: true,
          submitLabel: 'Gửi yêu cầu',
          successTitle: 'Đã nhận thông tin công trình',
          successMessage: 'Kỹ sư sẽ gọi lại để hẹn lịch khảo sát trong giờ làm việc.',
        },
      },
      legalFooter('Chân trang · thông tin công ty', false),
    ],
  },
  {
    id: 'nha-mau-tham-quan',
    version: 2,
    updatedOn: WAVE_B_ON,
    name: 'Tham quan nhà mẫu',
    description: 'Hero ảnh nền, lịch tham quan, hình nhà mẫu, địa điểm và form đăng ký tham quan.',
    details:
      'Cho sự kiện mở cửa nhà mẫu hay showroom: ngày giờ tham quan, có gì để xem, hình ảnh nhà mẫu, địa điểm kèm chỉ đường và form đăng ký giữ chỗ.',
    goal: 'event',
    industry: 'interior_construction',
    style: 'calm',
    motion: 'smooth',
    themePresetId: 'editorial',
    designStyle: 'vietnam',
    sections: [
      navbarOffer(
        'Đăng ký tham quan',
        'Thanh điều hướng · ngày mở cửa và nút đăng ký',
        'Mở cửa nhà mẫu [ngày] · [giờ]',
      ),
      {
        type: 'hero',
        variant: 'background',
        label: 'Hero · ảnh nền nhà mẫu',
        sample: {
          eyebrow: 'Mở cửa nhà mẫu · [ngày]',
          heading: 'Đến xem tận nơi trước khi chọn',
          subheading:
            'Đi thử từng phòng, chạm vào vật liệu và hỏi trực tiếp kiến trúc sư của [Tên công ty].',
          primaryCta: cta('Đăng ký tham quan'),
          image: sampleImage('phong-khach'),
        },
      },
      {
        type: 'benefits',
        variant: 'grid',
        label: 'Có gì ở buổi tham quan',
        sample: {
          heading: 'Buổi tham quan có gì',
          items: [
            benefit('star', 'Nhà mẫu hoàn thiện', 'Các phòng đã làm xong với vật liệu thật.'),
            benefit('smile', 'Gặp kiến trúc sư', 'Hỏi về bố trí, vật liệu và chi phí cho nhà bạn.'),
            benefit('check', 'Mẫu vật liệu', 'Xem và so sánh gỗ, đá, vải, đèn ngay tại chỗ.'),
          ],
        },
      },
      {
        type: 'gallery',
        variant: 'grid',
        label: 'Hình nhà mẫu',
        sample: {
          heading: 'Nhà mẫu',
          items: photos('Phòng khách', 'Bếp', 'Phòng ngủ'),
        },
      },
      {
        type: 'location',
        variant: 'map_hours',
        label: 'Địa điểm nhà mẫu',
        sample: {
          heading: 'Địa điểm nhà mẫu',
          items: [place('[Tên nhà mẫu hoặc showroom]', '[Ngày], [giờ bắt đầu] – [giờ kết thúc]')],
        },
      },
      {
        type: 'faq',
        variant: 'accordion',
        label: 'Câu hỏi về buổi tham quan',
        sample: {
          items: [
            faq(
              'Có mất phí tham quan không?',
              'Không mất phí. Đăng ký trước để được đón và hướng dẫn.',
            ),
            faq('Có chỗ gửi xe không?', '[Chỗ gửi xe máy, ô tô gần nhà mẫu].'),
            faq(
              'Có thể mang bản vẽ nhà mình đến không?',
              'Được. Kiến trúc sư xem cùng bạn và gợi ý cách bố trí.',
            ),
          ],
        },
      },
      {
        type: 'lead_form',
        variant: 'stacked',
        label: 'Form đăng ký tham quan',
        sample: {
          heading: 'Đăng ký tham quan nhà mẫu',
          description:
            'Trong lời nhắn, bạn có thể cho biết khung giờ muốn đến và số người đi cùng.',
          showMessage: true,
          submitLabel: 'Đăng ký',
          successTitle: 'Đã nhận đăng ký của bạn',
          successMessage: 'Chúng tôi sẽ gọi lại để xác nhận giờ tham quan.',
        },
      },
      footer,
    ],
  },
  {
    id: 'o-to-lai-thu-bao-gia',
    version: 2,
    updatedOn: WAVE_B_ON,
    name: 'Lái thử và báo giá lăn bánh',
    description: 'Giá lăn bánh từng phiên bản, trả góp, ưu đãi, đại lý và form đăng ký lái thử.',
    details:
      'Cho đại lý ô tô: giá lăn bánh từng phiên bản, trả góp có tổng chi phí, ưu đãi tháng này, các showroom kèm giờ mở cửa và form đăng ký lái thử hoặc nhận báo giá.',
    goal: 'lead',
    industry: 'automotive',
    style: 'bold',
    motion: 'lively',
    themePresetId: 'steel',
    designStyle: 'vietnam',
    sections: [
      navbar('Đăng ký lái thử', 'Thanh điều hướng · nút lái thử'),
      {
        type: 'hero',
        variant: 'split',
        label: 'Hero · lái thử và báo giá',
        sample: {
          eyebrow: '[Tên mẫu xe] · [Tên đại lý]',
          heading: 'Lái thử tận tay, nhận báo giá lăn bánh trong ngày',
          subheading:
            'Đặt lịch lái thử tại showroom hoặc tại nhà trong [khu vực]. Báo giá gồm thuế, phí trước bạ, biển số và bảo hiểm.',
          primaryCta: cta('Đăng ký lái thử'),
          image: sampleImage('o-to'),
        },
      },
      {
        type: 'pricing',
        variant: 'tiers',
        label: 'Giá lăn bánh từng phiên bản',
        sample: {
          heading: 'Giá lăn bánh tham khảo',
          items: [
            priceItem('[Phiên bản 1]', 'lăn bánh', '[Động cơ, hộp số, trang bị chính]'),
            priceItem('[Phiên bản 2]', 'lăn bánh', '[Động cơ, hộp số, trang bị chính]', true),
            priceItem('[Phiên bản 3]', 'lăn bánh', '[Động cơ, hộp số, trang bị chính]'),
          ],
          note: 'Giá lăn bánh tại [tỉnh/thành], thay đổi theo nơi đăng ký xe.',
        },
      },
      {
        type: 'pricing',
        variant: 'installment',
        label: 'Trả góp',
        sample: {
          heading: 'Trả góp qua ngân hàng',
          items: [installmentItem('[Phiên bản], trả trước [số]%', 'Hồ sơ vay do đại lý hỗ trợ')],
          note: 'Số liệu tham khảo, ngân hàng duyệt theo hồ sơ của bạn.',
        },
      },
      offer('deadline', 'Ưu đãi tháng này', {
        name: 'Ưu đãi khi đặt xe tháng này',
        value: '[Mức ưu đãi]',
        conditions: 'Áp dụng cho hợp đồng ký trong thời gian ưu đãi, theo chính sách của hãng.',
        gifts: [{ text: '[Quà tặng kèm xe]' }],
        button: 'Nhận báo giá',
      }),
      {
        type: 'location',
        variant: 'branches',
        label: 'Các showroom',
        sample: {
          heading: 'Showroom của [Tên đại lý]',
          items: [
            place('[Showroom 1]', 'Thứ 2 – Chủ nhật: 8:00 – 18:00'),
            place('[Showroom 2]', 'Thứ 2 – Chủ nhật: 8:00 – 18:00'),
          ],
        },
      },
      {
        type: 'lead_form',
        variant: 'stacked',
        label: 'Form lái thử và báo giá',
        sample: {
          heading: 'Đăng ký lái thử hoặc nhận báo giá',
          description:
            'Trong lời nhắn, bạn có thể cho biết phiên bản quan tâm, nơi đăng ký xe và có muốn trả góp không.',
          showMessage: true,
          submitLabel: 'Gửi đăng ký',
          successTitle: 'Đã nhận đăng ký của bạn',
          successMessage:
            'Tư vấn viên sẽ gọi lại trong giờ làm việc để hẹn lái thử và gửi báo giá.',
        },
      },
      legalFooter('Chân trang · thông tin đại lý', false),
    ],
  },
  {
    id: 'bat-dong-san-bang-gia',
    version: 1,
    updatedOn: WAVE_B_ON,
    name: 'Bảng giá và mặt bằng',
    description:
      'Bảng giá theo loại căn, mặt bằng, tiến độ thanh toán, vị trí và form nhận bảng giá.',
    details:
      'Cho dự án căn hộ: bảng giá theo loại căn, hình mặt bằng, các đợt thanh toán ghi rõ tổng tiền, pháp lý, vị trí nhà mẫu và form nhận bảng giá đầy đủ.',
    goal: 'lead',
    industry: 'real_estate',
    style: 'bold',
    motion: 'luxe',
    themePresetId: 'gold_night',
    designStyle: 'vietnam',
    sections: [
      navbar('Nhận bảng giá', 'Thanh điều hướng · nút nhận bảng giá'),
      {
        type: 'hero',
        variant: 'split',
        label: 'Hero · bảng giá và mặt bằng',
        sample: {
          eyebrow: '[Tên dự án] · [Quận, thành phố]',
          heading: 'Bảng giá và mặt bằng từng loại căn',
          subheading:
            'Xem giá, diện tích, hướng và tiến độ thanh toán trước khi đến nhà mẫu. Bảng giá đầy đủ gửi qua Zalo hoặc email.',
          primaryCta: cta('Nhận bảng giá'),
          image: sampleImage('can-ho'),
        },
      },
      {
        type: 'pricing',
        variant: 'tiers',
        label: 'Bảng giá theo loại căn',
        sample: {
          heading: 'Giá theo loại căn',
          items: [
            priceItem('1 phòng ngủ', '[Diện tích] m²', '[Hướng, tầng, ban công]'),
            priceItem('2 phòng ngủ', '[Diện tích] m²', '[Hướng, tầng, ban công]', true),
            priceItem('3 phòng ngủ', '[Diện tích] m²', '[Hướng, tầng, ban công]'),
          ],
          note: 'Giá đã gồm VAT, chưa gồm phí bảo trì. Áp dụng từ [ngày].',
        },
      },
      {
        type: 'gallery',
        variant: 'grid',
        label: 'Mặt bằng',
        sample: {
          heading: 'Mặt bằng',
          items: photos(
            'Mặt bằng tầng điển hình',
            'Mặt bằng căn 1 phòng ngủ',
            'Mặt bằng căn 2 phòng ngủ',
            'Mặt bằng căn 3 phòng ngủ',
          ),
        },
      },
      {
        type: 'benefits',
        variant: 'steps',
        label: 'Tiến độ thanh toán',
        sample: {
          heading: 'Tiến độ thanh toán',
          items: [
            benefit('check', 'Đặt cọc', '[Số tiền] khi ký thỏa thuận đặt cọc.'),
            benefit('clock', 'Ký hợp đồng mua bán', '[Số]% giá trị căn hộ.'),
            benefit('star', 'Theo tiến độ xây dựng', '[Số] đợt, mỗi đợt [số]%.'),
            benefit('shield', 'Nhận nhà', '[Số]% còn lại, [số]% khi nhận sổ.'),
          ],
        },
      },
      {
        type: 'credentials',
        variant: 'badges',
        label: 'Pháp lý dự án',
        sample: {
          heading: 'Pháp lý dự án',
          items: [
            credential('licence', 'Giấy phép xây dựng', '[Cơ quan cấp]'),
            credential(
              'licence',
              'Văn bản đủ điều kiện bán nhà ở hình thành trong tương lai',
              '[Cơ quan cấp]',
            ),
          ],
        },
      },
      {
        type: 'location',
        variant: 'map_hours',
        label: 'Nhà mẫu',
        sample: {
          heading: 'Nhà mẫu và văn phòng bán hàng',
          items: [place('[Tên nhà mẫu]', 'Thứ 2 – Chủ nhật: 8:00 – 18:00')],
        },
      },
      {
        type: 'lead_form',
        variant: 'stacked',
        label: 'Form nhận bảng giá',
        sample: {
          heading: 'Nhận bảng giá đầy đủ',
          description:
            'Trong lời nhắn, bạn có thể cho biết loại căn quan tâm và ngân sách dự kiến.',
          showEmail: true,
          showMessage: true,
          submitLabel: 'Nhận bảng giá',
          successTitle: 'Đã nhận yêu cầu của bạn',
          successMessage: 'Chuyên viên sẽ gửi bảng giá và gọi lại trong giờ làm việc.',
        },
      },
      legalFooter('Chân trang · chủ đầu tư', false),
    ],
  },
  {
    id: 'kiem-tra-trinh-do',
    version: 1,
    updatedOn: WAVE_B_ON,
    name: 'Kiểm tra trình độ miễn phí',
    description:
      'Bài kiểm tra trình độ miễn phí, các bước, giáo viên, lịch khai giảng và form đăng ký.',
    details:
      'Cho trung tâm ngoại ngữ, luyện thi: mời học viên làm bài kiểm tra trình độ miễn phí, các bước sau khi kiểm tra, giáo viên, các khóa học kèm học phí và form đăng ký lịch kiểm tra.',
    goal: 'lead',
    industry: 'education',
    style: 'calm',
    motion: 'smooth',
    themePresetId: 'porcelain',
    designStyle: 'vietnam',
    sections: [
      navbar('Đăng ký kiểm tra', 'Thanh điều hướng · nút đăng ký kiểm tra'),
      {
        type: 'hero',
        variant: 'split',
        label: 'Hero · kiểm tra trình độ miễn phí',
        sample: {
          eyebrow: 'Miễn phí · khoảng [số] phút',
          heading: 'Biết trình độ hiện tại trước khi chọn khóa học',
          subheading:
            'Làm bài kiểm tra tại [Tên trung tâm] hoặc trực tuyến. Giáo viên chấm và nói rõ điểm mạnh, điểm cần luyện.',
          primaryCta: cta('Đăng ký kiểm tra'),
          image: sampleImage('lop-hoc'),
        },
      },
      {
        type: 'benefits',
        variant: 'steps',
        label: 'Các bước kiểm tra',
        sample: {
          heading: 'Kiểm tra gồm những gì',
          items: [
            benefit('clock', 'Đặt lịch', 'Chọn giờ làm bài tại trung tâm hoặc trực tuyến.'),
            benefit('check', 'Làm bài', 'Nghe, đọc, viết và nói chuyện ngắn với giáo viên.'),
            benefit('star', 'Nhận kết quả', 'Giáo viên giải thích kết quả và gợi ý lộ trình học.'),
          ],
        },
      },
      {
        type: 'team',
        variant: 'cards',
        label: 'Giáo viên',
        sample: {
          heading: 'Giáo viên của trung tâm',
          intro: 'Giáo viên chấm bài và tư vấn lộ trình cho bạn.',
          items: [
            member('Giáo viên', '[Bằng cấp, chứng chỉ giảng dạy]', '', '[Số] năm giảng dạy.'),
            member('Giáo viên', '[Bằng cấp, chứng chỉ giảng dạy]', '', '[Số] năm giảng dạy.'),
            member('Giáo viên', '[Bằng cấp, chứng chỉ giảng dạy]', '', '[Số] năm giảng dạy.'),
          ],
        },
      },
      {
        type: 'pricing',
        variant: 'list',
        label: 'Khóa học và học phí',
        sample: {
          heading: 'Khóa học và học phí',
          items: [
            priceItem('[Tên khóa học 1]', 'khóa [số] buổi', '[Lịch học, sĩ số lớp]'),
            priceItem('[Tên khóa học 2]', 'khóa [số] buổi', '[Lịch học, sĩ số lớp]'),
            priceItem('[Tên khóa học 3]', 'khóa [số] buổi', '[Lịch học, sĩ số lớp]'),
          ],
          note: 'Khai giảng [ngày]. Học phí đã gồm tài liệu.',
        },
      },
      {
        type: 'testimonials',
        variant: 'cards',
        label: 'Cảm nhận học viên',
        sample: {
          heading: 'Học viên nói gì',
          items: [
            realTestimonial('một học viên', 'Học viên khóa [tên khóa]'),
            realTestimonial('một phụ huynh', 'Phụ huynh học viên'),
            realTestimonial('một học viên luyện thi', 'Học viên luyện thi'),
          ],
        },
      },
      {
        type: 'lead_form',
        variant: 'stacked',
        label: 'Form đăng ký kiểm tra',
        sample: {
          heading: 'Đăng ký kiểm tra trình độ',
          description:
            'Trong lời nhắn, bạn có thể cho biết mục tiêu học và muốn làm bài tại trung tâm hay trực tuyến.',
          showEmail: true,
          showMessage: true,
          submitLabel: 'Đăng ký',
          successTitle: 'Đã nhận đăng ký của bạn',
          successMessage: 'Trung tâm sẽ gọi lại để hẹn giờ kiểm tra.',
        },
      },
      footer,
    ],
  },
  {
    id: 'phong-tap-tap-thu',
    version: 1,
    updatedOn: WAVE_B_ON,
    name: 'Tập thử 3 buổi',
    description:
      'Ưu đãi tập thử 3 buổi có số suất, huấn luyện viên, các gói tập, phòng tập và form.',
    details:
      'Cho phòng tập mời khách mới tập thử: 3 buổi tập thử có số suất, mỗi buổi có gì, huấn luyện viên, các gói tập sau khi thử, hình phòng tập và form đăng ký.',
    goal: 'promo',
    industry: 'fitness',
    style: 'bold',
    motion: 'lively',
    themePresetId: 'steel',
    designStyle: 'vietnam',
    sections: [
      navbarOffer(
        'Đăng ký tập thử',
        'Thanh điều hướng · dòng ưu đãi và nút đăng ký',
        'Tập thử 3 buổi · còn [số] suất',
      ),
      {
        type: 'hero',
        variant: 'split',
        label: 'Hero · tập thử 3 buổi',
        sample: {
          eyebrow: 'Dành cho người mới · [Tên phòng tập]',
          heading: 'Tập thử 3 buổi trước khi quyết định',
          subheading:
            'Huấn luyện viên đo chỉ số, hướng dẫn kỹ thuật và lên bài tập vừa sức trong 3 buổi đầu.',
          primaryCta: cta('Đăng ký tập thử'),
          image: sampleImage('phong-tap'),
        },
      },
      offer('slots', 'Ưu đãi · số suất tập thử', {
        name: '3 buổi tập thử cho người mới',
        value: '[Giá 3 buổi tập thử]',
        conditions: 'Mỗi người một lần. Dùng trong [số] ngày kể từ buổi đầu.',
        gifts: [{ text: 'Đo chỉ số cơ thể' }, { text: 'Khăn và nước uống' }],
        button: 'Giữ suất tập thử',
      }),
      {
        type: 'benefits',
        variant: 'steps',
        label: '3 buổi tập thử',
        sample: {
          heading: '3 buổi tập thử có gì',
          items: [
            benefit('check', 'Buổi 1', 'Đo chỉ số, hỏi mục tiêu và làm quen máy tập.'),
            benefit('heart', 'Buổi 2', 'Tập theo bài huấn luyện viên lên, chỉnh kỹ thuật.'),
            benefit('star', 'Buổi 3', 'Tập thử lớp nhóm và nhận gợi ý lịch tập.'),
          ],
        },
      },
      {
        type: 'team',
        variant: 'cards',
        label: 'Huấn luyện viên',
        sample: {
          heading: 'Huấn luyện viên',
          intro: 'Người hướng dẫn bạn trong 3 buổi tập thử.',
          items: [
            member('Huấn luyện viên', '[Chứng chỉ huấn luyện]', '', '[Số] năm huấn luyện.'),
            member('Huấn luyện viên', '[Chứng chỉ huấn luyện]', '', '[Số] năm huấn luyện.'),
          ],
        },
      },
      {
        type: 'pricing',
        variant: 'tiers',
        label: 'Các gói tập',
        sample: {
          heading: 'Gói tập sau khi thử',
          items: [
            priceItem('1 tháng', 'tháng', 'Phòng máy và lớp nhóm'),
            priceItem(
              '6 tháng',
              '6 tháng',
              'Phòng máy, lớp nhóm, [số] buổi với huấn luyện viên',
              true,
            ),
            priceItem('12 tháng', '12 tháng', 'Phòng máy, lớp nhóm, [số] buổi với huấn luyện viên'),
          ],
          note: 'Giá đã gồm VAT.',
        },
      },
      {
        type: 'gallery',
        variant: 'carousel',
        label: 'Hình phòng tập',
        sample: {
          heading: 'Phòng tập',
          items: photos('Khu tạ', 'Khu cardio', 'Phòng lớp nhóm'),
        },
      },
      {
        type: 'lead_form',
        variant: 'stacked',
        label: 'Form đăng ký tập thử',
        sample: {
          heading: 'Đăng ký tập thử 3 buổi',
          description: 'Trong lời nhắn, bạn có thể cho biết mục tiêu tập và khung giờ thường rảnh.',
          showMessage: true,
          submitLabel: 'Đăng ký',
          successTitle: 'Đã nhận đăng ký của bạn',
          successMessage: 'Phòng tập sẽ gọi lại để hẹn buổi tập đầu tiên.',
        },
      },
      footer,
    ],
  },
  {
    id: 'dien-mat-troi-khao-sat',
    version: 2,
    updatedOn: WAVE_B_ON,
    name: 'Khảo sát điện mặt trời áp mái',
    description:
      'Khảo sát mái miễn phí, các bước lắp đặt, gói công suất, trả góp, công trình và form.',
    details:
      'Cho đơn vị lắp điện mặt trời áp mái: khảo sát mái nhà miễn phí, các bước từ khảo sát đến đấu nối, các gói công suất, trả góp ghi rõ tổng chi phí, công trình đã lắp và form hẹn khảo sát.',
    goal: 'lead',
    industry: 'home_services',
    style: 'calm',
    motion: 'smooth',
    themePresetId: 'mint',
    designStyle: 'vietnam',
    sections: [
      navbar('Hẹn khảo sát', 'Thanh điều hướng · nút hẹn khảo sát'),
      {
        type: 'hero',
        variant: 'split',
        label: 'Hero · khảo sát mái miễn phí',
        sample: {
          eyebrow: 'Điện mặt trời áp mái · [khu vực]',
          heading: 'Khảo sát mái nhà miễn phí, biết trước số tiền điện có thể giảm',
          subheading:
            'Kỹ sư đến xem mái, hướng nắng và hóa đơn điện, rồi gửi phương án công suất kèm chi phí.',
          primaryCta: cta('Hẹn khảo sát'),
          image: sampleImage('dien-mat-troi'),
        },
      },
      {
        type: 'benefits',
        variant: 'steps',
        label: 'Các bước lắp đặt',
        sample: {
          heading: 'Từ khảo sát đến khi có điện',
          items: [
            benefit(
              'check',
              'Khảo sát',
              'Xem mái, hướng nắng và hóa đơn điện [số] tháng gần nhất.',
            ),
            benefit('star', 'Phương án', 'Công suất đề xuất, chi phí và ước tính sản lượng.'),
            benefit('clock', 'Lắp đặt', 'Lắp trong khoảng [số] ngày tùy công suất.'),
            benefit(
              'shield',
              'Đấu nối và bảo hành',
              'Làm thủ tục với điện lực, bàn giao sổ bảo hành.',
            ),
          ],
        },
      },
      {
        type: 'pricing',
        variant: 'tiers',
        label: 'Các gói công suất',
        sample: {
          heading: 'Gói công suất tham khảo',
          items: [
            priceItem('3 kWp', 'trọn gói', 'Hợp hộ dùng khoảng [số] kWh mỗi tháng'),
            priceItem('5 kWp', 'trọn gói', 'Hợp hộ dùng khoảng [số] kWh mỗi tháng', true),
            priceItem('10 kWp', 'trọn gói', 'Hợp nhà xưởng nhỏ, cửa hàng'),
          ],
          note: 'Giá tham khảo, chi phí chính thức gửi sau khi khảo sát.',
        },
      },
      {
        type: 'pricing',
        variant: 'installment',
        label: 'Trả góp',
        sample: {
          heading: 'Lắp trước, trả dần',
          items: [installmentItem('Gói 5 kWp', 'Tấm pin, biến tần, khung giá đỡ và lắp đặt')],
          note: 'Trả góp qua [đơn vị cho trả góp], duyệt theo hồ sơ.',
        },
      },
      {
        type: 'gallery',
        variant: 'grid',
        label: 'Công trình đã lắp',
        sample: {
          heading: 'Công trình đã lắp',
          items: photos(
            '[Công suất, loại mái, quận]',
            '[Công suất, loại mái, quận]',
            '[Công suất, loại mái, quận]',
          ),
        },
      },
      {
        type: 'faq',
        variant: 'accordion',
        label: 'Câu hỏi thường gặp',
        sample: {
          items: [
            faq(
              'Mái tôn có lắp được không?',
              'Được. Kỹ sư kiểm tra kết cấu mái khi khảo sát và chọn khung phù hợp.',
            ),
            faq(
              'Bao lâu thì hoàn vốn?',
              'Tùy lượng điện dùng và công suất lắp. Phương án sau khảo sát có ước tính để bạn tự tính.',
            ),
            faq(
              'Bảo hành thế nào?',
              'Tấm pin [số] năm, biến tần [số] năm, thi công [số] năm theo hợp đồng.',
            ),
          ],
        },
      },
      {
        type: 'lead_form',
        variant: 'stacked',
        label: 'Form hẹn khảo sát',
        sample: {
          heading: 'Hẹn khảo sát mái nhà',
          description:
            'Trong lời nhắn, bạn có thể cho biết loại mái, diện tích mái và tiền điện mỗi tháng.',
          showMessage: true,
          submitLabel: 'Hẹn khảo sát',
          successTitle: 'Đã nhận yêu cầu của bạn',
          successMessage: 'Kỹ sư sẽ gọi lại để hẹn ngày khảo sát.',
        },
      },
      legalFooter('Chân trang · thông tin công ty', false),
    ],
  },
  {
    id: 'nha-hang-dat-ban',
    version: 1,
    updatedOn: WAVE_B_ON,
    name: 'Thực đơn và đặt bàn',
    description:
      'Giới thiệu quán, thực đơn kèm giá, hình món, chi nhánh và nút gọi, nhắn Zalo đặt bàn.',
    details:
      'Trang giới thiệu cho nhà hàng, quán ăn: câu chuyện của quán, thực đơn kèm giá, hình món và không gian, các chi nhánh với giờ mở cửa và nút gọi hoặc nhắn Zalo để đặt bàn.',
    goal: 'product',
    industry: 'food_beverage',
    style: 'calm',
    motion: 'playful',
    themePresetId: 'terracotta',
    designStyle: 'vietnam',
    sections: [
      navbar('Đặt bàn', 'Thanh điều hướng · nút đặt bàn'),
      {
        type: 'hero',
        variant: 'split',
        label: 'Hero · giới thiệu quán',
        sample: {
          eyebrow: '[Tên quán] · từ [năm]',
          heading: 'Món nhà nấu, bàn đủ chỗ cho cả gia đình',
          subheading:
            'Thực đơn đổi theo mùa, nguyên liệu mua mỗi sáng ở [chợ, vùng]. Đặt bàn trước cho nhóm từ [số] người.',
          primaryCta: cta('Đặt bàn'),
          image: sampleImage('ban-an'),
        },
      },
      {
        type: 'pricing',
        variant: 'list',
        label: 'Thực đơn',
        sample: {
          heading: 'Thực đơn',
          items: [
            priceItem('[Món khai vị]', 'đĩa', '[Nguyên liệu chính, cách làm]'),
            priceItem('[Món chính 1]', 'phần', '[Nguyên liệu chính, cách làm]'),
            priceItem('[Món chính 2]', 'phần', '[Nguyên liệu chính, cách làm]'),
            priceItem('[Món lẩu]', 'nồi', '[Nguyên liệu chính, cho mấy người]'),
          ],
          note: 'Giá chưa gồm VAT. Thực đơn đổi theo mùa.',
        },
      },
      {
        type: 'gallery',
        variant: 'bento',
        label: 'Hình món và không gian',
        sample: {
          heading: 'Món ăn và không gian',
          items: photos(
            '[Tên món]',
            '[Tên món]',
            '[Tên món]',
            'Không gian tầng trệt',
            'Phòng riêng',
          ),
        },
      },
      {
        type: 'testimonials',
        variant: 'cards',
        label: 'Cảm nhận thực khách',
        sample: {
          heading: 'Thực khách nói gì',
          items: [
            realTestimonial('một thực khách', 'Thực khách'),
            realTestimonial('một khách đặt tiệc', 'Khách đặt tiệc'),
            realTestimonial('một khách quen', 'Khách quen'),
          ],
        },
      },
      {
        type: 'location',
        variant: 'branches',
        label: 'Chi nhánh',
        sample: {
          heading: 'Chi nhánh',
          items: [
            place('[Chi nhánh 1]', 'Mỗi ngày: 10:00 – 22:00'),
            place('[Chi nhánh 2]', 'Mỗi ngày: 10:00 – 22:00'),
          ],
        },
      },
      {
        type: 'quick_contact',
        variant: 'sticky_bar',
        label: 'Thanh Gọi / Zalo dính đáy',
        sample: {
          heading: 'Đặt bàn',
          text: 'Gọi hoặc nhắn Zalo, quán trả lời từ [giờ] đến [giờ].',
          call: { label: 'Gọi đặt bàn', link: { kind: 'phone', phone: '' } },
          zalo: { label: 'Nhắn Zalo', link: { kind: 'zalo', phone: '' } },
        },
      },
      footer,
    ],
  },
];

export function findSystemTemplate(id: string): SystemTemplate | undefined {
  return systemTemplates.find((template) => template.id === id);
}

/**
 * Where the page's buttons lead: its lead form, or else its call and Zalo buttons, the way the
 * goal blueprints send the Hero button to the form (ADR-016).
 */
const CONTACT_TYPES: readonly SectionType[] = ['lead_form', 'quick_contact'];

/**
 * Content paths of the buttons that lead to the contact section: the navigation bar, the Hero's
 * main button, the offer's button (TP9) and the call-to-action band (ADR-037), so no template opens
 * with a button that leads nowhere.
 */
const CONTACT_BUTTON_PATHS: Partial<Record<SectionType, string>> = {
  navbar: 'cta.link',
  hero: 'primaryCta.link',
  offer: 'cta.link',
  cta_band: 'cta.link',
};

export function templateHasForm(template: Pick<SystemTemplate, 'sections'>): boolean {
  return template.sections.some((section) => section.type === 'lead_form');
}

/** The style's color scheme of each section, in page order. */
function schemesOf(template: Pick<SystemTemplate, 'sections' | 'style'>) {
  return pageStyleSchemes(
    template.style,
    template.sections.map((section) => section.type),
  );
}

/**
 * The sample image each section shows, in page order: the asset id of its first image field
 * holding one, null for a section without. The thumbnail of board 17 draws it in the section's
 * band.
 */
export function templateSampleImageIds(
  template: Pick<SystemTemplate, 'sections'>,
): (string | null)[] {
  return template.sections.map((entry) => {
    const instance = createSectionInstance(entry.type, entry.variant, 'sample');
    const section = { ...instance, content: { ...instance.content, ...entry.sample } };
    const samples = samplePathsOf(section);
    const image = collectLeaves(section).find(
      (leaf) => leaf.field.kind === 'image' && samples.includes(leaf.path),
    );
    return image === undefined ? null : imageAssetId(image.value);
  });
}

function imageAssetId(value: unknown): string | null {
  const image = imageRefSchema.safeParse(value);
  return image.success ? image.data.assetId : null;
}

/** The outline of board 18 and what the thumbnail of board 17 draws. */
export function templateSections(
  template: Pick<SystemTemplate, 'sections' | 'style'>,
): TemplateSection[] {
  const schemes = schemesOf(template);
  return template.sections.map((section, index) => ({
    type: section.type,
    variant: section.variant,
    colorScheme: schemes[index] ?? 'light',
    label: section.label,
  }));
}

/**
 * The draft a template starts: its sections with fresh ids from `newId`, its sample copy, every
 * text marked as sample, the navigation, Hero and band buttons leading to the contact section, and
 * its motion style.
 * The caller parses it with the registry before storing it, as for every composition.
 */
export function buildCompositionFromTemplate(
  template: Pick<SystemTemplate, 'sections' | 'style' | 'motion'>,
  newId: () => string,
): Composition {
  const schemes = schemesOf(template);
  // Ids first, in page order, so the buttons can lead to a section placed after them.
  const ids = template.sections.map(() => newId());
  const contactType = CONTACT_TYPES.find((type) =>
    template.sections.some((section) => section.type === type),
  );
  const contactIndex = template.sections.findIndex((section) => section.type === contactType);
  const contactId = contactIndex === -1 ? null : (ids[contactIndex] ?? null);
  // A menu item names its section by type and place among that type's sections (ADR-039).
  const idOf = (target: SectionType, nth: number): string => {
    const index = template.sections
      .map((section, position) => (section.type === target ? position : -1))
      .filter((position) => position !== -1)[nth - 1];
    return index === undefined ? '' : (ids[index] ?? '');
  };
  return {
    version: 1,
    motion: { ...DEFAULT_PAGE_MOTION, style: template.motion },
    sections: template.sections.map((entry, index): SectionInstance => {
      const id = ids[index];
      if (id === undefined) {
        throw new Error(`No section id for position ${index}`);
      }
      const instance = createSectionInstance(entry.type, entry.variant, id);
      let content: Record<string, unknown> = { ...instance.content, ...entry.sample };
      const buttonPath = CONTACT_BUTTON_PATHS[entry.type];
      if (contactId !== null && buttonPath !== undefined) {
        content = setAtPath(content, buttonPath, { kind: 'section', sectionId: contactId });
      }
      if (entry.menu !== undefined) {
        content = {
          ...content,
          links: entry.menu.map((item) => ({
            link: {
              label: item.label,
              link: { kind: 'section', sectionId: idOf(item.target, item.nth ?? 1) },
            },
          })),
        };
      }
      return {
        ...instance,
        colorScheme: schemes[index] ?? instance.colorScheme,
        content,
        samplePaths: samplePathsOf({ type: entry.type, variant: entry.variant, content }),
      };
    }),
  };
}

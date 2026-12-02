import {
  type Composition,
  DEFAULT_PAGE_MOTION,
  type MotionStyle,
  type PageGoal,
  type PageStyle,
  type SectionInstance,
  type SectionType,
  type TemplateDesignStyle,
  type TemplateIndustry,
  type TemplateSection,
  type ThemePresetId,
} from '@plp/contracts';
import { pageStyleSchemes } from './blueprints.js';
import { setAtPath } from './paths.js';
import { createSectionInstance, samplePathsOf } from './registry.js';
import { benefit, faq, type SampleSection, testimonial } from './sample-sections.js';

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

const footer: SampleSection = {
  type: 'footer',
  variant: 'basic',
  label: 'Chân trang · địa chỉ, giờ mở cửa',
  sample: {
    address: '[Số nhà, đường, phường, quận, tỉnh/thành]',
    phone: '[Số điện thoại]',
    hours: '8:00–20:00 mỗi ngày',
  },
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

const UPDATED_ON = '2026-12-02';

/*
 * Every text is sample text the publish checks remind to replace, and no section has an image: the
 * frames stay empty until the user picks the site's own photos (ADR-030). Only section types and
 * variants of the registry are used; `templates.spec.ts` parses each template with it.
 *
 * The copy is usable as it stands (ADR-037): what only the business knows sits in square brackets,
 * no sentence tells the user what to write, nothing promises a result or claims to be the best,
 * and a testimonial is a frame for a customer's own words.
 */
export const systemTemplates: readonly SystemTemplate[] = [
  {
    id: 'nha-khoa-uu-dai',
    version: 3,
    updatedOn: UPDATED_ON,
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
      navbar('Đặt lịch', 'Thanh điều hướng · nút đặt lịch'),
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
    version: 3,
    updatedOn: UPDATED_ON,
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
      navbar('Liên hệ', 'Thanh điều hướng · nút liên hệ'),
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
    version: 3,
    updatedOn: UPDATED_ON,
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
      navbar('Đặt lịch', 'Thanh điều hướng · nút đặt lịch'),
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
    version: 3,
    updatedOn: UPDATED_ON,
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
      navbar('Học thử', 'Thanh điều hướng · nút học thử'),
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
    version: 3,
    updatedOn: UPDATED_ON,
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
    version: 3,
    updatedOn: UPDATED_ON,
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
    version: 3,
    updatedOn: UPDATED_ON,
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
    version: 3,
    updatedOn: UPDATED_ON,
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
    version: 3,
    updatedOn: UPDATED_ON,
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
    version: 1,
    updatedOn: UPDATED_ON,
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
      navbar('Gọi thợ', 'Thanh điều hướng · nút gọi thợ'),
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
    version: 1,
    updatedOn: UPDATED_ON,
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
      navbar('Nhận báo giá', 'Thanh điều hướng · nút nhận báo giá'),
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
    version: 1,
    updatedOn: UPDATED_ON,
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
      navbar('Đăng ký lái thử', 'Thanh điều hướng · nút đăng ký'),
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
    version: 1,
    updatedOn: UPDATED_ON,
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
      navbar('Nhận vé', 'Thanh điều hướng · nút nhận vé'),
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
    version: 1,
    updatedOn: UPDATED_ON,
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
      navbar('Nhận bảng giá', 'Thanh điều hướng · nút nhận bảng giá'),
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
 * main button and the call-to-action band (ADR-037), so no template opens with a button that leads
 * nowhere.
 */
const CONTACT_BUTTON_PATHS: Partial<Record<SectionType, string>> = {
  navbar: 'cta.link',
  hero: 'primaryCta.link',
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
      return {
        ...instance,
        colorScheme: schemes[index] ?? instance.colorScheme,
        content,
        samplePaths: samplePathsOf({ type: entry.type, variant: entry.variant, content }),
      };
    }),
  };
}

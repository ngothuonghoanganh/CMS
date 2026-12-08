import type { ImageRef } from '@plp/contracts';

/**
 * The sample images of the system templates (ADR-038, TP8): illustrations PLP draws itself, as SVG
 * in the API's repository, of places and things, never of people. The API renders each to WebP at
 * build time and keeps it in the storage under `public/system/samples/`; a page made from a
 * template gets its own copy, an asset of its site. Only pages made on PLP use them.
 *
 * A template names an image by its key. In a template's content the image holds the image's fixed
 * asset id: an ObjectId with a zero timestamp, which no uploaded asset ever has, so previews find
 * it and making a page swaps it for the site's copy.
 */
export interface SampleImage {
  /** Kebab-case; also the name of its SVG and WebP files. */
  key: string;
  assetId: string;
  width: number;
  height: number;
  /** The description every use starts with: what the illustration shows. */
  alt: string;
}

/** Hero images: 4:3, the size the Hero's image field recommends. */
const HERO = { width: 1200, height: 900 } as const;

const entries = [
  ['nha-khoa', 'Minh họa phòng nha: ghế nha khoa, đèn khám và tủ dụng cụ'],
  ['dong-y', 'Minh họa tủ thuốc đông y: hũ thảo dược, cối giã và ấm sắc thuốc'],
  ['lop-hoc', 'Minh họa lớp học: bảng, bàn học, sách vở và chậu cây'],
  ['hoc-truc-tuyen', 'Minh họa góc học trực tuyến: máy tính xách tay, tai nghe và sổ ghi chép'],
  ['can-ho', 'Minh họa khu căn hộ: các tòa nhà cao tầng, cây xanh và hồ bơi'],
  ['ban-an', 'Minh họa bàn ăn nhà hàng: các món ăn, bát đũa và đèn treo'],
  ['banh-ca-phe', 'Minh họa tiệm bánh: tách cà phê, bánh ngọt và quầy kính'],
  ['phong-tap', 'Minh họa phòng tập: tạ đơn, ghế tập, thảm và chai nước'],
  ['phong-yoga', 'Minh họa phòng yoga: thảm tập, gối thiền, cây xanh và cửa sổ sáng'],
  ['sua-chua', 'Minh họa dụng cụ sửa chữa: hộp đồ nghề, cờ lê, tua vít và thang'],
  ['phong-khach', 'Minh họa phòng khách: sofa, đèn cây, kệ gỗ và tranh treo tường'],
  ['o-to', 'Minh họa xe ô tô con màu đỏ trong phòng trưng bày'],
  ['homestay-nhat', 'Minh họa phòng kiểu Nhật: chiếu tatami, bàn thấp, cửa giấy và cành đào'],
  ['bai-bien', 'Minh họa bãi biển: cát, ô che nắng, hàng dừa và biển xanh'],
  ['spa', 'Minh họa phòng spa: giường trị liệu, khăn gấp, đá nóng và nến thơm'],
  ['dien-mat-troi', 'Minh họa mái nhà lắp tấm pin mặt trời dưới trời nắng'],
] as const;

export type SampleImageKey = (typeof entries)[number][0];

/** Fixed asset id of the n-th sample image (from 1): a zero timestamp, then the number. */
function sampleAssetId(n: number): string {
  return n.toString(16).padStart(24, '0');
}

export const sampleImages: readonly SampleImage[] = entries.map(([key, alt], index) => ({
  key,
  assetId: sampleAssetId(index + 1),
  ...HERO,
  alt,
}));

const byKey = new Map(sampleImages.map((image) => [image.key, image]));
const byAssetId = new Map(sampleImages.map((image) => [image.assetId, image]));

/** The sample image with this asset id, if it is one. */
export function sampleImageByAssetId(assetId: string): SampleImage | undefined {
  return byAssetId.get(assetId);
}

export function isSampleAssetId(assetId: string | null): boolean {
  return assetId !== null && byAssetId.has(assetId);
}

/** An image field's value showing the sample image `key`, with its description. */
export function sampleImage(key: SampleImageKey): ImageRef {
  const image = byKey.get(key);
  if (image === undefined) {
    throw new Error(`No sample image "${key}"`);
  }
  return { assetId: image.assetId, alt: image.alt, decorative: false };
}

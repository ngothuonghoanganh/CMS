import { describe, expect, it } from 'vitest';
import { riskyClaimsIn } from './claims.js';

describe('riskyClaimsIn', () => {
  it('finds superlatives, promised results and guarantees, in order and once each', () => {
    expect(
      riskyClaimsIn('Nha khoa uy tín nhất Quận 3, niềng răng không đau, cam kết hiệu quả 100%'),
    ).toEqual(['uy tín nhất', 'không đau', 'cam kết', '100%']);
    expect(riskyClaimsIn('Giá rẻ nhất, rẻ nhất thật sự')).toEqual(['rẻ nhất']);
    expect(riskyClaimsIn('Spa số 1 Sài Gòn, hàng đầu về trị mụn dứt điểm')).toEqual([
      'số 1',
      'hàng đầu',
      'dứt điểm',
    ]);
    expect(riskyClaimsIn('Trung tâm duy nhất có lớp 1 kèm 1')).toEqual(['duy nhất']);
  });

  it('ignores case and the form of the diacritics', () => {
    expect(riskyClaimsIn('TỐT NHẤT')).toEqual(['tốt nhất']);
    // "ố" written as "o" + combining marks still matches once composed.
    expect(riskyClaimsIn('tốt nhất')).toEqual(['tốt nhất']);
  });

  it('matches whole words only', () => {
    expect(riskyClaimsIn('Thống nhất lịch hẹn, nhất định gọi lại')).toEqual([]);
    expect(riskyClaimsIn('Số 10 Nguyễn Huệ, tầng 100')).toEqual([]);
    expect(riskyClaimsIn('Niềng có đau không?')).toEqual([]);
    expect(riskyClaimsIn('Sửa chữa máy lạnh tại nhà')).toEqual([]);
    expect(riskyClaimsIn('Ưu đãi cho 50 khách hàng đầu tiên')).toEqual([]);
    expect(riskyClaimsIn('Tiêu đề nói rõ lợi ích lớn nhất cho khách hàng')).toEqual([]);
  });

  it('finds nothing in plain service copy', () => {
    expect(
      riskyClaimsIn(
        'Bác sĩ khám, chụp phim và lên phác đồ ngay buổi đầu. Chi phí báo trước, chia nhỏ theo tháng.',
      ),
    ).toEqual([]);
    expect(riskyClaimsIn('')).toEqual([]);
  });
});

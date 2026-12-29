import { describe, expect, it } from 'vitest';
import { QUALITIES, qualityOf } from './quality';

describe('画質', () => {
  it('保存した 画質を 読み戻せる', () => {
    for (const quality of QUALITIES) expect(qualityOf(quality.id)).toBe(quality);
  });

  it.each([null, '', 'unknown'])('保存が %s なら きれいに なる', (id) => {
    expect(qualityOf(id).id).toBe('high');
  });

  it('下の 画質ほど 描く 点も 影も 少ない', () => {
    for (let i = 1; i < QUALITIES.length; i++) {
      expect(QUALITIES[i].maxPixelRatio).toBeLessThan(QUALITIES[i - 1].maxPixelRatio);
      expect(QUALITIES[i].shadowSize).toBeLessThan(QUALITIES[i - 1].shadowSize);
    }
  });
});

export interface Quality {
  id: string;
  name: string;
  note: string;
  maxPixelRatio: number;
  /** 影の 細かさ（px）。0 なら 影を 描かない */
  shadowSize: number;
}

export const QUALITIES: Quality[] = [
  { id: 'high', name: 'きれい', note: 'いちばん 細かく 映す', maxPixelRatio: 2, shadowSize: 2048 },
  { id: 'normal', name: 'ふつう', note: '少し あらい かわりに 軽い', maxPixelRatio: 1.5, shadowSize: 1024 },
  { id: 'light', name: 'かるい', note: '影なし。途中で 落ちる ときは これ', maxPixelRatio: 1, shadowSize: 0 },
];

export const qualityOf = (id: string | null): Quality => QUALITIES.find((q) => q.id === id) ?? QUALITIES[0];

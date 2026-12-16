export const clips = {
  sofa: { name: 'Sofaen', duration: 20 },
  parka: { name: 'Parkas', duration: 12 },
  jacket: { name: 'Jakke', duration: 6 },
  raise: { name: 'Oppjustert', duration: 8 },
};
export type Clip = keyof typeof clips;
export type View = { angle: number; zoom: number; light: number };
export const initial: View = { angle: 0, zoom: 100, light: 100 };
export const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));

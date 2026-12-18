/** Plain colour words a shopper would use in a product title. */
const NAMED: [string, [number, number, number]][] = [
  ["black", [20, 20, 22]],
  ["charcoal", [60, 62, 66]],
  ["grey", [128, 128, 128]],
  ["light grey", [200, 200, 200]],
  ["white", [245, 245, 245]],
  ["ivory", [238, 232, 214]],
  ["beige", [214, 196, 160]],
  ["camel", [190, 145, 95]],
  ["brown", [110, 70, 45]],
  ["navy", [28, 38, 80]],
  ["blue", [45, 95, 190]],
  ["light blue", [150, 190, 230]],
  ["denim blue", [80, 110, 150]],
  ["teal", [30, 120, 120]],
  ["green", [50, 130, 70]],
  ["olive", [110, 110, 55]],
  ["sage", [150, 170, 140]],
  ["yellow", [235, 205, 60]],
  ["mustard", [200, 160, 40]],
  ["orange", [230, 120, 40]],
  ["red", [200, 35, 40]],
  ["burgundy", [110, 25, 45]],
  ["pink", [235, 150, 175]],
  ["blush", [235, 200, 200]],
  ["purple", [110, 60, 140]],
  ["lavender", [185, 170, 215]],
];

/** Nearest named colour by a simple perceptual-ish weighted RGB distance. */
export function nameColor([r, g, b]: [number, number, number]): string {
  let best = NAMED[0][0], bestD = Infinity;
  for (const [name, [R, G, B]] of NAMED) {
    const rm = (r + R) / 2;
    const d = (2 + rm / 256) * (r - R) ** 2 + 4 * (g - G) ** 2 + (2 + (255 - rm) / 256) * (b - B) ** 2;
    if (d < bestD) { bestD = d; best = name; }
  }
  return best;
}

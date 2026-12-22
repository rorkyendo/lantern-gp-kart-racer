// Six pickup items. Roulette weights lean toward comebacks: the further
// back you run, the stronger the roll; leaders mostly get defence.
export const ITEMS = {
  ember:  { name: "Ember Boost",  icon: "🔥", color: "#ff7a2f", blurb: "2s of flame boost" },
  shield: { name: "Paper Shield", icon: "🛡", color: "#7fd4ff", blurb: "Blocks one hit" },
  ink:    { name: "Ink Slick",    icon: "🖤", color: "#9b7bff", blurb: "Drop behind you" },
  magnet: { name: "Coin Magnet",  icon: "🧲", color: "#ffd94d", blurb: "Pulls coins, +speed" },
  gust:   { name: "Gust Horn",    icon: "📯", color: "#8dff9a", blurb: "Spins the kart ahead" },
  star:   { name: "Lantern Star", icon: "⭐", color: "#ffe95e", blurb: "6s invincible + fast" },
};

export function rollItem(rng, position, fieldSize) {
  const back = fieldSize <= 1 ? 0 : (position - 1) / (fieldSize - 1); // 0 leader, 1 last
  const weights = [
    ["ember", 26],
    ["shield", 22 - back * 10],
    ["ink", 18 - back * 8],
    ["magnet", 14],
    ["gust", 6 + back * 16],
    ["star", 2 + back * back * 20],
  ];
  let total = weights.reduce((sum, [, w]) => sum + w, 0);
  let roll = rng.next() * total;
  for (const [id, w] of weights) {
    roll -= w;
    if (roll <= 0) return id;
  }
  return "ember";
}

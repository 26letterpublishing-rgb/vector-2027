// Cart Mart's banner (Jason, 2026-11-30): a different one each time the shop
// opens, never the same twice in a row. Each is [headline, small line].
// Ideas from Claude Code, picked and cut by Jason, plus Jason's own.
export const CART_MART_BANNERS = [
  ["Happy Everything Days!", "Drone delivery so fast, it's basically a hug. 🤗"],
  ["We Already Packed It.", "Our forecasts say you'll order this by Thursday. Save yourself the suspense."],
  ["Spend Karma, Feel Karma.", "Every purchase is a good deed, technically."],
  ["Lowest Prices of the Fiscal Quarter!", "Prices may vary by district, owner and mood."],
  ["Customers Who Bought This Also Bought This.", "You. Twice. We noticed."],
  ["Now Delivering to Every District We Own!", "And several we're about to."],
  ["Your Cart Misses You.", "It's been 4 hours. It's starting to wonder."],
  ["Back-to-School Savings!", "Required smartphones for ages 6 and up, now in Crayon Blue."],
  ["Rated ★★★★★ by Our Own Reviews.", "Independent verification available for a small fee."],
  ["Now Serving All Earthlings!", "Every species, every district, the same great surcharge. 👽"],
  ["Out of Stock? Never.", "If it's gone, you didn't need it. Our forecasts agree."],
  ["Mech-Tested Packaging!", "Every box survives a 12-foot loader. Contents not tested."],
  ["Your Order Is Important to Us.", "Please hold. Your order is important to us."],
  ["Same Day. Same Hour. Same Minute.", "Order before you finish reading this. Too late."],
  ["Debt-Friendly Checkout!", "Can't afford it? Lease yourself for a month and it's yours."],
  ["Shop Local!", "Every local store is a Cart Mart now, so it's never been easier."],
  ["Gifts for Everyone You Know.", "We know who they are. We've already picked amounts."],
  ["Celebrate Nothing in Particular!", "It's a sale. You need a reason? We have 400."],
  ["The Drone Knows the Way.", "Even when you've moved. Especially when you've moved."],
  ["Bulk Bargains!", "A twelve-pack of anything. Literally anything. Choose later."],
  ["Picked Just for You.", "Based on your location, schedule, heart rate and that thing you said near your phone."],
  ["All-Weather Delivery!", "Rain, sleet or a private military conflict, your package arrives."],
  ["Archive Clearance Event!", "Gently used municipal records, now at consumer prices."],
  ["Subscribe & Save & Subscribe.", "Subscribe to Subscribe & Save. Save on subscribing."],
  ["Flash Sale: 0.4 Seconds Left!", "You missed it. There's another one. You'll miss that too."],
  ["We Were Here Before the Address Was.", "Some streets have new names. Our drones remember the old ones."],
  // Jason's (2026-11-30)
  ["404 error", null], // the small line is fresh gibberish each time
  ["Thank you for choosing Cart Mart!", "Not that you had a choice."],
  ["Try Cart Mart Prime!", "Everybody's doin' it!"],
  ["Delivered by happy drones directly to you.", "Drones no longer equipped with defense systems!"],
  ["Dynamic Pricing!", "If you can easily afford it, we can help make your decision economical!"],
  ["BUY NOW, HUMAN!", "...er, I mean... Won't you browse our lovely shop?"],
  ["Who needs Karma?", "We do! Buy stuff!"],
  ["We see you're out of toilet paper.", "Click here! <<TOILET PAPER OUT OF STOCK>>"],
  ["Please don't shop while intoxicated.", "Unless you are COOL!"],
  ["Now with 14% less hyboxinoids!", "*Give or take 14%"],
];

// Fresh gibberish for the 404 banner.
export function gibberish(rng = Math.random, length = 38) {
  const glyphs = "abcdefghijklmnopqrstuvwxyzQXZ0123456789#%&@$*?!/\\|~^";
  let out = "";
  for (let i = 0; i < length; i++) out += rng() < 0.14 ? " " : glyphs[Math.floor(rng() * glyphs.length)];
  return out.trim();
}

const LAST_KEY = "vector.cmBanner";

// Pick a banner, never the one shown last time. Returns { title, text }.
export function pickBanner(rng = Math.random) {
  let last = -1;
  try { last = Number(localStorage.getItem(LAST_KEY) ?? -1); } catch { /* storage blocked */ }
  let i = Math.floor(rng() * CART_MART_BANNERS.length);
  if (i === last) i = (i + 1 + Math.floor(rng() * (CART_MART_BANNERS.length - 1))) % CART_MART_BANNERS.length;
  try { localStorage.setItem(LAST_KEY, String(i)); } catch { /* storage blocked */ }
  const [title, text] = CART_MART_BANNERS[i];
  return { title, text: text ?? gibberish(rng), index: i };
}

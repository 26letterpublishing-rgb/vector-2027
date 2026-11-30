// Which tab is the GM (Jason, 2026-11-30: tabs on one computer kept asking to
// "restore" the GM session and taking the room from each other). A tab that
// runs a room as GM (the lobby, or its fight) answers "I'm the GM of ABCD";
// other tabs ask before offering to reopen the room as GM.
const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("vector-gm") : null;
let mine = () => null;

export function answerAsGm(getCode) { mine = getCode; }

channel?.addEventListener("message", (e) => {
  if (e.data?.ask && e.data.ask === mine()) channel.postMessage({ here: e.data.ask, nonce: e.data.nonce });
});

// Is another tab in this browser running room `code` as GM right now?
export function gmElsewhere(code, ms = 200) {
  if (!channel || !code) return Promise.resolve(false);
  return new Promise((resolve) => {
    const nonce = Math.random().toString(36).slice(2);
    const onReply = (e) => { if (e.data?.here === code && e.data.nonce === nonce) { channel.removeEventListener("message", onReply); resolve(true); } };
    channel.addEventListener("message", onReply);
    channel.postMessage({ ask: code, nonce });
    setTimeout(() => { channel.removeEventListener("message", onReply); resolve(false); }, ms);
  });
}

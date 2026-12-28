// Optional wallet connect with Privy (EXPERIMENTAL). The React part is bundled from apps/wallet (`make wallet-build`) into /wallet-bundle.js.
// Needs a PUBLIC Privy App ID in HEIRLINE_PRIVY_APP_ID. No secret is ever used or stored here.
const token = document.body.dataset.token;
const state = document.getElementById("wallet-state");
const cfg = await (await fetch("/api/config", { headers: { "x-heirline-token": token } })).json();

if (!cfg.privyAppId) {
  state.textContent = "Not configured (belum selesai): set HEIRLINE_PRIVY_APP_ID to a Privy App ID and restart. Everything else works without it.";
} else {
  state.textContent = "Loading Privy...";
  try {
    const { mountWallet } = await import("/wallet-bundle.js");
    mountWallet(document.getElementById("wallet-root"), cfg.privyAppId);
    state.textContent = "Sign in to see or create a Stellar wallet for the owner. Use http://localhost:<port> and make sure that address is allowed in your Privy dashboard.";
  } catch (e) {
    state.textContent = `Could not load Privy: ${e.message}. Run \`make wallet-build\` once. The rest of the page works without it.`;
  }
}

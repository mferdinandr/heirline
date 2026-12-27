// Optional wallet connect with Privy (EXPERIMENTAL, not tested against a live Privy app yet).
// Privy's Stellar wallets are documented for React only, so this loads React and Privy from esm.sh in the browser.
// It needs a PUBLIC Privy App ID in HEIRLINE_PRIVY_APP_ID. No secret is ever used or stored here.
const token = document.body.dataset.token;
const state = document.getElementById("wallet-state");
const cfg = await (await fetch("/api/config", { headers: { "x-heirline-token": token } })).json();

if (!cfg.privyAppId) {
  state.textContent = "Not configured (belum selesai): set HEIRLINE_PRIVY_APP_ID to a Privy App ID and restart. Everything else works without it.";
} else {
  state.textContent = "Loading Privy...";
  try {
    const deps = "deps=react@18.3.1,react-dom@18.3.1";
    const [React, { createRoot }, privy, ext] = await Promise.all([
      import("https://esm.sh/react@18.3.1"),
      import("https://esm.sh/react-dom@18.3.1/client"),
      import(`https://esm.sh/@privy-io/react-auth?${deps}`),
      import(`https://esm.sh/@privy-io/react-auth/extended-chains?${deps}`),
    ]);
    const h = React.createElement;
    const Wallet = () => {
      const { ready, authenticated, login, logout, user } = privy.usePrivy();
      const { createWallet } = ext.useCreateWallet();
      const [address, setAddress] = React.useState(null);
      const [msg, setMsg] = React.useState("");
      const existing = user?.linkedAccounts?.find((a) => a.type === "wallet" && a.chainType === "stellar")?.address;
      const shown = address ?? existing;
      if (!ready) return h("span", null, "Loading...");
      if (!authenticated) return h("button", { onClick: login }, "Connect with Privy");
      return h("div", null,
        h("p", null, shown ? `Stellar wallet: ${shown}` : "Signed in. No Stellar wallet yet."),
        !shown && h("button", { onClick: async () => { try { const { wallet } = await createWallet({ chainType: "stellar" }); setAddress(wallet.address); } catch (e) { setMsg(e.message); } } }, "Create Stellar wallet"),
        h("button", { onClick: logout }, "Disconnect"),
        h("span", null, msg));
    };
    createRoot(document.getElementById("wallet-root")).render(h(privy.PrivyProvider, { appId: cfg.privyAppId, config: { embeddedWallets: { createOnLogin: "off" } } }, h(Wallet)));
    state.textContent = "Privy loaded. Connect to see or create a Stellar wallet for the owner (testnet unless you fund it elsewhere).";
  } catch (e) {
    state.textContent = `Could not load Privy: ${e.message}. The rest of the page works without it.`;
  }
}

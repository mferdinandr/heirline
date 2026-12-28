// Bundled for the owner page (see build.mjs). Privy's Stellar wallets are documented for React only, so React lives here and nowhere else.
import React from "react";
import { createRoot } from "react-dom/client";
import { PrivyProvider, usePrivy } from "@privy-io/react-auth";
import { useCreateWallet } from "@privy-io/react-auth/extended-chains";

const h = React.createElement;

function Wallet() {
  const { ready, authenticated, login, logout, user } = usePrivy();
  const { createWallet } = useCreateWallet();
  const [address, setAddress] = React.useState(null);
  const [msg, setMsg] = React.useState("");
  const existing = user?.linkedAccounts?.find((a) => a.type === "wallet" && a.chainType === "stellar")?.address;
  const shown = address ?? existing;
  if (!ready) return h("span", null, "Loading...");
  if (!authenticated) return h("button", { onClick: login }, "Sign in with Privy");
  return h("div", null,
    h("p", null, shown ? `Your Stellar wallet: ${shown}` : "Signed in. You have no Stellar wallet yet."),
    !shown && h("button", { onClick: async () => { try { const { wallet } = await createWallet({ chainType: "stellar" }); setAddress(wallet.address); } catch (e) { setMsg(e.message); } } }, "Create my Stellar wallet"),
    h("button", { className: "quiet", onClick: logout }, "Sign out"),
    h("span", null, msg));
}

/** Renders the wallet panel into `el`. `appId` is the PUBLIC Privy App ID. */
export function mountWallet(el, appId) {
  createRoot(el).render(h(PrivyProvider, { appId, config: { embeddedWallets: { createOnLogin: "off" } } }, h(Wallet)));
}

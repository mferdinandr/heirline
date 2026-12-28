import "@mantine/core/styles.css";
import "./styles.css";
import React from "react";
import { createRoot } from "react-dom/client";
import { MantineProvider } from "@mantine/core";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { api } from "./api";
import { theme } from "./theme";
import { WalletConfig } from "./Wallet";
import Landing from "./pages/Landing";
import Owner from "./pages/Owner";
import Heir from "./pages/Heir";
import Notary from "./pages/Notary";

async function boot() {
  const cfg = await api<{ privyAppId: string | null }>("GET", "/api/config").catch(() => ({ privyAppId: null }));
  const appId = cfg.privyAppId || null;
  let Provider: React.ComponentType<{ children: React.ReactNode }> = ({ children }) => <>{children}</>;
  if (appId) {
    // Privy is a large bundle, so it is only fetched when an App ID is configured.
    const { PrivyProvider } = await import("@privy-io/react-auth");
    Provider = ({ children }) => <PrivyProvider appId={appId} config={{ loginMethods: ["wallet", "email", "google"], embeddedWallets: { createOnLogin: "off" } as never }}>{children}</PrivyProvider>;
  }
  createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
      <MantineProvider theme={theme} defaultColorScheme="light">
        <WalletConfig.Provider value={{ appId }}>
          <Provider>
            <BrowserRouter>
              <Routes>
                <Route path="/" element={<Landing />} />
                <Route path="/app" element={<Owner />} />
                <Route path="/heir" element={<Heir />} />
                <Route path="/notary" element={<Notary />} />
                <Route path="*" element={<Landing />} />
              </Routes>
            </BrowserRouter>
          </Provider>
        </WalletConfig.Provider>
      </MantineProvider>
    </React.StrictMode>,
  );
}
boot();

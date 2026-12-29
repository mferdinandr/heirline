import { useState } from "react";
import { Button, Menu, type ButtonProps } from "@mantine/core";
import { IconPlugConnected, IconWallet } from "@tabler/icons-react";

const short = (a: string) => `${a.slice(0, 4)}...${a.slice(-4)}`;

/**
 * The one Connect wallet button, in every page header. It opens the Stellar Wallets Kit list
 * (Freighter, xBull, LOBSTR, MetaMask, Albedo, WalletConnect and more). Only the public address is read.
 * Signing pool deposits with the connected wallet is not done yet: those still use the `spp` account.
 */
export function WalletButton(props: ButtonProps) {
  const [address, setAddress] = useState<string | null>(() => sessionStorage.getItem("heirline-wallet"));
  const [msg, setMsg] = useState("");
  const kit = async () => {
    const { StellarWalletsKit, Networks } = await import("@creit.tech/stellar-wallets-kit");
    const { defaultModules } = await import("@creit.tech/stellar-wallets-kit/modules/utils");
    StellarWalletsKit.init({ modules: defaultModules(), network: Networks.TESTNET });
    return StellarWalletsKit;
  };
  const connect = async () => {
    try {
      const { address } = await (await kit()).authModal();
      sessionStorage.setItem("heirline-wallet", address);
      setAddress(address);
      setMsg("");
    } catch (e) { setMsg((e as Error)?.message || ""); }
  };
  const disconnect = async () => { try { await (await kit()).disconnect(); } catch { /* nothing to disconnect */ } sessionStorage.removeItem("heirline-wallet"); setAddress(null); };

  if (!address) return <Button id="wallet-state" variant="light" leftSection={<IconWallet size={18} />} onClick={connect} title={msg || undefined} {...props}>Connect wallet</Button>;
  return (
    <Menu position="bottom-end">
      <Menu.Target><Button id="wallet-state" variant="light" leftSection={<IconPlugConnected size={18} />} {...props}>{short(address)}</Button></Menu.Target>
      <Menu.Dropdown><Menu.Label>Public address only (testnet)</Menu.Label><Menu.Item onClick={() => navigator.clipboard.writeText(address)}>Copy address</Menu.Item><Menu.Item onClick={disconnect}>Disconnect</Menu.Item></Menu.Dropdown>
    </Menu>
  );
}

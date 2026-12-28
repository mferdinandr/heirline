import { useState } from "react";
import { Button, Code, Group, Stack, Text } from "@mantine/core";
import { IconPlugConnected } from "@tabler/icons-react";

/** Connect a Stellar wallet extension (Freighter, xBull, LOBSTR, MetaMask, Albedo, WalletConnect and more). Read-only: only the public address is used. */
export default function StellarWallet({ stateId }: { stateId?: string }) {
  const [address, setAddress] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const connect = async () => {
    try {
      const { StellarWalletsKit, Networks } = await import("@creit.tech/stellar-wallets-kit");
      const { defaultModules } = await import("@creit.tech/stellar-wallets-kit/modules/utils");
      StellarWalletsKit.init({ modules: defaultModules(), network: Networks.TESTNET });
      const { address } = await StellarWalletsKit.authModal();
      setAddress(address);
      setMsg("");
    } catch (e) { setMsg((e as Error)?.message || "Connection was closed."); }
  };
  return (
    <Stack gap="xs">
      <Text id={stateId ? `${stateId}-stellar` : undefined} c="ink.6">{address ? "Stellar wallet connected (testnet)." : "Use a Stellar wallet you already have: Freighter, xBull, LOBSTR, MetaMask, Albedo, WalletConnect and more."}</Text>
      {address && <Code block>{address}</Code>}
      <Group>
        <Button leftSection={<IconPlugConnected size={18} />} onClick={connect}>{address ? "Switch wallet" : "Connect a Stellar wallet"}</Button>
        {address && <Button variant="default" onClick={async () => { const { StellarWalletsKit } = await import("@creit.tech/stellar-wallets-kit"); await StellarWalletsKit.disconnect(); setAddress(null); }}>Disconnect</Button>}
      </Group>
      {msg && <Text c="red.8" fz="sm">{msg}</Text>}
      <Text fz="sm" c="ink.5">Heirline only reads your public address. It does not sign anything with this wallet yet.</Text>
    </Stack>
  );
}

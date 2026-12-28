import { useState } from "react";
import { Button, Code, Group, Stack, Text } from "@mantine/core";
import { usePrivy } from "@privy-io/react-auth";
import { useCreateWallet } from "@privy-io/react-auth/extended-chains";

/** Sign in with Privy and show or create the owner's Stellar wallet. Loaded only when an App ID exists (it is a large bundle). */
export default function PrivyWallet({ stateId }: { appId: string; stateId?: string }) {
  const { ready, authenticated, login, logout, user } = usePrivy();
  const { createWallet } = useCreateWallet();
  const [address, setAddress] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const existing = (user?.linkedAccounts as { type: string; chainType?: string; address?: string }[] | undefined)?.find((a) => a.type === "wallet" && a.chainType === "stellar")?.address;
  const shown = address ?? existing;
  const hint = "Sign in to see or create a Stellar wallet for the owner. Open this page as http://localhost:<port> and allow that address in your Privy dashboard.";
  if (!ready) return <Text id={stateId}>Loading Privy...</Text>;
  return (
    <Stack gap="sm">
      <Text id={stateId} c="ink.6">{authenticated ? (shown ? "Signed in with Privy." : "Signed in. You have no Stellar wallet yet.") : hint}</Text>
      {shown && <Code block>{shown}</Code>}
      <Group>
        {!authenticated && <Button onClick={login}>Sign in with Privy</Button>}
        {authenticated && !shown && (
          <Button onClick={async () => { try { const { wallet } = await createWallet({ chainType: "stellar" } as never) as { wallet: { address: string } }; setAddress(wallet.address); } catch (e) { setMsg((e as Error).message); } }}>Create my Stellar wallet</Button>
        )}
        {authenticated && <Button variant="default" onClick={logout}>Sign out</Button>}
      </Group>
      {msg && <Text c="red.8" fz="sm">{msg}</Text>}
    </Stack>
  );
}

import { createContext, lazy, Suspense, useContext } from "react";
import { Button, Modal, Text, type ButtonProps } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { IconWallet } from "@tabler/icons-react";

/** The PUBLIC Privy App ID from the local program, or null when none is set. */
export const WalletConfig = createContext<{ appId: string | null }>({ appId: null });

const PrivyWallet = lazy(() => import("./PrivyWallet"));
const StellarWallet = lazy(() => import("./StellarWallet"));

const NOT_CONFIGURED = "Not configured (belum selesai): set HEIRLINE_PRIVY_APP_ID to a Privy App ID and restart. Everything else works without it.";

/** Shown on the owner page and inside the Connect wallet window. `stateId` lets tests find the status line. */
export function WalletPanel({ stateId }: { stateId?: string }) {
  const { appId } = useContext(WalletConfig);
  return (
    <div>
      <Suspense fallback={<Text>Loading...</Text>}><StellarWallet stateId={stateId} /></Suspense>
      <Text fw={700} mt="md" mb={4}>Or sign in with email, Google or a wallet through Privy</Text>
      {appId ? (
        <Suspense fallback={<Text id={stateId}>Loading Privy...</Text>}>
          <PrivyWallet appId={appId} stateId={stateId} />
        </Suspense>
      ) : (
        <Text id={stateId} c="ink.6">{NOT_CONFIGURED}</Text>
      )}
      <Text fz="sm" c="ink.5" mt="sm">
        A Privy wallet is a Stellar account for the owner, kept apart from the ML-DSA vault keys, which never leave this computer.
        Pool deposits are still signed by the <code>spp</code> account set up for this app: signing them with the Privy wallet is <strong>not done yet</strong>.
      </Text>
    </div>
  );
}

/** Always visible in the top bar, so connecting a wallet is never hidden away. */
export function WalletButton(props: ButtonProps) {
  const [open, { open: show, close }] = useDisclosure(false);
  return (
    <>
      <Button variant="light" leftSection={<IconWallet size={18} />} onClick={show} {...props}>Connect wallet</Button>
      <Modal opened={open} onClose={close} title="Connect a wallet (experimental)" size="md" centered>
        <WalletPanel />
      </Modal>
    </>
  );
}

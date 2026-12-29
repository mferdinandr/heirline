import { useEffect, useState, type ReactNode } from "react";
import { Anchor, Box, Burger, Button, Container, Drawer, Group, Stack, Text } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { IconWallet } from "@tabler/icons-react";
import { Link, NavLink } from "react-router-dom";
import { api } from "./api";
import { SERIF } from "./theme";
import { WalletButton } from "./Wallet";

export function Logo({ light = false, size = 30 }: { light?: boolean; size?: number }) {
  return (
    <Link to="/" style={{ textDecoration: "none", color: "inherit", display: "inline-flex", alignItems: "center", gap: 8 }}>
      <img src={light ? "/logo-light.svg" : "/logo.svg"} alt="" width={size} height={size} />
      <Text span fw={700} fz={size * 0.72} ff={SERIF} c={light ? "white" : "ink.8"}>Heirline</Text>
    </Link>
  );
}

const links = [["/app", "Owner"], ["/heir", "Heir"], ["/notary", "Notary"]] as const;

/** Honest mode banner. Always on screen: MOCK / testnet / DEMO labels come from the local program. */
export function LabelsBar({ labels }: { labels: string[] | null }) {
  // The plain "testnet" label is not shown as a banner. MOCK and DEMO labels always are.
  const quiet = labels !== null && labels.every((l) => l.trim().toLowerCase() === "testnet");
  if (quiet) return <Box id="labels" role="status" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>{labels.join("  |  ")}</Box>;
  return (
    <Box id="labels" role="status" py={6} px="md" ta="center" fz="xs" style={{ background: "#FBF1D6", color: "#7A5A00", borderBottom: "1px solid #E6D79D", position: "sticky", top: 0, zIndex: 20 }}>
      {labels === null ? "loading..." : labels.join("  |  ")}
    </Box>
  );
}

/** Labels for pages that have no status of their own. */
export function useLabels(): string[] | null {
  const [labels, setLabels] = useState<string[] | null>(null);
  useEffect(() => {
    api<{ labels: string[] }>("GET", "/api/labels").then((j) => setLabels(j.labels)).catch(() => setLabels(["Hackathon prototype. Unaudited."]));
  }, []);
  return labels;
}

/** Top bar for the app pages (not the landing page, which has its own). */
export function AppPage({ labels, title, lead, children }: { labels: string[] | null; title: string; lead: string; children: ReactNode }) {
  const [open, { toggle, close }] = useDisclosure(false);
  const nav = (
    <>
      {links.map(([to, text]) => (
        <NavLink key={to} to={to} onClick={close} style={({ isActive }) => ({ color: isActive ? "#1f5c6b" : "#4a5c6b", fontWeight: isActive ? 700 : 500, textDecoration: "none", padding: "6px 4px", borderBottom: isActive ? "3px solid #f0b35a" : "3px solid transparent" })}>{text}</NavLink>
      ))}
    </>
  );
  return (
    <Box mih="100vh" style={{ background: "linear-gradient(180deg, #e8f2f3 0%, #f3f7f7 22rem)" }}>
      <LabelsBar labels={labels} />
      <Container size="sm" py="md">
        <Group justify="space-between" wrap="nowrap">
          <Logo />
          <Group gap="lg" visibleFrom="sm">{nav}<WalletButton /></Group>
          <Burger opened={open} onClick={toggle} hiddenFrom="sm" aria-label="Menu" />
        </Group>
        <Drawer opened={open} onClose={close} position="right" size="xs" title="Menu">
          <Stack>{nav}<WalletButton leftSection={<IconWallet size={18} />} /></Stack>
        </Drawer>
        <Box mt={36} mb="lg">
          <Text component="h1" fz={{ base: 30, sm: 38 }} lh={1.15} fw={700} ff={SERIF} c="ink.8" m={0}>{title}</Text>
          <Text mt="sm" c="ink.5" fz="lg" maw={560}>{lead}</Text>
        </Box>
        <Stack gap="lg" pb={80}>{children}</Stack>
        <Text fz="xs" c="ink.5" ta="center" pb="xl">Heirline is an unaudited hackathon prototype. <Anchor component={Link} to="/" fz="xs">About</Anchor></Text>
      </Container>
    </Box>
  );
}

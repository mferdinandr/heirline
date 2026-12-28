import type { ReactNode } from "react";
import { Accordion, Alert, Box, Group, Paper, Stack, Text, ThemeIcon } from "@mantine/core";
import { IconInfoCircle } from "@tabler/icons-react";
import { SERIF } from "./theme";

/** Command output. Empty means nothing is drawn. */
export function Out({ id, children }: { id?: string; children?: ReactNode }) {
  return <pre id={id} className="out">{children}</pre>;
}

/** One step of a flow: an icon badge, a title, then content. `n` is only used for real sequences. */
export function Card({ id, icon, title, hint, children, accent }: { id?: string; icon: ReactNode; title: string; hint?: string; children: ReactNode; accent?: boolean }) {
  return (
    <Paper id={id} p={{ base: "md", sm: "xl" }} radius="xl" withBorder style={{ borderColor: accent ? "#f0b35a" : "#d3e5e8", background: "rgba(255,255,255,.92)", boxShadow: "0 18px 40px -26px rgba(16,58,69,.35)" }}>
      <Group gap="md" mb="md" wrap="nowrap" align="flex-start">
        <ThemeIcon size={46} radius="xl" variant="gradient" gradient={{ from: "tide.6", to: "tide.8", deg: 140 }}>{icon}</ThemeIcon>
        <Box>
          <Text component="h2" fz={22} fw={700} ff={SERIF} c="ink.8" m={0} lh={1.2}>{title}</Text>
          {hint && <Text fz="sm" c="ink.5" mt={2}>{hint}</Text>}
        </Box>
      </Group>
      <Stack gap="sm">{children}</Stack>
    </Paper>
  );
}

/** Honest limits: one line always visible, the full list one tap away. */
export function Limits({ items }: { items: string[] }) {
  return (
    <Alert id="limits" icon={<IconInfoCircle />} color="lantern" variant="light" radius="xl" p="sm">
      <Text fz="sm" fw={600}>Unaudited testnet prototype. Not a legal will.</Text>
      <Accordion variant="unstyled" chevronPosition="left">
        <Accordion.Item value="more">
          <Accordion.Control p={0} fz="sm">Good to know first</Accordion.Control>
          <Accordion.Panel><ul style={{ margin: 0, paddingLeft: "1.1rem", lineHeight: 1.5, fontSize: ".9rem" }}>{items.map((t) => <li key={t}>{t}</li>)}</ul></Accordion.Panel>
        </Accordion.Item>
      </Accordion>
    </Alert>
  );
}

export const fmtWhen = (sec: number) => new Date(sec * 1000).toLocaleString();

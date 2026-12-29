import { useState } from "react";
import { Accordion, Anchor, Badge, Box, Button, Container, Group, SimpleGrid, Stack, Tabs, Text, ThemeIcon } from "@mantine/core";
import { IconArrowRight, IconBuildingBank, IconCheck, IconClockHour4, IconEyeOff, IconHeartHandshake, IconLock, IconShieldCheck, IconUsers, IconWallet } from "@tabler/icons-react";
import { animate, motion, useReducedMotion } from "framer-motion";
import { Link } from "react-router-dom";
import { LabelsBar, Logo, useLabels } from "../Shell";
import { WalletButton } from "../Wallet";
import { SERIF } from "../theme";

const WAIT = 60, GRACE = 14;
const DEEP = "linear-gradient(160deg,#0b2a35 0%,#103a45 45%,#1f5c6b 100%)";

/** The one memorable thing: a lantern that glows while its owner keeps checking in. */
function Lantern({ since, flare }: { since: number; flare: number }) {
  const reduce = useReducedMotion();
  const dim = Math.max(0.35, 1 - since / 70);
  const embers = Array.from({ length: 14 }, (_, i) => i);
  return (
    <Box className="lantern" pos="relative" w="100%" maw={420} mx="auto" style={{ aspectRatio: "1" }}>
      <motion.div key={flare} initial={{ scale: 1 }} animate={{ scale: flare ? [1, 1.18, 1] : 1 }} transition={{ duration: 0.9 }} style={{ position: "absolute", inset: 0 }}>
        <svg viewBox="0 0 360 360" role="img" aria-labelledby="lt" style={{ width: "100%", height: "100%" }}>
          <title id="lt">Lantern glow that resets when the owner checks in</title>
          <defs>
            <radialGradient id="glow"><stop offset="0" stopColor="#FFE2A8" /><stop offset=".45" stopColor="#F0B35A" /><stop offset="1" stopColor="#F0B35A" stopOpacity="0" /></radialGradient>
          </defs>
          <motion.circle cx="180" cy="180" r="170" fill="url(#glow)" animate={{ opacity: reduce ? dim : [dim * 0.8, dim, dim * 0.8] }} transition={{ duration: 4, repeat: Infinity }} />
          <motion.circle cx="180" cy="180" r="110" fill="none" stroke="#F0B35A" strokeOpacity=".5" strokeWidth="1.5" animate={reduce ? {} : { r: [104, 118, 104] }} transition={{ duration: 5, repeat: Infinity }} />
          <motion.circle cx="180" cy="180" r="145" fill="none" stroke="#F0B35A" strokeOpacity=".25" strokeWidth="1.5" animate={reduce ? {} : { r: [140, 152, 140] }} transition={{ duration: 6, repeat: Infinity }} />
          <circle cx="180" cy="180" r="46" fill="#FFF3D6" opacity={0.55 + dim * 0.45} />
        </svg>
      </motion.div>
      {!reduce && embers.map((i) => (
        <motion.span key={i} aria-hidden style={{ position: "absolute", left: `${30 + ((i * 37) % 40)}%`, bottom: "42%", width: 5, height: 5, borderRadius: 5, background: "#FFD58A", boxShadow: "0 0 8px #F0B35A" }}
          animate={{ y: [0, -140 - (i % 5) * 20], opacity: [0, dim, 0], x: [0, ((i % 2 ? 1 : -1) * (10 + i * 2))] }} transition={{ duration: 4 + (i % 4), repeat: Infinity, delay: i * 0.45, ease: "easeOut" }} />
      ))}
    </Box>
  );
}

function Journey() {
  const [d, setD] = useState(0);
  const x = d < WAIT ? 90 : d < WAIT + GRACE ? 90 + ((d - WAIT) / GRACE) * 460 : 550;
  const title = d < WAIT ? (d === 0 ? "You just checked in" : "You are quiet, nothing can happen yet") : d < WAIT + GRACE ? "A claim is open" : "Control moved to your heir";
  const text = d < WAIT ? `Your heirs cannot open a claim before day ${WAIT}. ${WAIT - d} days to go. One check-in from you starts the count again.`
    : d < WAIT + GRACE ? `Your heir asked to take over. The grace period ends on day ${WAIT + GRACE}, so you have ${WAIT + GRACE - d} days to say you are still here.`
    : "The vault now answers to your heir's key. The money did not move; only the key that controls it did.";
  const pct = (d / 90) * 100;
  return (
    <Box style={{ background: "#fff", borderRadius: 28, padding: "clamp(16px,3vw,36px)", boxShadow: "0 30px 60px -34px rgba(16,58,69,.45)", border: "1px solid #d3e5e8" }}>
      <svg id="track" viewBox="0 0 640 150" role="img" aria-label="Control of your vault moves from you to your heir" style={{ width: "100%" }}>
        <line x1="90" y1="75" x2="550" y2="75" stroke="#B9CBCE" strokeWidth="3" strokeLinecap="round" />
        <line x1="90" y1="75" x2={x} y2="75" stroke="#F0B35A" strokeWidth="5" strokeLinecap="round" />
        {[90, 550].map((cx, i) => <g key={cx}><circle cx={cx} cy="75" r="32" fill="#E2EDEE" stroke="#1F5C6B" strokeWidth="2" /><text x={cx} y="81" textAnchor="middle" fontSize="16" fill="#12283A">{i ? "Heir" : "You"}</text></g>)}
        <motion.circle id="spot-halo" cx={x} cy="75" r="30" fill="#F0B35A" animate={{ opacity: d < WAIT ? 0.45 - (d / WAIT) * 0.3 : 0.4 }} />
        <circle id="spot" cx={x} cy="75" r="11" fill="#F0B35A" />
      </svg>
      <Text component="label" htmlFor="days" fw={600} c="ink.7">Days since your last check-in: <strong id="day">{d}</strong></Text>
      <input id="days" type="range" min={0} max={90} value={d} onChange={(e) => setD(Number(e.target.value))} aria-describedby="stage-text" style={{ ["--pct" as string]: `${pct}%` }} />
      <Box role="status" aria-live="polite" mt="md" p="md" style={{ background: "#f3f7f7", borderRadius: 18 }}>
        <Text id="stage-title" component="h3" ff={SERIF} fz={24} fw={700} m={0} c="ink.8">{title}</Text>
        <Text id="stage-text" c="ink.6" mt={4}>{text}</Text>
        <Button id="cancel" mt="sm" color="lantern" c="ink.9" radius="xl" hidden={!(d >= WAIT && d < WAIT + GRACE)} onClick={() => setD(0)}>Check in and cancel the claim</Button>
      </Box>
    </Box>
  );
}

const FLOW = [
  [IconWallet, "Your wallet", "You fund once."],
  [IconEyeOff, "Private pool", "Breaks the public link between you and your heirs."],
  [IconLock, "ML-DSA shards", "Small vaults, each under a quantum-resistant key."],
  [IconUsers, "Your heirs", "Take over by their own key after the wait."],
] as const;

const ROLES = {
  owner: ["/app", "I am leaving something", "Make a plan, invite your heirs, fund the vaults, and check in.", "Open the owner app"],
  heir: ["/heir", "Someone left something for me", "Accept an invite, write down your words, and claim when the time comes.", "Open the heir page"],
  notary: ["/notary", "I need to check a plan", "Compare a plan with the chain. Read-only: no keys, no signing.", "Open the notary check"],
} as const;

export default function Landing() {
  const labels = useLabels();
  const [since, setSince] = useState(9);
  const [flare, setFlare] = useState(0);
  const reduce = useReducedMotion();
  const still = () => { setSince(0); setFlare((n) => n + 1); };
  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });

  return (
    <Box>
      <LabelsBar labels={labels} />
      <Box style={{ background: DEEP, color: "#fff", overflow: "hidden" }} pb={{ base: 50, md: 90 }}>
        <Container size="lg" pt="md">
          <Group justify="space-between" wrap="nowrap">
            <Logo light />
            <Group gap="lg" visibleFrom="sm" component="nav" aria-label="Main">
              <Anchor c="white" fz="sm" onClick={() => go("how")} style={{ cursor: "pointer" }}>How it works</Anchor>
              <Anchor c="white" fz="sm" onClick={() => go("status")} style={{ cursor: "pointer" }}>What works today</Anchor>
              <Anchor c="white" fz="sm" component={Link} to="/notary">Notary</Anchor>
              <WalletButton variant="outline" color="lantern" c="lantern.3" />
              <Button component={Link} to="/app" color="lantern" c="ink.9" radius="xl">Open the app</Button>
            </Group>
            <Group hiddenFrom="sm" gap="xs"><WalletButton variant="outline" color="lantern" c="lantern.3" size="xs" /></Group>
          </Group>
          <SimpleGrid cols={{ base: 1, md: 2 }} spacing={40} mt={{ base: 40, md: 70 }} style={{ alignItems: "center" }}>
            <Stack gap="lg">
              <Badge variant="light" color="lantern" size="lg" w="fit-content" leftSection={<IconShieldCheck size={14} />}>Stellar Hacks: Full Orbit</Badge>
              <Text component="h1" ff={SERIF} fw={700} fz={{ base: 40, sm: 56, md: 64 }} lh={1.05} m={0} style={{ letterSpacing: "-0.02em" }}>Leave a light on for the people you love.</Text>
              <Text fz="lg" c="ink.2" maw={520} lh={1.6}>Heirline passes your crypto to the people you chose if you ever stop checking in. They need no wallet to claim. Their names and shares are never written on the blockchain.</Text>
              <Group>
                <Button component={Link} to="/app" size="lg" radius="xl" color="lantern" c="ink.9" rightSection={<IconArrowRight size={18} />}>Try it on testnet</Button>
                <Button size="lg" radius="xl" variant="outline" color="gray.0" c="white" onClick={() => go("how")}>See how it works</Button>
              </Group>
              <Text fz="xs" c="ink.3">This is an unaudited hackathon prototype for Stellar Hacks: Full Orbit. The private pool is testnet-only.</Text>
            </Stack>
            <Stack gap="xs" align="center">
              <Lantern since={since} flare={flare} />
              <Group justify="center">
                <Text id="since" fz="sm" c="ink.2">{since === 0 ? "Last check-in: just now" : `Last check-in: ${since} day${since === 1 ? "" : "s"} ago`}</Text>
                <Button id="still" size="xs" radius="xl" color="lantern" c="ink.9" leftSection={<IconHeartHandshake size={16} />} onClick={still}>I am still here</Button>
              </Group>
            </Stack>
          </SimpleGrid>
        </Container>
      </Box>

      <Box component="section" py={{ base: 40, md: 70 }} style={{ background: "#fff" }}>
        <Container size="lg">
          <Text component="h2" ff={SERIF} fz={{ base: 28, md: 36 }} ta="center" m={0} c="ink.8">Money in, privately. Control out, quantum-resistant.</Text>
          <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }} mt="xl" spacing="md">
            {FLOW.map(([Icon, t, d], i) => (
              <Box key={t} p="lg" style={{ borderRadius: 24, background: i % 2 ? "#e8f2f3" : "#f3f7f7", border: "1px solid #d3e5e8", position: "relative" }}>
                <ThemeIcon size={44} radius="xl" color="tide" variant="light"><Icon /></ThemeIcon>
                <Text fw={700} ff={SERIF} fz="lg" mt="sm" c="ink.8">{t}</Text>
                <Text fz="sm" c="ink.6" mt={4}>{d}</Text>
                {i < 3 && <IconArrowRight size={20} style={{ position: "absolute", right: -14, top: "42%", color: "#f0b35a", zIndex: 2 }} className="flow-arrow" />}
              </Box>
            ))}
          </SimpleGrid>
        </Container>
      </Box>

      <Box id="how" component="section" py={{ base: 50, md: 80 }} style={{ background: "linear-gradient(180deg,#e8f2f3,#f3f7f7)" }}>
        <Container size="md">
          <Text component="h2" ff={SERIF} fz={{ base: 30, md: 40 }} m={0} c="ink.8">What happens if you go quiet</Text>
          <Text c="ink.6" mt="xs" mb="lg" maw={640}>Drag the slider. This is a sample plan: your heirs must wait 60 days after your last check-in, then a 14 day grace period follows. You choose your own numbers.</Text>
          <Journey />
        </Container>
      </Box>

      <Box component="section" py={{ base: 40, md: 70 }} style={{ background: "#fff" }}>
        <Container size="lg">
          <SimpleGrid cols={{ base: 1, md: 2 }} spacing={40}>
            <Stack>
              <Text component="h2" ff={SERIF} fz={{ base: 28, md: 36 }} m={0} c="ink.8">Built for the people who inherit, not just the person who plans</Text>
              <Text c="ink.6">Most inheritance tools assume the heir already knows crypto. Heirline assumes they do not.</Text>
            </Stack>
            <Stack gap="md">
              {[
                [IconUsers, "An heir needs no wallet and no XLM.", "Fees are paid for them, and a paper copy of 24 words is their only backup."],
                [IconEyeOff, "Names and shares never go on the blockchain.", "Your money is split across small vaults, one per heir, and nothing public says who owns which."],
                [IconLock, "Vault control uses post-quantum signatures.", "The key that controls each vault is ML-DSA, verified on Stellar. The private pool used to fund it is not post-quantum."],
                [IconClockHour4, "You can always cancel.", "Any check-in from you stops an open claim, until the grace period ends."],
              ].map(([Icon, t, d]) => {
                const I = Icon as typeof IconUsers;
                return <Group key={t as string} wrap="nowrap" align="flex-start"><ThemeIcon size={38} radius="xl" color="lantern" variant="light"><I size={20} /></ThemeIcon><Text c="ink.6"><strong style={{ color: "#12283a" }}>{t as string}</strong> {d as string}</Text></Group>;
              })}
            </Stack>
          </SimpleGrid>
        </Container>
      </Box>

      <Box component="section" py={{ base: 40, md: 70 }} style={{ background: DEEP, color: "#fff" }}>
        <Container size="md">
          <Text component="h2" ff={SERIF} fz={{ base: 28, md: 36 }} m={0}>Pick your part</Text>
          <Tabs defaultValue="owner" mt="lg" color="lantern" variant="pills" styles={{ tab: { color: "#fff" } }}>
            <Tabs.List>{Object.entries(ROLES).map(([k, v]) => <Tabs.Tab key={k} value={k}>{k === "owner" ? "Owner" : k === "heir" ? "Heir" : "Notary"}<span style={{ display: "none" }}>{v[1]}</span></Tabs.Tab>)}</Tabs.List>
            {Object.entries(ROLES).map(([k, [to, t, d, cta]]) => (
              <Tabs.Panel key={k} value={k} pt="lg">
                <Text ff={SERIF} fz={26} fw={700}>{t}</Text>
                <Text c="ink.2" mt={4} mb="md">{d}</Text>
                <Button component={Link} to={to} color="lantern" c="ink.9" radius="xl" rightSection={<IconArrowRight size={18} />}>{cta}</Button>
              </Tabs.Panel>
            ))}
          </Tabs>
        </Container>
      </Box>

      <Box id="status" component="section" py={{ base: 40, md: 70 }} style={{ background: "#f3f7f7" }}>
        <Container size="md">
          <Text component="h2" ff={SERIF} fz={{ base: 28, md: 36 }} m={0} c="ink.8">What works today</Text>
          <Text c="ink.6" mt="xs" mb="lg">We list what is real, what is a stand-in, and what is not done. Judges and users should not have to guess.</Text>
          <Stack gap="md">
            {[
              ["teal", IconCheck, "Works on Stellar testnet", "Vault contracts, the private pool entry, check-ins, claims, takeover, spending with an ML-DSA signature, and a notary check. A full run passes nine scenarios with real transactions, listed in the evidence file."],
              ["lantern", IconBuildingBank, "Stand-in for fast tests", "A fake chain runs the quick tests and the offline demo. It is always labelled MOCK and does not verify signatures."],
              ["gray", IconClockHour4, "Not done yet", "A mainnet run, an audit, a second price source for valuation, signing pool deposits with a connected wallet, passkeys on real devices, and email reminders."],
            ].map(([c, Icon, t, d]) => {
              const I = Icon as typeof IconCheck;
              return (
                <Group key={t as string} wrap="nowrap" align="flex-start" p="lg" style={{ background: "#fff", borderRadius: 22, border: "1px solid #d3e5e8" }}>
                  <ThemeIcon size={40} radius="xl" color={c as string} variant="light"><I size={22} /></ThemeIcon>
                  <Box><Text fw={700} c="ink.8">{t as string}</Text><Text c="ink.6" fz="sm" mt={2}>{d as string}</Text></Box>
                </Group>
              );
            })}
          </Stack>
          <Text fz="xs" c="ink.5" mt="md">Heirline complements an estate plan. It is not a legal will and not legal advice. Short DEMO timers are for demos only.</Text>
        </Container>
      </Box>

      <Box component="section" py={{ base: 40, md: 70 }} style={{ background: "#fff" }}>
        <Container size="sm">
          <Text component="h2" ff={SERIF} fz={{ base: 28, md: 34 }} m={0} c="ink.8" mb="md">Questions people ask</Text>
          <Accordion variant="separated" radius="lg">
            {[
              ["Can my heirs take the money early?", "No. They can only open a claim after the full waiting period, and any check-in from you cancels it until the grace period ends."],
              ["Does anyone see who my heirs are?", "Not on the blockchain. Only commitments are public. The relayer can see which vaults act and when, and you can run your own."],
              ["How strong is the quantum protection?", "Only part of it is covered. Vault signatures use ML-DSA, which is quantum-resistant. The private pool uses Groth16 proofs, which are not."],
              ["Can I use it for real money?", "Not yet. It runs on Stellar testnet, it is unaudited, and a mainnet run is not done."],
            ].map(([q, a]) => <Accordion.Item key={q} value={q}><Accordion.Control>{q}</Accordion.Control><Accordion.Panel>{a}</Accordion.Panel></Accordion.Item>)}
          </Accordion>
        </Container>
      </Box>

      <Box component="footer" py="xl" style={{ background: "#0b2a35", color: "#9fb3bb" }}>
        <Container size="lg">
          <Text fz="sm">Built for Stellar Hacks: Full Orbit. Private entry through Stellar Private Payments by Nethermind. Single-heir vault design inspired by Lattice Will.</Text>
          <Group mt="xs" gap="lg"><Anchor fz="sm" c="lantern.3" href="https://github.com/mferdinandr/heirline">Source</Anchor><Anchor fz="sm" c="lantern.3" component={Link} to="/notary">Notary</Anchor><Anchor fz="sm" c="lantern.3" component={Link} to="/app">App</Anchor></Group>
        </Container>
      </Box>
    </Box>
  );
}

import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Badge, Button, Group, PasswordInput, Select, Stepper, Table, Text, TextInput, Textarea } from "@mantine/core";
import { IconArrowRight, IconGift, IconKey, IconLock, IconNotes, IconSend, IconTicket } from "@tabler/icons-react";
import { api, errText, runJob } from "../api";
import { AppPage } from "../Shell";
import { PasskeyBox } from "../Passkey";
import { Card, Limits, Out } from "../ui";

interface HShard { index: number; address: string; phase: "waiting" | "claimable" | "claiming" | "yours" | "unknown"; claimableAt: number; finishableAt: number; balance?: string | number }
interface HStatus { labels: string[]; unlocked: boolean; hasKey: boolean; backupVerified: boolean; now: number; shards: HShard[] }

const fmtLeft = (secs: number) => {
  if (secs <= 0) return "now";
  const m = Math.floor(secs / 60);
  return m >= 120 ? `${Math.floor(m / 60)} h ${m % 60} min` : m >= 2 ? `${m} min ${secs % 60} s` : `${secs} s`;
};
const PHASE = { waiting: "waiting", claimable: "claimable", claiming: "claim open", yours: "yours", unknown: "unknown" } as const;
const COLOR = { waiting: "gray", claimable: "lantern", claiming: "orange", yours: "teal", unknown: "gray" } as const;

export default function Heir() {
  const [st, setSt] = useState<HStatus | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [fetchedAt, setFetchedAt] = useState(Date.now());
  const [, tick] = useState(0);
  const [pass, setPass] = useState("");
  const [msg, setMsg] = useState("");
  const [link, setLink] = useState("");
  const [pkg, setPkg] = useState("");
  const [out, setOut] = useState<Record<string, string>>({});
  const [words, setWords] = useState("");
  const [challenge, setChallenge] = useState<number[] | null>(null);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [challengeMsg, setChallengeMsg] = useState("");
  const [use, setUse] = useState({ shard: "", to: "", amount: "1", commit: "" });
  const alive = useRef(true);

  const refresh = useCallback(async () => {
    try { const s = await api<HStatus>("GET", "/api/heir/status"); if (alive.current) { setSt(s); setFetchedAt(Date.now()); setErr(null); } } catch (e) { setErr(errText(e)); }
  }, []);
  useEffect(() => { alive.current = true; refresh(); const a = setInterval(refresh, 2000), b = setInterval(() => tick((n) => n + 1), 1000); return () => { alive.current = false; clearInterval(a); clearInterval(b); }; }, [refresh]);

  const say = (k: string) => (t: string) => setOut((o) => ({ ...o, [k]: t }));
  const job = async (k: string, path: string, body: unknown) => {
    try { await runJob(path, body, say(k), { pollMs: 300 }); } catch (e) { say(k)(errText(e)); }
    await refresh();
  };

  const ready = !!st?.unlocked;
  const hasKey = !!st?.hasKey;
  const now = st ? st.now + Math.floor((Date.now() - fetchedAt) / 1000) : 0;
  const mine = (st?.shards ?? []).filter((s) => s.phase === "yours").map((s) => s.address);
  const shard = mine.includes(use.shard) ? use.shard : mine[0] ?? "";
  const stepNo = !ready ? 0 : !hasKey ? 1 : !st!.backupVerified ? 2 : mine.length ? 4 : 3;
  const labels = st ? st.labels : err ? [`cannot reach the local program: ${err}`] : null;
  const mono = { fontFamily: "ui-monospace, Menlo, monospace", fontSize: ".8rem", wordBreak: "break-all" as const };

  return (
    <AppPage labels={labels} title="Someone has left something for you" lead="No wallet or XLM needed to claim.">
      <Stepper active={stepNo} size="sm" allowNextStepsSelect={false} styles={{ steps: { flexWrap: "wrap", rowGap: 8 } }}>
        <Stepper.Step label="Open" /><Stepper.Step label="Invite" /><Stepper.Step label="Back up" /><Stepper.Step label="Claim" /><Stepper.Step label="Use" />
      </Stepper>
      <Alert id="next-step" color="tide" variant="filled" radius="xl" icon={<IconArrowRight />}>
        <Text fw={600}>{["Next: unlock with a passphrase. It protects the key file on this computer.", "Next: paste the invite link the owner sent you.", "Next: write down your 24 recovery words on paper, then confirm them.", "Next: find your shards. You can open a claim once the owner has been quiet for the full waiting period.", "Control is yours. You can spend from the shard or name your own heir."][stepNo]}</Text>
      </Alert>
      <Limits items={[
        "You do not need a wallet or any XLM to claim. Fees are paid by a relayer, or by you directly.",
        "You can only claim after the owner stops checking in for the full waiting period, and only after a further grace period. The owner can cancel the claim by checking in at any time before it ends.",
        "Your 24 recovery words are the only way back to your inheritance if this device is lost. We cannot recover them for you.",
        "Vault signatures use ML-DSA, which is quantum-resistant. The private pool that funds the shards runs on testnet.",
        "This is not a legal will and not legal advice.",
      ]} />

      <Card id="unlock" icon={<IconLock />} title="1. Open your account" hint="This page talks to a small program on your own computer. Your key file stays on disk, encrypted; the passphrase is kept in memory only.">
        <PasswordInput id="pass" label="Your passphrase (at least 8 characters)" autoComplete="off" value={pass} onChange={(e) => setPass(e.currentTarget.value)} />
        <Group>
          <Button id="unlock-btn" leftSection={<IconKey size={18} />} onClick={async () => { try { await api("POST", "/api/unlock", { passphrase: pass }); setMsg("Unlocked."); await refresh(); } catch (e) { setMsg(errText(e)); } }}>Unlock</Button>
          <Text id="unlock-msg" fz="sm" c="ink.6">{msg}</Text>
        </Group>
        <PasskeyBox role="heir" getPassphrase={() => pass} onUnlocked={async () => { setMsg("Unlocked."); await refresh(); }} />
      </Card>

      {ready && (
        <div hidden={hasKey}><Card id="accept" icon={<IconTicket />} title="2. Accept your invitation" hint="Paste the invite link you received. This creates your keys on this device and sends the owner only commitments, never keys.">
          <TextInput id="link" label="Invite link" value={link} onChange={(e) => setLink(e.currentTarget.value)} />
          <Group><Button id="accept-btn" onClick={() => job("accept", "/api/heir/accept", { link: link.trim() })}>Accept invite</Button></Group>
          <Out id="accept-out">{out.accept}</Out>
        </Card></div>
      )}

      {ready && hasKey && (
        <Card id="backup" icon={<IconNotes />} title="3. Write down your recovery words" hint="Anyone with these words controls your inheritance. Write them on paper, offline.">
          <Group gap={8}><Badge variant="light" color={st!.backupVerified ? "teal" : "lantern"}>{st!.backupVerified ? "done" : "to do"}</Badge><Text id="backup-state">{st!.backupVerified ? "Backup confirmed." : "Backup not confirmed yet."}</Text></Group>
          <Group><Button id="show-words-btn" variant="light" color="red" onClick={async () => { try { setWords((await api("POST", "/api/heir/backup", {})).words); } catch (e) { setWords(errText(e)); } }}>Show my 24 recovery words</Button></Group>
          <Out id="words-out">{words}</Out>
          <Group><Button id="challenge-btn" variant="default" onClick={async () => { const { positions } = await api<{ positions: number[] }>("POST", "/api/heir/backup-challenge", {}); setAnswers({}); setChallenge(positions); }}>Check my backup</Button></Group>
          <div id="challenge-box">
            {challenge && (
              <Group align="flex-end">
                {challenge.map((p) => <TextInput key={p} label={`Word number ${p}`} data-pos={p} classNames={{ input: "challenge-word" }} value={answers[p] ?? ""} onChange={(e) => setAnswers({ ...answers, [p]: e.currentTarget.value })} />)}
                <Button id="challenge-submit" onClick={async () => {
                  const r = await api<{ ok: boolean }>("POST", "/api/heir/backup-check", { answers });
                  setChallengeMsg(r.ok ? "Backup confirmed." : "Those words do not match. Look at your paper copy and try again.");
                  await refresh();
                }}>Confirm</Button>
              </Group>
            )}
          </div>
          <Text id="challenge-msg" fz="sm" c="ink.6">{challengeMsg}</Text>
        </Card>
      )}

      {ready && hasKey && st!.backupVerified && (
        <Card id="shards" accent icon={<IconGift />} title="4. Your inheritance" hint="Only shards made for you are listed. If the owner gave you a package file, paste it below, or let the app search the chain with your key.">
          <Group><Button id="find-btn" onClick={() => job("find", "/api/heir/find", {})}>Find my shards on chain</Button></Group>
          <Textarea id="pkg-text" label="Or paste the package file" rows={3} value={pkg} onChange={(e) => setPkg(e.currentTarget.value)} />
          <Group><Button id="pkg-btn" variant="light" onClick={async () => { try { await api("POST", "/api/heir/package", { text: pkg }); say("find")("Package saved."); await refresh(); } catch (e) { say("find")(errText(e)); } }}>Use pasted package</Button></Group>
          <Out id="find-out">{out.find}</Out>
          <Table.ScrollContainer minWidth={560}>
            <Table verticalSpacing="xs"><Table.Thead><Table.Tr><Table.Th>#</Table.Th><Table.Th>Shard</Table.Th><Table.Th>Status</Table.Th><Table.Th>When</Table.Th><Table.Th /></Table.Tr></Table.Thead>
              <Table.Tbody id="shard-rows">
                {(st?.shards ?? []).map((s) => {
                  let when = "";
                  let action: [string, string] | null = null;
                  if (s.phase === "waiting") when = `claim possible in ${fmtLeft(s.claimableAt - now)}`;
                  if (s.phase === "claimable") { when = "claim is possible now"; action = ["Open claim", "open"]; }
                  if (s.phase === "claiming") { const left = s.finishableAt - now; when = left > 0 ? `grace ends in ${fmtLeft(left)} (the owner can still cancel)` : "grace is over"; if (left <= 0) action = ["Finish claim", "finish"]; }
                  if (s.phase === "yours") when = `you control this shard${s.balance !== undefined ? `, balance ${(Number(s.balance) / 1e7).toFixed(7)} XLM` : ""}`;
                  return (
                    <Table.Tr key={s.address}>
                      <Table.Td>{s.index}</Table.Td><Table.Td style={mono}>{s.address}</Table.Td>
                      <Table.Td><Badge variant="light" color={COLOR[s.phase]}>{PHASE[s.phase]}</Badge></Table.Td>
                      <Table.Td>{when}</Table.Td>
                      <Table.Td>{action && <Button size="xs" onClick={() => job("claim", "/api/heir/claim", { action: action![1], shard: s.address })}>{action[0]}</Button>}</Table.Td>
                    </Table.Tr>
                  );
                })}
              </Table.Tbody></Table>
          </Table.ScrollContainer>
          <Out id="claim-out">{out.claim}</Out>
        </Card>
      )}

      {ready && hasKey && mine.length > 0 && (
        <Card id="use" icon={<IconSend />} title="5. What you now control" hint="Once control has moved to your key you can spend from a shard, or keep it and name your own heir.">
          <Select id="use-shard" label="Shard" data={mine} value={shard} onChange={(v) => setUse({ ...use, shard: v ?? "" })} allowDeselect={false} />
          <TextInput id="to" label="Send to address" value={use.to} onChange={(e) => setUse({ ...use, to: e.currentTarget.value })} />
          <TextInput id="amount" label="Amount (XLM)" value={use.amount} onChange={(e) => setUse({ ...use, amount: e.currentTarget.value })} />
          <Group><Button id="spend-btn" onClick={() => job("use", "/api/heir/spend", { shard, to: use.to.trim(), amountXlm: use.amount.trim() })}>Spend</Button></Group>
          <TextInput id="commit" label="Commitment from the person who should inherit from you" value={use.commit} onChange={(e) => setUse({ ...use, commit: e.currentTarget.value })} />
          <Group><Button id="setheir-btn" variant="light" onClick={() => job("use", "/api/heir/set-heir", { shard, commit: use.commit.trim() })}>Name my heir</Button></Group>
          <Out id="use-out">{out.use}</Out>
        </Card>
      )}
    </AppPage>
  );
}

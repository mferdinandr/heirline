import { useCallback, useEffect, useRef, useState } from "react";
import { Badge, Button, Checkbox, Group, PasswordInput, SimpleGrid, Stepper, Table, Text, TextInput } from "@mantine/core";
import { IconChecklist, IconCoins, IconEye, IconHeartHandshake, IconKey, IconLock, IconMailForward, IconPencil, IconSend, IconWallet } from "@tabler/icons-react";
import { api, errText, runJob } from "../api";
import { AppPage } from "../Shell";
import { PasskeyBox } from "../Passkey";
import { WalletPanel } from "../Wallet";
import { Card, fmtWhen, Limits, Out } from "../ui";

interface Shard { address?: string; commitmentHex?: string; fundedTx?: string }
interface Status { labels: string[]; unlocked: boolean; hasKey: boolean; plan?: { demo?: boolean; heirs: { id: string; shards: Shard[] }[] }; shards: Record<string, { lastSeen: number; period: number }> }

export default function Owner() {
  const [st, setSt] = useState<Status | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [pass, setPass] = useState("");
  const [unlockMsg, setUnlockMsg] = useState("");
  const [total, setTotal] = useState("100");
  const [heirs, setHeirs] = useState("alice:60,bob:40");
  const [denoms, setDenoms] = useState("");
  const [demo, setDemo] = useState(false);
  const [previewed, setPreviewed] = useState(false);
  const [confirmPlan, setConfirmPlan] = useState(false);
  const [confirmCollect, setConfirmCollect] = useState(false);
  const [confirmFund, setConfirmFund] = useState(false);
  const [poolLeft, setPoolLeft] = useState("Pool balance left: unknown");
  const [out, setOut] = useState<Record<string, string>>({ preview: "Nothing sent yet." });
  const [words, setWords] = useState("");
  const [edit, setEdit] = useState({ from: "", to: "", count: "1", addHeir: "", addCount: "1" });
  const busy = useRef(false);

  const refresh = useCallback(async () => {
    try { setSt(await api<Status>("GET", "/api/status")); setErr(null); } catch (e) { setErr(errText(e)); }
  }, []);
  useEffect(() => { refresh(); const t = setInterval(refresh, 5000); return () => clearInterval(t); }, [refresh]);

  const say = (k: string) => (t: string) => setOut((o) => ({ ...o, [k]: t }));
  const run = async (k: string, argv: string[]) => {
    try { return await runJob("/api/cmd", { argv }, say(k), { each: refresh }); }
    catch (e) { say(k)(errText(e)); return null; }
    finally { await refresh(); }
  };

  const labels = st ? [...st.labels, ...(demo && !st.labels.some((l) => l.includes("DEMO")) ? ["DEMO timers (short on purpose)"] : [])] : err ? [`cannot reach the local program: ${err}`] : null;
  const ready = !!st?.unlocked && !!st.hasKey;
  const plan = st?.plan;
  const live = !!st?.unlocked && !!plan;
  const stepNo = !ready ? 0 : !plan ? 1 : plan.heirs.every((h) => h.shards.every((s) => s.fundedTx)) ? 4 : plan.heirs.some((h) => h.shards.some((s) => s.address)) ? 3 : 2;

  const planArgs = () => ["plan", "create", "--total", total, "--heirs", heirs, ...(denoms ? ["--denominations", denoms] : []), ...(demo ? ["--demo"] : [])];
  const dirty = () => { setPreviewed(false); };

  let due = Infinity;
  const dashRows: [string, number, number][] = [];
  const fundRows: [string, string, string][] = [];
  for (const h of plan?.heirs ?? []) for (const s of h.shards) {
    fundRows.push([h.id, s.address ?? "(not created yet)", s.fundedTx ? "funded" : s.address ? "pending" : "waiting for heir"]);
    const x = s.address && st?.shards[s.address];
    if (x) { due = Math.min(due, x.lastSeen + x.period); dashRows.push([s.address!, x.lastSeen, x.lastSeen + x.period]); }
  }
  const mono = { fontFamily: "ui-monospace, Menlo, monospace", fontSize: ".8rem", wordBreak: "break-all" as const };

  return (
    <AppPage labels={labels} title="Leave your crypto to the people you trust" lead="Set it up once, then press “I am still here” now and then. If you stop, the people you chose can take over after a waiting period. This is a hackathon prototype.">
      <Stepper active={stepNo} size="sm" allowNextStepsSelect={false} styles={{ steps: { flexWrap: "wrap", rowGap: 8 } }}>
        <Stepper.Step label="Open" /><Stepper.Step label="Plan" /><Stepper.Step label="Invite" /><Stepper.Step label="Fund" /><Stepper.Step label="Check in" />
      </Stepper>
      <Limits items={[
        "The private pool (Stellar Private Payments, by Nethermind) is testnet-only and unaudited. It uses Groth16 proofs, which are not post-quantum.",
        "Only the vault signatures (ML-DSA) are quantum-resistant. Long-term funds live in the vault, never in the pool.",
        "The relayer sees which vaults you act on and when. You can run your own.",
        "Idle vaults pay storage rent. A keeper must refresh them or they can expire.",
        "Short DEMO timers are for demos only. Real plans use days, not seconds.",
        "This is not a legal will and not legal advice.",
      ]} />

      <Card id="unlock" icon={<IconLock />} title="Open your account" hint="This page talks to a small program on your own computer. Your key file stays on your disk, encrypted, and the passphrase is only kept in memory.">
        <PasswordInput id="pass" label="Your passphrase (at least 8 characters)" autoComplete="off" value={pass} onChange={(e) => setPass(e.currentTarget.value)} />
        <Group>
          {st?.hasKey && <Button id="unlock-btn" leftSection={<IconKey size={18} />} onClick={async () => { try { await api("POST", "/api/unlock", { passphrase: pass }); setUnlockMsg("Unlocked."); await refresh(); } catch (e) { setUnlockMsg(errText(e)); } }}>Unlock</Button>}
          {st && !st.hasKey && <Button id="init-btn" variant="light" onClick={async () => { try { await api("POST", "/api/unlock", { passphrase: pass }); await run("unlock", ["keys", "init"]); } catch (e) { setUnlockMsg(errText(e)); } }}>Create a new owner key</Button>}
          <Text id="unlock-msg" fz="sm" c="ink.6">{unlockMsg || out.unlock}</Text>
        </Group>
        <PasskeyBox role="owner" getPassphrase={() => pass} onUnlocked={async () => { setUnlockMsg("Unlocked."); await refresh(); }} />
      </Card>

      <Card id="wallet" icon={<IconWallet />} title="Connect a wallet (experimental)" hint="Sign in with Privy to get a Stellar address for the owner.">
        <WalletPanel stateId="wallet-state" />
      </Card>

      {ready && (
        <Card id="wizard" icon={<IconChecklist />} title="Who gets what" hint="Nothing is sent until you save. Preview first.">
          <SimpleGrid cols={{ base: 1, sm: 2 }}>
            <TextInput id="total" label="Total to leave (XLM)" value={total} onChange={(e) => { setTotal(e.currentTarget.value); dirty(); }} />
            <TextInput id="denoms" label="Size of each vault in XLM (optional)" placeholder="10" value={denoms} onChange={(e) => { setDenoms(e.currentTarget.value); dirty(); }} />
          </SimpleGrid>
          <TextInput id="heirs" label="Heirs and shares (name:percent, separated by commas)" value={heirs} onChange={(e) => { setHeirs(e.currentTarget.value); dirty(); }} />
          <Checkbox id="demo" label="Use short DEMO timers (60 s check-in, 40 s grace)" checked={demo} onChange={(e) => { setDemo(e.currentTarget.checked); dirty(); }} />
          <Group><Button id="preview-btn" variant="light" leftSection={<IconEye size={18} />} onClick={async () => { const j = await run("preview", planArgs()); if (j) { setPreviewed(true); } }}>Preview cost and privacy score</Button></Group>
          <Out id="preview-out">{out.preview}</Out>
          <Checkbox id="confirm-plan" label="I reviewed the estimate" checked={confirmPlan} onChange={(e) => setConfirmPlan(e.currentTarget.checked)} />
          <Group><Button id="save-btn" disabled={!(previewed && confirmPlan)} onClick={() => { if (busy.current) return; busy.current = true; run("preview", [...planArgs(), "--yes"]).finally(() => { busy.current = false; }); }}>Save plan (sends no transaction)</Button></Group>
        </Card>
      )}

      {live && plan && (
        <>
          <Card id="invites" icon={<IconMailForward />} title="Invite your heirs" hint="Each heir gets a link, creates keys on their own device, and sends back only commitments.">
            <Group id="invite-list">
              {plan.heirs.map((h) => {
                const open = h.shards.filter((s) => !s.commitmentHex).length;
                return <Button key={h.id} variant="light" disabled={open === 0} onClick={() => run("invite", ["invite", "--heir", h.id])}>{`Create invite link for ${h.id} (${open} shard(s) waiting)`}</Button>;
              })}
            </Group>
            <Out id="invite-out">{out.invite}</Out>
            <Checkbox id="confirm-collect" label="Creating shards costs fees. Go ahead." checked={confirmCollect} onChange={(e) => setConfirmCollect(e.currentTarget.checked)} />
            <Group><Button id="collect-btn" disabled={!confirmCollect} onClick={() => run("collect", ["invite", "collect", "--yes"])}>Collect responses and create shards</Button></Group>
            <Out id="collect-out">{out.collect}</Out>
          </Card>

          <Card id="fund" icon={<IconCoins />} title="Fund the vaults" hint="Money goes in through the private pool, so the public sees no link between you and your heirs.">
            <Checkbox id="confirm-fund" label="Fund the shards through the private pool" checked={confirmFund} onChange={(e) => setConfirmFund(e.currentTarget.checked)} />
            <Group>
              <Button id="fund-btn" disabled={!confirmFund} onClick={async () => {
                const j = await run("fund", ["fund", "--yes"]);
                if (!j) return setPoolLeft("Pool balance left: unknown");
                const left = j.lines.filter((l) => l.includes("Pool balance left")).pop();
                setPoolLeft(j.error ? `ERROR: ${j.error}` : left ? left.slice(left.indexOf("Pool balance left")) : "Pool balance left: unknown");
              }}>Fund shards</Button>
              <Text id="pool-left" fz="sm" c="ink.6">{poolLeft}</Text>
            </Group>
            <Table.ScrollContainer minWidth={420}>
              <Table verticalSpacing="xs"><Table.Thead><Table.Tr><Table.Th>Heir</Table.Th><Table.Th>Shard</Table.Th><Table.Th>Status</Table.Th></Table.Tr></Table.Thead>
                <Table.Tbody id="fund-rows">{fundRows.map(([a, b, c], i) => <Table.Tr key={i}><Table.Td>{a}</Table.Td><Table.Td style={mono}>{b}</Table.Td><Table.Td><Badge variant="light" color={c === "funded" ? "teal" : c === "pending" ? "lantern" : "gray"}>{c}</Badge></Table.Td></Table.Tr>)}</Table.Tbody></Table>
            </Table.ScrollContainer>
          </Card>

          <Card id="dash" accent icon={<IconHeartHandshake />} title="Say “I am still here”" hint="One tap restarts the waiting period on every vault.">
            <Text id="due" fw={600} c="ink.7">{Number.isFinite(due) ? `Next check-in due: ${fmtWhen(due)}${plan.demo ? " (DEMO timers)" : ""}` : "No shard is live yet."}</Text>
            <Group><Button id="checkin-btn" color="lantern" c="ink.9" size="lg" radius="xl" leftSection={<IconHeartHandshake size={20} />} onClick={() => run("checkin", ["check-in"])}>I am still here (check in)</Button></Group>
            <Out id="checkin-out">{out.checkin}</Out>
            <Table.ScrollContainer minWidth={420}>
              <Table verticalSpacing="xs"><Table.Thead><Table.Tr><Table.Th>Shard</Table.Th><Table.Th>Last check-in</Table.Th><Table.Th>Due</Table.Th></Table.Tr></Table.Thead>
                <Table.Tbody id="dash-rows">{dashRows.map(([a, b, c], i) => <Table.Tr key={i}><Table.Td style={mono}>{a}</Table.Td><Table.Td>{fmtWhen(b)}</Table.Td><Table.Td>{fmtWhen(c)}</Table.Td></Table.Tr>)}</Table.Tbody></Table>
            </Table.ScrollContainer>
          </Card>

          <Card id="edits" icon={<IconPencil />} title="Change the plan" hint="Changes ask the receiving heir for a new invite; no funds move.">
            <SimpleGrid cols={{ base: 1, sm: 3 }}>
              <TextInput id="e-from" label="From heir" value={edit.from} onChange={(e) => setEdit({ ...edit, from: e.currentTarget.value })} />
              <TextInput id="e-to" label="To heir" value={edit.to} onChange={(e) => setEdit({ ...edit, to: e.currentTarget.value })} />
              <TextInput id="e-count" label="How many shards" value={edit.count} onChange={(e) => setEdit({ ...edit, count: e.currentTarget.value })} />
            </SimpleGrid>
            <Group><Button id="e-change-btn" variant="light" leftSection={<IconSend size={18} />} onClick={() => run("edit", ["split", "change", "--from", edit.from, "--to", edit.to, "--count", edit.count])}>Move shards</Button></Group>
            <SimpleGrid cols={{ base: 1, sm: 2 }}>
              <TextInput id="e-add-heir" label="Add shards for heir" value={edit.addHeir} onChange={(e) => setEdit({ ...edit, addHeir: e.currentTarget.value })} />
              <TextInput id="e-add-count" label="How many" value={edit.addCount} onChange={(e) => setEdit({ ...edit, addCount: e.currentTarget.value })} />
            </SimpleGrid>
            <Group><Button id="e-add-btn" variant="light" onClick={() => run("edit", ["shards", "add", "--heir", edit.addHeir, "--count", edit.addCount])}>Add shards</Button></Group>
            <Out id="edit-out">{out.edit}</Out>
          </Card>
        </>
      )}

      {ready && (
        <Card id="backup" icon={<IconKey />} title="Your recovery words" hint="Anyone with these 24 words controls your vaults. Show them only when you are alone, then write them down offline.">
          <Group><Button id="backup-btn" variant="light" color="red" onClick={async () => { try { setWords((await api("POST", "/api/backup", {})).words); } catch (e) { setWords(errText(e)); } }}>Show my 24 recovery words</Button></Group>
          <Out id="backup-out">{words}</Out>
        </Card>
      )}
    </AppPage>
  );
}

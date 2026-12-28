import { useEffect, useState } from "react";
import { Alert, Badge, Button, Group, List, Table, Text, Textarea } from "@mantine/core";
import { IconCertificate, IconFileExport, IconScale } from "@tabler/icons-react";
import { api, errText } from "../api";
import { AppPage, useLabels } from "../Shell";
import { Card, Limits } from "../ui";

interface Report {
  labels: string[]; allMatch: boolean; generatedAt: string; totalXlm: number;
  verification: { index: number; address: string; ok: boolean; reason?: string }[];
  balances: { address: string; stroops: string | number }[];
  valuation: { price: number | null; value: number; quote: string; note?: string; used: { name: string; price: number }[]; excluded: { name: string; price?: number; reason: string; detail: string }[] };
}

export default function Notary() {
  const initial = useLabels();
  const [text, setText] = useState("");
  const [msg, setMsg] = useState("");
  const [report, setReport] = useState<Report | null>(null);
  const [labels, setLabels] = useState<string[] | null>(null);
  useEffect(() => { if (initial && !labels) setLabels(initial); }, [initial, labels]);

  const verify = async () => {
    setMsg("checking...");
    try { const r = await api<Report>("POST", "/api/notary/verify", { text }); setReport(r); setLabels(r.labels); setMsg(""); } catch (e) { setMsg(errText(e)); }
  };
  const exportReport = () => {
    if (!report) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }));
    a.download = `heirline-report-${report.generatedAt.slice(0, 10)}.json`;
    a.click();
  };
  const bal = new Map((report?.balances ?? []).map((b) => [b.address, b.stroops]));
  const val = report?.valuation;
  const mono = { fontFamily: "ui-monospace, Menlo, monospace", fontSize: ".8rem", wordBreak: "break-all" as const };

  return (
    <AppPage labels={labels} title="Check that a plan is real" lead="Read-only. This page checks that a plan matches the chain and describes what it holds. It never asks for a key and cannot move funds.">
      <Limits items={[
        "A match means each shard on the chain holds the commitment the plan lists. It does not prove who the heirs are.",
        "Value is the median of the price sources listed in the report. A price is for information only and never moves funds.",
        "The private pool behind the funding step is testnet-only and unaudited.",
        "Short DEMO timers are for demos only. This is not a legal will and not legal advice.",
      ]} />
      <Card icon={<IconCertificate />} title="Paste the plan view" hint="Paste the file the owner exported (it lists shard addresses and commitments, nothing else).">
        <Textarea id="pkg" rows={6} autosize minRows={6} value={text} onChange={(e) => setText(e.currentTarget.value)} aria-label="Plan view" />
        <Group><Button id="verify-btn" onClick={verify}>Check against the chain</Button><Text id="msg" fz="sm" c="ink.6">{msg}</Text></Group>
      </Card>
      {report && val && (
        <Card id="result" accent icon={<IconScale />} title="Result">
          <Alert id="summary" color={report.allMatch ? "teal" : "red"} variant="light" radius="lg" className={report.allMatch ? "" : "bad"}>
            {report.allMatch ? "Every shard matches the plan." : "MISMATCH: at least one shard does not match the plan."}
          </Alert>
          <Table.ScrollContainer minWidth={480}>
            <Table verticalSpacing="xs"><Table.Thead><Table.Tr><Table.Th>#</Table.Th><Table.Th>Shard</Table.Th><Table.Th>Commitment</Table.Th><Table.Th>Balance (XLM)</Table.Th></Table.Tr></Table.Thead>
              <Table.Tbody id="rows">
                {report.verification.map((v) => (
                  <Table.Tr key={v.index}>
                    <Table.Td>{v.index}</Table.Td><Table.Td style={mono}>{v.address}</Table.Td>
                    <Table.Td className={v.ok ? "" : "bad"}>{v.ok ? <Badge variant="light" color="teal">match</Badge> : <Badge color="red">{`FLAGGED (${v.reason})`}</Badge>}</Table.Td>
                    <Table.Td>{(Number(bal.get(v.address) ?? 0) / 1e7).toFixed(7)}</Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody></Table>
          </Table.ScrollContainer>
          <Text component="h3" fz="lg" fw={700} m={0}>Value</Text>
          <Text id="value">{val.price === null ? `No value shown: ${val.note ?? "no usable price"}.` : `Total ${report.totalXlm.toFixed(7)} XLM is about ${val.value.toFixed(2)} ${val.quote} at ${val.price.toFixed(4)} per XLM (median of ${val.used.length + val.excluded.filter((e) => e.reason === "outlier").length} fresh feeds).`}</Text>
          <List id="feeds" spacing={4} fz="sm" c="ink.6">
            {[...val.used.map((u) => `${val.price === null ? "read" : "used"}: ${u.name} ${u.price}`), ...val.excluded.map((e) => `excluded (${e.reason}): ${e.name}${e.price !== undefined ? ` ${e.price}` : ""}: ${e.detail}`)].map((t) => <List.Item key={t}>{t}</List.Item>)}
          </List>
          <Group><Button id="export-btn" variant="light" leftSection={<IconFileExport size={18} />} onClick={exportReport}>Export report</Button></Group>
        </Card>
      )}
    </AppPage>
  );
}

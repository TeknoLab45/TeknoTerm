import { useState } from "react";
import { Combobox, Select, Switch } from "../form";
import { setSettings, useSettings } from "../../lib/settings";
import { Row, SectionShell } from "./ui";
import { useT } from "../../lib/i18n";

export default function Connection({ groups }: { groups: string[] }) {
  const tr = useT();
  const c = useSettings().connection;
  const set = (p: Partial<typeof c>) => setSettings("connection", p);
  const [port, setPort] = useState(String(c.newHostPort));
  const [user, setUser] = useState(c.newHostUser);
  return (
    <SectionShell title={tr("info.connection")} section="connection">
      <Row label={tr("set.refresh")} help={tr("set.refreshHelp")}>
        <Select value={c.refreshSec} onChange={(v) => set({ refreshSec: v as 1 | 2 | 3 | 4 | 5 | 10 })} className="w-28" options={[1, 2, 3, 4, 5, 10].map((n) => ({ value: n, label: tr("dash.sec", { n }) }))} />
      </Row>
      <Row label={tr("set.snipTimeout")} help={tr("set.snipTimeoutHelp")}>
        <Select value={c.snippetTimeout} onChange={(v) => set({ snippetTimeout: v })} className="w-28"
          options={[...new Set([10, 30, 60, 120, 300, 600, c.snippetTimeout])].sort((a, b) => a - b).map((n) => ({ value: n, label: tr("dash.sec", { n }) }))} />
      </Row>
      <Row label={tr("set.multiline")} help={tr("set.multilineHelp")}>
        <Switch checked={c.confirmMultiline} onChange={(v) => set({ confirmMultiline: v })} />
      </Row>
      <Row label={tr("set.newUser")}>
        <input className="inp w-44" value={user} onChange={(e) => setUser(e.target.value)} onBlur={() => { const v = user.trim() || "root"; setUser(v); set({ newHostUser: v }); }} />
      </Row>
      <Row label={tr("set.newPort")} help="1–65535">
        <input className="inp w-28" inputMode="numeric" value={port} onChange={(e) => setPort(e.target.value.replace(/\D/g, ""))}
          onBlur={() => { const n = Number(port); const v = n >= 1 && n <= 65535 ? n : 22; setPort(String(v)); set({ newHostPort: v }); }} />
      </Row>
      <Row label={tr("set.newGroup")} help={tr("set.newGroupHelp")}>
        <div className="w-44"><Combobox value={c.newHostGroup} onChange={(v) => set({ newHostGroup: v.trim() })} options={groups} placeholder={groups[0] ?? "GENEL"} /></div>
      </Row>
    </SectionShell>
  );
}

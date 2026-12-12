import { useState } from "react";
import { Combobox, Select, Switch } from "../form";
import { setSettings, useSettings } from "../../lib/settings";
import { Row, SectionShell } from "./ui";

export default function Connection({ groups }: { groups: string[] }) {
  const c = useSettings().connection;
  const set = (p: Partial<typeof c>) => setSettings("connection", p);
  const [port, setPort] = useState(String(c.newHostPort));
  const [user, setUser] = useState(c.newHostUser);
  return (
    <SectionShell title="Bağlantı" section="connection">
      <Row label="Veri yenileme süresi" help="Oturum başlığındaki CPU/RAM/disk bilgisi ve Dashboard bu süreyle yenilenir. Kısa süre sunucuya daha çok sorgu demektir.">
        <Select value={c.refreshSec} onChange={(v) => set({ refreshSec: v as 1 | 2 | 3 | 4 | 5 | 10 })} className="w-28" options={[1, 2, 3, 4, 5, 10].map((n) => ({ value: n, label: `${n} sn` }))} />
      </Row>
      <Row label="Snippet komut zaman aşımı" help="Toplu çalıştırmada bir komutun en çok bekleneceği süre (Snippetler sayfasında da değiştirilebilir).">
        <Select value={c.snippetTimeout} onChange={(v) => set({ snippetTimeout: v })} className="w-28"
          options={[...new Set([10, 30, 60, 120, 300, 600, c.snippetTimeout])].sort((a, b) => a - b).map((n) => ({ value: n, label: `${n} sn` }))} />
      </Row>
      <Row label="Çok satırlı komutta onay iste" help="Snippet birden çok satırsa terminale göndermeden önce sorar.">
        <Switch checked={c.confirmMultiline} onChange={(v) => set({ confirmMultiline: v })} />
      </Row>
      <Row label="Yeni sunucu: kullanıcı">
        <input className="inp w-44" value={user} onChange={(e) => setUser(e.target.value)} onBlur={() => { const v = user.trim() || "root"; setUser(v); set({ newHostUser: v }); }} />
      </Row>
      <Row label="Yeni sunucu: port" help="1–65535">
        <input className="inp w-28" inputMode="numeric" value={port} onChange={(e) => setPort(e.target.value.replace(/\D/g, ""))}
          onBlur={() => { const n = Number(port); const v = n >= 1 && n <= 65535 ? n : 22; setPort(String(v)); set({ newHostPort: v }); }} />
      </Row>
      <Row label="Yeni sunucu: grup" help="Boşsa mevcut ilk grup kullanılır.">
        <div className="w-44"><Combobox value={c.newHostGroup} onChange={(v) => set({ newHostGroup: v.trim() })} options={groups} placeholder={groups[0] ?? "GENEL"} /></div>
      </Row>
    </SectionShell>
  );
}

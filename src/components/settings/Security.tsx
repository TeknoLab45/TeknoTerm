import { useCallback, useEffect, useState } from "react";
import { Trash2 } from "../../lib/icons";
import { knownHostsDelete, knownHostsList, secretDelete } from "../../lib/api";
import type { Host, KnownHostInfo } from "../../types";
import { useDialogs } from "../Dialogs";
import { Row, SectionShell } from "./ui";

export default function Security({ hosts, notify }: { hosts: Host[]; notify: (m: string) => void }) {
  const { confirm } = useDialogs();
  const [list, setList] = useState<KnownHostInfo[] | null>(null);
  const reload = useCallback(() => { knownHostsList().then(setList).catch((e) => { setList([]); notify(String(e)); }); }, [notify]);
  useEffect(reload, [reload]);

  const del = async (k: KnownHostInfo) => {
    const ok = await confirm({
      title: "Sunucu anahtarını sil",
      message: <><b className="font-mono text-slate-100">{k.key}</b> için kayıtlı anahtar silinecek. Bir sonraki bağlantıda sunucunun anahtarı doğrulanmadan yeniden kaydedilir (ilk bağlantıdaki gibi).</>,
      danger: true,
    });
    if (!ok) return;
    try { await knownHostsDelete(k.key); notify("Kayıt silindi"); } catch (e) { notify(String(e)); }
    reload();
  };

  const clearSecrets = async () => {
    const ok = await confirm({
      title: "Kayıtlı parolaları temizle",
      message: <>Windows Kimlik Bilgileri&apos;nde saklanan <b className="text-slate-100">tüm sunucu parolaları ve anahtar parolaları</b> silinir ({hosts.length} sunucu). Sunucular silinmez; bağlanırken parola yeniden sorulur.</>,
      danger: true, confirmLabel: "Temizle",
    });
    if (!ok) return;
    await Promise.all(hosts.map((h) => secretDelete(h.id).catch(() => {})));
    notify("Kayıtlı parolalar temizlendi");
  };

  return (
    <SectionShell title="Güvenlik">
      <Row label="Kayıtlı parolaları temizle" help="Tüm sunucuların keyring kayıtlarını siler.">
        <button onClick={clearSecrets} disabled={hosts.length === 0} className="btn-s !px-3 !py-1.5 !text-danger disabled:opacity-50">Temizle</button>
      </Row>
      <div className="pt-4">
        <div className="text-xs text-slate-200 mb-1">Bilinen sunucu anahtarları</div>
        <p className="text-[11px] text-slate-500 mb-2 leading-snug">Sunucuya ilk bağlanışta kaydedilir; anahtar değişirse bağlantı reddedilir. Sunucuyu yeniden kurduysanız kaydı silin.</p>
        <div className="rounded-lg border border-obsidian-700 divide-y divide-obsidian-700/60">
          {list === null && <p className="p-3 text-xs text-slate-500">Yükleniyor...</p>}
          {list?.length === 0 && <p className="p-3 text-xs text-slate-500">Kayıtlı anahtar yok.</p>}
          {list?.map((k) => (
            <div key={k.key} className="flex items-center gap-3 px-3 py-2">
              <span className="font-mono text-xs text-slate-200 w-56 truncate">{k.key}</span>
              <span className="font-mono text-[11px] text-slate-500 flex-1 truncate" title={k.fingerprint}>{k.fingerprint}</span>
              <button onClick={() => del(k)} title="Kaydı sil" className="w-7 h-7 rounded-md flex items-center justify-center text-slate-400 hover:bg-obsidian-800 hover:text-danger"><Trash2 size={13} /></button>
            </div>
          ))}
        </div>
      </div>
    </SectionShell>
  );
}

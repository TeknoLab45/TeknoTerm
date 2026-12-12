import { useEffect, useRef, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { AlertCircle, CircleCheck, Key, Loader2, Lock, Plug, Server, X } from "../lib/icons";
import type { Host } from "../types";
import { secretHas, sshTest, uid } from "../lib/api";
import { getSettings } from "../lib/settings";
import { Modal } from "./Dialogs";
import { Combobox, Field, PasswordInput, Segmented, Switch } from "./form";

export interface SaveOpts {
  /** Formda yazılan yeni parola / anahtar parolası ("" = değişmedi). */
  secret: string;
  /** Yeni bilgiyi Windows Kimlik Bilgileri'nde sakla. */
  remember: boolean;
  /** Keyring'deki eski kaydı sil. */
  deleteSecret: boolean;
}

const kindOf = (auth: Host["auth"]) => (auth === "key" ? "passphrase" : "password") as "password" | "passphrase";
const storedKind = (h: Host) => h.secretKind ?? kindOf(h.auth);

const sectionCls = "text-[10px] font-semibold uppercase tracking-wider text-slate-500";

export function HostForm({ initial, groups, onSave, onClose }: {
  initial: Host | null; groups: string[]; onSave: (h: Host, o: SaveOpts, connect: boolean) => void; onClose: () => void;
}) {
  const id = useRef(initial?.id ?? uid());
  const [addr, setAddr] = useState(initial?.host ?? "");
  const [port, setPort] = useState(String(initial?.port ?? getSettings().connection.newHostPort));
  const [user, setUser] = useState(initial?.user ?? getSettings().connection.newHostUser);
  const [name, setName] = useState(initial?.name ?? "");
  const [group, setGroup] = useState(initial?.group ?? (getSettings().connection.newHostGroup || groups[0] || "GENEL"));
  const [auth, setAuth] = useState<Host["auth"]>(initial?.auth ?? "password");
  const [keyPath, setKeyPath] = useState(initial?.keyPath ?? "");
  const [secret, setSecret] = useState("");
  const [remember, setRemember] = useState(true);
  const [hasSecret, setHasSecret] = useState(false);
  const [delSecret, setDelSecret] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [test, setTest] = useState<{ state: "idle" | "busy" | "ok" | "err"; msg: string }>({ state: "idle", msg: "" });
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!initial) return;
    secretHas(initial.id).then((v) => { setHasSecret(v); setRemember(v); }).catch(() => {});
  }, [initial]);

  const mismatch = !!initial && hasSecret && storedKind(initial) !== kindOf(auth);
  const usableStored = hasSecret && !mismatch && !delSecret;

  /** "kullanıcı@adres:port" yapıştırılırsa alanlara böl. */
  const onAddr = (v: string) => {
    const m = v.trim().match(/^(?:([^@\s]+)@)?([^@:\s/]+)(?::(\d{1,5}))?$/);
    if ((v.includes("@") || /:\d+$/.test(v)) && m && v.split(":").length <= 2) {
      if (m[1]) setUser(m[1]);
      if (m[3]) setPort(m[3]);
      setAddr(m[2]);
    } else setAddr(v);
    setErrors((e) => ({ ...e, addr: "" }));
  };

  const validate = () => {
    const e: Record<string, string> = {};
    const a = addr.trim();
    if (!a) e.addr = "Sunucu adresi gerekli.";
    else if (/\s/.test(a)) e.addr = "Adres boşluk içeremez.";
    const p = Number(port);
    if (!/^\d+$/.test(port) || p < 1 || p > 65535) e.port = "Port 1–65535 arası olmalı.";
    if (!user.trim()) e.user = "Kullanıcı adı gerekli.";
    if (auth === "key" && !keyPath.trim()) e.keyPath = "Anahtar dosyası seçin.";
    setErrors(e);
    if (Object.keys(e).length) {
      const first = ["addr", "port", "user", "keyPath"].find((k) => e[k]);
      requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>(`[data-field="${first}"] input, [data-field="${first}"] button`)?.focus());
    }
    return Object.keys(e).length === 0;
  };

  const build = (): Host => ({
    id: id.current,
    name: name.trim() || addr.trim(),
    group: group.trim() || "GENEL",
    host: addr.trim(),
    port: Number(port),
    user: user.trim(),
    auth,
    keyPath: auth === "key" ? keyPath.trim() : undefined,
  });

  const submit = (connect: boolean) => {
    if (!validate()) return;
    const h = build();
    const typed = secret !== "";
    const storeNew = typed && remember;
    const deleteSecret = hasSecret && !storeNew && (delSecret || mismatch || !remember);
    if (storeNew) h.secretKind = kindOf(auth);
    else if (initial && hasSecret && !deleteSecret) h.secretKind = storedKind(initial);
    onSave(h, { secret, remember, deleteSecret }, connect);
  };

  const runTest = async () => {
    if (!validate()) return;
    setTest({ state: "busy", msg: "" });
    try {
      const ms = await sshTest(build(), secret || null, usableStored);
      setTest({ state: "ok", msg: `Bağlandı (${ms} ms)` });
    } catch (e) {
      setTest({ state: "err", msg: String(e).replace(/^Error:\s*/, "") });
    }
  };

  const pickKey = async () => {
    const f = await open({ multiple: false });
    if (typeof f === "string") { setKeyPath(f); setErrors((e) => ({ ...e, keyPath: "" })); }
  };
  const keyBase = keyPath.split(/[\\/]/).pop() ?? "";
  const keyDir = keyPath.slice(0, keyPath.length - keyBase.length);
  const inv = (k: string) => (errors[k] ? "!border-danger" : "");
  const secretWord = auth === "key" ? "anahtar parolası" : "parola";

  return (
    <Modal
      size="form"
      title={<span className="flex items-center gap-2"><Server size={16} className="text-accent shrink-0" />{initial ? "Sunucuyu Düzenle" : "Yeni Sunucu"}<span className="text-[11px] font-normal text-slate-500">SSH ve SFTP bağlantısı</span></span>}
      onClose={onClose}
    >
      <form ref={formRef} noValidate onSubmit={(e) => { e.preventDefault(); submit(!initial); }} className="p-4 space-y-4 text-xs">
        <section className="space-y-3">
          <div className={sectionCls}>Bağlantı</div>
          <div className="grid grid-cols-[1fr_5rem] gap-2">
            <div data-field="addr"><Field label="Sunucu adresi" required error={errors.addr} help="IP, alan adı ya da Tailscale adı. user@host:port yapıştırabilirsiniz.">
              {(fid) => <input id={fid} autoFocus className={`inp font-mono ${inv("addr")}`} value={addr} placeholder="örn. 203.0.113.10 veya sunucum.example.com" onChange={(e) => onAddr(e.target.value)} />}
            </Field></div>
            <div data-field="port"><Field label="Port" error={errors.port}>
              {(fid) => <input id={fid} className={`inp font-mono ${inv("port")}`} inputMode="numeric" maxLength={5} value={port} onChange={(e) => { setPort(e.target.value.replace(/\D/g, "")); setErrors((x) => ({ ...x, port: "" })); }} />}
            </Field></div>
          </div>
          <div data-field="user"><Field label="Kullanıcı" required error={errors.user}>
            {(fid) => <input id={fid} className={`inp font-mono ${inv("user")}`} value={user} onChange={(e) => { setUser(e.target.value); setErrors((x) => ({ ...x, user: "" })); }} />}
          </Field></div>
        </section>

        <section className="space-y-3">
          <div className={sectionCls}>Kimlik doğrulama</div>
          <Segmented value={auth} onChange={(v) => { setAuth(v); setSecret(""); setTest({ state: "idle", msg: "" }); }} options={[
            { value: "password", label: "Parola", icon: <Lock size={13} /> },
            { value: "key", label: "SSH anahtarı", icon: <Key size={13} /> },
          ]} />
          {auth === "key" && (
            <div data-field="keyPath"><Field label="Anahtar dosyası" required error={errors.keyPath}>
              {() => (
                <div className="flex gap-2">
                  <button type="button" onClick={pickKey} className={`inp text-left font-mono truncate flex-1 ${inv("keyPath")}`}>
                    {keyPath ? <><span className="text-slate-100">{keyBase}</span><span className="text-slate-500 ml-2">{keyDir}</span></> : <span className="text-slate-600">örn. id_ed25519</span>}
                  </button>
                  <button type="button" className="btn-s !px-3" onClick={pickKey}>Gözat</button>
                </div>
              )}
            </Field></div>
          )}
          <Field label={auth === "key" ? "Anahtar parolası (varsa)" : "Parola"}
            help={mismatch ? `Önceki kayıtlı ${storedKind(initial!) === "password" ? "parola" : "anahtar parolası"} silinecek.` : undefined}>
            {(fid) => (
              <>
                <PasswordInput id={fid} value={secret} onChange={setSecret}
                  placeholder={usableStored ? "(değiştirmek için yazın)" : delSecret ? "(kayıt kaldırılacak)" : ""} />
                {usableStored && (
                  <div className="mt-1.5 flex items-center gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-success/15 text-success"><CircleCheck size={12} /> Kayıtlı {secretWord}</span>
                    <button type="button" onClick={() => setDelSecret(true)} className="text-slate-400 hover:text-danger flex items-center gap-1"><X size={11} /> Kaldır</button>
                  </div>
                )}
                {delSecret && hasSecret && (
                  <div className="mt-1.5 text-[11px] text-warn flex items-center gap-2">Kayıtlı {secretWord} kaydedince silinecek.
                    <button type="button" onClick={() => setDelSecret(false)} className="text-slate-400 hover:text-slate-200 underline">Geri al</button></div>
                )}
              </>
            )}
          </Field>
          <Switch checked={remember} onChange={setRemember}>
            <span className="text-slate-300">{auth === "key" ? "Anahtar parolasını" : "Parolayı"} Windows Kimlik Bilgileri'nde sakla</span>
          </Switch>
          {!remember && <p className="text-[11px] text-slate-500 -mt-1">Kapalıyken bağlanırken her seferinde sorulur.</p>}
        </section>

        <section className="space-y-3">
          <div className={sectionCls}>Düzen</div>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Görünen ad">
              {(fid) => <input id={fid} className="inp" value={name} placeholder={addr.trim() || "örn. hetzner-db-01"} onChange={(e) => setName(e.target.value)} />}
            </Field>
            <Field label="Grup">
              {(fid) => <Combobox id={fid} value={group} onChange={setGroup} options={groups} placeholder="GENEL" newLabel="Yeni grup" />}
            </Field>
          </div>
        </section>

        <div className="pt-3 border-t border-obsidian-700 flex items-center gap-2">
          <button type="button" onClick={runTest} disabled={test.state === "busy"} className="btn-s !px-3 !py-1.5 flex items-center gap-1.5 shrink-0">
            {test.state === "busy" ? <Loader2 size={13} className="animate-spin" /> : <Plug size={13} />} Bağlantıyı test et
          </button>
          <span className={`text-[11px] min-w-0 flex items-center gap-1 ${test.state === "ok" ? "text-success" : "text-danger"}`}>
            {test.state === "ok" && <><CircleCheck size={13} className="shrink-0" /> {test.msg}</>}
            {test.state === "err" && <><AlertCircle size={13} className="shrink-0" /> <span className="truncate" title={test.msg}>{test.msg}</span></>}
          </span>
          <div className="flex-1" />
          <button type="button" onClick={onClose} className="px-3 py-2 rounded-lg text-slate-300 hover:bg-obsidian-800">İptal</button>
          {initial ? (
            <>
              <button type="button" onClick={() => submit(true)} className="px-3 py-2 rounded-lg border border-obsidian-600 text-slate-200 hover:bg-obsidian-800">Kaydet ve bağlan</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-amberwarm-500 hover:bg-amberwarm-400 text-[#090A0D] font-semibold">Kaydet</button>
            </>
          ) : (
            <>
              <button type="button" onClick={() => submit(false)} className="px-3 py-2 rounded-lg border border-obsidian-600 text-slate-200 hover:bg-obsidian-800">Kaydet</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-amberwarm-500 hover:bg-amberwarm-400 text-[#090A0D] font-semibold">Kaydet ve bağlan</button>
            </>
          )}
        </div>
      </form>
    </Modal>
  );
}

import { useEffect, useRef, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { AlertCircle, CircleCheck, Key, Loader2, Lock, Plug, Server, X } from "../lib/icons";
import type { Host } from "../types";
import { secretHas, sshTest, uid } from "../lib/api";
import { getSettings } from "../lib/settings";
import { Modal } from "./Dialogs";
import { Combobox, Field, PasswordInput, Segmented, Switch } from "./form";
import { useT } from "../lib/i18n";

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
  const t = useT();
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
    if (!a) e.addr = t("form.errAddr");
    else if (/\s/.test(a)) e.addr = t("form.errSpace");
    const p = Number(port);
    if (!/^\d+$/.test(port) || p < 1 || p > 65535) e.port = t("form.errPort");
    if (!user.trim()) e.user = t("form.errUser");
    if (auth === "key" && !keyPath.trim()) e.keyPath = t("form.errKey");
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
      setTest({ state: "ok", msg: t("form.connected", { ms }) });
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
  const secretWord = auth === "key" ? t("form.passphraseWord") : t("form.pwWord");

  return (
    <Modal
      size="form"
      title={<span className="flex items-center gap-2"><Server size={16} className="text-accent shrink-0" />{initial ? t("form.editTitle") : t("form.newTitle")}<span className="text-[11px] font-normal text-slate-500">{t("form.subtitle")}</span></span>}
      onClose={onClose}
    >
      <form ref={formRef} noValidate onSubmit={(e) => { e.preventDefault(); submit(!initial); }} className="p-4 space-y-4 text-xs">
        <section className="space-y-3">
          <div className={sectionCls}>{t("info.connection")}</div>
          <div className="grid grid-cols-[1fr_5rem] gap-2">
            <div data-field="addr"><Field label={t("form.addr")} required error={errors.addr} help={t("form.addrHelp")}>
              {(fid) => <input id={fid} autoFocus className={`inp font-mono ${inv("addr")}`} value={addr} placeholder={t("form.addrPh")} onChange={(e) => onAddr(e.target.value)} />}
            </Field></div>
            <div data-field="port"><Field label="Port" error={errors.port}>
              {(fid) => <input id={fid} className={`inp font-mono ${inv("port")}`} inputMode="numeric" maxLength={5} value={port} onChange={(e) => { setPort(e.target.value.replace(/\D/g, "")); setErrors((x) => ({ ...x, port: "" })); }} />}
            </Field></div>
          </div>
          <div data-field="user"><Field label={t("info.user")} required error={errors.user}>
            {(fid) => <input id={fid} className={`inp font-mono ${inv("user")}`} value={user} onChange={(e) => { setUser(e.target.value); setErrors((x) => ({ ...x, user: "" })); }} />}
          </Field></div>
        </section>

        <section className="space-y-3">
          <div className={sectionCls}>{t("info.auth")}</div>
          <Segmented value={auth} onChange={(v) => { setAuth(v); setSecret(""); setTest({ state: "idle", msg: "" }); }} options={[
            { value: "password", label: t("info.authPw"), icon: <Lock size={13} /> },
            { value: "key", label: t("info.authKey"), icon: <Key size={13} /> },
          ]} />
          {auth === "key" && (
            <div data-field="keyPath"><Field label={t("form.keyFile")} required error={errors.keyPath}>
              {() => (
                <div className="flex gap-2">
                  <button type="button" onClick={pickKey} className={`inp text-left font-mono truncate flex-1 ${inv("keyPath")}`}>
                    {keyPath ? <><span className="text-slate-100">{keyBase}</span><span className="text-slate-500 ml-2">{keyDir}</span></> : <span className="text-slate-600">{t("form.keyPh")}</span>}
                  </button>
                  <button type="button" className="btn-s !px-3" onClick={pickKey}>{t("form.browse")}</button>
                </div>
              )}
            </Field></div>
          )}
          <Field label={auth === "key" ? t("form.passphraseOpt") : t("info.authPw")}
            help={mismatch ? t("form.mismatch", { what: storedKind(initial!) === "password" ? t("form.pwWord") : t("form.passphraseWord") }) : undefined}>
            {(fid) => (
              <>
                <PasswordInput id={fid} value={secret} onChange={setSecret}
                  placeholder={usableStored ? t("form.typeToChange") : delSecret ? t("form.willRemove") : ""} />
                {usableStored && (
                  <div className="mt-1.5 flex items-center gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-success/15 text-success"><CircleCheck size={12} /> {t("form.saved", { what: secretWord })}</span>
                    <button type="button" onClick={() => setDelSecret(true)} className="text-slate-400 hover:text-danger flex items-center gap-1"><X size={11} /> {t("form.remove")}</button>
                  </div>
                )}
                {delSecret && hasSecret && (
                  <div className="mt-1.5 text-[11px] text-warn flex items-center gap-2">{t("form.willDelete", { what: secretWord })}
                    <button type="button" onClick={() => setDelSecret(false)} className="text-slate-400 hover:text-slate-200 underline">{t("form.undo")}</button></div>
                )}
              </>
            )}
          </Field>
          <Switch checked={remember} onChange={setRemember}>
            <span className="text-slate-300">{auth === "key" ? t("form.rememberKey") : t("form.rememberPw")}</span>
          </Switch>
          {!remember && <p className="text-[11px] text-slate-500 -mt-1">{t("form.askEvery")}</p>}
        </section>

        <section className="space-y-3">
          <div className={sectionCls}>{t("form.layout")}</div>
          <div className="grid grid-cols-2 gap-2">
            <Field label={t("form.displayName")}>
              {(fid) => <input id={fid} className="inp" value={name} placeholder={addr.trim() || t("form.namePh")} onChange={(e) => setName(e.target.value)} />}
            </Field>
            <Field label={t("info.group")}>
              {(fid) => <Combobox id={fid} value={group} onChange={setGroup} options={groups} placeholder="GENEL" newLabel={t("form.newGroup")} />}
            </Field>
          </div>
        </section>

        <div className="pt-3 border-t border-obsidian-700 flex items-center gap-2">
          <button type="button" onClick={runTest} disabled={test.state === "busy"} className="btn-s !px-3 !py-1.5 flex items-center gap-1.5 shrink-0">
            {test.state === "busy" ? <Loader2 size={13} className="animate-spin" /> : <Plug size={13} />} {t("form.test")}
          </button>
          <span className={`text-[11px] min-w-0 flex items-center gap-1 ${test.state === "ok" ? "text-success" : "text-danger"}`}>
            {test.state === "ok" && <><CircleCheck size={13} className="shrink-0" /> {test.msg}</>}
            {test.state === "err" && <><AlertCircle size={13} className="shrink-0" /> <span className="truncate" title={test.msg}>{test.msg}</span></>}
          </span>
          <div className="flex-1" />
          <button type="button" onClick={onClose} className="px-3 py-2 rounded-lg text-slate-300 hover:bg-obsidian-800">{t("common.cancel")}</button>
          {initial ? (
            <>
              <button type="button" onClick={() => submit(true)} className="px-3 py-2 rounded-lg border border-obsidian-600 text-slate-200 hover:bg-obsidian-800">{t("form.saveConnect")}</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-amberwarm-500 hover:bg-amberwarm-400 text-[#090A0D] font-semibold">{t("common.save")}</button>
            </>
          ) : (
            <>
              <button type="button" onClick={() => submit(false)} className="px-3 py-2 rounded-lg border border-obsidian-600 text-slate-200 hover:bg-obsidian-800">{t("common.save")}</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-amberwarm-500 hover:bg-amberwarm-400 text-[#090A0D] font-semibold">{t("form.saveConnect")}</button>
            </>
          )}
        </div>
      </form>
    </Modal>
  );
}

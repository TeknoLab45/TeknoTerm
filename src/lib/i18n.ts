import { Fragment, createElement, type ReactNode } from "react";
import { getSettings, useSettings } from "./settings";
import { app } from "./i18n/app";
import { common } from "./i18n/common";
import { hosts } from "./i18n/hosts";
import { session } from "./i18n/session";
import { sftp } from "./i18n/sftp";
import { snippets } from "./i18n/snippets";
import { dash } from "./i18n/dash";
import { settingsDict } from "./i18n/settings";
import { backupDict } from "./i18n/backup";

const D = { ...app, ...common, ...hosts, ...session, ...sftp, ...snippets, ...dash, ...settingsDict, ...backupDict };
export type TKey = keyof typeof D;
export type Lang = "tr" | "en";
type Params = Record<string, string | number>;

function fill(s: string, p?: Params) {
  return p ? s.replace(/\{(\w+)\}/g, (m, k) => (k in p ? String(p[k]) : m)) : s;
}

/** Anlık dilde çeviri. Bileşenlerde dil değişince yeniden çizim için `useT()` kullanın. */
export function t(key: TKey, p?: Params): string {
  const e = D[key];
  return fill(getSettings().general.lang === "en" ? e[1] : e[0], p);
}

/** Bileşen için: dil değişince bileşeni yeniden çizdirir. */
export function useT() {
  useSettings();
  return t;
}

/** Parçası JSX olan çeviri: `{ad}` yer tutucuları verilen düğümlerle değişir. */
export function tj(key: TKey, p: Record<string, ReactNode>): ReactNode {
  const e = D[key];
  const s = getSettings().general.lang === "en" ? e[1] : e[0];
  return s.split(/(\{\w+\})/g).map((part, i) => {
    const m = /^\{(\w+)\}$/.exec(part);
    return createElement(Fragment, { key: i }, m && m[1] in p ? p[m[1]] : part);
  });
}

export const currentLang = (): Lang => (getSettings().general.lang === "en" ? "en" : "tr");
/** Tarih/saat biçimlendirme için yerel ayar. */
export const locale = () => (currentLang() === "en" ? "en-US" : "tr-TR");

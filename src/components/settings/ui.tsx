import type { ReactNode } from "react";
import { RotateCw } from "../../lib/icons";
import { resetSection } from "../../lib/settings";
import type { SettingsSection } from "../../types";
import { useT } from "../../lib/i18n";

/** Ayar satırı: solda ad + açıklama, sağda denetim. */
export function Row({ label, help, children }: { label: string; help?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-6 py-3 border-b border-obsidian-700/60 last:border-0">
      <div className="min-w-0">
        <div className="text-xs text-slate-200">{label}</div>
        {help && <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">{help}</div>}
      </div>
      <div className="shrink-0 flex items-center">{children}</div>
    </div>
  );
}

export function SectionShell({ title, section, children }: { title: string; section?: SettingsSection; children: ReactNode }) {
  const t = useT();
  return (
    <div className="max-w-2xl">
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-sm font-semibold text-slate-100">{title}</h2>
        {section && (
          <button onClick={() => resetSection(section)} className="btn-s !px-2.5 !py-1 flex items-center gap-1.5"><RotateCw size={11} /> {t("set.reset")}</button>
        )}
      </div>
      <div>{children}</div>
    </div>
  );
}

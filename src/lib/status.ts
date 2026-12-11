export type SessionStatus = "connecting" | "online" | "closed" | "error";

/** Tek yerden durum rengi (sekme ve sidebar noktası). */
export function statusColor(s?: SessionStatus | null): string {
  switch (s) {
    case "online":
      return "bg-emerald-400";
    case "connecting":
      return "bg-amberwarm-400 status-pulse";
    case "error":
      return "bg-rose-500";
    default:
      return "bg-slate-600";
  }
}

const RANK: Record<SessionStatus, number> = { online: 3, connecting: 2, error: 1, closed: 0 };

/** Bir sunucunun birden çok sekmesinden en iyi durumu seçer. */
export function bestStatus(list: Array<SessionStatus | undefined>): SessionStatus | null {
  let best: SessionStatus | null = null;
  for (const s of list) {
    if (s && (best === null || RANK[s] > RANK[best])) best = s;
  }
  return best;
}

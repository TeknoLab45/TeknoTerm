import type { Host } from "../types";

/** Sunucuyu taşır: hedef gruba alır; `beforeId` varsa onun önüne, yoksa hedef grubun sonuna koyar. */
export function moveHost(hosts: Host[], id: string, targetGroup: string, beforeId: string | null): Host[] {
  const h = hosts.find((x) => x.id === id);
  if (!h || beforeId === id) return hosts;
  const rest = hosts.filter((x) => x.id !== id);
  const moved: Host = h.group === targetGroup ? h : { ...h, group: targetGroup };
  let at = beforeId ? rest.findIndex((x) => x.id === beforeId) : -1;
  if (at < 0) {
    let last = -1;
    rest.forEach((x, i) => { if (x.group === targetGroup) last = i; });
    at = last < 0 ? rest.length : last + 1;
  }
  const out = [...rest.slice(0, at), moved, ...rest.slice(at)];
  return out.length === hosts.length ? out : hosts;
}

/** Grubu (tüm sunucularıyla, iç sırayı koruyarak) `beforeGroup` önüne ya da sona taşır. */
export function moveGroup(hosts: Host[], group: string, beforeGroup: string | null): Host[] {
  if (group === beforeGroup) return hosts;
  const order: string[] = [];
  const map = new Map<string, Host[]>();
  for (const h of hosts) {
    if (!map.has(h.group)) { map.set(h.group, []); order.push(h.group); }
    map.get(h.group)!.push(h);
  }
  if (!map.has(group)) return hosts;
  const rest = order.filter((g) => g !== group);
  const at = beforeGroup !== null && rest.includes(beforeGroup) ? rest.indexOf(beforeGroup) : rest.length;
  rest.splice(at, 0, group);
  const out = rest.flatMap((g) => map.get(g)!);
  return out.length === hosts.length ? out : hosts;
}

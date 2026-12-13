import { useEffect, useState } from "react";
import { get } from "./api";

type Slot<T> = { path: string | null; data: T | null; error: string | null };

/** Fetches `path`; loading is derived (the last settled path differs from the requested one). */
export function useFetch<T>(path: string | null) {
  const [slot, setSlot] = useState<Slot<T>>({ path: null, data: null, error: null });

  useEffect(() => {
    if (!path) return;
    let live = true;
    get<T>(path)
      .then((data) => live && setSlot({ path, data, error: null }))
      .catch((e) => live && setSlot((s) => ({ path, data: s.data, error: e.message })));
    return () => { live = false; };
  }, [path]);

  const loading = path != null && slot.path !== path;
  return { data: slot.data, error: loading ? null : slot.error, loading };
}

/** Map driver_id -> constructor_id across every race, for colouring drivers by team. */
export function useDriverTeams(rounds: number[]) {
  const [map, setMap] = useState<Record<string, string>>({});
  const key = rounds.join(",");
  useEffect(() => {
    if (!key) return;
    let live = true;
    Promise.all(key.split(",").map((r) =>
      get<{ driver_id: string; constructor_id: string }[]>(`/api/races/${r}/results`).catch(() => [])))
      .then((all) => {
        if (!live) return;
        const m: Record<string, string> = {};
        all.flat().forEach((r) => { m[r.driver_id] = r.constructor_id; });
        setMap(m);
      });
    return () => { live = false; };
  }, [key]);
  return map;
}

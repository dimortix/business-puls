import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "./client";

/** GET-запрос с состоянием загрузки. path = null — запрос не нужен (например, группа A).
 *  При перезагрузке старые данные остаются на экране, чтобы страница не мигала. */
export function useApi<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(path !== null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (path === null) {
      setLoading(false);
      return;
    }
    let alive = true;
    setLoading(true);
    setError("");
    api<T>(path)
      .then((v) => alive && setData(v))
      .catch((e) => alive && setError(e instanceof ApiError ? e.message : "Не удалось загрузить данные"))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [path, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { data, error, loading, reload };
}

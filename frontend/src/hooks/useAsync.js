import { useCallback, useEffect, useState } from "react";
export default function useAsync(fn, deps = []) {
  const [data, setData] = useState(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  const run = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await fn());
    } catch (e) {
      setError(
        e.response?.data?.message || e.message || "Something went wrong",
      );
    } finally {
      setLoading(false);
    }
  }, deps);
  useEffect(() => {
    run();
  }, [run]);
  return { data, loading, error, reload: run };
}

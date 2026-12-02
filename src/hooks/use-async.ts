import * as React from 'react';
import { toast } from 'sonner';
import { errorMessage } from '@/lib/utils';

/** Carga datos y los vuelve a cargar cuando cambian las dependencias o se llama a reload(). */
export function useAsync<T>(fn: () => Promise<T>, deps: React.DependencyList) {
  const [data, setData] = React.useState<T | undefined>(undefined);
  const [loading, setLoading] = React.useState(true);
  const [version, setVersion] = React.useState(0);
  React.useEffect(() => {
    let alive = true;
    setLoading(true);
    fn()
      .then((d) => alive && setData(d))
      .catch((e) => toast.error(errorMessage(e)))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version]);
  const reload = React.useCallback(() => setVersion((v) => v + 1), []);
  return { data, loading, reload, setData };
}

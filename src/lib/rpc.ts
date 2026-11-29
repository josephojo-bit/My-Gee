import {supabase} from './supabase';

export interface RpcOutcome<T> {
  data: T | null;
  error: string | null;
}

export async function callRpc<T>(
  fnName: string,
  params?: Record<string, unknown>,
): Promise<RpcOutcome<T>> {
  try {
    const {data, error} = params
      ? await supabase.rpc(fnName, params)
      : await supabase.rpc(fnName);

    if (error) {
      return {data: null, error: error.message || 'Something went wrong. Please try again.'};
    }

    if (
      data &&
      typeof data === 'object' &&
      'ok' in data &&
      (data as {ok?: unknown}).ok === false
    ) {
      const msg =
        typeof (data as {error?: unknown}).error === 'string'
          ? (data as {error: string}).error
          : 'Could not complete that action.';
      return {data: data as T, error: msg};
    }

    return {data: data as T, error: null};
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Unable to reach the server right now.';
    return {data: null, error: message};
  }
}

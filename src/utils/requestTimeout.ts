// Bound stalled network requests without losing the caller's cancellation.
export function requestSignal(signal?:AbortSignal, timeoutMs=20000):AbortSignal {
 const timeout=AbortSignal.timeout(timeoutMs);
 return signal?AbortSignal.any([signal,timeout]):timeout;
}

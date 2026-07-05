/** Sync AuthProvider when axios interceptor clears the session outside React. */

let onSessionCleared: (() => void) | null = null

export function registerSessionClearedHandler(handler: () => void): () => void {
  onSessionCleared = handler
  return () => {
    if (onSessionCleared === handler) {
      onSessionCleared = null
    }
  }
}

export function notifySessionCleared(): void {
  onSessionCleared?.()
}

/** True while AuthProvider is validating the session — suppresses hard redirects. */
let authBootstrapping = true

export function setAuthBootstrapping(value: boolean): void {
  authBootstrapping = value
}

export function isAuthBootstrapping(): boolean {
  return authBootstrapping
}

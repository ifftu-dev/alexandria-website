/** The `fetch` the verify page's modules are given, so tests can stub it. */
export type Fetch = (input: string, init?: RequestInit) => Promise<Response>

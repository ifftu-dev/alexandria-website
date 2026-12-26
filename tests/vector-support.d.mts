// Types for the parts of vector-support.mjs the TypeScript browser suite uses.
export function shareFragment(file: unknown): string
export function txtValue(descriptor: { name: string, keys: string[] }): string
// Vectors are plain JSON; the suite reads only what it asserts on.
export function vector(name: string): any
export function vectors(dir?: string): [string, any][]
export function inputFor(name: string, v: unknown): { input: string, statusValidFrom: string | undefined }
export function appExport(name: string): string

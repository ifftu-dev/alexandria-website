/** Lowercase hex SHA-256 of `bytes`, for the build and check scripts. */
import { createHash } from 'node:crypto'

export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')

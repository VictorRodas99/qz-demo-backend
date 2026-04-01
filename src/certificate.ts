import { join, dirname } from 'node:path'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

export const PRIVATE_KEY_FILE_NAME = 'private-key.pem'
export const PRIVATE_KEY_PATH = join(
  __dirname,
  'certificates',
  PRIVATE_KEY_FILE_NAME
)

export const PUBLIC_CERTIFICATE_FILE_NAME = 'digital-certificate.crt'
export const PUBLIC_CERTIFICATE_FILE_PATH = join(
  __dirname,
  'certificates',
  PUBLIC_CERTIFICATE_FILE_NAME
)

export const getPrivateKey = () => readFile(PRIVATE_KEY_PATH, 'utf-8')

export const getPublicCertificate = () =>
  readFile(PUBLIC_CERTIFICATE_FILE_PATH, 'utf-8')

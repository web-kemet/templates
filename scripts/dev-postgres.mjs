import EmbeddedPostgres from 'embedded-postgres'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { resolve } from 'node:path'

if (process.env.NODE_ENV === 'production') throw new Error('Development database only')
const root = resolve(import.meta.dirname, '..')
const local = resolve(root, '.local')
mkdirSync(local, { recursive: true, mode: 0o700 })
const credentials = resolve(local, 'postgres.json')
if (!existsSync(credentials)) writeFileSync(credentials, JSON.stringify({ password: randomBytes(24).toString('hex') }), { mode: 0o600 })
const { password } = JSON.parse(readFileSync(credentials, 'utf8'))
const port = 54329
const pg = new EmbeddedPostgres({ databaseDir: resolve(local, 'postgres'), user: 'bubbles', password, port, persistent: true, initdbFlags: ['--locale=C', '--lc-messages=C', '--encoding=UTF8'], postgresFlags: ['-h', '127.0.0.1'] })
if (!existsSync(resolve(local, 'postgres/PG_VERSION'))) await pg.initialise()
await pg.start()
const client = pg.getPgClient('postgres')
await client.connect()
if (!(await client.query("SELECT 1 FROM pg_database WHERE datname = 'bubbles'")).rowCount) await client.query('CREATE DATABASE bubbles')
await client.end()
const envPath = resolve(root, 'apps/backend/.env')
if (!existsSync(envPath)) {
  writeFileSync(envPath, `NODE_ENV=development\nDATABASE_URL=postgres://bubbles:${password}@127.0.0.1:${port}/bubbles\nSTORE_CORS=http://localhost:3000\nADMIN_CORS=http://localhost:3001\nAUTH_CORS=http://localhost:3000,http://localhost:3001\nJWT_SECRET=${randomBytes(32).toString('hex')}\nCOOKIE_SECRET=${randomBytes(32).toString('hex')}\nSA_VAT_ENABLED=true\n`, { mode: 0o600 })
}
console.log('Development Postgres ready on loopback port 54329; credentials stay in ignored local files.')
let stopping = false
async function stop() { if (stopping) return; stopping = true; await pg.stop(); process.exit(0) }
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
setInterval(() => {}, 60000)

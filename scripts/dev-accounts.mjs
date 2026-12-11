import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
const root = resolve(import.meta.dirname, '..')
process.loadEnvFile(resolve(root, 'apps/backend/.env'))
if (process.env.NODE_ENV === 'production') throw new Error('Development only')
if (!['localhost', '127.0.0.1', '[::1]'].includes(new URL(process.env.DATABASE_URL).hostname)) throw new Error('Demo accounts require a local database')
mkdirSync(resolve(root, '.local'), { recursive: true, mode: 0o700 })
const file = resolve(root, '.local/accounts.json')
const existing = existsSync(file)
const accounts = existing ? JSON.parse(readFileSync(file, 'utf8')) : {
  admin: { email: 'admin@bubbles.example', password: randomBytes(24).toString('hex') },
  customer: { email: 'customer@bubbles.example', password: randomBytes(24).toString('hex') },
}
if (!existing) writeFileSync(file, JSON.stringify(accounts, null, 2), { mode: 0o600 })
function run(args, env = {}) {
  const result = spawnSync('pnpm', ['--filter', '@bubbles/backend', 'exec', 'medusa', ...args], { cwd: root, env: { ...process.env, ...env }, stdio: 'inherit' })
  if (result.status !== 0) process.exit(result.status ?? 1)
}
// Mark admin setup separately so a failed customer step can be retried without resetting admin.
if (!accounts.adminCreated) {
  run(['user', '-e', accounts.admin.email, '-p', accounts.admin.password])
  accounts.adminCreated = true
  writeFileSync(file, JSON.stringify(accounts, null, 2), { mode: 0o600 })
}
run(['exec', './src/scripts/seed-accounts.ts'], { SEED_CUSTOMER_EMAIL: accounts.customer.email, SEED_CUSTOMER_PASSWORD: accounts.customer.password })
console.log('Local demo accounts prepared; credentials in ignored .local/accounts.json')

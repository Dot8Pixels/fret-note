import { ready, checkEditor } from './readiness.mjs'
import { spawn, execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const url = 'http://127.0.0.1:3000'
const api = 'http://127.0.0.1:4100'
const children = []
let stopping = false

function stop(code) {
  if (stopping) return
  stopping = true
  for (const child of children) {
    if (child.exitCode !== null || !child.pid) continue
    try {
      execFileSync('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], {stdio:'ignore'})
    } catch { /* Already stopped by Ctrl+C */ }
  }
  process.exit(code)
}
process.on('SIGINT', () => stop(0))

async function ensure(name, endpoint, service, command, args) {
  if (await ready(endpoint, service)) return console.log(name + ' already running.')
  console.log('Starting ' + name + '...')
  const env = command === 'cargo' ? { CARGO_INCREMENTAL: '0', ...process.env } : process.env
  const child = spawn(command, args, {stdio:'inherit', env})
  children.push(child)
  child.on('error', error => { console.error(error.message); stop(1) })
  child.on('exit', () => {
    if (!stopping) { console.error(name + ' stopped.'); stop(1) }
  })
  while (!await ready(endpoint, service)) await delay(500)
}

try {
  const next = 'node_modules/next/dist/bin/next'
  if (!existsSync(next)) {
    console.log('Installing frontend dependencies...')
    execFileSync('cmd.exe', ['/d','/c','npm ci'], {stdio:'inherit'})
  }
  await ensure('Rust API', api, 'fretnote-api', 'cargo', ['run','--manifest-path','backend/Cargo.toml','--locked'])
  await ensure('Next.js', url, 'fretnote-web', process.execPath, [next,'dev','--webpack','--hostname','127.0.0.1','--port','3000'])
  await checkEditor(url)
  console.log('Editor ready at ' + url)
  if (!process.argv.includes('--no-browser')) execFileSync('cmd.exe', ['/d','/c','start',url])
  if (children.length) console.log('Keep this window open. Press Ctrl+C to stop the servers started here.')
} catch (error) {
  console.error(error.message)
  stop(1)
}

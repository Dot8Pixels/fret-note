import { spawn, execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const url = 'http://127.0.0.1:3000'
const api = 'http://127.0.0.1:4100/api/song'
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

async function ready(endpoint) {
  let response
  try {
    response = await fetch(endpoint, {signal:AbortSignal.timeout(endpoint===url?120000:15000)})
  } catch (error) {
    if (error.cause?.code === 'ECONNREFUSED') return false
    throw error
  }
  if (!response.ok) throw Error('HTTP ' + response.status + ' at ' + endpoint + '. Check the server logs above.')
  const valid = (endpoint === api
    ? Array.isArray(await response.json())
    : (await response.text()).includes('data-app="fretnote"'))
  if (!valid) throw Error('Unexpected response at ' + endpoint + '. Check for a port conflict.')
  return true
}

async function ensure(name, endpoint, command, args) {
  if (await ready(endpoint)) return console.log(name + ' already running.')
  console.log('Starting ' + name + '...')
  const env = command === 'cargo' ? { CARGO_INCREMENTAL: '0', ...process.env } : process.env
  const child = spawn(command, args, {stdio:'inherit', env})
  children.push(child)
  child.on('error', error => { console.error(error.message); stop(1) })
  child.on('exit', () => {
    if (!stopping) { console.error(name + ' stopped.'); stop(1) }
  })
  while (!await ready(endpoint)) await delay(500)
}

try {
  const next = 'node_modules/next/dist/bin/next'
  if (!existsSync(next)) {
    console.log('Installing frontend dependencies...')
    execFileSync('cmd.exe', ['/d','/c','npm ci'], {stdio:'inherit'})
  }
  await ensure('Rust API', api, 'cargo', ['run','--manifest-path','backend/Cargo.toml','--locked'])
  await ensure('Next.js', url, process.execPath, [next,'dev','--webpack','--hostname','127.0.0.1','--port','3000'])
  console.log('Editor ready at ' + url)
  if (!process.argv.includes('--no-browser')) execFileSync('cmd.exe', ['/d','/c','start',url])
  if (children.length) console.log('Keep this window open. Press Ctrl+C to stop the servers started here.')
} catch (error) {
  console.error(error.message)
  stop(1)
}

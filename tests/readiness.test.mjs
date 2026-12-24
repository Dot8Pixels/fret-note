import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { ready, checkEditor } from '../readiness.mjs'

test('launcher handles UI changes, port conflicts, errors and stopped services', async t => {
  let health = '{"service":"fretnote-web"}', status = 200, songs = '[]'
  const server = createServer((req, res) => {
    if (req.url === '/api/health') return res.end(health)
    if (req.url === '/api/song') return res.end(songs)
    res.writeHead(status).end('<html>ชื่อใหม่ทั้งหมด</html>')
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const url = 'http://127.0.0.1:' + server.address().port
  assert.equal(await ready(url, 'fretnote-web'), true)
  await checkEditor(url)
  await assert.rejects(ready(url, 'fretnote-api'), /port conflict/)
  health = '<html>unrelated HTTP 200</html>'
  await assert.rejects(ready(url, 'fretnote-web'), /port conflict/)
  status = 500
  await assert.rejects(checkEditor(url), /HTTP 500/)
  status = 200
  songs = '{}'
  await assert.rejects(checkEditor(url), /API rewrite/)
  server.close()
  await once(server, 'close')
  assert.equal(await ready(url, 'fretnote-web'), false)
})

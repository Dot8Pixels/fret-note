// Only a refused connection means the launcher should start a new server.
async function request(url) {
  const response = await fetch(url, {
    redirect: 'manual',
    headers: { Connection: 'close' },
    signal: AbortSignal.timeout(120000)
  })
  if (!response.ok) {
    await response.body?.cancel()
    throw Error('HTTP ' + response.status + ' at ' + url + '. Check the server logs and port owner.')
  }
  return response
}

export async function ready(base, service) {
  const url = base + '/api/health'
  let response
  try {
    response = await request(url)
  } catch (error) {
    if (error.cause?.code === 'ECONNREFUSED') return false
    throw error
  }
  const health = await response.json().catch(() => null)
  if (health?.service !== service) {
    throw Error('Expected ' + service + ' at ' + url + '. Check for a port conflict or an outdated server.')
  }
  return true
}

// Verify that the editor compiles and the actual Next.js rewrite reaches Rust.
export async function checkEditor(base) {
  const page = await request(base + '/')
  await page.arrayBuffer()
  const songs = await request(base + '/api/song')
  if (!Array.isArray(await songs.json().catch(() => null))) {
    throw Error('Invalid song library response at ' + base + '/api/song. Check the API rewrite.')
  }
}

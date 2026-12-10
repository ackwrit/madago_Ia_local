
import { createServer } from 'node:http'

import {
  getSystemInfo,
  getDiskInfo,
  getDateTime
} from '../electron/agents/system-agent.js'

const server = createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', 'http://127.0.0.1:5173')
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')

  if (req.method === 'OPTIONS') {
    res.writeHead(204)
    return res.end()
  }

  res.setHeader('Content-Type', 'application/json')

  if (req.method === 'GET' && req.url === '/system-info') {
    return res.end(JSON.stringify(getSystemInfo()))
  }

  if (req.method === 'GET' && req.url === '/disk-info') {
    return res.end(JSON.stringify(getDiskInfo()))
  }

  if (req.method === 'GET' && req.url === '/date-time') {
    return res.end(JSON.stringify(getDateTime()))
  }

  res.writeHead(404)
  res.end(JSON.stringify({ error: 'Not found' }))
})

server.listen(3001, '127.0.0.1', () => {
  console.log('Agent système disponible sur le port 3001')
})

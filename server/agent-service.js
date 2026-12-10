
import { createServer } from 'node:http'

import {
  getSystemInfo,
  getDiskInfo,
  getDateTime,
  getAIInfo
} from '../electron/agents/system-agent.js'


import {
  getCountry,
  getCity,
  getCoordinates
} from '../electron/agents/location-agent.js'
import { getMeteo } from '../src/services/weather-service.js'


const server = createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', 'http://127.0.0.1:5173')
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')





  if (req.method === 'OPTIONS') {
    res.writeHead(204)
    return res.end()
  }

  res.setHeader('Content-Type', 'application/json')


  if (req.method === 'GET' && req.url === '/coordinates') {
  return res.end(JSON.stringify(await getCoordinates()))
}



  if (req.method === 'GET' && req.url === '/country') {
  return res.end(JSON.stringify(await getCountry()))
}

if (req.method === 'GET' && req.url === '/city') {
  return res.end(JSON.stringify(await getCity()))
}

  if (req.method === 'GET' && req.url === '/system-info') {
    return res.end(JSON.stringify(getSystemInfo()))
  }

  if (req.method === 'GET' && req.url === '/ai-info') {
    return res.end(JSON.stringify(getAIInfo()))
  }

  if (req.method === 'GET' && req.url === '/disk-info') {
    return res.end(JSON.stringify(getDiskInfo()))
  }

  if (req.method === 'GET' && req.url === '/date-time') {
    return res.end(JSON.stringify(getDateTime()))
  }

  if (req.method === 'GET' && req.url === '/get-weather') {
  const result = await getMeteo()
  return res.end(JSON.stringify(result))
}

  res.writeHead(404)
  res.end(JSON.stringify({ error: 'Not found' }))
})

server.listen(3001, '127.0.0.1', () => {
  console.log('Agent système disponible sur le port 3001')
})

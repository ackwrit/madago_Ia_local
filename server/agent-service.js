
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

import {
  createFolder,
  deleteFolder,
  listFolders,
  listFolderContents,
  renameFolder,
  moveFolder,
  createTextFile,
  readTextFile,
  saveTextFile
} from '../electron/agents/exchange-agent.js'


const server = createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', 'http://127.0.0.1:5173')
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS, POST')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')

  if (req.method === 'OPTIONS') {
    res.writeHead(204)
    return res.end()
  }

  res.setHeader('Content-Type', 'application/json')


  // Lecture des données POST
  async function readBody() {
    let body = ''

    for await (const chunk of req) {
      body += chunk
    }

    return JSON.parse(body)
  }


  // COORDONNÉES
  if (req.method === 'GET' && req.url === '/coordinates') {
    return res.end(JSON.stringify(await getCoordinates()))
  }


  // CRÉER UN DOSSIER
  if (req.method === 'POST' && req.url === '/create-folder') {
    try {
      const { folderName, parentFolder = '' } = await readBody()

      const result = await createFolder(folderName, parentFolder)

      return res.end(JSON.stringify(result))
    } catch (error) {
      res.writeHead(400)
      return res.end(JSON.stringify({
        success: false,
        message: error.message
      }))
    }
  }


  // RENOMMER UN DOSSIER
  if (req.method === 'POST' && req.url === '/rename-folder') {
    try {
      const { oldName, newName, parentFolder = '' } = await readBody()

      const result = await renameFolder(oldName, newName, parentFolder)

      return res.end(JSON.stringify(result))
    } catch (error) {
      res.writeHead(400)
      return res.end(JSON.stringify({
        success: false,
        message: error.message
      }))
    }
  }


  // DÉPLACER UN DOSSIER
  if (req.method === 'POST' && req.url === '/move-folder') {
    try {
      const {
        folderName,
        sourceParent = '',
        destinationParent = ''
      } = await readBody()

      const result = await moveFolder(
        folderName,
        sourceParent,
        destinationParent
      )

      return res.end(JSON.stringify(result))
    } catch (error) {
      res.writeHead(400)
      return res.end(JSON.stringify({
        success: false,
        message: error.message
      }))
    }
  }


  // SUPPRIMER UN DOSSIER
  if (req.method === 'POST' && req.url === '/delete-folder') {
    try {
      const { folderName, parentFolder = '' } = await readBody()

      const result = await deleteFolder(folderName, parentFolder)

      return res.end(JSON.stringify(result))
    } catch (error) {
      res.writeHead(400)
      return res.end(JSON.stringify({
        success: false,
        message: error.message
      }))
    }
  }


  // LISTER LES DOSSIERS
  if (req.method === 'GET' && req.url.startsWith('/list-folders')) {
    try {
      const url = new URL(req.url, 'http://127.0.0.1:3001')
      const parentFolder = url.searchParams.get('parentFolder') || ''

      const result = await listFolders(parentFolder)

      return res.end(JSON.stringify(result))
    } catch (error) {
      res.writeHead(400)
      return res.end(JSON.stringify({
        success: false,
        message: error.message
      }))
    }
  }


  // LISTER TOUT LE CONTENU D'UN DOSSIER
  if (
    req.method === 'GET' &&
    req.url.startsWith('/list-folder-contents')
  ) {
    try {
      const url = new URL(req.url, 'http://127.0.0.1:3001')
      const folderPath = url.searchParams.get('folderPath') || ''

      const result = await listFolderContents(folderPath)

      return res.end(JSON.stringify(result))
    } catch (error) {
      res.writeHead(400)
      return res.end(JSON.stringify({
        success: false,
        message: error.message
      }))
    }
  }


  // CRÉER UN FICHIER TEXTE
  if (req.method === 'POST' && req.url === '/create-text-file') {
    try {
      const { fileName, parentFolder = '' } = await readBody()

      const result = await createTextFile(fileName, parentFolder)

      return res.end(JSON.stringify(result))
    } catch (error) {
      res.writeHead(400)
      return res.end(JSON.stringify({
        success: false,
        message: error.message
      }))
    }
  }


  // LIRE UN FICHIER TEXTE
  if (req.method === 'GET' && req.url.startsWith('/read-text-file')) {
    try {
      const url = new URL(req.url, 'http://127.0.0.1:3001')
      const fileName = url.searchParams.get('fileName')
      const parentFolder = url.searchParams.get('parentFolder') || ''

      const result = await readTextFile(fileName, parentFolder)

      return res.end(JSON.stringify(result))
    } catch (error) {
      res.writeHead(400)
      return res.end(JSON.stringify({
        success: false,
        message: error.message
      }))
    }
  }


  // ENREGISTRER DU TEXTE DANS UN FICHIER
  if (req.method === 'POST' && req.url === '/save-text-file') {
    try {
      const {
        fileName,
        content,
        parentFolder = ''
      } = await readBody()

      const result = await saveTextFile(
        fileName,
        content,
        parentFolder
      )

      return res.end(JSON.stringify(result))
    } catch (error) {
      res.writeHead(400)
      return res.end(JSON.stringify({
        success: false,
        message: error.message
      }))
    }
  }


  // PAYS
  if (req.method === 'GET' && req.url === '/country') {
    return res.end(JSON.stringify(await getCountry()))
  }


  // VILLE
  if (req.method === 'GET' && req.url === '/city') {
    return res.end(JSON.stringify(await getCity()))
  }


  // INFORMATIONS SYSTÈME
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


  // MÉTÉO
  if (req.method === 'GET' && req.url.startsWith('/get-weather')) {
    const url = new URL(req.url, 'http://localhost:3001')

    // Date demandée (aujourd'hui par défaut)
    const date = url.searchParams.get('date') || "aujourd'hui"

    const result = await getMeteo(date)

    return res.end(JSON.stringify(result))
  }


  res.writeHead(404)
  res.end(JSON.stringify({ error: 'Not found' }))
})


server.listen(3001, '127.0.0.1', () => {
  console.log('Agent système disponible sur le port 3001')
})

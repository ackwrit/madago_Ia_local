
import { app, BrowserWindow, ipcMain } from 'electron'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { getSystemInfo } from './agents/system-agent.js'


const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

let mainWindow
let ollamaProcess = null
let ownsOllama = false
const MODEL = 'llama3.2:latest'

// Vérifier si Ollama répond déjà
async function isOllamaRunning() {
  try {
    const response = await fetch('http://127.0.0.1:11434/api/tags')
    return response.ok
  } catch {
    return false
  }
}

// Démarrer Ollama si nécessaire
async function startOllama() {
  if (await isOllamaRunning()) {
    console.log('Ollama fonctionne déjà.')
    return
  }

  ollamaProcess = spawn('ollama', ['serve'], {
    stdio: 'ignore'
  })

  ownsOllama = true

  ollamaProcess.on('error', (error) => {
    console.error('Erreur Ollama :', error)
  })

  // Attendre que le serveur soit prêt
  for (let i = 0; i < 30; i++) {
    if (await isOllamaRunning()) {
      console.log('Ollama est prêt !')
      return
    }

    await new Promise(resolve => setTimeout(resolve, 1000))
  }

  throw new Error('Ollama ne répond pas après 30 secondes.')
}

// Charger le modèle en mémoire
async function loadModel() {
  console.log(`Chargement de ${MODEL}...`)

  const response = await fetch('http://127.0.0.1:11434/api/generate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: MODEL,
      prompt: '',
      keep_alive: -1,
      stream: false
    })
  })

  if (!response.ok) {
    throw new Error(`Impossible de charger ${MODEL}`)
  }

  console.log(`${MODEL} est chargé !`)
}

// Recevoir un message de React et interroger Ollama
ipcMain.handle('send-message', async (event, message) => {
  try {
    const response = await fetch('http://127.0.0.1:11434/api/generate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: MODEL,
        prompt: message,
        stream: false
      })
    })

    if (!response.ok) {
      throw new Error('Erreur lors de la communication avec Ollama.')
    }

    const data = await response.json()

    return data.response
  } catch (error) {
    console.error('Erreur lors de l’envoi du message :', error)
    throw error
  }
})

// Créer la fenêtre
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1000,
    height: 700,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  mainWindow.loadURL('http://127.0.0.1:5173')
  mainWindow.webContents.openDevTools()
}

// Démarrer l'application
app.whenReady().then(async () => {
  try {
    await startOllama()
    await loadModel()
    createWindow()
  } catch (error) {
    console.error(error)
    app.quit()
  }
})

// Arrêter uniquement le processus lancé par Electron
app.on('before-quit', () => {
  if (ownsOllama && ollamaProcess) {
    ollamaProcess.kill('SIGTERM')
  }
})

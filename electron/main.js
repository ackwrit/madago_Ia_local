
import { app, BrowserWindow } from 'electron'
import { spawn } from 'node:child_process'

let mainWindow
let ollamaProcess = null
let ownsOllama = false
const MODEL = 'llama3.2:3b'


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


// Créer la fenêtre
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1000,
    height: 700
  })

  mainWindow.loadURL('http://127.0.0.1:5173')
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

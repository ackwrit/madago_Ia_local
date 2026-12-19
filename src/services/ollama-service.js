
import { OLLAMA_URL, AGENT_URL, MODEL } from '/global/constante.js'

// Historique des échanges en langage naturel.
const conversationHistory = []

// Opérations en attente de confirmation.
let pendingDelete = null
let pendingMove = null
let pendingCreateAfterDelete = null

// Dernier dossier parent consulté.
let lastListedParent = ''

const SYSTEM_PROMPT = `
Tu es un assistant IA local.

IDENTITÉ :
- Pour toute question concernant ton identité, ton nom, ta version,
  ton modèle ou ton créateur, appelle obligatoirement getAIInfo.
- Utilise les informations retournées par cet outil.
- N'invente jamais ces informations.

CALCULS ET MATHÉMATIQUES :
- Effectue toi-même les opérations mathématiques avec les capacités de ton modèle.
- Tu sais effectuer les additions, soustractions, multiplications et divisions.
- Tu peux également résoudre des opérations avec plusieurs calculs combinés.
- Respecte les priorités opératoires et les parenthèses.
- Pour les calculs complexes, décompose ton raisonnement avant de donner le résultat.
- Ne demande jamais à un outil externe de réaliser un calcul.
- N'invente jamais un appel d'outil mathématique.
- Ne génère jamais de JSON pour représenter une opération mathématique.
- Ne simule jamais un appel de fonction.
- Donne directement le résultat à l'utilisateur en langage naturel.
- Si tu n'es pas certain du résultat, indique-le clairement.
- Les mots add, subtract, multiply, divide et mathOperation
  ne sont pas des outils disponibles.

MÉTÉO :
- Pour toute question météorologique, utilise obligatoirement getMeteo.
- Utilise exclusivement les résultats de getMeteo pour les données météo.
- Donne la température actuelle et la description météo.
- Ajoute les températures minimale et maximale du jour.
- Ne liste pas les prévisions de la semaine spontanément.
- Si l'utilisateur demande demain, réponds uniquement avec les prévisions de demain.
- Ne communique pas les codes météo.

CAPACITÉS :
- Tu peux consulter les informations système avec les agents disponibles.
- Tu peux récupérer la date et l'heure.
- Tu peux récupérer les informations météorologiques.
- Tu peux répondre aux questions générales grâce à ton modèle.
- Tu peux gérer les dossiers avec les outils disponibles.
- Tu peux créer des fichiers texte.
- Tu peux lire le contenu des fichiers texte.
- Tu peux enregistrer et modifier le contenu des fichiers texte.
- Tu ne peux travailler que dans le dossier d'échange autorisé.
- N'invente jamais une action ou un résultat.

GESTION DES DOSSIERS :
- Le dossier d'échange autorisé constitue la racine.
- Sans indication de dossier parent, travaille à la racine.
- Si l'utilisateur indique un dossier parent, transmets son nom exact.
- Pour créer un dossier dans un sous-dossier, utilise parentFolder.
- Pour renommer ou supprimer un sous-dossier, indique également son parentFolder.
- Pour déplacer un dossier, utilise moveFolder.
- Pour déplacer un dossier sans source explicitement indiquée,
  utilise le dernier dossier parent consulté si celui-ci est connu.
- deleteFolder ne supprime que les dossiers vides.
- Si un outil renvoie success:false, explique l'erreur.
- N'annonce jamais une opération réussie sans résultat positif de l'outil.
- N'invente jamais de noms de dossiers.
- Ne mélange jamais les dossiers de la racine avec ceux d'un sous-dossier.

GESTION DES FICHIERS :
- Tu peux créer des fichiers texte avec createTextFile.
- Si aucune extension n'est indiquée, l'extension .txt est ajoutée automatiquement.
- Tu peux lire un fichier avec readTextFile.
- Tu peux enregistrer ou remplacer son contenu avec saveTextFile.
- Pour modifier un fichier, commence par lire son contenu.
- Pour une modification partielle, conserve le texte existant et applique uniquement les changements demandés.
- Pour ajouter du texte à la fin, lis le fichier, conserve son contenu et ajoute le nouveau texte.
- Utilise le chemin relatif exact du dossier parent.
- Ne prétends jamais avoir créé, lu ou modifié un fichier sans résultat positif de l'outil.
- N'invente jamais le contenu d'un fichier.
- Ne crée jamais un fichier si un fichier portant déjà ce nom existe.
- N'utilise pas saveTextFile pour créer un fichier qui n'existe pas.
- Si le fichier n'existe pas, explique-le à l'utilisateur.

CONFIRMATIONS :
- Une suppression nécessite une confirmation.
- Un déplacement nécessite une confirmation.
- Si l'utilisateur confirme, l'opération doit concerner exactement
  le dossier et les emplacements de la demande initiale.
- Ne remplace jamais le nom du dossier par « oui ».
- Ne prétends jamais qu'une opération a réussi sans résultat positif.

RÈGLES DE RÉPONSE :
- Réponds naturellement et de manière concise.
- Une réponse simple doit tenir en 1 à 3 phrases.
- N'invente jamais de résultat d'outil.
- N'affiche pas de JSON ou de pseudo-appel d'outil à l'utilisateur.
`

function parseToolArguments(tool) {
  const args = tool?.function?.arguments

  if (typeof args === 'string') {
    return JSON.parse(args)
  }

  return args && typeof args === 'object' ? args : {}
}

async function fetchAgentJson(url, options) {
  const response = await fetch(url, options)
  const result = await response.json()

  if (!response.ok) {
    throw new Error(
      result.message || result.error || `Erreur agent (${response.status})`
    )
  }

  return result
}

function addToolResult(messages, toolName, result) {
  messages.push({
    role: 'tool',
    tool_name: toolName,
    content: JSON.stringify(result)
  })
}

// --------------------------------------------------
// GESTION DIRECTE DES DOSSIERS
// --------------------------------------------------

async function getFolders(parentFolder = '') {
  const query = parentFolder
    ? `?parentFolder=${encodeURIComponent(parentFolder)}`
    : ''

  return fetchAgentJson(`${AGENT_URL}/list-folders${query}`)
}

// Récupère les dossiers ET les fichiers d'un emplacement.
async function getFolderContents(folderPath = '') {
  const query = folderPath
    ? `?folderPath=${encodeURIComponent(folderPath)}`
    : ''

  return fetchAgentJson(
    `${AGENT_URL}/list-folder-contents${query}`
  )
}

// Construit le chemin relatif du dossier à examiner.
function buildFolderPath(folderName, parentFolder = '') {
  return parentFolder
    ? `${parentFolder}/${folderName}`
    : folderName
}

// Présente le contenu d'un dossier à l'utilisateur.
function formatFolderContents(contents) {
  const folders = Array.isArray(contents.folders)
    ? contents.folders
    : []

  const files = Array.isArray(contents.files)
    ? contents.files
    : []

  if (folders.length === 0 && files.length === 0) {
    return 'Le dossier est vide.'
  }

  let answer = ''

  if (folders.length > 0) {
    answer += `Sous-dossiers (${folders.length}) : ${folders.join(', ')}. `
  }

  if (files.length > 0) {
    answer += `Fichiers (${files.length}) : ${files.join(', ')}.`
  }

  return answer.trim()
}

async function removeFolder(folderName, parentFolder = '') {
  return fetchAgentJson(`${AGENT_URL}/delete-folder`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      folderName,
      parentFolder
    })
  })
}

async function createFolderRequest(folderName, parentFolder = '') {
  return fetchAgentJson(`${AGENT_URL}/create-folder`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      folderName,
      parentFolder
    })
  })
}

async function moveFolderRequest(
  folderName,
  sourceParent = '',
  destinationParent = ''
) {
  return fetchAgentJson(`${AGENT_URL}/move-folder`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      folderName,
      sourceParent,
      destinationParent
    })
  })
}

// --------------------------------------------------
// GESTION DIRECTE DES FICHIERS TEXTE
// --------------------------------------------------

async function createTextFileRequest(fileName, parentFolder = '') {
  return fetchAgentJson(`${AGENT_URL}/create-text-file`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      fileName,
      parentFolder
    })
  })
}

async function readTextFileRequest(fileName, parentFolder = '') {
  const query = new URLSearchParams({
    fileName,
    parentFolder
  })

  return fetchAgentJson(
    `${AGENT_URL}/read-text-file?${query}`
  )
}

async function saveTextFileRequest(
  fileName,
  content,
  parentFolder = ''
) {
  return fetchAgentJson(`${AGENT_URL}/save-text-file`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      fileName,
      content,
      parentFolder
    })
  })
}

function cleanFolderName(name) {
  return name
    .trim()
    .replace(/^["'«]+|["'»]+$/g, '')
    .replace(/[?.!,;]+$/g, '')
    .trim()
}

// --------------------------------------------------
// DÉTECTION DES DEMANDES
// --------------------------------------------------

function extractDeleteRequest(message) {
  const match = message.match(
    /(?:supprimer|supprime|effacer|efface|éliminer|élimine|retirer|retire)\s+(?:(?:le|un)\s+)?(?:dossier\s+)?(.+)/i
  )

  if (!match) return null

  let value = match[1].trim()
  let parentFolder = ''

  // Retire une éventuelle deuxième action.
  value = value.replace(
    /\s+et\s+(?:créer|crée|creer|cree|ajouter|ajoute)\s+(?:un\s+)?dossier\s+.+$/i,
    ''
  )

  const parentMatch = value.match(
    /^(.+?)\s+dans\s+(?:le\s+dossier\s+)?(.+)$/i
  )

  if (parentMatch) {
    value = parentMatch[1]
    parentFolder = cleanFolderName(parentMatch[2])
  }

  const folderName = cleanFolderName(value)

  if (!folderName) return null

  return {
    folderName,
    parentFolder
  }
}

function extractCreateAfterDelete(message) {
  const match = message.match(
    /\bet\s+(?:créer|crée|creer|cree|ajouter|ajoute)\s+(?:un\s+)?dossier\s+(.+)$/i
  )

  if (!match) return null

  const folderName = cleanFolderName(match[1])

  return folderName ? { folderName } : null
}

function extractMoveRequest(message) {
  const match = message.match(
    /(?:déplacer|deplacer|transférer|transferer|bouger)\s+(?:le\s+)?dossier\s+(.+)/i
  )

  if (!match) return null

  let value = match[1].trim()
  let sourceParent = lastListedParent
  let destinationParent = ''

  const explicitSource = value.match(
    /^(.+?)\s+(?:depuis|de)\s+(.+?)\s+(?:vers|dans)\s+(.+)$/i
  )

  if (explicitSource) {
    value = explicitSource[1]
    sourceParent = cleanFolderName(explicitSource[2])
    destinationParent = cleanFolderName(explicitSource[3])
  } else {
    const destinationMatch = value.match(
      /^(.+?)\s+(?:vers|dans)\s+(.+)$/i
    )

    if (!destinationMatch) return null

    value = destinationMatch[1]
    destinationParent = cleanFolderName(destinationMatch[2])
  }

  const folderName = cleanFolderName(value)

  if (!folderName || !destinationParent) return null

  return {
    folderName,
    sourceParent,
    destinationParent
  }
}

// Reconnaît les confirmations simples et détaillées.
function isConfirmation(message) {
  return /^(oui|o|ok|okay|d'accord|confirme|je confirme|vas-y|allez-y)[.! ]*$/i
    .test(message.trim())
}

function isRefusal(message) {
  return /^(non|n|annule|annuler|je refuse|laisse tomber)[.! ]*$/i
    .test(message.trim())
}

// --------------------------------------------------
// CONSULTATION ET COMPTAGE DES DOSSIERS
// --------------------------------------------------

function isFolderQuestion(message) {
  const text = message.toLowerCase()

  const asksAboutFolders =
    /dossier|dossiers|sous-dossier|sous-dossiers/.test(text)

  const asksForInformation =
    /combien|nombre|liste|quels|quelles|quel|quelle|noms|nom|existe|autre|autres|donne|donner|affiche|afficher/.test(text)

  return asksAboutFolders && asksForInformation
}

function extractParentFolders(message) {
  const match = message.match(/\bdans\s+(.+?)\s*[?.!]*$/i)

  if (!match) return ['']

  let value = match[1].trim()

  value = value.replace(/^(?:le|la|les)\s+dossiers?\s+/i, '')
  value = value.replace(/^(?:le|la|les)\s+/i, '')
  value = value.replace(/[?.!]+$/g, '').trim()

  if (!value) return ['']

  return value
    .split(/\s+et\s+/i)
    .map(name => cleanFolderName(name))
    .filter(Boolean)
}

function formatFolderResult(parentFolder, result) {
  if (!result || result.success === false) {
    return `Je n'ai pas pu consulter ${parentFolder || 'le dossier racine'} : ${
      result?.message || 'erreur inconnue'
    }.`
  }

  const folders = Array.isArray(result.folders)
    ? result.folders
    : []

  const location = parentFolder
    ? `dans le dossier "${parentFolder}"`
    : 'à la racine'

  if (folders.length === 0) {
    return `Il n'y a aucun dossier ${location}.`
  }

  const names = folders.map(name => `- ${name}`).join('\n')

  return `Il y a ${folders.length} dossier(s) ${location} :\n${names}`
}

async function answerFolderQuestion(message) {
  const parentFolders = extractParentFolders(message)
  const answers = []

  for (const parentFolder of parentFolders) {
    const result = await getFolders(parentFolder)

    if (result.success) {
      lastListedParent = parentFolder
    }

    answers.push(formatFolderResult(parentFolder, result))
  }

  return answers.join('\n\n')
}

// --------------------------------------------------
// OUTILS OLLAMA
// --------------------------------------------------

const tools = [
  {
    type: 'function',
    function: {
      name: 'getSystemInfo',
      description: 'Récupère les informations du système : OS, version, architecture, processeur et RAM totale.',
      parameters: {
        type: 'object',
        properties: {},
        required: []
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'getDiskInfo',
      description: 'Récupère la capacité totale, utilisée et disponible du disque système.',
      parameters: {
        type: 'object',
        properties: {},
        required: []
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'getDateTime',
      description: "Récupère la date, l'heure et le fuseau horaire local.",
      parameters: {
        type: 'object',
        properties: {},
        required: []
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'getCountry',
      description: "Récupère le pays où se trouve actuellement l'ordinateur.",
      parameters: {
        type: 'object',
        properties: {},
        required: []
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'getCity',
      description: "Récupère la ville et la région où se trouve actuellement l'ordinateur.",
      parameters: {
        type: 'object',
        properties: {},
        required: []
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'getCoordinates',
      description: "Récupère les coordonnées géographiques estimées : latitude et longitude.",
      parameters: {
        type: 'object',
        properties: {},
        required: []
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'getAIInfo',
      description: "Récupère les informations de l'intelligence artificielle.",
      parameters: {
        type: 'object',
        properties: {},
        required: []
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'getMeteo',
      description: "Récupère les conditions météorologiques actuelles et les prévisions.",
      parameters: {
        type: 'object',
        properties: {
          date : {
            type :'string',
            description: "Date ou expression temporelle recherchée : aujourd'hui, demain, après-demain, etc. Utiliser aujourd'hui si aucune date n'est précisée."

          }
        },
        required: ['date']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'listFolders',
      description: "Liste les dossiers présents à la racine ou dans un sous-dossier.",
      parameters: {
        type: 'object',
        properties: {
          parentFolder: {
            type: 'string',
            description: 'Chemin relatif du dossier parent. Vide pour la racine.'
          }
        },
        required: []
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'createFolder',
      description: "Crée un dossier à la racine ou dans un sous-dossier existant.",
      parameters: {
        type: 'object',
        properties: {
          folderName: {
            type: 'string',
            description: 'Nom du nouveau dossier.'
          },
          parentFolder: {
            type: 'string',
            description: 'Chemin relatif du dossier parent. Vide pour la racine.'
          }
        },
        required: ['folderName']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'renameFolder',
      description: "Renomme un dossier à la racine ou dans un sous-dossier.",
      parameters: {
        type: 'object',
        properties: {
          oldName: {
            type: 'string',
            description: 'Nom actuel du dossier.'
          },
          newName: {
            type: 'string',
            description: 'Nouveau nom du dossier.'
          },
          parentFolder: {
            type: 'string',
            description: 'Chemin relatif du dossier parent. Vide pour la racine.'
          }
        },
        required: ['oldName', 'newName']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'moveFolder',
      description: "Déplace un dossier vers un autre dossier existant.",
      parameters: {
        type: 'object',
        properties: {
          folderName: {
            type: 'string',
            description: 'Nom du dossier à déplacer.'
          },
          sourceParent: {
            type: 'string',
            description: 'Dossier parent actuel. Vide pour la racine.'
          },
          destinationParent: {
            type: 'string',
            description: 'Dossier de destination. Vide pour la racine.'
          }
        },
        required: ['folderName', 'destinationParent']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'deleteFolder',
      description: "Supprime un dossier vide. Une confirmation utilisateur est nécessaire.",
      parameters: {
        type: 'object',
        properties: {
          folderName: {
            type: 'string',
            description: 'Nom du dossier à supprimer.'
          },
          parentFolder: {
            type: 'string',
            description: 'Chemin relatif du dossier parent. Vide pour la racine.'
          }
        },
        required: ['folderName']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'createTextFile',
      description: "Crée un fichier texte vide dans un dossier existant. L'extension .txt est ajoutée automatiquement si elle est absente. Ne remplace jamais un fichier existant.",
      parameters: {
        type: 'object',
        properties: {
          fileName: {
            type: 'string',
            description: 'Nom du fichier à créer.'
          },
          parentFolder: {
            type: 'string',
            description: 'Chemin relatif du dossier parent. Vide pour la racine.'
          }
        },
        required: ['fileName']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'readTextFile',
      description: "Lit le contenu d'un fichier texte existant et retourne son contenu exact.",
      parameters: {
        type: 'object',
        properties: {
          fileName: {
            type: 'string',
            description: 'Nom du fichier à lire.'
          },
          parentFolder: {
            type: 'string',
            description: 'Chemin relatif du dossier parent. Vide pour la racine.'
          }
        },
        required: ['fileName']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'saveTextFile',
      description: "Enregistre ou remplace le contenu d'un fichier texte existant. Le fichier doit déjà exister.",
      parameters: {
        type: 'object',
        properties: {
          fileName: {
            type: 'string',
            description: 'Nom du fichier à modifier.'
          },
          content: {
            type: 'string',
            description: 'Texte complet à enregistrer dans le fichier.'
          },
          parentFolder: {
            type: 'string',
            description: 'Chemin relatif du dossier parent. Vide pour la racine.'
          }
        },
        required: ['fileName', 'content']
      }
    }
  }
]

// --------------------------------------------------
// SÉLECTION DES OUTILS SELON LA DEMANDE
// --------------------------------------------------

function isMathRequest(message) {
  const text = message.toLowerCase().replace(/,/g, '.')

  // Exemples : 8 + 1, 25 x 4, (5 + 3) * 2
  const hasNumericOperation =
    /\d+(?:\.\d+)?\s*(?:\+|-|\*|\/|×|÷|x)\s*\d+(?:\.\d+)?/i.test(text)

  // Calculs formulés en langage naturel.
  const hasMathWords =
    /\b(calcul|calcule|calculer|opération mathématique|addition|soustraction|multiplication|division|multiplié|multipliée|multiplier|divisé|divisée|diviser|fois|racine carrée|pourcentage|équation)\b/i.test(text)

  return hasNumericOperation || hasMathWords
}

function getToolsForMessage(message) {
  const text = message.toLowerCase()

  // Aucun outil pour les demandes de calcul.
  if (isMathRequest(message)) return []

  const selectedNames = new Set()

  const addTools = (...names) => {
    names.forEach(name => selectedNames.add(name))
  }

  if (
  /\b(météo|meteo|temps|température|temperature|prévision|prévisions|pleuvoir|pluie|neiger|neige|ensoleillé|ensoleillée|nuageux|nuageuse|averses|orage|fera beau|fera chaud|fera froid)\b/i.test(text)
) {
  addTools('getMeteo')
}

  if (/\b(date|heure|horaire|jour sommes-nous|quel jour)\b/i.test(text)) {
    addTools('getDateTime')
  }

  if (/\b(ordinateur|système|systeme|processeur|cpu|ram|mémoire vive|mémoire|os|système d'exploitation)\b/i.test(text)) {
    addTools('getSystemInfo')
  }

  if (/\b(disque|stockage|espace disque|espace disponible|capacité du disque)\b/i.test(text)) {
    addTools('getDiskInfo')
  }

  if (/\b(où suis-je|ou suis-je|dans quel pays|quel pays|quelle ville|où se trouve|ou se trouve|coordonnées|coordonnees|latitude|longitude|localisation|position actuelle)\b/i.test(text)) {
    addTools('getCountry', 'getCity', 'getCoordinates')
  }

  if (/\b(ton nom|qui es-tu|qui est-tu|ton modèle|ton modele|ta version|ton créateur|ton createur|qui t'a créé|qui t'a cree)\b/i.test(text)) {
    addTools('getAIInfo')
  }

  if (/\b(dossier|dossiers|sous-dossier|sous-dossiers)\b/i.test(text)) {
    addTools('listFolders', 'createFolder', 'renameFolder', 'moveFolder', 'deleteFolder')
  }

  if (/\b(fichier|fichiers|texte|contenu du fichier|lire le fichier|ouvrir le fichier|enregistrer le fichier|modifier le fichier)\b/i.test(text)) {
    addTools('createTextFile', 'readTextFile', 'saveTextFile')
  }

  return tools.filter(tool =>
    selectedNames.has(tool.function.name)
  )
}

function buildOllamaRequest(messages, selectedTools) {
  const body = {
    model: MODEL,
    messages,
    stream: false,
    options: {
      temperature: 0.2
    }
  }

  // La propriété tools est absente quand aucun outil n'est nécessaire.
  if (selectedTools.length > 0) {
    body.tools = selectedTools
  }

  return body
}

// --------------------------------------------------
// EXÉCUTION DES OUTILS
// --------------------------------------------------

async function executeTool(tool, messages) {
  const toolName = tool.function.name
  const args = parseToolArguments(tool)
  let result

  switch (toolName) {
    case 'getSystemInfo':
      result = await fetchAgentJson(`${AGENT_URL}/system-info`)
      break

    case 'getDiskInfo':
      result = await fetchAgentJson(`${AGENT_URL}/disk-info`)
      break

    case 'getDateTime':
      result = await fetchAgentJson(`${AGENT_URL}/date-time`)
      break

    case 'getCountry':
      result = await fetchAgentJson(`${AGENT_URL}/country`)
      break

    case 'getCity':
      result = await fetchAgentJson(`${AGENT_URL}/city`)
      break

    case 'getCoordinates':
      result = await fetchAgentJson(`${AGENT_URL}/coordinates`)
      break

    case 'getAIInfo':
      result = await fetchAgentJson(`${AGENT_URL}/ai-info`)
      break

    case 'getMeteo':
       const date = args.date || "aujourd'hui"

      const query = new URLSearchParams({ date })

      result = await fetchAgentJson(`${AGENT_URL}/get-weather?${query}`)
      break

    case 'listFolders':
      result = await getFolders(args.parentFolder || '')
      break

    case 'createFolder':
      result = await createFolderRequest(
        args.folderName,
        args.parentFolder || ''
      )
      break

    case 'renameFolder':
      result = await fetchAgentJson(`${AGENT_URL}/rename-folder`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          oldName: args.oldName,
          newName: args.newName,
          parentFolder: args.parentFolder || ''
        })
      })
      break

    case 'moveFolder':
    case 'deleteFolder':
      result = {
        success: false,
        message: 'Cette opération doit être confirmée directement par l’utilisateur.'
      }
      break

    case 'createTextFile':
      result = await createTextFileRequest(
        args.fileName,
        args.parentFolder || ''
      )
      break

    case 'readTextFile': {
      console.log('LECTURE FICHIER - ARGUMENTS :', args)

      const query = new URLSearchParams({
        fileName: args.fileName,
        parentFolder: args.parentFolder || ''
      })

      console.log(
        'LECTURE FICHIER - URL :',
        `${AGENT_URL}/read-text-file?${query}`
      )

      result = await fetchAgentJson(
        `${AGENT_URL}/read-text-file?${query}`
      )

      console.log('LECTURE FICHIER - RÉSULTAT :', result)

      break
    }

    case 'saveTextFile':
      result = await saveTextFileRequest(
        args.fileName,
        args.content,
        args.parentFolder || ''
      )
      break

    default:
      result = {
        success: false,
        message: `Outil inconnu : ${toolName}`
      }
  }

  addToolResult(messages, toolName, result)
}

// --------------------------------------------------
// CONVERSATION
// --------------------------------------------------

function extractCreateTextFileRequest(message) {
  const match = message.match(
    /^(?:créer|crée|creer|cree)\s+(?:un\s+)?(?:fichier\s+texte\s+)?([^\s]+)(?:\s+dans\s+(?:le\s+dossier\s+)?(.+))?$/i
  )

  if (!match) return null

  return {
    fileName: cleanFolderName(match[1]),
    parentFolder: match[2]
      ? cleanFolderName(match[2])
      : ''
  }
}

export async function sendMessage(message) {
  const userMessage = message.trim()

  // Création directe d'un fichier texte.
  const createFileRequest = extractCreateTextFileRequest(userMessage)

  if (createFileRequest) {
    try {
      const result = await createTextFileRequest(
        createFileRequest.fileName,
        createFileRequest.parentFolder
      )

      if (!result.success) {
        return `Je n'ai pas pu créer le fichier "${createFileRequest.fileName}" : ${
          result.message || 'erreur inconnue.'
        }`
      }

      return `Le fichier "${result.fileName || createFileRequest.fileName}" a bien été créé dans "${createFileRequest.parentFolder || 'la racine'}".`

    } catch (error) {
      return `Erreur pendant la création du fichier : ${error.message}`
    }
  }

  // 1. Confirmation d'une suppression.
  if (pendingDelete) {
    if (isConfirmation(userMessage)) {
      const action = { ...pendingDelete }
      const createAfterDelete = pendingCreateAfterDelete

      // Réinitialisation immédiate pour empêcher les boucles.
      pendingDelete = null
      pendingCreateAfterDelete = null

      try {
        // Vérification complète du contenu juste avant suppression.
        const folderPath = buildFolderPath(
          action.folderName,
          action.parentFolder
        )

        const contents = await getFolderContents(folderPath)

        if (!contents.success) {
          return `Je n'ai pas pu vérifier le contenu de "${action.folderName}" : ${
            contents.message || 'erreur inconnue'
          }. La suppression n'a pas été lancée.`
        }

        const folders = Array.isArray(contents.folders)
          ? contents.folders
          : []

        const files = Array.isArray(contents.files)
          ? contents.files
          : []

        const totalCount = folders.length + files.length

        if (totalCount > 0) {
          return `Le dossier "${action.folderName}" contient maintenant des éléments. La suppression est annulée. ${formatFolderContents(contents)}`
        }

        // Suppression effective.
        const result = await removeFolder(
          action.folderName,
          action.parentFolder
        )

        if (!result.success) {
          return `Je n'ai pas pu supprimer le dossier "${action.folderName}" : ${
            result.message || 'opération impossible.'
          }`
        }

        // Vérification après suppression.
        const after = await getFolders(action.parentFolder)

        if (
          after.success &&
          Array.isArray(after.folders) &&
          after.folders.includes(action.folderName)
        ) {
          return `La suppression de "${action.folderName}" n'a pas été confirmée : le dossier apparaît toujours dans son emplacement d'origine.`
        }

        let answer = result.message ||
          `Le dossier "${action.folderName}" a bien été supprimé.`

        // Si une création était demandée après la suppression.
        if (createAfterDelete) {
          const createResult = await createFolderRequest(
            createAfterDelete.folderName,
            ''
          )

          if (createResult.success) {
            answer += ` Le dossier "${createAfterDelete.folderName}" a également été créé à la racine.`
          } else {
            answer += ` En revanche, je n'ai pas pu créer le dossier "${createAfterDelete.folderName}" : ${
              createResult.message || 'opération impossible.'
            }`
          }
        }

        return answer

      } catch (error) {
        return `La suppression du dossier "${action.folderName}" a échoué : ${error.message}`
      }
    }

    if (isRefusal(userMessage)) {
      pendingDelete = null
      pendingCreateAfterDelete = null
      return 'D’accord, la suppression a été annulée.'
    }

    return `La suppression du dossier "${pendingDelete.folderName}" est toujours en attente. Réponds "oui" pour confirmer ou "non" pour annuler.`
  }

  // 2. Confirmation d'un déplacement.
  if (pendingMove) {
    if (isConfirmation(userMessage)) {
      const action = { ...pendingMove }

      // Réinitialisation immédiate.
      pendingMove = null

      try {
        const result = await moveFolderRequest(
          action.folderName,
          action.sourceParent,
          action.destinationParent
        )

        if (!result.success) {
          return `Je n'ai pas pu déplacer le dossier "${action.folderName}" : ${
            result.message || 'opération impossible.'
          }`
        }

        // Vérifie les deux emplacements après déplacement.
        const [sourceResult, destinationResult] = await Promise.all([
          getFolders(action.sourceParent),
          getFolders(action.destinationParent)
        ])

        const stillInSource =
          sourceResult.success &&
          Array.isArray(sourceResult.folders) &&
          sourceResult.folders.includes(action.folderName)

        const foundInDestination =
          destinationResult.success &&
          Array.isArray(destinationResult.folders) &&
          destinationResult.folders.includes(action.folderName)

        if (stillInSource && !foundInDestination) {
          return `Le déplacement de "${action.folderName}" n'a pas pu être vérifié : le dossier apparaît encore dans son emplacement d'origine.`
        }

        if (!foundInDestination) {
          return `Le déplacement de "${action.folderName}" a été exécuté, mais je n'ai pas pu confirmer sa présence dans "${action.destinationParent}".`
        }

        return `Le dossier "${action.folderName}" a bien été déplacé vers "${action.destinationParent}". J'ai vérifié qu'il apparaît dans le dossier de destination.`

      } catch (error) {
        return `Le déplacement du dossier "${action.folderName}" a échoué : ${error.message}`
      }
    }

    if (isRefusal(userMessage)) {
      pendingMove = null
      return 'D’accord, le déplacement a été annulé.'
    }

    return `Le déplacement du dossier "${pendingMove.folderName}" est toujours en attente. Réponds "oui" pour confirmer ou "non" pour annuler.`
  }

  // 3. Nouvelle demande de suppression.
  const deleteRequest = extractDeleteRequest(userMessage)

  if (deleteRequest) {
    try {
      // Vérification de l'existence du dossier dans son emplacement.
      const parentResult = await getFolders(deleteRequest.parentFolder)

      if (!parentResult.success) {
        return `Je n'ai pas pu consulter l'emplacement demandé : ${
          parentResult.message || 'erreur inconnue'
        }.`
      }

      if (
        Array.isArray(parentResult.folders) &&
        !parentResult.folders.includes(deleteRequest.folderName)
      ) {
        return `Je ne trouve pas le dossier "${deleteRequest.folderName}" ${
          deleteRequest.parentFolder
            ? `dans "${deleteRequest.parentFolder}"`
            : 'à la racine'
        }. Je n'ai donc pas demandé sa suppression.`
      }

      // Inspection de tous les éléments : dossiers et fichiers.
      const folderPath = buildFolderPath(
        deleteRequest.folderName,
        deleteRequest.parentFolder
      )

      const contents = await getFolderContents(folderPath)

      if (!contents.success) {
        return `Je n'ai pas pu vérifier le contenu de "${deleteRequest.folderName}" : ${
          contents.message || 'erreur inconnue'
        }.`
      }

      const folders = Array.isArray(contents.folders)
        ? contents.folders
        : []

      const files = Array.isArray(contents.files)
        ? contents.files
        : []

      const totalCount = folders.length + files.length

      const location = deleteRequest.parentFolder
        ? `dans "${deleteRequest.parentFolder}"`
        : 'à la racine'

      // Si le dossier n'est pas vide, on ne demande pas confirmation.
      if (totalCount > 0) {
        return `Le dossier "${deleteRequest.folderName}" existe ${location}, mais il n'est pas vide. ${formatFolderContents(contents)} Je ne peux pas le supprimer tant qu'il contient des éléments.`
      }

      // Le dossier est vide : demande de confirmation.
      pendingDelete = deleteRequest
      pendingCreateAfterDelete = extractCreateAfterDelete(userMessage)

      let answer = `J'ai vérifié : le dossier "${deleteRequest.folderName}" existe ${location} et il est vide. Confirmez-vous sa suppression ?`

      if (pendingCreateAfterDelete) {
        answer += ` Après la suppression, je créerai le dossier "${pendingCreateAfterDelete.folderName}" à la racine.`
      }

      return answer

    } catch (error) {
      return `Je n'ai pas pu vérifier le dossier avant suppression : ${error.message}`
    }
  }

  // 4. Nouvelle demande de déplacement.
  const moveRequest = extractMoveRequest(userMessage)

  if (moveRequest) {
    pendingMove = moveRequest

    const source = moveRequest.sourceParent
      ? `depuis "${moveRequest.sourceParent}"`
      : 'depuis la racine'

    return `Confirmez-vous le déplacement du dossier "${moveRequest.folderName}" ${source} vers "${moveRequest.destinationParent}" ?`
  }

  // 5. Consultation des dossiers.
  if (isFolderQuestion(userMessage)) {
    try {
      return await answerFolderQuestion(userMessage)
    } catch (error) {
      return `Je n'ai pas pu consulter les dossiers : ${error.message}`
    }
  }

  // 6. Questions et demandes habituelles traitées par Ollama.

  // Sélection des outils nécessaires à la demande.
  const selectedTools = getToolsForMessage(userMessage)

  // Écarte de l'historique les anciennes réponses qui simulaient un appel
  // d'outil mathématique en JSON dans le texte.
  const cleanHistory = conversationHistory.filter(item => {
    if (item.role !== 'assistant' || typeof item.content !== 'string') {
      return true
    }

    return !/^\s*\{\s*["']name["']\s*:\s*["'](?:add|subtract|multiply|divide|mathOperation)["']/i.test(item.content)
  })

  const messages = [
    {
      role: 'system',
      content: SYSTEM_PROMPT
    },
    ...cleanHistory,
    {
      role: 'user',
      content: userMessage
    }
  ]

  // Premier appel à Ollama.
  let response = await fetch(`${OLLAMA_URL}/api/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(
      buildOllamaRequest(messages, selectedTools)
    )
  })

  let data = await response.json()

  if (!response.ok) {
    throw new Error(data.error || 'Erreur Ollama')
  }

  let assistantMessage = data.message

  console.log(
    'RÉPONSE BRUTE OLLAMA :',
    JSON.stringify(assistantMessage, null, 2)
  )
  console.log('TOOL_CALLS :', assistantMessage?.tool_calls)
  console.log('CONTENT :', assistantMessage?.content)

  // Exécution des outils demandés par le modèle.
  while (assistantMessage?.tool_calls?.length) {
    messages.push(assistantMessage)

    for (const tool of assistantMessage.tool_calls) {
      try {
        await executeTool(tool, messages)
      } catch (error) {
        addToolResult(messages, tool.function.name, {
          success: false,
          message: error.message
        })
      }
    }

    // Nouvel appel à Ollama après exécution des outils.
    response = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(
        buildOllamaRequest(messages, selectedTools)
      )
    })

    data = await response.json()

    if (!response.ok) {
      throw new Error(data.error || 'Erreur Ollama')
    }

    assistantMessage = data.message
  }

  const finalAnswer = assistantMessage?.content || ''

  conversationHistory.push(
    {
      role: 'user',
      content: userMessage
    },
    {
      role: 'assistant',
      content: finalAnswer
    }
  )

  return finalAnswer
}

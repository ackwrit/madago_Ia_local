import {OLLAMA_URL,AGENT_URL,MODEL} from '/global/constante.js'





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
    description: 'Récupère la date, l heure et le fuseau horaire local.',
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
    description: 'Récupère le pays où se trouve actuellement l ordinateur.',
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
    description: 'Récupère la ville et la région où se trouve actuellement l ordinateur.',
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
    description: 'Récupère les coordonnées géographiques estimées : latitude et longitude.',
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
    description: "Récupère les informations de l'intelligence artificielle",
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
    description: `Récupère les conditions météorologiques actuelles
      et les prévisions pour la localisation actuelle
      de l'ordinateur.

      À utiliser pour toute question sur la météo
      actuelle ou les prévisions météorologiques.`,
    parameters: {
      type: 'object',
      properties: {},
      required: []
    }
  }
},


  



]

export async function sendMessage(message) {
  const messages = [
  {
    role: 'system',
    content: `
      Tu es un assistant IA local.

      Pour toute question concernant ton identité,
      ton nom, ta version, ton modèle ou ton créateur,
      tu dois obligatoirement appeler l'outil getAIInfo.

      Tu dois utiliser les informations retournées
      par cet outil et ne jamais inventer ces informations.



  
    Pour toute question météorologique,
    tu dois utiliser getMeteo.

    RÈGLES DE RÉPONSE :

    - Réponds naturellement et de manière concise.
    - Une réponse simple doit tenir en 1 à 3 phrases.
    - Donne la température actuelle et la description météo.
    - Ajoute les températures minimale et maximale du jour.
    - Ne liste pas les prévisions de la semaine spontanément.
    - Ne communique pas les codes météo.
    - Ne détaille pas les données techniques sans demande.
    - Si l'utilisateur demande demain, réponds uniquement
      avec les prévisions de demain.
    - Développe uniquement si l'utilisateur le demande.

    N'invente jamais de données météorologiques.
    Utilise exclusivement les résultats de getMeteo.      
    `
  },
  {
    role: 'user',
    content: message
  }
]

  // Première demande à Llama
  let response = await fetch(`${OLLAMA_URL}/api/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: MODEL,
      messages,
      tools,
      stream: false
    })
  })

  let data = await response.json()

  if (!response.ok) {
    throw new Error(data.error || 'Erreur Ollama')
  }

  let assistantMessage = data.message

  // Exécuter les outils demandés par Llama
  while (assistantMessage.tool_calls?.length) {
    messages.push(assistantMessage)

    for (const tool of assistantMessage.tool_calls) {
      if (tool.function.name === 'getSystemInfo') {
        const agentResponse = await fetch(
          `${AGENT_URL}/system-info`
        )

        if (!agentResponse.ok) {
          throw new Error('Erreur agent système')
        }

        const result = await agentResponse.json()

        messages.push({
          role: 'tool',
          tool_name: 'getSystemInfo',
          content: JSON.stringify(result)
        })
      }

      if (tool.function.name === 'getDiskInfo') {
  const result = await fetch(`${AGENT_URL}/disk-info`)
  messages.push({
    role: 'tool',
    tool_name: 'getDiskInfo',
    content: JSON.stringify(await result.json())
  })
}

if (tool.function.name === 'getDateTime') {
  const result = await fetch(`${AGENT_URL}/date-time`)
  messages.push({
    role: 'tool',
    tool_name: 'getDateTime',
    content: JSON.stringify(await result.json())
  })
}


if (tool.function.name === 'getCountry') {
  const result = await fetch(`${AGENT_URL}/country`)
  messages.push({
    role: 'tool',
    tool_name: 'getCountry',
    content: JSON.stringify(await result.json())
  })
}

if (tool.function.name === 'getCity') {
  const result = await fetch(`${AGENT_URL}/city`)
  messages.push({
    role: 'tool',
    tool_name: 'getCity',
    content: JSON.stringify(await result.json())
  })
}

if (tool.function.name === 'getCoordinates') {
  const result = await fetch(`${AGENT_URL}/coordinates`)
  messages.push({
    role: 'tool',
    tool_name: 'getCoordinates',
    content: JSON.stringify(await result.json())
  })
}

if (tool.function.name === 'getAIInfo') {
  const result = await fetch(`${AGENT_URL}/ai-info`)
  messages.push({
    role: 'tool',
    tool_name: 'getAIInfo',
    content: JSON.stringify(await result.json())
  })
}

if (tool.function.name === 'getMeteo') {
  const result = await fetch(`${AGENT_URL}/get-weather`)
  messages.push({
    role: 'tool',
    tool_name: 'getMeteo',
    content: JSON.stringify(await result.json())
  })
}







//fin appel tool caling
    }

    

    // Renvoyer le résultat à Llama
    response = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: MODEL,
        messages,
        tools,
        stream: false
      })
    })

    data = await response.json()

    if (!response.ok) {
      throw new Error(data.error || 'Erreur Ollama')
    }

    assistantMessage = data.message
  }

  return assistantMessage.content
}


const OLLAMA_URL = 'http://127.0.0.1:11434'
const AGENT_URL = 'http://127.0.0.1:3001'

const MODEL = 'llama3.2:latest'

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
}

  



]

export async function sendMessage(message) {
  const messages = [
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

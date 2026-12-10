
import { useState } from 'react'
import './App.css'
import { sendMessage as askOllama } from './ollama-service'

function App() {
  const [message, setMessage] = useState('')
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(false)

  const sendMessage = async () => {
    if (!message.trim() || loading) return

    const userMessage = message

    setMessages(prev => [
      ...prev,
      { role: 'user', content: userMessage }
    ])

    setMessage('')
    setLoading(true)

    try {
      const response = await askOllama(userMessage)

      setMessages(prev => [
        ...prev,
        { role: 'assistant', content: response }
      ])

    } catch (error) {
      console.error('Erreur :', error)

      setMessages(prev => [
        ...prev,
        { role: 'assistant', content: error.message }
      ])
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="app">

      <div className="chat-display">
        {messages.map((msg, index) => (
          <p key={index}>
            <strong>
              {msg.role === 'user' ? 'Vous : ' : 'Llama : '}
            </strong>
            {msg.content}
          </p>
        ))}

        {loading && <p>Llama réfléchit...</p>}
      </div>

      <div className="chat-input">
        <input
          type="text"
          placeholder="Écris ton message..."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
          disabled={loading}
        />

        <button onClick={sendMessage} disabled={loading}>
          Envoyer
        </button>
      </div>

    </div>
  )
}

export default App


import { useState } from 'react'
import './App.css'

function App() {
  const [message, setMessage] = useState('')
  const [messages, setMessages] = useState([])

  const sendMessage = () => {
    if (!message.trim()) return

    

    setMessages([...messages, message])
    setMessage('')
  }

  return (
    <div className="app">

      <div className="chat-display">
        {messages.map((msg, index) => (
          <p key={index}>{msg}</p>
        ))}
      </div>

      <div className="chat-input">
        <input
          type="text"
          placeholder="Écris ton message..."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
        />

        <button onClick={sendMessage}>
          Envoyer
        </button>
      </div>

    </div>
  )
}

export default App


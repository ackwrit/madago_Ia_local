
import { useEffect, useState } from 'react'
import './App.css'
import { sendMessage as askOllama } from './services/ollama-service.js'
import {AGENT_URL, AI_CONFIG} from '../global/constante.js'
import { getSystemInfo } from '../electron/agents/system-agent.js'
import { getWeatherImage } from './services/weather-icon.js'


function App() {
   console.log('APP : composant exécuté')
  const [message, setMessage] = useState('')
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(false)
  const [systemData,setsystemData] = useState();
  const [time,settime] = useState();
  const [disk,setdisk] = useState();
  const [meteo,setmeteo] = useState();

  useEffect(()=>{
    console.log('APP : useEffect exécuté')
    init();
  },[])


async function init() {
  console.log('1 - Init démarrée')
  console.log('2 - AGENT_URL :', AGENT_URL)
   try {
    const responseMeteo = await fetch(`${AGENT_URL}/get-weather`)


    console.log('3 - Réponse serveur :', responseMeteo.status)

    const dataMeteo = await responseMeteo.json()

    console.log('4 - Valeur des données Météo :', dataMeteo)
    setmeteo(dataMeteo);

    

  } catch (error) {
    console.error('Erreur init :', error)
  }

  try {
    const response = await fetch(`${AGENT_URL}/system-info`)


    console.log('3 - Réponse serveur :', response.status)

    const datasystemInfo = await response.json()

    console.log('4 - Valeur des données :', datasystemInfo)
    setsystemData(datasystemInfo);

    

  } catch (error) {
    console.error('Erreur init :', error)
  }



  try {
    const responseInfo = await fetch(`${AGENT_URL}/disk-info`)


    console.log('3 - Réponse serveur :', responseInfo.status)

    const datadiskInfo = await responseInfo.json()
    setdisk(datadiskInfo);

    console.log('4 - Valeur des données :', datadiskInfo);

    

  } catch (error) {
    console.error('Erreur init :', error)
  }


  try {
    const responseTime = await fetch(`${AGENT_URL}/date-time`)


    console.log('3 - Réponse serveur :', responseTime.status)

    const datatime = await responseTime.json()
    settime(datatime)

    console.log('4 - Valeur des données :', datatime);

    

  } catch (error) {
    console.error('Erreur init :', error)
  }








}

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

    {/* SIDEBAR : IDENTITÉ DE L'ASSISTANTE */}
   
       <aside className="assistant-panel">

      <div className="brand">
        <div className="brand-icon">✦</div>
        <span>PERSONAL AI</span>
      </div>
       {/* DATE */}
      <div className="date-card">
        <span>AUJOURD'HUI</span>
        <strong>{time?.date || 'Date indisponible'}</strong>
        
      </div>


       {/* METEO */}
<div className="date-card">
  <span>{meteo?.location?.city?.toUpperCase()}</span>

  <div className="weather-info">

    {/* GAUCHE : ICONE ET TEMPERATURES */}
    <div className="weather-main">
      <img src={getWeatherImage(meteo?.current?.weatherCode)} alt={meteo?.current?.description} width={60} height={60}/>
      {/*
      <img src={weatherImage} alt="Météo" />
      */}

      <strong>
        {meteo?.current?.temperature != null
          ? `${meteo.current.temperature} °C`
          : '-- °C'}
      </strong>

      <span>
        {meteo?.daily?.temperatureMin?.[0]}° /
        {meteo?.daily?.temperatureMax?.[0]}°
      </span>
    </div>

    {/* DROITE : DESCRIPTION */}
    <div className="weather-description">
      {meteo?.current?.description}
    </div>

  </div>
</div>




      <div className="avatar-section">
        <div className="avatar-glow"></div>

        <div className="avatar-frame">
          <img
            src="/images/assistant-avatar.png"
            alt="Avatar de l'assistante"
            className="assistant-avatar"
          />
        </div>

        <div className="assistant-identity">
          <h1>{AI_CONFIG.name}</h1>
          <div className="online-status">
            <span className="online-dot"></span>
            {loading ? 'Réflexion en cours...' : 'Prête à discuter'}
          </div>
        </div>
      </div>

      {/* INFORMATIONS SYSTÈME */}
      <div className="system-info">

        <div className="info-title">
          <span>RESSOURCES SYSTÈME</span>
          <span className="live-indicator">LIVE</span>
        </div>

        <div className="resource-card">
          <div className="resource-icon">◈</div>
          <div className="resource-content">
            <span>Mémoire RAM</span>
            <strong>
              {systemData?.ramTotal
                ? `${(systemData.ramTotal).toFixed(1)} Go`
                : '--'}
            </strong>
            { /*<small>
              {systemData?.ramFree != null
                ? `${(systemData.ramFree).toFixed(1)} Go disponibles`
                : ''}
            </small>*/}
          </div>
        
        </div>

        <div className="resource-card">
          <div className="resource-icon">▤</div>
          <div className="resource-content">
            <span>Stockage utilisé</span>
            <strong>
              {disk?.used != null
                ? (typeof disk.used === 'number'
                    ? `${(disk.used).toFixed(1)} Go`
                    : disk.used)
                : '--'}
            </strong>
            <small>
              {disk?.free != null
                ? `${(disk.free).toFixed(1)} Go disponibles`
                : ''}
            </small>
          </div>
        </div>

      </div>

     

      <div className="sidebar-footer">
        <span>●</span> Assistant local · Ollama
      </div>

    </aside>

   
   


    {/* ZONE DE CONVERSATION */}
    <main className="conversation-panel">

      <header className="conversation-header">
        <div>
          <span className="eyebrow">ESPACE PERSONNEL</span>
          <h2>Conversation</h2>
        </div>

        <div className="connection-status">
          <span></span>
          IA connectée
        </div>
      </header>


      <section className="chat-display">

        {messages.length === 0 && (
          <div className="welcome-screen">
            <div className="welcome-symbol">✦</div>
            <h2>Bonjour !</h2>
            <p>
              Je suis {AI_CONFIG.name}.<br />
              Comment puis-je t'aider aujourd'hui ?
            </p>
          </div>
        )}

        {messages.map((msg, index) => (
          <div
            key={index}
            className={`message-row ${msg.role}`}
          >
            {msg.role === 'assistant' && (
              <div className="message-avatar">✦</div>
            )}

            <div className="message-bubble">
              <span className="message-author">
                {msg.role === 'user' ? 'Vous' : AI_CONFIG.name}
              </span>
              <p>{msg.content}</p>
            </div>
          </div>
        ))}

        {loading && (
          <div className="message-row assistant">
            <div className="message-avatar">✦</div>
            <div className="message-bubble">
              <span className="message-author">{AI_CONFIG.name}</span>
              <p className="typing">Je réfléchis<span>...</span></p>
            </div>
          </div>
        )}

      </section>


      {/* ZONE DE SAISIE */}
      <footer className="chat-footer">

        <div className="input-container">
          <input
            type="text"
            placeholder="Écris ton message..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
            disabled={loading}
          />

          <button
            onClick={sendMessage}
            disabled={loading || !message.trim()}
            className="send-button"
          >
            Envoyer <span>➤</span>
          </button>
        </div>

        <p className="input-caption">
          Assistant personnel fonctionnant localement
        </p>

      </footer>

    </main>

  </div>
)

}

export default App

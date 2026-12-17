
import React, { useEffect, useRef, useState } from "react";

type Message = {
  role: "user" | "assistant";
  content: string;
};

type Section = "chat" | "images" | "videos" | "agnes" | "settings";

const API_URL = "/api";

export default function App() {
  const [section, setSection] = useState<Section>("chat");
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content:
        "Olá! Eu sou Agnes, sua assistente do SPASEX IA. Estou pronta para ajudar. O que vamos criar hoje?",
    },
  ]);
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [status, setStatus] = useState("Sistema inicializado");
  const [generationResult, setGenerationResult] = useState("");
  const [generationPrompt, setGenerationPrompt] = useState("");
  const [generationLoading, setGenerationLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    return () => window.speechSynthesis?.cancel();
  }, []);

  function speak(text: string) {
    if (!voiceEnabled || !("speechSynthesis" in window)) return;

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "pt-BR";
    utterance.rate = 1;
    utterance.pitch = 1;

    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);

    window.speechSynthesis.speak(utterance);
  }

  async function sendMessage(text?: string) {
    const content = (text ?? prompt).trim();

    if (!content || loading) return;

    const updatedMessages: Message[] = [
      ...messages,
      { role: "user", content },
    ];

    setMessages(updatedMessages);
    setPrompt("");
    setLoading(true);
    setStatus("Agnes está pensando...");

    try {
      const response = await fetch(`${API_URL}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: content,
          history: updatedMessages,
          assistant: "Agnes",
        }),
      });

      if (!response.ok) {
        throw new Error(`Erro no servidor: ${response.status}`);
      }

      const data = await response.json();

      const answer =
        data.reply ??
        data.response ??
        data.message ??
        data.output_text;

      if (typeof answer !== "string" || !answer.trim()) {
        throw new Error("O servidor não retornou uma resposta válida.");
      }

      setMessages((previous) => [
        ...previous,
        { role: "assistant", content: answer },
      ]);

      setStatus("Agnes está online");
      speak(answer);
    } catch (error) {
      console.error(error);

      const errorMessage =
        "Não consegui conectar ao servidor de inteligência artificial. Verifique se o backend está funcionando e se a rota /api/chat está configurada.";

      setMessages((previous) => [
        ...previous,
        { role: "assistant", content: errorMessage },
      ]);

      setStatus("Aguardando conexão com o servidor");
    } finally {
      setLoading(false);
    }
  }

  function startVoice() {
    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert("Seu navegador não oferece reconhecimento de voz. Tente usar o Chrome.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "pt-BR";
    recognition.interimResults = false;
    recognition.continuous = false;

    recognition.onstart = () => {
      setListening(true);
      setStatus("Escutando...");
    };

    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setListening(false);
      sendMessage(transcript);
    };

    recognition.onerror = () => {
      setListening(false);
      setStatus("Não foi possível reconhecer a voz");
    };

    recognition.onend = () => setListening(false);

    recognition.start();
  }

  async function generateMedia(type: "images" | "videos") {
    const description = generationPrompt.trim();

    if (!description || generationLoading) return;

    setGenerationLoading(true);
    setGenerationResult("");
    setStatus("Preparando geração...");

    try {
      const response = await fetch(
        `${API_URL}/${type === "images" ? "images" : "videos"}/generate`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt: description }),
        }
      );

      if (!response.ok) {
        throw new Error(`Erro na geração: ${response.status}`);
      }

      const data = await response.json();
      const result = data.url ?? data.imageUrl ?? data.videoUrl;

      if (!result) {
        throw new Error("O servidor não retornou o endereço do arquivo.");
      }

      setGenerationResult(result);
      setStatus("Geração concluída");
    } catch (error) {
      console.error(error);
      setStatus("Serviço de geração ainda não conectado");
      alert(
        "O serviço de geração precisa ser configurado no servidor antes de funcionar."
      );
    } finally {
      setGenerationLoading(false);
    }
  }

  function clearConversation() {
    setMessages([
      {
        role: "assistant",
        content: "Conversa reiniciada. Como posso ajudar agora?",
      },
    ]);
  }

  const navigation: {
    id: Section;
    label: string;
    icon: string;
  }[] = [
    { id: "chat", label: "Inteligência IA", icon: "✧" },
    { id: "agnes", label: "Agnes", icon: "◉" },
    { id: "images", label: "Gerar imagens", icon: "▧" },
    { id: "videos", label: "Gerar vídeos", icon: "▷" },
    { id: "settings", label: "Configurações", icon: "⚙" },
  ];

  return (
    <div className="app-shell">
      <style>{`
        * { box-sizing: border-box; }
        body { margin: 0; background: #080b12; }
        button, input, textarea { font: inherit; }
        button { cursor: pointer; }
        .app-shell {
          min-height: 100vh;
          background: #080b12;
          color: #edf3ff;
          font-family: Inter, system-ui, sans-serif;
          display: flex;
        }
        .sidebar {
          width: 245px;
          background: #0d111b;
          border-right: 1px solid #202a3b;
          padding: 25px 15px;
          display: flex;
          flex-direction: column;
          flex-shrink: 0;
        }
        .brand {
          font-size: 23px;
          font-weight: 900;
          letter-spacing: 2px;
          padding: 5px 10px;
          color: #f5f8ff;
        }
        .brand span { color: #43c8e8; }
        .subtitle {
          color: #718096;
          font-size: 10px;
          letter-spacing: 3px;
          padding: 0 11px;
          margin-top: 4px;
        }
        .nav { margin-top: 45px; display: grid; gap: 9px; }
        .nav button {
          padding: 14px;
          border: 1px solid transparent;
          border-radius: 12px;
          color: #94a3b8;
          background: transparent;
          text-align: left;
          display: flex;
          gap: 12px;
          align-items: center;
        }
        .nav button.active, .nav button:hover {
          background: #172233;
          color: #54d4ef;
          border-color: #263b51;
        }
        .nav-icon { font-size: 19px; width: 23px; }
        .sidebar-bottom { margin-top: auto; }
        .system-status {
          border: 1px solid #263448;
          background: #111a27;
          border-radius: 12px;
          padding: 13px;
          color: #9eafc4;
          font-size: 11px;
        }
        .online-dot {
          display: inline-block;
          width: 7px;
          height: 7px;
          background: #43d9a0;
          border-radius: 50%;
          margin-right: 8px;
        }
        .main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
        .topbar {
          height: 70px;
          padding: 0 30px;
          border-bottom: 1px solid #202a3b;
          display: flex;
          align-items: center;
          justify-content: space-between;
        }
        .topbar-title { font-weight: 700; font-size: 14px; }
        .topbar-right { color: #8293aa; font-size: 12px; }
        .content {
          width: 100%;
          max-width: 1050px;
          margin: 0 auto;
          padding: 35px 30px;
          flex: 1;
          display: flex;
          flex-direction: column;
        }
        .welcome { margin-bottom: 25px; }
        .welcome h1 { font-size: 27px; margin: 0 0 8px; }
        .welcome p { color: #8191a7; font-size: 13px; margin: 0; }
        .chat-box {
          flex: 1;
          min-height: 280px;
          display: flex;
          flex-direction: column;
          gap: 18px;
          padding-bottom: 25px;
        }
        .message { display: flex; gap: 12px; max-width: 85%; }
        .message.user { align-self: flex-end; flex-direction: row-reverse; }
        .avatar {
          width: 35px;
          height: 35px;
          border-radius: 12px;
          flex-shrink: 0;
          display: grid;
          place-items: center;
          background: #122c3b;
          color: #52d9f2;
          font-weight: 900;
        }
        .user .avatar { background: #29223e; color: #c4a8ff; }
        .bubble {
          padding: 13px 16px;
          background: #121a28;
          border: 1px solid #253247;
          border-radius: 4px 15px 15px 15px;
          line-height: 1.65;
          font-size: 13px;
          overflow-wrap: anywhere;
        }
        .user .bubble {
          background: #183047;
          border-color: #28516c;
          border-radius: 15px 4px 15px 15px;
        }
        .composer {
          background: #111a27;
          border: 1px solid #2a394d;
          border-radius: 16px;
          padding: 12px;
        }
        .composer textarea {
          width: 100%;
          min-height: 65px;
          resize: vertical;
          border: 0;
          outline: 0;
          background: transparent;
          color: white;
          padding: 8px;
          font-size: 14px;
        }
        .composer-bottom {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
        }
        .secondary-btn, .send-btn {
          border: 1px solid #30445a;
          color: #b8c7d9;
          background: #192537;
          border-radius: 9px;
          padding: 10px 14px;
          font-size: 12px;
        }
        .send-btn {
          background: #19a9c8;
          border-color: #19a9c8;
          color: #06121b;
          font-weight: 800;
          min-width: 95px;
        }
        button:disabled { opacity: .5; cursor: not-allowed; }
        .section-card {
          background: #111a27;
          border: 1px solid #253449;
          border-radius: 17px;
          padding: 24px;
          margin-top: 20px;
        }
        .section-card h2 { margin-top: 0; font-size: 20px; }
        .section-card p { color: #91a1b7; font-size: 13px; line-height: 1.6; }
        .media-input {
          width: 100%;
          min-height: 100px;
          background: #080e18;
          border: 1px solid #30445a;
          color: white;
          border-radius: 12px;
          padding: 14px;
          resize: vertical;
          outline: none;
        }
        .result {
          display: block;
          max-width: 100%;
          max-height: 480px;
          margin-top: 20px;
          border-radius: 12px;
        }
        .result video { max-width: 100%; border-radius: 12px; }
        .settings-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 15px;
          padding: 15px 0;
          border-bottom: 1px solid #253449;
          font-size: 13px;
        }
        .typing { color: #58d6ed; font-size: 12px; }
        .mobile-brand { display: none; }
        @media(max-width:700px) {
          .app-shell { flex-direction: column; }
          .sidebar {
            width: 100%;
            padding: 12px;
            border-right: 0;
            border-bottom: 1px solid #202a3b;
          }
          .brand { font-size: 19px; }
          .subtitle, .sidebar-bottom { display: none; }
          .nav {
            margin-top: 12px;
            display: flex;
            overflow-x: auto;
            gap: 5px;
          }
          .nav button {
            white-space: nowrap;
            font-size: 11px;
            padding: 10px;
          }
          .nav-icon { width: auto; }
          .topbar { height: 53px; padding: 0 17px; }
          .content { padding: 23px 15px; }
          .welcome h1 { font-size: 23px; }
          .message { max-width: 95%; }
          .composer textarea { min-height: 75px; }
        }
      `}</style>

      <aside className="sidebar">
        <div className="brand">
          SPASEX<span> IA</span>
        </div>
        <div className="subtitle">QUANTUM NEURAL SYSTEM</div>

        <nav className="nav">
          {navigation.map((item) => (
            <button
              key={item.id}
              className={section === item.id ? "active" : ""}
              onClick={() => setSection(item.id)}
            >
              <span className="nav-icon">{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="system-status">
            <div><span className="online-dot" />Sistema ativo</div>
            <p>{status}</p>
            <small>SPASEX IA · 1.0</small>
          </div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="topbar-title">
            {navigation.find((item) => item.id === section)?.label}
          </div>
          <div className="topbar-right">QUANTUM OS · 1.0</div>
        </header>

        <div className="content">
          {section === "chat" && (
            <>
              <div className="welcome">
                <h1>Olá, vamos criar? ✧</h1>
                <p>Converse com Agnes, sua inteligência artificial.</p>
              </div>

              <div className="chat-box">
                {messages.map((message, index) => (
                  <div
                    key={index}
                    className={`message ${message.role}`}
                  >
                    <div className="avatar">
                      {message.role === "assistant" ? "A" : "K"}
                    </div>
                    <div className="bubble">{message.content}</div>
                  </div>
                ))}

                {loading && (
                  <div className="typing">Agnes está pensando...</div>
                )}

                <div ref={messagesEndRef} />
              </div>

              <div className="composer">
                <textarea
                  value={prompt}
                  onChange={(event) => setPrompt(event.target.value)}
                  onKeyDown={(event) => {
                    if (
                      event.key === "Enter" &&
                      !event.shiftKey
                    ) {
                      event.preventDefault();
                      sendMessage();
                    }
                  }}
                  placeholder="Pergunte qualquer coisa à Agnes..."
                />

                <div className="composer-bottom">
                  <div style={{ display: "flex", gap: 8 }}>
                    <button
                      className="secondary-btn"
                      onClick={startVoice}
                      disabled={listening}
                    >
                      {listening ? "Escutando..." : "🎙 Voz"}
                    </button>
                    <button
                      className="secondary-btn"
                      onClick={clearConversation}
                    >
                      Limpar
                    </button>
                  </div>

                  <button
                    className="send-btn"
                    onClick={() => sendMessage()}
                    disabled={loading || !prompt.trim()}
                  >
                    {loading ? "..." : "Enviar ↑"}
                  </button>
                </div>
              </div>
            </>
          )}

          {section === "agnes" && (
            <>
              <div className="welcome">
                <h1>Agnes AI</h1>
                <p>Sua assistente pessoal inteligente.</p>
              </div>
              <div className="section-card" style={{ textAlign: "center" }}>
                <div style={{
                  width: 115,
                  height: 115,
                  borderRadius: "50%",
                  border: "2px solid #35c6e6",
                  background: "radial-gradient(circle, #1d5064, #101827 70%)",
                  margin: "15px auto 25px",
                  display: "grid",
                  placeItems: "center",
                  fontSize: 48,
                  color: "#65e5ff",
                  boxShadow: "0 0 35px #1c91b455"
                }}>
                  A
                </div>
                <h2>Olá, sou Agnes.</h2>
                <p>
                  Estou integrada à interface do SPASEX IA.
                  Posso conversar por texto e utilizar os recursos de voz
                  disponíveis no seu navegador.
                </p>
                <button
                  className="send-btn"
                  onClick={() => setSection("chat")}
                >
                  Conversar com Agnes
                </button>
              </div>
            </>
          )}

          {(section === "images" || section === "videos") && (
            <>
              <div className="welcome">
                <h1>
                  {section === "images"
                    ? "Gerador de imagens IA"
                    : "Gerador de vídeos IA"}
                </h1>
                <p>
                  Descreva o que deseja criar.
                </p>
              </div>

              <div className="section-card">
                <h2>
                  {section === "images"
                    ? "Criar uma imagem"
                    : "Criar um vídeo"}
                </h2>
                <p>
                  Escreva uma descrição detalhada para sua criação.
                </p>
                <textarea
                  className="media-input"
                  value={generationPrompt}
                  onChange={(event) =>
                    setGenerationPrompt(event.target.value)
                  }
                  placeholder={
                    section === "images"
                      ? "Ex.: Uma cidade futurista ao pôr do sol..."
                      : "Ex.: Uma cena cinematográfica de uma cidade futurista..."
                  }
                />
                <button
                  className="send-btn"
                  style={{ marginTop: 15 }}
                  disabled={generationLoading || !generationPrompt.trim()}
                  onClick={() => generateMedia(section)}
                >
                  {generationLoading
                    ? "Processando..."
                    : "✧ Gerar agora"}
                </button>

                {generationResult && (
                  <div className="result">
                    {section === "images" ? (
                      <img
                        src={generationResult}
                        alt="Imagem gerada"
                                className="result"
                      />
                    )}
                  </div>
                )}
              </div>
            </>
          )}

          {section === "settings" && (
            <>
              <div className="welcome">
                <h1>Configurações</h1>
                <p>Controle os recursos do seu sistema.</p>
              </div>

              <div className="section-card">
                <div className="settings-row">
                  <span>Resposta por voz</span>
                  <input
                    type="checkbox"
                    checked={voiceEnabled}
                    onChange={(event) =>
                      setVoiceEnabled(event.target.checked)
                    }
                  />
                </div>
                <div className="settings-row">
                  <span>Reconhecimento de voz</span>
                  <span>Disponível pelo navegador</span>
                </div>
                <div className="settings-row">
                  <span>Servidor da aplicação</span>
                  <span>{status}</span>
                </div>
                <div className="settings-row">
                  <span>Versão</span>
                  <span>SPASEX IA 1.0</span>
                </div>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  

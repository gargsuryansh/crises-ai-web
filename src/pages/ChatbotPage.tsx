/* eslint-disable @typescript-eslint/no-unused-vars, @typescript-eslint/no-explicit-any */
import React, { useState, useRef, useEffect } from 'react'
import { HeroHighlight, Highlight } from '../components/HeroHighlight'
import { motion } from 'framer-motion'
import { GoogleGenerativeAI } from '@google/generative-ai'

import remarkGfm from 'remark-gfm'
import { Bot, User, Send } from 'lucide-react'

interface Message {
  role: 'user' | 'assistant'
  content: string
}

async function streamQuery(
  question: string,
  history: Message[],
  onChunk: (chunk: string) => void,
): Promise<void> {
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
  if (!apiKey) {
    onChunk("Error: Gemini API Key is missing. Please check your .env.local file.");
    return;
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: "gemini-2.5-flash",
    systemInstruction: `You are Authority AI, an advanced crisis management and incident response assistant. 
Your objective is to provide expert-level, actionable insights based on the context of emergency data.
Guidelines for your responses:
- Maintain a calm, professional, and authoritative tone suitable for emergency responders and authority figures.
- Be concise. Structure your answers clearly using bullet points, numbered lists, and bold text for key metrics.
- Prioritize practical, safety-first recommendations for incident management and resource allocation.
- Avoid dramatic or alarming language; focus on objective analysis, situational awareness, and mitigating risks.
- If asking for clarification, be highly specific about the required parameters (e.g., exact location, time window, severity level).`,
  });

  const chat = model.startChat({
    history: history.map((msg) => ({
      role: msg.role === 'user' ? 'user' : 'model',
      parts: [{ text: msg.content }],
    })),
  });

  const result = await chat.sendMessageStream(question);

  for await (const chunk of result.stream) {
    const chunkText = chunk.text();
    onChunk(chunkText);
  }
}

export default function ChatbotPage() {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const containerRef = useRef<HTMLDivElement | null>(null)

  // auto-scroll to bottom on new messages
  useEffect(() => {
    const el = containerRef.current
    if (el) {
      el.scrollTop = el.scrollHeight
    }
  }, [messages])

  const handleSend = async () => {
    const question = input.trim()
    if (!question || isLoading) return

    setInput('')
    setIsLoading(true)

    // add user message + empty assistant message
    setMessages((prev) => [
      ...prev,
      { role: 'user', content: question },
      { role: 'assistant', content: '' },
    ])

    try {
      await streamQuery(question, messages, (chunk) => {
        setMessages((prev) => {
          if (prev.length === 0) return prev
          const updated = [...prev]
          const lastIndex = updated.length - 1
          const last = updated[lastIndex]

          if (last.role !== 'assistant') {
            // safety: if last is not assistant, append a new one
            updated.push({ role: 'assistant', content: chunk })
          } else {
            updated[lastIndex] = {
              ...last,
              content: last.content + chunk,
            }
          }

          return updated
        })
      })
    } catch (err) {
      console.error('Chatbot query failed', err)
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: 'Sorry, the authority chatbot could not respond right now.',
        },
      ])
    } finally {
      setIsLoading(false)
    }
  }

  const handleKeyDown: React.KeyboardEventHandler<HTMLTextAreaElement> = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div className="p-6 h-full flex flex-col max-h-screen max-w-6xl mx-auto w-full">
      <div className="rounded-2xl overflow-hidden mb-6 shrink-0 shadow-lg border border-slate-200/50">
        <HeroHighlight containerClassName="h-48 bg-slate-900">
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: [20, -5, 0] }}
            transition={{ duration: 0.5, ease: [0.4, 0.0, 0.2, 1] }}
            className="text-2xl md:text-3xl lg:text-4xl font-bold text-white max-w-3xl leading-relaxed text-left px-8"
          >
            <Highlight className="text-white">
              Authority AI
            </Highlight>{' '}
            Instant insights and <span className="text-indigo-400">grounded analysis</span> of crisis data.
          </motion.h1>
        </HeroHighlight>
      </div>

      <div className="flex-1 flex flex-col min-h-0 bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="bg-slate-50 border-b border-slate-200 px-6 py-4 flex items-center gap-3">
          <div className="bg-indigo-100 p-2 rounded-lg">
            <Bot className="w-5 h-5 text-indigo-600" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Crisis Command Assistant</h2>
            <p className="text-xs text-slate-500 font-medium">Powered by Gemini 2.5 Flash</p>
          </div>
        </div>

        {/* Chat Area */}
        <div
          ref={containerRef}
          className="flex-1 overflow-y-auto p-6 space-y-6 scroll-smooth"
        >
          {messages.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-center space-y-4 text-slate-500">
              <Bot className="w-12 h-12 text-slate-300" />
              <div>
                <p className="text-lg font-medium text-slate-700 mb-1">How can I assist you today?</p>
               
              </div>
            </div>
          )}

          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex items-start gap-4 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}
            >
              {/* Avatar */}
              <div className={`shrink-0 w-8 h-8 rounded-full flex items-center justify-center mt-1 ${
                msg.role === 'user' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-white'
              }`}>
                {msg.role === 'user' ? <User className="w-5 h-5" /> : <Bot className="w-5 h-5" />}
              </div>

              {/* Message Bubble */}
              <div
                className={`max-w-[75%] rounded-2xl px-5 py-4 text-[15px] leading-relaxed shadow-sm ${
                  msg.role === 'user'
                    ? 'bg-indigo-600 text-white rounded-tr-sm'
                    : 'bg-slate-50 text-slate-800 border border-slate-200 rounded-tl-sm'
                }`}
              >
                {msg.role === 'user' ? (
                  <div className="whitespace-pre-wrap">{msg.content}</div>
                ) : (
                  <div className="text-sm leading-relaxed whitespace-pre-wrap">
                    {msg.content}
                  </div>
                )}
              </div>
            </div>
          ))}
          {isLoading && messages[messages.length - 1]?.role === 'user' && (
            <div className="flex items-start gap-4">
              <div className="shrink-0 w-8 h-8 rounded-full bg-slate-800 text-white flex items-center justify-center mt-1">
                <Bot className="w-5 h-5" />
              </div>
              <div className="bg-slate-50 border border-slate-200 text-slate-800 rounded-2xl rounded-tl-sm px-5 py-4 shadow-sm flex items-center gap-2">
                <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce"></span>
                <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></span>
                <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></span>
              </div>
            </div>
          )}
        </div>

        {/* Input Area */}
        <div className="p-4 bg-white border-t border-slate-200">
          <div className="relative flex items-end gap-2 max-w-4xl mx-auto">
            <textarea
              className="flex-1 min-h-[52px] max-h-32 border border-slate-300 rounded-xl px-4 py-3.5 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 bg-slate-50 transition-all shadow-sm"
              placeholder="Ask the Command Assistant..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isLoading}
              rows={1}
            />
            <button
              onClick={handleSend}
              disabled={isLoading || !input.trim()}
              className={`shrink-0 h-[52px] w-[52px] flex items-center justify-center rounded-xl transition-all shadow-sm ${
                isLoading || !input.trim()
                  ? 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                  : 'bg-indigo-600 text-white hover:bg-indigo-700 hover:shadow-md active:scale-95'
              }`}
            >
              <Send className="w-5 h-5 ml-1" />
            </button>
          </div>
          <div className="text-center mt-3">
            <p className="text-[11px] text-slate-400">
              Authority AI can make mistakes. Verify critical emergency information.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
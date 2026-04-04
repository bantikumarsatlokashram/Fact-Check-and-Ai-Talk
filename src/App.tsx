import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AlertCircle, Loader2, Globe, Send, User, Sparkles, CheckCircle2 } from 'lucide-react';
import { GoogleGenAI } from '@google/genai';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Initialize Gemini API
// Note: In a real app, ensure process.env.GEMINI_API_KEY is set.
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

type Message = {
  id: string;
  role: 'user' | 'model';
  text: string;
  isError?: boolean;
};

export default function App() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      role: 'model',
      text: 'Hello! I am your AI assistant. How can I help you today? Toggle **Google Search** above if you need me to look up real-time information or fact-check something.'
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSearchEnabled, setIsSearchEnabled] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  const toggleSearch = () => {
    setIsSearchEnabled(prev => !prev);
  };

  const dismissError = () => setError(null);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || isLoading) return;

    const userText = input.trim();
    setInput('');
    setError(null);

    const newUserMsg: Message = { id: Date.now().toString(), role: 'user', text: userText };
    setMessages(prev => [...prev, newUserMsg]);
    setIsLoading(true);

    try {
      // Prepare history for Gemini
      const contents = messages
        .filter(m => !m.isError && m.id !== 'welcome') // Exclude errors and welcome message from history
        .map(m => ({
          role: m.role,
          parts: [{ text: m.text }]
        }));
      
      contents.push({ role: 'user', parts: [{ text: userText }] });

      const config: any = {
        systemInstruction: "You are a helpful, intelligent AI assistant. Provide clear, concise, and accurate answers. Use markdown for formatting.",
      };

      if (isSearchEnabled) {
        config.tools = [{ googleSearch: {} }];
      }

      const responseStream = await ai.models.generateContentStream({
        model: 'gemini-3.1-pro-preview',
        contents: contents,
        config: config
      });

      const modelMsgId = (Date.now() + 1).toString();
      setMessages(prev => [...prev, { id: modelMsgId, role: 'model', text: '' }]);

      let fullText = '';
      for await (const chunk of responseStream) {
        if (chunk.text) {
          fullText += chunk.text;
          setMessages(prev => 
            prev.map(msg => 
              msg.id === modelMsgId ? { ...msg, text: fullText } : msg
            )
          );
        }
      }
    } catch (err) {
      console.error("Chat error:", err);
      setError(err instanceof Error ? err.message : "Failed to generate response.");
      setMessages(prev => [...prev, { 
        id: Date.now().toString(), 
        role: 'model', 
        text: "I encountered a network or API error while trying to process your request. Please try again.",
        isError: true 
      }]);
    } finally {
      setIsLoading(false);
      // Focus input after response
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  };

  return (
    <div className="flex flex-col h-screen bg-[#050505] text-white font-sans relative overflow-hidden selection:bg-blue-500/30">
      {/* Ambient Background Effects */}
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-blue-600/10 rounded-full blur-[120px] pointer-events-none mix-blend-screen" />
      <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] bg-purple-600/10 rounded-full blur-[120px] pointer-events-none mix-blend-screen" />

      {/* Glass Header */}
      <header className="relative z-20 flex-shrink-0 bg-[#1A1A1A]/60 backdrop-blur-2xl border-b border-white/[0.08] px-4 py-3 shadow-sm">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center shadow-lg">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <h1 className="text-[17px] font-semibold tracking-tight">Gemini Assistant</h1>
          </div>

          {/* Search Toggle */}
          <div className="flex items-center gap-3 bg-white/[0.03] border border-white/[0.05] rounded-full pl-3 pr-1 py-1">
            <div className="flex items-center gap-2">
              <Globe className={cn("w-4 h-4 transition-colors", isSearchEnabled ? "text-blue-400" : "text-neutral-500")} />
              <span className="text-[13px] font-medium text-neutral-300 hidden sm:inline-block">Web Search</span>
            </div>
            <button
              onClick={toggleSearch}
              className={cn(
                "relative inline-flex h-[24px] w-[40px] shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-300 ease-in-out focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50",
                isSearchEnabled ? 'bg-[#34C759]' : 'bg-[#39393D]'
              )}
              role="switch"
              aria-checked={isSearchEnabled}
            >
              <motion.span
                layout
                transition={{ type: "spring", stiffness: 500, damping: 35 }}
                className={cn(
                  "pointer-events-none inline-block h-[20px] w-[20px] transform rounded-full bg-white shadow-sm ring-0 transition duration-300 ease-in-out",
                  isSearchEnabled ? 'translate-x-[16px]' : 'translate-x-0'
                )}
              />
            </button>
          </div>
        </div>
      </header>

      {/* Error Toast */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="absolute top-20 left-1/2 -translate-x-1/2 z-50 bg-[#FF3B30]/10 backdrop-blur-xl border border-[#FF3B30]/20 text-[#FF453A] px-4 py-2.5 rounded-2xl text-[13px] font-medium flex items-center gap-2.5 shadow-lg max-w-[90%] w-max"
          >
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span className="truncate">{error}</span>
            <button onClick={dismissError} className="ml-2 p-1 rounded-full hover:bg-[#FF3B30]/20 transition-colors">
              <svg width="10" height="10" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M13 1L1 13M1 1L13 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Chat Area */}
      <main className="flex-1 overflow-y-auto p-4 md:p-6 relative z-10 scroll-smooth">
        <div className="max-w-4xl mx-auto space-y-6 pb-4">
          {messages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={cn(
                "flex gap-4 max-w-[85%] md:max-w-[75%]",
                msg.role === 'user' ? "ml-auto flex-row-reverse" : "mr-auto"
              )}
            >
              {/* Avatar */}
              <div className="flex-shrink-0 mt-1">
                {msg.role === 'user' ? (
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center shadow-md">
                    <User className="w-4 h-4 text-white" />
                  </div>
                ) : (
                  <div className="w-8 h-8 rounded-full bg-white/[0.1] border border-white/[0.1] flex items-center justify-center shadow-inner backdrop-blur-md">
                    <Sparkles className="w-4 h-4 text-blue-400" />
                  </div>
                )}
              </div>

              {/* Message Bubble */}
              <div
                className={cn(
                  "px-5 py-3.5 rounded-[24px] text-[15px] leading-relaxed shadow-sm",
                  msg.role === 'user' 
                    ? "bg-blue-600 text-white rounded-tr-[8px]" 
                    : msg.isError
                      ? "bg-red-500/10 border border-red-500/20 text-red-200 rounded-tl-[8px]"
                      : "bg-[#1A1A1A]/80 backdrop-blur-xl border border-white/[0.08] text-neutral-200 rounded-tl-[8px]"
                )}
              >
                {msg.role === 'model' && !msg.isError ? (
                  <div className="markdown-body prose prose-invert prose-p:leading-relaxed prose-pre:bg-black/50 prose-pre:border prose-pre:border-white/10 max-w-none">
                    <Markdown remarkPlugins={[remarkGfm]}>
                      {msg.text}
                    </Markdown>
                  </div>
                ) : (
                  <p className="whitespace-pre-wrap">{msg.text}</p>
                )}
              </div>
            </motion.div>
          ))}
          
          {isLoading && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex gap-4 max-w-[85%] mr-auto"
            >
              <div className="flex-shrink-0 mt-1">
                <div className="w-8 h-8 rounded-full bg-white/[0.1] border border-white/[0.1] flex items-center justify-center shadow-inner backdrop-blur-md">
                  <Sparkles className="w-4 h-4 text-blue-400" />
                </div>
              </div>
              <div className="px-5 py-4 rounded-[24px] rounded-tl-[8px] bg-[#1A1A1A]/80 backdrop-blur-xl border border-white/[0.08] flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
                <span className="text-[14px] text-neutral-400 font-medium">Thinking...</span>
              </div>
            </motion.div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </main>

      {/* Input Area */}
      <div className="relative z-20 flex-shrink-0 p-4 bg-gradient-to-t from-[#050505] via-[#050505] to-transparent pt-8">
        <div className="max-w-4xl mx-auto relative">
          <form 
            onSubmit={handleSend}
            className="relative flex items-end gap-2 bg-[#1A1A1A]/60 backdrop-blur-2xl border border-white/[0.1] rounded-[28px] p-2 shadow-[0_8px_32px_-8px_rgba(0,0,0,0.5)] focus-within:border-white/[0.2] focus-within:bg-[#1A1A1A]/80 transition-all duration-300"
          >
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={isSearchEnabled ? "Ask anything (Search is enabled)..." : "Message Gemini..."}
              className="flex-1 max-h-[200px] min-h-[44px] bg-transparent border-none resize-none px-4 py-3 text-[15px] text-white placeholder-neutral-500 focus:outline-none focus:ring-0 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent"
              rows={1}
              style={{ height: 'auto' }}
            />
            <button
              type="submit"
              disabled={!input.trim() || isLoading}
              className="flex-shrink-0 w-11 h-11 rounded-full bg-blue-600 flex items-center justify-center text-white transition-all duration-200 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-blue-600 mb-0.5 mr-0.5"
            >
              <Send className="w-5 h-5 ml-0.5" />
            </button>
          </form>
          <div className="text-center mt-3">
            <p className="text-[11px] text-neutral-500 font-medium">
              AI can make mistakes. Check important info.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

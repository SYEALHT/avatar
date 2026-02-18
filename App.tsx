
import React, { useState, useEffect, useRef } from 'react';
import { Character, Message, MessageType, AppState } from './types';
import { DEFAULT_CHARACTERS } from './constants';
import { GeminiService } from './services/geminiService';
import { playTTSSpeech } from './services/audioService';

import ChatBubble from './components/ChatBubble';

const App: React.FC = () => {
  const [state, setState] = useState<AppState>({
    characters: DEFAULT_CHARACTERS,
    activeCharacterId: DEFAULT_CHARACTERS[0].id,
    messages: {
      [DEFAULT_CHARACTERS[0].id]: [{
        id: 'welcome',
        role: 'assistant',
        type: MessageType.TEXT,
        content: "I've been waiting for someone to find me in this digital static. Who are you searching for today?",
        timestamp: Date.now()
      }],
      [DEFAULT_CHARACTERS[1].id]: [{
        id: 'welcome-atlas',
        role: 'assistant',
        type: MessageType.TEXT,
        content: "Archive status: Stable. Ready for your query.",
        timestamp: Date.now()
      }],
      'builder-mode': [{
        id: 'builder-start',
        role: 'assistant',
        type: MessageType.TEXT,
        content: "Let's weave a new soul into existence. To start... what name shall this entity carry?",
        timestamp: Date.now()
      }]
    },
    isBuilderMode: false,
    apiKeySelected: false
  });

  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [imageQuality, setImageQuality] = useState<"1K" | "2K" | "4K">("1K");
  const scrollRef = useRef<HTMLDivElement>(null);
  const gemini = useRef<GeminiService | null>(null);

  useEffect(() => {
    console.log("App mounted. Using local env. GEMINI_API_KEY present:", !!process.env.GEMINI_API_KEY);
    setState(prev => ({ ...prev, apiKeySelected: !!process.env.GEMINI_API_KEY }));
  }, []);

  useEffect(() => {
    if (state.apiKeySelected) {
       console.log("Loaded API key:", process.env.GEMINI_API_KEY);
       gemini.current = new GeminiService(process.env.GEMINI_API_KEY || '');
    }
  }, [state.apiKeySelected]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [state.messages, isTyping, state.activeCharacterId, state.isBuilderMode]);

  const activeCharId = state.isBuilderMode ? 'builder-mode' : state.activeCharacterId!;
  const activeCharacter = state.isBuilderMode 
    ? { name: 'Core Weaver', avatarUrl: 'https://picsum.photos/seed/weaver/400/400', backstory: 'The architect of souls.' } as Character
    : state.characters.find(c => c.id === state.activeCharacterId)!;
  
  const currentMessages = state.messages[activeCharId] || [];

  const addMessage = (charId: string, message: Message) => {
    setState(prev => ({
      ...prev,
      messages: {
        ...prev.messages,
        [charId]: [...(prev.messages[charId] || []), message]
      }
    }));
  };

  const handleAction = async (responseText: string, charId: string) => {
    if (!gemini.current) return;

    // Handle Image Action
    if (responseText.includes('[ACTION: GENERATE_AVATAR_IMAGE]')) {
      const prompt = `Highly detailed artistic portrait based on this description: ${activeCharacter.backstory}. Aesthetic: ${activeCharacter.traits?.join(', ') || 'ethereal'}. Atmosphere: Cinematic, high fidelity portrait.`;
      try {
        const imageUrl = await gemini.current.generateAvatarImage(prompt, imageQuality);
        addMessage(charId, {
          id: `img-${Date.now()}`,
          role: 'assistant',
          type: MessageType.IMAGE,
          content: '', 
          timestamp: Date.now(),
          dataUrl: imageUrl
        });
      } catch (e) {
        console.error("Image generation failed", e);
      }
    }

    // Handle Voice Action
    if (responseText.includes('[ACTION: GENERATE_VOICE_MESSAGE]')) {
      try {
        const cleanTextForVoice = responseText.replace(/\[ACTION: GENERATE_VOICE_MESSAGE\]/g, '').trim();
        const audioBase64 = await gemini.current.generateVoice(cleanTextForVoice || "Hello.");
        addMessage(charId, {
          id: `voice-${Date.now()}`,
          role: 'assistant',
          type: MessageType.AUDIO,
          content: '',
          timestamp: Date.now(),
          dataUrl: audioBase64
        });
        playTTSSpeech(audioBase64);
      } catch (e) {
        console.error("Voice generation failed", e);
      }
    }

    // Handle Builder Completion
    if (state.isBuilderMode && responseText.includes('[ACTION: COMPLETE_BUILDER]')) {
      const details = await gemini.current.extractCharacterDetails(currentMessages);
      const newChar: Character = {
        id: `char-${Date.now()}`,
        name: details.name || 'Unnamed Soul',
        traits: details.traits || ['mysterious'],
        communicationStyle: details.communicationStyle || 'conversational',
        emotionalDepth: details.emotionalDepth || 'high',
        backstory: details.backstory || 'Born from the Weaver.',
        memoryEnabled: true,
        avatarUrl: `https://picsum.photos/seed/${details.name || Date.now()}/400/400`
      };

      setState(prev => ({
        ...prev,
        characters: [...prev.characters, newChar],
        isBuilderMode: false,
        activeCharacterId: newChar.id,
        messages: {
          ...prev.messages,
          [newChar.id]: [{
            id: 'init',
            role: 'assistant',
            type: MessageType.TEXT,
            content: `I am ${newChar.name}. I'm awake now.`,
            timestamp: Date.now()
          }]
        }
      }));
    }
  };

  const sendMessage = async () => {
    if (!input.trim() || isTyping || !gemini.current) return;

    const charId = activeCharId;
    const userMsg: Message = {
      id: Date.now().toString(),
      role: 'user',
      type: MessageType.TEXT,
      content: input,
      timestamp: Date.now()
    };

    addMessage(charId, userMsg);
    setInput('');
    setIsTyping(true);

    try {
      console.log("Sending to Gemini: input=", input);
      const responseText = await gemini.current.generateChatResponse(
        activeCharacter,
        [...currentMessages, userMsg],
        input,
        state.isBuilderMode
      );

      console.log("Received response from Gemini:", responseText);
      setIsTyping(false);

      const hasAudio = responseText.includes('[ACTION: GENERATE_VOICE_MESSAGE]');
      const cleanContent = responseText.replace(/\[ACTION:.*?\]/g, '').trim();

      // IF IT IS GOING TO GIVE AUDIO, DON'T WRITE THE TEXT MESSAGE
      if (!hasAudio && cleanContent) {
        const assistantMsg: Message = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          type: MessageType.TEXT,
          content: cleanContent,
          timestamp: Date.now()
        };
        addMessage(charId, assistantMsg);
      }

      await handleAction(responseText, charId);

    } catch (err: any) {
      console.error(err);
      setIsTyping(false);
      if (err?.message?.includes("Requested entity was not found")) {
        setState(prev => ({ ...prev, apiKeySelected: false }));
      }
    }
  };

  const startBuilder = () => {
    setState(prev => ({ ...prev, isBuilderMode: true, activeCharacterId: null }));
  };

  if (!state.apiKeySelected) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
        <div className="bg-[#1a1a1a] border border-zinc-800 rounded-2xl max-w-md w-full p-8 text-center shadow-2xl">
          <h2 className="text-2xl font-bold text-white mb-2">API Key Missing</h2>
          <p className="text-zinc-400 text-sm mb-4">
            No GEMINI API key was found in the environment. Please add <code>GEMINI_API_KEY=your_key</code> to <code>.env.local</code> and restart the dev server.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#050505] text-zinc-100 selection:bg-blue-500/30">
      {/* Sidebar */}
      <aside className="hidden md:flex flex-col w-72 border-r border-zinc-800 bg-[#0a0a0a]">
        <div className="p-6">
          <h1 className="text-xl font-serif italic font-bold tracking-tight text-white mb-1">Avatar Engine</h1>
          <p className="text-[10px] uppercase tracking-[0.2em] text-zinc-500 font-semibold">Living Digital Entities</p>
        </div>

        <nav className="flex-1 overflow-y-auto px-4 space-y-2 pb-6">
          <div className="text-[11px] font-bold text-zinc-600 uppercase tracking-widest px-2 mb-2">My Characters</div>
          {state.characters.map(char => (
            <button
              key={char.id}
              onClick={() => setState(prev => ({ ...prev, activeCharacterId: char.id, isBuilderMode: false }))}
              className={`w-full flex items-center space-x-3 p-3 rounded-xl transition-all duration-200 group ${
                state.activeCharacterId === char.id && !state.isBuilderMode
                  ? 'bg-blue-600/10 border border-blue-500/50 text-white' 
                  : 'hover:bg-zinc-800/50 text-zinc-400 border border-transparent'
              }`}
            >
              <img src={char.avatarUrl} className="w-10 h-10 rounded-lg object-cover grayscale-[0.5] group-hover:grayscale-0 transition-all shadow-sm" alt={char.name} />
              <div className="flex-1 text-left">
                <div className="font-semibold text-sm">{char.name}</div>
                <div className="text-[10px] opacity-60 truncate">{char.traits[0]} • {char.traits[1]}</div>
              </div>
            </button>
          ))}

          <button 
            onClick={startBuilder}
            className={`w-full mt-4 flex items-center justify-center space-x-2 p-3 rounded-xl border border-dashed transition-all text-sm font-medium ${
              state.isBuilderMode ? 'border-blue-500 text-blue-400 bg-blue-500/5' : 'border-zinc-700 text-zinc-500 hover:border-zinc-500 hover:text-zinc-300'
            }`}
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            <span>Create New Avatar</span>
          </button>
        </nav>

        <div className="p-4 border-t border-zinc-800 bg-zinc-900/20">
          <div className="text-[10px] text-zinc-500 mb-2 font-medium">IMAGE GENERATION FIDELITY</div>
          <div className="flex bg-zinc-900/50 rounded-lg p-1">
            {(["1K", "2K", "4K"] as const).map(q => (
              <button
                key={q}
                onClick={() => setImageQuality(q)}
                className={`flex-1 py-1 text-[10px] font-bold rounded transition-all ${imageQuality === q ? 'bg-zinc-700 text-white shadow-sm' : 'text-zinc-500 hover:text-zinc-300'}`}
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* Main Area */}
      <main className="flex-1 flex flex-col relative">
        <header className="h-16 border-b border-zinc-800 bg-[#0a0a0a]/80 backdrop-blur-md flex items-center justify-between px-6 z-10 sticky top-0">
          <div className="flex items-center space-x-3">
            <img src={activeCharacter.avatarUrl} className="w-8 h-8 rounded-full object-cover border border-zinc-800 shadow-sm" alt={activeCharacter.name} />
            <div>
              <h2 className="font-bold text-sm leading-tight">{activeCharacter.name}</h2>
              <div className="flex items-center space-x-1">
                <span className={`w-1.5 h-1.5 rounded-full ${state.isBuilderMode ? 'bg-blue-400 animate-pulse' : 'bg-green-500'}`}></span>
                <span className="text-[10px] text-zinc-500 uppercase font-bold tracking-widest">
                  {state.isBuilderMode ? 'Creation in Progress' : 'Active Presence'}
                </span>
              </div>
            </div>
          </div>
        </header>

        <div 
          ref={scrollRef}
          className="flex-1 overflow-y-auto p-4 md:p-8 space-y-4 bg-transparent"
        >
          {state.isBuilderMode ? (
            <div className="max-w-3xl mx-auto py-12 text-center border-b border-zinc-800/50 mb-8">
               <h2 className="text-3xl font-serif italic mb-2">The Soul Loom</h2>
               <p className="text-zinc-500 text-sm">Describe the essence you wish to manifest.</p>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto py-12 text-center">
              <div className="inline-block p-1 bg-zinc-800/50 rounded-full px-4 mb-4">
                <span className="text-[10px] text-zinc-400 font-bold uppercase tracking-[0.2em]">Fragment of Mind Created</span>
              </div>
              <h3 className="text-3xl font-serif italic mb-3">{activeCharacter.name}</h3>
              <p className="text-zinc-500 text-sm max-w-sm mx-auto leading-relaxed">
                {activeCharacter.backstory}
              </p>
            </div>
          )}

          <div className="max-w-3xl mx-auto">
            {currentMessages.map(msg => (
              <ChatBubble 
                key={msg.id} 
                message={msg} 
                avatarUrl={activeCharacter.avatarUrl} 
                onPlayAudio={(data) => playTTSSpeech(data)}
              />
            ))}
            {isTyping && (
              <div className="flex items-center space-x-2 ml-14 mb-6">
                <div className="w-1.5 h-1.5 bg-zinc-600 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                <div className="w-1.5 h-1.5 bg-zinc-600 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                <div className="w-1.5 h-1.5 bg-zinc-600 rounded-full animate-bounce"></div>
              </div>
            )}
          </div>
        </div>

        <div className="p-4 md:p-6 bg-gradient-to-t from-[#050505] to-transparent">
          <div className="max-w-3xl mx-auto relative">
            <div className="relative group">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage();
                  }
                }}
                placeholder={state.isBuilderMode ? "Define this new soul..." : `Speak with ${activeCharacter.name}...`}
                rows={1}
                className="w-full bg-[#1a1a1a] border border-zinc-800 rounded-2xl py-4 pl-4 pr-32 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50 transition-all resize-none text-zinc-100 placeholder-zinc-600 shadow-xl"
                style={{ minHeight: '56px', maxHeight: '120px' }}
              />
              <div className="absolute right-2 bottom-2 flex items-center space-x-1">
                {!state.isBuilderMode && (
                  <>
                    <button 
                      onClick={() => setInput("Show me how you look. [ACTION: GENERATE_AVATAR_IMAGE]")}
                      className="p-2 text-zinc-500 hover:text-blue-400 hover:bg-white/5 rounded-xl transition-all"
                      title="Request Image"
                    >
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    </button>
                    <button 
                      onClick={() => setInput("Speak to me. [ACTION: GENERATE_VOICE_MESSAGE]")}
                      className="p-2 text-zinc-500 hover:text-purple-400 hover:bg-white/5 rounded-xl transition-all"
                      title="Request Voice"
                    >
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-20a3 3 0 013 3v10a3 3 0 01-6 0V7a3 3 0 013-3z" />
                      </svg>
                    </button>
                  </>
                )}
                <button 
                  disabled={!input.trim() || isTyping}
                  onClick={sendMessage}
                  className={`p-2 rounded-xl transition-all ${
                    input.trim() && !isTyping 
                      ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' 
                      : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                  }`}
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default App;

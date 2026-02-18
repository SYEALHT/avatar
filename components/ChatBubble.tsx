
import React from 'react';
import { Message, MessageType } from '../types';

interface ChatBubbleProps {
  message: Message;
  avatarUrl?: string;
  onPlayAudio?: (dataUrl: string) => void;
}

const ChatBubble: React.FC<ChatBubbleProps> = ({ message, avatarUrl, onPlayAudio }) => {
  const isUser = message.role === 'user';

  return (
    <div className={`flex w-full mb-6 ${isUser ? 'justify-end' : 'justify-start animate-in fade-in slide-in-from-bottom-2 duration-500'}`}>
      <div className={`flex max-w-[85%] md:max-w-[70%] ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
        {!isUser && (
          <div className="flex-shrink-0 mr-3">
            <img 
              src={avatarUrl || 'https://picsum.photos/40/40'} 
              className="w-10 h-10 rounded-full object-cover border border-zinc-800"
              alt="Avatar"
            />
          </div>
        )}

        <div className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
          <div className={`rounded-2xl px-4 py-3 ${
            isUser 
              ? 'bg-blue-600 text-white rounded-tr-none' 
              : 'bg-[#1e1e1e] text-zinc-100 rounded-tl-none border border-zinc-800'
          }`}>
            {message.type === MessageType.TEXT && (
              <p className="text-[15px] leading-relaxed whitespace-pre-wrap">{message.content}</p>
            )}

            {message.type === MessageType.IMAGE && (
              <div className="space-y-2">
                <img src={message.dataUrl} alt="Generated" className="rounded-lg w-full h-auto max-h-96 object-cover" />
                {message.content && <p className="text-sm italic opacity-80">{message.content}</p>}
              </div>
            )}

            {message.type === MessageType.AUDIO && (
              <div className="flex items-center space-x-3 py-1">
                <button 
                  onClick={() => onPlayAudio?.(message.dataUrl!)}
                  className="w-10 h-10 bg-white/10 rounded-full flex items-center justify-center hover:bg-white/20 transition-colors"
                >
                  <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                </button>
                <div className="flex-1">
                  <div className="h-1 bg-white/20 rounded-full w-32 relative">
                    <div className="absolute top-0 left-0 h-1 bg-white rounded-full w-1/3"></div>
                  </div>
                  <p className="text-[10px] mt-1 uppercase tracking-widest opacity-60">Voice Message</p>
                </div>
              </div>
            )}
          </div>
          
          <span className="text-[10px] text-zinc-600 mt-1 uppercase tracking-tighter">
            {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
      </div>
    </div>
  );
};

export default ChatBubble;


export enum MessageType {
  TEXT = 'text',
  IMAGE = 'image',
  AUDIO = 'audio',
  SYSTEM = 'system'
}

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  type: MessageType;
  content: string;
  timestamp: number;
  dataUrl?: string; // For images or audio blobs
}

export interface Character {
  id: string;
  name: string;
  traits: string[];
  communicationStyle: string;
  emotionalDepth: string;
  backstory: string;
  memoryEnabled: boolean;
  avatarUrl?: string;
  isBuilder?: boolean; // Special flag for the builder entity
}

export interface AppState {
  characters: Character[];
  activeCharacterId: string | null;
  messages: Record<string, Message[]>; // characterId -> messages
  isBuilderMode: boolean;
  apiKeySelected: boolean;
}

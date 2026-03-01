import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Language } from '../lib/i18n';

export type LearningMode = 'knowledge_map' | 'file_dive';
export type LearningStyle = 'nerd' | 'kid';
export type View = 'home' | 'chat' | 'profile';

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  hasMastery?: boolean;
}

export interface MasteredTopic {
  id: string;
  title: string;
  mode: LearningMode;
  masteredAt: number;
  conceptCount: number;
}

export interface Session {
  id: string;
  mode: LearningMode;
  learningStyle: LearningStyle;
  topic?: string;
  documentText?: string;
  documentName?: string;
  messages: Message[];
  masteryUnlocked: boolean;
  conceptsCompleted: number;
  startedAt: number;
}

interface StoreState {
  // UI
  language: Language;
  currentView: View;
  sidebarOpen: boolean;
  notesOpen: boolean;

  // Session
  currentSession: Session | null;

  // Profile/Progress
  masteredTopics: MasteredTopic[];
  totalConceptsLearned: number;

  // Notes (per-topic, persisted)
  notes: Record<string, string>;

  // Actions
  setLanguage: (lang: Language) => void;
  setView: (view: View) => void;
  toggleSidebar: () => void;
  toggleNotes: () => void;

  startSession: (opts: {
    mode: LearningMode;
    learningStyle: LearningStyle;
    topic?: string;
    documentText?: string;
    documentName?: string;
  }) => void;
  endSession: () => void;
  addMessage: (message: Omit<Message, 'id' | 'timestamp'>) => void;
  unlockMastery: () => void;
  incrementConcepts: () => void;

  setNote: (sessionId: string, content: string) => void;
  getNote: (sessionId: string) => string;

  addMasteredTopic: (topic: Omit<MasteredTopic, 'id' | 'masteredAt'>) => void;
  clearSession: () => void;

  getProgressPercent: () => number;
}

function generateId(): string {
  return Math.random().toString(36).substring(2, 11);
}

export const useStore = create<StoreState>()(
  persist(
    (set, get) => ({
      // Initial state
      language: 'en',
      currentView: 'home',
      sidebarOpen: true,
      notesOpen: false,
      currentSession: null,
      masteredTopics: [],
      totalConceptsLearned: 0,
      notes: {},

      // Actions
      setLanguage: (lang) => set({ language: lang }),
      setView: (view) => set({ currentView: view }),
      toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
      toggleNotes: () => set((s) => ({ notesOpen: !s.notesOpen })),

      startSession: (opts) => {
        const session: Session = {
          id: generateId(),
          mode: opts.mode,
          learningStyle: opts.learningStyle,
          topic: opts.topic,
          documentText: opts.documentText,
          documentName: opts.documentName,
          messages: [],
          masteryUnlocked: false,
          conceptsCompleted: 0,
          startedAt: Date.now(),
        };
        set({ currentSession: session, currentView: 'chat' });
      },

      endSession: () => {
        const { currentSession } = get();
        if (currentSession && currentSession.conceptsCompleted > 0) {
          const topic: MasteredTopic = {
            id: generateId(),
            title: currentSession.topic || currentSession.documentName || 'Untitled Session',
            mode: currentSession.mode,
            masteredAt: Date.now(),
            conceptCount: currentSession.conceptsCompleted,
          };
          set((s) => ({
            masteredTopics: [topic, ...s.masteredTopics],
            totalConceptsLearned: s.totalConceptsLearned + currentSession.conceptsCompleted,
          }));
        }
        set({ currentSession: null, currentView: 'home' });
      },

      clearSession: () => {
        set((s) => ({
          currentSession: s.currentSession
            ? { ...s.currentSession, messages: [], masteryUnlocked: false }
            : null,
        }));
      },

      addMessage: (message) => {
        const hasMastery = message.content.includes('[MASTERY_ACHIEVED]');
        const cleanContent = message.content.replace('[MASTERY_ACHIEVED]', '').trim();
        const msg: Message = {
          ...message,
          content: cleanContent,
          id: generateId(),
          timestamp: Date.now(),
          hasMastery,
        };

        set((s) => {
          if (!s.currentSession) return s;
          const updatedSession = {
            ...s.currentSession,
            messages: [...s.currentSession.messages, msg],
            masteryUnlocked: hasMastery ? true : s.currentSession.masteryUnlocked,
          };
          return { currentSession: updatedSession };
        });
      },

      unlockMastery: () => {
        set((s) => {
          if (!s.currentSession) return s;
          return { currentSession: { ...s.currentSession, masteryUnlocked: true } };
        });
      },

      incrementConcepts: () => {
        set((s) => {
          if (!s.currentSession) return s;
          const conceptsCompleted = s.currentSession.conceptsCompleted + 1;
          return {
            currentSession: { ...s.currentSession, conceptsCompleted, masteryUnlocked: false },
            totalConceptsLearned: s.totalConceptsLearned + 1,
          };
        });
      },

      setNote: (sessionId, content) => {
        set((s) => ({ notes: { ...s.notes, [sessionId]: content } }));
      },

      getNote: (sessionId) => {
        return get().notes[sessionId] || '';
      },

      addMasteredTopic: (topic) => {
        const full: MasteredTopic = { ...topic, id: generateId(), masteredAt: Date.now() };
        set((s) => ({ masteredTopics: [full, ...s.masteredTopics] }));
      },

      getProgressPercent: () => {
        const { masteredTopics, totalConceptsLearned } = get();
        if (masteredTopics.length === 0) return 0;
        // Score based on topics × concepts, capped at 100
        const raw = Math.min((masteredTopics.length * 10 + totalConceptsLearned * 2), 100);
        return Math.round(raw);
      },
    }),
    {
      name: 'atlas-store',
      partialize: (state) => ({
        language: state.language,
        masteredTopics: state.masteredTopics,
        totalConceptsLearned: state.totalConceptsLearned,
        notes: state.notes,
      }),
    }
  )
);
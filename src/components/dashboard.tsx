import React, { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Send,
  ChevronRight,
  Lock,
  BookOpen,
  Brain,
  User,
  Home,
  FileText,
  Map,
  StickyNote,
  X,
  Menu,
  Sparkles,
  Baby,
  RotateCcw,
  Globe,
  CheckCircle2,
  Circle,
} from "lucide-react";
import { useStore } from "../lib/useStore";
import { t, Language } from "../lib/i18n";
import { FileUploader } from "./FileUploader";

// ─── Circular Progress ────────────────────────────────────────────────────────
const CircularProgress: React.FC<{ percent: number; size?: number }> = ({
  percent,
  size = 120,
}) => {
  const radius = (size - 16) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percent / 100) * circumference;

  return (
    <div
      className="relative flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="#292524"
          strokeWidth="8"
          fill="none"
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="url(#progressGrad)"
          strokeWidth="8"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset }}
          transition={{ duration: 1.5, ease: "easeInOut" }}
        />
        <defs>
          <linearGradient id="progressGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#10b981" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className="text-2xl font-bold text-stone-100 font-mono">
          {percent}%
        </span>
        <span className="text-xs text-stone-400">mastery</span>
      </div>
    </div>
  );
};

// ─── Message Bubble ───────────────────────────────────────────────────────────
const MessageBubble: React.FC<{
  role: string;
  content: string;
  hasMastery?: boolean;
}> = ({ role, content, hasMastery }) => {
  const isUser = role === "user";
  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.3 }}
      className={`flex ${isUser ? "justify-end" : "justify-start"} mb-4`}
    >
      {!isUser && (
        <div className="w-7 h-7 rounded-full bg-amber-500/20 border border-amber-500/40 flex items-center justify-center mr-2 mt-1 flex-shrink-0">
          <Sparkles size={12} className="text-amber-400" />
        </div>
      )}
      <div className={`max-w-[78%] ${isUser ? "order-first" : ""}`}>
        <div
          className={`px-4 py-3 rounded-2xl text-sm leading-relaxed ${
            isUser
              ? "bg-amber-500 text-stone-900 font-medium rounded-br-md"
              : "bg-stone-800 text-stone-200 border border-stone-700 rounded-bl-md"
          }`}
          style={{ whiteSpace: "pre-wrap" }}
        >
          {content}
        </div>
        {hasMastery && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.5 }}
            className="mt-2 flex items-center gap-2 text-xs text-emerald-400 font-mono"
          >
            <CheckCircle2 size={14} />
            <span>Concept mastered!</span>
          </motion.div>
        )}
      </div>
    </motion.div>
  );
};

// ─── Main Dashboard ───────────────────────────────────────────────────────────
export const Dashboard: React.FC = () => {
  const {
    language,
    setLanguage,
    currentView,
    setView,
    currentSession,
    startSession,
    endSession,
    clearSession,
    addMessage,
    incrementConcepts,
    notesOpen,
    toggleNotes,
    masteredTopics,
    totalConceptsLearned,
    getProgressPercent,
    setNote,
    getNote,
  } = useStore();

  // Home setup state
  const [setupMode, setSetupMode] = useState<"knowledge_map" | "file_dive">(
    "knowledge_map",
  );
  const [setupStyle, setSetupStyle] = useState<"nerd" | "kid">("nerd");
  const [topicInput, setTopicInput] = useState("");
  const [docText, setDocText] = useState("");
  const [docName, setDocName] = useState("");

  // Chat state
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Notes
  const noteContent = currentSession ? getNote(currentSession.id) : "";

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [currentSession?.messages]);

  const handleStartSession = useCallback(async () => {
    if (setupMode === "knowledge_map" && !topicInput.trim()) return;
    if (setupMode === "file_dive" && !docText) return;

    startSession({
      mode: setupMode,
      learningStyle: setupStyle,
      topic: setupMode === "knowledge_map" ? topicInput.trim() : undefined,
      documentText: setupMode === "file_dive" ? docText : undefined,
      documentName: setupMode === "file_dive" ? docName : undefined,
    });

    // Auto-send opening message
    setTimeout(async () => {
      const greeting =
        setupMode === "knowledge_map"
          ? `Let's explore: ${topicInput.trim()}`
          : `I've uploaded a document called "${docName}". Please start our Socratic session.`;

      await sendMessage(greeting, {
        mode: setupMode,
        learningStyle: setupStyle,
        topic: setupMode === "knowledge_map" ? topicInput.trim() : undefined,
        documentText: setupMode === "file_dive" ? docText : undefined,
      });
    }, 100);
  }, [setupMode, setupStyle, topicInput, docText, docName]);

  const sendMessage = async (
    text: string,
    overrides?: {
      mode?: string;
      learningStyle?: string;
      topic?: string;
      documentText?: string;
    },
  ) => {
    if (!text.trim()) return;

    const session = useStore.getState().currentSession;

    addMessage({ role: "user", content: text });
    setInputValue("");
    setIsLoading(true);

    try {
      const msgs = [
        ...(session?.messages || []).map((m) => ({
          role: m.role,
          content: m.content,
        })),
        { role: "user", content: text },
      ];

      const body = {
        messages: msgs,
        mode: overrides?.mode || session?.mode || "knowledge_map",
        learningStyle:
          overrides?.learningStyle || session?.learningStyle || "nerd",
        language,
        topic: overrides?.topic || session?.topic,
        documentText: overrides?.documentText || session?.documentText,
      };

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `API error: ${response.status}`);
      }

      const data = await response.json();
      if (data.error) throw new Error(data.error);

      addMessage({ role: "assistant", content: data.content });
    } catch (err: any) {
      addMessage({
        role: "assistant",
        content: t(language, "errorGeneral"),
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSend = () => {
    if (inputValue.trim() && !isLoading) {
      sendMessage(inputValue);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleNextConcept = () => {
    incrementConcepts();
    const session = useStore.getState().currentSession;
    sendMessage("Please continue to the next concept in our learning roadmap.");
  };

  const masteryUnlocked = currentSession?.masteryUnlocked ?? false;
  const progressPercent = getProgressPercent();

  // ── Language Toggle ─────────────────────────────────────────────────────────
  const langs: Language[] = ["en", "uz", "ru"];
  const langLabels: Record<Language, string> = { en: "EN", uz: "UZ", ru: "RU" };

  return (
    <div className="flex h-screen bg-stone-950 text-stone-100 overflow-hidden font-['DM_Mono',_monospace]">
      {/* ── Sidebar ─────────────────────────────────────────────────────────── */}
      <motion.aside
        initial={{ width: 240 }}
        className="flex flex-col bg-stone-900 border-r border-stone-800 flex-shrink-0"
        style={{ width: 240 }}
      >
        {/* Logo */}
        <div className="p-5 border-b border-stone-800">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-amber-500 flex items-center justify-center">
              <Map size={16} className="text-stone-900" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-stone-100 leading-tight">
                Atlas
              </h1>
              <p className="text-[10px] text-stone-500">of Understanding</p>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 p-3 space-y-1">
          {[
            { icon: Home, label: t(language, "home"), view: "home" as const },
            {
              icon: BookOpen,
              label: t(language, "dashboard"),
              view: "chat" as const,
              disabled: !currentSession,
            },
            {
              icon: User,
              label: t(language, "profile"),
              view: "profile" as const,
            },
          ].map(({ icon: Icon, label, view, disabled }) => (
            <button
              key={view}
              disabled={disabled}
              onClick={() => setView(view)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all ${
                currentView === view
                  ? "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                  : disabled
                    ? "text-stone-700 cursor-not-allowed"
                    : "text-stone-400 hover:bg-stone-800 hover:text-stone-200"
              }`}
            >
              <Icon size={16} />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        {/* Language toggle */}
        <div className="p-4 border-t border-stone-800">
          <p className="text-[10px] text-stone-600 uppercase tracking-widest mb-2">
            {t(language, "language")}
          </p>
          <div className="flex gap-1">
            {langs.map((l) => (
              <button
                key={l}
                onClick={() => setLanguage(l)}
                className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  language === l
                    ? "bg-amber-500 text-stone-900"
                    : "bg-stone-800 text-stone-400 hover:bg-stone-700"
                }`}
              >
                {langLabels[l]}
              </button>
            ))}
          </div>
        </div>
      </motion.aside>

      {/* ── Main Content ─────────────────────────────────────────────────────── */}
      <div className="flex-1 flex overflow-hidden">
        <AnimatePresence mode="wait">
          {/* ── HOME VIEW ──────────────────────────────────────────────────── */}
          {currentView === "home" && (
            <motion.div
              key="home"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="flex-1 overflow-y-auto p-8"
            >
              <div className="max-w-2xl mx-auto space-y-8">
                {/* Header */}
                <div>
                  <h2 className="text-3xl font-bold text-stone-100 tracking-tight">
                    {t(language, "tagline")}
                  </h2>
                  <p className="text-stone-500 mt-1 text-sm">
                    {t(language, "startLearning")}
                  </p>
                </div>

                {/* Mode Selection */}
                <div className="grid grid-cols-2 gap-4">
                  {[
                    {
                      mode: "knowledge_map" as const,
                      icon: Map,
                      label: t(language, "modeKnowledgeMap"),
                      desc: t(language, "modeKnowledgeMapDesc"),
                    },
                    {
                      mode: "file_dive" as const,
                      icon: FileText,
                      label: t(language, "modeFileDive"),
                      desc: t(language, "modeFileDiveDesc"),
                    },
                  ].map(({ mode, icon: Icon, label, desc }) => (
                    <motion.button
                      key={mode}
                      onClick={() => setSetupMode(mode)}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      className={`p-5 rounded-2xl border text-left transition-all ${
                        setupMode === mode
                          ? "border-amber-500/60 bg-amber-500/10"
                          : "border-stone-700 bg-stone-900 hover:border-stone-600"
                      }`}
                    >
                      <Icon
                        size={22}
                        className={
                          setupMode === mode
                            ? "text-amber-400"
                            : "text-stone-500"
                        }
                      />
                      <h3 className="mt-3 font-bold text-stone-200 text-sm">
                        {label}
                      </h3>
                      <p className="text-stone-500 text-xs mt-1">{desc}</p>
                    </motion.button>
                  ))}
                </div>

                {/* Style Selection */}
                <div>
                  <p className="text-xs text-stone-500 uppercase tracking-widest mb-3">
                    Learning Style
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      {
                        style: "nerd" as const,
                        icon: Brain,
                        label: t(language, "nerdMode"),
                        desc: t(language, "nerdModeDesc"),
                      },
                      {
                        style: "kid" as const,
                        icon: Baby,
                        label: t(language, "kidMode"),
                        desc: t(language, "kidModeDesc"),
                      },
                    ].map(({ style, icon: Icon, label, desc }) => (
                      <motion.button
                        key={style}
                        onClick={() => setSetupStyle(style)}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        className={`p-4 rounded-xl border text-left transition-all ${
                          setupStyle === style
                            ? "border-emerald-500/60 bg-emerald-500/10"
                            : "border-stone-700 bg-stone-900 hover:border-stone-600"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <Icon
                            size={16}
                            className={
                              setupStyle === style
                                ? "text-emerald-400"
                                : "text-stone-500"
                            }
                          />
                          <span className="text-sm font-semibold text-stone-200">
                            {label}
                          </span>
                        </div>
                        <p className="text-stone-500 text-xs mt-1">{desc}</p>
                      </motion.button>
                    ))}
                  </div>
                </div>

                {/* Topic / File Input */}
                <AnimatePresence mode="wait">
                  {setupMode === "knowledge_map" ? (
                    <motion.div
                      key="topic"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                    >
                      <input
                        value={topicInput}
                        onChange={(e) => setTopicInput(e.target.value)}
                        onKeyDown={(e) =>
                          e.key === "Enter" && handleStartSession()
                        }
                        placeholder={t(language, "enterTopic")}
                        className="w-full px-4 py-3.5 bg-stone-900 border border-stone-700 rounded-xl text-stone-200 placeholder-stone-600 text-sm focus:outline-none focus:border-amber-500/50 transition-colors"
                      />
                    </motion.div>
                  ) : (
                    <motion.div
                      key="file"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                    >
                      <FileUploader
                        onFileProcessed={(text, name) => {
                          setDocText(text);
                          setDocName(name);
                        }}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Start Button */}
                <motion.button
                  onClick={handleStartSession}
                  disabled={
                    (setupMode === "knowledge_map" && !topicInput.trim()) ||
                    (setupMode === "file_dive" && !docText)
                  }
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="w-full py-4 rounded-xl bg-amber-500 text-stone-900 font-bold text-sm tracking-wide disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-all"
                >
                  <Sparkles size={16} />
                  {t(language, "startSession")}
                </motion.button>
              </div>
            </motion.div>
          )}

          {/* ── CHAT VIEW ──────────────────────────────────────────────────── */}
          {currentView === "chat" && currentSession && (
            <motion.div
              key="chat"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex-1 flex overflow-hidden"
            >
              {/* Chat Panel */}
              <div className="flex-1 flex flex-col overflow-hidden">
                {/* Chat header */}
                <div className="flex items-center justify-between px-5 py-3.5 border-b border-stone-800 bg-stone-900/60 backdrop-blur">
                  <div className="flex items-center gap-3">
                    <div
                      className={`px-2 py-0.5 rounded-md text-xs font-bold ${
                        currentSession.mode === "knowledge_map"
                          ? "bg-amber-500/20 text-amber-400"
                          : "bg-blue-500/20 text-blue-400"
                      }`}
                    >
                      {currentSession.mode === "knowledge_map"
                        ? "📍 Map"
                        : "📄 Dive"}
                    </div>
                    <span className="text-stone-300 text-sm font-medium truncate max-w-48">
                      {currentSession.topic || currentSession.documentName}
                    </span>
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full ${
                        currentSession.learningStyle === "nerd"
                          ? "bg-purple-500/20 text-purple-400"
                          : "bg-pink-500/20 text-pink-400"
                      }`}
                    >
                      {currentSession.learningStyle === "nerd"
                        ? "🧠 Nerd"
                        : "🧒 Kid"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-stone-500">
                      {currentSession.conceptsCompleted}{" "}
                      {t(language, "conceptsCompleted")}
                    </span>
                    <button
                      onClick={toggleNotes}
                      className={`p-2 rounded-lg transition-colors ${notesOpen ? "bg-amber-500/20 text-amber-400" : "text-stone-500 hover:text-stone-300 hover:bg-stone-800"}`}
                    >
                      <StickyNote size={16} />
                    </button>
                    <button
                      onClick={clearSession}
                      className="p-2 rounded-lg text-stone-500 hover:text-stone-300 hover:bg-stone-800 transition-colors"
                    >
                      <RotateCcw size={15} />
                    </button>
                    <button
                      onClick={endSession}
                      className="p-2 rounded-lg text-stone-500 hover:text-red-400 hover:bg-stone-800 transition-colors"
                    >
                      <X size={16} />
                    </button>
                  </div>
                </div>

                {/* Messages */}
                <div className="flex-1 overflow-y-auto px-5 py-4">
                  <AnimatePresence>
                    {currentSession.messages.map((msg) => (
                      <MessageBubble
                        key={msg.id}
                        role={msg.role}
                        content={msg.content}
                        hasMastery={msg.hasMastery}
                      />
                    ))}
                  </AnimatePresence>

                  {isLoading && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="flex items-center gap-2 text-stone-500 text-sm mb-4"
                    >
                      <div className="w-6 h-6 rounded-full bg-amber-500/20 border border-amber-500/30 flex items-center justify-center">
                        <Sparkles size={10} className="text-amber-400" />
                      </div>
                      <div className="flex gap-1">
                        {[0, 0.2, 0.4].map((delay, i) => (
                          <motion.div
                            key={i}
                            animate={{ y: [0, -4, 0] }}
                            transition={{
                              duration: 0.6,
                              repeat: Infinity,
                              delay,
                            }}
                            className="w-1.5 h-1.5 rounded-full bg-stone-500"
                          />
                        ))}
                      </div>
                    </motion.div>
                  )}
                  <div ref={chatEndRef} />
                </div>

                {/* Mastery Gate — Next button */}
                <AnimatePresence>
                  {masteryUnlocked && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 10 }}
                      className="px-5 pb-2"
                    >
                      <div className="flex items-center gap-3 p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl">
                        <CheckCircle2
                          size={18}
                          className="text-emerald-400 flex-shrink-0"
                        />
                        <p className="text-emerald-400 text-xs flex-1">
                          {t(language, "masteryAchieved")}
                        </p>
                        <motion.button
                          onClick={handleNextConcept}
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500 text-stone-900 rounded-lg text-xs font-bold"
                        >
                          {t(language, "nextConcept")}
                          <ChevronRight size={13} />
                        </motion.button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Input */}
                <div className="px-5 pb-5 pt-2">
                  <div className="flex gap-2 items-end">
                    <textarea
                      ref={textareaRef}
                      value={inputValue}
                      onChange={(e) => setInputValue(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder={t(language, "askQuestion")}
                      rows={1}
                      className="flex-1 px-4 py-3 bg-stone-800 border border-stone-700 rounded-xl text-stone-200 placeholder-stone-600 text-sm resize-none focus:outline-none focus:border-amber-500/50 transition-colors"
                      style={{ maxHeight: 120 }}
                    />
                    <motion.button
                      onClick={handleSend}
                      disabled={isLoading || !inputValue.trim()}
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      className="p-3 bg-amber-500 text-stone-900 rounded-xl disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                    >
                      <Send size={16} />
                    </motion.button>
                  </div>
                </div>
              </div>

              {/* Notes Panel */}
              <AnimatePresence>
                {notesOpen && (
                  <motion.div
                    initial={{ width: 0, opacity: 0 }}
                    animate={{ width: 280, opacity: 1 }}
                    exit={{ width: 0, opacity: 0 }}
                    transition={{ duration: 0.3 }}
                    className="border-l border-stone-800 bg-stone-900/80 flex flex-col overflow-hidden"
                  >
                    <div className="flex items-center justify-between px-4 py-3.5 border-b border-stone-800">
                      <div className="flex items-center gap-2">
                        <StickyNote size={14} className="text-amber-400" />
                        <span className="text-sm font-semibold text-stone-300">
                          {t(language, "notes")}
                        </span>
                      </div>
                      <button
                        onClick={toggleNotes}
                        className="text-stone-600 hover:text-stone-400"
                      >
                        <X size={14} />
                      </button>
                    </div>
                    <textarea
                      value={noteContent}
                      onChange={(e) =>
                        setNote(currentSession.id, e.target.value)
                      }
                      placeholder={t(language, "notesPlaceholder")}
                      className="flex-1 p-4 bg-transparent text-stone-300 placeholder-stone-700 text-sm resize-none focus:outline-none leading-relaxed"
                    />
                    <div className="px-4 py-2 border-t border-stone-800">
                      <p className="text-[10px] text-stone-700 font-mono">
                        Auto-saved to localStorage
                      </p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}

          {/* ── PROFILE VIEW ───────────────────────────────────────────────── */}
          {currentView === "profile" && (
            <motion.div
              key="profile"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="flex-1 overflow-y-auto p-8"
            >
              <div className="max-w-2xl mx-auto space-y-8">
                <h2 className="text-2xl font-bold text-stone-100">
                  {t(language, "profile")}
                </h2>

                {/* Progress card */}
                <div className="p-6 bg-stone-900 border border-stone-800 rounded-2xl">
                  <div className="flex items-center gap-8">
                    <CircularProgress percent={progressPercent} />
                    <div className="space-y-3">
                      <div>
                        <p className="text-xs text-stone-500 uppercase tracking-widest">
                          {t(language, "overallProgress")}
                        </p>
                        <p className="text-3xl font-bold text-stone-100 font-mono">
                          {progressPercent}%
                        </p>
                      </div>
                      <div className="flex gap-6">
                        <div>
                          <p className="text-xl font-bold text-amber-400 font-mono">
                            {masteredTopics.length}
                          </p>
                          <p className="text-xs text-stone-500">topics</p>
                        </div>
                        <div>
                          <p className="text-xl font-bold text-emerald-400 font-mono">
                            {totalConceptsLearned}
                          </p>
                          <p className="text-xs text-stone-500">concepts</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Mastered topics */}
                <div>
                  <p className="text-xs text-stone-500 uppercase tracking-widest mb-4">
                    {t(language, "masteredTopics")}
                  </p>
                  {masteredTopics.length === 0 ? (
                    <div className="text-center py-12 text-stone-600">
                      <Circle size={40} className="mx-auto mb-3 opacity-30" />
                      <p className="text-sm">{t(language, "noTopicsYet")}</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {masteredTopics.map((topic, i) => (
                        <motion.div
                          key={topic.id}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: i * 0.05 }}
                          className="flex items-center gap-4 p-4 bg-stone-900 border border-stone-800 rounded-xl"
                        >
                          <div
                            className={`p-2 rounded-lg ${topic.mode === "knowledge_map" ? "bg-amber-500/15" : "bg-blue-500/15"}`}
                          >
                            {topic.mode === "knowledge_map" ? (
                              <Map size={16} className="text-amber-400" />
                            ) : (
                              <FileText size={16} className="text-blue-400" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-stone-200 font-medium text-sm truncate">
                              {topic.title}
                            </p>
                            <p className="text-stone-600 text-xs mt-0.5">
                              {topic.conceptCount} concepts ·{" "}
                              {new Date(topic.masteredAt).toLocaleDateString()}
                            </p>
                          </div>
                          <CheckCircle2
                            size={16}
                            className="text-emerald-400 flex-shrink-0"
                          />
                        </motion.div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

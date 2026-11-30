"use client";

import confetti from "canvas-confetti";
import { motion, useMotionValue, useTransform } from "framer-motion";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { useToast } from "@/components/ui/toast-system";
import { useAudio } from "@/hooks/use-audio";
import { useGameProgress } from "@/hooks/use-game-progress";
import { 
  checkTabooGuess, 
  getAvailableCategories,
  getRandomDescription, 
  getRandomTabooCard, 
  pointsForTaboo, 
  type TabooCard} from "@/lib/domain/taboo";
import { createClient } from "@/lib/supabase/client";
import { looseFrom } from "@/lib/supabase/untyped-tables";

interface SpeechRecognitionEvent extends Event {
  results: { 0: { transcript: string } }[];
}

interface SpeechRecognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (event: Event) => void;
  onend: (event: Event) => void;
  onerror: (event: Event) => void;
  onresult: (event: SpeechRecognitionEvent) => void;
  start(): void;
  stop(): void;
}

interface SpeechRecognitionConstructor {
  new (): SpeechRecognition;
}

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

import { GameSoundToggle } from "./game-sound-toggle";
import { LeaderboardModal } from "./leaderboard-modal";

export interface DuelData {
  id?: string;
  category?: string;
  challenger_score?: number;
  challenger_combo?: number;
}

const ROUND_TIME = 60;

function DraggableCard({ onSwipeLeft, onSwipeRight, children }: { onSwipeLeft: () => void; onSwipeRight: () => void; children: React.ReactNode }) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-200, 200], [-18, 18]);
  const passOpacity = useTransform(x, [-120, -40], [1, 0]);
  const correctOpacity = useTransform(x, [40, 120], [0, 1]);

  return (
    <motion.div
      className="flex-1 flex flex-col relative z-10 cursor-grab active:cursor-grabbing touch-pan-y"
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.5}
      style={{ x, rotate }}
      onDragEnd={(_, info) => {
        if (info.offset.x < -80) onSwipeLeft();
        else if (info.offset.x > 80) onSwipeRight();
      }}
      whileTap={{ scale: 1.02 }}
    >
      {/* PAS Damgası */}
      <motion.div
        className="absolute top-4 right-4 z-20 pointer-events-none"
        style={{ opacity: passOpacity }}
      >
        <div className="border-4 border-rose-500 rounded-xl px-3 py-1 rotate-12">
          <span className="text-rose-500 font-black text-xl tracking-widest">PAS</span>
        </div>
      </motion.div>

      {/* DOĞRU Damgası */}
      <motion.div
        className="absolute top-4 left-4 z-20 pointer-events-none"
        style={{ opacity: correctOpacity }}
      >
        <div className="border-4 border-emerald-500 rounded-xl px-3 py-1 -rotate-12">
          <span className="text-emerald-500 font-black text-xl tracking-widest">İPUCU</span>
        </div>
      </motion.div>

      {children}
    </motion.div>
  );
}

export function TabooGame({ userId = "guest" }: { userId?: string }) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isGameOver, setIsGameOver] = useState(false);
  const [timeLeft, setTimeLeft] = useState(ROUND_TIME);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  
  const [currentCard, setCurrentCard] = useState<TabooCard | null>(null);
  const [currentDescription, setCurrentDescription] = useState("");
  const [guessInput, setGuessInput] = useState("");
  const [showHint, setShowHint] = useState(false);
  const [isError, setIsError] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("Tümü");
  const [difficulty, setDifficulty] = useState<"kolay" | "zor">("kolay");
  const [isListening, setIsListening] = useState(false);
  
  const [deckCodeInput, setDeckCodeInput] = useState("");
  const [customCards, setCustomCards] = useState<TabooCard[] | null>(null);
  const [duelData, setDuelData] = useState<DuelData | null>(null);
  const [isGeneratingDuel, setIsGeneratingDuel] = useState(false);
  const [duelLink, setDuelLink] = useState("");
  const [passHistory, setPassHistory] = useState<
    { card: TabooCard; description: string; score: number; combo: number }[]
  >([]);

  const searchParams = useSearchParams();
  const supabase = createClient();
  const toast = useToast();
  const TABOO_STORAGE_KEY = `zigo_ai_taboo_state_${userId}`;
  
  const categories = ["Tümü", ...getAvailableCategories()];
  
  const { playSound } = useAudio();
  const { highScore, isLeaderboardOpen, setIsLeaderboardOpen, saveProgress } =
    useGameProgress({ gameType: "taboo", userId });

  const triggerHaptic = useCallback((type: "light" | "medium" | "heavy" | "error" = "light") => {
    if (typeof window !== "undefined" && "vibrate" in navigator) {
      try {
        if (type === "error") navigator.vibrate([40, 60, 40]);
        else if (type === "heavy") navigator.vibrate(35);
        else if (type === "medium") navigator.vibrate(20);
        else navigator.vibrate(10);
      } catch {
        // Ignored
      }
    }
  }, []);
    
  const inputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const scoreRef = useRef(0);
  const playedIdsRef = useRef<string[]>([]);

  // Restore saved active session on mount (skip when opening a specific duel/deck link)
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (searchParams.get("duel") || searchParams.get("deck")) return;
    try {
      const raw = localStorage.getItem(TABOO_STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved?.isPlaying && !saved?.isGameOver && saved?.currentCard && saved?.timeLeft > 0) {
        setSelectedCategory(saved.selectedCategory || "Tümü");
        setDifficulty(saved.difficulty === "zor" ? "zor" : "kolay");
        setScore(saved.score || 0);
        scoreRef.current = saved.score || 0;
        setCombo(saved.combo || 0);
        setTimeLeft(saved.timeLeft);
        setCurrentCard(saved.currentCard);
        setCurrentDescription(saved.currentDescription || getRandomDescription(saved.currentCard));
        playedIdsRef.current = Array.isArray(saved.playedIds) ? saved.playedIds : [];
        setIsPlaying(true);
        setIsGameOver(false);
      }
    } catch {
      // Best effort
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [TABOO_STORAGE_KEY]);

  // Persist active session state to localStorage
  useEffect(() => {
    if (typeof window === "undefined" || !isPlaying || isGameOver || !currentCard) return;
    try {
      localStorage.setItem(
        TABOO_STORAGE_KEY,
        JSON.stringify({
          isPlaying: true,
          isGameOver: false,
          selectedCategory,
          difficulty,
          score,
          combo,
          timeLeft,
          currentCard,
          currentDescription,
          playedIds: playedIdsRef.current,
        }),
      );
    } catch {
      // Best effort
    }
  }, [TABOO_STORAGE_KEY, isPlaying, isGameOver, selectedCategory, difficulty, score, combo, timeLeft, currentCard, currentDescription]);

  // Start a new game
  const startGame = useCallback(() => {
    triggerHaptic("medium");
    setScore(0);
    scoreRef.current = 0;
    setCombo(0);
    setPassHistory([]);
    playedIdsRef.current = [];
    setTimeLeft(ROUND_TIME);
    setIsPlaying(true);
    setIsGameOver(false);
    nextCard();
    
    setTimeout(() => {
      inputRef.current?.focus();
    }, 100);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [triggerHaptic]);

  // Fetch duel or deck on mount
  useEffect(() => {
    const duelId = searchParams.get("duel");
    const deck = searchParams.get("deck");
    
    if (duelId) {
       looseFrom(supabase, "taboo_duels").select("*").eq("id", duelId).single().then(({data}) => {
          if (data) {
             setDuelData(data);
             setSelectedCategory((data as { category?: string }).category || "Tümü");
             toast.success("Meydan okumaya katıldın! Hazırsan başla.");
          }
       });
    }
    if (deck) {
       setDeckCodeInput(deck);
       loadDeck(deck);
    }
  }, [searchParams]);

  const loadDeck = async (code: string) => {
     if (!code.trim()) return;
     const { data, error } = await looseFrom(supabase, "taboo_custom_decks").select("*").eq("code", code.toUpperCase()).single();
     if (error) {
        toast.error("Geçersiz deste kodu.");
        return;
     }
     if (data) {
        const { data: cards } = await looseFrom(supabase, "taboo_custom_cards").select("*").eq("deck_id", data.id);
        if (cards && cards.length > 0) {
           setCustomCards((cards as {id: string, word: string, forbidden_words: string[]}[]).map((c) => ({
              id: c.id,
              word: c.word,
              category: (data as { category?: string }).category as "Genel Kültür", // Casting to a valid literal
              forbidden: c.forbidden_words,
              aiDescriptions: ["Özel deste açıklaması"]
           })));
           setSelectedCategory((data as { title?: string }).title || "Özel Deste");
           toast.success("Özel deste başarıyla yüklendi!");
        } else {
           toast.error("Bu destede hiç kart yok!");
        }
     }
  };

  // Move to next card
  const nextCard = useCallback(() => {
    let card: TabooCard;
    if (customCards && customCards.length > 0) {
       let available = customCards.filter(c => !playedIdsRef.current.includes(c.id));
       if (available.length === 0) available = customCards; // reset if all played
       card = available[Math.floor(Math.random() * available.length)];
    } else {
       card = getRandomTabooCard(playedIdsRef.current, selectedCategory);
    }
    playedIdsRef.current.push(card.id);
    
    setCurrentCard(card);
    setCurrentDescription(getRandomDescription(card));
    setGuessInput("");
    setShowHint(false);
    setIsError(false);
    inputRef.current?.focus();
  }, [selectedCategory, customCards]);

  // End the game
  const endGame = useCallback(() => {
    setIsPlaying(false);
    setIsGameOver(true);
    triggerHaptic("heavy");
    if (timerRef.current) clearInterval(timerRef.current);
    try {
      if (typeof window !== "undefined") localStorage.removeItem(TABOO_STORAGE_KEY);
    } catch {
      // Best effort
    }
    void saveProgress(scoreRef.current, 1, { finalCombo: combo });
  }, [saveProgress, combo, triggerHaptic, TABOO_STORAGE_KEY]);

  // Run countdown cleanly outside setState updater & pause when tab is hidden
  useEffect(() => {
    if (!isPlaying || isGameOver) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }
    timerRef.current = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      setTimeLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isPlaying, isGameOver]);

  useEffect(() => {
    if (isPlaying && !isGameOver && timeLeft <= 0) {
      endGame();
    }
  }, [isPlaying, isGameOver, timeLeft, endGame]);

  const handlePass = useCallback(() => {
    if (!isPlaying || !currentCard) return;
    setPassHistory((prev) => [
      ...prev.slice(-9),
      { card: currentCard, description: currentDescription, score: scoreRef.current, combo },
    ]);
    playSound("error");
    triggerHaptic("medium");
    setCombo(0);
    nextCard();
  }, [isPlaying, currentCard, currentDescription, combo, playSound, triggerHaptic, nextCard]);

  const handleUndoPass = useCallback(() => {
    if (!isPlaying || passHistory.length === 0) return;
    const last = passHistory[passHistory.length - 1];
    setPassHistory((prev) => prev.slice(0, -1));
    setCurrentCard(last.card);
    setCurrentDescription(last.description);
    setCombo(last.combo);
    scoreRef.current = last.score;
    setScore(last.score);
    setGuessInput("");
    playSound("pop");
    triggerHaptic("light");
    inputRef.current?.focus();
  }, [isPlaying, passHistory, playSound, triggerHaptic]);

  const createDuel = async () => {
    setIsGeneratingDuel(true);
    const { data: { user } } = await supabase.auth.getUser();
    
    const { data } = await looseFrom(supabase, "taboo_duels").insert({
        challenger_id: user?.id || userId,
        challenger_score: score,
        challenger_combo: combo,
        category: selectedCategory,
        seed: Date.now().toString()
    }).select("id").single();
    
    if (data) {
        const link = `${window.location.origin}/games/taboo?duel=${data.id}`;
        setDuelLink(link);
        navigator.clipboard.writeText(link);
        toast.success("Düello linki kopyalandı! Arkadaşına gönder.");
    } else {
        toast.error("Düello oluşturulamadı.");
    }
    setIsGeneratingDuel(false);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  // Handle guess submission
  const handleGuess = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isPlaying || !currentCard || !guessInput.trim()) return;

    if (checkTabooGuess(guessInput, currentCard.word)) {
      // Doğru tahmin — combo'ya göre ses seç
      const newCombo = combo + 1;
      setCombo(newCombo);
      // 3, 5, 10 combo'da streak sesi; ilk doğru ve diğerlerinde coin
      if (newCombo === 3 || newCombo === 5 || newCombo === 10) {
        playSound("streak");
        triggerHaptic("heavy");
      } else {
        playSound("coin");
        triggerHaptic("medium");
      }

      const earned = pointsForTaboo(newCombo);
      scoreRef.current += earned;
      setScore(scoreRef.current);

      // Add bonus time (+3 seconds)
      setTimeLeft((prev) => Math.min(prev + 3, 90)); // cap at 90s

      confetti({
        particleCount: 50 + newCombo * 5,
        spread: 60,
        origin: { y: 0.8 },
        colors: ["#8b5cf6", "#ec4899", "#3b82f6"],
      });

      nextCard();
    } else {
      // Yanlış tahmin
      playSound("wrong");
      triggerHaptic("error");
      setCombo(0);
      setIsError(true);
      setTimeout(() => setIsError(false), 400);
    }
  };

  const toggleListening = () => {
    if (isListening) return; // Prevent multiple starts
    triggerHaptic("light");
    
    try {
      const SpeechRecognitionConstructor = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SpeechRecognitionConstructor) {
        alert("Tarayıcınız sesli komutu desteklemiyor. (Chrome/Safari tavsiye edilir)");
        return;
      }
      
      const recognition = new SpeechRecognitionConstructor();
      recognition.lang = "tr-TR";
      recognition.continuous = false;
      recognition.interimResults = false;
      
      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => setIsListening(false);
      recognition.onerror = () => setIsListening(false);
      
      recognition.onresult = (event: SpeechRecognitionEvent) => {
        const transcript = event.results[0][0].transcript;
        setGuessInput(transcript.replace(/\.$/, '')); // strip trailing dot
        // Optionally auto-submit:
        // setTimeout(() => inputRef.current?.form?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })), 100);
      };
      
      recognition.start();
    } catch (e) {
      console.error("Speech recognition error:", e);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto">
      {/* Header */}
      <div className="bg-gradient-to-br from-violet-600 to-fuchsia-600 rounded-3xl p-4 mb-4 shadow-xl text-white">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-xl font-black flex items-center gap-2">
              🗣️ Zigo Tabu
            </h2>
            <p className="text-xs font-bold text-violet-200">
              Yapay Zekaya Karşı
            </p>
          </div>
          <div className="flex items-center gap-2">
            <GameSoundToggle />
            <button
              onClick={() => setIsLeaderboardOpen(true)}
              className="tap-scale bg-white/20 hover:bg-white/30 rounded-xl px-3 py-1.5 text-sm font-bold transition"
            >
              🏅 Rekorlar
            </button>
            {isPlaying && (
              <button
                onClick={endGame}
                className="tap-scale bg-rose-500 hover:bg-rose-600 rounded-xl px-2 py-1.5 text-sm font-bold transition"
              >
                🛑
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="bg-white/10 rounded-xl p-2 text-center backdrop-blur-sm">
            <span className="text-[0.6rem] font-black text-violet-200 block uppercase tracking-wider">Süre</span>
            <span className={`text-2xl font-black ${timeLeft <= 10 ? 'text-rose-400 animate-pulse' : 'text-white'}`}>
              {timeLeft}s
            </span>
          </div>
          <div className="bg-white/10 rounded-xl p-2 text-center backdrop-blur-sm">
            <span className="text-[0.6rem] font-black text-violet-200 block uppercase tracking-wider">Puan</span>
            <span className="text-2xl font-black text-white">{score}</span>
          </div>
          <div className="bg-white/10 rounded-xl p-2 text-center backdrop-blur-sm">
            <span className="text-[0.6rem] font-black text-violet-200 block uppercase tracking-wider">Kombo</span>
            <span className="text-2xl font-black text-white">x{combo}</span>
          </div>
        </div>
      </div>

      {/* Game Area */}
      <div className="bg-gradient-to-br from-white to-slate-50 border border-slate-200 rounded-[2rem] p-5 shadow-[0_20px_40px_-15px_rgba(0,0,0,0.15),inset_0_-4px_8px_rgba(0,0,0,0.05)] min-h-[350px] flex flex-col relative overflow-hidden">
        
        {!isPlaying && !isGameOver && (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-4">
            <div className="text-6xl mb-2">🤖</div>
            <h3 className="text-lg font-black text-slate-800 mb-4">Zigo AI Seni Sınamaya Hazır!</h3>
            
            <div className="w-full text-left space-y-3 mb-6 bg-violet-50 p-4 rounded-2xl border border-violet-100">
              <div>
                <label className="block text-xs font-black text-violet-700 mb-1">Ders / Kategori Seçimi:</label>
                <select 
                  value={selectedCategory} 
                  onChange={e => setSelectedCategory(e.target.value)}
                  className="w-full bg-white border border-violet-200 rounded-xl p-2 text-sm font-bold text-slate-700 focus:outline-none focus:border-violet-500"
                >
                  {categories.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              
              <div>
                <label className="block text-xs font-black text-violet-700 mb-1">Zorluk Seviyesi:</label>
                <div className="flex gap-2">
                  <button 
                    onClick={() => setDifficulty("kolay")}
                    className={`flex-1 py-2 rounded-xl text-xs font-black border ${difficulty === "kolay" ? "bg-violet-600 text-white border-violet-600" : "bg-white text-slate-500 border-slate-200 hover:bg-slate-50"}`}
                  >
                    Kolay (Açık İpucu)
                  </button>
                  <button 
                    onClick={() => setDifficulty("zor")}
                    className={`flex-1 py-2 rounded-xl text-xs font-black border ${difficulty === "zor" ? "bg-rose-500 text-white border-rose-500" : "bg-white text-slate-500 border-slate-200 hover:bg-slate-50"}`}
                  >
                    Zor (Kapalı İpucu)
                  </button>
                </div>
              </div>
              
              {!duelData && (
                <div className="pt-2 border-t border-violet-100">
                  <label className="block text-xs font-black text-violet-700 mb-1">Öğretmen Deste Kodu (Opsiyonel):</label>
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      value={deckCodeInput} 
                      onChange={e => setDeckCodeInput(e.target.value)}
                      placeholder="Örn: FEN-1234"
                      className="flex-1 bg-white border border-violet-200 rounded-xl p-2 text-sm font-bold text-slate-700 focus:outline-none focus:border-violet-500 uppercase"
                    />
                    <button 
                      onClick={() => loadDeck(deckCodeInput)}
                      className="bg-violet-600 text-white px-4 rounded-xl text-xs font-black hover:bg-violet-700 transition-colors"
                    >
                      Yükle
                    </button>
                  </div>
                  {customCards && <p className="text-[0.65rem] font-bold text-emerald-600 mt-1">✓ Özel deste aktif ({customCards.length} kart)</p>}
                </div>
              )}
            </div>

            {duelData && (
              <div className="w-full bg-amber-50 border-2 border-amber-200 rounded-2xl p-4 mb-4">
                <p className="text-xs font-black text-amber-600 uppercase mb-1">Meydan Okuma Modu ⚔️</p>
                <p className="text-xl font-bold text-violet-700 mt-2">Puanı: {(duelData as { challenger_score?: number })?.challenger_score || 0}</p>
              </div>
            )}

            <button
              onClick={startGame}
              className="tap-scale w-full py-4 bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white rounded-2xl font-black text-lg shadow-lg shadow-violet-500/30 hover:shadow-xl hover:scale-[1.02] transition-all"
            >
              Oyuna Başla ▶️
            </button>
          </div>
        )}

        {isGameOver && (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-4 animate-in zoom-in-95">
            <div className="text-5xl mb-4">⏱️</div>
            <h3 className="text-2xl font-black text-slate-800 mb-1">Süre Bitti!</h3>
            <p className="text-sm font-bold text-slate-500 mb-4">Harika bir performans sergiledin.</p>
            
            <div className="bg-violet-50 rounded-2xl p-4 w-full mb-6 border-2 border-violet-100">
              <p className="text-xs font-black text-violet-400 uppercase mb-1">Final Skor</p>
              <p className="text-4xl font-black text-violet-700">{score}</p>
              {score > 0 && score >= highScore && !duelData && (
                <p className="text-sm font-black text-amber-500 mt-2 animate-bounce">👑 YENİ REKOR!</p>
              )}
              {duelData && (
                <div className="mt-4 pt-4 border-t border-violet-200">
                   {score > ((duelData as { challenger_score?: number })?.challenger_score || 0) ? (
                      <p className="text-emerald-500 font-black text-lg">🎉 KAZANDIN! Arkadaşını ({(duelData as { challenger_score?: number })?.challenger_score || 0}) geçtin!</p>
                   ) : (
                      <p className="text-rose-500 font-black text-lg">💀 KAYBETTİN! Arkadaşın ({(duelData as { challenger_score?: number })?.challenger_score || 0}) seni yendi.</p>
                   )}
                </div>
              )}
            </div>
            
            <div className="flex gap-2 w-full">
              <button
                onClick={startGame}
                className="tap-scale flex-1 py-4 bg-slate-200 text-slate-700 rounded-2xl font-black text-lg shadow hover:bg-slate-300 transition-all"
              >
                Tekrar Oyna 🔄
              </button>
              
              {!duelData && (
                <button
                  onClick={createDuel}
                  disabled={isGeneratingDuel || score === 0}
                  className="tap-scale flex-1 py-4 bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-2xl font-black text-lg shadow-lg hover:shadow-xl hover:scale-[1.02] transition-all disabled:opacity-50"
                >
                  {isGeneratingDuel ? "..." : "Meydan Oku ⚔️"}
                </button>
              )}
            </div>
            {duelLink && (
              <p className="text-xs font-bold text-slate-500 mt-4 break-all">
                Link Kopyalandı: {duelLink}
              </p>
            )}
          </div>
        )}

        {isPlaying && currentCard && (
          <div className="flex-1 flex flex-col relative">
            {/* Draggable Card with Rotation + Stamp */}
            <DraggableCard
              onSwipeLeft={handlePass}
              onSwipeRight={() => {
                if (difficulty === "zor" && !showHint) {
                  triggerHaptic("light");
                  setShowHint(true);
                  setScore(prev => Math.max(0, prev - 10));
                }
              }}
            >

              {/* AI Message Bubble */}
            <div className="flex gap-3 mb-6">
              <div className="w-10 h-10 rounded-full bg-violet-100 flex items-center justify-center text-xl shrink-0 border border-violet-200 shadow-sm">
                🤖
              </div>
              <div className="bg-violet-50 border border-violet-100 rounded-2xl rounded-tl-sm p-4 text-slate-700 font-bold text-sm shadow-sm relative">
                <span className="text-[0.6rem] font-black text-violet-400 absolute -top-2 bg-white px-1.5 rounded border border-violet-100">Zigo AI</span>
                "{currentDescription}"
              </div>
            </div>

            {/* Hint Box (Forbidden Words) */}
            <div className="mb-6 flex-1 flex flex-col justify-end">
              {difficulty === "zor" && !showHint ? (
                <button
                  type="button"
                  onClick={() => {
                    setShowHint(true);
                    setScore(prev => Math.max(0, prev - 10)); // Zor modda ipucu cezası
                  }}
                  className="tap-scale mx-auto block text-xs font-black text-amber-500 bg-amber-50 px-4 py-2 rounded-xl border-2 border-amber-200 border-dashed hover:bg-amber-100 transition"
                >
                  💡 Yasaklı Kelimeleri Göster (-10 Puan)
                </button>
              ) : (
                <div className="bg-amber-50 border-2 border-amber-200 rounded-xl p-3 animate-in fade-in slide-in-from-bottom-2">
                  <p className="text-[0.65rem] font-black text-amber-600 uppercase mb-2 text-center">Bu Kelimeler Yasak</p>
                  <div className="flex flex-wrap justify-center gap-1.5">
                    {currentCard.forbidden.map((fw, i) => (
                      <span key={i} className="bg-white text-slate-600 px-2.5 py-1 rounded-lg text-xs font-bold shadow-sm border border-amber-100 line-through decoration-rose-400 decoration-2">
                        {fw}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Input Area */}
            <form onSubmit={handleGuess} className="relative mt-auto">
              <input
                ref={inputRef}
                type="text"
                value={guessInput}
                onChange={(e) => {
                  setGuessInput(e.target.value);
                  if (isError) setIsError(false);
                }}
                placeholder="Kelimeyi tahmin et..."
                className={`w-full border-2 rounded-2xl py-4 pl-4 pr-32 text-lg font-black text-slate-800 placeholder:text-slate-400 focus:outline-none transition-colors ${
                  isError 
                    ? "border-rose-500 bg-rose-50" 
                    : "border-slate-200 bg-slate-50 focus:border-violet-500 focus:bg-white"
                }`}
                autoComplete="off"
                spellCheck="false"
              />
              <button
                type="button"
                onClick={toggleListening}
                title="Sesli Yanıt"
                className={`absolute right-20 top-2 bottom-2 aspect-square rounded-xl flex items-center justify-center transition-colors tap-scale ${
                  isListening ? "bg-rose-500 text-white" : "bg-slate-200 text-slate-600 hover:bg-slate-300"
                }`}
              >
                {isListening && (
                  <>
                    <span className="absolute inset-0 rounded-xl bg-rose-500 animate-ping opacity-75"></span>
                    <span className="absolute -inset-1 rounded-xl border border-rose-500 animate-ping opacity-50" style={{ animationDelay: '150ms' }}></span>
                  </>
                )}
                <span className="relative z-10">🎙️</span>
              </button>
              {passHistory.length > 0 && (
                <button
                  type="button"
                  onClick={handleUndoPass}
                  title="Son Pası Geri Al"
                  className="tap-scale mr-1 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1 text-[0.65rem] font-black text-amber-700 hover:bg-amber-100 transition-colors"
                >
                  ↩️ Geri Al
                </button>
              )}
              <button
                type="button"
                onClick={handlePass}
                title="Pas Geç (Kombo sıfırlanır)"
                className="absolute right-12 top-2 bottom-2 px-2 bg-slate-200 text-slate-600 rounded-xl font-black text-[0.65rem] hover:bg-slate-300 transition-colors tap-scale flex items-center"
              >
                PAS
              </button>
              <button
                type="submit"
                disabled={!guessInput.trim()}
                className="absolute right-2 top-2 bottom-2 aspect-square bg-violet-600 text-white rounded-xl font-black flex items-center justify-center disabled:opacity-50 disabled:bg-slate-300 hover:bg-violet-700 transition-colors tap-scale"
              >
                ➔
              </button>
            </form>
          </DraggableCard>
          </div>
        )}
      </div>

      <LeaderboardModal
        isOpen={isLeaderboardOpen}
        onClose={() => setIsLeaderboardOpen(false)}
        gameType="taboo"
        gameTitle="Zigo Tabu"
        currentUserId={userId !== "guest" ? userId : undefined}
        currentScore={score > 0 ? score : highScore}
      />
    </div>
  );
}

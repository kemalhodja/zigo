"use client";

import confetti from "canvas-confetti";
import { useCallback, useEffect, useRef,useState } from "react";

import { useAudio } from "@/hooks/use-audio";
import { useGameProgress } from "@/hooks/use-game-progress";

import { GameSoundToggle } from "./game-sound-toggle";
import { LeaderboardModal } from "./leaderboard-modal";
import { MemoryCard } from "./memory-card";

const ALL_ICONS = [
  "Rocket", "Star", "Globe", "Atom", "Telescope", "Car", "Bus", "Gamepad2", "Cpu", "Gem",
  "Heart", "Sun", "Moon", "Zap", "Cloud", "Music", "Camera", "Coffee", "Headphones", "Umbrella",
  "Anchor", "Smile", "Flame", "Droplet", "Feather", "Leaf", "Bug", "Ghost", "Cat", "Dog",
  "Fish", "Bird", "Snowflake", "Wind", "Thermometer", "Compass", "Key", "Lock", "Clock", "Bell"
];

type Card = {
  id: string;
  icon: string;
  isFlipped: boolean;
  isMatched: boolean;
  isError?: boolean;
};

type ZihinAvcisiProps = {
  userId?: string;
  onGameEnd?: (score: number, stats: { time: number; moves: number }) => void;
};

function shuffleArray<T>(array: T[]): T[] {
  const newArray = [...array];
  for (let i = newArray.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
  }
  return newArray;
}

export function ZihinAvcisi({ userId = "guest", onGameEnd }: ZihinAvcisiProps) {
  const [currentLevel, setCurrentLevel] = useState(0);
  const [startLevel, setStartLevel] = useState<number | null>(null); // Kaydedilen seviyeyi yükle
  const [cards, setCards] = useState<Card[]>([]);
  const [moves, setMoves] = useState(0);
  const [timeElapsed, setTimeElapsed] = useState(0);
  const [isGameFinished, setIsGameFinished] = useState(false);
  const [isLevelComplete, setIsLevelComplete] = useState(false);
  const [totalScore, setTotalScore] = useState(0);
  const [levelScore, setLevelScore] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isPeeking, setIsPeeking] = useState(false);
  const [currentStreak, setCurrentStreak] = useState(0);
  const [levelBonus, setLevelBonus] = useState(0);
  const [comboPopup, setComboPopup] = useState<string | null>(null);
  const [matchFlash, setMatchFlash] = useState<string[]>([]);

  const [firstChoice, setFirstChoice] = useState<Card | null>(null);
  const [secondChoice, setSecondChoice] = useState<Card | null>(null);
  const [isLocked, setIsLocked] = useState(false);

  const { playSound } = useAudio();
  const {
    highScore,
    isLeaderboardOpen,
    setIsLeaderboardOpen,
    saveProgress,
  } = useGameProgress({ gameType: "memory_card", userId });

  const STORAGE_KEY = `zigo_memory_state_${userId}`;

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef<number | null>(null);
  const restoredSessionRef = useRef(false);
  const pausedElapsedRef = useRef(0);
  const peekTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const streakRef = useRef(0);
  const maxStreakRef = useRef(0);

  const startTimer = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      if (startTimeRef.current) {
        setTimeElapsed(Math.floor((Date.now() - startTimeRef.current) / 1000));
      }
    }, 1000);
  }, []);

  // Kaydedilen ilerlemeyi yükle (localStorage önce, sonra server)
  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const data = JSON.parse(saved);
          if (data && Array.isArray(data.cards) && data.cards.length > 0 && !data.isLevelComplete) {
            restoredSessionRef.current = true;
            setCurrentLevel(data.currentLevel ?? 0);
            setCards(data.cards);
            setMoves(data.moves ?? 0);
            setTotalScore(data.totalScore ?? 0);
            setStartLevel(data.currentLevel ?? 0);
            // Restart timer from saved elapsed
            pausedElapsedRef.current = data.timeElapsed ?? 0;
            setTimeElapsed(data.timeElapsed ?? 0);
            startTimeRef.current = Date.now() - (data.timeElapsed ?? 0) * 1000;
            startTimer();
            return;
          }
        }
      } catch {
        // Ignore parse errors.
      }
    }
    if (userId === "guest") return;
    fetch("/api/games/progress?game_type=memory_card")
      .then((r) => r.json())
      .then((data) => {
        if (data.last_level !== undefined && data.last_level !== null) {
          setStartLevel(data.last_level);
          setCurrentLevel(data.last_level);
        } else {
          setStartLevel(0);
        }
      })
      .catch(() => {
        setStartLevel(0);
      });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const initLevel = useCallback((lvlIndex: number) => {
    // Çift sayısı 4'ten başlar, her 2 seviyede bir artar, maksimum 18'e kadar çıkar
    const pairCount = Math.min(4 + Math.floor(lvlIndex / 2), 18);
    const selectedIcons = shuffleArray(ALL_ICONS).slice(0, pairCount);
    
    const pairs = [...selectedIcons, ...selectedIcons];
    const shuffled = shuffleArray(pairs).map((icon) => ({
      id: Math.random().toString(36).substring(2, 10) + Date.now().toString(36),
      icon,
      isFlipped: false,
      isMatched: false,
      isError: false,
    }));

    setCards(shuffled);
    setMoves(0);
    setFirstChoice(null);
    setSecondChoice(null);
    setIsLocked(false);
    setIsLevelComplete(false);
    setIsGameFinished(false);
    setIsPaused(false);
    setIsPeeking(true);
    setTimeElapsed(0);
    pausedElapsedRef.current = 0;
    streakRef.current = 0;
    maxStreakRef.current = 0;
    setCurrentStreak(0);
    setLevelBonus(0);

    if (peekTimerRef.current) clearTimeout(peekTimerRef.current);
    // Klasik hafıza oyunu "peek" mekaniği: seviye başında kartlar kısa süre açık gösterilir
    peekTimerRef.current = setTimeout(() => setIsPeeking(false), Math.min(1400 + pairCount * 120, 2600));

    startTimeRef.current = Date.now();
    startTimer();
  }, [startTimer]);

  // İlerleme yüklenmeden önce bekle
  useEffect(() => {
    if (restoredSessionRef.current) {
      restoredSessionRef.current = false;
      return;
    }
    if (userId !== "guest" && startLevel === null) return; // Henüz yüklenmedi
    initLevel(currentLevel);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (peekTimerRef.current) clearTimeout(peekTimerRef.current);
    };
  }, [currentLevel, startLevel, initLevel, userId]);

  // Save active card state to localStorage
  useEffect(() => {
    if (typeof window === "undefined" || cards.length === 0 || isLevelComplete || isGameFinished) return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          currentLevel,
          cards: cards.map((c) => ({ ...c, isFlipped: c.isMatched ? true : false })),
          moves,
          totalScore,
          timeElapsed,
          isLevelComplete,
        })
      );
    } catch {
      // Local persistence is best effort.
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cards, moves, totalScore, timeElapsed, isLevelComplete]);

  const handlePause = useCallback(() => {
    if (isPaused || isLevelComplete || isGameFinished) return;
    pausedElapsedRef.current = timeElapsed;
    if (timerRef.current) clearInterval(timerRef.current);
    setIsPaused(true);
  }, [isPaused, isLevelComplete, isGameFinished, timeElapsed]);

  const handleResume = useCallback(() => {
    startTimeRef.current = Date.now() - pausedElapsedRef.current * 1000;
    startTimer();
    setIsPaused(false);
  }, [startTimer]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) handlePause();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [handlePause]);

  const handleCardClick = (id: string) => {
    if (isLocked || isLevelComplete || isPaused || isPeeking) return;

    const clickedCard = cards.find((c) => c.id === id);
    if (!clickedCard || clickedCard.isFlipped || clickedCard.isMatched) return;

    playSound("pop");
    if (typeof window !== "undefined" && "vibrate" in navigator) {
      try { navigator.vibrate(10); } catch { /* ignore */ }
    }

    if (!firstChoice) {
      setFirstChoice(clickedCard);
      setCards((prev) => prev.map((c) => (c.id === id ? { ...c, isFlipped: true } : c)));
    } else if (firstChoice.id !== id && !secondChoice) {
      setIsLocked(true);
      setSecondChoice(clickedCard);
      setCards((prev) => prev.map((c) => (c.id === id ? { ...c, isFlipped: true } : c)));
      setMoves((prev) => prev + 1);
    }
  };

  useEffect(() => {
    if (!firstChoice || !secondChoice) return;

    if (firstChoice.icon === secondChoice.icon) {
      // Eşleşme: streak mileston'a göre ses seç
      const newStreak = streakRef.current + 1;
      streakRef.current = newStreak;
      maxStreakRef.current = Math.max(maxStreakRef.current, newStreak);
      setCurrentStreak(newStreak);

      if (newStreak === 3 || newStreak === 5) {
        playSound("streak");
        if (typeof window !== "undefined" && "vibrate" in navigator) {
          try { navigator.vibrate([15, 30, 20]); } catch { /* ignore */ }
        }
      } else {
        playSound("coin");
        if (typeof window !== "undefined" && "vibrate" in navigator) {
          try { navigator.vibrate(18); } catch { /* ignore */ }
        }
      }

      // Match Flash
      const matchedIds = cards
        .filter((c) => c.icon === firstChoice.icon)
        .map((c) => c.id);
      setMatchFlash(matchedIds);
      setTimeout(() => setMatchFlash([]), 600);

      // Combo Popup
      if (newStreak >= 3) {
        setComboPopup(`🔥 ${newStreak} KOMBO!`);
        setTimeout(() => setComboPopup(null), 1200);
      }

      setCards((prev) =>
        prev.map((c) => (c.icon === firstChoice.icon ? { ...c, isMatched: true } : c))
      );
      setFirstChoice(null);
      setSecondChoice(null);
      setIsLocked(false);
    } else {
      streakRef.current = 0;
      setCurrentStreak(0);
      setCards((prev) =>
        prev.map((c) =>
          c.id === firstChoice.id || c.id === secondChoice.id
            ? { ...c, isError: true }
            : c
        )
      );
      
      playSound("wrong");
      if (typeof window !== "undefined" && "vibrate" in navigator) {
        try { navigator.vibrate([40, 60, 40]); } catch { /* ignore */ }
      }

      const t = setTimeout(() => {
        setCards((prev) =>
          prev.map((c) =>
            c.id === firstChoice.id || c.id === secondChoice.id
              ? { ...c, isFlipped: false, isError: false }
              : c
          )
        );
        setFirstChoice(null);
        setSecondChoice(null);
        setIsLocked(false);
      }, 900);
      return () => clearTimeout(t);
    }
  }, [firstChoice, secondChoice]);

  useEffect(() => {
    if (cards.length === 0) return;
    if (!cards.every((c) => c.isMatched)) return;

    if (timerRef.current) clearInterval(timerRef.current);
    setIsLevelComplete(true);

    // Seri bonusu: hatasız eşleştirme serisi 3 ve üzerinde ödüllendirilir
    const streakBonus = maxStreakRef.current >= 3 ? (maxStreakRef.current - 2) * 15 : 0;
    setLevelBonus(streakBonus);
    const earned =
      Math.max(10, Math.floor(1000 / Math.max(1, timeElapsed)) - moves * 5) + streakBonus;
    const newTotal = totalScore + earned;
    setLevelScore(earned);
    setTotalScore(newTotal);

    confetti({
      particleCount: 120,
      spread: 70,
      origin: { y: 0.6 },
      colors: ["#6366f1", "#a855f7", "#10b981", "#f59e0b"],
    });

    // Hatasız seri 5 ve üzeri: mükemmel; 3 ve üzeri: level_up; diğerleri: success
    if (maxStreakRef.current >= 5) {
      playSound("perfect");
    } else if (maxStreakRef.current >= 3) {
      playSound("level_up");
    } else {
      playSound("success");
    }
    if (typeof window !== "undefined" && "vibrate" in navigator) {
      try { navigator.vibrate([25, 45, 25]); } catch { /* ignore */ }
    }

    // Sonraki açılışta bir sonraki seviyeden devam etsin
    saveLevelProgress(newTotal, currentLevel + 1);
  }, [cards]);

  const saveLevelProgress = useCallback(
    (score: number, level: number) => {
      void saveProgress(score, level, { time: timeElapsed, moves });
      if (onGameEnd) onGameEnd(score, { time: timeElapsed, moves });
    },
    [saveProgress, timeElapsed, moves, onGameEnd],
  );

  const handleNextLevel = () => {
    setCurrentLevel(currentLevel + 1);
  };

  const handleRestart = () => {
    setTotalScore(0);
    setCurrentLevel(0);
    try { if (typeof window !== "undefined") localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
    initLevel(0);
  };

  const formatTime = (s: number) =>
    `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}`;

  const currentPairs = Math.min(4 + Math.floor(currentLevel / 2), 18);
  let cols = 4;
  if (currentPairs === 15 || currentPairs === 18) cols = 6;
  else if (currentPairs >= 10 && currentPairs % 5 === 0) cols = 5;
  else if (currentPairs >= 16) cols = 6;
  else cols = 4;

  return (
    <div className="w-full max-w-sm sm:max-w-md lg:max-w-lg mx-auto select-none">
      <style dangerouslySetInnerHTML={{
        __html: `
          .preserve-3d { transform-style: preserve-3d; }
          .backface-hidden { backface-visibility: hidden; -webkit-backface-visibility: hidden; }
          .rotate-y-180 { transform: rotateY(180deg); }
          .translate-z-\\[30px\\] { transform: translateZ(30px) rotateY(180deg); }
          .perspective-\\[1000px\\] { perspective: 1000px; }
          @keyframes shake {
            0%, 100% { transform: translateX(0); }
            25% { transform: translateX(-5px) rotate(-5deg); }
            50% { transform: translateX(5px) rotate(5deg); }
            75% { transform: translateX(-5px) rotate(-5deg); }
          }
          .animate-shake { animation: shake 0.4s ease-in-out; }
        `
      }} />

      {/* Header */}
      <div className="bg-gradient-to-br from-violet-600 to-indigo-700 rounded-3xl p-4 mb-3 shadow-2xl shadow-violet-500/30 border border-violet-400/20">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-lg font-black text-white flex items-center gap-2">
              🧠 Zihin Avcısı
            </h2>
            <p className="text-xs font-bold text-violet-200">
              Seviye {currentLevel + 1} · {currentPairs} Çift
            </p>
          </div>
          <div className="flex flex-col items-end gap-1">
            {highScore > 0 && (
              <div className="bg-yellow-400/20 border border-yellow-300/30 rounded-xl px-2 py-1 text-center">
                <span className="text-[0.5rem] font-black text-yellow-200 block uppercase tracking-wider">Rekor</span>
                <span className="text-xs font-black text-yellow-300">🏆 {highScore}</span>
              </div>
            )}
            <div className="flex gap-1">
              {!isPaused && !isLevelComplete && (
                <button
                  onClick={handlePause}
                  aria-label="Oyunu duraklat"
                  title="Duraklat"
                  className="tap-scale bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl px-2 py-1 text-xs font-bold text-white transition-colors"
                >
                  ⏸️
                </button>
              )}
              <GameSoundToggle />
              {!isGameFinished && (
                <button
                  onClick={() => {
                    setIsLevelComplete(true);
                    setIsGameFinished(true);
                    if (timerRef.current) clearInterval(timerRef.current);
                    saveLevelProgress(totalScore, currentLevel);
                  }}
                  aria-label="Oyunu bitir"
                  className="tap-scale bg-rose-500/80 hover:bg-rose-500 border border-rose-400/50 rounded-xl px-2 py-1 text-xs font-bold text-white transition-colors flex items-center gap-1"
                >
                  🛑 Bitir
                </button>
              )}
              <button
                onClick={() => setIsLeaderboardOpen(true)}
                aria-label="Liderlik tablosunu aç"
                className="tap-scale bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl px-2 py-1 text-xs font-bold text-white transition-colors flex items-center gap-1"
              >
                🏅 Tablo
              </button>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="bg-white/10 rounded-xl p-2 text-center backdrop-blur-sm">
            <span className="text-[0.6rem] font-black text-violet-200 block uppercase">Süre</span>
            <span className="text-sm font-black text-white">{formatTime(timeElapsed)}</span>
          </div>
          <div className="bg-white/10 rounded-xl p-2 text-center backdrop-blur-sm">
            <span className="text-[0.6rem] font-black text-violet-200 block uppercase">Hamle</span>
            <span className="text-sm font-black text-white">
              {moves}
              {currentStreak >= 2 && <span className="ml-1 text-amber-300">🔥{currentStreak}</span>}
            </span>
          </div>
          <div className="bg-white/20 rounded-xl p-2 text-center backdrop-blur-sm border border-white/20">
            <span className="text-[0.6rem] font-black text-violet-200 block uppercase">Puan</span>
            <span className="text-sm font-black text-white">{totalScore}</span>
          </div>
        </div>
      </div>

      {/* Game Grid */}
      <div className="bg-slate-900 rounded-3xl p-3 border border-slate-800 shadow-2xl mb-3 relative overflow-hidden">
        {/* Peek Phase Banner */}
        {isPeeking && (
          <div className="mb-2 flex items-center justify-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-500/20 px-3 py-1 text-xs font-black text-amber-300 animate-pulse">
              👀 Kartları Ezberle!
            </span>
          </div>
        )}
        {/* Combo Popup Banner */}
        {comboPopup && (
          <div className="absolute inset-0 z-30 flex items-center justify-center pointer-events-none">
            <div className="bg-black/80 backdrop-blur-sm rounded-2xl px-6 py-3 animate-in zoom-in-95 fade-in duration-150">
              <p className="text-2xl font-black text-amber-400">{comboPopup}</p>
            </div>
          </div>
        )}
        <div
          className="grid gap-2"
          style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
        >
          {cards.map((card) => (
            <div key={card.id} className={`transition-transform duration-200 ${matchFlash.includes(card.id) ? "scale-110" : ""}`}>
              <MemoryCard
                id={card.id}
                icon={card.icon}
                isFlipped={card.isFlipped || isPeeking}
                isMatched={card.isMatched}
                isError={card.isError}
                onClick={handleCardClick}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Pause Overlay */}
      {isPaused && !isLevelComplete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-gradient-to-br from-slate-900 to-slate-800 border border-white/10 rounded-3xl p-7 max-w-sm w-full text-center shadow-2xl animate-in zoom-in-95 duration-300">
            <div className="w-20 h-20 bg-gradient-to-br from-violet-500 to-indigo-600 rounded-3xl flex items-center justify-center mx-auto mb-4 shadow-2xl shadow-violet-500/40 text-4xl">
              ⏸
            </div>
            <h3 className="text-2xl font-black text-white mb-1">Oyun Duraklatıldı</h3>
            <p className="text-sm text-slate-400 font-medium mb-5">
              Süre durduruldu. Hazır olduğunda devam et!
            </p>
            <button
              onClick={handleResume}
              className="tap-scale w-full bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-black py-3.5 rounded-2xl shadow-lg hover:brightness-110 transition text-sm"
            >
              ▶ Devam Et
            </button>
            <button
              onClick={handleRestart}
              className="tap-scale w-full mt-2 bg-white/5 text-slate-400 font-bold py-2.5 rounded-2xl hover:bg-white/10 transition text-xs border border-white/10"
            >
              Baştan Başla
            </button>
          </div>
        </div>
      )}

      {/* Level Complete Overlay */}
      {isLevelComplete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-gradient-to-br from-slate-900 to-slate-800 border border-white/10 rounded-3xl p-7 max-w-sm w-full text-center shadow-2xl animate-in zoom-in-95 duration-300">
            <div className="w-20 h-20 bg-gradient-to-br from-violet-500 to-indigo-600 rounded-3xl flex items-center justify-center mx-auto mb-4 shadow-2xl shadow-violet-500/40 text-4xl">
              {isGameFinished ? "🏆" : "⭐"}
            </div>
            <h3 className="text-2xl font-black text-white mb-1">
              {isGameFinished ? "Oyun Bitti!" : `Seviye ${currentLevel + 1} Tamamlandı!`}
            </h3>
            <p className="text-sm text-slate-400 font-medium mb-5">
              {isGameFinished
                ? `Toplam puanın: ${totalScore}`
                : `Bu seviyede ${levelScore} puan kazandın!`}
            </p>

            <div className="grid grid-cols-3 gap-2 mb-5">
              <div className="bg-white/5 rounded-2xl p-3 border border-white/10">
                <p className="text-[0.6rem] font-bold text-slate-400 uppercase">Süre</p>
                <p className="text-base font-black text-violet-400">{formatTime(timeElapsed)}</p>
              </div>
              <div className="bg-white/5 rounded-2xl p-3 border border-white/10">
                <p className="text-[0.6rem] font-bold text-slate-400 uppercase">Hamle</p>
                <p className="text-base font-black text-indigo-400">{moves}</p>
              </div>
              <div className="bg-gradient-to-br from-emerald-500/20 to-teal-500/20 rounded-2xl p-3 border border-emerald-400/30">
                <p className="text-[0.6rem] font-bold text-emerald-400 uppercase">Puan</p>
                <p className="text-base font-black text-emerald-400">+{levelScore}</p>
              </div>
            </div>

            {levelBonus > 0 && (
              <p className="text-xs font-black text-amber-400 mb-3">
                🔥 Seri Bonusu +{levelBonus} ({maxStreakRef.current} seri)
              </p>
            )}

            {!isGameFinished && (
              <button
                onClick={handleNextLevel}
                className="tap-scale w-full bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-black py-3.5 rounded-2xl shadow-lg hover:brightness-110 transition text-sm"
              >
                Sonraki Seviye → Seviye {currentLevel + 2} 🚀
              </button>
            )}
            <button
              onClick={handleRestart}
              className={`tap-scale w-full bg-white/5 text-slate-400 font-bold py-2.5 rounded-2xl hover:bg-white/10 transition text-xs border border-white/10 ${!isGameFinished ? "mt-2" : ""}`}
            >
              Baştan Başla
            </button>
          </div>
        </div>
      )}

      {/* Leaderboard Modal */}
      <LeaderboardModal
        isOpen={isLeaderboardOpen}
        onClose={() => setIsLeaderboardOpen(false)}
        gameType="memory_card"
        gameTitle="Zihin Avcısı"
        currentUserId={userId !== "guest" ? userId : undefined}
        currentScore={totalScore > 0 ? totalScore : highScore}
      />
    </div>
  );
}

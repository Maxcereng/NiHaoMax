import { useEffect, useMemo, useState } from 'react';
import StrokeCanvas from './components/StrokeCanvas';
import WordCardView from './components/WordCardView';
import QuizGame from './components/QuizGame';
import {
  speakMandarin,
  analyzeToneSandhi,
  downloadDailyReminderICS,
} from './utils/speechAndTones';
import {
  BookOpen,
  Layers,
  ChevronLeft,
  ChevronRight,
  Search,
  Sparkles,
  Volume2,
  Shuffle,
  ListOrdered,
  Gamepad2,
  Flame,
  Bell,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import './App.css';

const IDC_LABELS = {
  '⿰': 'Left-to-Right (⿰)',
  '⿱': 'Top-to-Bottom (⿱)',
  '⿲': 'Left-Middle-Right (⿲)',
  '⿳': 'Top-Middle-Bottom (⿳)',
  '⿴': 'Full Surround (⿴)',
  '⿵': 'Surround from Above (⿵)',
  '⿶': 'Surround from Below (⿶)',
  '⿷': 'Surround from Left (⿷)',
  '⿸': 'Surround Upper-Left (⿸)',
  '⿹': 'Surround Upper-Right (⿹)',
  '⿺': 'Surround Lower-Left (⿺)',
  '⿻': 'Overlaid (⿻)',
};

function parseDecomposition(decomp = '') {
  if (!decomp || decomp === '？') return { structure: 'Atomic / Single Unit', parts: [] };
  const first = decomp[0];
  const structure = IDC_LABELS[first] || 'Compound';
  const parts = [...decomp].filter((ch) => !IDC_LABELS[ch] && ch !== '？');
  return { structure, parts };
}

function getTodayKey() {
  return new Date().toISOString().slice(0, 10);
}

export default function App() {
  const [db, setDb] = useState(null);
  const [wordDb, setWordDb] = useState(null);

  // Navigation & Filter States
  const [deckCategory, setDeckCategory] = useState('freq'); // 'freq' | 'words' | 'hsk2' | 'hsk3'
  const [subDeck, setSubDeck] = useState('group_1_top_99');
  const [wordTier, setWordTier] = useState('tier_1_top_99');
  const [hskBlock, setHskBlock] = useState('all');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');

  // Order & Mode Toggles
  const [isRandomOrder, setIsRandomOrder] = useState(false);
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [studyMode, setStudyMode] = useState('cards'); // 'cards' | 'game'

  // Local-First Persistence: Character Reps & 5-Minute Daily Streak
  const [practiceCounts, setPracticeCounts] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('nihaomax_reps') || '{}');
    } catch {
      return {};
    }
  });

  const [streakState, setStreakState] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('nihaomax_streak') || '{}');
      const today = getTodayKey();
      if (saved.date !== today) {
        const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
        const keptStreak = saved.lastCompletedDate === yesterday ? saved.streak || 0 : 0;
        return { date: today, seconds: 0, streak: keptStreak, lastCompletedDate: saved.lastCompletedDate || null };
      }
      return {
        date: today,
        seconds: saved.seconds || 0,
        streak: saved.streak || 0,
        lastCompletedDate: saved.lastCompletedDate || null,
      };
    } catch {
      return { date: getTodayKey(), seconds: 0, streak: 0, lastCompletedDate: null };
    }
  });

  // Active 1-second timer (only counts while tab is visible)
  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      setStreakState((prev) => {
        const today = getTodayKey();
        const baseSeconds = prev.date === today ? prev.seconds : 0;
        const nextSeconds = baseSeconds + 1;
        let nextStreak = prev.streak;
        let nextCompleted = prev.lastCompletedDate;

        // Unlock daily streak at 5 minutes (300 seconds)
        if (nextSeconds >= 300 && prev.lastCompletedDate !== today) {
          nextStreak = (prev.streak || 0) + 1;
          nextCompleted = today;
        }

        const updated = {
          date: today,
          seconds: nextSeconds,
          streak: nextStreak,
          lastCompletedDate: nextCompleted,
        };
        localStorage.setItem('nihaomax_streak', JSON.stringify(updated));
        return updated;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const incrementPractice = (key) => {
    if (!key) return;
    setPracticeCounts((prev) => {
      const next = { ...prev, [key]: (prev[key] || 0) + 1 };
      localStorage.setItem('nihaomax_reps', JSON.stringify(next));
      return next;
    });
  };

  useEffect(() => {
    Promise.all([
      fetch('./data/nihaomax_db.json').then((r) => r.json()),
      fetch('./data/words_cards.json').then((r) => r.json()),
    ])
      .then(([charData, wordsData]) => {
        setDb(charData);
        setWordDb(wordsData);
      })
      .catch((err) => console.error('Failed to load offline databases:', err));
  }, []);

  const charLookup = useMemo(() => {
    if (!db) return {};
    const map = { ...(db.extra_chars || {}) };
    const allGroups = [
      ...db.frequency_groups.group_1_top_99,
      ...db.frequency_groups.group_2_next_400,
      ...db.frequency_groups.group_3_next_500,
    ];
    allGroups.forEach((item) => {
      map[item.hanzi] = item;
    });
    return map;
  }, [db]);

  // Build ordered deck list
  const orderedDeck = useMemo(() => {
    if (!db || !wordDb) return [];
    let list = [];

    if (deckCategory === 'words') {
      list = Array.isArray(wordDb) ? wordDb : wordDb[wordTier] || [];
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        list = list.filter(
          (w) =>
            w.word.includes(q) ||
            w.pinyin_display.toLowerCase().includes(q) ||
            w.meaning.toLowerCase().includes(q)
        );
      }
      return list;
    }

    if (deckCategory === 'freq') {
      list = db.frequency_groups[subDeck] || [];
    } else {
      const versionKey = deckCategory === 'hsk2' ? 'hsk_2_0' : 'hsk_3_0';
      const lvlData = db.hsk_1_to_3[versionKey]?.[subDeck];
      if (lvlData) {
        let chars = [];
        if (hskBlock === 'all' || hskBlock === 'a_to_e') {
          chars = chars.concat(lvlData.a_to_e_block.characters);
        }
        if (hskBlock === 'all' || hskBlock === 'f_to_z') {
          chars = chars.concat(lvlData.f_to_z_block.characters);
        }
        list = chars.map(
          (ch) =>
            charLookup[ch] || {
              hanzi: ch,
              rank: null,
              pinyin: ['—'],
              meaning: 'HSK Vocabulary Character',
              radical: '—',
              decomposition: '',
              etymology: null,
              examples: [],
            }
        );
      }
    }

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(
        (c) =>
          c.hanzi.includes(q) ||
          c.pinyin.some((p) => p.toLowerCase().includes(q)) ||
          (c.meaning && c.meaning.toLowerCase().includes(q))
      );
    }

    return list;
  }, [db, wordDb, deckCategory, subDeck, wordTier, hskBlock, searchQuery, charLookup]);

  // Apply Normal vs. Random Order
  const activeDeck = useMemo(() => {
    if (!isRandomOrder) return orderedDeck;
    const copy = [...orderedDeck];
    // Deterministic Fisher-Yates shuffle keyed by shuffleSeed
    let seed = shuffleSeed + 1;
    for (let i = copy.length - 1; i > 0; i--) {
      seed = (seed * 16807) % 2147483647;
      const j = seed % (i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }, [orderedDeck, isRandomOrder, shuffleSeed]);

  const currentItem = activeDeck[currentIndex] || activeDeck[0];

  if (!db || !wordDb) {
    return <div className="loading-screen">Loading NiHaoMax Offline Database...</div>;
  }

  const minsStudied = Math.floor(streakState.seconds / 60);
  const secsStudied = String(streakState.seconds % 60).padStart(2, '0');
  const goalReached = streakState.seconds >= 300;

  return (
    <div className="app-shell">
      {/* Top Bar with Daily 5-Min Streak & Reminder */}
      <header className="topbar">
        <div className="brand">
          <BookOpen size={22} className="brand-icon" />
          <h1>NiHaoMax</h1>
          <span className="badge-offline">100% Local-First</span>
        </div>

        <div className="habit-bar">
          <div
            className={goalReached ? 'streak-pill-done' : 'streak-pill'}
            title="Study at least 5 minutes daily to build your streak"
          >
            <Flame size={15} />
            <span>
              {streakState.streak}d Streak ({minsStudied}:{secsStudied} / 5:00)
            </span>
          </div>

          <button
            className="btn-secondary"
            onClick={() => downloadDailyReminderICS(19, 0)}
            title="Download a daily 7:00 PM calendar reminder (.ics) for your phone"
          >
            <Bell size={15} /> Daily Reminder
          </button>

          <div className="search-box">
            <Search size={16} />
            <input
              type="text"
              placeholder="Filter hanzi, word, pinyin..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentIndex(0);
              }}
            />
          </div>
        </div>
      </header>

      {/* Deck Category Tabs */}
      <section className="deck-controls">
        <div className="tab-group-row">
          <div className="tab-group">
            <button
              className={deckCategory === 'freq' ? 'tab-active' : 'tab'}
              onClick={() => { setDeckCategory('freq'); setSubDeck('group_1_top_99'); setCurrentIndex(0); }}
            >
              <Layers size={15} /> Top 999 Frequency
            </button>
            <button
              className={deckCategory === 'words' ? 'tab-active' : 'tab'}
              onClick={() => { setDeckCategory('words'); setCurrentIndex(0); }}
            >
              <Sparkles size={15} /> Word Decks
            </button>
            <button
              className={deckCategory === 'hsk2' ? 'tab-active' : 'tab'}
              onClick={() => { setDeckCategory('hsk2'); setSubDeck('level_1'); setCurrentIndex(0); }}
            >
              HSK 2.0 (1–3)
            </button>
            <button
              className={deckCategory === 'hsk3' ? 'tab-active' : 'tab'}
              onClick={() => { setDeckCategory('hsk3'); setSubDeck('level_1'); setCurrentIndex(0); }}
            >
              HSK 3.0 (1–3)
            </button>
          </div>

          {/* Order Toggle & Guess Game Toggle */}
          <div className="mode-controls">
            <button
              className={!isRandomOrder ? 'pill-active' : 'pill'}
              onClick={() => { setIsRandomOrder(false); setCurrentIndex(0); }}
              title="Show characters in standard rank/alphabetical order"
            >
              <ListOrdered size={14} /> Normal Order
            </button>
            <button
              className={isRandomOrder ? 'pill-active' : 'pill'}
              onClick={() => {
                setIsRandomOrder(true);
                setShuffleSeed((s) => s + 1);
                setCurrentIndex(0);
              }}
              title="Shuffle deck into random order"
            >
              <Shuffle size={14} /> Random Order
            </button>

            <span className="divider">|</span>

            <button
              className={studyMode === 'cards' ? 'pill-active' : 'pill'}
              onClick={() => setStudyMode('cards')}
            >
              Flashcards
            </button>
            <button
              className={studyMode === 'game' ? 'pill-active' : 'pill'}
              onClick={() => setStudyMode('game')}
            >
              <Gamepad2 size={14} /> Guess Game
            </button>
          </div>
        </div>

        {/* Sub-Deck Pills */}
        {deckCategory === 'freq' && (
          <div className="sub-tabs">
            <button
              className={subDeck === 'group_1_top_99' ? 'pill-active' : 'pill'}
              onClick={() => { setSubDeck('group_1_top_99'); setCurrentIndex(0); }}
            >
              Group 1: Top 99
            </button>
            <button
              className={subDeck === 'group_2_next_400' ? 'pill-active' : 'pill'}
              onClick={() => { setSubDeck('group_2_next_400'); setCurrentIndex(0); }}
            >
              Group 2: 100–499 (400)
            </button>
            <button
              className={subDeck === 'group_3_next_500' ? 'pill-active' : 'pill'}
              onClick={() => { setSubDeck('group_3_next_500'); setCurrentIndex(0); }}
            >
              Group 3: 500–999 (500)
            </button>
          </div>
        )}

        {deckCategory === 'words' && !Array.isArray(wordDb) && (
          <div className="sub-tabs">
            <button
              className={wordTier === 'curated' ? 'pill-active' : 'pill'}
              onClick={() => { setWordTier('curated'); setCurrentIndex(0); }}
            >
              Deep Mnemonics ({wordDb.curated?.length || 0})
            </button>
            <button
              className={wordTier === 'tier_1_top_99' ? 'pill-active' : 'pill'}
              onClick={() => { setWordTier('tier_1_top_99'); setCurrentIndex(0); }}
            >
              Top 99 Words ({wordDb.tier_1_top_99?.length || 0})
            </button>
            <button
              className={wordTier === 'tier_2_100_499' ? 'pill-active' : 'pill'}
              onClick={() => { setWordTier('tier_2_100_499'); setCurrentIndex(0); }}
            >
              100–499 Words ({wordDb.tier_2_100_499?.length || 0})
            </button>
            <button
              className={wordTier === 'tier_3_500_999' ? 'pill-active' : 'pill'}
              onClick={() => { setWordTier('tier_3_500_999'); setCurrentIndex(0); }}
            >
              500–999 Words ({wordDb.tier_3_500_999?.length || 0})
            </button>
          </div>
        )}

        {(deckCategory === 'hsk2' || deckCategory === 'hsk3') && (
          <div className="sub-tabs">
            {['level_1', 'level_2', 'level_3'].map((lvl, idx) => (
              <button
                key={lvl}
                className={subDeck === lvl ? 'pill-active' : 'pill'}
                onClick={() => { setSubDeck(lvl); setCurrentIndex(0); }}
              >
                HSK {idx + 1}
              </button>
            ))}
            <span className="divider">|</span>
            {[
              { id: 'all', label: 'All (A–Z)' },
              { id: 'a_to_e', label: 'Block A–E' },
              { id: 'f_to_z', label: 'Block F–Z' },
            ].map((blk) => (
              <button
                key={blk.id}
                className={hskBlock === blk.id ? 'pill-active' : 'pill'}
                onClick={() => { setHskBlock(blk.id); setCurrentIndex(0); }}
              >
                {blk.label}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Main Workspace: Either Guess Game or Flashcard Study */}
      {studyMode === 'game' ? (
        <QuizGame
          deck={activeDeck}
          isWordDeck={deckCategory === 'words'}
          onCorrectAnswer={incrementPractice}
        />
      ) : currentItem ? (
        <main className="workspace">
          <div className="card-panel">
            {deckCategory === 'words' ? (
              <WordCardView
                card={currentItem}
                practiceCount={practiceCounts[currentItem.word] || 0}
                onPracticeComplete={incrementPractice}
              />
            ) : (
              (() => {
                const { structure, parts } = parseDecomposition(currentItem.decomposition);
                const reps = practiceCounts[currentItem.hanzi] || 0;
                const charToneNotes = analyzeToneSandhi(
                  currentItem.hanzi,
                  currentItem.pinyin[0] || ''
                );

                return (
                  <>
                    <div className="card-header">
                      <div>
                        <span className="meta-tag">
                          {currentItem.rank ? `Freq #${currentItem.rank}` : 'HSK Core'}
                        </span>
                        {currentItem.hsk_level && (
                          <span className="meta-tag">HSK {currentItem.hsk_level}</span>
                        )}
                        <span className="meta-tag">Radical: {currentItem.radical || '—'}</span>
                      </div>

                      <button
                        className="reps-badge"
                        onClick={() => incrementPractice(currentItem.hanzi)}
                        title="Click to log +1 practice rep (auto-increments when you complete stroke quiz)"
                      >
                        <CheckCircle2 size={14} /> Trained: {reps}x
                      </button>
                    </div>

                    <div className="hero-row">
                      <StrokeCanvas
                        character={currentItem.hanzi}
                        size={190}
                        onPracticeComplete={incrementPractice}
                      />

                      <div className="hero-details">
                        <div className="pinyin-row">
                          <span className="pinyin-display">{currentItem.pinyin.join(' / ')}</span>
                          <button
                            className="btn-audio"
                            onClick={() => speakMandarin(currentItem.hanzi, 1.0)}
                            title="Listen to pronunciation"
                          >
                            <Volume2 size={16} /> Listen
                          </button>
                          <button
                            className="btn-audio-slow"
                            onClick={() => speakMandarin(currentItem.hanzi, 0.75)}
                            title="Slow pronunciation"
                          >
                            0.75x
                          </button>
                        </div>

                        <div className="meaning-display">{currentItem.meaning}</div>

                        {currentItem.pinyin.length > 1 && (
                          <div className="polyphonic-note">
                            <AlertTriangle size={13} /> Multi-reading character ({currentItem.pinyin.length} pronunciations depending on context)
                          </div>
                        )}

                        <div className="anatomy-box">
                          <h3>Component Analysis</h3>
                          <p><strong>Structure:</strong> {structure}</p>
                          <p>
                            <strong>Components:</strong>{' '}
                            {parts.length > 0 ? parts.join('  +  ') : currentItem.hanzi}
                          </p>
                          {currentItem.etymology && (
                            <p className="etymology-note">
                              <strong>Formation ({currentItem.etymology.type}):</strong>{' '}
                              {currentItem.etymology.hint ||
                                `Semantic: ${currentItem.etymology.semantic || '—'} | Phonetic: ${currentItem.etymology.phonetic || '—'}`}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* 2-4 Contextual Usage Examples */}
                    {currentItem.examples && currentItem.examples.length > 0 && (
                      <div className="examples-section">
                        <h3>Usage in Context ({currentItem.examples.length} Examples)</h3>
                        <div className="examples-grid">
                          {currentItem.examples.map((ex, idx) => {
                            const sandhi = analyzeToneSandhi(ex.word, ex.pinyin);
                            return (
                              <div key={idx} className="example-card">
                                <div className="example-top">
                                  <div>
                                    <span className="example-word">{ex.word}</span>
                                    <span className="example-pinyin">{ex.pinyin}</span>
                                  </div>
                                  <button
                                    className="btn-audio-mini"
                                    onClick={() => speakMandarin(ex.word, 0.9)}
                                    title="Listen to example"
                                  >
                                    <Volume2 size={14} />
                                  </button>
                                </div>
                                <div className="example-meaning">{ex.meaning}</div>
                                {sandhi.length > 0 && (
                                  <div className="example-sandhi">⚡ {sandhi[0]}</div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </>
                );
              })()
            )}

            {/* Shared Previous / Next Controls */}
            <div className="nav-footer">
              <button
                className="btn-nav"
                disabled={currentIndex === 0}
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              >
                <ChevronLeft size={18} /> Previous
              </button>
              <span className="counter">
                {currentIndex + 1} / {activeDeck.length}
              </span>
              <button
                className="btn-nav"
                disabled={currentIndex >= activeDeck.length - 1}
                onClick={() => setCurrentIndex((i) => Math.min(activeDeck.length - 1, i + 1))}
              >
                Next <ChevronRight size={18} />
              </button>
            </div>
          </div>

          {/* Right Sidebar Deck Grid with Mastery Color Coding */}
          <aside className="char-grid-panel">
            <div className="grid-header-row">
              <h3>
                {deckCategory === 'words'
                  ? `Word Deck (${activeDeck.length})`
                  : `Characters (${activeDeck.length})`}
              </h3>
              <span className="legend-text">🟢 3+x | 🔵 1-2x</span>
            </div>

            <div className={deckCategory === 'words' ? 'word-list' : 'char-grid'}>
              {activeDeck.map((item, idx) => {
                const key = deckCategory === 'words' ? item.word : item.hanzi;
                const reps = practiceCounts[key] || 0;
                const masteryClass =
                  reps >= 3 ? 'mastered-high' : reps >= 1 ? 'mastered-mid' : '';

                return deckCategory === 'words' ? (
                  <button
                    key={`${item.id}-${idx}`}
                    className={`${idx === currentIndex ? 'word-pill-active' : 'word-pill'} ${masteryClass}`}
                    onClick={() => setCurrentIndex(idx)}
                  >
                    <span className="wp-hanzi">{item.word}</span>
                    <span className="wp-meaning">
                      {item.meaning} {reps > 0 ? `(${reps}x)` : ''}
                    </span>
                  </button>
                ) : (
                  <button
                    key={`${item.hanzi}-${idx}`}
                    className={`${idx === currentIndex ? 'grid-cell-active' : 'grid-cell'} ${masteryClass}`}
                    onClick={() => setCurrentIndex(idx)}
                    title={`${item.hanzi} (${item.pinyin[0] || ''}) — Trained ${reps}x`}
                  >
                    {item.hanzi}
                  </button>
                );
              })}
            </div>
          </aside>
        </main>
      ) : (
        <div className="empty-state">No entries match your filter.</div>
      )}
    </div>
  );
}
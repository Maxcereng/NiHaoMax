import { useEffect, useMemo, useRef, useState } from 'react';
import StrokeCanvas from './components/StrokeCanvas';
import WordCardView from './components/WordCardView';
import QuizGame from './components/QuizGame';
import TextbookView from './components/TextbookView';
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
  FastForward,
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
  const [textbook2, setTextbook2] = useState(null);
  const [exercises2, setExercises2] = useState(null);

  // Navigation & Filter States
  const [deckCategory, setDeckCategory] = useState('freq');
  const [subDeck, setSubDeck] = useState('group_1_top_99');
  const [wordTier, setWordTier] = useState('curated');
  const [hskBlock, setHskBlock] = useState('all');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');

  // Order, Mode & Auto-Advance Toggles
  const [isRandomOrder, setIsRandomOrder] = useState(false);
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [studyMode, setStudyMode] = useState('cards');
  const [autoAdvance, setAutoAdvance] = useState(true);

  // Track which characters of a multi-character word have been drawn in current session
  const wordDrawnRef = useRef({});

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

  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      setStreakState((prev) => {
        const today = getTodayKey();
        const baseSeconds = prev.date === today ? prev.seconds : 0;
        const nextSeconds = baseSeconds + 1;
        let nextStreak = prev.streak;
        let nextCompleted = prev.lastCompletedDate;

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
      fetch('./data/textbook_expressway_2.json').then((r) => r.json()).catch(() => null),
      fetch('./data/exercises_expressway_2.json').then((r) => r.json()).catch(() => null),
    ])
      .then(([charData, wordsData, tb2Data, ex2Data]) => {
        setDb(charData);
        setWordDb(wordsData);
        setTextbook2(tb2Data);
        setExercises2(ex2Data);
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

  const jumpToCharacter = (targetChar) => {
    if (!db || !targetChar) return;
    const groups = [
      ['group_1_top_99', db.frequency_groups.group_1_top_99],
      ['group_2_next_400', db.frequency_groups.group_2_next_400],
      ['group_3_next_500', db.frequency_groups.group_3_next_500],
    ];
    for (const [grpKey, list] of groups) {
      const foundIdx = list.findIndex((c) => c.hanzi === targetChar);
      if (foundIdx !== -1) {
        setDeckCategory('freq');
        setSubDeck(grpKey);
        setIsRandomOrder(false);
        setSearchQuery('');
        setStudyMode('cards');
        setCurrentIndex(foundIdx);
        return;
      }
    }
    setSearchQuery(targetChar);
    setStudyMode('cards');
    setCurrentIndex(0);
  };

  const orderedDeck = useMemo(() => {
    if (!db || !wordDb || deckCategory === 'expressway2') return [];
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

  const activeDeck = useMemo(() => {
    if (!isRandomOrder) return orderedDeck;
    const copy = [...orderedDeck];
    let seed = shuffleSeed + 1;
    for (let i = copy.length - 1; i > 0; i--) {
      seed = (seed * 16807) % 2147483647;
      const j = seed % (i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }, [orderedDeck, isRandomOrder, shuffleSeed]);

  const currentItem = activeDeck[currentIndex] || activeDeck[0];

  // Reset multi-char word drawing progress when card changes
  useEffect(() => {
    wordDrawnRef.current = {};
  }, [currentIndex, deckCategory, subDeck, wordTier]);

  // Handle stroke quiz completion + auto-advance to next card
  const handleStrokeQuizSuccess = (completedChar) => {
    incrementPractice(completedChar);

    if (!autoAdvance || !currentItem) return;

    if (deckCategory === 'words') {
      wordDrawnRef.current[completedChar] = true;
      const wordChars = [...currentItem.word].filter((c) => '\u4e00' <= c && c <= '\u9fff');
      const allCharsDone = wordChars.every((c) => wordDrawnRef.current[c]);
      if (allCharsDone) {
        incrementPractice(currentItem.word);
        setTimeout(() => {
          setCurrentIndex((i) => (i < activeDeck.length - 1 ? i + 1 : 0));
        }, 950);
      }
    } else {
      setTimeout(() => {
        setCurrentIndex((i) => (i < activeDeck.length - 1 ? i + 1 : 0));
      }, 900);
    }
  };

  if (!db || !wordDb) {
    return <div className="loading-screen">Loading NiHaoMax Offline Database...</div>;
  }

  const minsStudied = Math.floor(streakState.seconds / 60);
  const secsStudied = String(streakState.seconds % 60).padStart(2, '0');
  const goalReached = streakState.seconds >= 300;

  return (
    <div className="app-shell">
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
            <button
              className={deckCategory === 'expressway2' ? 'tab-active' : 'tab'}
              onClick={() => { setDeckCategory('expressway2'); setCurrentIndex(0); }}
            >
              Expressway 2
            </button>
          </div>

          {deckCategory !== 'expressway2' && (
            <div className="mode-controls">
              <button
                className={!isRandomOrder ? 'pill-active' : 'pill'}
                onClick={() => { setIsRandomOrder(false); setCurrentIndex(0); }}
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
              >
                <Shuffle size={14} /> Random Order
              </button>

              <span className="divider">|</span>

              <button
                className={autoAdvance ? 'pill-active' : 'pill'}
                onClick={() => setAutoAdvance((v) => !v)}
                title="Automatically jump to the next character after finishing stroke practice"
              >
                <FastForward size={13} /> Auto-Next: {autoAdvance ? 'ON' : 'OFF'}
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
          )}
        </div>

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

      {deckCategory === 'expressway2' ? (
        <TextbookView
          textbookData={textbook2}
          exercisesData={exercises2}
          charLookup={charLookup}
        />
      ) : studyMode === 'game' ? (
        <QuizGame
          deck={activeDeck}
          isWordDeck={deckCategory === 'words'}
          charLookup={charLookup}
          onCorrectAnswer={incrementPractice}
        />
      ) : currentItem ? (
        <main className="workspace">
          <div className="card-panel">
            {deckCategory === 'words' ? (
              <WordCardView
                card={currentItem}
                practiceCount={practiceCounts[currentItem.word] || 0}
                onPracticeComplete={handleStrokeQuizSuccess}
              />
            ) : (
              (() => {
                const { structure, parts } = parseDecomposition(currentItem.decomposition);
                const reps = practiceCounts[currentItem.hanzi] || 0;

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
                        title="Click to log +1 practice rep"
                      >
                        <CheckCircle2 size={14} /> Trained: {reps}x
                      </button>
                    </div>

                    <div className="hero-row">
                      <StrokeCanvas
                        character={currentItem.hanzi}
                        size={190}
                        onPracticeComplete={handleStrokeQuizSuccess}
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
                          <h3>Radical, Semantic & Phonetic Analysis</h3>
                          <p>
                            <strong>Structure:</strong> {structure} &nbsp;|&nbsp;{' '}
                            <strong>Components:</strong>{' '}
                            {parts.length > 0 ? parts.join(' + ') : currentItem.hanzi}
                          </p>

                          {currentItem.linguistic_breakdown && (
                            <>
                              <p>
                                <strong>Radical (部首):</strong>{' '}
                                <span className="char-highlight">{currentItem.linguistic_breakdown.radical}</span>
                                {currentItem.linguistic_breakdown.radical_meaning
                                  ? ` — "${currentItem.linguistic_breakdown.radical_meaning}"`
                                  : ''}
                              </p>

                              {currentItem.linguistic_breakdown.semantic_component && (
                                <p>
                                  <strong>Semantic Component (意符 — Meaning):</strong>{' '}
                                  <span className="char-highlight">
                                    {currentItem.linguistic_breakdown.semantic_component}
                                  </span>
                                  {currentItem.linguistic_breakdown.semantic_meaning
                                    ? ` (${currentItem.linguistic_breakdown.semantic_meaning})`
                                    : ''}
                                </p>
                              )}

                              {currentItem.linguistic_breakdown.phonetic_component && (
                                <p>
                                  <strong>Phonetic Component (声符 — Sound):</strong>{' '}
                                  <span className="char-highlight">
                                    {currentItem.linguistic_breakdown.phonetic_component}
                                  </span>
                                  {currentItem.linguistic_breakdown.phonetic_pinyin
                                    ? ` [${currentItem.linguistic_breakdown.phonetic_pinyin}]`
                                    : ''}
                                  {currentItem.linguistic_breakdown.phonetic_meaning
                                    ? ` — "${currentItem.linguistic_breakdown.phonetic_meaning}"`
                                    : ''}
                                </p>
                              )}

                              {currentItem.linguistic_breakdown.hint && (
                                <p className="etymology-note">
                                  <strong>Formation ({currentItem.linguistic_breakdown.formation_type}):</strong>{' '}
                                  {currentItem.linguistic_breakdown.hint}
                                </p>
                              )}

                              {currentItem.linguistic_breakdown.phonetic_series?.length > 0 && (
                                <div className="phonetic-series-row">
                                  <span className="series-label">Same Phonetic Family:</span>
                                  {currentItem.linguistic_breakdown.phonetic_series.map((sib) => (
                                    <button
                                      key={sib}
                                      className="series-pill"
                                      onClick={() => jumpToCharacter(sib)}
                                      title={`Jump to ${sib}`}
                                    >
                                      {sib}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    </div>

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
import { useEffect, useMemo, useState } from 'react';
import StrokeCanvas from './components/StrokeCanvas';
import WordCardView from './components/WordCardView';
import { BookOpen, Layers, ChevronLeft, ChevronRight, Search, Sparkles } from 'lucide-react';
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

export default function App() {
  const [db, setDb] = useState(null);
  const [wordCards, setWordCards] = useState([]);
  const [deckCategory, setDeckCategory] = useState('words'); // 'words' | 'freq' | 'hsk2' | 'hsk3'
  const [subDeck, setSubDeck] = useState('group_1_top_99');
  const [hskBlock, setHskBlock] = useState('all');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    Promise.all([
      fetch('./data/nihaomax_db.json').then((r) => r.json()),
      fetch('./data/words_cards.json').then((r) => r.json()),
    ])
      .then(([charData, wordsData]) => {
        setDb(charData);
        setWordCards(wordsData);
      })
      .catch((err) => console.error('Failed to load offline databases:', err));
  }, []);

  const charLookup = useMemo(() => {
    if (!db) return {};
    const map = {};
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

  const activeDeck = useMemo(() => {
    if (!db) return [];
    let list = [];

    if (deckCategory === 'words') {
      list = wordCards;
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
  }, [db, wordCards, deckCategory, subDeck, hskBlock, searchQuery, charLookup]);

  const currentItem = activeDeck[currentIndex] || activeDeck[0];

  if (!db) {
    return <div className="loading-screen">Loading NiHaoMax Offline Database...</div>;
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <BookOpen size={22} className="brand-icon" />
          <h1>NiHaoMax</h1>
          <span className="badge-offline">100% Local-First</span>
        </div>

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
      </header>

      {/* Deck Category Tabs */}
      <section className="deck-controls">
        <div className="tab-group">
          <button
            className={deckCategory === 'words' ? 'tab-active' : 'tab'}
            onClick={() => { setDeckCategory('words'); setCurrentIndex(0); }}
          >
            <Sparkles size={15} /> Word Cards ({wordCards.length})
          </button>
          <button
            className={deckCategory === 'freq' ? 'tab-active' : 'tab'}
            onClick={() => { setDeckCategory('freq'); setSubDeck('group_1_top_99'); setCurrentIndex(0); }}
          >
            <Layers size={15} /> Top 999 Frequency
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

      {/* Main Workspace */}
      {currentItem ? (
        <main className="workspace">
          <div className="card-panel">
            {deckCategory === 'words' ? (
              <WordCardView card={currentItem} />
            ) : (
              (() => {
                const { structure, parts } = parseDecomposition(currentItem.decomposition);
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
                      <span className="counter">
                        {currentIndex + 1} / {activeDeck.length}
                      </span>
                    </div>

                    <div className="hero-row">
                      <StrokeCanvas character={currentItem.hanzi} size={190} />

                      <div className="hero-details">
                        <div className="pinyin-display">{currentItem.pinyin.join(' / ')}</div>
                        <div className="meaning-display">{currentItem.meaning}</div>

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

          {/* Right Sidebar Deck Grid */}
          <aside className="char-grid-panel">
            <h3>
              {deckCategory === 'words'
                ? `Word Deck (${activeDeck.length})`
                : `Deck Characters (${activeDeck.length})`}
            </h3>
            <div className={deckCategory === 'words' ? 'word-list' : 'char-grid'}>
              {activeDeck.map((item, idx) =>
                deckCategory === 'words' ? (
                  <button
                    key={item.id}
                    className={idx === currentIndex ? 'word-pill-active' : 'word-pill'}
                    onClick={() => setCurrentIndex(idx)}
                  >
                    <span className="wp-hanzi">{item.word}</span>
                    <span className="wp-meaning">{item.meaning}</span>
                  </button>
                ) : (
                  <button
                    key={`${item.hanzi}-${idx}`}
                    className={idx === currentIndex ? 'grid-cell-active' : 'grid-cell'}
                    onClick={() => setCurrentIndex(idx)}
                    title={`${item.hanzi} (${item.pinyin[0] || ''})`}
                  >
                    {item.hanzi}
                  </button>
                )
              )}
            </div>
          </aside>
        </main>
      ) : (
        <div className="empty-state">No entries match your filter.</div>
      )}
    </div>
  );
}
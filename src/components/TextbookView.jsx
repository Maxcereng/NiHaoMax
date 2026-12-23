import { useMemo, useState } from 'react';
import {
  Volume2,
  CheckCircle2,
  XCircle,
  BookOpen,
  PenTool,
  Gamepad2,
  List,
  RotateCcw,
} from 'lucide-react';
import { speakMandarin } from '../utils/speechAndTones';
import QuizGame from './QuizGame';

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function TextbookView({ textbookData, exercisesData, charLookup = {} }) {
  const lessons =
    textbookData?.textbook_expressway_to_chinese_2?.lessons ||
    textbookData?.textbook_expressway_2?.lessons ||
    [];

  const [selectedLessonNum, setSelectedLessonNum] = useState(1);
  // 'vocab' | 'grammar'
  const [windowMode, setWindowMode] = useState('vocab');
  // 'all' | 'dictation'
  const [vocabTab, setVocabTab] = useState('all');
  // 'list' | 'quiz'
  const [vocabViewMode, setVocabViewMode] = useState('list');

  // Exercise state keyed by `${lessonNum}-${lpIdx}-${exIdx}`
  const [inputs, setInputs] = useState({});
  const [checked, setChecked] = useState({});

  // Dictation Pinyin -> Hanzi Quiz state
  const [dictIdx, setDictIdx] = useState(0);
  const [dictInput, setDictInput] = useState('');
  const [dictResult, setDictResult] = useState(null); // true | false | null
  const [dictScore, setDictScore] = useState({ correct: 0, total: 0, streak: 0 });
  const [dictSeed, setDictSeed] = useState(0);

  const currentLesson = useMemo(
    () => lessons.find((l) => l.lesson_number === selectedLessonNum) || lessons[0],
    [lessons, selectedLessonNum]
  );

  const lessonExercises = exercisesData?.lessons?.[String(selectedLessonNum)] || [];

  const getMetaBadge = (wordObj) => {
    const firstChar = wordObj.characters?.[0] || wordObj.hanzi?.[0];
    const ref = charLookup[wordObj.hanzi] || charLookup[firstChar];
    if (!ref) return null;
    return {
      rank: ref.rank || null,
      hsk: ref.hsk_level || null,
    };
  };

  // Convert lesson new_words to QuizGame's word-deck format
  const allVocabQuizDeck = useMemo(() => {
    if (!currentLesson?.new_words) return [];
    return currentLesson.new_words.map((item, idx) => ({
      id: `tb2_l${currentLesson.lesson_number}_w${idx}`,
      word: item.hanzi.replace(/[…,，.。]/g, ''),
      pinyin_display: item.pinyin,
      meaning: item.meaning,
      examples: [],
    }));
  }, [currentLesson]);

  // Shuffled dictation queue for Pinyin -> Hanzi quiz
  const dictationQueue = useMemo(() => {
    const raw = currentLesson?.dictation_characters || [];
    if (raw.length === 0) return [];
    return shuffleArray(raw);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentLesson, dictSeed]);

  const currentDictItem = dictationQueue[dictIdx] || dictationQueue[0];

  const handleLessonChange = (num) => {
    setSelectedLessonNum(num);
    setDictIdx(0);
    setDictInput('');
    setDictResult(null);
    setDictScore({ correct: 0, total: 0, streak: 0 });
  };

  const handleVocabTabChange = (tab) => {
    setVocabTab(tab);
    setDictIdx(0);
    setDictInput('');
    setDictResult(null);
  };

  const handleCheck = (key, validAnswers) => {
    const userVal = (inputs[key] || '').trim().replace(/\s+/g, '');
    const isCorrect = validAnswers.some(
      (ans) => ans.trim().replace(/\s+/g, '') === userVal
    );
    setChecked((prev) => ({ ...prev, [key]: isCorrect }));
  };

  const handleDictCheck = () => {
    if (!currentDictItem) return;
    const cleanTarget = currentDictItem.hanzi.replace(/[…,，.。\s]/g, '');
    const cleanUser = dictInput.trim().replace(/[…,，.。\s]/g, '');
    const isCorrect = cleanUser === cleanTarget;

    setDictResult(isCorrect);
    setDictScore((prev) => ({
      correct: prev.correct + (isCorrect ? 1 : 0),
      total: prev.total + 1,
      streak: isCorrect ? prev.streak + 1 : 0,
    }));
  };

  const handleDictNext = () => {
    setDictInput('');
    setDictResult(null);
    setDictIdx((i) => (i + 1 < dictationQueue.length ? i + 1 : 0));
  };

  const handleDictRestart = () => {
    setDictSeed((s) => s + 1);
    setDictIdx(0);
    setDictInput('');
    setDictResult(null);
    setDictScore({ correct: 0, total: 0, streak: 0 });
  };

  if (!currentLesson) {
    return <div className="empty-state">No textbook data loaded.</div>;
  }

  const vocabList =
    vocabTab === 'all'
      ? currentLesson.new_words || []
      : currentLesson.dictation_characters || [];

  return (
    <div className="textbook-shell">
      {/* Lesson Selector Bar */}
      <div className="sub-tabs" style={{ marginBottom: '0.9rem' }}>
        {lessons.map((l) => (
          <button
            key={l.lesson_number}
            className={selectedLessonNum === l.lesson_number ? 'pill-active' : 'pill'}
            onClick={() => handleLessonChange(l.lesson_number)}
          >
            L{l.lesson_number}
          </button>
        ))}
      </div>

      {/* Main Window Switch: Vocabulary vs Language Points & Exercises */}
      <div className="tab-group" style={{ marginBottom: '1rem' }}>
        <button
          className={windowMode === 'vocab' ? 'tab-active' : 'tab'}
          onClick={() => setWindowMode('vocab')}
        >
          <BookOpen size={15} /> Vocabulary
        </button>
        <button
          className={windowMode === 'grammar' ? 'tab-active' : 'tab'}
          onClick={() => setWindowMode('grammar')}
        >
          <PenTool size={15} /> Language Points & Exercises
        </button>
      </div>

      {/* Lesson Title (when present in textbook JSON) */}
      {(currentLesson.title_zh || currentLesson.title_en) && (
        <div className="card-panel" style={{ marginBottom: '1rem', padding: '0.9rem 1.2rem' }}>
          <h2 style={{ margin: 0 }}>{currentLesson.title_zh}</h2>
          {currentLesson.title_en && (
            <p style={{ margin: '0.2rem 0 0', color: 'var(--muted)' }}>{currentLesson.title_en}</p>
          )}
        </div>
      )}

      {windowMode === 'vocab' ? (
        <div className="card-panel">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.6rem',
              marginBottom: '1rem',
            }}
          >
            <div className="sub-tabs" style={{ margin: 0 }}>
              <button
                className={vocabTab === 'all' ? 'pill-active' : 'pill'}
                onClick={() => handleVocabTabChange('all')}
              >
                All Vocabs ({currentLesson.new_words?.length || 0})
              </button>
              <button
                className={vocabTab === 'dictation' ? 'pill-active' : 'pill'}
                onClick={() => handleVocabTabChange('dictation')}
              >
                Dictations ({currentLesson.dictation_characters?.length || 0})
              </button>
            </div>

            <div className="sub-tabs" style={{ margin: 0 }}>
              <button
                className={vocabViewMode === 'list' ? 'pill-active' : 'pill'}
                onClick={() => setVocabViewMode('list')}
              >
                <List size={14} /> List
              </button>
              <button
                className={vocabViewMode === 'quiz' ? 'pill-active' : 'pill'}
                onClick={() => setVocabViewMode('quiz')}
              >
                <Gamepad2 size={14} />{' '}
                {vocabTab === 'dictation' ? 'Hanzi Quiz (Pinyin → Hanzi)' : 'Vocab Quiz'}
              </button>
            </div>
          </div>

          {vocabList.length === 0 ? (
            <div className="empty-state">
              No dictation characters recorded for Lesson {currentLesson.lesson_number}.
            </div>
          ) : vocabViewMode === 'quiz' && vocabTab === 'all' ? (
            <QuizGame
              deck={allVocabQuizDeck}
              isWordDeck={true}
              charLookup={charLookup}
              onCorrectAnswer={() => {}}
            />
          ) : vocabViewMode === 'quiz' && vocabTab === 'dictation' && currentDictItem ? (
            <div style={{ maxWidth: '540px', margin: '0 auto', textAlign: 'center' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '0.9rem',
                  fontSize: '0.9rem',
                }}
              >
                <span className="meta-tag">
                  Score: {dictScore.correct} / {dictScore.total}
                </span>
                <span className="meta-tag">Streak: {dictScore.streak}</span>
                <span className="meta-tag">
                  Card {dictIdx + 1} / {dictationQueue.length}
                </span>
              </div>

              <div className="example-card" style={{ padding: '1.5rem 1.2rem' }}>
                <div style={{ fontSize: '2rem', fontWeight: 700, color: 'var(--accent)' }}>
                  {currentDictItem.pinyin}
                </div>
                <div style={{ marginTop: '0.45rem', color: 'var(--muted)', fontSize: '1rem' }}>
                  {currentDictItem.meaning}
                </div>

                <button
                  className="btn-audio"
                  style={{ marginTop: '0.85rem' }}
                  onClick={() => speakMandarin(currentDictItem.hanzi.replace(/[….]/g, ''), 0.85)}
                >
                  <Volume2 size={16} /> Audio Hint
                </button>

                <div
                  style={{
                    marginTop: '1.2rem',
                    display: 'flex',
                    gap: '0.5rem',
                    justifyContent: 'center',
                    flexWrap: 'wrap',
                  }}
                >
                  <input
                    type="text"
                    placeholder="Type the Hanzi..."
                    value={dictInput}
                    onChange={(e) => setDictInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        if (dictResult === null) handleDictCheck();
                        else handleDictNext();
                      }
                    }}
                    style={{
                      padding: '0.55rem 0.85rem',
                      fontSize: '1.2rem',
                      borderRadius: '8px',
                      border: '1px solid var(--border)',
                      background: 'transparent',
                      color: 'inherit',
                      textAlign: 'center',
                      minWidth: '200px',
                    }}
                  />
                  {dictResult === null ? (
                    <button className="pill-active" onClick={handleDictCheck}>
                      Check
                    </button>
                  ) : (
                    <button className="pill-active" onClick={handleDictNext}>
                      Next →
                    </button>
                  )}
                </div>

                {dictResult !== null && (
                  <div
                    style={{
                      marginTop: '1rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.45rem',
                      fontSize: '1.05rem',
                    }}
                  >
                    {dictResult ? (
                      <CheckCircle2 size={18} color="#22c55e" />
                    ) : (
                      <XCircle size={18} color="#ef4444" />
                    )}
                    <span>
                      {dictResult
                        ? `Correct! ${currentDictItem.hanzi}`
                        : `Expected: ${currentDictItem.hanzi}`}
                    </span>
                  </div>
                )}
              </div>

              <button
                className="btn-secondary"
                style={{ marginTop: '0.9rem' }}
                onClick={handleDictRestart}
              >
                <RotateCcw size={14} /> Shuffle & Restart
              </button>
            </div>
          ) : (
            <div className="examples-grid">
              {vocabList.map((item, idx) => {
                const badge = getMetaBadge(item);
                return (
                  <div key={`${item.hanzi}-${idx}`} className="example-card">
                    <div className="example-top">
                      <div>
                        <span className="example-word" style={{ fontSize: '1.25rem' }}>
                          {item.hanzi}
                        </span>
                        <span className="example-pinyin" style={{ marginLeft: '0.5rem' }}>
                          {item.pinyin}
                        </span>
                      </div>
                      <button
                        className="btn-audio-mini"
                        onClick={() => speakMandarin(item.hanzi.replace(/[….]/g, ''), 0.9)}
                        title="Listen"
                      >
                        <Volume2 size={14} />
                      </button>
                    </div>
                    <div className="example-meaning" style={{ marginTop: '0.3rem' }}>
                      {item.pos && (
                        <span className="meta-tag" style={{ marginRight: '0.4rem' }}>
                          {item.pos}
                        </span>
                      )}
                      {item.meaning}
                    </div>
                    {badge && (badge.rank || badge.hsk) && (
                      <div style={{ marginTop: '0.4rem', display: 'flex', gap: '0.35rem' }}>
                        {badge.rank && <span className="meta-tag">Freq #{badge.rank}</span>}
                        {badge.hsk && <span className="meta-tag">HSK {badge.hsk}</span>}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
          {(currentLesson.language_points || []).map((lp, lpIdx) => {
            const lpDrills = lessonExercises.filter(
              (ex) => ex.language_point_index === lpIdx
            );
            return (
              <div key={lpIdx} className="card-panel">
                <h3 style={{ marginTop: 0 }}>{lp.title}</h3>
                <p>
                  <span className="meta-tag">Pattern</span> <strong>{lp.pattern}</strong>
                </p>
                <p style={{ color: 'var(--muted)', lineHeight: 1.5 }}>{lp.explanation}</p>

                <div className="examples-grid" style={{ marginTop: '0.75rem' }}>
                  {(lp.examples || []).map((ex, i) => (
                    <div key={i} className="example-card">
                      <div className="example-top">
                        <div>
                          <span className="example-word">{ex.zh}</span>
                          <div className="example-pinyin">{ex.pinyin}</div>
                        </div>
                        <button
                          className="btn-audio-mini"
                          onClick={() => speakMandarin(ex.zh, 0.9)}
                        >
                          <Volume2 size={14} />
                        </button>
                      </div>
                      <div className="example-meaning">{ex.en}</div>
                    </div>
                  ))}
                </div>

                {lpDrills.length > 0 && (
                  <div style={{ marginTop: '1.1rem', paddingTop: '0.9rem', borderTop: '1px dashed var(--border)' }}>
                    <h4 style={{ margin: '0 0 0.65rem' }}>Fill-in-the-Blank Drills</h4>
                    {lpDrills.map((drill, dIdx) => {
                      const key = `${selectedLessonNum}-${lpIdx}-${dIdx}`;
                      const result = checked[key];
                      return (
                        <div key={key} className="example-card" style={{ marginBottom: '0.6rem' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                            <span className="meta-tag">Tier {drill.tier} · {drill.type}</span>
                          </div>
                          <div style={{ fontSize: '1.05rem', marginBottom: '0.25rem' }}>{drill.prompt_zh}</div>
                          <div style={{ fontSize: '0.85rem', color: 'var(--muted)', marginBottom: '0.45rem' }}>
                            Cue: {drill.hint_en}
                          </div>
                          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <input
                              type="text"
                              placeholder="Type Chinese answer..."
                              value={inputs[key] || ''}
                              onChange={(e) => setInputs((p) => ({ ...p, [key]: e.target.value }))}
                              style={{ padding: '0.35rem 0.6rem', borderRadius: '6px', border: '1px solid var(--border)', background: 'transparent', color: 'inherit' }}
                            />
                            <button
                              className="pill-active"
                              onClick={() => handleCheck(key, drill.answers)}
                            >
                              Check
                            </button>
                          </div>
                          {result !== undefined && (
                            <div style={{ marginTop: '0.45rem', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                              {result ? (
                                <CheckCircle2 size={15} color="#22c55e" />
                              ) : (
                                <XCircle size={15} color="#ef4444" />
                              )}
                              <span>
                                {result
                                  ? `Correct! `
                                  : `Answer: ${drill.answers[0]}. `}
                                {drill.explanation}
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
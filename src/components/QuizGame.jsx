import { useEffect, useState } from 'react';
import StrokeCanvas from './StrokeCanvas';
import { speakMandarin } from '../utils/speechAndTones';
import { Volume2, Trophy, ArrowRight, PenTool } from 'lucide-react';

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function formatPinyin(item, isWordDeck) {
  if (!item) return '—';
  if (isWordDeck) return item.pinyin_display || '';
  if (Array.isArray(item.pinyin)) return item.pinyin.join(' / ');
  return String(item.pinyin || '—');
}

export default function QuizGame({ deck, isWordDeck = false, charLookup = {}, onCorrectAnswer }) {
  const [questions, setQuestions] = useState([]);
  const [qIndex, setQIndex] = useState(0);
  const [options, setOptions] = useState([]);
  const [selectedIdx, setSelectedIdx] = useState(null);
  const [completedChars, setCompletedChars] = useState({});
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  // 'hanzi_to_meaning' | 'meaning_to_hanzi' | 'draw_strokes'
  const [direction, setDirection] = useState('hanzi_to_meaning');

  useEffect(() => {
    if (!deck || deck.length < 4) return;
    setQuestions(shuffleArray(deck));
    setQIndex(0);
    setScore(0);
    setStreak(0);
    setSelectedIdx(null);
    setCompletedChars({});
  }, [deck]);

  const currentTarget = questions[qIndex];

  useEffect(() => {
    if (!currentTarget || !deck || deck.length < 4) return;
    const targetKey = isWordDeck ? currentTarget.word : currentTarget.hanzi;
    const distractors = shuffleArray(
      deck.filter((item) => (isWordDeck ? item.word : item.hanzi) !== targetKey)
    ).slice(0, 3);

    setOptions(shuffleArray([currentTarget, ...distractors]));
    setSelectedIdx(null);
    setCompletedChars({});
  }, [currentTarget, deck, isWordDeck, direction]);

  if (!deck || deck.length < 4) {
    return (
      <div className="empty-state">
        Need at least 4 items in the current deck filter to start the Guess Game.
      </div>
    );
  }

  if (!currentTarget) return null;

  const targetHanzi = isWordDeck ? currentTarget.word : currentTarget.hanzi;
  const targetPinyin = formatPinyin(currentTarget, isWordDeck);
  const targetMeaning = currentTarget.meaning || 'HSK Character';
  const targetChars = [...(targetHanzi || '')].filter((ch) => '\u4e00' <= ch && ch <= '\u9fff');

  // Collect 2-4 short example usages/sentences for the current item
  const getExamples = () => {
    const list = [];
    if (isWordDeck && currentTarget.micro_context) {
      list.push({
        word: `${currentTarget.micro_context.hanzi_before}${currentTarget.micro_context.hanzi_target}${currentTarget.micro_context.hanzi_after}`,
        pinyin: currentTarget.micro_context.pinyin,
        meaning: currentTarget.micro_context.meaning,
      });
    }
    if (Array.isArray(currentTarget.examples) && currentTarget.examples.length > 0) {
      for (const ex of currentTarget.examples) {
        if (list.length < 4 && !list.some((x) => x.word === ex.word)) {
          list.push(ex);
        }
      }
    }
    if (list.length < 2) {
      for (const ch of targetChars) {
        const cEx = charLookup[ch]?.examples || [];
        for (const ex of cEx) {
          if (list.length < 4 && !list.some((x) => x.word === ex.word)) {
            list.push(ex);
          }
        }
      }
    }
    return list.slice(0, 4);
  };

  const handleChoice = (opt, idx) => {
    if (selectedIdx !== null) return;
    setSelectedIdx(idx);

    const optHanzi = isWordDeck ? opt.word : opt.hanzi;
    const isCorrect = optHanzi === targetHanzi;

    speakMandarin(targetHanzi, 0.95);

    if (isCorrect) {
      setScore((s) => s + 1);
      setStreak((st) => st + 1);
      if (onCorrectAnswer) onCorrectAnswer(targetHanzi);
    } else {
      setStreak(0);
    }
  };

  const handleStrokeCharDone = (ch) => {
    setCompletedChars((prev) => {
      const updated = { ...prev, [ch]: true };
      const allDone = targetChars.every((c) => updated[c]);
      if (allDone && selectedIdx === null) {
        setSelectedIdx(0);
        setScore((s) => s + 1);
        setStreak((st) => st + 1);
        speakMandarin(targetHanzi, 0.95);
        if (onCorrectAnswer) onCorrectAnswer(targetHanzi);
      }
      return updated;
    });
  };

  const nextQuestion = () => {
    if (qIndex + 1 >= questions.length) {
      setQuestions(shuffleArray(deck));
      setQIndex(0);
    } else {
      setQIndex((i) => i + 1);
    }
  };

  const examples = getExamples();

  return (
    <div className="quiz-container">
      <div className="quiz-topbar">
        <div className="quiz-stats">
          <span className="meta-tag">
            <Trophy size={13} /> Score: {score} / {qIndex + (selectedIdx !== null ? 1 : 0)}
          </span>
          <span className="meta-tag">Streak: {streak}🔥</span>
        </div>

        <div className="quiz-mode-switch">
          <button
            className={direction === 'hanzi_to_meaning' ? 'pill-active' : 'pill'}
            onClick={() => setDirection('hanzi_to_meaning')}
          >
            Hanzi → Meaning
          </button>
          <button
            className={direction === 'meaning_to_hanzi' ? 'pill-active' : 'pill'}
            onClick={() => setDirection('meaning_to_hanzi')}
          >
            Meaning → Hanzi
          </button>
          <button
            className={direction === 'draw_strokes' ? 'pill-active' : 'pill'}
            onClick={() => setDirection('draw_strokes')}
          >
            <PenTool size={13} /> Draw Strokes
          </button>
        </div>
      </div>

      {/* Prompt Box */}
      <div className="quiz-prompt-box">
        {direction === 'hanzi_to_meaning' && (
          <>
            <div className="quiz-big-hanzi">{targetHanzi}</div>
            <button
              className="btn-audio"
              onClick={() => speakMandarin(targetHanzi, 0.9)}
              title="Hear pronunciation hint"
            >
              <Volume2 size={15} /> Audio Hint
            </button>
          </>
        )}

        {direction === 'meaning_to_hanzi' && (
          <>
            <div className="quiz-prompt-meaning">{targetMeaning}</div>
            <div className="quiz-prompt-pinyin">{targetPinyin}</div>
            <button className="btn-audio" onClick={() => speakMandarin(targetHanzi, 0.9)}>
              <Volume2 size={15} /> Hear Word
            </button>
          </>
        )}

        {direction === 'draw_strokes' && (
          <>
            <div className="quiz-prompt-meaning">{targetMeaning}</div>
            <div className="quiz-prompt-pinyin">{targetPinyin}</div>
            <button className="btn-audio" onClick={() => speakMandarin(targetHanzi, 0.9)}>
              <Volume2 size={15} /> Hear Pronunciation
            </button>

            <div className="multi-stroke-row" style={{ justifyContent: 'center', marginTop: '0.75rem' }}>
              {targetChars.map((ch, idx) => (
                <StrokeCanvas
                  key={`${targetHanzi}-${ch}-${idx}-${qIndex}`}
                  character={ch}
                  size={175}
                  defaultMode="quiz"
                  hideOutline={true}
                  onPracticeComplete={handleStrokeCharDone}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {/* Multiple Choice Options */}
      {direction !== 'draw_strokes' && (
        <div className="quiz-options-grid">
          {options.map((opt, idx) => {
            const optHanzi = isWordDeck ? opt.word : opt.hanzi;
            const optPinyin = formatPinyin(opt, isWordDeck);
            const isCorrect = optHanzi === targetHanzi;

            let btnClass = 'quiz-option';
            if (selectedIdx !== null) {
              if (isCorrect) btnClass = 'quiz-option-correct';
              else if (idx === selectedIdx) btnClass = 'quiz-option-wrong';
            }

            return (
              <button
                key={`${optHanzi}-${idx}`}
                className={btnClass}
                onClick={() => handleChoice(opt, idx)}
              >
                {direction === 'hanzi_to_meaning' ? (
                  <>
                    <span className="opt-pinyin">{optPinyin}</span>
                    <span className="opt-meaning">{opt.meaning || 'HSK Character'}</span>
                  </>
                ) : (
                  <span className="opt-hanzi">{optHanzi}</span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Post-Answer Reveal + 2-4 Short Usage Examples */}
      {selectedIdx !== null && (
        <div className="quiz-reveal-panel">
          <div className="quiz-footer">
            <div className="quiz-reveal">
              <strong>{targetHanzi}</strong> ({targetPinyin}) — {targetMeaning}
            </div>
            <button className="btn-active" onClick={nextQuestion}>
              Next Question <ArrowRight size={16} />
            </button>
          </div>

          {examples.length > 0 && (
            <div className="examples-section" style={{ marginTop: '0.9rem' }}>
              <h3>Examples in Context ({examples.length})</h3>
              <div className="examples-grid">
                {examples.map((ex, i) => (
                  <div key={i} className="example-card">
                    <div className="example-top">
                      <div>
                        <span className="example-word">{ex.word}</span>
                        <span className="example-pinyin">{ex.pinyin}</span>
                      </div>
                      <button
                        className="btn-audio-mini"
                        onClick={() => speakMandarin(ex.word, 0.9)}
                        title="Listen"
                      >
                        <Volume2 size={13} />
                      </button>
                    </div>
                    <div className="example-meaning">{ex.meaning}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
import { useEffect, useState } from 'react';
import { speakMandarin } from '../utils/speechAndTones';
import { Volume2, Trophy, ArrowRight, RotateCcw } from 'lucide-react';

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function QuizGame({ deck, isWordDeck = false, onCorrectAnswer }) {
  const [questions, setQuestions] = useState([]);
  const [qIndex, setQIndex] = useState(0);
  const [options, setOptions] = useState([]);
  const [selectedIdx, setSelectedIdx] = useState(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [direction, setDirection] = useState('hanzi_to_meaning'); // 'hanzi_to_meaning' | 'meaning_to_hanzi'

  // Build shuffled question queue whenever deck changes
  useEffect(() => {
    if (!deck || deck.length < 4) return;
    setQuestions(shuffleArray(deck));
    setQIndex(0);
    setScore(0);
    setStreak(0);
    setSelectedIdx(null);
  }, [deck]);

  const currentTarget = questions[qIndex];

  // Generate 4 multiple-choice options for current question
  useEffect(() => {
    if (!currentTarget || deck.length < 4) return;
    const targetKey = isWordDeck ? currentTarget.word : currentTarget.hanzi;
    const distractors = shuffleArray(
      deck.filter((item) => (isWordDeck ? item.word : item.hanzi) !== targetKey)
    ).slice(0, 3);

    setOptions(shuffleArray([currentTarget, ...distractors]));
    setSelectedIdx(null);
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
  const targetPinyin = isWordDeck ? currentTarget.pinyin_display : currentTarget.pinyin.join(' / ');
  const targetMeaning = currentTarget.meaning;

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

  const nextQuestion = () => {
    if (qIndex + 1 >= questions.length) {
      setQuestions(shuffleArray(deck));
      setQIndex(0);
    } else {
      setQIndex((i) => i + 1);
    }
  };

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
        </div>
      </div>

      {/* Prompt Card */}
      <div className="quiz-prompt-box">
        {direction === 'hanzi_to_meaning' ? (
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
        ) : (
          <>
            <div className="quiz-prompt-meaning">{targetMeaning}</div>
            <div className="quiz-prompt-pinyin">{targetPinyin}</div>
            <button
              className="btn-audio"
              onClick={() => speakMandarin(targetHanzi, 0.9)}
            >
              <Volume2 size={15} /> Hear Word
            </button>
          </>
        )}
      </div>

      {/* 4 Answer Choices */}
      <div className="quiz-options-grid">
        {options.map((opt, idx) => {
          const optHanzi = isWordDeck ? opt.word : opt.hanzi;
          const optPinyin = isWordDeck ? opt.pinyin_display : opt.pinyin.join(' / ');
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
                  <span className="opt-meaning">{opt.meaning}</span>
                </>
              ) : (
                <span className="opt-hanzi">{optHanzi}</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Post-answer Feedback & Next Button */}
      {selectedIdx !== null && (
        <div className="quiz-footer">
          <div className="quiz-reveal">
            <strong>{targetHanzi}</strong> ({targetPinyin}) — {targetMeaning}
          </div>
          <button className="btn-active" onClick={nextQuestion}>
            Next Question <ArrowRight size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
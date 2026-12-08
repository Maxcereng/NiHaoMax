import StrokeCanvas from './StrokeCanvas';
import { speakMandarin, analyzeToneSandhi } from '../utils/speechAndTones';
import { Volume2, Sparkles, MessageSquareQuote, AlertTriangle, CheckCircle2 } from 'lucide-react';

export default function WordCardView({ card, practiceCount = 0, onPracticeComplete }) {
  if (!card) return null;

  const toneNotes = analyzeToneSandhi(card.word, card.pinyin_display);

  return (
    <div className="word-card">
      {/* Header Metadata */}
      <div className="card-header">
        <div>
          <span className="meta-tag">HSK {card.hsk_level} Vocabulary</span>
          <span className="status-badge">{card.status}</span>
        </div>
        <button
          className="reps-badge"
          onClick={() => onPracticeComplete && onPracticeComplete(card.word)}
          title="Click to log +1 review rep"
        >
          <CheckCircle2 size={14} /> Trained: {practiceCount}x
        </button>
      </div>

      {/* Multi-character Interactive Stroke Canvases */}
      <div className="multi-stroke-row">
        {[...card.word].map((ch, i) => (
          <StrokeCanvas
            key={`${card.id}-${ch}-${i}`}
            character={ch}
            size={150}
            onPracticeComplete={onPracticeComplete}
          />
        ))}
      </div>

      {/* Core Word, Pinyin & Audio Controls */}
      <div className="word-hero">
        <div className="word-title-row">
          <span className="word-hanzi">{card.word}</span>
          <span className="pinyin-display">{card.pinyin_display}</span>
          <div className="audio-group">
            <button
              className="btn-audio"
              onClick={() => speakMandarin(card.word, 1.0)}
              title="Listen at normal speed"
            >
              <Volume2 size={16} /> Listen
            </button>
            <button
              className="btn-audio-slow"
              onClick={() => speakMandarin(card.word, 0.8)}
              title="Listen slowly for tones"
            >
              0.8x
            </button>
          </div>
        </div>
        <div className="meaning-display">{card.meaning}</div>
      </div>

      {/* Tone Sandhi & Combination Peculiarities */}
      {toneNotes.length > 0 && (
        <div className="card-section tone-alert-box">
          <h3>
            <AlertTriangle size={14} /> Tone Combination & Sandhi Alert
          </h3>
          <ul className="breakdown-list">
            {toneNotes.map((note, idx) => (
              <li key={idx}>{note}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Literal Breakdown */}
      {card.literal_breakdown?.length > 0 && (
        <div className="card-section">
          <h3>Literal Breakdown</h3>
          <ul className="breakdown-list">
            {card.literal_breakdown.map((item, idx) => (
              <li key={idx}>
                <strong className="char-highlight">{item.char}:</strong> {item.literal}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Component Analysis */}
      {card.component_analysis?.length > 0 && (
        <div className="card-section">
          <h3>Component Analysis</h3>
          <ul className="breakdown-list">
            {card.component_analysis.map((item, idx) => (
              <li key={idx}>
                <strong className="char-highlight">{item.char}:</strong> {item.analysis}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* The Mnemonic */}
      {card.mnemonic && (
        <div className="card-section mnemonic-box">
          <h3>
            <Sparkles size={14} /> The Mnemonic (Memory Hook)
          </h3>
          <p>{card.mnemonic}</p>
        </div>
      )}

      {/* Sound Tag */}
      {card.sound_tag && (
        <div className="card-section sound-box">
          <h3>
            <Volume2 size={14} /> Sound Tag (Pronunciation Hook)
          </h3>
          <p>{card.sound_tag}</p>
        </div>
      )}

      {/* Micro-Context Sentence */}
      {card.micro_context && (
        <div className="card-section context-box">
          <div className="context-header">
            <h3>
              <MessageSquareQuote size={14} /> In Context
            </h3>
            <button
              className="btn-audio-mini"
              onClick={() =>
                speakMandarin(
                  `${card.micro_context.hanzi_before}${card.micro_context.hanzi_target}${card.micro_context.hanzi_after}`,
                  0.9
                )
              }
            >
              <Volume2 size={13} /> Play
            </button>
          </div>
          <p className="sentence-hanzi">
            {card.micro_context.hanzi_before}
            <strong>{card.micro_context.hanzi_target}</strong>
            {card.micro_context.hanzi_after}
          </p>
          <p className="sentence-pinyin">{card.micro_context.pinyin}</p>
          <p className="sentence-meaning">{card.micro_context.meaning}</p>
        </div>
      )}
    </div>
  );
}
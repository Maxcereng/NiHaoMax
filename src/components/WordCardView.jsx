import StrokeCanvas from './StrokeCanvas';
import { Volume2, Sparkles, BookMarked, MessageSquareQuote } from 'lucide-react';

export default function WordCardView({ card }) {
  if (!card) return null;

  return (
    <div className="word-card">
      {/* Header Metadata */}
      <div className="card-header">
        <div>
          <span className="meta-tag">HSK {card.hsk_level} Vocabulary</span>
          <span className="status-badge">{card.status}</span>
        </div>
      </div>

      {/* Multi-character Interactive Stroke Canvases */}
      <div className="multi-stroke-row">
        {[...card.word].map((ch, i) => (
          <StrokeCanvas key={`${card.id}-${ch}-${i}`} character={ch} size={155} />
        ))}
      </div>

      {/* Core Word, Pinyin & Meaning */}
      <div className="word-hero">
        <div className="word-title-row">
          <span className="word-hanzi">{card.word}</span>
          <span className="pinyin-display">{card.pinyin_display}</span>
        </div>
        <div className="meaning-display">{card.meaning}</div>
      </div>

      {/* Literal Breakdown */}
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

      {/* Component Analysis */}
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

      {/* The Mnemonic */}
      <div className="card-section mnemonic-box">
        <h3>
          <Sparkles size={14} /> The Mnemonic (Memory Hook)
        </h3>
        <p>{card.mnemonic}</p>
      </div>

      {/* Sound Tag */}
      <div className="card-section sound-box">
        <h3>
          <Volume2 size={14} /> Sound Tag (Pronunciation Hook)
        </h3>
        <p>{card.sound_tag}</p>
      </div>

      {/* Micro-Context Sentence */}
      <div className="card-section context-box">
        <h3>
          <MessageSquareQuote size={14} /> In a Sentence (Micro-Context)
        </h3>
        <p className="sentence-hanzi">
          {card.micro_context.hanzi_before}
          <strong>{card.micro_context.hanzi_target}</strong>
          {card.micro_context.hanzi_after}
        </p>
        <p className="sentence-pinyin">{card.micro_context.pinyin}</p>
        <p className="sentence-meaning">{card.micro_context.meaning}</p>
      </div>
    </div>
  );
}
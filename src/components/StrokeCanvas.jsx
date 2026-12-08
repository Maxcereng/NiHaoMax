import { useEffect, useRef, useState } from 'react';
import HanziWriter from 'hanzi-writer';
import { Play, PenTool, RotateCcw, Eye } from 'lucide-react';

export default function StrokeCanvas({
  character,
  size = 190,
  defaultMode = 'animate',
  hideOutline = false,
  onPracticeComplete,
}) {
  const containerRef = useRef(null);
  const writerRef = useRef(null);
  const [mode, setMode] = useState(defaultMode);
  const [outlineVisible, setOutlineVisible] = useState(!hideOutline);
  const [statusText, setStatusText] = useState('');

  useEffect(() => {
    setMode(defaultMode);
    setOutlineVisible(!hideOutline);
  }, [character, defaultMode, hideOutline]);

  useEffect(() => {
    if (!containerRef.current || !character) return;
    containerRef.current.innerHTML = '';
    setStatusText('');

    const writer = HanziWriter.create(containerRef.current, character, {
      width: size,
      height: size,
      padding: 12,
      showOutline: !hideOutline,
      strokeAnimationSpeed: 1.2,
      delayBetweenStrokes: 200,
      strokeColor: '#f8fafc',
      outlineColor: '#334155',
      drawingColor: '#38bdf8',
      highlightColor: '#22c55e',
      charDataLoader: (char, onComplete) => {
        fetch(`./data/strokes/${char}.json`)
          .then((res) => {
            if (!res.ok) throw new Error('Local stroke data not found');
            return res.json();
          })
          .then((data) => onComplete(data))
          .catch((err) => {
            console.error(err);
            setStatusText('Stroke data unavailable');
          });
      },
    });

    writerRef.current = writer;

    if (defaultMode === 'quiz') {
      startQuiz(writer);
    } else {
      writer.animateCharacter();
    }

    return () => {
      if (containerRef.current) containerRef.current.innerHTML = '';
    };
  }, [character, size, defaultMode, hideOutline]);

  const startQuiz = (writerInstance = writerRef.current) => {
    if (!writerInstance) return;
    setMode('quiz');
    setStatusText('Draw the strokes in order');
    writerInstance.quiz({
      onMistake: () => setStatusText('Wrong stroke order/direction—try again'),
      onCorrectStroke: (strokeData) => {
        setStatusText(`Stroke ${strokeData.strokeNum + 1} good!`);
      },
      onComplete: (summaryData) => {
        setStatusText(`Completed (${summaryData.totalMistakes} mistake(s))! +1 Rep`);
        if (onPracticeComplete) onPracticeComplete(character);
      },
    });
  };

  const handleAnimate = () => {
    setMode('animate');
    setStatusText('');
    writerRef.current?.cancelQuiz();
    writerRef.current?.animateCharacter();
  };

  const handlePeekOutline = () => {
    if (!writerRef.current) return;
    writerRef.current.showOutline();
    setOutlineVisible(true);
  };

  return (
    <div className="stroke-box">
      <div className="canvas-grid" style={{ width: size, height: size }}>
        <svg className="tianzi-grid" width={size} height={size}>
          <line x1={size / 2} y1="0" x2={size / 2} y2={size} stroke="#1e293b" strokeDasharray="4 4" />
          <line x1="0" y1={size / 2} x2={size} y2={size / 2} stroke="#1e293b" strokeDasharray="4 4" />
        </svg>
        <div ref={containerRef} className="hanzi-target" />
      </div>

      <div className="stroke-controls">
        <button
          onClick={handleAnimate}
          className={mode === 'animate' ? 'btn-active' : 'btn-secondary'}
          title="Animate stroke order"
        >
          <Play size={15} /> Animate
        </button>
        <button
          onClick={() => startQuiz()}
          className={mode === 'quiz' ? 'btn-active' : 'btn-secondary'}
          title="Practice drawing"
        >
          <PenTool size={15} /> Practice
        </button>
        {!outlineVisible && (
          <button
            onClick={handlePeekOutline}
            className="btn-secondary"
            title="Show faint character outline hint"
          >
            <Eye size={15} /> Hint
          </button>
        )}
        <button
          onClick={() => (mode === 'quiz' ? startQuiz() : handleAnimate())}
          className="btn-secondary"
          title="Reset"
        >
          <RotateCcw size={15} />
        </button>
      </div>

      {statusText && <p className="stroke-status">{statusText}</p>}
    </div>
  );
}
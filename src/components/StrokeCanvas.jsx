import { useEffect, useRef, useState } from 'react';
import HanziWriter from 'hanzi-writer';
import { Play, PenTool, RotateCcw } from 'lucide-react';

export default function StrokeCanvas({ character, size = 200 }) {
  const containerRef = useRef(null);
  const writerRef = useRef(null);
  const [mode, setMode] = useState('animate'); // 'animate' | 'quiz'
  const [statusText, setStatusText] = useState('');

  useEffect(() => {
    if (!containerRef.current || !character) return;
    containerRef.current.innerHTML = '';
    setStatusText('');

    const writer = HanziWriter.create(containerRef.current, character, {
      width: size,
      height: size,
      padding: 12,
      showOutline: true,
      strokeAnimationSpeed: 1.2,
      delayBetweenStrokes: 200,
      strokeColor: '#f8fafc',
      outlineColor: '#334155',
      drawingColor: '#38bdf8',
      highlightColor: '#22c55e',
      // CRITICAL: Load strictly from local /public/data/strokes/ instead of jsdelivr CDN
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

    if (mode === 'animate') {
      writer.animateCharacter();
    } else {
      startQuiz(writer);
    }

    return () => {
      if (containerRef.current) containerRef.current.innerHTML = '';
    };
  }, [character, size]);

  const startQuiz = (writerInstance = writerRef.current) => {
    if (!writerInstance) return;
    setMode('quiz');
    setStatusText('Draw the strokes in order');
    writerInstance.quiz({
      onMistake: () => setStatusText('Wrong stroke order or direction—try again'),
      onCorrectStroke: (strokeData) => {
        setStatusText(`Stroke ${strokeData.strokeNum + 1} good!`);
      },
      onComplete: (summaryData) => {
        setStatusText(`Completed with ${summaryData.totalMistakes} mistake(s)!`);
      },
    });
  };

  const handleAnimate = () => {
    setMode('animate');
    setStatusText('');
    writerRef.current?.cancelQuiz();
    writerRef.current?.animateCharacter();
  };

  return (
    <div className="stroke-box">
      <div className="canvas-grid" style={{ width: size, height: size }}>
        {/* Tianzige (田字格) dashed guide lines */}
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
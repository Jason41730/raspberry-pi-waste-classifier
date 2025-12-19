"use client";

interface WelcomeScreenProps {
  onStart: () => void;
  error?: string | null;
}

export default function WelcomeScreen({ onStart, error }: WelcomeScreenProps) {
  const handwritingLetters = ['P', 'l', 'a', 'n', 'o', 'v', 'a'];

  return (
    <div
      className="welcome-bg relative min-h-screen flex flex-col items-center justify-center text-white px-6 cursor-pointer"
      onClick={onStart}
    >
      <div className="text-center space-y-1">
        <div className="handwriting-line" aria-hidden>
          {handwritingLetters.map((letter, index) => (
            <span
              key={`${letter}-${index}`}
              className="handwriting-letter"
              data-letter={letter}
              style={{ ['--order' as any]: index }}
            >
              {letter}
            </span>
          ))}
        </div>
        <p className="text-2xl md:text-3xl text-white/90 welcome-subtitle">
          智能理財，輕鬆規劃
        </p>
        <p className="welcome-hint welcome-hint--tight text-base md:text-lg">
          點擊畫面開始理財之旅
        </p>
        {error && <p className="text-sm text-red-200 mt-4">{error}</p>}
      </div>
    </div>
  );
}


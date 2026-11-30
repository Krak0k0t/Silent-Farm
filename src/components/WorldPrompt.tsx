import React from 'react';
import { WorldPromptData } from '../game/types';

interface WorldPromptProps {
  prompt: WorldPromptData;
  isMobile: boolean;
  keyLabel?: string;
  onTrigger?: () => void;
}

export const WorldPrompt: React.FC<WorldPromptProps> = ({
  prompt,
  isMobile,
  keyLabel = 'E',
  onTrigger,
}) => {
  if (!prompt.visible || !prompt.label) return null;

  return (
    <button
      type="button"
      data-testid="world-prompt"
      onClick={onTrigger}
      style={{
        left: `${prompt.screenX}px`,
        top: `${prompt.screenY}px`,
        transform: 'translate(-50%, -100%)',
      }}
      className="fixed z-15 pointer-events-auto cozy-parchment rounded-full px-2 py-0.5 flex items-center gap-1 shadow-sm transition-opacity duration-150"
    >
      {!isMobile && (
        <span className="inline-flex items-center justify-center min-w-[15px] h-[15px] px-0.5 rounded-full bg-[#c9984d]/35 border border-[#7c562c]/55 font-display text-[9px] font-bold text-[#3d2b1f] leading-none">
          {keyLabel}
        </span>
      )}
      <span className="font-hand text-xs sm:text-[13px] font-bold text-[#3d2b1f] whitespace-nowrap leading-none">
        {prompt.label}
      </span>
    </button>
  );
};

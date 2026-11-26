import React, { useEffect, useState } from 'react';
import { Volume2, VolumeX, Play, Pause, SkipBack, SkipForward } from 'lucide-react';
import { audioEngine } from '../audio/AudioEngine';
import { UIStrings } from '../game/localization';

interface AudioMiniPlayerProps {
  strings: UIStrings;
  compact?: boolean;
}

export const AudioMiniPlayer: React.FC<AudioMiniPlayerProps> = ({ strings, compact = false }) => {
  const [audioState, setAudioState] = useState(() => audioEngine.getState());

  useEffect(() => {
    return audioEngine.subscribe(() => setAudioState(audioEngine.getState()));
  }, []);

  return (
    <div
      className="df-panel-soft rounded-lg px-3 py-2 flex items-center gap-2.5 text-xs pointer-events-auto"
      aria-label={strings.audioPlayer}
    >
      <button
        type="button"
        onClick={() => {
          audioEngine.playUiClick();
          audioEngine.prevTrack();
        }}
        className="df-btn p-1.5 rounded border border-amber-200/20 text-amber-100/80 hover:text-amber-200"
        aria-label="Previous Track"
        title="Previous Track"
      >
        <SkipBack className="w-3.5 h-3.5" />
      </button>

      <button
        type="button"
        onClick={() => {
          audioEngine.playUiClick();
          audioEngine.togglePlay();
        }}
        className="df-btn p-1.5 rounded border border-amber-300/40 bg-amber-500/15 text-amber-200"
        aria-label={audioState.isPlaying ? 'Pause Music' : 'Play Music'}
        title={audioState.isPlaying ? 'Pause' : 'Play'}
      >
        {audioState.isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
      </button>

      <button
        type="button"
        onClick={() => {
          audioEngine.playUiClick();
          audioEngine.nextTrack();
        }}
        className="df-btn p-1.5 rounded border border-amber-200/20 text-amber-100/80 hover:text-amber-200"
        aria-label="Next Track"
        title="Next Track"
      >
        <SkipForward className="w-3.5 h-3.5" />
      </button>

      {!compact && (
        <span className="text-amber-100/85 font-body truncate max-w-[140px] hidden sm:inline">
          {audioState.currentTrack.title}
        </span>
      )}

      <button
        type="button"
        onClick={() => {
          audioEngine.playUiClick();
          audioEngine.setMuted(!audioState.isMuted);
        }}
        className="df-btn p-1.5 rounded border border-amber-200/20 text-amber-100/80 hover:text-amber-200"
        aria-label={audioState.isMuted ? 'Unmute Audio' : 'Mute Audio'}
      >
        {audioState.isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
      </button>

      <input
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={audioState.musicVolume}
        aria-label={strings.musicVolume}
        onChange={(e) => {
          audioEngine.playSliderRustle();
          audioEngine.setMusicVolume(Number(e.target.value));
        }}
        className="w-16 sm:w-20 accent-amber-400 cursor-pointer"
      />
    </div>
  );
};

import { useCallback, useEffect, useRef, useState } from 'react';
import { SoundFramework } from './audio/SoundFramework';
import {
  VoiceFramework,
  type CustomVoiceResult,
  type GeminiVoiceName,
  type SpeakerRoleId,
  type TtsProvider,
  type VoiceState,
} from './audio/VoiceFramework';
import type { StartExportVideoFn } from './components/ExportVideoModal';
import { SurvivalHUD } from './components/SurvivalHUD';
import { exportSimulationToMp4 } from './export/videoExporter';
import { TsunamiStage } from './scene/TsunamiStage';
import {
  CHAPTERS,
  SUBTITLE_CUES,
  getSimulationSnapshot,
  type ChapterId,
  type SimulationPhase,
  type SimulationSnapshot,
} from './simulation/timeline';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<TsunamiStage | null>(null);
  const soundRef = useRef<SoundFramework | null>(null);
  const voiceRef = useRef<VoiceFramework | null>(null);

  const [phase, setPhase] = useState<SimulationPhase>('title');
  const phaseRef = useRef<SimulationPhase>('title');

  const [snapshot, setSnapshot] = useState<SimulationSnapshot>(() => getSimulationSnapshot(0));
  const [soundMuted, setSoundMuted] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [voiceState, setVoiceState] = useState<VoiceState>({
    enabled: true,
    isSpeaking: false,
    loadingCueId: null,
    errorMessage: null,
    voiceName: 'Charon',
    useCharacterCast: true,
    provider: 'auto',
    activeProvider: null,
    availability: { elevenlabs: false, gemini: false },
    rate: 1.0,
  });
  const [playbackSpeed, setPlaybackSpeed] = useState(1.0);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [voiceStudioOpen, setVoiceStudioOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const modalOpenRef = useRef(false);
  const wasPlayingBeforeModalRef = useRef(false);
  const [decisionAnswers, setDecisionAnswers] = useState<Record<string, string>>({});
  const [webglError, setWebglError] = useState<string | null>(null);

  useEffect(() => {
    modalOpenRef.current = voiceStudioOpen || exportModalOpen;
  }, [voiceStudioOpen, exportModalOpen]);

  // Sync body[data-state] attribute for accessibility & verification
  useEffect(() => {
    phaseRef.current = phase;
    document.body.dataset.state = phase;
  }, [phase]);

  const startSimulation = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    soundRef.current?.init();
    voiceRef.current?.unlockAudio();
    voiceRef.current?.prefetchCue(SUBTITLE_CUES[0]);
    stageRef.current?.resetSimulation();
    setDecisionAnswers({});
    setPhase('playing');
    stageRef.current?.setPhase('playing');
  }, []);

  const togglePause = useCallback(() => {
    if (phaseRef.current === 'playing') {
      setPhase('paused');
      stageRef.current?.setPhase('paused');
      soundRef.current?.silenceLoops();
      voiceRef.current?.stop(false);
    } else if (phaseRef.current === 'paused') {
      soundRef.current?.init();
      voiceRef.current?.unlockAudio();
      setPhase('playing');
      stageRef.current?.setPhase('playing');
    }
  }, []);

  const handleRestart = useCallback(() => {
    soundRef.current?.init();
    voiceRef.current?.unlockAudio();
    voiceRef.current?.stop(true);
    stageRef.current?.resetSimulation();
    setDecisionAnswers({});
    setPhase('playing');
    stageRef.current?.setPhase('playing');
  }, []);

  const handleBackToTitle = useCallback(() => {
    soundRef.current?.silenceLoops();
    voiceRef.current?.stop(true);
    stageRef.current?.resetSimulation();
    setDecisionAnswers({});
    setPhase('title');
    stageRef.current?.setPhase('title');
  }, []);

  const handleSeek = useCallback((timeSeconds: number) => {
    voiceRef.current?.stop(true);
    stageRef.current?.seekTo(timeSeconds);
  }, []);

  const handleSelectChapter = useCallback((chapterId: ChapterId) => {
    const ch = CHAPTERS.find((c) => c.id === chapterId);
    if (!ch) return;
    soundRef.current?.init();
    voiceRef.current?.unlockAudio();
    voiceRef.current?.stop(true);
    stageRef.current?.seekTo(ch.startTime + 0.15);
    if (phaseRef.current !== 'playing') {
      setPhase('playing');
      stageRef.current?.setPhase('playing');
    }
  }, []);

  const handleChangeSpeed = useCallback((speed: number) => {
    setPlaybackSpeed(speed);
    stageRef.current?.setPlaybackSpeed(speed);
    voiceRef.current?.setRate(speed > 1.2 ? 1.2 : speed < 0.9 ? 0.9 : 1.02);
  }, []);

  const handleToggleSound = useCallback(() => {
    soundRef.current?.init();
    setSoundMuted((prev) => {
      const next = !prev;
      soundRef.current?.setMuted(next);
      if (!next) {
        soundRef.current?.playUiTone('correct');
      }
      return next;
    });
  }, []);

  const handleToggleVoice = useCallback(() => {
    soundRef.current?.init();
    voiceRef.current?.unlockAudio();
    setVoiceEnabled((prev) => {
      const next = !prev;
      voiceRef.current?.setEnabled(next);
      if (next) {
        voiceRef.current?.prefetchCue(SUBTITLE_CUES[0]);
      }
      return next;
    });
  }, []);

  const handleOpenVoiceStudio = useCallback(() => {
    soundRef.current?.init();
    voiceRef.current?.unlockAudio();
    void voiceRef.current?.refreshStatus();
    if (phaseRef.current === 'playing') {
      wasPlayingBeforeModalRef.current = true;
      setPhase('paused');
      stageRef.current?.setPhase('paused');
      soundRef.current?.silenceLoops();
      voiceRef.current?.stop(false);
    } else {
      wasPlayingBeforeModalRef.current = false;
    }
    setVoiceStudioOpen(true);
  }, []);

  const handleCloseVoiceStudio = useCallback(() => {
    setVoiceStudioOpen(false);
    if (wasPlayingBeforeModalRef.current && phaseRef.current === 'paused') {
      wasPlayingBeforeModalRef.current = false;
      setPhase('playing');
      stageRef.current?.setPhase('playing');
    }
  }, []);

  const handleOpenExportModal = useCallback(() => {
    soundRef.current?.init();
    if (phaseRef.current === 'playing') {
      wasPlayingBeforeModalRef.current = true;
      setPhase('paused');
      stageRef.current?.setPhase('paused');
      soundRef.current?.silenceLoops();
      voiceRef.current?.stop(false);
    } else {
      wasPlayingBeforeModalRef.current = false;
    }
    setExportModalOpen(true);
  }, []);

  const handleCloseExportModal = useCallback(() => {
    setExportModalOpen(false);
    if (wasPlayingBeforeModalRef.current && phaseRef.current === 'paused') {
      wasPlayingBeforeModalRef.current = false;
      setPhase('playing');
      stageRef.current?.setPhase('playing');
    }
  }, []);

  const handleExportVideo = useCallback<StartExportVideoFn>(
    async (params) => {
      if (!stageRef.current) {
        throw new Error('Panggung 3D belum siap untuk diekspor.');
      }
      soundRef.current?.silenceLoops();
      voiceRef.current?.stop(true);
      return exportSimulationToMp4({
        ...params,
        stage: stageRef.current,
        voiceName: voiceState.voiceName,
        useCharacterCast: voiceState.useCharacterCast,
        provider: voiceState.provider,
      });
    },
    [voiceState.voiceName, voiceState.useCharacterCast, voiceState.provider]
  );

  const handleSelectVoice = useCallback((voice: GeminiVoiceName) => {
    voiceRef.current?.setVoiceName(voice);
    voiceRef.current?.prefetchCue(SUBTITLE_CUES[0]);
  }, []);

  const handleToggleCharacterCast = useCallback(() => {
    const next = !voiceState.useCharacterCast;
    voiceRef.current?.setUseCharacterCast(next);
    voiceRef.current?.prefetchCue(SUBTITLE_CUES[0]);
  }, [voiceState.useCharacterCast]);

  const handleSelectProvider = useCallback((provider: TtsProvider) => {
    voiceRef.current?.setProvider(provider);
    voiceRef.current?.prefetchCue(SUBTITLE_CUES[0]);
  }, []);

  const handleGenerateCustomVoice = useCallback(
    async (params: {
      text: string;
      style: string;
      voiceName: GeminiVoiceName;
      speakerRole?: SpeakerRoleId;
      provider?: TtsProvider;
    }): Promise<CustomVoiceResult> => {
      if (!voiceRef.current) {
        return { voiceName: params.voiceName, error: 'Sistem suara belum siap.' };
      }
      return voiceRef.current.generateCustomVoice(params);
    },
    []
  );

  const handleAnswerDecision = useCallback((decisionId: string, optionId: string) => {
    soundRef.current?.init();
    setDecisionAnswers((prev) => ({ ...prev, [decisionId]: optionId }));
    const isCorrect =
      (decisionId === 'decision-recede' && optionId === 'run-high') ||
      (decisionId === 'decision-transport' && optionId === 'on-foot') ||
      (decisionId === 'decision-logistics' && optionId === 'prioritize-vulnerable');
    soundRef.current?.playUiTone(isCorrect ? 'correct' : 'wrong');
  }, []);

  // Mount Three.js stage, SoundFramework, and VoiceFramework once
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const sound = new SoundFramework();
    soundRef.current = sound;

    const voice = new VoiceFramework(
      (speaking) => {
        sound.setVoiceSpeaking(speaking);
      },
      (nextState) => {
        setVoiceState(nextState);
      }
    );
    voiceRef.current = voice;
    voice.prefetchCue(SUBTITLE_CUES[0]);

    const stage = new TsunamiStage(container, {
      onSnapshot: (snap) => {
        setSnapshot(snap);
        const playing = phaseRef.current === 'playing';
        sound.update(snap, playing);
        voice.syncCue(snap.subtitle, playing);
      },
      onPhaseEnd: () => {
        sound.silenceLoops();
        setPhase('gameover');
      },
      onGoBagPickup: () => {
        sound.playUiTone('pickup');
      },
      onSafeZoneReached: () => {
        sound.playUiTone('safe');
      },
      onWebGlError: (msg) => {
        setWebglError(msg);
      },
    });
    stageRef.current = stage;

    // Support ?autostart=1 to jump directly into active simulation
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      setPhase('playing');
      stage.setPhase('playing');
    }

    return () => {
      stage.dispose();
      sound.dispose();
      voice.dispose();
    };
  }, []);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (modalOpenRef.current) {
        return;
      }
      if (e.code === 'Space' || e.code === 'Enter') {
        if (phaseRef.current === 'title') {
          e.preventDefault();
          startSimulation();
          return;
        }
        if (e.code === 'Space' && (phaseRef.current === 'playing' || phaseRef.current === 'paused')) {
          if (document.activeElement?.tagName !== 'BUTTON') {
            e.preventDefault();
            togglePause();
          }
        }
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        if (phaseRef.current === 'playing' || phaseRef.current === 'paused') {
          e.preventDefault();
          togglePause();
        }
      } else if (e.code === 'KeyM') {
        handleToggleSound();
      } else if (e.code === 'KeyV') {
        handleToggleVoice();
      } else if (e.code === 'KeyH') {
        setDockCollapsed((prev) => !prev);
      } else if (e.code === 'KeyR') {
        if (phaseRef.current !== 'title') {
          handleRestart();
        }
      } else if (
        ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8'].includes(
          e.code
        )
      ) {
        const idx = Number(e.code.replace('Digit', '')) as ChapterId;
        handleSelectChapter(idx);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    startSimulation,
    togglePause,
    handleToggleSound,
    handleToggleVoice,
    handleRestart,
    handleSelectChapter,
  ]);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#09111a]">
      {/* Isolated WebGL mount container */}
      <div
        ref={canvasMountRef}
        data-testid="tsunami-canvas-container"
        className="absolute inset-0 w-full h-full"
      />

      {webglError && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#09111a] p-6 text-center">
          <div className="max-w-md rounded-xl p-6 border border-white/15 bg-[#101c2a]">
            <h1 className="font-display text-xl font-bold text-white mb-2">
              Simulasi 3D Tidak Tersedia
            </h1>
            <p className="text-sm text-slate-300">{webglError}</p>
          </div>
        </div>
      )}

      {!webglError && (
        <SurvivalHUD
          phase={phase}
          snapshot={snapshot}
          soundMuted={soundMuted}
          voiceEnabled={voiceEnabled}
          voiceState={voiceState}
          voiceStudioOpen={voiceStudioOpen}
          playbackSpeed={playbackSpeed}
          dockCollapsed={dockCollapsed}
          decisionAnswers={decisionAnswers}
          onStart={startSimulation}
          onTogglePause={togglePause}
          onRestart={handleRestart}
          onBackToTitle={handleBackToTitle}
          onSeek={handleSeek}
          onSelectChapter={handleSelectChapter}
          onChangeSpeed={handleChangeSpeed}
          onToggleSound={handleToggleSound}
          onToggleVoice={handleToggleVoice}
          onToggleCharacterCast={handleToggleCharacterCast}
          onOpenVoiceStudio={handleOpenVoiceStudio}
          onCloseVoiceStudio={handleCloseVoiceStudio}
          exportModalOpen={exportModalOpen}
          onOpenExportModal={handleOpenExportModal}
          onCloseExportModal={handleCloseExportModal}
          onExportVideo={handleExportVideo}
          onSelectVoice={handleSelectVoice}
          onSelectProvider={handleSelectProvider}
          onGenerateCustomVoice={handleGenerateCustomVoice}
          onToggleDock={() => setDockCollapsed((prev) => !prev)}
          onAnswerDecision={handleAnswerDecision}
        />
      )}
    </main>
  );
}

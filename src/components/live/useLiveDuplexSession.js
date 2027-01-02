// React hook managing Google Gemini Live 1 (default) and Gemini Live Duplex 1 (optional) WebRTC sessions
// via the Live Interactions API (v1beta) with interaction-scoped ephemeral auth tokens.
//
// Protocol rules enforced:
// - Dynamically imports `@google/genai` only when the user starts a call (keeps `/` bundle lean).
// - Pins `apiVersion: 'v1beta'` on every client and connect call.
// - Audio mute uses `session.transport.setAudioEnabled(!muted)`.
// - Camera (opt-in 1 FPS JPEG over DataChannel, < 48 KiB) stops & removes tracks immediately on off
//   (never uses `setVideoEnabled(false)` or `track.enabled = false`).
// - Handles `interaction.requires_reconnection` while keeping `MediaStream` tracks alive.
// - Calls `session.complete()` and revokes the ephemeral auth token on hangup/unmount/pagehide.

import { useCallback, useEffect, useRef, useState } from 'react';
import { isSupabaseConfigured } from '../../services/supabaseClient';
import { createLiveSessionRemote, revokeLiveSessionRemote } from '../../services/apiAdapter';
import { executeLiveTool } from '../../utils/liveAgentTools';

const MAX_CAPTION_ROWS = 3;
const MAX_VIDEO_FRAME_JSON_BYTES = 46 * 1024; // Keeps full JSON `input.video.append` frame under 48 KiB / 64 KiB SCTP limit
const MAX_RECONNECT_ATTEMPTS = 3;

export function updateRollingCaptions(prevRows, event) {
  if (!event || !event.event_type) return prevRows;
  const rows = Array.isArray(prevRows) ? [...prevRows] : [];

  if (event.event_type === 'output.transcript.start') {
    const id = String(event.transcript_id || `tr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
    const source = event.source === 'user' ? 'user' : 'model';
    const key = `${source}:${id}`;
    const existingIdx = rows.findIndex((r) => r.key === key);
    if (existingIdx >= 0) return rows;
    rows.push({
      key,
      transcriptId: id,
      source,
      finalText: '',
      interimText: '',
      text: '',
      isFinal: false,
      updatedAt: Date.now(),
    });
    return rows.slice(-MAX_CAPTION_ROWS);
  }

  if (event.event_type === 'output.transcript.delta') {
    const id = String(event.transcript_id || '');
    if (!id) return prevRows;
    let idx = rows.findIndex((r) => r.transcriptId === id);
    if (idx === -1) {
      const source = event.source === 'user' ? 'user' : 'model';
      rows.push({
        key: `${source}:${id}`,
        transcriptId: id,
        source,
        finalText: '',
        interimText: '',
        text: '',
        isFinal: false,
        updatedAt: Date.now(),
      });
      idx = rows.length - 1;
    }

    const current = rows[idx];
    const deltaText = typeof event.text === 'string' ? event.text : '';
    const isInterim = event.transcription_type === 'interim';
    let nextFinal = current.finalText;
    let nextInterim = current.interimText;

    if (deltaText === '') {
      // Explicit empty string clears/retracts any pending interim tail.
      nextInterim = '';
    } else if (isInterim) {
      nextInterim = deltaText;
    } else {
      nextFinal = `${nextFinal}${deltaText}`;
      nextInterim = '';
    }

    const combined = `${nextFinal}${nextInterim}`.trim();
    rows[idx] = {
      ...current,
      finalText: nextFinal,
      interimText: nextInterim,
      text: combined,
      isFinal: !isInterim && nextInterim === '',
      updatedAt: Date.now(),
    };
    return rows.slice(-MAX_CAPTION_ROWS);
  }

  if (event.event_type === 'output.transcript.stop') {
    const id = String(event.transcript_id || '');
    if (!id) return prevRows;
    const idx = rows.findIndex((r) => r.transcriptId === id);
    if (idx === -1) return prevRows;
    const current = rows[idx];
    const finalized = `${current.finalText}${current.interimText}`.trim();
    rows[idx] = {
      ...current,
      finalText: finalized,
      interimText: '',
      text: finalized,
      isFinal: true,
      updatedAt: Date.now(),
    };
    return rows.slice(-MAX_CAPTION_ROWS);
  }

  return prevRows;
}

export function stopStreamVideoTracks(stream) {
  if (!stream || typeof stream.getVideoTracks !== 'function') return;
  for (const track of stream.getVideoTracks()) {
    try {
      track.stop();
    } catch {
      // Ignore already-stopped tracks
    }
    if (typeof stream.removeTrack === 'function') {
      try {
        stream.removeTrack(track);
      } catch {
        // Ignore remove errors
      }
    }
  }
}

function captureCompactJpegBase64(videoEl) {
  if (!videoEl || !videoEl.videoWidth || !videoEl.videoHeight) return null;
  const attempts = [
    { maxW: 640, maxH: 360, quality: 0.6 },
    { maxW: 480, maxH: 270, quality: 0.45 },
    { maxW: 320, maxH: 180, quality: 0.35 },
    { maxW: 256, maxH: 144, quality: 0.25 },
  ];
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const encoder = typeof TextEncoder === 'function' ? new TextEncoder() : null;
  for (const { maxW, maxH, quality } of attempts) {
    const scale = Math.min(1, maxW / videoEl.videoWidth, maxH / videoEl.videoHeight);
    canvas.width = Math.max(160, Math.round(videoEl.videoWidth * scale));
    canvas.height = Math.max(90, Math.round(videoEl.videoHeight * scale));
    ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    const base64 = dataUrl.split(',')[1] || '';
    if (!base64) continue;
    const wirePayload = JSON.stringify({
      event_type: 'input.video.append',
      mime_type: 'image/jpeg',
      stream_id: 'camera',
      data: base64,
    });
    const wireBytes = encoder ? encoder.encode(wirePayload).byteLength : wirePayload.length;
    if (wireBytes <= MAX_VIDEO_FRAME_JSON_BYTES) {
      return base64;
    }
  }
  return null;
}

export function isWebRtcLiveSupported() {
  return Boolean(
    typeof window !== 'undefined' &&
      typeof navigator !== 'undefined' &&
      typeof navigator.mediaDevices?.getUserMedia === 'function' &&
      typeof window.RTCPeerConnection === 'function'
  );
}

export function useLiveDuplexSession({
  complaints = [],
  navigateTo = null,
  setGrievanceTab = null,
} = {}) {
  const [status, setStatus] = useState('idle'); // idle | connecting | connected | reconnecting | standby | ended | error
  const [errorCode, setErrorCode] = useState('');
  const [activeModel, setActiveModel] = useState('');
  const [muted, setMuted] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [cameraStoppedNotice, setCameraStoppedNotice] = useState(false);
  const [captions, setCaptions] = useState([]);
  const [toolEvents, setToolEvents] = useState([]);
  const [savedDraft, setSavedDraft] = useState(null);
  const [suggestedSection, setSuggestedSection] = useState('');
  const [remainingSec, setRemainingSec] = useState(null);

  const audioElementRef = useRef(null);
  const videoPreviewRef = useRef(null);

  const sessionRef = useRef(null);
  const transportRef = useRef(null);
  const clientAiRef = useRef(null);
  const micStreamRef = useRef(null);
  const camStreamRef = useRef(null);
  const camTimerRef = useRef(null);
  const expiryTimerRef = useRef(null);
  const countdownTimerRef = useRef(null);
  const credsRef = useRef({ interactionId: '', authToken: '', revoked: false });
  const closingRef = useRef(false);
  const complaintsRef = useRef(complaints);
  const navigateToRef = useRef(navigateTo);
  const setGrievanceTabRef = useRef(setGrievanceTab);

  useEffect(() => {
    complaintsRef.current = complaints;
    navigateToRef.current = navigateTo;
    setGrievanceTabRef.current = setGrievanceTab;
  }, [complaints, navigateTo, setGrievanceTab]);

  const stopCamera = useCallback((showNotice = false) => {
    if (camTimerRef.current) {
      clearInterval(camTimerRef.current);
      camTimerRef.current = null;
    }
    if (camStreamRef.current) {
      stopStreamVideoTracks(camStreamRef.current);
      camStreamRef.current = null;
    }
    if (videoPreviewRef.current) {
      videoPreviewRef.current.srcObject = null;
    }
    setCameraActive(false);
    if (showNotice) {
      setCameraStoppedNotice(true);
    }
  }, []);

  // Attach the captured camera MediaStream AFTER React mounts <video ref={videoPreviewRef}>.
  useEffect(() => {
    const videoEl = videoPreviewRef.current;
    if (cameraActive && camStreamRef.current && videoEl) {
      if (videoEl.srcObject !== camStreamRef.current) {
        videoEl.srcObject = camStreamRef.current;
      }
      videoEl.play?.().catch(() => {});
    }
  }, [cameraActive]);

  const clearTimers = useCallback(() => {
    if (expiryTimerRef.current) {
      clearTimeout(expiryTimerRef.current);
      expiryTimerRef.current = null;
    }
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
  }, []);

  const revokeCreds = useCallback((keepalive = false) => {
    const creds = credsRef.current;
    if (!creds.interactionId || !creds.authToken || creds.revoked) return;
    creds.revoked = true;
    revokeLiveSessionRemote(
      { interactionId: creds.interactionId, authToken: creds.authToken },
      { keepalive }
    ).catch(() => {});
  }, []);

  const releaseAllResources = useCallback(
    async ({ keepaliveRevoke = false, targetStatus = 'ended' } = {}) => {
      if (closingRef.current && targetStatus === 'ended') return;
      closingRef.current = true;
      clearTimers();
      stopCamera(false);

      const session = sessionRef.current;
      sessionRef.current = null;
      transportRef.current = null;
      clientAiRef.current = null;

      if (session) {
        try {
          await session.complete();
        } catch {
          // Ignore send errors if already closed
        }
        // Explicitly detach so the WebRTC PeerConnection and DataChannel close immediately.
        try {
          session.detach();
        } catch {
          // Ignore detach error on already-closed session
        }
      }

      if (micStreamRef.current) {
        for (const track of micStreamRef.current.getTracks()) {
          try {
            track.stop();
          } catch {
            // Ignore track stop errors
          }
        }
        micStreamRef.current = null;
      }

      if (audioElementRef.current) {
        audioElementRef.current.srcObject = null;
      }

      revokeCreds(keepaliveRevoke);
      setMuted(false);
      setRemainingSec(null);
      if (targetStatus) {
        setStatus(targetStatus);
      }
    },
    [clearTimers, revokeCreds, stopCamera]
  );

  const endSession = useCallback(async () => {
    await releaseAllResources({ keepaliveRevoke: false, targetStatus: 'ended' });
  }, [releaseAllResources]);

  const toggleMute = useCallback(() => {
    const next = !muted;
    try {
      transportRef.current?.setAudioEnabled(!next);
    } catch {
      // Ignore if transport is closed
    }
    setMuted(next);
  }, [muted]);

  const toggleCamera = useCallback(async () => {
    if (cameraActive) {
      stopCamera(true);
      return;
    }
    if (!sessionRef.current || !navigator.mediaDevices?.getUserMedia) return;

    setCameraStoppedNotice(false);
    setCameraError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 360 },
          frameRate: { ideal: 1, max: 2 },
          facingMode: 'environment',
        },
        audio: false,
      });

      if (closingRef.current || !sessionRef.current) {
        stopStreamVideoTracks(stream);
        return;
      }

      camStreamRef.current = stream;
      setCameraActive(true);

      // Stream compact 1 FPS JPEG frames over WebRTC DataChannel (avoids track.enabled black-frame billing).
      camTimerRef.current = setInterval(() => {
        if (closingRef.current || !sessionRef.current || !videoPreviewRef.current) return;
        const b64 = captureCompactJpegBase64(videoPreviewRef.current);
        if (!b64) return;
        Promise.resolve(
          sessionRef.current.send({
            event_type: 'input.video.append',
            mime_type: 'image/jpeg',
            stream_id: 'camera',
            data: b64,
          })
        ).catch(() => {
          // Ignore transient send errors while reconnecting or closing
        });
      }, 1000);
    } catch {
      stopCamera(false);
      setCameraError('camera_denied');
    }
  }, [cameraActive, stopCamera]);

  const clearCaptions = useCallback(() => {
    setCaptions([]);
  }, []);

  const runReceiveLoop = useCallback(
    async (initialSession, interactionId, attempt = 0) => {
      let activeSession = initialSession;
      let reconnectCount = attempt;

      while (!closingRef.current && activeSession) {
        let shouldReconnect = false;
        try {
          for await (const event of activeSession.receive()) {
            if (closingRef.current) return;
            const type = event?.event_type;

            if (
              type === 'output.transcript.start' ||
              type === 'output.transcript.delta' ||
              type === 'output.transcript.stop'
            ) {
              setCaptions((prev) => updateRollingCaptions(prev, event));
              continue;
            }

            if (type === 'media.standby') {
              setStatus('standby');
              continue;
            }
            if (type === 'media.active') {
              setStatus('connected');
              continue;
            }

            if (type === 'interaction.status_update') {
              if (event.status === 'completed' || event.status === 'cancelled') {
                await releaseAllResources({ keepaliveRevoke: false, targetStatus: 'ended' });
                return;
              }
              if (event.status === 'failed') {
                setErrorCode('generic');
                await releaseAllResources({ keepaliveRevoke: false, targetStatus: 'error' });
                return;
              }
              continue;
            }

            if (type === 'function_call') {
              const callId = event.call_id;
              const toolName = event.name;
              const args = event.arguments || {};
              setToolEvents((prev) => [
                { id: callId || `${Date.now()}`, name: toolName, state: 'running' },
                ...prev.slice(0, 4),
              ]);
              const { isError, result } = await executeLiveTool(toolName, args, {
                complaints: complaintsRef.current,
                navigateTo: navigateToRef.current,
                setGrievanceTab: setGrievanceTabRef.current,
                onDraftSaved: (draft) => setSavedDraft(draft),
                onNavigate: (sec) => setSuggestedSection(sec),
              });
              setToolEvents((prev) =>
                prev.map((item) =>
                  item.id === callId ? { ...item, state: isError ? 'error' : 'done' } : item
                )
              );
              if (!closingRef.current && sessionRef.current === activeSession && callId) {
                try {
                  await activeSession.send({
                    event_type: 'function_result',
                    call_id: callId,
                    name: toolName,
                    is_error: isError,
                    result,
                  });
                } catch {
                  // Ignore send failures if closing
                }
              }
              continue;
            }

            if (type === 'interaction.requires_reconnection') {
              shouldReconnect = true;
              break;
            }

            if (type === 'error') {
              const code = String(event?.error?.code || '').toLowerCase();
              if (code.includes('rate_limit') || code.includes('quota') || code.includes('too_many')) {
                setErrorCode('rate_limited');
              } else {
                setErrorCode('generic');
              }
              await releaseAllResources({ keepaliveRevoke: false, targetStatus: 'error' });
              return;
            }
          }
        } catch {
          if (closingRef.current) return;
          setErrorCode('generic');
          await releaseAllResources({ keepaliveRevoke: false, targetStatus: 'error' });
          return;
        }

        if (shouldReconnect && !closingRef.current) {
          if (
            reconnectCount >= MAX_RECONNECT_ATTEMPTS ||
            !clientAiRef.current ||
            !transportRef.current
          ) {
            setErrorCode('generic');
            await releaseAllResources({ keepaliveRevoke: false, targetStatus: 'error' });
            return;
          }
          reconnectCount += 1;
          setStatus('reconnecting');
          try {
            activeSession.detach();
          } catch {
            // Ignore detach error
          }
          try {
            const nextSession = await clientAiRef.current.interactions.connect(
              interactionId,
              { transport: transportRef.current, api_version: 'v1beta' },
              { timeout_ms: 30_000 }
            );
            if (closingRef.current) {
              try {
                await nextSession.complete();
              } catch {
                // Ignore
              }
              return;
            }
            sessionRef.current = nextSession;
            activeSession = nextSession;
            setStatus('connected');
          } catch {
            setErrorCode('generic');
            await releaseAllResources({ keepaliveRevoke: false, targetStatus: 'error' });
            return;
          }
        } else {
          break;
        }
      }
    },
    [releaseAllResources]
  );

  const startSession = useCallback(
    async ({ model = 'gemini-live-1', lang = 'en', consentGranted = false } = {}) => {
      if (!consentGranted) {
        setErrorCode('consent');
        setStatus('error');
        return;
      }
      if (!isSupabaseConfigured) {
        setErrorCode('backend_missing');
        setStatus('error');
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setErrorCode('offline');
        setStatus('error');
        return;
      }
      if (!isWebRtcLiveSupported()) {
        setErrorCode('unsupported');
        setStatus('error');
        return;
      }

      closingRef.current = false;
      setErrorCode('');
      setCameraError('');
      setMuted(false);
      setCaptions([]);
      setToolEvents([]);
      setSavedDraft(null);
      setSuggestedSection('');
      setCameraStoppedNotice(false);
      setStatus('connecting');

      let mediaStream = null;
      try {
        mediaStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
      } catch {
        setErrorCode('mic_denied');
        setStatus('error');
        return;
      }

      if (closingRef.current) {
        for (const t of mediaStream.getTracks()) t.stop();
        return;
      }
      micStreamRef.current = mediaStream;

      const minted = await createLiveSessionRemote({
        model,
        lang,
        consentGranted: true,
        thinkingLevel: 'medium',
      });

      if (closingRef.current) {
        for (const t of mediaStream.getTracks()) t.stop();
        micStreamRef.current = null;
        if (minted.ok) {
          revokeLiveSessionRemote({
            interactionId: minted.interactionId,
            authToken: minted.authToken,
          }).catch(() => {});
        }
        return;
      }

      if (!minted.ok) {
        for (const t of mediaStream.getTracks()) t.stop();
        micStreamRef.current = null;
        if (minted.reason === 'ai_not_configured') setErrorCode('not_configured');
        else if (minted.httpStatus === 429 || minted.reason === 'rate_limited' || minted.reason === 'ai_rate_limited') {
          setErrorCode('rate_limited');
        } else if (minted.reason === 'consent_required') setErrorCode('consent');
        else setErrorCode('generic');
        setStatus('error');
        return;
      }

      credsRef.current = {
        interactionId: minted.interactionId,
        authToken: minted.authToken,
        revoked: false,
      };
      setActiveModel(minted.model);

      try {
        const { GoogleGenAI, InteractionWebRTCTransport } = await import('@google/genai');
        const clientAi = new GoogleGenAI({
          apiKey: minted.authToken,
          apiVersion: 'v1beta',
        });
        const transport = new InteractionWebRTCTransport({
          mediaStream,
          audioElement: audioElementRef.current || undefined,
        });

        clientAiRef.current = clientAi;
        transportRef.current = transport;

        const session = await clientAi.interactions.connect(
          minted.interactionId,
          { transport, api_version: 'v1beta' },
          { timeout_ms: 30_000 }
        );

        if (closingRef.current) {
          try {
            await session.complete();
          } catch {
            // Ignore
          }
          revokeCreds(false);
          return;
        }

        sessionRef.current = session;
        setStatus('connected');

        const expiresMs = minted.expiresAt ? Date.parse(minted.expiresAt) : Date.now() + 10 * 60 * 1000;
        const ttlMs = Math.max(5_000, expiresMs - Date.now() - 10_000);
        setRemainingSec(Math.ceil(ttlMs / 1000));

        countdownTimerRef.current = setInterval(() => {
          const left = Math.max(0, Math.ceil((expiresMs - 10_000 - Date.now()) / 1000));
          setRemainingSec(left);
        }, 1000);

        expiryTimerRef.current = setTimeout(() => {
          releaseAllResources({ keepaliveRevoke: false, targetStatus: 'ended' });
        }, ttlMs);

        runReceiveLoop(session, minted.interactionId, 0);
      } catch {
        setErrorCode('generic');
        await releaseAllResources({ keepaliveRevoke: false, targetStatus: 'error' });
      }
    },
    [releaseAllResources, revokeCreds, runReceiveLoop]
  );

  // Clean up on pagehide and unmount so no microphone/camera or token leaks.
  useEffect(() => {
    const handlePageHide = () => {
      releaseAllResources({ keepaliveRevoke: true, targetStatus: null });
    };
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      releaseAllResources({ keepaliveRevoke: true, targetStatus: null });
    };
  }, [releaseAllResources]);

  return {
    status,
    errorCode,
    activeModel,
    muted,
    cameraActive,
    cameraError,
    cameraStoppedNotice,
    captions,
    toolEvents,
    savedDraft,
    suggestedSection,
    remainingSec,
    audioElementRef,
    videoPreviewRef,
    startSession,
    endSession,
    toggleMute,
    toggleCamera,
    clearCaptions,
    clearSavedDraft: () => setSavedDraft(null),
  };
}

# NLPulse voice engine

## Existing capabilities retained
The application continues to use the Web Speech API for browser speech recognition and speech synthesis. Existing voice navigation, symptom intake, emergency routing, screen controls, translation phrases and manual microphone flows remain in place.

## Improvements in this package
- A stop-only recognition listener is attempted while speech synthesis is active. An exact `stop` / `stop now` / `cancel` command (plus Hindi, Kannada, Telugu and Tamil equivalents) dispatches a global stop event.
- The global stop cancels speech synthesis, aborts active recognition, invalidates the current conversational flow and disables hands-free listening until the user starts it again.
- Transcript language detection recognises the scripts used by Hindi/Marathi, Kannada, Telugu, Tamil, Malayalam, Bengali and Gujarati, plus a small, intentionally conservative Romanised vocabulary. Detected changes are broadcast through the existing `voice-language` event so the application language selector stays in sync.
- Speech voice ranking prefers voices matching the selected Indian locale, common Indian voice names and voices labelled natural/neural/online. A user's saved per-language voice choice remains preferred when available.
- The health symptom matcher includes more common Romanised symptom spellings.
- The consultation phrase bank has 127 entries with English, Hindi, Kannada, Telugu and Tamil text.

## Browser and safety limitations
The Web Speech API does not expose a universal language-independent recogniser or a guaranteed neural voice. Language detection here runs on the recogniser's transcript; it cannot recover speech that the browser failed to recognise. The recogniser may also be unavailable, blocked, offline, or unable to run concurrently with speech synthesis. In those cases the user can select a language manually, use the visible controls, or type.

The stop-only listener is best-effort. The visible voice/microphone controls remain the reliable fallback. This prototype is not a medical device and does not replace emergency services or a clinician. For emergencies in India call 108 or 112.

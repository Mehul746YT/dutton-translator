# Dutton Translator

Official website and Punjabi-first translation suite by **Dutton & Co.**

![Dutton Translator Logo](logo.png)

## Overview

Dutton Translator supports text translation across 105 target languages, with a Punjabi-first experience featuring Gurmukhi text, Romanized pronunciation guidance, a curated phrasebook, continuous dictation and voice-assisted translation. Voice availability varies by language, browser and installed device voices. Selected phrasebook text is available offline after the application has loaded.

## Features

- **Heritage Dutton Brand & Fixed Theme**: Built with Dutton's signature dark obsidian styling (`#121212`, `#181818`, `--dutton-gold #c8933b`), Bitter & Inter typography, and the Dutton Sovereign Crest emblem.
- **Punjabi-First Experience (ਪੰਜਾਬੀ)**: Gurmukhi script support, Romanized pronunciation guidance, and Punjabi set as the default target language.
- **105 Target Languages + Auto Detect**: Searchable language selector modal, quick-access tabs, bidirectional language swapping, and RTL text direction support.
- **Voice-Assisted Translation**:
  - **Continuous Dictation & Passage Builder**: Click-to-toggle speech recognition (in supported browsers such as Chrome and Edge) that appends newly spoken phrases onto existing text without erasing your passage.
  - **Voice Playback**: Best-effort voice pronunciation with `0.8x`, `1.0x`, and `1.2x` speed controls, sentence chunking, and browser `SpeechSynthesis` fallback when available on the user's device.
  - **Two-Way Conversation Mode**: Split English and Punjabi voice controls for alternating spoken exchanges.
- **Punjabi Heritage Phrasebook & Local History**: Curated phrases across Greetings, Business, Land/Agriculture, and Travel—available to read offline once the app shell is cached—plus `localStorage` translation history.
- **Offline App Shell & Fallback**: Service worker caches the core application shell and Punjabi Vault text after the first load, with exact-match offline phrasebook fallback for `English -> Punjabi` (including `Auto Detect -> Punjabi` for English phrases) and `Punjabi -> English`.

## Known Scope & Limitations

- **Live Translation & Audio**: Live translation across all 105 target languages and hosted TTS audio streams require an active internet connection and rely on public third-party endpoints (`translate.googleapis.com` / `translate.google.com` / `api.mymemory.translated.net`) on a best-effort basis.
- **Voice Availability**: Hosted TTS coverage and local device `SpeechSynthesis` voices vary by language, browser, and OS voice packs (for example, some languages do not have hosted TTS support and depend on device-installed voices).
- **Speech Recognition**: Continuous voice dictation relies on the browser Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) and is not supported in all browsers.
- **Offline Mode**: Arbitrary text translation is not available offline; offline fallback is limited to curated exact-match English/Punjabi phrases, and offline audio playback requires a compatible voice installed locally on the device.

## Quick Start

Serve the directory over HTTP/HTTPS (recommended so the Service Worker and Web Speech features work properly):

```bash
# Python
python -m http.server 8080

# Or Node
npx serve .
```

Then visit `http://localhost:8080`.

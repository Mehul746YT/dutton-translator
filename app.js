// Dutton Translator - Core Application Engine
// Engineered for Dutton & Co. Heritage Platform

(function() {
  'use strict';

  // --- STATE ---
  const state = {
    sourceLang: 'auto',
    targetLang: 'pa', // Default target: Punjabi (ਪੰਜਾਬੀ)
    detectedLang: null,
    sourceText: '',
    translatedText: '',
    phoneticText: '',
    isTranslating: false,
    isListening: false,
    isRecognitionStarting: false,
    speechRecognitionSupported: false,
    userWantsRecording: false, // True while continuous recording is active
    pendingPostStopTranslate: false,
    baseRecordingText: '',     // Preserves existing passage across dictation sessions
    recordingSeconds: 0,
    recordingInterval: null,
    activeListeningMode: 'studio', // 'studio' | 'convo-a' | 'convo-b'
    speechSpeed: 1.0,
    history: [],
    starred: []
  };

  // Timers & media references
  let debounceTimer = null;
  let recognitionRestartTimer = null;
  let toastTimer = null;
  let toastHideTimer = null;
  let translationRequestId = 0;

  let recognitionInstance = null;
  let audioPlayer = null;
  let audioTimeoutTimer = null;
  let isPlayingSpeech = false;
  let playbackSessionId = 0;
  let currentSpeechKey = '';
  let speechQueue = [];
  let speechQueueIndex = 0;

  // --- DOM ELEMENTS ---
  const els = {
    // Nav & Views
    navTranslator: document.getElementById('nav-translator'),
    navConversation: document.getElementById('nav-conversation'),
    navPhrasebook: document.getElementById('nav-phrasebook'),
    navHistory: document.getElementById('nav-history'),
    historyCounter: document.getElementById('history-counter'),
    mobileModeToggle: document.getElementById('mobile-mode-toggle'),
    mobileMenu: document.getElementById('mobile-menu'),

    viewTranslator: document.getElementById('view-translator'),
    viewConversation: document.getElementById('view-conversation'),
    viewPhrasebook: document.getElementById('view-phrasebook'),
    viewHistory: document.getElementById('view-history'),

    // Network Status Indicators
    networkStatusDot: document.getElementById('network-status-dot'),
    networkStatusBanner: document.getElementById('network-status-banner'),
    footerNetworkIndicator: document.getElementById('footer-network-indicator'),
    footerNetworkDot: document.getElementById('footer-network-dot'),
    footerNetworkText: document.getElementById('footer-network-text'),

    // Studio Elements
    sourceTabsContainer: document.getElementById('source-tabs-container'),
    targetTabsContainer: document.getElementById('target-tabs-container'),
    btnSwapLanguages: document.getElementById('btn-swap-languages'),

    sourceLangFlag: document.getElementById('source-lang-flag'),
    sourceLangDisplay: document.getElementById('source-lang-display'),
    detectedBadge: document.getElementById('detected-badge'),
    sourceText: document.getElementById('source-text'),
    btnClearSource: document.getElementById('btn-clear-source'),
    charCount: document.getElementById('char-count'),
    btnTranslateManual: document.getElementById('btn-translate-manual'),

    // Continuous Recording Elements
    sourceCard: document.getElementById('source-card'),
    micRing1: document.getElementById('mic-ring-1'),
    micRing2: document.getElementById('mic-ring-2'),
    micRing3: document.getElementById('mic-ring-3'),
    micAudioBars: document.getElementById('mic-audio-bars'),
    recordingStatusBar: document.getElementById('recording-status-bar'),
    recordingTimer: document.getElementById('recording-timer'),
    btnStopContinuous: document.getElementById('btn-stop-continuous'),
    speechLiveBar: document.getElementById('speech-live-bar'),
    speechLiveInterim: document.getElementById('speech-live-interim'),

    // Voice & Input Controls
    btnMic: document.getElementById('btn-mic'),
    micIcon: document.getElementById('mic-icon'),
    micLabel: document.getElementById('mic-label'),
    btnSpeakSource: document.getElementById('btn-speak-source'),
    btnPaste: document.getElementById('btn-paste'),

    // Target Output & Voice Locale
    targetLangFlag: document.getElementById('target-lang-flag'),
    targetLangDisplay: document.getElementById('target-lang-display'),
    accentBadge: document.getElementById('accent-badge'),
    accentName: document.getElementById('accent-name'),
    targetPlaceholder: document.getElementById('target-placeholder'),
    targetText: document.getElementById('target-text'),
    targetPhonetics: document.getElementById('target-phonetics'),
    translationSpinner: document.getElementById('translation-spinner'),
    engineBadge: document.getElementById('engine-badge'),

    // Target Voice & Action Controls
    btnSpeakTarget: document.getElementById('btn-speak-target'),
    audioWaveBox: document.getElementById('audio-wave-box'),
    voiceSpeedSelect: document.getElementById('voice-speed-select'),
    btnCopyTarget: document.getElementById('btn-copy-target'),
    copyTooltip: document.getElementById('copy-tooltip'),
    btnStarTarget: document.getElementById('btn-star-target'),
    btnShareTarget: document.getElementById('btn-share-target'),
    btnFullscreenTarget: document.getElementById('btn-fullscreen-target'),

    // Language Modal
    langModal: document.getElementById('lang-modal'),
    modalTitle: document.getElementById('modal-title'),
    modalSearchInput: document.getElementById('modal-search-input'),
    modalLangGrid: document.getElementById('modal-lang-grid'),
    btnCloseModal: document.getElementById('btn-close-modal'),

    // Fullscreen View
    fullscreenModal: document.getElementById('fullscreen-modal'),
    fsTargetLang: document.getElementById('fs-target-lang'),
    fsTargetText: document.getElementById('fs-target-text'),
    fsSourceText: document.getElementById('fs-source-text'),
    fsBtnSpeak: document.getElementById('fs-btn-speak'),
    fsBtnCopy: document.getElementById('fs-btn-copy'),
    btnCloseFullscreen: document.getElementById('btn-close-fullscreen'),

    // Toast
    toast: document.getElementById('toast'),
    toastMessage: document.getElementById('toast-message'),

    // Phrase Starters
    phraseStarters: document.getElementById('phrase-starters'),

    // Convo Elements
    convoFeed: document.getElementById('convo-feed'),
    btnConvoMicA: document.getElementById('btn-convo-mic-a'),
    btnConvoMicB: document.getElementById('btn-convo-mic-b'),
    btnBackToTranslator: document.getElementById('btn-back-to-translator'),
    btnBackToTranslatorPhrase: document.getElementById('btn-back-to-translator-phrase'),
    btnBackToTranslatorHist: document.getElementById('btn-back-to-translator-hist'),

    // Phrasebook & History
    phrasebookList: document.getElementById('phrasebook-list'),
    historyList: document.getElementById('history-list'),
    btnClearHistory: document.getElementById('btn-clear-history')
  };

  let modalMode = 'source'; // 'source' or 'target'

  // --- INITIALIZATION ---
  function init() {
    loadStoredData();
    renderLanguageTabs();
    populatePhrasebook();
    bindEvents();
    updateUIForSelectedLanguages();
    updateHistoryCounter();
    updateNetworkStatusUI();
    setupSpeechRecognition();
    registerServiceWorker();
  }

  // --- SERVICE WORKER REGISTRATION ---
  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') return;

    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js')
        .then((registration) => {
          registration.addEventListener('updatefound', () => {
            const newWorker = registration.installing;
            if (!newWorker) return;
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                showToast('App updated for offline and performance improvements.');
              }
            });
          });
        })
        .catch((err) => {
          console.warn('Service worker registration skipped:', err);
        });
    });
  }

  // --- NETWORK STATUS UI ---
  function updateNetworkStatusUI() {
    const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;

    if (els.networkStatusDot && els.networkStatusBanner) {
      if (isOnline) {
        els.networkStatusDot.className = 'w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse';
        els.networkStatusBanner.textContent = '105 TARGET LANGUAGES + AUTO DETECT • PUNJABI-FIRST VOICE SUITE';
      } else {
        els.networkStatusDot.className = 'w-1.5 h-1.5 rounded-full bg-amber-400';
        els.networkStatusBanner.textContent = 'OFFLINE MODE • PUNJABI VAULT & EXACT PHRASE FALLBACK READY';
      }
    }

    if (els.footerNetworkIndicator && els.footerNetworkDot && els.footerNetworkText) {
      if (isOnline) {
        els.footerNetworkIndicator.className = 'flex items-center gap-1.5 text-emerald-400';
        els.footerNetworkDot.className = 'w-2 h-2 rounded-full bg-emerald-400 animate-pulse';
        els.footerNetworkText.textContent = 'Online • Ready';
      } else {
        els.footerNetworkIndicator.className = 'flex items-center gap-1.5 text-amber-400';
        els.footerNetworkDot.className = 'w-2 h-2 rounded-full bg-amber-400';
        els.footerNetworkText.textContent = 'Offline • Phrasebook Mode';
      }
    }
  }

  // --- LOCAL STORAGE ---
  function loadStoredData() {
    try {
      const savedHistory = localStorage.getItem('dutton_translator_history');
      if (savedHistory) state.history = JSON.parse(savedHistory);

      const savedStarred = localStorage.getItem('dutton_translator_starred');
      if (savedStarred) state.starred = JSON.parse(savedStarred);
    } catch (e) {
      console.warn('Storage read failed:', e);
    }
  }

  function persistHistory() {
    try {
      localStorage.setItem('dutton_translator_history', JSON.stringify(state.history.slice(0, 50)));
      localStorage.setItem('dutton_translator_starred', JSON.stringify(state.starred));
    } catch (e) {
      console.warn('Storage write failed:', e);
    }
    updateHistoryCounter();
  }

  function updateHistoryCounter() {
    if (els.historyCounter) {
      els.historyCounter.textContent = state.history.length;
    }
  }

  // --- LANGUAGE & VOICE LABEL HELPERS ---
  function getLang(code) {
    return LANGUAGES.find(l => l.code === code) || { code, name: code, native: code, flag: '🌐', speech: 'en-US' };
  }

  function getVoiceBadgeLabel(code) {
    const l = getLang(code);
    return `${l.name} Voice (${l.speech || code})`;
  }

  // --- RENDER TABS ---
  function renderLanguageTabs() {
    els.sourceTabsContainer.innerHTML = '';
    POPULAR_SOURCE_CODES.forEach(code => {
      const lang = getLang(code);
      const btn = document.createElement('button');
      btn.className = `lang-tab text-xs px-3 py-1.5 rounded-lg border border-[#2a2825] bg-[#121212] text-[#8e887f] hover:text-white hover:border-[#453e34] ${state.sourceLang === code ? 'active' : ''}`;
      btn.innerHTML = `<span>${lang.flag}</span> <span class="ml-1">${lang.name}</span>`;
      btn.addEventListener('click', () => {
        setSourceLanguage(code);
      });
      els.sourceTabsContainer.appendChild(btn);
    });

    const moreSourceBtn = document.createElement('button');
    moreSourceBtn.className = 'lang-tab text-xs px-2.5 py-1.5 rounded-lg border border-[#38332c] bg-[#1e1d1b] text-[#c8933b] hover:bg-[#252320] flex items-center gap-1';
    moreSourceBtn.innerHTML = `<span>More</span> <i class="fa-solid fa-chevron-down text-[10px]"></i>`;
    moreSourceBtn.addEventListener('click', () => openLanguageModal('source'));
    els.sourceTabsContainer.appendChild(moreSourceBtn);

    els.targetTabsContainer.innerHTML = '';
    POPULAR_TARGET_CODES.forEach(code => {
      const lang = getLang(code);
      const btn = document.createElement('button');
      btn.className = `lang-tab text-xs px-3 py-1.5 rounded-lg border border-[#2a2825] bg-[#121212] text-[#8e887f] hover:text-white hover:border-[#453e34] ${state.targetLang === code ? 'active' : ''}`;
      btn.innerHTML = `<span>${lang.flag}</span> <span class="ml-1">${lang.name}</span>`;
      btn.addEventListener('click', () => {
        setTargetLanguage(code);
      });
      els.targetTabsContainer.appendChild(btn);
    });

    const moreTargetBtn = document.createElement('button');
    moreTargetBtn.className = 'lang-tab text-xs px-2.5 py-1.5 rounded-lg border border-[#38332c] bg-[#1e1d1b] text-[#c8933b] hover:bg-[#252320] flex items-center gap-1';
    moreTargetBtn.innerHTML = `<span>More</span> <i class="fa-solid fa-chevron-down text-[10px]"></i>`;
    moreTargetBtn.addEventListener('click', () => openLanguageModal('target'));
    els.targetTabsContainer.appendChild(moreTargetBtn);
  }

  function setSourceLanguage(code) {
    stopSpeaking();
    state.sourceLang = code;
    updateUIForSelectedLanguages();
    renderLanguageTabs();
    if (state.sourceText.trim() || els.sourceText.value.trim()) triggerTranslation();
  }

  function setTargetLanguage(code) {
    if (code === 'auto') return;
    stopSpeaking();
    state.targetLang = code;
    updateUIForSelectedLanguages();
    renderLanguageTabs();
    if (state.sourceText.trim() || els.sourceText.value.trim()) triggerTranslation();
  }

  function updateUIForSelectedLanguages() {
    const sLang = getLang(state.sourceLang);
    const tLang = getLang(state.targetLang);

    els.sourceLangFlag.textContent = sLang.flag;
    els.sourceLangDisplay.textContent = state.sourceLang === 'auto' ? 'Auto Detect' : `${sLang.name} (${sLang.native})`;

    els.targetLangFlag.textContent = tLang.flag;
    els.targetLangDisplay.textContent = `${tLang.name} (${tLang.native})`;

    if (els.accentName) {
      els.accentName.textContent = getVoiceBadgeLabel(state.targetLang);
    }

    if (state.sourceLang !== 'auto') {
      els.detectedBadge.classList.add('hidden');
    }

    els.sourceText.dir = sLang.dir || 'ltr';
    els.targetText.dir = tLang.dir || 'ltr';
  }

  // --- SWAP LANGUAGES ---
  function swapLanguages() {
    stopSpeaking();
    if (state.sourceLang === 'auto') {
      const actualSource = state.detectedLang || 'en';
      state.sourceLang = state.targetLang;
      state.targetLang = actualSource;
    } else {
      const temp = state.sourceLang;
      state.sourceLang = state.targetLang;
      state.targetLang = temp;
    }

    if (state.translatedText) {
      state.sourceText = state.translatedText;
      state.baseRecordingText = state.translatedText;
      els.sourceText.value = state.sourceText;
      updateCharCount();
    }

    updateUIForSelectedLanguages();
    renderLanguageTabs();
    showToast('Languages swapped');

    if (els.sourceText.value.trim()) {
      triggerTranslation();
    }
  }

  // --- MODAL LANGUAGE PICKER ---
  function openLanguageModal(mode) {
    modalMode = mode;
    els.modalTitle.textContent = mode === 'source' ? 'Select Source Language' : 'Select Target Language';
    els.modalSearchInput.value = '';
    renderModalLanguages('');
    els.langModal.classList.remove('hidden');
    els.modalSearchInput.focus();
  }

  function closeLanguageModal() {
    els.langModal.classList.add('hidden');
  }

  function renderModalLanguages(filter) {
    els.modalLangGrid.innerHTML = '';
    const query = filter.toLowerCase().trim();

    const filtered = LANGUAGES.filter(l => {
      if (modalMode === 'target' && l.code === 'auto') return false;
      if (!query) return true;
      return l.name.toLowerCase().includes(query) ||
             l.native.toLowerCase().includes(query) ||
             l.code.toLowerCase().includes(query);
    });

    if (filtered.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'col-span-2 py-8 text-center text-[#8e887f] text-sm font-mono';
      empty.textContent = 'No matching languages found.';
      els.modalLangGrid.appendChild(empty);
      return;
    }

    const fragment = document.createDocumentFragment();
    filtered.forEach(lang => {
      const item = document.createElement('button');
      const isSelected = (modalMode === 'source' ? state.sourceLang : state.targetLang) === lang.code;
      item.className = `flex items-center justify-between p-3 rounded-xl border text-left transition ${
        isSelected
          ? 'bg-[#262421] border-[#c8933b] text-[#c8933b]'
          : 'bg-[#151515] border-[#2a2825] hover:border-[#453e34] text-[#f3eee6] hover:bg-[#1c1b19]'
      }`;

      item.innerHTML = `
        <div class="flex items-center gap-2.5">
          <span class="text-lg">${lang.flag}</span>
          <div>
            <div class="text-sm font-medium ${isSelected ? 'text-[#c8933b]' : 'text-white'}">${lang.name}</div>
            <div class="text-[11px] text-[#8e887f] font-sans">${lang.native}</div>
          </div>
        </div>
        <span class="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-[#121212] text-[#8e887f] border border-[#2a2825]">${lang.code}</span>
      `;

      item.addEventListener('click', () => {
        if (modalMode === 'source') {
          setSourceLanguage(lang.code);
        } else {
          setTargetLanguage(lang.code);
        }
        closeLanguageModal();
      });

      fragment.appendChild(item);
    });
    els.modalLangGrid.appendChild(fragment);
  }

  // --- OFFLINE FALLBACK MATCHING ---
  function normalizePhraseKey(str) {
    return String(str || '')
      .trim()
      .replace(/\s+/g, ' ')
      .toLowerCase();
  }

  function stripTrailingPunctuation(str) {
    return str.replace(/[.!?।॥]+$/g, '').trim();
  }

  function containsGurmukhi(str) {
    return /[\u0A00-\u0A7F]/.test(str);
  }

  function containsLatin(str) {
    return /[a-zA-Z]/.test(str);
  }

  function matchDictionary(dict, rawText) {
    if (!dict) return null;
    const norm = normalizePhraseKey(rawText);
    if (Object.prototype.hasOwnProperty.call(dict, norm)) {
      return dict[norm];
    }
    const stripped = stripTrailingPunctuation(norm);
    if (stripped && Object.prototype.hasOwnProperty.call(dict, stripped)) {
      return dict[stripped];
    }
    return null;
  }

  function lookupOfflineFallback(text, sourceCode, targetCode) {
    const sl = String(sourceCode || '').toLowerCase();
    const tl = String(targetCode || '').toLowerCase();

    // 1. English -> Punjabi
    if (sl === 'en' && tl === 'pa') {
      const hit = matchDictionary(PHRASEBOOK_FALLBACK['en-pa'], text);
      if (hit) {
        return { text: hit, phonetic: '', detectedSource: null, engine: 'Offline Phrasebook' };
      }
      return null;
    }

    // 2. Auto Detect -> Punjabi (only when input is Latin English text without Gurmukhi)
    if (sl === 'auto' && tl === 'pa') {
      if (containsLatin(text) && !containsGurmukhi(text)) {
        const hit = matchDictionary(PHRASEBOOK_FALLBACK['en-pa'], text);
        if (hit) {
          return { text: hit, phonetic: '', detectedSource: 'en', engine: 'Offline Phrasebook' };
        }
      }
      return null;
    }

    // 3. Punjabi -> English (and Auto Detect -> English when input is Gurmukhi Punjabi)
    if ((sl === 'pa' || (sl === 'auto' && containsGurmukhi(text))) && tl === 'en') {
      const hit = matchDictionary(PHRASEBOOK_FALLBACK['pa-en'], text);
      if (hit) {
        return {
          text: hit,
          phonetic: '',
          detectedSource: sl === 'auto' ? 'pa' : null,
          engine: 'Offline Phrasebook'
        };
      }
      return null;
    }

    return null;
  }

  // --- FETCH WITH TIMEOUT HELPER ---
  async function fetchWithTimeout(url, timeoutMs = 8000) {
    if (typeof AbortController === 'undefined') {
      return fetch(url);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  // --- CORE TRANSLATION ENGINE ---
  async function triggerTranslation() {
    const text = els.sourceText.value.trim();
    if (!text) {
      clearTargetUI();
      return;
    }

    const requestId = ++translationRequestId;
    state.sourceText = text;
    setLoadingState(true);

    try {
      const result = await translateMultiEngine(text, state.sourceLang, state.targetLang);

      // Ignore stale responses if user triggered a newer translation
      if (requestId !== translationRequestId) return;

      state.translatedText = result.text;
      state.phoneticText = result.phonetic || '';
      if (els.engineBadge && result.engine) {
        els.engineBadge.textContent = result.engine;
      }

      if (result.detectedSource) {
        state.detectedLang = result.detectedSource;
        const dLang = getLang(result.detectedSource);
        els.detectedBadge.textContent = `Detected: ${dLang.name}`;
        els.detectedBadge.classList.remove('hidden');
      } else if (state.sourceLang !== 'auto') {
        els.detectedBadge.classList.add('hidden');
      }

      renderTargetOutput(result.text, result.phonetic);
      logToHistory(text, result.text, state.sourceLang, state.targetLang);
    } catch (err) {
      if (requestId !== translationRequestId) return;
      console.warn('Translation unavailable:', err.message);
      if (els.engineBadge) {
        els.engineBadge.textContent = navigator.onLine === false ? 'Offline' : 'Unavailable';
      }
      renderTargetError(err.message);
    } finally {
      if (requestId === translationRequestId) {
        setLoadingState(false);
      }
    }
  }

  // Multi-engine fallback: Google GTX (public) -> MyMemory (public) -> Offline Phrasebook exact match
  async function translateMultiEngine(text, sl, tl) {
    const sourceCode = sl;
    const targetCode = tl;
    const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;

    if (isOnline) {
      // 1. Google Translate public GTX endpoint (best-effort; supports 105 target languages)
      try {
        const gUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(sourceCode)}&tl=${encodeURIComponent(targetCode)}&dt=t&dt=rm&q=${encodeURIComponent(text)}`;
        const res = await fetchWithTimeout(gUrl, 8000);
        if (res.ok) {
          const data = await res.json();
          let translated = '';
          let phonetic = '';

          if (data && data[0]) {
            data[0].forEach(chunk => {
              if (chunk[0]) translated += chunk[0];
              if (chunk[3]) phonetic += chunk[3] + ' ';
              else if (chunk[2]) phonetic += chunk[2] + ' ';
            });
          }

          const detected = data[2] || (data[8] && data[8][0] ? data[8][0][0] : null);

          if (translated) {
            return {
              text: translated,
              phonetic: phonetic.trim(),
              detectedSource: detected,
              engine: 'Google Translate'
            };
          }
        }
      } catch (e) {
        console.warn('Primary translate request failed, trying MyMemory:', e.message);
      }

      // 2. MyMemory Public Translation API (Secondary fallback)
      try {
        const myPair = `${sourceCode === 'auto' ? 'en' : sourceCode}|${targetCode}`;
        const mUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${encodeURIComponent(myPair)}`;
        const res = await fetchWithTimeout(mUrl, 8000);
        if (res.ok) {
          const data = await res.json();
          if (data.responseData && data.responseData.translatedText && data.responseStatus !== 403) {
            return {
              text: data.responseData.translatedText,
              phonetic: '',
              detectedSource: null,
              engine: 'MyMemory Fallback'
            };
          }
        }
      } catch (e) {
        console.warn('MyMemory fallback failed:', e.message);
      }
    }

    // 3. Exact-match Offline Punjabi Phrasebook Fallback (en->pa, auto(en)->pa, pa->en)
    const offlineHit = lookupOfflineFallback(text, sourceCode, targetCode);
    if (offlineHit) {
      return offlineHit;
    }

    if (!isOnline) {
      throw new Error('You are offline. Arbitrary text translation requires an internet connection; exact English ↔ Punjabi phrases and Punjabi Vault text remain available offline.');
    }

    throw new Error('Translation services are temporarily unreachable and no exact offline phrase match was found.');
  }

  function renderTargetOutput(translated, phonetics) {
    els.targetPlaceholder.classList.add('hidden');
    els.targetText.classList.remove('hidden');
    els.targetText.textContent = translated;

    if (phonetics) {
      els.targetPhonetics.textContent = `Pronunciation: [ ${phonetics} ]`;
      els.targetPhonetics.classList.remove('hidden');
    } else {
      els.targetPhonetics.classList.add('hidden');
    }
  }

  function renderTargetError(msg) {
    state.translatedText = '';
    state.phoneticText = '';
    els.targetPlaceholder.classList.add('hidden');
    els.targetText.classList.remove('hidden');
    els.targetText.textContent = '';

    const span = document.createElement('span');
    span.className = 'text-amber-400 font-sans text-sm flex items-start gap-2';
    const icon = document.createElement('i');
    icon.className = 'fa-solid fa-triangle-exclamation mt-0.5 flex-shrink-0';
    const textNode = document.createTextNode(msg);
    span.appendChild(icon);
    span.appendChild(textNode);
    els.targetText.appendChild(span);

    els.targetPhonetics.classList.add('hidden');
  }

  function clearTargetUI() {
    state.translatedText = '';
    state.phoneticText = '';
    els.targetText.textContent = '';
    els.targetText.classList.add('hidden');
    els.targetPhonetics.classList.add('hidden');
    els.targetPlaceholder.classList.remove('hidden');
  }

  function setLoadingState(loading) {
    state.isTranslating = loading;
    if (loading) {
      els.translationSpinner.classList.remove('hidden');
      els.translationSpinner.classList.add('flex');
    } else {
      els.translationSpinner.classList.add('hidden');
      els.translationSpinner.classList.remove('flex');
    }
  }

  // --- CONTINUOUS SPEECH RECOGNITION (PASSAGE CONTINUATION) ---
  function setupSpeechRecognition() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    state.speechRecognitionSupported = Boolean(SpeechRec);

    if (!SpeechRec) {
      if (els.btnMic) {
        els.btnMic.title = 'Voice dictation is not supported in this browser (try Chrome or Edge)';
      }
      if (els.btnConvoMicA) {
        els.btnConvoMicA.title = 'Voice dictation is not supported in this browser';
      }
      if (els.btnConvoMicB) {
        els.btnConvoMicB.title = 'Voice dictation is not supported in this browser';
      }
      return;
    }

    recognitionInstance = new SpeechRec();
    recognitionInstance.continuous = true;
    recognitionInstance.interimResults = true;

    recognitionInstance.onstart = () => {
      state.isRecognitionStarting = false;
      state.isListening = true;
      if (state.activeListeningMode === 'studio') {
        if (els.recordingStatusBar) els.recordingStatusBar.classList.remove('hidden');
        if (els.speechLiveBar) els.speechLiveBar.classList.remove('hidden');
        if (els.micRing1) els.micRing1.classList.remove('hidden');
        if (els.micRing2) els.micRing2.classList.remove('hidden');
        if (els.micRing3) els.micRing3.classList.remove('hidden');
        if (els.micAudioBars) {
          els.micAudioBars.classList.remove('hidden');
          els.micAudioBars.classList.add('inline-flex');
        }
        if (els.sourceCard) els.sourceCard.classList.add('card-recording-glow');
        els.btnMic.classList.add('mic-recording-active');
        if (els.micIcon) {
          els.micIcon.className = 'fa-solid fa-stop text-base text-red-400';
        }
        if (els.micLabel) {
          els.micLabel.textContent = 'Stop Recording';
        }
        startRecordingTimer();
      } else if (state.activeListeningMode === 'convo-a') {
        els.btnConvoMicA.classList.add('recording-pulse');
      } else if (state.activeListeningMode === 'convo-b') {
        els.btnConvoMicB.classList.add('recording-pulse');
      }
    };

    recognitionInstance.onresult = (event) => {
      let interim = '';
      let finalChunk = '';

      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          finalChunk += event.results[i][0].transcript + ' ';
        } else {
          interim += event.results[i][0].transcript;
        }
      }

      if (state.activeListeningMode === 'studio') {
        if (els.speechLiveInterim) {
          els.speechLiveInterim.textContent = interim || finalChunk.trim();
        }

        // Append finalized speech permanently onto the existing passage
        if (finalChunk.trim()) {
          const trimmed = finalChunk.trim();
          if (state.baseRecordingText) {
            const lastChar = state.baseRecordingText.slice(-1);
            const needsSpace = ![' ', '\n'].includes(lastChar);
            state.baseRecordingText += (needsSpace ? ' ' : '') + trimmed;
          } else {
            state.baseRecordingText = trimmed;
          }
          els.sourceText.value = state.baseRecordingText;
          updateCharCount();
        } else if (interim.trim()) {
          const lastChar = state.baseRecordingText.slice(-1);
          const needsSpace = state.baseRecordingText && ![' ', '\n'].includes(lastChar);
          els.sourceText.value = state.baseRecordingText + (needsSpace ? ' ' : '') + interim.trim();
          updateCharCount();
        }
      } else if (state.activeListeningMode === 'convo-a') {
        if (finalChunk.trim()) {
          state.userWantsRecording = false;
          handleConvoInput('en', finalChunk.trim());
        }
      } else if (state.activeListeningMode === 'convo-b') {
        if (finalChunk.trim()) {
          state.userWantsRecording = false;
          handleConvoInput('pa', finalChunk.trim());
        }
      }
    };

    recognitionInstance.onerror = (event) => {
      state.isRecognitionStarting = false;
      console.warn('Speech recognition error event:', event.error);

      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        state.pendingPostStopTranslate = false;
        stopListening();
        showToast('Microphone permission denied. Please allow microphone access in browser settings.');
      } else if (event.error === 'audio-capture') {
        state.pendingPostStopTranslate = false;
        stopListening();
        showToast('No microphone was found on this device.');
      } else if (event.error === 'network') {
        state.pendingPostStopTranslate = false;
        stopListening();
        showToast('Voice dictation requires an internet connection in this browser.');
      } else if (event.error === 'aborted') {
        if (!state.userWantsRecording) {
          cleanupRecordingUI();
        }
      } else if (event.error === 'no-speech') {
        // In continuous studio mode, keep session alive; in single-turn convo mode, stop cleanly
        if (state.activeListeningMode !== 'studio') {
          stopListening();
          showToast('No speech detected. Click the mic to try again.');
        }
      } else {
        stopListening();
        showToast(`Voice dictation error: ${event.error}`);
      }
    };

    recognitionInstance.onend = () => {
      state.isRecognitionStarting = false;
      state.isListening = false;

      // In studio continuous mode, keep listening until the user explicitly clicks Stop
      if (state.userWantsRecording && state.activeListeningMode === 'studio') {
        // Restore finalized passage cleanly so partial interim text is never duplicated across browser restarts
        els.sourceText.value = state.baseRecordingText;
        updateCharCount();

        clearTimeout(recognitionRestartTimer);
        recognitionRestartTimer = setTimeout(() => {
          if (!state.userWantsRecording || state.isListening || state.isRecognitionStarting) return;
          try {
            state.isRecognitionStarting = true;
            recognitionInstance.start();
          } catch (err) {
            state.isRecognitionStarting = false;
            stopListening();
          }
        }, 180);
        return;
      }

      cleanupRecordingUI();
      if (state.pendingPostStopTranslate) {
        state.pendingPostStopTranslate = false;
        if (els.sourceText.value.trim()) {
          triggerTranslation();
        }
      }
    };
  }

  function startListening(mode = 'studio', langCode = null) {
    if (!state.speechRecognitionSupported || !recognitionInstance) {
      showToast('Voice dictation is not supported in this browser. Please use Chrome or Edge, or type/paste text.');
      return;
    }

    // Prevent duplicate sessions or overlapping playback
    if (state.isListening || state.isRecognitionStarting) {
      stopListening(false);
    }

    stopSpeaking();
    clearTimeout(recognitionRestartTimer);

    state.userWantsRecording = true;
    state.pendingPostStopTranslate = false;
    state.activeListeningMode = mode;

    if (mode === 'studio') {
      // Preserve whatever text is already in the textarea so dictation appends like a passage
      state.baseRecordingText = els.sourceText.value.trim();
      recognitionInstance.continuous = true;
    } else {
      recognitionInstance.continuous = false;
    }

    let targetLocale = 'en-US';
    if (langCode) {
      const l = getLang(langCode);
      targetLocale = l.speech || 'en-US';
    } else {
      const sLang = getLang(state.sourceLang === 'auto' ? (state.detectedLang || 'en') : state.sourceLang);
      targetLocale = sLang.speech || 'en-US';
    }

    try {
      state.isRecognitionStarting = true;
      recognitionInstance.lang = targetLocale;
      recognitionInstance.start();
    } catch (e) {
      state.isRecognitionStarting = false;
      console.warn('Error starting speech recognition:', e);
      stopListening(false);
      showToast('Unable to start microphone right now. Please try again.');
    }
  }

  function stopListening(shouldTranslate = true) {
    const wasStudio = state.activeListeningMode === 'studio';
    const wasActive = state.isListening || state.isRecognitionStarting || state.userWantsRecording;

    state.userWantsRecording = false;
    state.isRecognitionStarting = false;
    clearTimeout(recognitionRestartTimer);

    if (wasStudio && shouldTranslate && els.sourceText.value.trim()) {
      state.pendingPostStopTranslate = true;
      state.baseRecordingText = els.sourceText.value.trim();
    } else {
      state.pendingPostStopTranslate = false;
    }

    if (recognitionInstance && wasActive) {
      try {
        recognitionInstance.stop();
      } catch (e) {
        state.isListening = false;
      }
    }

    cleanupRecordingUI();

    // If recognition was not actively running (e.g., stuck or already ended), still run post-stop translation once
    if (!state.isListening && state.pendingPostStopTranslate) {
      state.pendingPostStopTranslate = false;
      triggerTranslation();
    }
  }

  function cleanupRecordingUI() {
    stopRecordingTimer();
    if (els.recordingStatusBar) els.recordingStatusBar.classList.add('hidden');
    if (els.speechLiveBar) els.speechLiveBar.classList.add('hidden');
    if (els.speechLiveInterim) els.speechLiveInterim.textContent = '';
    if (els.micRing1) els.micRing1.classList.add('hidden');
    if (els.micRing2) els.micRing2.classList.add('hidden');
    if (els.micRing3) els.micRing3.classList.add('hidden');
    if (els.micAudioBars) {
      els.micAudioBars.classList.add('hidden');
      els.micAudioBars.classList.remove('inline-flex');
    }
    if (els.sourceCard) els.sourceCard.classList.remove('card-recording-glow');
    if (els.btnMic) {
      els.btnMic.classList.remove('mic-recording-active', 'recording-pulse', 'border-red-500', 'text-red-400');
    }
    if (els.micIcon) {
      els.micIcon.className = 'fa-solid fa-microphone text-base group-hover:scale-110 transition';
    }
    if (els.micLabel) {
      els.micLabel.textContent = 'Voice Input';
    }
    if (els.btnConvoMicA) els.btnConvoMicA.classList.remove('recording-pulse');
    if (els.btnConvoMicB) els.btnConvoMicB.classList.remove('recording-pulse');
  }

  function startRecordingTimer() {
    stopRecordingTimer();
    state.recordingSeconds = 0;
    if (els.recordingTimer) els.recordingTimer.textContent = '00:00';
    state.recordingInterval = setInterval(() => {
      state.recordingSeconds++;
      const mins = String(Math.floor(state.recordingSeconds / 60)).padStart(2, '0');
      const secs = String(state.recordingSeconds % 60).padStart(2, '0');
      if (els.recordingTimer) els.recordingTimer.textContent = `${mins}:${secs}`;
    }, 1000);
  }

  function stopRecordingTimer() {
    if (state.recordingInterval) {
      clearInterval(state.recordingInterval);
      state.recordingInterval = null;
    }
  }

  // --- TEXT TO SPEECH PIPELINE ---
  function splitTextForAudio(text, maxChars = 160) {
    if (!text) return [];
    const rawSentences = text.match(/[^.!?।॥\n]+[.!?।॥\n]+|[^.!?।॥\n]+$/g) || [text];
    const chunks = [];
    let cur = '';

    for (const sent of rawSentences) {
      const s = sent.trim();
      if (!s) continue;
      if ((cur + ' ' + s).trim().length <= maxChars) {
        cur = (cur ? cur + ' ' + s : s).trim();
      } else {
        if (cur) chunks.push(cur);
        if (s.length <= maxChars) {
          cur = s;
        } else {
          const words = s.split(/\s+/);
          let sub = '';
          for (const w of words) {
            if ((sub + ' ' + w).trim().length <= maxChars) {
              sub = (sub ? sub + ' ' + w : w).trim();
            } else {
              if (sub) chunks.push(sub);
              sub = w;
            }
          }
          if (sub) chunks.push(sub);
          cur = '';
        }
      }
    }
    if (cur) chunks.push(cur);
    return chunks.length ? chunks : [text.slice(0, maxChars)];
  }

  function findBestSpeechVoice(langCode) {
    if (!window.speechSynthesis || typeof window.speechSynthesis.getVoices !== 'function') {
      return { voice: null, matchType: 'none' };
    }

    const voices = window.speechSynthesis.getVoices() || [];
    if (!voices.length) {
      return { voice: null, matchType: 'none' };
    }

    const targetLangObj = getLang(langCode);
    const speechLocale = (targetLangObj.speech || langCode || 'en-US').toLowerCase();
    const baseCode = String(langCode || '').toLowerCase().split('-')[0];
    const langNameLower = String(targetLangObj.name || '').toLowerCase();

    // 1. Exact locale match (e.g. pa-IN, hi-IN, en-US)
    const exactVoice = voices.find(v => String(v.lang || '').toLowerCase() === speechLocale);
    if (exactVoice) {
      return { voice: exactVoice, matchType: 'exact' };
    }

    // 2. Language prefix match (e.g. pa or pa-PK, hi or hi-IN)
    const prefixVoice = voices.find(v => {
      const vl = String(v.lang || '').toLowerCase();
      return vl === baseCode || vl.startsWith(`${baseCode}-`) || vl.startsWith(`${baseCode}_`);
    });
    if (prefixVoice) {
      return { voice: prefixVoice, matchType: 'language' };
    }

    // 3. Explicit language name match in voice label
    if (langNameLower) {
      const namedVoice = voices.find(v => String(v.name || '').toLowerCase().includes(langNameLower));
      if (namedVoice) {
        return { voice: namedVoice, matchType: 'language' };
      }
    }

    // 4. Regional fallback ONLY for Punjabi when no Punjabi voice is installed on device
    if (baseCode === 'pa') {
      const regionalHindi = voices.find(v => {
        const vl = String(v.lang || '').toLowerCase();
        const vn = String(v.name || '').toLowerCase();
        return vl === 'hi-in' || vl.startsWith('hi-') || vl === 'hi' || vn.includes('hindi');
      });
      if (regionalHindi) {
        return { voice: regionalHindi, matchType: 'regional' };
      }
    }

    return { voice: null, matchType: 'none' };
  }

  function clearAudioPlayer() {
    clearTimeout(audioTimeoutTimer);
    audioTimeoutTimer = null;
    if (audioPlayer) {
      audioPlayer.onended = null;
      audioPlayer.onerror = null;
      audioPlayer.onplaying = null;
      try {
        audioPlayer.pause();
        audioPlayer.removeAttribute('src');
        audioPlayer.load();
      } catch (e) {}
      audioPlayer = null;
    }
  }

  function speakText(text, langCode) {
    if (!text || !text.trim()) return;

    const cleanText = text.trim();
    const requestKey = `${langCode}:${cleanText}`;

    // Clicking Pronounce on the same active phrase toggles playback off;
    // clicking on a different phrase cancels previous playback and plays the new one.
    if (isPlayingSpeech && currentSpeechKey === requestKey) {
      stopSpeaking();
      return;
    }

    stopSpeaking();
    stopListening(false);

    playbackSessionId += 1;
    const sessionId = playbackSessionId;
    currentSpeechKey = requestKey;
    isPlayingSpeech = true;

    if (els.audioWaveBox) {
      els.audioWaveBox.classList.remove('hidden');
      els.audioWaveBox.classList.add('inline-flex');
    }

    speechQueue = splitTextForAudio(cleanText);
    speechQueueIndex = 0;

    const langObj = getLang(langCode);
    showToast(`Playing ${langObj.name} voice...`);
    playNextSpeechChunk(langCode, sessionId);
  }

  function playNextSpeechChunk(langCode, sessionId) {
    if (!isPlayingSpeech || sessionId !== playbackSessionId || speechQueueIndex >= speechQueue.length) {
      if (sessionId === playbackSessionId) stopSpeaking();
      return;
    }

    const chunk = speechQueue[speechQueueIndex];
    speechQueueIndex++;

    const advance = () => {
      if (isPlayingSpeech && sessionId === playbackSessionId) {
        playNextSpeechChunk(langCode, sessionId);
      }
    };

    const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
    if (!isOnline) {
      speakChunkViaSpeechSynthesis(chunk, langCode, advance, sessionId);
      return;
    }

    // Best-effort primary Google TTS endpoint (no crossOrigin header; endpoint has no CORS headers)
    const primaryUrl = `https://translate.googleapis.com/translate_tts?client=gtx&ie=UTF-8&tl=${encodeURIComponent(langCode)}&q=${encodeURIComponent(chunk)}`;
    playAudioUrlWithFallback(primaryUrl, sessionId, advance, () => {
      if (!isPlayingSpeech || sessionId !== playbackSessionId) return;
      tryAlternateTTS(chunk, langCode, advance, sessionId);
    });
  }

  function playAudioUrlWithFallback(url, sessionId, onSuccessEnd, onFailure) {
    clearAudioPlayer();

    let settled = false;
    const failOnce = () => {
      if (settled || sessionId !== playbackSessionId) return;
      settled = true;
      clearAudioPlayer();
      onFailure();
    };

    try {
      const player = new Audio();
      audioPlayer = player;
      player.referrerPolicy = 'no-referrer';
      player.playbackRate = state.speechSpeed || 1.0;

      // Timeout guard so stalled streams never trap the UI in Speaking state
      audioTimeoutTimer = setTimeout(() => {
        failOnce();
      }, 6000);

      player.onplaying = () => {
        clearTimeout(audioTimeoutTimer);
        audioTimeoutTimer = null;
        if (sessionId === playbackSessionId) {
          player.playbackRate = state.speechSpeed || 1.0;
        }
      };

      player.onended = () => {
        if (settled || sessionId !== playbackSessionId) return;
        settled = true;
        clearAudioPlayer();
        onSuccessEnd();
      };

      player.onerror = () => {
        failOnce();
      };

      player.src = url;
      const playPromise = player.play();
      if (playPromise !== undefined) {
        playPromise.catch(() => {
          failOnce();
        });
      }
    } catch (e) {
      failOnce();
    }
  }

  function tryAlternateTTS(chunk, langCode, onChunkEnd, sessionId) {
    if (!isPlayingSpeech || sessionId !== playbackSessionId) return;

    const altUrl = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(chunk)}&tl=${encodeURIComponent(langCode)}&client=tw-ob`;
    playAudioUrlWithFallback(altUrl, sessionId, onChunkEnd, () => {
      if (!isPlayingSpeech || sessionId !== playbackSessionId) return;
      speakChunkViaSpeechSynthesis(chunk, langCode, onChunkEnd, sessionId);
    });
  }

  function speakChunkViaSpeechSynthesis(chunk, langCode, onChunkEnd, sessionId) {
    if (!isPlayingSpeech || sessionId !== playbackSessionId) return;

    const targetLangObj = getLang(langCode);
    if (!window.speechSynthesis || typeof SpeechSynthesisUtterance === 'undefined') {
      stopSpeaking();
      showToast(`Voice playback unavailable for ${targetLangObj.name} on this browser.`);
      return;
    }

    const { voice, matchType } = findBestSpeechVoice(langCode);

    // Never pretend a matching native voice exists when none is installed
    if (matchType === 'none' || !voice) {
      stopSpeaking();
      const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
      const msg = isOffline
        ? `Offline voice unavailable: no ${targetLangObj.name} voice is installed on this device.`
        : `Voice unavailable: ${targetLangObj.name} is not supported by hosted TTS and has no installed device voice.`;
      showToast(msg);
      return;
    }

    if (matchType === 'regional' && speechQueueIndex === 1) {
      showToast(`No local ${targetLangObj.name} voice installed; using Hindi fallback voice.`);
    }

    try {
      window.speechSynthesis.cancel();
      window.speechSynthesis.resume();

      const utterance = new SpeechSynthesisUtterance(chunk);
      utterance.rate = state.speechSpeed || 1.0;
      utterance.voice = voice;
      utterance.lang = voice.lang || targetLangObj.speech || 'en-US';

      let finished = false;
      const finishOnce = () => {
        if (finished || sessionId !== playbackSessionId) return;
        finished = true;
        onChunkEnd();
      };

      utterance.onend = finishOnce;
      utterance.onerror = () => {
        if (sessionId !== playbackSessionId) return;
        stopSpeaking();
        showToast(`Unable to play ${targetLangObj.name} voice on this device.`);
      };

      window.speechSynthesis.speak(utterance);
    } catch (e) {
      console.warn('SpeechSynthesis invocation failed:', e);
      stopSpeaking();
      showToast(`Voice playback unavailable for ${targetLangObj.name}.`);
    }
  }

  function stopSpeaking() {
    playbackSessionId += 1;
    isPlayingSpeech = false;
    currentSpeechKey = '';
    speechQueue = [];
    speechQueueIndex = 0;

    clearAudioPlayer();

    if (window.speechSynthesis) {
      try {
        window.speechSynthesis.cancel();
      } catch (e) {}
    }

    if (els.audioWaveBox) {
      els.audioWaveBox.classList.add('hidden');
      els.audioWaveBox.classList.remove('inline-flex');
    }
  }

  // --- TWO-WAY VOICE CONVERSATION MODE ---
  async function handleConvoInput(speakerLang, spokenText) {
    const isPersonA = speakerLang === 'en';
    const targetLang = isPersonA ? 'pa' : 'en';

    appendConvoBubble(spokenText, speakerLang, isPersonA ? 'left' : 'right');

    try {
      const res = await translateMultiEngine(spokenText, speakerLang, targetLang);
      appendConvoBubble(res.text, targetLang, isPersonA ? 'right' : 'left', true);
      speakText(res.text, targetLang);
    } catch (e) {
      appendConvoBubble(e.message || 'Translation failed.', targetLang, isPersonA ? 'right' : 'left', true);
    }
  }

  function appendConvoBubble(text, langCode, align, isTranslated = false) {
    const lang = getLang(langCode);
    const bubble = document.createElement('div');
    bubble.className = `flex flex-col ${align === 'right' ? 'items-end' : 'items-start'} animate-fadeIn`;

    const card = document.createElement('div');
    card.className = `max-w-[80%] rounded-2xl p-4 shadow-md ${
      align === 'right'
        ? 'bg-[#262421] border border-[#c8933b]/40 text-white rounded-tr-none'
        : 'bg-[#181818] border border-[#2a2825] text-white rounded-tl-none'
    }`;

    const header = document.createElement('div');
    header.className = 'flex items-center gap-1.5 text-[11px] font-mono text-[#c8933b] mb-1';
    const langSpan = document.createElement('span');
    langSpan.textContent = `${lang.flag} ${lang.name}`;
    header.appendChild(langSpan);

    if (isTranslated) {
      const badge = document.createElement('span');
      badge.className = 'text-[9px] px-1.5 py-0.5 rounded bg-[#121212] text-[#8e887f]';
      badge.textContent = 'Translated';
      header.appendChild(badge);
    }

    const body = document.createElement('p');
    body.className = 'text-base font-serif leading-relaxed';
    body.textContent = text;

    const speakBtn = document.createElement('button');
    speakBtn.className = 'mt-2 text-xs text-[#8e887f] hover:text-[#c8933b] flex items-center gap-1 convo-speak-btn';
    speakBtn.innerHTML = '<i class="fa-solid fa-volume-high text-[10px]"></i> ';
    speakBtn.appendChild(document.createTextNode(`Speak (${lang.name})`));
    speakBtn.addEventListener('click', () => {
      speakText(text, langCode);
    });

    card.appendChild(header);
    card.appendChild(body);
    card.appendChild(speakBtn);
    bubble.appendChild(card);

    els.convoFeed.appendChild(bubble);
    els.convoFeed.scrollTop = els.convoFeed.scrollHeight;
  }

  // --- PUNJABI HERITAGE PHRASEBOOK ---
  const PUNJABI_VAULT = [
    {
      category: 'Greetings & Respect',
      items: [
        { en: 'Welcome to Dutton Ranch', pa: 'ਡਟਨ ਰੈਂਚ ਵਿੱਚ ਤੁਹਾਡਾ ਸੁਆਗਤ ਹੈ', phonetic: 'Dutton Ranch vich tuhada swagat hai' },
        { en: 'Greetings / God is Truth', pa: 'ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ', phonetic: 'Sat Sri Akal' },
        { en: 'How are you?', pa: 'ਤੁਸੀਂ ਕਿਵੇਂ ਹੋ?', phonetic: 'Tusi kivein ho?' },
        { en: 'I am doing well, thank you', pa: 'ਮੈਂ ਠੀਕ ਹਾਂ, ਤੁਹਾਡਾ ਧੰਨਵਾਦ', phonetic: 'Main theek haan, tuhada dhanvaad' },
        { en: 'See you again / Farewell', pa: 'ਫਿਰ ਮਿਲਾਂਗੇ / ਅਲਵਿਦਾ', phonetic: 'Phir milange / Alvida' }
      ]
    },
    {
      category: 'Business & Negotiations',
      items: [
        { en: 'We honor our word and contract', pa: 'ਅਸੀਂ ਆਪਣੇ ਬਚਨ ਅਤੇ ਸਮਝੌਤੇ ਦੀ ਇੱਜ਼ਤ ਕਰਦੇ ਹਾਂ', phonetic: 'Aseen apne bachan ate samjhotey di izzat karde haan' },
        { en: 'What is the final deal?', pa: 'ਅੰਤਿਮ ਸੌਦਾ ਕੀ ਹੈ?', phonetic: 'Antim sauda ki hai?' },
        { en: 'Let us meet at the headquarters', pa: 'ਆਓ ਅਸੀਂ ਮੁੱਖ ਦਫ਼ਤਰ ਵਿਖੇ ਮਿਲੀਏ', phonetic: 'Aao aseen mukh daftar vikhe miliye' },
        { en: 'Partnership built on trust', pa: 'ਭਰੋਸੇ ਉੱਤੇ ਅਧਾਰਤ ਸਾਂਝੇਦਾਰੀ', phonetic: 'Bharose utte adharat saanjhedari' }
      ]
    },
    {
      category: 'Ranch, Land & Agriculture',
      items: [
        { en: 'This land has belonged to our family for generations', pa: 'ਇਹ ਜ਼ਮੀਨ ਪੀੜ੍ਹੀਆਂ ਤੋਂ ਸਾਡੇ ਪਰਿਵਾਰ ਦੀ ਹੈ', phonetic: 'Ih zameen peedhiyan ton saade parivaar di hai' },
        { en: 'The livestock and horses are in good health', pa: 'ਪਸ਼ੂ-ਡੰਗਰ ਅਤੇ ਘੋੜੇ ਤੰਦਰੁਸਤ ਹਨ', phonetic: 'Pashu-dangar ate ghode tandrust han' },
        { en: 'Sunrise over the mountains', pa: 'ਪਹਾੜਾਂ ਉੱਤੇ ਸੂਰਜ ਚੜ੍ਹਨਾ', phonetic: 'Pahaadan utte sooraj chadhna' },
        { en: 'Water and soil are our foundation', pa: 'ਪਾਣੀ ਅਤੇ ਮਿੱਟੀ ਸਾਡੀ ਨੀਂਹ ਹਨ', phonetic: 'Paani ate mitti saadi neenh han' }
      ]
    },
    {
      category: 'Everyday Travel & Directions',
      items: [
        { en: 'Where is the main entrance?', pa: 'ਮੁੱਖ ਦਰਵਾਜ਼ਾ ਕਿੱਥੇ ਹੈ?', phonetic: 'Mukh darwaaza kithe hai?' },
        { en: 'Can you please help me?', pa: 'ਕੀ ਤੁਸੀਂ ਕਿਰਪਾ ਕਰਕੇ ਮੇਰੀ ਮਦਦ ਕਰ ਸਕਦੇ ਹੋ?', phonetic: 'Ki tusi kirpa karke meri madad kar sakde ho?' },
        { en: 'I need transportation right now', pa: 'ਮੈਨੂੰ ਹੁਣੇ ਸਵਾਰੀ ਦੀ ਲੋੜ ਹੈ', phonetic: 'Mainu hune sawaari di lod hai' },
        { en: 'Delicious food and pure water', pa: 'ਸੁਆਦੀ ਖਾਣਾ ਅਤੇ ਸਾਫ਼ ਪਾਣੀ', phonetic: 'Swaadi khaana ate saaf paani' }
      ]
    }
  ];

  function populatePhrasebook() {
    els.phrasebookList.innerHTML = '';

    PUNJABI_VAULT.forEach(group => {
      const section = document.createElement('div');
      section.className = 'space-y-3';

      let itemsHtml = '';
      group.items.forEach((item) => {
        itemsHtml += `
          <div class="bg-[#151515] hairline-border rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:border-[#453e34] transition">
            <div class="space-y-1">
              <div class="text-sm font-sans text-[#8e887f]">${item.en}</div>
              <div class="text-lg font-serif font-bold text-white tracking-wide">${item.pa}</div>
              <div class="text-xs font-mono text-[#c8933b]">[ ${item.phonetic} ]</div>
            </div>
            <div class="flex items-center gap-2 self-end md:self-center">
              <button class="phrasebook-speak-btn px-3 py-1.5 rounded-lg bg-[#1e1d1b] border border-[#2a2825] hover:border-[#c8933b] text-[#c8933b] text-xs flex items-center gap-1.5 transition" data-text="${item.pa}">
                <i class="fa-solid fa-volume-high"></i> Pronounce
              </button>
              <button class="phrasebook-use-btn px-3 py-1.5 rounded-lg bg-[#1e1d1b] border border-[#2a2825] hover:border-[#c8933b] text-white text-xs flex items-center gap-1.5 transition" data-en="${item.en}">
                <i class="fa-solid fa-arrow-up-right-from-square"></i> Use
              </button>
            </div>
          </div>
        `;
      });

      section.innerHTML = `
        <h3 class="text-base font-serif font-bold text-[#c8933b] flex items-center gap-2">
          <i class="fa-solid fa-bookmark text-xs"></i> ${group.category}
        </h3>
        <div class="grid grid-cols-1 gap-2.5">
          ${itemsHtml}
        </div>
      `;

      els.phrasebookList.appendChild(section);
    });

    els.phrasebookList.querySelectorAll('.phrasebook-speak-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        speakText(btn.dataset.text, 'pa');
      });
    });

    els.phrasebookList.querySelectorAll('.phrasebook-use-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        switchView('translator');
        setSourceLanguage('en');
        setTargetLanguage('pa');
        els.sourceText.value = btn.dataset.en;
        state.baseRecordingText = btn.dataset.en;
        updateCharCount();
        triggerTranslation();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
  }

  // --- HISTORY & STARRED ---
  function logToHistory(source, translated, sl, tl) {
    if (!source || !translated) return;

    if (state.history.length > 0 && state.history[0].source === source && state.history[0].translated === translated) {
      return;
    }

    const item = {
      id: Date.now(),
      source,
      translated,
      sl,
      tl,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    state.history.unshift(item);
    if (state.history.length > 50) state.history.pop();
    persistHistory();

    // Only rebuild History DOM when the History view is currently visible
    if (els.viewHistory && !els.viewHistory.classList.contains('hidden')) {
      renderHistoryList();
    }
  }

  function renderHistoryList() {
    els.historyList.innerHTML = '';
    if (state.history.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'py-12 text-center text-[#8e887f] font-mono text-sm';
      empty.textContent = 'No recent translations recorded.';
      els.historyList.appendChild(empty);
      return;
    }

    const fragment = document.createDocumentFragment();
    state.history.forEach(item => {
      const sLang = getLang(item.sl);
      const tLang = getLang(item.tl);

      const card = document.createElement('div');
      card.className = 'bg-[#151515] hairline-border rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-[#453e34] transition';

      const info = document.createElement('div');
      info.className = 'space-y-1.5 flex-grow';

      const meta = document.createElement('div');
      meta.className = 'flex items-center gap-2 text-[11px] font-mono text-[#c8933b]';
      const pairSpan = document.createElement('span');
      pairSpan.textContent = `${sLang.name} → ${tLang.name}`;
      const dotSpan = document.createElement('span');
      dotSpan.className = 'text-[#555]';
      dotSpan.textContent = '•';
      const timeSpan = document.createElement('span');
      timeSpan.className = 'text-[#8e887f]';
      timeSpan.textContent = item.timestamp || '';
      meta.appendChild(pairSpan);
      meta.appendChild(dotSpan);
      meta.appendChild(timeSpan);

      const srcEl = document.createElement('div');
      srcEl.className = 'text-sm text-[#8e887f] font-sans';
      srcEl.textContent = item.source;

      const tgtEl = document.createElement('div');
      tgtEl.className = 'text-base text-white font-serif font-bold';
      tgtEl.textContent = item.translated;

      info.appendChild(meta);
      info.appendChild(srcEl);
      info.appendChild(tgtEl);

      const actions = document.createElement('div');
      actions.className = 'flex items-center gap-2 self-end md:self-center';

      const speakBtn = document.createElement('button');
      speakBtn.className = 'hist-speak-btn p-2 rounded-lg bg-[#1e1d1b] border border-[#2a2825] hover:border-[#c8933b] text-[#c8933b] text-xs transition';
      speakBtn.title = 'Speak translation';
      speakBtn.innerHTML = '<i class="fa-solid fa-volume-high"></i>';
      speakBtn.addEventListener('click', () => speakText(item.translated, item.tl));

      const copyBtn = document.createElement('button');
      copyBtn.className = 'hist-copy-btn p-2 rounded-lg bg-[#1e1d1b] border border-[#2a2825] hover:border-[#c8933b] text-[#8e887f] hover:text-white text-xs transition';
      copyBtn.title = 'Copy translation';
      copyBtn.innerHTML = '<i class="fa-regular fa-copy"></i>';
      copyBtn.addEventListener('click', () => copyToClipboard(item.translated));

      const reuseBtn = document.createElement('button');
      reuseBtn.className = 'hist-reuse-btn px-3 py-1.5 rounded-lg bg-[#1e1d1b] border border-[#2a2825] hover:border-[#c8933b] text-white text-xs transition';
      reuseBtn.textContent = 'Reuse';
      reuseBtn.addEventListener('click', () => {
        switchView('translator');
        setSourceLanguage(item.sl);
        setTargetLanguage(item.tl);
        els.sourceText.value = item.source;
        state.baseRecordingText = item.source;
        updateCharCount();
        triggerTranslation();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });

      actions.appendChild(speakBtn);
      actions.appendChild(copyBtn);
      actions.appendChild(reuseBtn);

      card.appendChild(info);
      card.appendChild(actions);
      fragment.appendChild(card);
    });
    els.historyList.appendChild(fragment);
  }

  // --- VIEW SWITCHING ---
  function switchView(viewName) {
    els.viewTranslator.classList.add('hidden');
    els.viewConversation.classList.add('hidden');
    els.viewPhrasebook.classList.add('hidden');
    els.viewHistory.classList.add('hidden');

    [els.navTranslator, els.navConversation, els.navPhrasebook, els.navHistory].forEach(btn => {
      btn.classList.remove('text-white', 'font-semibold');
      btn.classList.add('text-[#8e887f]');
    });

    if (viewName === 'translator') {
      els.viewTranslator.classList.remove('hidden');
      els.navTranslator.classList.add('text-white', 'font-semibold');
      els.navTranslator.classList.remove('text-[#8e887f]');
    } else if (viewName === 'conversation') {
      els.viewConversation.classList.remove('hidden');
      els.navConversation.classList.add('text-white', 'font-semibold');
      els.navConversation.classList.remove('text-[#8e887f]');
    } else if (viewName === 'phrasebook') {
      els.viewPhrasebook.classList.remove('hidden');
      els.navPhrasebook.classList.add('text-white', 'font-semibold');
      els.navPhrasebook.classList.remove('text-[#8e887f]');
    } else if (viewName === 'history') {
      els.viewHistory.classList.remove('hidden');
      els.navHistory.classList.add('text-white', 'font-semibold');
      els.navHistory.classList.remove('text-[#8e887f]');
      renderHistoryList();
    }

    els.mobileMenu.classList.add('hidden');
  }

  // --- COPY & SHARE HELPERS ---
  function copyToClipboard(text) {
    if (!text) return;
    navigator.clipboard.writeText(text).then(() => {
      showToast('Copied to clipboard');
      if (els.copyTooltip) {
        els.copyTooltip.classList.remove('hidden');
        setTimeout(() => els.copyTooltip.classList.add('hidden'), 1500);
      }
    }).catch(() => {
      showToast('Could not copy to clipboard.');
    });
  }

  function shareTranslation() {
    if (!state.translatedText) {
      showToast('No translation to share yet.');
      return;
    }

    if (navigator.share) {
      navigator.share({
        title: 'Dutton Translator',
        text: `${state.sourceText} ➔ ${state.translatedText}`
      }).catch(() => {});
    } else {
      copyToClipboard(`${state.sourceText} ➔ ${state.translatedText}`);
    }
  }

  function showToast(msg) {
    clearTimeout(toastTimer);
    clearTimeout(toastHideTimer);

    els.toastMessage.textContent = msg;
    els.toast.classList.remove('hidden', 'translate-y-4');
    els.toast.classList.add('translate-y-0');

    toastTimer = setTimeout(() => {
      els.toast.classList.add('translate-y-4');
      toastHideTimer = setTimeout(() => els.toast.classList.add('hidden'), 300);
    }, 3200);
  }

  function updateCharCount() {
    const len = els.sourceText.value.length;
    els.charCount.textContent = `${len} / 5000`;
  }

  // --- FULLSCREEN FOCUS MODE ---
  function openFullscreen() {
    if (!state.translatedText) {
      showToast('Please enter text to translate first.');
      return;
    }
    const tLang = getLang(state.targetLang);
    els.fsTargetLang.textContent = `${tLang.name} (${tLang.native}) • ${getVoiceBadgeLabel(state.targetLang)}`;
    els.fsTargetText.textContent = state.translatedText;
    els.fsSourceText.textContent = `"${state.sourceText}"`;
    els.fullscreenModal.classList.remove('hidden');
  }

  function closeFullscreen() {
    els.fullscreenModal.classList.add('hidden');
  }

  // --- EVENT BINDINGS ---
  function bindEvents() {
    window.addEventListener('online', () => {
      updateNetworkStatusUI();
      showToast('Connection restored. Live translation is online.');
    });

    window.addEventListener('offline', () => {
      updateNetworkStatusUI();
      showToast('You are offline. Punjabi Vault text and exact offline phrase matches remain available.');
    });

    // Nav bar clicks
    els.navTranslator.addEventListener('click', () => switchView('translator'));
    els.navConversation.addEventListener('click', () => switchView('conversation'));
    els.navPhrasebook.addEventListener('click', () => switchView('phrasebook'));
    els.navHistory.addEventListener('click', () => switchView('history'));

    // Mobile nav
    els.mobileModeToggle.addEventListener('click', () => {
      els.mobileMenu.classList.toggle('hidden');
    });
    document.getElementById('mob-nav-translator').addEventListener('click', () => switchView('translator'));
    document.getElementById('mob-nav-conversation').addEventListener('click', () => switchView('conversation'));
    document.getElementById('mob-nav-phrasebook').addEventListener('click', () => switchView('phrasebook'));
    document.getElementById('mob-nav-history').addEventListener('click', () => switchView('history'));

    // Back buttons
    els.btnBackToTranslator.addEventListener('click', () => switchView('translator'));
    els.btnBackToTranslatorPhrase.addEventListener('click', () => switchView('translator'));
    els.btnBackToTranslatorHist.addEventListener('click', () => switchView('translator'));

    // Input typing with debounce
    els.sourceText.addEventListener('input', () => {
      if (!state.userWantsRecording) {
        state.baseRecordingText = els.sourceText.value;
      }
      updateCharCount();
      clearTimeout(debounceTimer);
      if (els.sourceText.value.trim().length === 0) {
        clearTargetUI();
        return;
      }
      debounceTimer = setTimeout(() => {
        triggerTranslation();
      }, 550);
    });

    // Clear Source
    els.btnClearSource.addEventListener('click', () => {
      stopListening(false);
      stopSpeaking();
      els.sourceText.value = '';
      state.sourceText = '';
      state.baseRecordingText = '';
      updateCharCount();
      clearTargetUI();
      els.sourceText.focus();
    });

    // Manual translate button
    els.btnTranslateManual.addEventListener('click', () => {
      triggerTranslation();
    });

    // Swap Languages button
    els.btnSwapLanguages.addEventListener('click', swapLanguages);

    // Continuous Voice Dictation (Mic Toggle)
    els.btnMic.addEventListener('click', () => {
      if (state.userWantsRecording && state.activeListeningMode === 'studio') {
        stopListening(true);
        showToast('Voice recording stopped. Passage preserved.');
      } else {
        startListening('studio');
      }
    });

    if (els.btnStopContinuous) {
      els.btnStopContinuous.addEventListener('click', () => {
        stopListening(true);
        showToast('Voice recording stopped. Passage preserved.');
      });
    }

    // Listen to Source
    els.btnSpeakSource.addEventListener('click', () => {
      const text = els.sourceText.value.trim();
      const sLang = state.sourceLang === 'auto' ? (state.detectedLang || (containsGurmukhi(text) ? 'pa' : 'en')) : state.sourceLang;
      speakText(text, sLang);
    });

    // Paste from clipboard
    els.btnPaste.addEventListener('click', async () => {
      try {
        const text = await navigator.clipboard.readText();
        if (text) {
          if (els.sourceText.value.trim()) {
            els.sourceText.value = els.sourceText.value.trim() + '\n' + text;
          } else {
            els.sourceText.value = text;
          }
          state.baseRecordingText = els.sourceText.value;
          updateCharCount();
          triggerTranslation();
          showToast('Pasted into passage');
        }
      } catch (err) {
        showToast('Clipboard access was blocked.');
      }
    });

    // Speak Target Text
    els.btnSpeakTarget.addEventListener('click', () => {
      speakText(state.translatedText, state.targetLang);
    });

    // Speed selector
    els.voiceSpeedSelect.addEventListener('change', (e) => {
      state.speechSpeed = parseFloat(e.target.value) || 1.0;
      if (audioPlayer) {
        audioPlayer.playbackRate = state.speechSpeed;
      }
    });

    // Copy Target
    els.btnCopyTarget.addEventListener('click', () => {
      copyToClipboard(state.translatedText);
    });

    // Share Target
    els.btnShareTarget.addEventListener('click', shareTranslation);

    // Star / Save Target
    els.btnStarTarget.addEventListener('click', () => {
      if (!state.translatedText) return;
      showToast('Saved phrase to Dutton Vault');
      els.btnStarTarget.classList.toggle('text-amber-400');
    });

    // Fullscreen View
    els.btnFullscreenTarget.addEventListener('click', openFullscreen);
    els.btnCloseFullscreen.addEventListener('click', closeFullscreen);
    els.fsBtnSpeak.addEventListener('click', () => speakText(state.translatedText, state.targetLang));
    els.fsBtnCopy.addEventListener('click', () => copyToClipboard(state.translatedText));

    // Clear History
    els.btnClearHistory.addEventListener('click', () => {
      state.history = [];
      persistHistory();
      renderHistoryList();
      showToast('Translation history cleared');
    });

    // Convo Mics
    els.btnConvoMicA.addEventListener('click', () => {
      if (state.isListening && state.activeListeningMode === 'convo-a') {
        stopListening(false);
      } else {
        startListening('convo-a', 'en');
      }
    });

    els.btnConvoMicB.addEventListener('click', () => {
      if (state.isListening && state.activeListeningMode === 'convo-b') {
        stopListening(false);
      } else {
        startListening('convo-b', 'pa');
      }
    });

    // Quick Phrase Chips
    els.phraseStarters.querySelectorAll('.phrase-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        const phrase = btn.dataset.phrase;
        if (els.sourceText.value.trim()) {
          els.sourceText.value = els.sourceText.value.trim() + ' ' + phrase;
        } else {
          els.sourceText.value = phrase;
        }
        state.baseRecordingText = els.sourceText.value;
        updateCharCount();
        triggerTranslation();
      });
    });

    // Modal Events
    els.btnCloseModal.addEventListener('click', closeLanguageModal);
    els.langModal.addEventListener('click', (e) => {
      if (e.target === els.langModal) closeLanguageModal();
    });
    els.modalSearchInput.addEventListener('input', (e) => {
      renderModalLanguages(e.target.value);
    });

    // Keyboard Shortcuts
    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        triggerTranslation();
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        swapLanguages();
      }
      if (e.key === 'Escape') {
        closeLanguageModal();
        closeFullscreen();
        stopSpeaking();
        stopListening(true);
      }
    });

    // Populate voices when loaded by browser
    if (window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = () => {
        window.speechSynthesis.getVoices();
      };
    }
  }

  document.addEventListener('DOMContentLoaded', init);

})();

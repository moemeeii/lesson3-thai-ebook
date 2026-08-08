/**
 * LESSON 3: FEELING & OCCUPATION — ANIMATED E-BOOK ENGINE + MULTI-BROWSER RECORDER
 * Fully supports macOS Safari, Chrome, Firefox with localhost HTTP & Audio fallback!
 */

// Application State
const state = {
  currentPage: 1,
  totalPages: 16,
  viewMode: 'flip', // 'flip' or 'slide'
  soundFx: true,
  theme: 'warm',
  selectedWordChip: null,
  matchedCount: 0,
  bookmarks: JSON.parse(localStorage.getItem('agy_ebook_bookmarks') || '[]'),
  customAudios: JSON.parse(localStorage.getItem('agy_ebook_custom_audios') || '{}'),
  
  // Voice Studio State
  activeVoiceKey: null,
  activeVoiceLabel: '',
  mediaRecorder: null,
  audioChunks: [],
  recordedBlob: null,
  isRecording: false,
  recordTimerInterval: null,
  recordSeconds: 0,
  audioStream: null,
  audioSourceNode: null
};

// Page Table of Contents metadata
const tocList = [
  { page: 1, title: 'Cover: Lesson 3 Feeling & Occupation', icon: '📖' },
  { page: 2, title: 'Vocabulary: Feelings & Emotions', icon: '😃' },
  { page: 3, title: 'Vocabulary Part 1: How was / Feel / Adjectives', icon: '📝' },
  { page: 4, title: 'Practice: How do you feel if...?', icon: '✍️' },
  { page: 5, title: 'Interactive Game: Match Pictures with Words', icon: '🎮' },
  { page: 6, title: 'Conversation 1: Joe & Sarah (Day 1 & Exam)', icon: '💬' },
  { page: 7, title: 'Grammar: How is it? (เป็นยังไงบ้าง)', icon: '💡' },
  { page: 8, title: 'Translation: England Trip & Thailand Holiday', icon: '🇹🇭' },
  { page: 9, title: 'Vocabulary Part 2: Occupations (อาชีพ)', icon: '💼' },
  { page: 10, title: 'Quiz: What do you do? (คุณทำอาชีพอะไร)', icon: '❓' },
  { page: 11, title: 'Conversation 2: Tom & Sam (Work & Doctor)', icon: '🏥' },
  { page: 12, title: 'Conjunction: Because / phráw (เพราะว่า)', icon: '🔗' },
  { page: 13, title: 'Grammar: Why / Tam-mai (ทำไม)', icon: '❓' },
  { page: 14, title: 'Conversation 3: Visiting Parents & Cinema', icon: '🎬' },
  { page: 15, title: 'Listening Intro: Time (เวลา) & Ask (ถาม)', icon: '🎧' },
  { page: 16, title: 'Listening Comprehension: Joe Studying Thai', icon: '🏆' }
];

// Web Audio API Sound Synthesizer (Realistic Page Rustle & Chimes)
let audioCtx;
function getAudioContext() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

function playPageTurnSound() {
  if (!state.soundFx) return;
  try {
    const ctx = getAudioContext();
    const bufferSize = ctx.sampleRate * 0.18;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = buffer.getChannelData(0);
    
    for (let i = 0; i < bufferSize; i++) {
      output[i] = Math.random() * 2 - 1;
    }

    const whiteNoise = ctx.createBufferSource();
    whiteNoise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(800, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(300, ctx.currentTime + 0.18);
    filter.Q.setValueAtTime(3, ctx.currentTime);

    const gainNode = ctx.createGain();
    gainNode.gain.setValueAtTime(0.2, ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);

    whiteNoise.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(ctx.destination);

    whiteNoise.start();
  } catch (e) {}
}

function playSuccessChime() {
  if (!state.soundFx) return;
  try {
    const ctx = getAudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.15); // A5
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch (e) {}
}

// ROUTED AUDIO: User's Voice Recording vs. Default Text-to-Speech
function playAudioOrTTS(key, thaiText, contextEn = '') {
  if (key && state.customAudios[key]) {
    playCustomAudio(state.customAudios[key]);
    showToast(`🎙️ Playing YOUR recorded voice!`);
    return;
  }
  speakThai(thaiText, contextEn);
}

function playCustomAudio(dataUrl) {
  const audio = new Audio(dataUrl);
  audio.play().catch(err => {
    console.error('Audio playback error:', err);
    showToast('❌ Error playing recorded audio');
  });
}

// Text-to-Speech Engine (Thai & English support)
function speakThai(thaiText, contextEn = '') {
  if (!('speechSynthesis' in window)) {
    showToast('Speech synthesis not supported on this browser.');
    return;
  }

  window.speechSynthesis.cancel();
  
  const utterance = new SpeechSynthesisUtterance(thaiText);
  utterance.lang = 'th-TH';
  utterance.rate = 0.9;
  utterance.pitch = 1.0;

  const voices = window.speechSynthesis.getVoices();
  const thVoice = voices.find(v => v.lang.includes('th') || v.lang.includes('TH'));
  if (thVoice) {
    utterance.voice = thVoice;
  }

  utterance.onstart = () => {
    showToast(`🗣️ Playing: ${thaiText}`);
  };

  window.speechSynthesis.speak(utterance);
}

function playPageVocabulary(vocabList) {
  if (!vocabList || vocabList.length === 0) return;
  let idx = 0;
  function playNext() {
    if (idx >= vocabList.length) return;
    const item = vocabList[idx];
    const [title, meaning] = item.split(':');
    speakThai(title.trim());
    idx++;
    setTimeout(playNext, 1600);
  }
  playNext();
}

function playFullDialogue(containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;
  const bubbles = container.querySelectorAll('.dialogue-bubble');
  let idx = 0;

  function speakBubble() {
    if (idx >= bubbles.length) {
      showToast('✅ Dialogue finished!');
      return;
    }
    const bubble = bubbles[idx];
    const key = bubble.dataset.key;
    const scriptEl = bubble.querySelector('.bubble-thai-script') || bubble.querySelector('.bubble-thai-trans');
    const thaiText = scriptEl ? scriptEl.innerText : '';
    
    bubbles.forEach(b => b.style.outline = 'none');
    bubble.style.outline = '3px solid var(--primary-accent)';
    bubble.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

    if (key && state.customAudios[key]) {
      playCustomAudio(state.customAudios[key]);
      showToast(`🎙️ Playing YOUR voice for dialogue`);
    } else {
      speakThai(thaiText);
    }

    idx++;
    setTimeout(speakBubble, 3200);
  }

  speakBubble();
}

function toggleStoryAudio() {
  const key = 'joe_listening_passage';
  if (state.customAudios[key]) {
    playCustomAudio(state.customAudios[key]);
    showToast('🎙️ Playing YOUR recorded story reading!');
    return;
  }

  const storyThai = "โจเป็นนักเรียน เขามาจากประเทศอังกฤษ เขาเรียนภาษาไทยที่โรงเรียน ABC เขาพูดภาษาไทยได้นิดหน่อย เขาชอบถามคุณครูในห้องเรียน ที่โรงเรียน โจเรียนหนักเพราะว่าเขาเรียนพูด อ่าน เขียน ภาษาไทย แต่โจมีเวลาว่างไปเที่ยวกับเพื่อน โจชอบเรียนภาษาไทยและชอบประเทศไทยมาก";
  speakThai(storyThai);
  showToast('🎧 Reading Joe\'s Story...');
}

function toggleStoryTranslation() {
  const el = document.getElementById('storyEnTrans');
  if (el) {
    el.classList.toggle('hidden');
  }
}

// =========================================================
// LIVE MICROPHONE RECORDING STUDIO (MULTI-BROWSER & SECURE CONTEXT SAFE)
// =========================================================
function openVoiceStudio(key, label) {
  state.activeVoiceKey = key || 'generic_custom';
  state.activeVoiceLabel = label || key || 'Custom Phrase';
  
  const modal = document.getElementById('voiceModalOverlay');
  const phraseDisplay = document.getElementById('vmPhraseDisplay');
  const targetLabel = document.getElementById('vmTargetLabel');
  
  if (phraseDisplay) phraseDisplay.textContent = state.activeVoiceLabel;
  if (targetLabel) targetLabel.textContent = `Recording for: ${state.activeVoiceKey}`;

  const playBtn = document.getElementById('playRecBtn');
  const clearBtn = document.getElementById('clearRecBtn');
  const statusText = document.getElementById('recStatusText');

  if (state.customAudios[state.activeVoiceKey]) {
    playBtn.disabled = false;
    clearBtn.disabled = false;
    statusText.textContent = '✅ You have recorded your voice for this item! Click "Play Recording" to hear it, or record again.';
  } else {
    playBtn.disabled = true;
    clearBtn.disabled = true;
    statusText.textContent = 'Click "Record Voice" to start recording with your microphone.';
  }

  // Security Context Check warning
  if (window.location.protocol === 'file:') {
    statusText.innerHTML += '<br><strong style="color:#f59e0b;">💡 Note:</strong> If microphone access is blocked under file://, open via <a href="http://localhost:8080" target="_blank" style="color:#38bdf8; text-decoration:underline;">http://localhost:8080</a>.';
  }

  renderCustomAudioList();
  if (modal) modal.classList.add('show');
}

function closeVoiceStudio() {
  stopRecording();
  const modal = document.getElementById('voiceModalOverlay');
  if (modal) modal.classList.remove('show');
  updateCustomVoiceBadges();
}

async function startRecording() {
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      alert('Your browser does not permit microphone access under file:// protocol. Please open via http://localhost:8080 in your browser!');
      return;
    }

    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    state.audioStream = stream;
    state.audioChunks = [];

    // Find supported MIME type across Safari and Chrome
    let options = {};
    if (typeof MediaRecorder.isTypeSupported === 'function') {
      if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
        options = { mimeType: 'audio/webm;codecs=opus' };
      } else if (MediaRecorder.isTypeSupported('audio/webm')) {
        options = { mimeType: 'audio/webm' };
      } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
        options = { mimeType: 'audio/mp4' };
      } else if (MediaRecorder.isTypeSupported('audio/aac')) {
        options = { mimeType: 'audio/aac' };
      }
    }

    try {
      state.mediaRecorder = new MediaRecorder(stream, options);
    } catch (e) {
      state.mediaRecorder = new MediaRecorder(stream);
    }

    state.mediaRecorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        state.audioChunks.push(event.data);
      }
    };

    state.mediaRecorder.onstop = () => {
      const mimeType = state.mediaRecorder.mimeType || 'audio/webm';
      state.recordedBlob = new Blob(state.audioChunks, { type: mimeType });
      const reader = new FileReader();
      reader.readAsDataURL(state.recordedBlob);
      reader.onloadend = () => {
        const base64Audio = reader.result;
        state.customAudios[state.activeVoiceKey] = base64Audio;
        localStorage.setItem('agy_ebook_custom_audios', JSON.stringify(state.customAudios));
        
        document.getElementById('playRecBtn').disabled = false;
        document.getElementById('clearRecBtn').disabled = false;
        document.getElementById('recStatusText').textContent = '✅ Voice recorded & saved successfully!';
        playSuccessChime();
        renderCustomAudioList();
        updateCustomVoiceBadges();
      };
    };

    state.mediaRecorder.start(100); // chunk every 100ms
    state.isRecording = true;
    
    const startRecBtn = document.getElementById('startRecBtn');
    startRecBtn.classList.add('recording');
    document.getElementById('startRecBtnText').textContent = '⏹️ Stop Recording';
    document.getElementById('recStatusText').textContent = '🎙️ Recording live from your microphone... speak now!';
    
    state.recordSeconds = 0;
    document.getElementById('recTimerBadge').textContent = '00:00';
    state.recordTimerInterval = setInterval(() => {
      state.recordSeconds++;
      const mins = String(Math.floor(state.recordSeconds / 60)).padStart(2, '0');
      const secs = String(state.recordSeconds % 60).padStart(2, '0');
      document.getElementById('recTimerBadge').textContent = `${mins}:${secs}`;
    }, 1000);

    setupWaveformVisualizer(stream);

  } catch (err) {
    console.error('Microphone error:', err);
    if (window.location.protocol === 'file:') {
      alert('Microphone access is restricted under local file:// protocol by your browser.\n\nPlease open the app via the local web server at:\n👉 http://localhost:8080');
      window.open('http://localhost:8080', '_blank');
    } else {
      alert('Microphone permission was denied. Please click the Lock/Microphone icon in your browser address bar and allow Microphone access!');
    }
  }
}

function stopRecording() {
  if (state.mediaRecorder && state.isRecording) {
    state.mediaRecorder.stop();
    if (state.audioStream) {
      state.audioStream.getTracks().forEach(track => track.stop());
    }
    state.isRecording = false;
    clearInterval(state.recordTimerInterval);
    
    const startRecBtn = document.getElementById('startRecBtn');
    if (startRecBtn) {
      startRecBtn.classList.remove('recording');
      document.getElementById('startRecBtnText').textContent = 'Record Voice';
    }
  }
}

function toggleRecording() {
  if (state.isRecording) {
    stopRecording();
  } else {
    startRecording();
  }
}

function clearCurrentRecording() {
  if (state.activeVoiceKey && state.customAudios[state.activeVoiceKey]) {
    delete state.customAudios[state.activeVoiceKey];
    localStorage.setItem('agy_ebook_custom_audios', JSON.stringify(state.customAudios));
    document.getElementById('playRecBtn').disabled = true;
    document.getElementById('clearRecBtn').disabled = true;
    document.getElementById('recStatusText').textContent = '🗑️ Recording deleted. Reverted to default voice.';
    renderCustomAudioList();
    updateCustomVoiceBadges();
    showToast('Recording removed.');
  }
}

function clearAllRecordings() {
  if (confirm('Are you sure you want to delete ALL your custom voice recordings?')) {
    state.customAudios = {};
    localStorage.removeItem('agy_ebook_custom_audios');
    renderCustomAudioList();
    updateCustomVoiceBadges();
    showToast('All custom voices cleared.');
  }
}

function renderCustomAudioList() {
  const container = document.getElementById('vmCustomItems');
  const countEl = document.getElementById('customAudioCount');
  if (!container) return;

  const keys = Object.keys(state.customAudios);
  if (countEl) countEl.textContent = keys.length;

  if (keys.length === 0) {
    container.innerHTML = '<div style="color:#94a3b8; font-size:0.78rem; text-align:center; padding:8px;">No custom voice recordings yet.</div>';
    return;
  }

  container.innerHTML = '';
  keys.forEach(k => {
    const row = document.createElement('div');
    row.className = 'custom-audio-item-row';
    row.innerHTML = `
      <span>🎙️ ${k}</span>
      <div style="display:flex; gap:6px;">
        <button style="background:transparent; border:none; cursor:pointer;" title="Play" onclick="playCustomAudio('${state.customAudios[k]}')">▶️</button>
        <button style="background:transparent; border:none; cursor:pointer; color:#dc2626;" title="Delete" onclick="deleteCustomAudioKey('${k}')">🗑️</button>
      </div>
    `;
    container.appendChild(row);
  });
}

function deleteCustomAudioKey(k) {
  delete state.customAudios[k];
  localStorage.setItem('agy_ebook_custom_audios', JSON.stringify(state.customAudios));
  renderCustomAudioList();
  updateCustomVoiceBadges();
  showToast(`Deleted audio for ${k}`);
}

function updateCustomVoiceBadges() {
  document.querySelectorAll('[data-key]').forEach(el => {
    const key = el.dataset.key;
    if (state.customAudios[key]) {
      el.classList.add('has-custom-voice');
    } else {
      el.classList.remove('has-custom-voice');
    }
  });
}

// Waveform visualizer canvas animation
function setupWaveformVisualizer(stream) {
  const canvas = document.getElementById('audioVisualizer');
  if (!canvas) return;
  const canvasCtx = canvas.getContext('2d');
  
  const ctx = getAudioContext();
  const source = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 256;
  source.connect(analyser);

  const bufferLength = analyser.frequencyBinCount;
  const dataArray = new Uint8Array(bufferLength);

  function draw() {
    if (!state.isRecording) {
      canvasCtx.fillStyle = '#0f1117';
      canvasCtx.fillRect(0, 0, canvas.width, canvas.height);
      return;
    }
    requestAnimationFrame(draw);
    analyser.getByteFrequencyData(dataArray);

    canvasCtx.fillStyle = '#0f1117';
    canvasCtx.fillRect(0, 0, canvas.width, canvas.height);

    const barWidth = (canvas.width / bufferLength) * 2.5;
    let barHeight;
    let x = 0;

    for (let i = 0; i < bufferLength; i++) {
      barHeight = (dataArray[i] / 255) * canvas.height;
      canvasCtx.fillStyle = `rgb(225, ${Math.min(255, barHeight + 50)}, 72)`;
      canvasCtx.fillRect(x, canvas.height - barHeight, barWidth, barHeight);
      x += barWidth + 1;
    }
  }

  draw();
}

// 3D Page Turn Engine
function updateBookStage() {
  const cards = document.querySelectorAll('.page-card');
  cards.forEach((card, index) => {
    const pageNum = index + 1;
    card.classList.remove('active', 'flipped-left', 'stacked-right');

    if (pageNum === state.currentPage) {
      card.classList.add('active');
    } else if (pageNum < state.currentPage) {
      card.classList.add('flipped-left');
    } else {
      card.classList.add('stacked-right');
    }
  });

  document.getElementById('pageCounter').textContent = `Page ${state.currentPage} of ${state.totalPages}`;
  document.getElementById('pageSlider').value = state.currentPage;
  document.getElementById('jumpInput').value = state.currentPage;
  
  const pct = (state.currentPage / state.totalPages) * 100;
  document.getElementById('progressBar').style.width = `${pct}%`;

  document.querySelectorAll('.toc-item').forEach(item => {
    const p = parseInt(item.dataset.page, 10);
    item.classList.toggle('active', p === state.currentPage);
  });

  const isBookmarked = state.bookmarks.includes(state.currentPage);
  document.getElementById('bookmarkBtn').style.color = isBookmarked ? '#f59e0b' : 'inherit';

  updateCustomVoiceBadges();
}

function goToPage(pageNum) {
  if (pageNum < 1 || pageNum > state.totalPages) return;
  if (pageNum === state.currentPage) return;
  state.currentPage = pageNum;
  playPageTurnSound();
  updateBookStage();
}

function nextPage() {
  if (state.currentPage < state.totalPages) {
    goToPage(state.currentPage + 1);
  } else {
    showToast('🎉 You have reached the end of Lesson 3!');
  }
}

function prevPage() {
  if (state.currentPage > 1) {
    goToPage(state.currentPage - 1);
  }
}

// Interactive Answer Toggles
function toggleAnswers(prefix) {
  const badges = document.querySelectorAll(`.${prefix}-ans, #${prefix}-list .answer-badge`);
  badges.forEach(badge => badge.classList.toggle('hidden'));
  showToast('👁️ Toggled answer reveal');
}

function resetExercise(prefix) {
  const container = document.getElementById(`${prefix}-list`);
  if (container) {
    container.querySelectorAll('input').forEach(inp => inp.value = '');
    container.querySelectorAll('.answer-badge').forEach(b => b.classList.add('hidden'));
    showToast('🔄 Exercise reset');
  }
}

// Matching Game Engine (Page 5)
function selectWordChip(btn) {
  document.querySelectorAll('.word-chip').forEach(c => c.classList.remove('selected'));
  state.selectedWordChip = btn.dataset.word;
  btn.classList.add('selected');
  showToast(`Selected word: "${state.selectedWordChip}". Now click a picture card!`);
}

function assignSelectedWord(dropZone) {
  if (!state.selectedWordChip) {
    showToast('💡 Please select a word from the Word Bank first!');
    return;
  }
  const card = dropZone.closest('.match-target-card');
  const correct = card.dataset.correct;

  if (state.selectedWordChip.toLowerCase().trim() === correct.toLowerCase().trim()) {
    dropZone.textContent = `✅ ${state.selectedWordChip}`;
    card.classList.add('matched');
    playSuccessChime();
    showToast(`🎉 Correct match for ${correct}!`);

    const activeChip = document.querySelector(`.word-chip[data-word="${state.selectedWordChip}"]`);
    if (activeChip) {
      activeChip.style.opacity = '0.4';
      activeChip.style.pointerEvents = 'none';
      activeChip.classList.remove('selected');
    }
    state.selectedWordChip = null;
  } else {
    dropZone.textContent = `❌ Try again`;
    dropZone.style.color = 'var(--danger-color)';
    setTimeout(() => {
      dropZone.textContent = 'Click word on right';
      dropZone.style.color = 'inherit';
    }, 1200);
    showToast(`❌ Not quite right. Try matching with another word!`);
  }
}

function resetMatchingGame() {
  document.querySelectorAll('.match-target-card').forEach(card => {
    card.classList.remove('matched');
    const drop = card.querySelector('.drop-zone');
    if (drop) drop.textContent = 'Click word on right';
  });
  document.querySelectorAll('.word-chip').forEach(chip => {
    chip.style.opacity = '1';
    chip.style.pointerEvents = 'auto';
    chip.classList.remove('selected');
  });
  state.selectedWordChip = null;
  showToast('🔄 Matching Game has been reset!');
}

// Toast System
let toastTimeout;
function showToast(msg) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toast.classList.remove('show');
  }, 2400);
}

// Bookmark System
function toggleBookmark() {
  const p = state.currentPage;
  const idx = state.bookmarks.indexOf(p);
  if (idx > -1) {
    state.bookmarks.splice(idx, 1);
    showToast(`Removed bookmark for Page ${p}`);
  } else {
    state.bookmarks.push(p);
    showToast(`🔖 Saved bookmark for Page ${p}`);
  }
  localStorage.setItem('agy_ebook_bookmarks', JSON.stringify(state.bookmarks));
  updateBookStage();
}

// Table of Contents Builder
function initTableOfContents() {
  const grid = document.getElementById('tocGrid');
  if (!grid) return;
  grid.innerHTML = '';

  tocList.forEach(item => {
    const row = document.createElement('div');
    row.className = `toc-item ${item.page === state.currentPage ? 'active' : ''}`;
    row.dataset.page = item.page;
    row.innerHTML = `
      <span class="toc-pnum">${item.page}</span>
      <span class="toc-icon">${item.icon}</span>
      <span class="toc-label">${item.title}</span>
    `;
    row.onclick = () => {
      goToPage(item.page);
      toggleTocDrawer(false);
    };
    grid.appendChild(row);
  });
}

function toggleTocDrawer(open) {
  const drawer = document.getElementById('tocDrawer');
  const overlay = document.getElementById('drawerOverlay');
  if (!drawer || !overlay) return;
  
  if (typeof open === 'boolean') {
    drawer.classList.toggle('open', open);
    overlay.classList.toggle('show', open);
  } else {
    drawer.classList.toggle('open');
    overlay.classList.toggle('show');
  }
}

// Theme Switcher
function setTheme(themeName) {
  state.theme = themeName;
  document.body.className = `theme-${themeName} ${state.viewMode === 'slide' ? 'mode-slide' : ''}`;
  localStorage.setItem('agy_ebook_theme', themeName);
  showToast(`🎨 Theme switched to ${themeName.toUpperCase()}`);
}

// Initialization & Event Listeners
document.addEventListener('DOMContentLoaded', () => {
  const savedTheme = localStorage.getItem('agy_ebook_theme');
  if (savedTheme) {
    setTheme(savedTheme);
  }

  initTableOfContents();
  updateBookStage();

  // Navigation Buttons
  document.getElementById('prevBtn')?.addEventListener('click', prevPage);
  document.getElementById('nextBtn')?.addEventListener('click', nextPage);
  document.getElementById('prevBtnBottom')?.addEventListener('click', prevPage);
  document.getElementById('nextBtnBottom')?.addEventListener('click', nextPage);
  document.getElementById('prevPageTop')?.addEventListener('click', prevPage);
  document.getElementById('nextPageTop')?.addEventListener('click', nextPage);
  document.getElementById('startReadBtn')?.addEventListener('click', () => goToPage(2));

  // Slider & Jump
  const slider = document.getElementById('pageSlider');
  slider?.addEventListener('input', (e) => goToPage(parseInt(e.target.value, 10)));

  const jumpInput = document.getElementById('jumpInput');
  jumpInput?.addEventListener('change', (e) => {
    const val = parseInt(e.target.value, 10);
    if (val >= 1 && val <= state.totalPages) {
      goToPage(val);
    }
  });

  // Sound FX Toggle
  const soundBtn = document.getElementById('soundFxBtn');
  soundBtn?.addEventListener('click', () => {
    state.soundFx = !state.soundFx;
    document.getElementById('soundFxIcon').textContent = state.soundFx ? '🔊' : '🔇';
    showToast(state.soundFx ? '🔊 Sound effects ON' : '🔇 Sound effects OFF');
  });

  // Read active page aloud button
  document.getElementById('audioSpeechBtn')?.addEventListener('click', () => {
    const activeCard = document.querySelector('.page-card.active');
    if (!activeCard) return;
    const title = activeCard.querySelector('.page-title')?.innerText || '';
    speakThai(title);
  });

  // Voice Studio Modal triggers
  document.getElementById('voiceStudioBtn')?.addEventListener('click', () => openVoiceStudio('general_recording', 'General Voice Studio Recording'));
  document.getElementById('closeVoiceModalBtn')?.addEventListener('click', closeVoiceStudio);
  document.getElementById('doneVoiceModalBtn')?.addEventListener('click', closeVoiceStudio);
  document.getElementById('startRecBtn')?.addEventListener('click', toggleRecording);
  document.getElementById('playRecBtn')?.addEventListener('click', () => {
    if (state.activeVoiceKey && state.customAudios[state.activeVoiceKey]) {
      playCustomAudio(state.customAudios[state.activeVoiceKey]);
    }
  });
  document.getElementById('clearRecBtn')?.addEventListener('click', clearCurrentRecording);
  document.getElementById('clearAllAudioBtn')?.addEventListener('click', clearAllRecordings);

  // Audio File Upload
  const fileInput = document.getElementById('audioFileInput');
  fileInput?.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onloadend = () => {
        state.customAudios[state.activeVoiceKey] = reader.result;
        localStorage.setItem('agy_ebook_custom_audios', JSON.stringify(state.customAudios));
        document.getElementById('playRecBtn').disabled = false;
        document.getElementById('clearRecBtn').disabled = false;
        document.getElementById('recStatusText').textContent = `📁 File "${file.name}" uploaded successfully!`;
        playSuccessChime();
        renderCustomAudioList();
        updateCustomVoiceBadges();
        showToast('Audio file uploaded and assigned!');
      };
    }
  });

  // View Mode Switcher (Flipbook vs Slide)
  document.querySelectorAll('.mode-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.viewMode = btn.dataset.mode;
      document.body.classList.toggle('mode-slide', state.viewMode === 'slide');
      showToast(`Switched to ${state.viewMode.toUpperCase()} mode`);
    });
  });

  // Theme Dropdown
  const themeToggle = document.getElementById('themeToggle');
  const themeMenu = document.getElementById('themeMenu');
  themeToggle?.addEventListener('click', (e) => {
    e.stopPropagation();
    themeMenu?.classList.toggle('show');
  });
  document.addEventListener('click', () => themeMenu?.classList.remove('show'));
  document.querySelectorAll('.theme-opt').forEach(opt => {
    opt.addEventListener('click', () => {
      setTheme(opt.dataset.theme);
      themeMenu?.classList.remove('show');
    });
  });

  // Bookmark Button
  document.getElementById('bookmarkBtn')?.addEventListener('click', toggleBookmark);

  // TOC Drawer
  document.getElementById('tocBtn')?.addEventListener('click', () => toggleTocDrawer(true));
  document.getElementById('closeDrawerBtn')?.addEventListener('click', () => toggleTocDrawer(false));
  document.getElementById('drawerOverlay')?.addEventListener('click', () => toggleTocDrawer(false));

  // Fullscreen
  document.getElementById('fullscreenBtn')?.addEventListener('click', () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  });

  // Keyboard navigation
  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
      e.preventDefault();
      nextPage();
    } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
      e.preventDefault();
      prevPage();
    } else if (e.key === 'Home') {
      e.preventDefault();
      goToPage(1);
    } else if (e.key === 'End') {
      e.preventDefault();
      goToPage(state.totalPages);
    }
  });

  // Touch Swipe Support for Mobile & Tablets
  let touchStartX = 0;
  document.addEventListener('touchstart', (e) => {
    touchStartX = e.changedTouches[0].screenX;
  }, { passive: true });

  document.addEventListener('touchend', (e) => {
    const touchEndX = e.changedTouches[0].screenX;
    const diff = touchEndX - touchStartX;
    if (Math.abs(diff) > 50) {
      if (diff < 0) nextPage();
      else prevPage();
    }
  }, { passive: true });
});

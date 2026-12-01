const tg = window.Telegram?.WebApp;
tg?.ready();
tg?.expand();

const EXIT_KEY = 'anatomy_exit_attempts';
const state = { questions: [], order: [], index: 0, answers: {}, mode: 'mixed', exitAttempts: 0, participantName: '' };
const $ = id => document.getElementById(id);

function uniqueQuestions(source) {
  const seen = new Set();
  return (Array.isArray(source) ? source : []).filter(item => {
    if (!item?.question || !item?.options?.length) return false;
    const key = item.question.trim().toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).map((item, i) => ({ ...item, id: i + 1, options: item.options.map(option => ({ ...option })) }));
}

async function loadQuestions() {
  let source = [];
  try {
    const response = await fetch('./api/quiz', { cache: 'no-store' });
    if (response.ok) {
      const data = await response.json();
      source = data.questions?.length ? data.questions : window.QUIZ_DATA || [];
    } else source = window.QUIZ_DATA || [];
  } catch (error) {
    source = window.QUIZ_DATA || [];
  }
  state.questions = uniqueQuestions(source);
  $('questionCount').textContent = state.questions.length;
  $('totalCount').textContent = state.questions.length;
  $('progressText').textContent = state.questions.length ? `1/${state.questions.length}` : '0/0';
}

function getParticipantName() {
  const telegramUser = tg?.initDataUnsafe?.user;
  if (telegramUser) {
    return [telegramUser.first_name, telegramUser.last_name].filter(Boolean).join(' ')
      || telegramUser.username
      || 'Telegram foydalanuvchisi';
  }
  const typedName = $('participantName')?.value.trim();
  return typedName || '';
}

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function showOnly(screen) {
  ['homeScreen', 'quizScreen', 'resultScreen'].forEach(id => $(id).classList.add('hidden'));
  $(screen).classList.remove('hidden');
}

function resetExitAttempts() {
  state.exitAttempts = 0;
  sessionStorage.removeItem(EXIT_KEY);
}

function getExitAttempts() {
  return state.exitAttempts || Number(sessionStorage.getItem(EXIT_KEY) || 0);
}

function exitAttempt() {
  const attempt = getExitAttempts() + 1;
  state.exitAttempts = attempt;
  sessionStorage.setItem(EXIT_KEY, String(attempt));

  if (attempt === 1) {
    const message = 'Ogohlantirish: testni yakunlamasdan chiqdingiz. Ikkinchi urinishda test yopiladi.';
    if (tg?.showAlert) tg.showAlert(message);
    else window.alert(message);
    return false;
  }

  if (tg?.close) tg.close();
  else {
    window.close();
    window.location.replace('about:blank');
  }
  return true;
}

function startQuiz() {
  if (!state.questions.length) return;
  const name = getParticipantName();
  if (!name) {
    $('participantName').focus();
    window.alert('Iltimos, ismingizni kiriting.');
    return;
  }
  state.participantName = name;
  resetExitAttempts();
  state.order = state.mode === 'mixed'
    ? shuffle(state.questions.map((_, i) => i))
    : state.questions.map((_, i) => i);
  state.index = 0;
  state.answers = {};
  showOnly('quizScreen');
  history.pushState({ quiz: true }, '', location.href);
  renderQuestion();
}

function renderQuestion() {
  const question = state.questions[state.order[state.index]];
  $('nextBtn').classList.add('hidden');
  $('progressText').textContent = `${state.index + 1}/${state.order.length}`;
  $('progressBar').style.width = `${((state.index + 1) / state.order.length) * 100}%`;
  $('questionTag').textContent = `Savol ${state.index + 1}`;
  $('questionText').textContent = question.question;
  $('answerFeedback').className = 'answer-feedback hidden';
  $('answerFeedback').textContent = '';

  const options = $('options');
  options.innerHTML = '';
  question.options.forEach(option => {
    const button = document.createElement('button');
    button.className = 'option';
    button.innerHTML = `<span class="option-key">${option.key}</span><span>${option.text}</span>`;
    button.onclick = () => selectOption(option.key, button);
    options.appendChild(button);
  });
}

function parseCorrectKeys(correct) {
  if (Array.isArray(correct)) return correct;
  if (!correct) return [];
  return String(correct).split(',').map(key => key.trim().toUpperCase()).filter(Boolean);
}

function selectOption(key, button) {
  const questionId = state.order[state.index];
  const question = state.questions[questionId];
  const correctKeys = parseCorrectKeys(question.correct);

  if (correctKeys.length > 1) {
    const selected = state.answers[questionId] ? state.answers[questionId].split(',') : [];
    const nextSelected = selected.includes(key)
      ? selected.filter(item => item !== key)
      : [...selected, key];
    state.answers[questionId] = nextSelected.sort().join(',');
    button.classList.toggle('selected', nextSelected.includes(key));

    if (nextSelected.length === correctKeys.length) {
      const isCorrect = correctKeys.every(correctKey => nextSelected.includes(correctKey));
      document.querySelectorAll('.option').forEach(option => {
        option.disabled = true;
        const optionKey = option.querySelector('.option-key').textContent;
        if (correctKeys.includes(optionKey)) option.classList.add('correct');
        else if (nextSelected.includes(optionKey)) option.classList.add('wrong');
      });

      const feedback = $('answerFeedback');
      feedback.className = `answer-feedback ${isCorrect ? 'correct-feedback' : 'wrong-feedback'}`;
      feedback.innerHTML = isCorrect
        ? '🙆‍♂️ <strong>To‘g‘ri javoblar!</strong>'
        : `🙅‍♂️ <strong>Noto‘g‘ri javob!</strong><br><span>✅ To‘g‘ri javoblar: ${correctKeys.join(', ')}</span>`;
      $('nextBtn').classList.remove('hidden');
    } else {
      $('nextBtn').classList.add('hidden');
    }
    tg?.HapticFeedback?.selectionChanged();
    return;
  }

  state.answers[questionId] = key;
  document.querySelectorAll('.option').forEach(option => option.classList.remove('selected'));
  button.classList.add('selected');

  if (correctKeys.length === 1) {
    document.querySelectorAll('.option').forEach(option => {
      const optionKey = option.querySelector('.option-key').textContent;
      if (optionKey === correctKeys[0]) option.classList.add('correct');
      if (optionKey === key && key !== correctKeys[0]) option.classList.add('wrong');
      option.disabled = true;
    });

    const feedback = $('answerFeedback');
    const correctOption = question.options.find(option => correctKeys.includes(option.key));
    const isCorrect = key === correctKeys[0];
    feedback.className = `answer-feedback ${isCorrect ? 'correct-feedback' : 'wrong-feedback'}`;
    feedback.innerHTML = isCorrect
      ? '🙆‍♂️ <strong>To‘g‘ri javob!</strong>'
      : `🙅‍♂️ <strong>Noto‘g‘ri javob!</strong><br><span>✅ To‘g‘ri javob: ${correctKeys[0]} ${correctOption?.text || ''}</span>`;
  }
  $('nextBtn').classList.remove('hidden');
  tg?.HapticFeedback?.selectionChanged();
}

function nextQuestion() {
  if (state.index >= state.order.length - 1) return showResult();
  state.index++;
  renderQuestion();
}

function showResult() {
  showOnly('resultScreen');
  resetExitAttempts();
  let correct = 0;
  for (const questionId of state.order) {
    const question = state.questions[questionId];
    const correctKeys = parseCorrectKeys(question.correct);
    const answerKeys = String(state.answers[questionId] || '').split(',').filter(Boolean);

    if (correctKeys.length > 1) {
      if (correctKeys.length === answerKeys.length && correctKeys.every(key => answerKeys.includes(key))) {
        correct++;
      }
    } else if (correctKeys.length === 1 && answerKeys[0] === correctKeys[0]) {
      correct++;
    }
  }

  const total = state.order.length;
  const wrong = total - correct;
  const percent = total ? Math.round(correct / total * 100) : 0;
  $('resultPercent').textContent = `${percent}%`;
  document.querySelector('.result-ring').style.setProperty('--percent', `${percent}%`);
  $('correctCount').textContent = correct;
  $('wrongCount').textContent = wrong;
  $('totalCount').textContent = total;
  $('resultTitle').textContent = percent === 100 ? 'Ajoyib natija!' : percent >= 60 ? 'Yaxshi natija!' : 'Yana mashq qiling';
  $('resultText').textContent = `${state.participantName}, ${correct} ta javob to‘g‘ri.`;
  tg?.HapticFeedback?.notificationOccurred(percent === 100 ? 'success' : 'warning');

  if (tg?.sendData) {
    tg.sendData(JSON.stringify({
      type: 'quiz_result',
      name: state.participantName,
      telegramId: tg.initDataUnsafe?.user?.id || null,
      username: tg.initDataUnsafe?.user?.username || null,
      correct,
      wrong,
      total,
      percent
    }));
  }
}

document.querySelectorAll('.mode-option').forEach(button => {
  button.onclick = () => {
    document.querySelectorAll('.mode-option').forEach(item => item.classList.remove('active'));
    button.classList.add('active');
    state.mode = button.dataset.mode;
  };
});

$('startBtn').onclick = startQuiz;
$('nextBtn').onclick = nextQuestion;
$('closeQuiz').onclick = () => exitAttempt();
$('retryBtn').onclick = startQuiz;
$('homeBtn').onclick = () => showOnly('homeScreen');
$('themeBtn').onclick = () => document.body.classList.toggle('dark');
$('menuBtn').onclick = () => tg?.showAlert?.('Anatomiya test ilovasi');

window.addEventListener('popstate', () => {
  if (!$('quizScreen').classList.contains('hidden')) {
    history.pushState({ quiz: true }, '', location.href);
    exitAttempt();
  }
});

window.addEventListener('beforeunload', event => {
  if (!$('quizScreen').classList.contains('hidden')) {
    const attempt = getExitAttempts() + 1;
    state.exitAttempts = attempt;
    sessionStorage.setItem(EXIT_KEY, String(attempt));
    if (attempt < 2) {
      event.preventDefault();
      event.returnValue = '';
    }
  }
});

const savedTheme = tg?.colorScheme;
if (savedTheme === 'dark') document.body.classList.add('dark');
loadQuestions();

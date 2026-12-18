/**
 * ============================================
 * QUESTION CLASS
 * ============================================
 * Displays and handles a single question:
 * answers (click or keys 1-4), the countdown timer,
 * sound effects and moving to the next question.
 */

import sounds from "./sound.js";

const QUESTION_TIME = 15; // seconds
const WARNING_AT = 5; // seconds left when the timer turns red
const NEXT_DELAY = 1500; // how long the result stays on screen (ms)
const EXIT_DURATION = 400; // matches the cardExit animation in the CSS (ms)

const DIFFICULTY_ICONS = {
  easy: "fa-face-smile",
  medium: "fa-face-meh",
  hard: "fa-skull",
};

export default class Question {
  constructor(quiz, container, onQuizEnd) {
    this.quiz = quiz;
    this.container = container;
    this.onQuizEnd = onQuizEnd;

    this.questionData = quiz.getCurrentQuestion();
    this.index = quiz.currentQuestionIndex;

    this.question = this.decodeHtml(this.questionData.question);
    this.correctAnswer = this.decodeHtml(this.questionData.correct_answer);
    this.category = this.decodeHtml(this.questionData.category);
    this.wrongAnswers = this.questionData.incorrect_answers.map((a) => this.decodeHtml(a));
    this.allAnswers = this.shuffleAnswers();

    this.answered = false;
    this.timerInterval = null;
    this.timeRemaining = QUESTION_TIME;
    this.handleKeydown = this.handleKeydown.bind(this);
  }

  /* ---------------- Helpers ---------------- */

  decodeHtml(html) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    return doc.documentElement.textContent;
  }

  escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML.replace(/"/g, "&quot;");
  }

  shuffleAnswers() {
    const answers = [...this.wrongAnswers, this.correctAnswer];

    // True / False questions always keep the same order
    if (this.questionData.type === "boolean") return ["True", "False"];

    // Fisher-Yates shuffle
    for (let i = answers.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [answers[i], answers[j]] = [answers[j], answers[i]];
    }
    return answers;
  }

  getProgress() {
    return Math.round(((this.index + 1) / this.quiz.numberOfQuestions) * 100);
  }

  /* ---------------- Rendering ---------------- */

  displayQuestion() {
    const total = this.quiz.numberOfQuestions;
    const difficulty = this.quiz.difficulty;

    const answersHtml = this.allAnswers
      .map(
        (answer, i) => `
          <button class="answer-btn" data-answer="${this.escapeHtml(answer)}">
            <span class="answer-key">${i + 1}</span>
            <span class="answer-text">${this.escapeHtml(answer)}</span>
          </button>`
      )
      .join("");

    this.container.innerHTML = `
      <div class="game-card question-card">

        <div class="xp-bar-container">
          <div class="xp-bar-header">
            <span class="xp-label"><i class="fa-solid fa-bolt"></i> Progress</span>
            <span class="xp-value">Question ${this.index + 1}/${total}</span>
          </div>
          <div class="xp-bar">
            <div class="xp-bar-fill" style="width: ${this.getProgress()}%"></div>
          </div>
        </div>

        <div class="stats-row">
          <div class="stat-badge category">
            <i class="fa-solid fa-bookmark"></i>
            <span>${this.escapeHtml(this.category)}</span>
          </div>
          <div class="stat-badge difficulty ${difficulty}">
            <i class="fa-solid ${DIFFICULTY_ICONS[difficulty] ?? "fa-face-smile"}"></i>
            <span>${difficulty}</span>
          </div>
          <div class="stat-badge timer">
            <i class="fa-solid fa-stopwatch"></i>
            <span class="timer-value">${this.timeRemaining}</span>s
          </div>
          <div class="stat-badge counter">
            <i class="fa-solid fa-gamepad"></i>
            <span>${this.index + 1}/${total}</span>
          </div>
        </div>

        <h2 class="question-text">${this.escapeHtml(this.question)}</h2>

        <div class="answers-grid">${answersHtml}</div>

        <p class="keyboard-hint">
          <i class="fa-regular fa-keyboard"></i> Press 1-${this.allAnswers.length} to select
        </p>

        <div class="score-panel">
          <div class="score-item">
            <div class="score-item-label">Score</div>
            <div class="score-item-value">${this.quiz.score}</div>
          </div>
        </div>
      </div>`;

    this.addEventListeners();
    this.startTimer();
  }

  /* ---------------- Events ---------------- */

  addEventListeners() {
    this.container.querySelectorAll(".answer-btn").forEach((button) => {
      button.addEventListener("click", () => this.checkAnswer(button));
    });
    document.addEventListener("keydown", this.handleKeydown);
  }

  removeEventListeners() {
    document.removeEventListener("keydown", this.handleKeydown);
  }

  handleKeydown(event) {
    const validKeys = ["1", "2", "3", "4"];
    if (!validKeys.includes(event.key)) return;

    const button = this.container.querySelectorAll(".answer-btn")[Number(event.key) - 1];
    if (button) this.checkAnswer(button);
  }

  /* ---------------- Timer ---------------- */

  startTimer() {
    const timerBadge = this.container.querySelector(".stat-badge.timer");
    const timerValue = this.container.querySelector(".timer-value");

    this.timerInterval = setInterval(() => {
      this.timeRemaining--;
      timerValue.textContent = Math.max(0, this.timeRemaining);

      if (this.timeRemaining <= WARNING_AT) timerBadge.classList.add("warning");

      if (this.timeRemaining <= 0) {
        this.stopTimer();
        this.handleTimeUp();
      }
    }, 1000);
  }

  stopTimer() {
    clearInterval(this.timerInterval);
    this.timerInterval = null;
  }

  handleTimeUp() {
    if (this.answered) return;
    this.answered = true;
    this.removeEventListeners();
    sounds.wrong();

    this.highlightCorrectAnswer();
    this.container.querySelectorAll(".answer-btn").forEach((btn) => {
      if (!btn.classList.contains("correct-reveal")) btn.classList.add("disabled");
    });

    const message = document.createElement("div");
    message.className = "time-up-message";
    message.innerHTML = `<i class="fa-solid fa-clock"></i> TIME'S UP!`;
    this.container.querySelector(".answers-grid").before(message);

    this.animateQuestion(EXIT_DURATION);
  }

  /* ---------------- Answering ---------------- */

  checkAnswer(choiceElement) {
    if (this.answered) return;
    this.answered = true;
    this.stopTimer();
    this.removeEventListeners();

    const selected = choiceElement.dataset.answer;
    const isCorrect = selected.toLowerCase() === this.correctAnswer.toLowerCase();

    if (isCorrect) {
      choiceElement.classList.add("correct");
      this.quiz.incrementScore();
      this.container.querySelector(".score-item-value").textContent = this.quiz.score;
      sounds.correct();
    } else {
      choiceElement.classList.add("wrong");
      this.highlightCorrectAnswer();
      sounds.wrong();
    }

    this.container.querySelectorAll(".answer-btn").forEach((btn) => {
      if (btn !== choiceElement && !btn.classList.contains("correct-reveal")) {
        btn.classList.add("disabled");
      }
    });

    this.animateQuestion(EXIT_DURATION);
  }

  highlightCorrectAnswer() {
    this.container.querySelectorAll(".answer-btn").forEach((btn) => {
      if (btn.dataset.answer.toLowerCase() === this.correctAnswer.toLowerCase()) {
        btn.classList.add("correct-reveal");
      }
    });
  }

  /* ---------------- Next question / results ---------------- */

  getNextQuestion() {
    if (this.quiz.nextQuestion()) {
      const next = new Question(this.quiz, this.container, this.onQuizEnd);
      next.displayQuestion();
    } else {
      this.container.innerHTML = this.quiz.endQuiz();
      this.container
        .querySelector(".btn-restart")
        .addEventListener("click", () => this.onQuizEnd());
    }
  }

  animateQuestion(duration) {
    setTimeout(() => {
      this.container.querySelector(".question-card")?.classList.add("exit");
      setTimeout(() => this.getNextQuestion(), duration);
    }, NEXT_DELAY);
  }
}

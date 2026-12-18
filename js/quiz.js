/**
 * ============================================
 * QUIZ CLASS
 * ============================================
 * Manages the entire quiz game state:
 * settings, questions from the API, score and high scores.
 */

const API_URL = "https://opentdb.com/api.php";
const HIGH_SCORES_KEY = "quizHighScores";
const MAX_HIGH_SCORES = 10;
const RETRY_DELAY = 5200; // the API allows 1 request every 5 seconds

export default class Quiz {
  constructor(category, difficulty, numberOfQuestions, playerName) {
    this.category = category;
    this.difficulty = difficulty;
    this.numberOfQuestions = numberOfQuestions;
    this.playerName = playerName;
    this.score = 0;
    this.questions = [];
    this.currentQuestionIndex = 0;
    this.lastSavedId = null; // id of the score saved in endQuiz()
  }

  /* ---------------- API ---------------- */

  buildApiUrl() {
    const params = new URLSearchParams({
      amount: this.numberOfQuestions,
      difficulty: this.difficulty,
    });
    if (this.category) params.set("category", this.category);
    return `${API_URL}?${params}`;
  }

  async getQuestions() {
    for (let attempt = 0; attempt < 2; attempt++) {
      const response = await fetch(this.buildApiUrl());

      // Too many requests -> wait a little and try once more
      if (response.status === 429) {
        await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY));
        continue;
      }
      if (!response.ok) {
        throw new Error(`Server responded with status ${response.status}.`);
      }

      const data = await response.json();

      if (data.response_code === 0) {
        this.questions = data.results;
        return this.questions;
      }
      if (data.response_code === 1) {
        throw new Error(
          "Not enough questions for this selection. Try fewer questions or another category."
        );
      }
      if (data.response_code === 5) {
        await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY));
        continue;
      }
      throw new Error("The question service returned an unexpected response.");
    }
    throw new Error("Too many requests. Please wait a few seconds and try again.");
  }

  /* ---------------- Game state ---------------- */

  incrementScore() {
    this.score++;
  }

  getCurrentQuestion() {
    return this.questions[this.currentQuestionIndex] ?? null;
  }

  /** Moves to the next question. Returns true if there is one, false if the quiz is over. */
  nextQuestion() {
    this.currentQuestionIndex++;
    return !this.isComplete();
  }

  isComplete() {
    return this.currentQuestionIndex >= this.questions.length;
  }

  getScorePercentage() {
    return Math.round((this.score / this.numberOfQuestions) * 100);
  }

  /* ---------------- High scores ---------------- */

  getHighScores() {
    try {
      const saved = JSON.parse(localStorage.getItem(HIGH_SCORES_KEY));
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  }

  isHighScore() {
    const scores = this.getHighScores();
    if (scores.length < MAX_HIGH_SCORES) return true;
    return this.getScorePercentage() > scores[scores.length - 1].percentage;
  }

  saveHighScore() {
    const scores = this.getHighScores();
    this.lastSavedId = Date.now();

    scores.push({
      id: this.lastSavedId,
      name: this.playerName,
      score: this.score,
      total: this.numberOfQuestions,
      percentage: this.getScorePercentage(),
      difficulty: this.difficulty,
      date: new Date().toISOString(),
    });

    scores.sort((a, b) => b.percentage - a.percentage); // stable: ties keep older first
    const top = scores.slice(0, MAX_HIGH_SCORES);

    try {
      localStorage.setItem(HIGH_SCORES_KEY, JSON.stringify(top));
    } catch {
      /* storage unavailable - ignore */
    }
  }

  /* ---------------- Results screen ---------------- */

  endQuiz() {
    const percentage = this.getScorePercentage();

    // Save BEFORE reading the list so the new score appears in it
    if (this.isHighScore()) this.saveHighScore();
    const scores = this.getHighScores();

    const isNewRecord = scores.length > 0 && scores[0].id === this.lastSavedId;
    const medal = ["gold", "silver", "bronze"];

    const leaderboard = scores
      .map(
        (s, i) => `
          <li class="leaderboard-item ${medal[i] ?? ""}">
            <span class="leaderboard-rank">#${i + 1}</span>
            <span class="leaderboard-name">${Quiz.escapeHtml(s.name)}</span>
            <span class="leaderboard-score">${s.percentage}%</span>
          </li>`
      )
      .join("");

    return `
      <div class="game-card results-card">
        <h2 class="results-title">Quiz Complete!</h2>
        <p class="results-score-display">${this.score}/${this.numberOfQuestions}</p>
        <p class="results-percentage">${percentage}% Accuracy</p>

        ${
          isNewRecord
            ? `<div class="new-record-badge">
                 <i class="fa-solid fa-star"></i> New High Score!
               </div>`
            : ""
        }

        <div class="leaderboard">
          <h4 class="leaderboard-title">
            <i class="fa-solid fa-trophy"></i> Leaderboard
          </h4>
          <ul class="leaderboard-list">${leaderboard}</ul>
        </div>

        <div class="action-buttons">
          <button class="btn-restart">
            <i class="fa-solid fa-rotate-right"></i> Play Again
          </button>
        </div>
      </div>`;
  }

  static escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
  }
}

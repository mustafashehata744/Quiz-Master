/**
 * ============================================
 * MAIN ENTRY POINT (index.js)
 * ============================================
 * Gets the DOM elements, validates the form,
 * starts the quiz and handles loading / error states.
 */

import Quiz from "./quiz.js";
import Question from "./question.js";
import sounds from "./sound.js";

/* ---------------- DOM elements ---------------- */
const quizOptionsForm = document.getElementById("quizOptions");
const playerNameInput = document.getElementById("playerName");
const categoryInput = document.getElementById("categoryMenu");
const difficultyOptions = document.getElementById("difficultyOptions");
const questionsNumber = document.getElementById("questionsNumber");
const startQuizBtn = document.getElementById("startQuiz");
const questionsContainer = document.querySelector(".questions-container");

let currentQuiz = null;
let isStarting = false;

/* ---------------- Loading ---------------- */
function showLoading() {
  questionsContainer.innerHTML = `
    <div class="loading-overlay">
      <div class="loading-spinner"></div>
      <p class="loading-text">Loading Questions...</p>
    </div>`;
}

function hideLoading() {
  questionsContainer.querySelector(".loading-overlay")?.remove();
}

/* ---------------- Error screen ---------------- */
function showError(message) {
  questionsContainer.innerHTML = `
    <div class="game-card error-card">
      <div class="error-icon">
        <i class="fa-solid fa-triangle-exclamation"></i>
      </div>
      <h3 class="error-title">Oops! Something went wrong</h3>
      <p class="error-message"></p>
      <button class="btn-play retry-btn">
        <i class="fa-solid fa-rotate-right"></i> Try Again
      </button>
    </div>`;

  // textContent so the message is never treated as HTML
  questionsContainer.querySelector(".error-message").textContent = message;
  questionsContainer.querySelector(".retry-btn").addEventListener("click", resetToStart);
}

/* ---------------- Form validation ---------------- */
function validateForm() {
  const raw = questionsNumber.value.trim();

  if (raw === "") {
    return { isValid: false, error: "Please enter the number of questions." };
  }

  const value = Number(raw);
  if (!Number.isInteger(value)) {
    return { isValid: false, error: "Number of questions must be a whole number." };
  }
  if (value < 1) {
    return { isValid: false, error: "Minimum is 1 question." };
  }
  if (value > 50) {
    return { isValid: false, error: "Maximum is 50 questions." };
  }
  return { isValid: true, error: null };
}

function showFormError(message) {
  quizOptionsForm.querySelector(".form-error")?.remove();

  const error = document.createElement("div");
  error.className = "form-error";
  error.innerHTML = `<i class="fa-solid fa-circle-exclamation"></i> <span></span>`;
  error.querySelector("span").textContent = message;
  startQuizBtn.before(error);

  // fade out, then remove after 3 seconds
  setTimeout(() => {
    error.style.transition = "opacity 0.4s ease";
    error.style.opacity = "0";
    setTimeout(() => error.remove(), 400);
  }, 3000);
}

/* ---------------- Reset ---------------- */
function resetToStart() {
  questionsContainer.innerHTML = "";

  playerNameInput.value = "";
  questionsNumber.value = 10;
  // Reset the custom dropdowns by selecting their default option
  document
    .querySelector('#categorySelect .custom-select-option[data-value=""]')
    ?.click();
  document
    .querySelector('#difficultySelect .custom-select-option[data-value="easy"]')
    ?.click();

  quizOptionsForm.classList.remove("hidden");
  currentQuiz = null;
  isStarting = false;
}

/* ---------------- Start the quiz ---------------- */
async function startQuiz() {
  if (isStarting) return;

  const { isValid, error } = validateForm();
  if (!isValid) {
    showFormError(error);
    return;
  }

  isStarting = true;
  sounds.unlock(); // allowed because we are inside a user click / key press

  const playerName = playerNameInput.value.trim() || "Player";
  const category = categoryInput.value;
  const difficulty = difficultyOptions.value;
  const numberOfQuestions = Number(questionsNumber.value);

  currentQuiz = new Quiz(category, difficulty, numberOfQuestions, playerName);

  quizOptionsForm.classList.add("hidden");
  showLoading();

  try {
    await currentQuiz.getQuestions();
    hideLoading();

    if (!currentQuiz.questions.length) {
      throw new Error("No questions were found. Please try different options.");
    }

    // The quiz may have fewer questions than requested
    currentQuiz.numberOfQuestions = currentQuiz.questions.length;

    const question = new Question(currentQuiz, questionsContainer, resetToStart);
    question.displayQuestion();
  } catch (err) {
    hideLoading();
    const message =
      err instanceof TypeError
        ? "Check your internet connection and try again."
        : err.message;
    showError(message);
  } finally {
    isStarting = false;
  }
}

/* ---------------- Event listeners ---------------- */
startQuizBtn.addEventListener("click", startQuiz);

questionsNumber.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    startQuiz();
  }
});

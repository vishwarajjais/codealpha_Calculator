const expressionDisplay = document.querySelector("#expressionDisplay");
const resultDisplay = document.querySelector("#resultDisplay");
const historyList = document.querySelector("#historyList");
const clearHistoryButton = document.querySelector("#clearHistoryButton");
const themeToggle = document.querySelector(".theme-toggle");
const themeIcon = document.querySelector(".theme-toggle__icon");
const keys = document.querySelectorAll(".key");

let expression = "";
let justCalculated = false;
let history = [];

const operatorMap = {
  "+": "+",
  "-": "-",
  "−": "-",
  "×": "*",
  "*": "*",
  "÷": "/",
  "/": "/",
  "%": "/100"
};

function updateDisplay(preview = true) {
  expressionDisplay.textContent = expression || "0";
  resultDisplay.classList.remove("is-error");

  if (!expression) {
    resultDisplay.textContent = "0";
    return;
  }

  if (!preview) {
    return;
  }

  try {
    const value = evaluateExpression(expression);
    resultDisplay.textContent = formatNumber(value);
  } catch {
    resultDisplay.textContent = "";
  }
}

function addValue(value) {
  if (justCalculated && isNumberOrDot(value)) {
    expression = "";
  }

  justCalculated = false;

  if (value === "." && currentNumberHasDecimal()) {
    return;
  }

  expression += value;
  updateDisplay();
}

function clearCalculator() {
  expression = "";
  justCalculated = false;
  updateDisplay();
}

function deleteLastCharacter() {
  expression = expression.slice(0, -1);
  justCalculated = false;
  updateDisplay();
}

function calculateResult() {
  if (!expression) {
    return;
  }

  try {
    const result = evaluateExpression(expression);
    const formattedResult = formatNumber(result);

    addToHistory(expression, formattedResult);
    expression = formattedResult;
    justCalculated = true;
    expressionDisplay.textContent = history[0].expression;
    resultDisplay.textContent = formattedResult;
    resultDisplay.classList.remove("is-error");
  } catch (error) {
    showError(error.message);
  }
}

function applySquareRoot() {
  if (!expression) {
    return;
  }

  try {
    const value = evaluateExpression(expression);
    if (value < 0) {
      throw new Error("Invalid square root");
    }

    const nextExpression = `√(${expression})`;
    const result = formatNumber(Math.sqrt(value));
    addToHistory(nextExpression, result);
    expression = result;
    justCalculated = true;
    expressionDisplay.textContent = nextExpression;
    resultDisplay.textContent = result;
  } catch (error) {
    showError(error.message);
  }
}

function applySquare() {
  if (!expression) {
    return;
  }

  try {
    const value = evaluateExpression(expression);
    const nextExpression = `(${expression})²`;
    const result = formatNumber(value * value);
    addToHistory(nextExpression, result);
    expression = result;
    justCalculated = true;
    expressionDisplay.textContent = nextExpression;
    resultDisplay.textContent = result;
  } catch (error) {
    showError(error.message);
  }
}

function showError(message) {
  resultDisplay.textContent = message || "Invalid operation";
  resultDisplay.classList.add("is-error");
  justCalculated = false;
}

function addToHistory(input, output) {
  history.unshift({ expression: input, result: output });
  history = history.slice(0, 12);
  renderHistory();
}

function renderHistory() {
  historyList.innerHTML = "";

  if (history.length === 0) {
    const emptyItem = document.createElement("li");
    emptyItem.className = "history__empty";
    emptyItem.textContent = "No calculations yet";
    historyList.appendChild(emptyItem);
    return;
  }

  history.forEach((item) => {
    const listItem = document.createElement("li");
    listItem.className = "history__item";
    listItem.tabIndex = 0;
    listItem.innerHTML = `
      <div class="history__expression">${item.expression}</div>
      <div class="history__result">${item.result}</div>
    `;

    listItem.addEventListener("click", () => reuseHistoryResult(item.result));
    listItem.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        reuseHistoryResult(item.result);
      }
    });

    historyList.appendChild(listItem);
  });
}

function reuseHistoryResult(result) {
  expression = result;
  justCalculated = true;
  updateDisplay(false);
  resultDisplay.textContent = result;
}

function evaluateExpression(input) {
  const normalizedExpression = normalizeExpression(input);

  if (!normalizedExpression) {
    throw new Error("Invalid operation");
  }

  const tokens = tokenize(normalizedExpression);
  const reversePolish = toReversePolish(tokens);
  const result = solveReversePolish(reversePolish);

  if (!Number.isFinite(result)) {
    throw new Error("Cannot divide by zero");
  }

  return result;
}

function normalizeExpression(input) {
  return input
    .replaceAll("×", "*")
    .replaceAll("÷", "/")
    .replaceAll("−", "-")
    .replaceAll("%", "/100")
    .replaceAll(" ", "");
}

function tokenize(input) {
  const tokens = [];
  let index = 0;

  while (index < input.length) {
    const character = input[index];
    const previous = tokens[tokens.length - 1];
    const isUnaryMinus = character === "-" && (index === 0 || isOperator(previous) || previous === "(");

    if (isDigit(character) || character === "." || isUnaryMinus) {
      let number = isUnaryMinus ? "-" : "";
      index += isUnaryMinus ? 1 : 0;

      while (index < input.length && (isDigit(input[index]) || input[index] === ".")) {
        number += input[index];
        index += 1;
      }

      if (number === "-" || Number.isNaN(Number(number))) {
        throw new Error("Invalid operation");
      }

      tokens.push(number);
      continue;
    }

    if (isOperator(character) || character === "(" || character === ")") {
      tokens.push(character);
      index += 1;
      continue;
    }

    throw new Error("Invalid operation");
  }

  return tokens;
}

function toReversePolish(tokens) {
  const output = [];
  const operators = [];
  const precedence = { "+": 1, "-": 1, "*": 2, "/": 2 };

  tokens.forEach((token) => {
    if (!Number.isNaN(Number(token))) {
      output.push(token);
      return;
    }

    if (isOperator(token)) {
      while (
        operators.length &&
        isOperator(operators[operators.length - 1]) &&
        precedence[operators[operators.length - 1]] >= precedence[token]
      ) {
        output.push(operators.pop());
      }

      operators.push(token);
      return;
    }

    if (token === "(") {
      operators.push(token);
      return;
    }

    if (token === ")") {
      while (operators.length && operators[operators.length - 1] !== "(") {
        output.push(operators.pop());
      }

      if (operators.pop() !== "(") {
        throw new Error("Invalid parentheses");
      }
    }
  });

  while (operators.length) {
    const operator = operators.pop();

    if (operator === "(" || operator === ")") {
      throw new Error("Invalid parentheses");
    }

    output.push(operator);
  }

  return output;
}

function solveReversePolish(tokens) {
  const stack = [];

  tokens.forEach((token) => {
    if (!isOperator(token)) {
      stack.push(Number(token));
      return;
    }

    const right = stack.pop();
    const left = stack.pop();

    if (left === undefined || right === undefined) {
      throw new Error("Invalid operation");
    }

    if (token === "/" && right === 0) {
      throw new Error("Cannot divide by zero");
    }

    stack.push(calculatePair(left, right, token));
  });

  if (stack.length !== 1) {
    throw new Error("Invalid operation");
  }

  return stack[0];
}

function calculatePair(left, right, operator) {
  if (operator === "+") return left + right;
  if (operator === "-") return left - right;
  if (operator === "*") return left * right;
  if (operator === "/") return left / right;
  throw new Error("Invalid operation");
}

function formatNumber(value) {
  const rounded = Number.parseFloat(value.toFixed(10));
  return String(rounded);
}

function currentNumberHasDecimal() {
  const currentNumber = expression.split(/[+\-×÷*/()]/).pop();
  return currentNumber.includes(".");
}

function isNumberOrDot(value) {
  return /^[0-9.]$/.test(value);
}

function isDigit(value) {
  return /^[0-9]$/.test(value);
}

function isOperator(value) {
  return ["+", "-", "*", "/"].includes(value);
}

function handleButtonPress(button) {
  const value = button.dataset.value;
  const action = button.dataset.action;

  if (value) {
    addValue(value);
  }

  if (action === "clear") clearCalculator();
  if (action === "delete") deleteLastCharacter();
  if (action === "equals") calculateResult();
  if (action === "sqrt") applySquareRoot();
  if (action === "square") applySquare();
}

function animateKey(value) {
  const button = [...keys].find((key) => key.dataset.value === value || key.dataset.action === value);

  if (!button) {
    return;
  }

  button.classList.add("is-pressed");
  window.setTimeout(() => button.classList.remove("is-pressed"), 140);
}

keys.forEach((button) => {
  button.addEventListener("click", () => handleButtonPress(button));
});

document.addEventListener("keydown", (event) => {
  const key = event.key;

  if (isDigit(key) || key === ".") {
    addValue(key);
    animateKey(key);
  }

  if (operatorMap[key]) {
    addValue(key === "*" ? "×" : key === "/" ? "÷" : key);
    animateKey(key === "*" ? "×" : key === "/" ? "÷" : key);
  }

  if (key === "Enter" || key === "=") {
    event.preventDefault();
    calculateResult();
    animateKey("equals");
  }

  if (key === "Backspace") {
    deleteLastCharacter();
    animateKey("delete");
  }

  if (key === "Escape") {
    clearCalculator();
    animateKey("clear");
  }

  if (key === "(" || key === ")") {
    addValue(key);
    animateKey(key);
  }
});

themeToggle.addEventListener("click", () => {
  document.body.classList.toggle("dark");
  const isDark = document.body.classList.contains("dark");
  themeIcon.textContent = isDark ? "☀" : "☾";
  themeToggle.setAttribute("aria-label", isDark ? "Switch to light mode" : "Switch to dark mode");
});

clearHistoryButton.addEventListener("click", () => {
  history = [];
  renderHistory();
});

updateDisplay();

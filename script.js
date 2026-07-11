const sampleUniverse = ['a', 'b', 'c', 'd', 'e'];
const sampleA = [0.2, 0.8, 1, 0.5, 0.1];
const sampleB = [0.6, 0.4, 0.7, 0.3, 0.9];

const state = {
  universe: [...sampleUniverse],
  a: [...sampleA],
  b: [...sampleB],
  result: null,
  lastOperation: null,
};

const elements = {
  universeInput: document.getElementById('universeInput'),
  setAInput: document.getElementById('setAInput'),
  setBInput: document.getElementById('setBInput'),
  tableBody: document.getElementById('tableBody'),
  messageBox: document.getElementById('messageBox'),
  formulaOutput: document.getElementById('formulaOutput'),
  stepsOutput: document.getElementById('stepsOutput'),
  resultTable: document.getElementById('resultTable'),
  matrixOutput: document.getElementById('matrixOutput'),
  loadingOverlay: document.getElementById('loadingOverlay'),
  toast: document.getElementById('toast'),
  themeToggle: document.getElementById('themeToggle'),
  typingText: document.getElementById('typingText'),
  barChart: document.getElementById('barChart'),
  radarChart: document.getElementById('radarChart'),
  lineChart: document.getElementById('lineChart'),
  theoryGrid: document.getElementById('theoryGrid'),
  examplesGrid: document.getElementById('examplesGrid'),
};

function init() {
  attachEvents();
  populateTheoryCards();
  populateExamples();
  hydrateInputs();
  renderTable();
  renderCharts();
  startTypingAnimation();
  applyTheme(localStorage.getItem('theme') || 'dark');
}

function attachEvents() {
  elements.universeInput.addEventListener('input', syncFromTextareas);
  elements.setAInput.addEventListener('input', syncFromTextareas);
  elements.setBInput.addEventListener('input', syncFromTextareas);
  elements.tableBody.addEventListener('input', handleTableInput);

  document.querySelectorAll('.operation-btn').forEach((btn) => {
    btn.addEventListener('click', () => runOperation(btn.dataset.op));
  });

  document.getElementById('loadSampleBtn').addEventListener('click', loadSampleData);
  document.getElementById('resetCalcBtn').addEventListener('click', resetCalculator);
  document.getElementById('copyResultBtn').addEventListener('click', copyResult);
  document.getElementById('downloadCsvBtn').addEventListener('click', downloadCsv);
  document.getElementById('printResultBtn').addEventListener('click', printResult);
  document.getElementById('pdfResultBtn').addEventListener('click', printResult);
  elements.themeToggle.addEventListener('click', toggleTheme);

  document.getElementById('barPngBtn').addEventListener('click', () => exportChartAsPng('barChart'));
  document.getElementById('radarPngBtn').addEventListener('click', () => exportChartAsPng('radarChart'));
  document.getElementById('linePngBtn').addEventListener('click', () => exportChartAsPng('lineChart'));
}

function hydrateInputs() {
  elements.universeInput.value = state.universe.join(',');
  elements.setAInput.value = state.a.join(',');
  elements.setBInput.value = state.b.join(',');
}

function syncFromTextareas() {
  const universe = parseList(elements.universeInput.value);
  const a = parseList(elements.setAInput.value);
  const b = parseList(elements.setBInput.value);

  if (!universe.length && !a.length && !b.length) {
    state.universe = [];
    state.a = [];
    state.b = [];
    renderTable();
    return;
  }

  if (universe.length && a.length && b.length) {
    state.universe = universe;
    state.a = a;
    state.b = b;
    if (state.a.length !== state.b.length || state.a.length !== state.universe.length) {
      showMessage('The universe and both sets must contain the same number of elements.', 'error');
    } else {
      clearMessage();
    }
  } else {
    state.universe = universe;
    state.a = a;
    state.b = b;
  }

  renderTable();
}

function handleTableInput(event) {
  if (event.target.tagName !== 'INPUT') return;

  const rowIndex = Number(event.target.dataset.row);
  const field = event.target.dataset.field;
  const value = event.target.value.trim();

  if (field === 'element') {
    state.universe[rowIndex] = value;
  } else if (field === 'a') {
    state.a[rowIndex] = value === '' ? '' : parseFloat(value);
  } else if (field === 'b') {
    state.b[rowIndex] = value === '' ? '' : parseFloat(value);
  }

  hydrateInputs();
  renderTable();
}

function renderTable() {
  if (!state.universe.length) {
    elements.tableBody.innerHTML = '<tr><td colspan="3">Enter data to begin.</td></tr>';
    return;
  }

  const rows = state.universe.map((element, index) => {
    const aValue = state.a[index] ?? '';
    const bValue = state.b[index] ?? '';
    return `
      <tr>
        <td><input data-row="${index}" data-field="element" value="${element}" /></td>
        <td><input data-row="${index}" data-field="a" value="${aValue}" /></td>
        <td><input data-row="${index}" data-field="b" value="${bValue}" /></td>
      </tr>
    `;
  }).join('');

  elements.tableBody.innerHTML = rows;
}

function validateInputs() {
  if (!state.universe.length || !state.a.length || !state.b.length) {
    showMessage('Enter values for the universe and both fuzzy sets before computing.', 'error');
    return false;
  }

  if (state.a.length !== state.b.length || state.a.length !== state.universe.length) {
    showMessage('The number of elements must match across the universe and both fuzzy sets.', 'error');
    return false;
  }

  for (let i = 0; i < state.a.length; i += 1) {
    const aValue = state.a[i];
    const bValue = state.b[i];
    const parsedA = Number(aValue);
    const parsedB = Number(bValue);

    if (aValue === '' || bValue === '' || !Number.isFinite(parsedA) || !Number.isFinite(parsedB)) {
      showMessage(`Membership values must be numeric at element ${state.universe[i]}.`, 'error');
      return false;
    }
    if (parsedA < 0 || parsedA > 1 || parsedB < 0 || parsedB > 1) {
      showMessage(`Membership values must be between 0 and 1 for element ${state.universe[i]}.`, 'error');
      return false;
    }
  }

  clearMessage();
  return true;
}

function showMessage(message, type = 'info') {
  elements.messageBox.textContent = message;
  elements.messageBox.className = `message ${type}`;
  showToast(message);
}

function clearMessage() {
  elements.messageBox.textContent = '';
  elements.messageBox.className = 'message';
}

function runOperation(operation) {
  if (!validateInputs()) {
    return;
  }

  showLoading();
  setTimeout(() => {
    hideLoading();
    document.querySelectorAll('.operation-btn').forEach((btn) => btn.classList.remove('active'));
    document.querySelector(`[data-op="${operation}"]`).classList.add('active');

    let formula = '';
    let steps = [];
    let resultValues = [];
    let matrix = null;

    switch (operation) {
      case 'union':
        formula = 'μ(A∪B) = max(A, B)';
        steps = buildPairSteps('Union', (a, b) => Math.max(a, b));
        resultValues = state.a.map((value, index) => round(Math.max(value, state.b[index])));
        break;
      case 'intersection':
        formula = 'μ(A∩B) = min(A, B)';
        steps = buildPairSteps('Intersection', (a, b) => Math.min(a, b));
        resultValues = state.a.map((value, index) => round(Math.min(value, state.b[index])));
        break;
      case 'complementA':
        formula = 'μ(A^c) = 1 − A';
        steps = buildSingleSteps('Complement of A', (a) => 1 - a);
        resultValues = state.a.map((value) => round(1 - value));
        break;
      case 'complementB':
        formula = 'μ(B^c) = 1 − B';
        steps = buildSingleSteps('Complement of B', (b) => 1 - b);
        resultValues = state.b.map((value) => round(1 - value));
        break;
      case 'differenceAB':
        formula = 'μ(A − B) = min(A, 1 − B)';
        steps = buildPairSteps('Difference A−B', (a, b) => Math.min(a, 1 - b));
        resultValues = state.a.map((value, index) => round(Math.min(value, 1 - state.b[index])));
        break;
      case 'differenceBA':
        formula = 'μ(B − A) = min(B, 1 − A)';
        steps = buildPairSteps('Difference B−A', (b, a) => Math.min(b, 1 - a));
        resultValues = state.b.map((value, index) => round(Math.min(value, 1 - state.a[index])));
        break;
      case 'algebraicSum':
        formula = 'μ(A ⊕ B) = A + B − AB';
        steps = buildPairSteps('Algebraic Sum', (a, b) => a + b - (a * b));
        resultValues = state.a.map((value, index) => round(value + state.b[index] - (value * state.b[index])));
        break;
      case 'algebraicProduct':
        formula = 'μ(A ⊗ B) = A × B';
        steps = buildPairSteps('Algebraic Product', (a, b) => a * b);
        resultValues = state.a.map((value, index) => round(value * state.b[index]));
        break;
      case 'boundedSum':
        formula = 'μ(A ⊕_b B) = min(1, A + B)';
        steps = buildPairSteps('Bounded Sum', (a, b) => Math.min(1, a + b));
        resultValues = state.a.map((value, index) => round(Math.min(1, value + state.b[index])));
        break;
      case 'boundedDifference':
        formula = 'μ(A ⊖ B) = max(0, A − B)';
        steps = buildPairSteps('Bounded Difference', (a, b) => Math.max(0, a - b));
        resultValues = state.a.map((value, index) => round(Math.max(0, value - state.b[index])));
        break;
      case 'cartesian':
        formula = 'Cartesian product: A × B';
        matrix = buildCartesianMatrix();
        break;
      case 'clear':
        clearAll();
        return;
      default:
        formula = 'Choose an operation.';
    }

    state.result = {
      operation,
      formula,
      steps,
      resultValues,
      matrix,
    };

    state.lastOperation = operation;
    renderResult();
    renderCharts();
    showMessage(`${operationLabel(operation)} completed.`, 'success');
  }, 450);
}

function buildPairSteps(title, compute) {
  return state.universe.map((element, index) => {
    const aValue = state.a[index];
    const bValue = state.b[index];
    const value = compute(aValue, bValue);
    return {
      title,
      element,
      a: aValue,
      b: bValue,
      value: round(value),
      expression: `${title}: ${value}`,
    };
  });
}

function buildSingleSteps(title, compute) {
  return state.universe.map((element, index) => {
    const value = compute(state.a[index]);
    return {
      title,
      element,
      a: state.a[index],
      b: undefined,
      value: round(value),
      expression: `${title}: ${value}`,
    };
  });
}

function buildCartesianMatrix() {
  const rows = state.a.map((aValue, index) => {
    const cells = state.b.map((bValue) => `${round(aValue)} × ${round(bValue)} = ${round(aValue * bValue)}`);
    return [state.universe[index], ...cells];
  });

  return rows;
}

function renderResult() {
  if (!state.result) {
    elements.formulaOutput.textContent = 'Select an operation to begin.';
    elements.stepsOutput.innerHTML = '';
    elements.resultTable.innerHTML = '';
    elements.matrixOutput.innerHTML = '';
    return;
  }

  elements.formulaOutput.textContent = `Formula: ${state.result.formula}`;

  if (state.result.matrix) {
    elements.stepsOutput.innerHTML = '';
    const matrixTable = document.createElement('table');
    matrixTable.innerHTML = `
      <thead>
        <tr><th>Element</th>${state.b.map((_, index) => `<th>${state.universe[index]}</th>`).join('')}</tr>
      </thead>
      <tbody>
        ${state.a.map((value, index) => `<tr><th>${state.universe[index]}</th>${state.b.map((bValue) => `<td>${round(value)} × ${round(bValue)} = ${round(value * bValue)}</td>`).join('')}</tr>`).join('')}
      </tbody>
    `;
    elements.matrixOutput.innerHTML = '';
    elements.matrixOutput.appendChild(matrixTable);
    elements.resultTable.innerHTML = '';
    return;
  }

  elements.matrixOutput.innerHTML = '';

  const stepsMarkup = state.result.steps.map((entry) => `
    <div class="step-card">
      <strong>Element ${entry.element}</strong>
      <div>A = ${entry.a}</div>
      ${entry.b !== undefined ? `<div>B = ${entry.b}</div>` : ''}
      <div>${entry.expression}</div>
    </div>
  `).join('');
  elements.stepsOutput.innerHTML = stepsMarkup;

  const rows = state.result.resultValues.map((value, index) => `
    <tr>
      <td>${state.universe[index]}</td>
      <td>${value}</td>
    </tr>
  `).join('');

  elements.resultTable.innerHTML = `
    <table>
      <thead>
        <tr><th>Element</th><th>Result</th></tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;
}

function renderCharts() {
  if (!state.universe.length) {
    elements.barChart.innerHTML = '<p>Enter data to see charts.</p>';
    elements.radarChart.innerHTML = '<p>Enter data to see charts.</p>';
    elements.lineChart.innerHTML = '<p>Enter data to see charts.</p>';
    return;
  }

  elements.barChart.innerHTML = '';
  elements.radarChart.innerHTML = '';
  elements.lineChart.innerHTML = '';

  elements.barChart.appendChild(createBarChart());
  elements.radarChart.appendChild(createRadarChart());
  elements.lineChart.appendChild(createLineChart());
}

function createBarChart() {
  const svg = createSvg(320, 240);
  const width = 320;
  const height = 240;
  const padding = 32;
  const maxValue = 1;
  const groups = state.universe.length;
  const groupWidth = (width - padding * 2) / groups;

  const lines = [
    { label: 'A', values: state.a },
    { label: 'B', values: state.b },
    { label: 'Result', values: state.result?.resultValues || [] },
  ];

  drawGrid(svg, width, height, padding);

  lines.forEach((series, seriesIndex) => {
    const color = ['#47dff7', '#9b7cff', '#f4b942'][seriesIndex];
    series.values.forEach((value, index) => {
      const x = padding + index * groupWidth + groupWidth / 2;
      const barHeight = ((value || 0) / maxValue) * (height - padding * 2);
      const y = height - padding - barHeight;
      const barWidth = groupWidth / 4;
      const xPos = x - barWidth / 2 + (seriesIndex - 1) * (barWidth / 1.4);
      createSvgElement(svg, 'rect', {
        x: xPos,
        y,
        width: barWidth,
        height: barHeight,
        fill: color,
        rx: 8,
        opacity: 0.88,
      });
      createSvgElement(svg, 'text', {
        x: xPos + barWidth / 2,
        y: height - 10,
        'text-anchor': 'middle',
        fill: 'currentColor',
        'font-size': '10',
      }).textContent = state.universe[index];
    });
  });

  return svg;
}

function createRadarChart() {
  const svg = createSvg(320, 320);
  const radius = 120;
  const center = 160;
  const labels = state.universe;
  const valuesA = state.a.map((value) => value || 0);
  const valuesB = state.b.map((value) => value || 0);
  const valuesResult = state.result?.resultValues || state.a.map(() => 0);

  const series = [valuesA, valuesB, valuesResult];
  const colors = ['#47dff7', '#9b7cff', '#f4b942'];

  labels.forEach((label, index) => {
    const angle = (Math.PI * 2 * index) / labels.length - Math.PI / 2;
    const x = center + Math.cos(angle) * radius;
    const y = center + Math.sin(angle) * radius;
    createSvgElement(svg, 'line', {
      x1: center,
      y1: center,
      x2: x,
      y2: y,
      stroke: 'rgba(255,255,255,0.16)',
      'stroke-width': '1',
    });
    createSvgElement(svg, 'text', {
      x,
      y,
      'text-anchor': 'middle',
      fill: 'currentColor',
      'font-size': '10',
    }).textContent = label;
  });

  series.forEach((values, seriesIndex) => {
    const points = values.map((value, index) => {
      const angle = (Math.PI * 2 * index) / labels.length - Math.PI / 2;
      const normalized = value / 1;
      const x = center + Math.cos(angle) * radius * normalized;
      const y = center + Math.sin(angle) * radius * normalized;
      return `${x},${y}`;
    });
    createSvgElement(svg, 'polygon', {
      points: points.join(' '),
      fill: colors[seriesIndex],
      opacity: 0.22,
      stroke: colors[seriesIndex],
      'stroke-width': '2',
    });
  });

  return svg;
}

function createLineChart() {
  const svg = createSvg(320, 240);
  const width = 320;
  const height = 240;
  const padding = 30;

  drawGrid(svg, width, height, padding);

  const datasets = [
    { values: state.a, color: '#47dff7' },
    { values: state.b, color: '#9b7cff' },
    { values: state.result?.resultValues || [], color: '#f4b942' },
  ];

  const maxValue = 1;
  const stepX = (width - padding * 2) / Math.max(state.universe.length - 1, 1);

  datasets.forEach((dataset) => {
    const points = dataset.values.map((value, index) => {
      const x = padding + index * stepX;
      const y = height - padding - (value / maxValue) * (height - padding * 2);
      return { x, y };
    });

    const pathData = points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ');
    createSvgElement(svg, 'path', {
      d: pathData,
      fill: 'none',
      stroke: dataset.color,
      'stroke-width': '3',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    });

    points.forEach((point) => {
      createSvgElement(svg, 'circle', {
        cx: point.x,
        cy: point.y,
        r: 4,
        fill: dataset.color,
      });
    });
  });

  return svg;
}

function createSvg(width, height) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', width);
  svg.setAttribute('height', height);
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Chart');
  return svg;
}

function createSvgElement(parent, tag, attrs) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  Object.entries(attrs).forEach(([key, value]) => element.setAttribute(key, value));
  parent.appendChild(element);
  return element;
}

function drawGrid(svg, width, height, padding) {
  for (let i = 0; i <= 4; i += 1) {
    const y = padding + ((height - padding * 2) / 4) * i;
    createSvgElement(svg, 'line', {
      x1: padding,
      y1: y,
      x2: width - padding,
      y2: y,
      stroke: 'rgba(255,255,255,0.1)',
      'stroke-width': '1',
    });
  }
}

function exportChartAsPng(chartId) {
  const node = document.getElementById(chartId).querySelector('svg');
  if (!node) {
    showMessage('No chart available to export yet.', 'error');
    return;
  }

  const serializer = new XMLSerializer();
  const source = serializer.serializeToString(node);
  const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const img = new Image();

  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = node.getAttribute('width') || 320;
    canvas.height = node.getAttribute('height') || 240;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const pngUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = pngUrl;
    link.download = `${chartId}.png`;
    link.click();
    URL.revokeObjectURL(url);
    showMessage('PNG export prepared.', 'success');
  };

  img.src = url;
}

function copyResult() {
  if (!state.result) {
    showMessage('Perform an operation first.', 'error');
    return;
  }

  const text = buildResultText();
  navigator.clipboard.writeText(text).then(() => showMessage('Result copied to clipboard.', 'success'));
}

function downloadCsv() {
  if (!state.result) {
    showMessage('Perform an operation first.', 'error');
    return;
  }

  const rows = state.universe.map((element, index) => `${element},${state.result.resultValues[index]}`);
  const csv = ['Element,Result', ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'fuzzy-set-result.csv';
  link.click();
  URL.revokeObjectURL(link.href);
  showMessage('CSV downloaded.', 'success');
}

function printResult() {
  if (!state.result) {
    showMessage('Perform an operation first.', 'error');
    return;
  }

  const content = buildResultText();
  const win = window.open('', '_blank', 'width=800,height=900');
  win.document.write(`<!DOCTYPE html><html><head><title>Fuzzy Set Result</title><style>body{font-family:Inter,Arial,sans-serif;padding:24px;line-height:1.6;} pre{white-space:pre-wrap;}</style></head><body><h1>Fuzzy Set Operation Result</h1><pre>${content}</pre></body></html>`);
  win.document.close();
  win.focus();
  win.print();
  showMessage('Print dialog opened.', 'success');
}

function resetCalculator() {
  state.universe = [...sampleUniverse];
  state.a = [...sampleA];
  state.b = [...sampleB];
  state.result = null;
  state.lastOperation = null;
  hydrateInputs();
  renderTable();
  elements.formulaOutput.textContent = 'Select an operation to begin.';
  elements.stepsOutput.innerHTML = '';
  elements.resultTable.innerHTML = '';
  elements.matrixOutput.innerHTML = '';
  document.querySelectorAll('.operation-btn').forEach((btn) => btn.classList.remove('active'));
  renderCharts();
  showMessage('Calculator reset to sample data.', 'success');
}

function clearAll() {
  state.universe = [];
  state.a = [];
  state.b = [];
  state.result = null;
  state.lastOperation = null;
  hydrateInputs();
  renderTable();
  elements.formulaOutput.textContent = 'Select an operation to begin.';
  elements.stepsOutput.innerHTML = '';
  elements.resultTable.innerHTML = '';
  elements.matrixOutput.innerHTML = '';
  document.querySelectorAll('.operation-btn').forEach((btn) => btn.classList.remove('active'));
  renderCharts();
  clearMessage();
}

function loadSampleData() {
  state.universe = [...sampleUniverse];
  state.a = [...sampleA];
  state.b = [...sampleB];
  hydrateInputs();
  renderTable();
  showMessage('Sample data loaded.', 'success');
}

function buildResultText() {
  if (!state.result) {
    return 'No result to display.';
  }

  const lines = [
    `Operation: ${operationLabel(state.result.operation)}`,
    `Formula: ${state.result.formula}`,
    '',
    'Elements:',
  ];

  state.universe.forEach((element, index) => {
    lines.push(`${element}: ${state.result.resultValues[index]}`);
  });

  return lines.join('\n');
}

function operationLabel(operation) {
  const labels = {
    union: 'Union',
    intersection: 'Intersection',
    complementA: 'Complement of A',
    complementB: 'Complement of B',
    differenceAB: 'Difference A−B',
    differenceBA: 'Difference B−A',
    algebraicSum: 'Algebraic Sum',
    algebraicProduct: 'Algebraic Product',
    boundedSum: 'Bounded Sum',
    boundedDifference: 'Bounded Difference',
    cartesian: 'Cartesian Product',
  };
  return labels[operation] || operation;
}

function round(value) {
  return Number(value.toFixed(3));
}

function parseList(text) {
  return text.split(',').map((value) => value.trim()).filter(Boolean);
}

function showLoading() {
  elements.loadingOverlay.classList.add('visible');
}

function hideLoading() {
  elements.loadingOverlay.classList.remove('visible');
}

function toggleTheme() {
  const nextTheme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  applyTheme(nextTheme);
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('theme', theme);
}

function startTypingAnimation() {
  const phrases = ['instantly', 'visually', 'accurately', 'beautifully'];
  let index = 0;
  let charIndex = 0;
  let deleting = false;

  function tick() {
    const current = phrases[index];
    if (!deleting) {
      elements.typingText.textContent = current.slice(0, charIndex + 1);
      charIndex += 1;
      if (charIndex === current.length) {
        deleting = true;
        setTimeout(tick, 1200);
        return;
      }
    } else {
      elements.typingText.textContent = current.slice(0, charIndex - 1);
      charIndex -= 1;
      if (charIndex === 0) {
        deleting = false;
        index = (index + 1) % phrases.length;
      }
    }
    setTimeout(tick, deleting ? 60 : 90);
  }

  tick();
}

function showToast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.add('show');
  clearTimeout(showToast.timeout);
  showToast.timeout = setTimeout(() => elements.toast.classList.remove('show'), 2200);
}

function populateTheoryCards() {
  const cards = [
    {
      title: 'Union',
      formula: 'μ(A∪B) = max(A, B)',
      explanation: 'The union combines the strongest membership of each element from both sets.',
      example: 'If A = 0.3 and B = 0.7, then the union gives 0.7.',
    },
    {
      title: 'Intersection',
      formula: 'μ(A∩B) = min(A, B)',
      explanation: 'The intersection keeps only the weaker membership shared by both sets.',
      example: 'If A = 0.6 and B = 0.2, then the intersection gives 0.2.',
    },
    {
      title: 'Complement',
      formula: 'μ(A^c) = 1 − A',
      explanation: 'A complement reverses each membership value around the unit interval.',
      example: 'If A = 0.4, then A^c = 0.6.',
    },
    {
      title: 'Difference',
      formula: 'μ(A−B) = min(A, 1−B)',
      explanation: 'Difference measures what belongs to A but not B, with the complement of B included.',
      example: 'If A = 0.8 and B = 0.2, then A−B = 0.8.',
    },
    {
      title: 'Algebraic Sum',
      formula: 'A + B − AB',
      explanation: 'This operation reflects a combined effect that grows as both memberships increase.',
      example: '0.4 + 0.5 − 0.2 = 0.7.',
    },
    {
      title: 'Algebraic Product',
      formula: 'A × B',
      explanation: 'The product captures overlap in a multiplicative way.',
      example: '0.3 × 0.6 = 0.18.',
    },
    {
      title: 'Bounded Sum',
      formula: 'min(1, A + B)',
      explanation: 'The bounded sum caps the result at 1, preserving a normalized interpretation.',
      example: '0.8 + 0.7 = 1.0 after bounding.',
    },
    {
      title: 'Bounded Difference',
      formula: 'max(0, A − B)',
      explanation: 'The bounded difference removes any negative result and keeps it non-negative.',
      example: '0.2 − 0.6 becomes 0.0.',
    },
  ];

  elements.theoryGrid.innerHTML = cards.map((card) => `
    <article class="glass-card theory-card">
      <h3>${card.title}</h3>
      <div class="lead">${card.formula}</div>
      <p><strong>Definition:</strong> ${card.explanation}</p>
      <p><strong>Explanation:</strong> ${card.explanation}</p>
      <p><strong>Example:</strong> ${card.example}</p>
    </article>
  `).join('');
}

function populateExamples() {
  const examples = [
    {
      title: 'Union example',
      input: 'A = [0.2, 0.4, 0.6], B = [0.5, 0.1, 0.7]',
      formula: 'max(A, B)',
      calculation: 'max(0.2, 0.5)=0.5, max(0.4, 0.1)=0.4, max(0.6, 0.7)=0.7',
      answer: '[0.5, 0.4, 0.7]',
    },
    {
      title: 'Intersection example',
      input: 'A = [0.8, 0.3, 0.5], B = [0.4, 0.6, 0.2]',
      formula: 'min(A, B)',
      calculation: 'min(0.8, 0.4)=0.4, min(0.3, 0.6)=0.3, min(0.5, 0.2)=0.2',
      answer: '[0.4, 0.3, 0.2]',
    },
    {
      title: 'Complement example',
      input: 'A = [0.1, 0.7, 0.9]',
      formula: '1 − A',
      calculation: '1 − 0.1 = 0.9, 1 − 0.7 = 0.3, 1 − 0.9 = 0.1',
      answer: '[0.9, 0.3, 0.1]',
    },
    {
      title: 'Algebraic sum example',
      input: 'A = [0.3, 0.6], B = [0.4, 0.2]',
      formula: 'A + B − AB',
      calculation: '0.3+0.4−0.12=0.58, 0.6+0.2−0.12=0.68',
      answer: '[0.58, 0.68]',
    },
    {
      title: 'Bounded difference example',
      input: 'A = [0.5, 0.2], B = [0.9, 0.1]',
      formula: 'max(0, A − B)',
      calculation: 'max(0, 0.5−0.9)=0, max(0, 0.2−0.1)=0.1',
      answer: '[0.0, 0.1]',
    },
  ];

  elements.examplesGrid.innerHTML = examples.map((example) => `
    <article class="glass-card example-card">
      <h3>${example.title}</h3>
      <p><strong>Input:</strong> ${example.input}</p>
      <p><strong>Formula:</strong> ${example.formula}</p>
      <p><strong>Calculation:</strong> ${example.calculation}</p>
      <p><strong>Final Answer:</strong> ${example.answer}</p>
    </article>
  `).join('');
}

window.addEventListener('DOMContentLoaded', init);

/**
 * Stands in for the Central Bank of Brazil. The values are the ones it gave on December 30, 2026,
 * with dates counted back from today, because the app doesn't use old rates.
 */

/** Series 195, newest first. On average, 8.05% a year. There are no values for days 29 to 31. */
const SAVINGS = [
  '0.6714', '0.6695', '0.6398', '0.6077', '0.6399', '0.6694', '0.6696', '0.6696', '0.6417', '0.6095',
  '0.6111', '0.6424', '0.6697', '0.6698', '0.6698', '0.6441', '0.6119', '0.6109', '0.6447', '0.6697',
  '0.6698', '0.6697', '0.6433', '0.6111', '0.6103', '0.6395', '0.6696', '0.6714',
];

const pad = (value) => String(value).padStart(2, '0');

function daysAgo(days) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

const answer = (body, status = 200) => ({
  ok: status === 200,
  status,
  json: async () => (typeof body === 'string' ? JSON.parse(body) : body),
});

/** The answers it gives. Each series can be replaced by another answer, or by an error. */
const answers = {
  selic: () => answer([1, 0].map((days) => ({ data: daysAgo(days), valor: '13.65' }))),
  savings: () =>
    answer(SAVINGS.map((valor, i) => ({ data: daysAgo(i + 2), dataFim: daysAgo(i - 28), valor })).reverse()),
};

function mockCentralBank(changes = {}) {
  const { selic, savings } = { ...answers, ...changes };
  global.fetch.mockReset();
  global.fetch.mockImplementation(async (url) => {
    if (url.includes('.1178/')) return selic();
    if (url.includes('.195/')) return savings();
    throw new Error(`Unexpected request: ${url}`);
  });
}

const offline = () => {
  throw new TypeError('Network request failed');
};

module.exports = { SAVINGS, answer, answers, daysAgo, mockCentralBank, offline };

/**
 * The PDF of a result (PRD §5.5), the same on every platform. It uses the fonts built into every
 * PDF reader, so the file is small and creating it needs no network.
 */

import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';

import { Colors, type ThemeColor } from '@/constants/theme';
import { evaluateComparison, evaluateOffer, isComparison } from '@/core/evaluate';
import type { Calculation } from '@/core/types';
import i18n from '@/i18n';
import { formatCurrency, formatDate } from './format';
import {
  amortizationTable,
  balanceRows,
  breakEvenText,
  comparisonHeadline,
  figureRows,
  noticesOf,
  offerHeadline,
  offerName,
  offerOptions,
  offerRows,
  planText,
  rateRow,
  taxLine,
  type Row,
  type Table,
} from './report';

const PAGE: [number, number] = [595.28, 841.89]; // A4
const MARGIN = 44;
const TOP = PAGE[1] - 72;
const BOTTOM = 64;
const WIDTH = PAGE[0] - 2 * MARGIN;
const LINE = 1.45;

function color(name: ThemeColor) {
  const hex = Colors.light[name];
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return rgb(r, g, b);
}

interface TextStyle {
  size?: number;
  bold?: boolean;
  color?: ThemeColor;
}

/** Writes from top to bottom, starting a new page when the current one is full. */
class Writer {
  private page: PDFPage;
  private y = TOP;

  private constructor(
    private readonly document: PDFDocument,
    private readonly regular: PDFFont,
    private readonly bold: PDFFont,
    private readonly supported: Set<number>,
  ) {
    this.page = document.addPage(PAGE);
  }

  static async create(title: string) {
    const document = await PDFDocument.create();
    const regular = await document.embedFont(StandardFonts.Helvetica);
    const bold = await document.embedFont(StandardFonts.HelveticaBold);
    const writer = new Writer(document, regular, bold, new Set(regular.getCharacterSet()));
    document.setTitle(writer.printable(title));
    document.setLanguage(i18n.language);
    return writer;
  }

  /** The built-in fonts have no emoji or non-Latin letters, so those are left out. */
  printable(text: string) {
    return [...text.normalize('NFC').replace(/\s/g, ' ')]
      .filter((character) => this.supported.has(character.codePointAt(0)!))
      .join('')
      .trim();
  }

  private font = (bold?: boolean) => (bold ? this.bold : this.regular);

  /** Letter by letter, because pdf-lib measures with kerning but draws without it. */
  private widthOf(text: string, size: number, bold?: boolean) {
    const font = this.font(bold);
    return [...text].reduce((width, letter) => width + font.widthOfTextAtSize(letter, size), 0);
  }

  private reserve(height: number) {
    if (this.y - height >= BOTTOM) return;
    this.page = this.document.addPage(PAGE);
    this.y = TOP;
  }

  private draw(text: string, x: number, y: number, style: TextStyle) {
    const { size = 10, bold, color: name = 'text' } = style;
    this.page.drawText(text, { x, y, size, font: this.font(bold), color: color(name) });
  }

  private rule(name: ThemeColor) {
    this.page.drawLine({
      start: { x: MARGIN, y: this.y },
      end: { x: MARGIN + WIDTH, y: this.y },
      thickness: 0.5,
      color: color(name),
    });
  }

  private wrap(text: string, size: number, bold: boolean | undefined, width: number) {
    const lines: string[] = [];
    let line = '';
    for (const word of this.printable(text).split(' ')) {
      let rest = word;
      const candidate = line ? `${line} ${word}` : word;
      if (this.widthOf(candidate, size, bold) <= width) {
        line = candidate;
        continue;
      }
      if (line) lines.push(line);
      // A single word longer than the line is broken anywhere.
      while (this.widthOf(rest, size, bold) > width) {
        let end = rest.length - 1;
        while (end > 1 && this.widthOf(rest.slice(0, end), size, bold) > width) end--;
        lines.push(rest.slice(0, end));
        rest = rest.slice(end);
      }
      line = rest;
    }
    return [...lines, line];
  }

  space(height: number) {
    this.y -= height;
  }

  text(text: string, style: TextStyle = {}) {
    const { size = 10, bold } = style;
    for (const line of this.wrap(text, size, bold, WIDTH)) {
      this.reserve(size * LINE);
      this.y -= size * LINE;
      this.draw(line, MARGIN, this.y, style);
    }
  }

  heading(text: string) {
    this.reserve(80); // keeps a heading together with what follows it
    this.space(18);
    this.text(text, { size: 12, bold: true });
    this.space(4);
  }

  /** Labels on the left, values on the right. */
  rows(rows: Row[]) {
    const size = 10;
    for (const { label, value } of rows) {
      const values = this.wrap(value, size, true, WIDTH * 0.6);
      const labels = this.wrap(label, size, false, WIDTH * 0.38);
      const height = Math.max(values.length, labels.length) * size * LINE + 6;
      this.reserve(height);
      labels.forEach((line, i) =>
        this.draw(line, MARGIN, this.y - (i + 1) * size * LINE, { size, color: 'textSecondary' }),
      );
      values.forEach((line, i) =>
        this.draw(
          line,
          MARGIN + WIDTH - this.widthOf(line, size, true),
          this.y - (i + 1) * size * LINE,
          { size, bold: true },
        ),
      );
      this.y -= height;
      this.rule('border');
    }
  }

  /** A full-width table. Its header repeats on every page. */
  table({ header, rows, redRows = [], bestRows = [] }: Table, leftColumns = 1) {
    const lines = [header, ...rows].map((row) => row.map((cell) => this.printable(cell)));
    const gap = 10;
    const natural = header.map((_, column) =>
      Math.max(...lines.map((row) => this.widthOf(row[column], 1, true))),
    );
    const total = natural.reduce((sum, width) => sum + width, 0);
    const size = Math.min(9, (WIDTH - gap * (header.length - 1)) / total);
    const extra = (WIDTH - total * size) / (header.length - 1);
    const height = size * LINE + 5;

    const line = (cells: string[], style: TextStyle) => {
      let x = MARGIN;
      this.y -= size * LINE;
      cells.forEach((cell, column) => {
        const slack = natural[column] * size - this.widthOf(cell, size, style.bold);
        this.draw(cell, column < leftColumns ? x : x + slack, this.y, { size, ...style });
        x += natural[column] * size + extra;
      });
      this.y -= 5;
    };
    const headerLine = () => {
      line(lines[0], { bold: true, color: 'textSecondary' });
      this.rule('control');
    };

    this.reserve(3 * height);
    headerLine();
    lines.slice(1).forEach((row, index) => {
      const page = this.page;
      this.reserve(height);
      if (this.page !== page) headerLine();
      if (bestRows.includes(index)) line(row, { bold: true, color: 'success' });
      else line(row, { color: redRows.includes(index) ? 'danger' : 'text' });
      this.rule('border');
    });
  }

  /** Adds the app name and the disclaimer to every page, and returns the file. */
  async finish(brand: string, footer: string): Promise<Uint8Array> {
    const pages = this.document.getPages();
    pages.forEach((page, index) => {
      this.page = page;
      this.draw(brand, MARGIN, PAGE[1] - 48, { size: 11, bold: true, color: 'primary' });
      this.y = PAGE[1] - 58;
      this.rule('primary');
      const number = `${index + 1}/${pages.length}`;
      this.draw(footer, MARGIN, 36, { size: 8, color: 'textSecondary' });
      this.draw(number, MARGIN + WIDTH - this.widthOf(number, 8), 36, {
        size: 8,
        color: 'textSecondary',
      });
    });
    return this.document.save();
  }
}

export async function buildPdf(calculation: Calculation, name?: string): Promise<Uint8Array> {
  const t = (key: string, options?: Record<string, unknown>) => i18n.t(key, options);
  const { currency, country, offers } = calculation;
  const comparison = isComparison(calculation) ? evaluateComparison(calculation) : null;
  const recommended = comparison ? comparison.ranking[0] : 0;
  const result = evaluateOffer(calculation, recommended);
  const decision = comparison?.decision ?? result.decision;

  const defaultTitle = t(comparison ? 'comparison.title' : 'results.title');
  const writer = await Writer.create(name ?? defaultTitle);
  writer.text(writer.printable(name ?? '') || defaultTitle, { size: 20, bold: true });
  writer.text(t('results.calculatedOn', { date: formatDate(calculation.calculatedOn) }), {
    color: 'textSecondary',
  });
  writer.space(12);

  const accent = decision === 'INSTALLMENTS' ? 'success' : 'danger';
  if (comparison) {
    const { title, wayToPay, subtitle } = comparisonHeadline(calculation, comparison);
    writer.text(title, { size: 15, bold: true, color: accent });
    if (wayToPay) writer.text(wayToPay, { size: 13, bold: true });
    writer.text(subtitle);
  } else {
    const { title, subtitle } = offerHeadline(result);
    writer.text(title, { size: 15, bold: true, color: accent });
    writer.text(subtitle);
  }
  for (const { text } of noticesOf(calculation, comparison ?? result)) {
    writer.space(4);
    writer.text(text, { color: 'warning' });
  }

  writer.space(8);
  writer.rows([
    ...(comparison
      ? []
      : [
          {
            label: t('results.netAdvantage'),
            value: formatCurrency(result.netAdvantage, currency),
          },
          { label: t('results.breakEven'), value: breakEvenText(result.breakEvenRate, country) },
          ...figureRows(calculation, result),
        ]),
    { label: t('results.taxApplied'), value: taxLine(calculation) },
  ]);

  if (comparison) {
    writer.heading(t('comparison.options'));
    const options = comparison.ranking.flatMap((index) =>
      offerOptions(calculation, comparison, index).map((option) => ({
        ...option,
        store: offerName(calculation, index),
      })),
    );
    writer.table(
      {
        header: [
          t('comparison.offer'),
          t('comparison.wayToPay'),
          t('comparison.totalPaid'),
          t('comparison.costToday'),
        ],
        rows: options.map(({ store, way, totalPaid, costToday }) => [store, way, totalPaid, costToday]),
        bestRows: options.flatMap((option, row) => (option.isBest ? [row] : [])),
      },
      2,
    );
    writer.space(4);
    writer.text(t('comparison.costTodayHint'), { size: 9, color: 'textSecondary' });
  }

  writer.heading(t('results.inputs'));
  if (comparison) {
    const inputs = offers.map((_, index) => offerRows(calculation, index));
    writer.table({
      header: [t('comparison.offer'), ...inputs[0].map(({ label }) => label)],
      rows: inputs.map((rows, index) => [
        offerName(calculation, index),
        ...rows.map(({ value }) => value),
      ]),
    });
    writer.space(4);
  } else {
    writer.rows(offerRows(calculation, 0));
  }
  writer.rows([rateRow(calculation)]);

  if (!comparison || decision === 'INSTALLMENTS') {
    writer.heading(t('results.amortization'));
    if (comparison) {
      const plan = planText(offers[recommended], calculation);
      writer.text(`${offerName(calculation, recommended)}, ${plan}`);
    }
    writer.text(t('results.valuesIn', { currency }), { size: 9, color: 'textSecondary' });
    writer.table(amortizationTable(calculation, result));
    writer.space(10);
    writer.rows(balanceRows(calculation, result));
  }

  return writer.finish(t('common.appName'), t('common.estimateOnly'));
}

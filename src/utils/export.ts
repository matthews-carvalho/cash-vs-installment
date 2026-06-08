import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import i18n from '@/i18n';
import type { CalcResult, CurrencyCode } from '@/core/types';
import { CURRENCIES } from './currencies';
import { formatCurrency, formatNumber, formatPercent } from './format';

interface ExportPayload {
  name?: string;
  result: CalcResult;
  currency: CurrencyCode;
  inputs: { cashPrice: number; totalInstallment: number; numberOfMonths: number; yearlyInterestRate: number };
}

/** Build a branded HTML document for the PDF export (PRD §5.5). */
export function buildResultHtml({ name, result, currency, inputs }: ExportPayload): string {
  const t = i18n.t.bind(i18n);
  const locale = CURRENCIES[currency].locale;
  const fc = (n: number) => formatCurrency(n, currency);
  const isInstallments = result.decision === 'INSTALLMENTS';
  const decisionLabel = isInstallments ? t('results.payInstallments') : t('results.payCash');
  const accent = isInstallments ? '#067647' : '#D92D20';

  const rows = result.amortization
    .map(
      (r) => `<tr${r.isNegative ? ' style="background:#FBEAE9;color:#D92D20"' : ''}>
        <td>${r.month}</td>
        <td style="text-align:right">${formatNumber(r.totalInvested, locale)}</td>
        <td style="text-align:right">${formatNumber(r.coefficient, locale, 6)}</td>
        <td style="text-align:right">${formatNumber(r.compoundInterest, locale)}</td>
        <td style="text-align:right">${formatNumber(r.payment, locale)}</td>
      </tr>`,
    )
    .join('');

  return `<!DOCTYPE html><html><head><meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <style>
    body { font-family: -apple-system, Segoe UI, Roboto, sans-serif; color: #11181C; padding: 32px; }
    .brand { font-size: 14px; letter-spacing: .5px; color: #2563EB; font-weight: 700; text-transform: uppercase; }
    h1 { font-size: 26px; margin: 4px 0 16px; }
    .badge { display: inline-block; background: ${accent}; color: #fff; border-radius: 999px; padding: 6px 14px; font-weight: 700; }
    .grid { margin: 16px 0; }
    .grid div { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid #eee; }
    .label { color: #60646C; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 12px; }
    th, td { padding: 6px 8px; border-bottom: 1px solid #eee; }
    th { text-align: left; color: #60646C; }
    h2 { font-size: 16px; margin-top: 24px; }
  </style></head><body>
    <div class="brand">${t('common.appName')}</div>
    <h1>${name ? escapeHtml(name) : t('results.title')}</h1>
    <span class="badge">${decisionLabel}</span>

    <h2>${t('about.inputsTitle')}</h2>
    <div class="grid">
      <div><span class="label">${t('input.cashPrice')}</span><span>${fc(inputs.cashPrice)}</span></div>
      <div><span class="label">${t('input.totalInstallment')}</span><span>${fc(inputs.totalInstallment)}</span></div>
      <div><span class="label">${t('input.numberOfMonths')}</span><span>${inputs.numberOfMonths}</span></div>
      <div><span class="label">${t('input.yearlyRate')}</span><span>${formatPercent(inputs.yearlyInterestRate)}</span></div>
    </div>

    <h2>${t('results.title')}</h2>
    <div class="grid">
      <div><span class="label">${t('results.netAdvantage')}</span><span style="color:${result.netAdvantage >= 0 ? '#067647' : '#D92D20'};font-weight:700">${fc(result.netAdvantage)}</span></div>
      <div><span class="label">${t('results.implicitYearly')}</span><span>${formatPercent(result.implicitYearlyInterest)}</span></div>
      <div><span class="label">${t('results.extraCost')}</span><span>${fc(result.extraCost)}</span></div>
      <div><span class="label">${t('results.monthlyInstallment')}</span><span>${fc(result.monthlyInstallment)}</span></div>
    </div>

    <h2>${t('results.amortizationTitle')}</h2>
    <table>
      <thead><tr>
        <th>${t('results.colMonth')}</th>
        <th style="text-align:right">${t('results.colInvested')}</th>
        <th style="text-align:right">${t('results.colCoefficient')}</th>
        <th style="text-align:right">${t('results.colCompound')}</th>
        <th style="text-align:right">${t('results.colPayment')}</th>
      </tr></thead>
      <tbody>${rows}</tbody>
    </table>
  </body></html>`;
}

/** Export the result as a branded PDF: a real PDF file on native, print-to-PDF on web. */
export async function exportPdf(payload: ExportPayload): Promise<void> {
  const html = buildResultHtml(payload);

  if (Platform.OS === 'web') {
    const win = window.open('', '_blank');
    if (!win) return;
    win.document.write(html);
    win.document.close();
    win.focus();
    // Allow the new document to lay out before invoking the print dialog.
    setTimeout(() => win.print(), 300);
    return;
  }

  const { uri } = await Print.printToFileAsync({ html });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
  }
}

/** Capture a view as a PNG and open the native share sheet (mobile only). */
export async function shareSummaryPng(ref: Parameters<typeof captureRef>[0]): Promise<void> {
  const uri = await captureRef(ref, { format: 'png', quality: 1 });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png' });
  }
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);
}

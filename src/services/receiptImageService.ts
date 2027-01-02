import { Building, Payment } from '../types';
import { formatCurrency, numberToArabicWords } from './financialService';

const PAYMENT_METHOD_LABEL: Record<string, string> = {
  cash: 'نقداً',
  bank_transfer: 'تحويل بنكي',
  electronic: 'دفع إلكتروني',
  other: 'أخرى',
};

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 3
): string[] {
  const words = (text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        const rest = words.slice(i).join(' ');
        current =
          ctx.measureText(rest).width <= maxWidth
            ? rest
            : `${rest.slice(0, Math.max(8, Math.floor(rest.length * 0.75)))}…`;
        break;
      }
    }
  }
  lines.push(current);
  return lines;
}

function loadSafeImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise(resolve => {
    if (!src || (!src.startsWith('data:image/') && !src.startsWith('https://') && !src.startsWith('/'))) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => resolve(null), 2500);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

export function buildReceiptWhatsAppText(payment: Payment, building: Building): string {
  const currency = building.currency || '₪';
  const methodLabel = PAYMENT_METHOD_LABEL[payment.paymentMethod] || 'نقداً';
  return [
    `*إيصال قبض مالي - ${building.name}*`,
    `رقم الإيصال: ${payment.receiptNumber}`,
    `الساكن / المستفيد: ${payment.residentName} (${payment.unitNumber})`,
    `عن فترة: ${payment.month}`,
    `المبلغ المدفوع: ${formatCurrency(payment.amount, currency)}`,
    `طريقة الدفع: ${methodLabel}`,
    `التاريخ: ${payment.paymentDate}`,
    ...(payment.notes ? [`ملاحظات: ${payment.notes}`] : []),
    '',
    'نشكركم على التزامكم بتسديد اشتراك الصندوق في موعده.',
    'صندوقي - منصة إدارة العمارات وصناديق المباني',
  ].join('\n');
}

export function buildReceiptWhatsAppLink(payment: Payment, building: Building): string {
  const text = buildReceiptWhatsAppText(payment, building);
  return `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
}

export function getReceiptFilename(payment: Payment): string {
  const safeNum = (payment.receiptNumber || payment.id || 'sandoqi')
    .replace(/[^a-zA-Z0-9_-]/g, '-');
  return `receipt-${safeNum}.png`;
}

export async function renderReceiptPngBlob(
  payment: Payment,
  building: Building,
  includeLogo: boolean
): Promise<Blob> {
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // ignore font loading failures
    }
  }

  const width = 1080;
  const hasNotes = Boolean(payment.notes && payment.notes.trim());
  const height = hasNotes ? 1320 : 1200;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is not available');
  }

  const fontFamily = '"Cairo", "IBM Plex Sans Arabic", "Segoe UI", Tahoma, sans-serif';
  const currency = building.currency || '₪';
  const currencyWord =
    currency === '₪' ? 'شيكل' : currency === '$' ? 'دولار' : currency === 'د.أ' ? 'دينار' : 'ريال';
  const amountWords = numberToArabicWords(payment.amount, currencyWord);
  const methodLabel = PAYMENT_METHOD_LABEL[payment.paymentMethod] || 'نقداً';

  // Background snow frame
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative ambient glows
  const gradTop = ctx.createRadialGradient(width * 0.85, 120, 40, width * 0.85, 120, 460);
  gradTop.addColorStop(0, 'rgba(37, 99, 235, 0.12)');
  gradTop.addColorStop(1, 'rgba(37, 99, 235, 0)');
  ctx.fillStyle = gradTop;
  ctx.fillRect(0, 0, width, 560);

  // Card Container
  const pad = 52;
  const cardX = pad;
  const cardY = pad;
  const cardW = width - pad * 2;
  const cardH = height - pad * 2;

  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.08)';
  ctx.shadowBlur = 36;
  ctx.shadowOffsetY = 14;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 34);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 34);
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Clip top gradient banner inside rounded card
  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, 200, 34);
  ctx.clip();
  const bannerGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + 200);
  bannerGrad.addColorStop(0, '#0D9488');
  bannerGrad.addColorStop(1, '#2563EB');
  ctx.fillStyle = bannerGrad;
  ctx.fillRect(cardX, cardY, cardW, 200);
  // Square off bottom corners of header
  ctx.fillRect(cardX, cardY + 140, cardW, 60);
  ctx.restore();

  // Header contents (RTL: building info on right, receipt # on left)
  const innerX = cardX + 56;
  const innerW = cardW - 112;
  let rightTextX = cardX + cardW - 56;

  if (includeLogo && building.logo) {
    const logoImg = await loadSafeImage(building.logo);
    if (logoImg) {
      const logoSize = 96;
      const logoX = rightTextX - logoSize;
      const logoY = cardY + 52;
      drawRoundedRect(ctx, logoX, logoY, logoSize, logoSize, 20);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.save();
      drawRoundedRect(ctx, logoX + 6, logoY + 6, logoSize - 12, logoSize - 12, 14);
      ctx.clip();
      ctx.drawImage(logoImg, logoX + 6, logoY + 6, logoSize - 12, logoSize - 12);
      ctx.restore();
      rightTextX = logoX - 24;
    }
  }

  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.font = `700 22px ${fontFamily}`;
  ctx.fillText('سند قبض مالي معتمد', rightTextX, cardY + 76);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 38px ${fontFamily}`;
  const bNameLines = wrapText(ctx, building.name, innerW * 0.56, 1);
  ctx.fillText(bNameLines[0] || building.name, rightTextX, cardY + 128);

  if (building.address) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
    ctx.font = `600 20px ${fontFamily}`;
    const addrLine = wrapText(ctx, building.address, innerW * 0.56, 1);
    ctx.fillText(addrLine[0] || '', rightTextX, cardY + 164);
  }

  // Left receipt number pill inside banner
  const pillW = 240;
  const pillH = 98;
  const pillX = innerX;
  const pillY = cardY + 52;
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 20);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.font = `600 18px ${fontFamily}`;
  ctx.fillText('رقم الإيصال', pillX + pillW / 2, pillY + 34);

  ctx.direction = 'ltr';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 28px ${fontFamily}`;
  ctx.fillText(payment.receiptNumber || '—', pillX + pillW / 2, pillY + 72);
  ctx.direction = 'rtl';

  // Status bar strip under banner
  let cursorY = cardY + 242;
  ctx.textAlign = 'right';
  ctx.fillStyle = '#64748B';
  ctx.font = `600 22px ${fontFamily}`;
  const labelWidth = ctx.measureText('تاريخ الدفع: ').width;
  ctx.fillText('تاريخ الدفع:', cardX + cardW - 56, cursorY);
  ctx.direction = 'ltr';
  ctx.textAlign = 'right';
  ctx.fillText(payment.paymentDate, cardX + cardW - 56 - labelWidth, cursorY);
  ctx.direction = 'rtl';

  const statusBadgeW = 190;
  const statusBadgeH = 44;
  drawRoundedRect(ctx, innerX, cursorY - 32, statusBadgeW, statusBadgeH, 22);
  ctx.fillStyle = '#DCFCE7';
  ctx.fill();
  ctx.fillStyle = '#166534';
  ctx.font = `800 20px ${fontFamily}`;
  ctx.textAlign = 'center';
  ctx.fillText('✓ مدفوع ومعتمد', innerX + statusBadgeW / 2, cursorY - 3);

  // Amount Highlight Card
  cursorY += 46;
  const amountBoxH = 196;
  drawRoundedRect(ctx, innerX, cursorY, innerW, amountBoxH, 24);
  ctx.fillStyle = '#EFF6FF';
  ctx.fill();
  ctx.strokeStyle = '#BFDBFE';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'right';
  ctx.fillStyle = '#1D4ED8';
  ctx.font = `700 22px ${fontFamily}`;
  ctx.fillText('المبلغ المستلم', innerX + innerW - 36, cursorY + 54);

  ctx.fillStyle = '#0F172A';
  ctx.font = `800 66px ${fontFamily}`;
  ctx.fillText(formatCurrency(payment.amount, currency), innerX + innerW - 36, cursorY + 126);

  ctx.fillStyle = '#475569';
  ctx.font = `600 21px ${fontFamily}`;
  const formattedWords = amountWords.startsWith('فقط') ? amountWords : `فقط ${amountWords}`;
  const wordsLines = wrapText(ctx, formattedWords, innerW - 72, 1);
  ctx.fillText(wordsLines[0] || '', innerX + innerW - 36, cursorY + 166);

  // 2x2 Details Grid
  cursorY += amountBoxH + 38;
  const gap = 24;
  const boxW = (innerW - gap) / 2;
  const boxH = 128;

  const details: Array<{ label: string; value: string }> = [
    { label: 'المستفيد / الساكن', value: payment.residentName || '—' },
    { label: 'الوحدة / الشقة', value: payment.unitNumber || '—' },
    { label: 'عن شهر / فترة', value: payment.month || '—' },
    { label: 'طريقة الدفع', value: methodLabel },
  ];

  details.forEach((item, idx) => {
    const row = Math.floor(idx / 2);
    const col = idx % 2; // 0 = right, 1 = left (RTL)
    const x = col === 0 ? innerX + boxW + gap : innerX;
    const y = cursorY + row * (boxH + gap);

    drawRoundedRect(ctx, x, y, boxW, boxH, 20);
    ctx.fillStyle = '#F8FAFC';
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'right';
    ctx.fillStyle = '#64748B';
    ctx.font = `600 20px ${fontFamily}`;
    ctx.fillText(item.label, x + boxW - 28, y + 46);

    ctx.fillStyle = '#0F172A';
    ctx.font = `800 27px ${fontFamily}`;
    const valLines = wrapText(ctx, item.value, boxW - 56, 1);
    ctx.fillText(valLines[0] || '—', x + boxW - 28, y + 92);
  });

  cursorY += boxH * 2 + gap;

  // Optional Notes
  if (hasNotes && payment.notes) {
    cursorY += 28;
    const noteBoxH = 104;
    drawRoundedRect(ctx, innerX, cursorY, innerW, noteBoxH, 20);
    ctx.fillStyle = '#F8FAFC';
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'right';
    ctx.fillStyle = '#64748B';
    ctx.font = `700 19px ${fontFamily}`;
    ctx.fillText('ملاحظات:', innerX + innerW - 28, cursorY + 38);

    ctx.fillStyle = '#334155';
    ctx.font = `600 22px ${fontFamily}`;
    const noteLines = wrapText(ctx, payment.notes, innerW - 56, 2);
    noteLines.forEach((line, i) => {
      ctx.fillText(line, innerX + innerW - 28, cursorY + 72 + i * 28);
    });
    cursorY += noteBoxH;
  }

  // Divider before signature & stamp
  cursorY += 46;
  ctx.beginPath();
  ctx.moveTo(innerX, cursorY);
  ctx.lineTo(innerX + innerW, cursorY);
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Signature block (right)
  const sigY = cursorY + 52;
  ctx.textAlign = 'right';
  ctx.fillStyle = '#64748B';
  ctx.font = `600 21px ${fontFamily}`;
  ctx.fillText('توقيع المستلم / أمين الصندوق', innerX + innerW, sigY);

  ctx.fillStyle = '#0F172A';
  ctx.font = `800 26px ${fontFamily}`;
  ctx.fillText('إدارة الصندوق', innerX + innerW, sigY + 62);

  if (building.contactPhone) {
    ctx.fillStyle = '#64748B';
    ctx.font = `600 19px ${fontFamily}`;
    ctx.direction = 'ltr';
    ctx.textAlign = 'right';
    ctx.fillText(building.contactPhone, innerX + innerW, sigY + 96);
    ctx.direction = 'rtl';
  }

  // Rotated Approved Stamp (left)
  ctx.save();
  const stampX = innerX + 92;
  const stampY = sigY + 46;
  ctx.translate(stampX, stampY);
  ctx.rotate((-12 * Math.PI) / 180);

  ctx.beginPath();
  ctx.arc(0, 0, 74, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(13, 148, 136, 0.72)';
  ctx.lineWidth = 5;
  ctx.setLineDash([12, 8]);
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(0, 0, 58, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(13, 148, 136, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#0D9488';
  ctx.font = `800 24px ${fontFamily}`;
  ctx.fillText('معتمد', 0, -4);
  ctx.font = `700 18px ${fontFamily}`;
  ctx.fillText('ومسدّد', 0, 22);
  ctx.restore();

  // Footer
  const footerY = cardY + cardH - 44;
  ctx.beginPath();
  ctx.moveTo(innerX, footerY - 38);
  ctx.lineTo(innerX + innerW, footerY - 38);
  ctx.strokeStyle = '#F1F5F9';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#94A3B8';
  ctx.font = `600 19px ${fontFamily}`;
  ctx.fillText('تم إصدار هذا الإيصال إلكترونياً عبر منصة صندوقي لإدارة العمارات وصناديق المباني', width / 2, footerY);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error('Failed to generate PNG receipt blob'));
      }
    }, 'image/png');
  });
}

export async function downloadReceiptPng(
  payment: Payment,
  building: Building,
  includeLogo: boolean
): Promise<void> {
  const blob = await renderReceiptPngBlob(payment, building, includeLogo);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = getReceiptFilename(payment);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function shareReceiptPng(
  payment: Payment,
  building: Building,
  includeLogo: boolean
): Promise<'shared' | 'downloaded'> {
  const blob = await renderReceiptPngBlob(payment, building, includeLogo);
  const filename = getReceiptFilename(payment);
  const file = new File([blob], filename, { type: 'image/png' });
  const text = buildReceiptWhatsAppText(payment, building);

  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        title: `إيصال ${payment.receiptNumber}`,
        text,
        files: [file],
      });
      return 'shared';
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return 'shared';
      }
    }
  }

  // Fallback for desktop browsers that don't support file sharing
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return 'downloaded';
}

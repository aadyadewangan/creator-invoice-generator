import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { amountInWords, formatDate, formatINR } from './format';

const DARK = [30, 41, 59];
const MUTED = [100, 116, 139];
const PANEL = [248, 250, 252];
const BORDER = [226, 232, 240];
const M = 15; // page margin (mm)

const imgFormat = (mimeType) => (mimeType === 'image/png' ? 'PNG' : 'JPEG');

/** Fit an image of (w, h) px inside a (maxW, maxH) mm box, keeping aspect ratio. */
const fit = (w, h, maxW, maxH) => {
  const s = Math.min(maxW / w, maxH / h);
  return { w: w * s, h: h * s };
};

function drawParty(doc, x, y, width, label, title, lines) {
  const pad = 4;
  const innerW = width - pad * 2;
  doc.setFontSize(9.5);
  const wrapped = lines.flatMap((l) => doc.splitTextToSize(l, innerW));
  doc.setFontSize(11);
  const titleLines = doc.splitTextToSize(title, innerW);
  const height = pad + 4 + titleLines.length * 5 + wrapped.length * 4.6 + pad;

  doc.setFillColor(...PANEL);
  doc.setDrawColor(...BORDER);
  doc.roundedRect(x, y, width, height, 2, 2, 'FD');

  let cy = y + pad + 3;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...MUTED);
  doc.text(label, x + pad, cy);
  cy += 5.5;
  doc.setFontSize(11);
  doc.setTextColor(...DARK);
  doc.text(titleLines, x + pad, cy);
  cy += titleLines.length * 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  doc.text(wrapped, x + pad, cy);
  return height;
}

function addAttachmentPage(doc, title, subtitle, image) {
  doc.addPage();
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...DARK);
  doc.text(title, M, 20);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  doc.text(subtitle, M, 26);
  const { w, h } = fit(image.width, image.height, W - 2 * M, H - 50);
  doc.addImage(image.dataUrl, imgFormat(image.mimeType), M, 34, w, h);
}

/** PAN card and cheque on one page, so finance can check they're in the same name. */
function addKycPage(doc, form, panCard, cheque) {
  const docs = [
    ['PAN Card', form.pan ? `PAN: ${form.pan}` : '', panCard],
    [
      'Cancelled Cheque / Passbook',
      [form.bankname && `Account holder: ${form.bankname}`, form.accountNumber && `A/c ${form.accountNumber}`].filter(Boolean).join('  |  '),
      cheque,
    ],
  ].filter(([, , img]) => img);
  if (!docs.length) return;
  doc.addPage();
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...DARK);
  doc.text('KYC Documents', M, 20);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  doc.text(`${form.name}: the PAN card and bank account must be in the same name.`, M, 26);

  const slotH = (H - 34 - 16) / docs.length;
  docs.forEach(([title, sub, img], i) => {
    const top = 34 + i * slotH;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...DARK);
    doc.text(title, M, top + 4);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...MUTED);
    doc.text(sub, W - M, top + 4, { align: 'right' });
    const { w, h } = fit(img.width, img.height, W - 2 * M, slotH - 16);
    doc.addImage(img.dataUrl, imgFormat(img.mimeType), M, top + 8, w, h);
  });
}

export function buildInvoicePdf({ form, company, tax, invoiceNumber, invoiceDate, signature, panCard, cheque, gstCertificate }) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();

  // ── Header band ──
  doc.setFillColor(...DARK);
  doc.rect(0, 0, W, 30, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text('TAX INVOICE', M, 19);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  const meta = [
    ['Invoice No.', invoiceNumber],
    ['Invoice Date', formatDate(invoiceDate)],
    ['Place of Supply', company.state],
  ];
  meta.forEach(([k, v], i) => {
    const yy = 11 + i * 5.5;
    doc.setTextColor(203, 213, 225);
    doc.text(`${k}:`, W - M - 42, yy, { align: 'right' });
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.text(v, W - M, yy, { align: 'right' });
    doc.setFont('helvetica', 'normal');
  });

  // ── Parties ──
  let y = 38;
  const colW = (W - 2 * M - 8) / 2;
  const fromLines = [
    form.addressLine,
    `${form.city}, ${form.state} - ${form.pincode}`,
    ...(form.pan ? [`PAN: ${form.pan}`] : []),
    form.gstRegistered ? `GSTIN: ${form.gstin}` : 'GSTIN: Not registered',
  ];
  const toLines = [...company.addressLines, `GSTIN: ${company.gst}`, `PAN: ${company.pan}`];
  const h1 = drawParty(doc, M, y, colW, 'BILLED BY (SERVICE PROVIDER)', form.name, fromLines);
  const h2 = drawParty(doc, M + colW + 8, y, colW, 'BILLED TO', company.name, toLines);
  y += Math.max(h1, h2) + 8;

  // ── Subject ──
  if (form.subject) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...DARK);
    doc.text('Subject:', M, y);
    doc.setFont('helvetica', 'normal');
    const subj = doc.splitTextToSize(form.subject, W - 2 * M - 18);
    doc.text(subj, M + 16, y);
    y += subj.length * 4.6 + 4;
  }

  // ── Line items ──
  autoTable(doc, {
    startY: y,
    margin: { left: M, right: M },
    head: [['#', 'Description of Service', 'Qty', 'Rate (Rs.)', 'Amount (Rs.)']],
    body: form.items.map((it, i) => [
      String(i + 1),
      `${it.service} - ${form.product}${it.details ? `\n${it.details}` : ''}`,
      String(it.qty),
      formatINR(it.rate),
      formatINR(Number(it.qty) * Number(it.rate)),
    ]),
    theme: 'grid',
    styles: { fontSize: 9.5, cellPadding: 3, lineColor: BORDER, lineWidth: 0.2, textColor: DARK },
    headStyles: { fillColor: DARK, textColor: 255, fontStyle: 'bold' },
    columnStyles: {
      0: { halign: 'center', cellWidth: 12 },
      2: { halign: 'center', cellWidth: 16 },
      3: { halign: 'right', cellWidth: 32 },
      4: { halign: 'right', cellWidth: 34 },
    },
  });

  // ── Totals (right) + amount in words (left) ──
  const totalsW = 82;
  const totalsTop = doc.lastAutoTable.finalY + 6;
  const rows = [['Taxable Value', formatINR(tax.taxable)]];
  if (tax.gstApplied && tax.intraState) {
    rows.push(['CGST @ 9%', formatINR(tax.cgst)], ['SGST @ 9%', formatINR(tax.sgst)]);
  } else if (tax.gstApplied) {
    rows.push(['IGST @ 18%', formatINR(tax.igst)]);
  }
  rows.push(['Total Amount Payable', `Rs. ${formatINR(tax.total)}`]);
  autoTable(doc, {
    startY: totalsTop,
    margin: { left: W - M - totalsW, right: M },
    tableWidth: totalsW,
    body: rows,
    theme: 'plain',
    styles: { fontSize: 9.5, cellPadding: 2.2, textColor: DARK },
    columnStyles: { 1: { halign: 'right' } },
    didParseCell: (data) => {
      if (data.row.index === rows.length - 1) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [226, 232, 240];
        data.cell.styles.fontSize = 10.5;
      }
    },
  });
  const totalsBottom = doc.lastAutoTable.finalY;

  const wordsW = W - 2 * M - totalsW - 8;
  let wy = totalsTop + 4;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...MUTED);
  doc.text('AMOUNT IN WORDS', M, wy);
  wy += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...DARK);
  const words = doc.splitTextToSize(amountInWords(tax.total), wordsW);
  doc.text(words, M, wy);
  wy += words.length * 4.6 + 2;
  if (!tax.gstApplied) {
    doc.setFontSize(8.5);
    doc.setTextColor(...MUTED);
    const note = doc.splitTextToSize('GST not charged: service provider is not registered under GST.', wordsW);
    doc.text(note, M, wy + 2);
    wy += note.length * 4 + 2;
  }

  // ── Bank details (left) ──
  const bankW = 108;
  // Existing creators may leave bank details out (finance already has them).
  const bankRows = [
    ['Account Holder', form.bankname],
    ['Bank', form.bank],
    ['Branch', form.branch],
    ['Account No.', form.accountNumber],
    ['IFSC', form.ifsc],
  ].filter(([, v]) => v && v.trim());
  const bankH = bankRows.length ? 12 + bankRows.length * 5.5 : 20;

  // Place the bank + signatory block in the free space below the totals: half the
  // spare room goes above it, so short invoices don't end in a big empty gap.
  y = Math.max(totalsBottom, wy) + 10;
  const lowestY = H - 28 - bankH; // keeps clear of the footer line
  if (y > lowestY) {
    doc.addPage();
    y = 20;
  } else {
    y += (lowestY - y) / 2;
  }
  doc.setFillColor(...PANEL);
  doc.setDrawColor(...BORDER);
  doc.roundedRect(M, y, bankW, bankH, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...MUTED);
  doc.text('BANK DETAILS FOR PAYMENT', M + 4, y + 6);
  doc.setFontSize(9.5);
  if (!bankRows.length) {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...DARK);
    doc.text(doc.splitTextToSize('As per the bank details already on file with the brand.', bankW - 8), M + 4, y + 14);
  }
  bankRows.forEach(([k, v], i) => {
    const ry = y + 12.5 + i * 5.5;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...MUTED);
    doc.text(k, M + 4, ry);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...DARK);
    doc.text(doc.splitTextToSize(v, bankW - 38)[0], M + 34, ry);
  });

  // ── Signatory (right) ──
  const sigX = M + bankW + 8;
  const sigW = W - M - sigX;
  const cx = sigX + sigW / 2;
  if (signature) {
    // Boxed panel, same height as the bank box, with the signature on the line.
    const lineY = y + bankH - 11;
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...BORDER);
    doc.roundedRect(sigX, y, sigW, bankH, 2, 2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(doc.splitTextToSize(`FOR ${form.name.toUpperCase()}`, sigW - 8)[0], sigX + 4, y + 6);
    const { w, h } = fit(signature.width, signature.height, sigW - 12, lineY - (y + 9) - 1);
    doc.addImage(signature.dataUrl, imgFormat(signature.mimeType), cx - w / 2, lineY - h - 0.5, w, h);
    doc.setDrawColor(...MUTED);
    doc.setLineWidth(0.3);
    doc.line(sigX + 6, lineY, sigX + sigW - 6, lineY);
    doc.setLineWidth(0.2);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...DARK);
    doc.text('Authorised Signatory', cx, lineY + 4.5, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    if (form.pan) doc.text(`PAN: ${form.pan}`, cx, lineY + 8.5, { align: 'center' });
  } else {
    // No signature uploaded: just the name and PAN, level with the middle of the bank box.
    const midY = y + bankH / 2;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...DARK);
    doc.text(doc.splitTextToSize(form.name, sigW - 4)[0], cx, midY, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    if (form.pan) doc.text(`PAN: ${form.pan}`, cx, midY + 5, { align: 'center' });
  }

  // ── Footer ──
  doc.setDrawColor(...BORDER);
  doc.line(M, H - 16, W - M, H - 16);
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text('This is a computer-generated invoice.', W / 2, H - 11, { align: 'center' });

  // ── Attachments ──
  addKycPage(doc, form, panCard, cheque);
  if (gstCertificate?.isImage) {
    addAttachmentPage(doc, 'GST Registration Certificate', `GSTIN: ${form.gstin}`, gstCertificate);
  }

  return doc;
}

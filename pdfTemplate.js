export const buildQuoteHtml = (quote, config, formatMoney, formatDate) => {
  const accent = config.accentColor || '#1D4ED8';
  const rowsHtml = quote.items
    .map(
      (it, idx) => `
      <tr style="background:${idx % 2 === 1 ? '#F9FAFB' : '#FFFFFF'}">
        <td style="padding:10px;border-bottom:1px solid #E5E7EB;">${it.desc}</td>
        <td style="padding:10px;border-bottom:1px solid #E5E7EB;text-align:center;">${it.qty}</td>
        <td style="padding:10px;border-bottom:1px solid #E5E7EB;text-align:right;">$${formatMoney(it.unitPrice)}</td>
        <td style="padding:10px;border-bottom:1px solid #E5E7EB;text-align:right;font-weight:bold;">$${formatMoney(it.qty * it.unitPrice)}</td>
      </tr>`
    )
    .join('');

  return `<!DOCTYPE html>
  <html>
    <head>
      <meta charset="utf-8" />
      <style>
        body { font-family: Helvetica, Arial, sans-serif; color: #111827; margin: 0; padding: 28px; }
        .header { background: ${accent}; color: #FFFFFF; padding: 22px; border-radius: 10px; display: flex; justify-content: space-between; align-items: center; }
        .biz { font-size: 22px; font-weight: 800; margin: 0; }
        .sub { font-size: 12px; opacity: 0.9; margin-top: 4px; }
        .quote-num { text-align: right; }
        .quote-num h2 { margin: 0; font-size: 16px; letter-spacing: 1px; }
        .box { background: #F3F4F6; padding: 14px; border-radius: 8px; margin: 18px 0; font-size: 13px; line-height: 1.6; }
        table { width: 100%; border-collapse: collapse; font-size: 13px; margin-top: 10px; }
        th { background: #111827; color: #FFFFFF; padding: 10px; text-align: left; }
        .totals { margin-top: 18px; width: 280px; margin-left: auto; font-size: 14px; }
        .totals div { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid #E5E7EB; }
        .grand { font-size: 18px; font-weight: 800; color: ${accent}; border-bottom: 2px solid ${accent} !important; }
        .notes { margin-top: 22px; padding: 12px; border-left: 4px solid ${accent}; background: #F9FAFB; font-size: 12px; }
        .footer { margin-top: 34px; text-align: center; font-size: 11px; color: #6B7280; border-top: 1px solid #E5E7EB; padding-top: 12px; }
      </style>
    </head>
    <body>
      <div class="header">
        <div>
          <p class="biz">${config.businessName}</p>
          <p class="sub">${config.category}${config.phone ? ` • Tel: ${config.phone}` : ''}</p>
          ${config.address ? `<p class="sub">${config.address}</p>` : ''}
        </div>
        <div class="quote-num">
          <h2>PRESUPUESTO</h2>
          <p class="sub">N° ${quote.number}</p>
          <p class="sub">Fecha: ${formatDate(quote.createdAt)}</p>
        </div>
      </div>

      <div class="box">
        <strong>Cliente:</strong> ${quote.clientName}<br/>
        ${quote.clientPhone ? `<strong>Teléfono / WhatsApp:</strong> ${quote.clientPhone}<br/>` : ''}
        <strong>Validez de la oferta:</strong> Hasta el ${formatDate(quote.expiresAt)} (${quote.validDays} días)
      </div>

      <table>
        <thead>
          <tr>
            <th>Descripción / Trabajo</th>
            <th style="text-align:center;">Cant.</th>
            <th style="text-align:right;">Unitario</th>
            <th style="text-align:right;">Subtotal</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>

      <div class="totals">
        <div><span>Subtotal:</span><span>$${formatMoney(quote.subtotal)}</span></div>
        ${quote.discount > 0 ? `<div><span>Descuento:</span><span>-$${formatMoney(quote.discount)}</span></div>` : ''}
        <div class="grand"><span>TOTAL:</span><span>$${formatMoney(quote.total)}</span></div>
        ${quote.depositPercent > 0 ? `<div><span>Seña (${quote.depositPercent}%):</span><span>$${formatMoney(quote.depositAmount)}</span></div>` : ''}
        ${quote.depositPercent > 0 ? `<div><span>Saldo contra entrega:</span><span>$${formatMoney(quote.total - quote.depositAmount)}</span></div>` : ''}
      </div>

      ${quote.notes ? `<div class="notes"><strong>Condiciones y observaciones:</strong><br/>${quote.notes}</div>` : ''}

      <div class="footer">
        Presupuesto generado con ${config.businessName} • Documento no válido como factura fiscal
      </div>
    </body>
  </html>`;
};

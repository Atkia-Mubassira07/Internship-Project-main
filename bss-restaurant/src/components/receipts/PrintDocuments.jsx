import { formatBDT, formatDhakaDateTime, formatDhakaDate, printHtmlDocument } from '../../utils/formatters';

export function printOrderReceipt(order, settings = {}) {
  const restaurantName = settings?.restaurantName || 'BSS Restaurant';
  const address = settings?.address || 'Dhaka, Bangladesh';
  const phone = settings?.phone || '';
  const binNumber = settings?.binNumber ? `BIN: ${settings.binNumber}` : '';

  const rowsHtml = (order.items || [])
    .map(
      (item) => `
      <tr>
        <td>
          <strong>${item.name}</strong>
          ${item.variantName ? `<div class="muted">${item.variantName}</div>` : ''}
          ${item.addOns?.length ? `<div class="muted">+ ${item.addOns.map((a) => a.name).join(', ')}</div>` : ''}
          ${item.specialInstructions ? `<div class="muted">Note: ${item.specialInstructions}</div>` : ''}
        </td>
        <td class="right">${item.qty}</td>
        <td class="right">${formatBDT(item.discountedUnitPrice)}</td>
        <td class="right">${formatBDT(item.lineTotal)}</td>
      </tr>`
    )
    .join('');

  printHtmlDocument(
    `Receipt - ${order.orderNumber}`,
    `
    <div class="header">
      <div>
        <h2>${restaurantName}</h2>
        <div class="muted">${address}${phone ? ` | Tel: ${phone}` : ''}</div>
        ${binNumber ? `<div class="muted">${binNumber}</div>` : ''}
      </div>
      <div class="right">
        <h3>RECEIPT</h3>
        <div class="muted">${order.orderNumber}</div>
        <div class="muted">${formatDhakaDateTime(order.createdAt)}</div>
      </div>
    </div>
    <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:10px;">
      <div><strong>Customer:</strong> ${order.customerName || 'Walk-in Guest'} ${order.customerPhone ? `(${order.customerPhone})` : ''}</div>
      <div><strong>Type:</strong> ${order.orderType} ${order.tableName ? `| ${order.tableName}` : ''}</div>
    </div>
    <table>
      <thead>
        <tr><th>Item</th><th class="right">Qty</th><th class="right">Rate</th><th class="right">Total</th></tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
    <div class="totals">
      <div><span>Subtotal</span><span>${formatBDT(order.subtotal)}</span></div>
      ${order.discountAmount > 0 ? `<div><span>Discount</span><span>-${formatBDT(order.discountAmount)}</span></div>` : ''}
      ${order.vatAmount > 0 ? `<div><span>VAT (${order.vatRate || 0}%${settings?.vatInclusive ? ' incl.' : ''})</span><span>${formatBDT(order.vatAmount)}</span></div>` : ''}
      ${order.serviceChargeAmount > 0 ? `<div><span>Service Charge</span><span>${formatBDT(order.serviceChargeAmount)}</span></div>` : ''}
      <div class="grand"><span>Total</span><span>${formatBDT(order.totalAmount)}</span></div>
      <div><span>Paid</span><span>${formatBDT(order.paidAmount)}</span></div>
      ${order.dueAmount > 0 ? `<div><span>Due</span><span>${formatBDT(order.dueAmount)}</span></div>` : ''}
      ${order.refundedAmount > 0 ? `<div><span>Refunded</span><span>${formatBDT(order.refundedAmount)}</span></div>` : ''}
    </div>
    <div class="footer">
      Thank you for dining with ${restaurantName}! | Currency: BDT | Timezone: Asia/Dhaka
    </div>
    `
  );
}

export function printPayslip(payroll, settings = {}) {
  const emp = payroll.employeeId || {};
  const restaurantName = settings?.restaurantName || 'BSS Restaurant';
  const totalDeductions =
    (payroll.deductions || 0) +
    (payroll.advanceRecovery || 0) +
    (payroll.loanRecovery || 0) +
    (payroll.otherRecoveries || 0);

  printHtmlDocument(
    `Payslip - ${payroll.payrollNumber}`,
    `
    <div class="header">
      <div>
        <h2>${restaurantName}</h2>
        <div class="muted">${settings?.address || 'Dhaka, Bangladesh'}</div>
      </div>
      <div class="right">
        <h3>SALARY PAYSLIP</h3>
        <div class="muted">${payroll.payrollNumber} | Period: ${payroll.periodMonth}</div>
      </div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:13px;margin-bottom:14px;">
      <div><strong>Employee:</strong> ${emp.name || '—'} (${emp.employeeCode || '—'})</div>
      <div><strong>Department:</strong> ${emp.department || '—'} / ${emp.position || '—'}</div>
      <div><strong>Worked Days / Hrs:</strong> ${payroll.workedDays} days / ${payroll.workedHours} hrs</div>
      <div><strong>Overtime Hrs:</strong> ${payroll.overtimeHours} hrs | <strong>Payment Status:</strong> ${payroll.paymentStatus}</div>
    </div>
    <table>
      <thead><tr><th>Earnings</th><th class="right">Amount (BDT)</th><th>Deductions & Recoveries</th><th class="right">Amount (BDT)</th></tr></thead>
      <tbody>
        <tr><td>Basic Salary (${payroll.payType})</td><td class="right">${formatBDT(payroll.basicSalary)}</td><td>Deductions & Tax</td><td class="right">${formatBDT(payroll.deductions)}</td></tr>
        <tr><td>Allowances</td><td class="right">${formatBDT(payroll.allowances)}</td><td>Advance Recovery</td><td class="right">${formatBDT(payroll.advanceRecovery)}</td></tr>
        <tr><td>Bonuses</td><td class="right">${formatBDT(payroll.bonuses)}</td><td>Loan Recovery</td><td class="right">${formatBDT(payroll.loanRecovery)}</td></tr>
        <tr><td>Overtime Pay</td><td class="right">${formatBDT(payroll.overtimePay)}</td><td>Other Recoveries</td><td class="right">${formatBDT(payroll.otherRecoveries)}</td></tr>
      </tbody>
    </table>
    <div class="totals">
      <div><span>Total Deductions</span><span>-${formatBDT(totalDeductions)}</span></div>
      <div class="grand"><span>Net Payable Salary</span><span>${formatBDT(payroll.netSalary)}</span></div>
      <div><span>Paid Amount</span><span>${formatBDT(payroll.paidAmount)}</span></div>
      <div><span>Balance Due</span><span>${formatBDT(payroll.dueAmount)}</span></div>
    </div>
    <div class="footer">Generated on ${formatDhakaDate(new Date())} | ${restaurantName} Payroll System</div>
    `
  );
}

export function printPurchaseInvoice(po, settings = {}) {
  const restaurantName = settings?.restaurantName || 'BSS Restaurant';
  const supplier = po.supplierId || {};
  const rowsHtml = (po.items || [])
    .map(
      (i) => `
      <tr>
        <td>${i.ingredientName}</td>
        <td class="right">${i.quantity} ${i.unit}</td>
        <td class="right">${i.receivedQuantity} ${i.unit}</td>
        <td class="right">${formatBDT(i.unitPrice)}</td>
        <td class="right">${formatBDT(i.totalPrice)}</td>
      </tr>`
    )
    .join('');

  printHtmlDocument(
    `Purchase Invoice - ${po.invoiceNumber || po.poNumber}`,
    `
    <div class="header">
      <div>
        <h2>${restaurantName}</h2>
        <div class="muted">${settings?.address || 'Dhaka, Bangladesh'}</div>
      </div>
      <div class="right">
        <h3>PURCHASE INVOICE</h3>
        <div class="muted">PO: ${po.poNumber} | Invoice: ${po.invoiceNumber || 'Pending'}</div>
        <div class="muted">Date: ${formatDhakaDate(po.receivedAt || po.createdAt)}</div>
      </div>
    </div>
    <div style="font-size:13px;margin-bottom:12px;">
      <strong>Supplier:</strong> ${supplier.name || '—'} (${supplier.phone || '—'}) | <strong>Status:</strong> ${po.status}
    </div>
    <table>
      <thead><tr><th>Ingredient</th><th class="right">Ordered</th><th class="right">Received</th><th class="right">Unit Price</th><th class="right">Total</th></tr></thead>
      <tbody>${rowsHtml}</tbody>
    </table>
    <div class="totals">
      <div><span>Subtotal</span><span>${formatBDT(po.subtotal)}</span></div>
      <div><span>Tax</span><span>${formatBDT(po.taxAmount)}</span></div>
      <div><span>Discount</span><span>-${formatBDT(po.discountAmount)}</span></div>
      <div class="grand"><span>Total</span><span>${formatBDT(po.totalAmount)}</span></div>
      <div><span>Paid</span><span>${formatBDT(po.paidAmount)}</span></div>
      <div><span>Due</span><span>${formatBDT(po.dueAmount)}</span></div>
    </div>
    `
  );
}

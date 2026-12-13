import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDB, disconnectDB } from '../server/config/db.js';
import { createApp } from '../server/app.js';
import { runSeed } from '../server/scripts/seed.js';

let mongoServer;
let app;
let superToken;
let cashierToken;
let kitchenToken;

describe('BSS Restaurant Management System — Full Business Workflows & Security', () => {
  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.JWT_SECRET = 'test-jwt-secret-key';
    mongoServer = await MongoMemoryServer.create();
    const uri = mongoServer.getUri();
    await connectDB(uri);
    await runSeed({ silent: true });
    app = createApp();

    const login = async (email, password) => {
      const res = await request(app).post('/api/auth/login').send({ email, password });
      expect(res.status).toBe(200);
      return res.body.token;
    };

    superToken = await login('superadmin@mail.com', 'super1234');
    cashierToken = await login('cashier@mail.com', 'cash1234');
    kitchenToken = await login('kitchen@mail.com', 'chef1234');
  });

  afterAll(async () => {
    await disconnectDB();
    if (mongoServer) await mongoServer.stop();
  });

  it('executes complete restaurant workflow: menu + recipe + purchase + POS + inventory deduction + attendance + payroll + expense + reports', async () => {
    // 1. Create fresh ingredient & food item with recipe
    const ingRes = await request(app)
      .post('/api/inventory/ingredients')
      .set('Authorization', `Bearer ${superToken}`)
      .send({
        name: 'Wagyu Patty',
        category: 'Meat & Poultry',
        unit: 'kg',
        currentStock: 1, // 1 kg
        minimumStock: 0.5,
        purchasePrice: 1000, // ৳1000 per kg = ৳1 per gram
      });
    expect(ingRes.status).toBe(201);
    const pattyId = ingRes.body.item._id;

    const bunRes = await request(app)
      .post('/api/inventory/ingredients')
      .set('Authorization', `Bearer ${superToken}`)
      .send({
        name: 'Brioche Bun',
        category: 'Bakery',
        unit: 'pieces',
        currentStock: 5,
        minimumStock: 2,
        purchasePrice: 30,
      });
    expect(bunRes.status).toBe(201);
    const bunId = bunRes.body.item._id;

    // 2. Create Food Item & attach Recipe (150g patty + 1 bun)
    const foodRes = await request(app)
      .post('/api/menu/items')
      .set('Authorization', `Bearer ${superToken}`)
      .send({
        name: 'Wagyu Smash Burger',
        categoryName: 'Burgers & Sandwiches',
        price: 500,
        discountType: 'None',
        recipe: [
          { ingredientId: pattyId, quantity: 150, unit: 'gram' }, // 0.15kg * 1000 = ৳150
          { ingredientId: bunId, quantity: 1, unit: 'pieces' }, // 1 * 30 = ৳30
        ],
      });
    expect(foodRes.status).toBe(201);
    const burger = foodRes.body.item;
    expect(burger.ingredientCost).toBe(180);
    expect(burger.grossProfitPerItem).toBe(320);

    // 3. Create Supplier + PO + Approve + Receive Stock (with higher price to verify recipe recalculation)
    const supRes = await request(app)
      .post('/api/suppliers')
      .set('Authorization', `Bearer ${superToken}`)
      .send({
        name: 'Prime Butcher Ltd',
        phone: '01799887766',
        address: 'Banani, Dhaka',
      });
    expect(supRes.status).toBe(201);
    const supplierId = supRes.body.supplier._id;

    const poRes = await request(app)
      .post('/api/purchases')
      .set('Authorization', `Bearer ${superToken}`)
      .send({
        supplierId,
        items: [
          { ingredientId: pattyId, quantity: 2, unitPrice: 1200 }, // 2 kg @ 1200 = 2400
          { ingredientId: bunId, quantity: 20, unitPrice: 30 }, // 20 pcs @ 30 = 600
        ],
      });
    expect(poRes.status).toBe(201);
    const poId = poRes.body.purchaseOrder._id;
    expect(poRes.body.purchaseOrder.totalAmount).toBe(3000);

    const approvePoRes = await request(app)
      .post(`/api/purchases/${poId}/approve`)
      .set('Authorization', `Bearer ${superToken}`);
    expect(approvePoRes.status).toBe(200);

    const receiveRes = await request(app)
      .post(`/api/purchases/${poId}/receive`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({ idempotencyKey: 'rcv-test-1' });
    expect(receiveRes.status).toBe(200);
    expect(receiveRes.body.purchaseOrder.status).toBe('Received');

    // Duplicate receive must be prevented!
    const dupReceiveRes = await request(app)
      .post(`/api/purchases/${poId}/receive`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({ idempotencyKey: 'rcv-test-1' });
    expect(dupReceiveRes.status).toBe(409);

    // Verify inventory increased (1 + 2 = 3 kg patty, 5 + 20 = 25 buns) & recipe cost recalculated (0.15*1200 + 30 = 210)
    const invCheck1 = await request(app)
      .get('/api/inventory/ingredients')
      .set('Authorization', `Bearer ${superToken}`);
    const pattyAfterRcv = invCheck1.body.items.find((i) => i._id === pattyId);
    const bunAfterRcv = invCheck1.body.items.find((i) => i._id === bunId);
    expect(pattyAfterRcv.currentStock).toBe(3);
    expect(bunAfterRcv.currentStock).toBe(25);

    const menuCheck = await request(app)
      .get('/api/menu/items')
      .set('Authorization', `Bearer ${superToken}`);
    const updatedBurger = menuCheck.body.items.find((f) => f._id === burger._id);
    expect(updatedBurger.ingredientCost).toBe(210);

    // 4. Create Customer Order for 10 Wagyu Smash Burgers on Table 01 with split payment (Cash + bKash)
    const tablesRes = await request(app)
      .get('/api/tables')
      .set('Authorization', `Bearer ${cashierToken}`);
    const table01 = tablesRes.body.tables.find((t) => t.name === 'Table 01');
    expect(table01).toBeTruthy();

    // Subtotal = 10 * 500 = 5000, VAT (5%) = 250 -> Total = 5250
    const orderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({
        orderType: 'Dine-In',
        tableId: table01._id,
        customerName: 'Tariq Mahmud',
        customerPhone: '01755443322',
        saveCustomer: true,
        items: [{ foodId: burger._id, qty: 10 }],
        payments: [
          { paymentMethod: 'cash', amount: 3000, idempotencyKey: 'pay-split-1' },
          { paymentMethod: 'bkash', amount: 2250, idempotencyKey: 'pay-split-2' },
        ],
      });
    expect(orderRes.status).toBe(201);
    const order = orderRes.body.order;
    expect(order.subtotal).toBe(5000);
    expect(order.vatAmount).toBe(250);
    expect(order.totalAmount).toBe(5250);
    expect(order.paymentStatus).toBe('Paid');
    expect(order.totalCostOfGoods).toBe(2100); // 10 * 210
    expect(order.inventoryDeducted).toBe(true);

    // Verify inventory decreased by 10 burgers: 3 - 1.5 = 1.5 kg patty, 25 - 10 = 15 buns
    const invCheck2 = await request(app)
      .get('/api/inventory/ingredients')
      .set('Authorization', `Bearer ${superToken}`);
    expect(invCheck2.body.items.find((i) => i._id === pattyId).currentStock).toBe(1.5);
    expect(invCheck2.body.items.find((i) => i._id === bunId).currentStock).toBe(15);

    // 5. Attendance + Payroll + Salary Payment -> Expense update
    const empRes = await request(app)
      .get('/api/hr/employees')
      .set('Authorization', `Bearer ${superToken}`);
    const firstEmp = empRes.body.employees[0];

    const clockInRes = await request(app)
      .post('/api/hr/attendance/clock-in')
      .set('Authorization', `Bearer ${superToken}`)
      .send({
        employeeId: firstEmp._id,
        date: '2026-12-08',
        clockInTime: '2026-12-08T09:00:00.000+06:00',
      });
    expect(clockInRes.status).toBe(201);

    const clockOutRes = await request(app)
      .post('/api/hr/attendance/clock-out')
      .set('Authorization', `Bearer ${superToken}`)
      .send({
        employeeId: firstEmp._id,
        date: '2026-12-08',
        clockOutTime: '2026-12-08T19:00:00.000+06:00', // 10 hours -> 2h overtime
      });
    expect(clockOutRes.status).toBe(200);
    expect(clockOutRes.body.record.overtimeMinutes).toBe(120);

    const genPayRes = await request(app)
      .post('/api/hr/payroll/generate')
      .set('Authorization', `Bearer ${superToken}`)
      .send({ periodMonth: '2026-12', employeeIds: [firstEmp._id] });
    expect(genPayRes.status).toBe(201);
    const payroll = genPayRes.body.payrolls[0];
    expect(payroll.paymentStatus).toBe('Unpaid');

    // Unpaid salary must NOT appear in expenses yet
    const finBeforePay = await request(app)
      .get('/api/finance/overview?preset=this_month')
      .set('Authorization', `Bearer ${superToken}`);
    expect(finBeforePay.body.overview.pnl.operatingExpenses).toBe(0);
    expect(finBeforePay.body.overview.liabilities.outstandingPayroll).toBeGreaterThan(0);

    await request(app)
      .post(`/api/hr/payroll/${payroll._id}/approve`)
      .set('Authorization', `Bearer ${superToken}`);

    const paySalRes = await request(app)
      .post(`/api/hr/payroll/${payroll._id}/pay`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({ amount: payroll.netSalary, paymentMethod: 'bank' });
    expect(paySalRes.status).toBe(200);
    expect(paySalRes.body.payroll.paymentStatus).toBe('Paid');

    // Now operating expense equals paid salary, and outstanding payroll liability drops to 0
    const finAfterPay = await request(app)
      .get('/api/finance/overview?preset=this_month')
      .set('Authorization', `Bearer ${superToken}`);
    expect(finAfterPay.body.overview.pnl.operatingExpenses).toBe(payroll.netSalary);
    expect(finAfterPay.body.overview.liabilities.outstandingPayroll).toBe(0);
    expect(finAfterPay.body.overview.pnl.netSales).toBe(5000);
    expect(finAfterPay.body.overview.pnl.costOfGoodsSold).toBe(2100);
    expect(finAfterPay.body.overview.pnl.grossProfit).toBe(2900);

    // 6. Generate Daily/Monthly Reports & Export PDF + Excel
    const pnlReportRes = await request(app)
      .get('/api/reports/profit_loss?preset=this_month')
      .set('Authorization', `Bearer ${superToken}`);
    expect(pnlReportRes.status).toBe(200);
    expect(pnlReportRes.body.report.rows.length).toBeGreaterThan(0);

    const xlsxRes = await request(app)
      .get('/api/reports/profit_loss/export?format=xlsx&preset=this_month')
      .set('Authorization', `Bearer ${superToken}`);
    expect(xlsxRes.status).toBe(200);
    expect(xlsxRes.headers['content-type']).toContain('spreadsheetml.sheet');

    const pdfRes = await request(app)
      .get('/api/reports/profit_loss/export?format=pdf&preset=this_month')
      .set('Authorization', `Bearer ${superToken}`);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
  });

  it('enforces negative stock guard, duplicate payment idempotency, refunds, cancellations, purchase returns, and RBAC', async () => {
    const menuRes = await request(app)
      .get('/api/menu/items')
      .set('Authorization', `Bearer ${superToken}`);
    const burger = menuRes.body.items.find((f) => f.name === 'Wagyu Smash Burger');
    const tablesRes = await request(app)
      .get('/api/tables')
      .set('Authorization', `Bearer ${superToken}`);
    const table02 = tablesRes.body.tables.find((t) => t.name === 'Table 02');
    const table03 = tablesRes.body.tables.find((t) => t.name === 'Table 03');

    // Negative stock blocked when ordering 50 burgers (only 1.5kg = 10 burgers worth of patty in stock)
    const negAttempt = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({
        orderType: 'Takeaway',
        items: [{ foodId: burger._id, qty: 50 }],
        payments: [{ paymentMethod: 'cash', amount: 26250 }],
      });
    expect(negAttempt.status).toBe(409);
    expect(negAttempt.body.code).toBe('INSUFFICIENT_STOCK');

    // Partial payment + duplicate payment idempotency + refund + cancellation
    const partialOrderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({
        orderType: 'Dine-In',
        tableId: table02._id,
        items: [{ foodId: burger._id, qty: 2 }], // subtotal 1000, vat 50, total 1050
      });
    expect(partialOrderRes.status).toBe(201);
    const pOrder = partialOrderRes.body.order;

    // Concurrent booking of the same occupied table02 must fail
    const concurrentTableRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({
        orderType: 'Dine-In',
        tableId: table02._id,
        items: [{ foodId: burger._id, qty: 1 }],
      });
    expect(concurrentTableRes.status).toBe(409);

    // Partial payment with idempotency key
    const pay1 = await request(app)
      .post(`/api/orders/${pOrder._id}/payments`)
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({
        payments: [{ paymentMethod: 'bkash', amount: 500, idempotencyKey: 'dup-key-99' }],
      });
    expect(pay1.status).toBe(200);
    expect(pay1.body.order.paidAmount).toBe(500);
    expect(pay1.body.order.paymentStatus).toBe('Partial');

    // Retry with same idempotencyKey -> must NOT charge 500 twice!
    const pay1Retry = await request(app)
      .post(`/api/orders/${pOrder._id}/payments`)
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({
        payments: [{ paymentMethod: 'bkash', amount: 500, idempotencyKey: 'dup-key-99' }],
      });
    expect(pay1Retry.status).toBe(200);
    expect(pay1Retry.body.order.paidAmount).toBe(500);

    // Cashier cannot refund (RBAC 403)
    const cashierRefund = await request(app)
      .post(`/api/orders/${pOrder._id}/refund`)
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({ amount: 500, reason: 'Customer left' });
    expect(cashierRefund.status).toBe(403);

    // Cannot cancel an order with unrefunded payments
    const cancelPaidAttempt = await request(app)
      .post(`/api/orders/${pOrder._id}/cancel`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({ reason: 'Test' });
    expect(cancelPaidAttempt.status).toBe(409);

    // SuperAdmin refunds and cancels
    const refundOk = await request(app)
      .post(`/api/orders/${pOrder._id}/refund`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({ amount: 500, reason: 'Customer changed mind' });
    expect(refundOk.status).toBe(200);
    expect(refundOk.body.order.paymentStatus).toBe('Refunded');

    // Unpaid order cancellation frees table
    const unpaidOrderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({
        orderType: 'Dine-In',
        tableId: table03._id,
        items: [{ foodId: burger._id, qty: 1 }],
      });
    expect(unpaidOrderRes.status).toBe(201);

    const cancelOk = await request(app)
      .post(`/api/orders/${unpaidOrderRes.body.order._id}/cancel`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({ reason: 'Wrong table' });
    expect(cancelOk.status).toBe(200);
    expect(cancelOk.body.order.status).toBe('Cancelled');

    // Kitchen RBAC: can view kitchen queue without financial amounts, blocked from finance & payroll
    const kdsRes = await request(app)
      .get('/api/orders/kitchen')
      .set('Authorization', `Bearer ${kitchenToken}`);
    expect(kdsRes.status).toBe(200);
    const kdsDenied = await request(app)
      .get('/api/finance/overview')
      .set('Authorization', `Bearer ${kitchenToken}`);
    expect(kdsDenied.status).toBe(403);

    // Recurring expenses deduplication: running twice produces bills only once per period
    const run1 = await request(app)
      .post('/api/recurring-expenses/run')
      .set('Authorization', `Bearer ${superToken}`);
    expect(run1.status).toBe(200);
    const run2 = await request(app)
      .post('/api/recurring-expenses/run')
      .set('Authorization', `Bearer ${superToken}`);
    expect(run2.status).toBe(200);
    expect(run2.body.generatedCount).toBe(0);
  });

  it('handles purchase returns, wastage & physical stock adjustments, authorized negative stock override, date filtering, and concurrent table orders', async () => {
    // Stock adjustment: wastage + physical count
    const ingRes = await request(app)
      .get('/api/inventory/ingredients')
      .set('Authorization', `Bearer ${superToken}`);
    const bun = ingRes.body.items.find((i) => i.name === 'Brioche Bun');
    const prevStock = bun.currentStock;

    const wasteRes = await request(app)
      .post('/api/inventory/adjust')
      .set('Authorization', `Bearer ${superToken}`)
      .send({
        ingredientId: bun._id,
        mode: 'wastage',
        quantity: 2,
        reason: 'Damaged in storage',
      });
    expect(wasteRes.status).toBe(200);
    expect(wasteRes.body.ingredient.currentStock).toBe(prevStock - 2);

    const countRes = await request(app)
      .post('/api/inventory/adjust')
      .set('Authorization', `Bearer ${superToken}`)
      .send({
        ingredientId: bun._id,
        mode: 'physical_count',
        newCount: 10,
        reason: 'Evening physical stock count',
      });
    expect(countRes.status).toBe(200);
    expect(countRes.body.ingredient.currentStock).toBe(10);

    // Purchase return on received PO
    const poListRes = await request(app)
      .get('/api/purchases')
      .set('Authorization', `Bearer ${superToken}`);
    const receivedPo = poListRes.body.items.find((p) => p.status === 'Received');
    expect(receivedPo).toBeTruthy();

    const returnRes = await request(app)
      .post(`/api/purchases/${receivedPo._id}/return`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({
        items: [{ ingredientId: bun._id, quantity: 2 }],
        reason: 'Stale buns returned',
      });
    expect(returnRes.status).toBe(200);
    expect(returnRes.body.purchaseOrder.totalAmount).toBe(2940); // 3000 - 2*30

    // Authorized negative stock override by SuperAdmin
    const menuRes = await request(app)
      .get('/api/menu/items')
      .set('Authorization', `Bearer ${superToken}`);
    const burger = menuRes.body.items.find((f) => f.name === 'Wagyu Smash Burger');
    const overrideRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${superToken}`)
      .send({
        orderType: 'Takeaway',
        items: [{ foodId: burger._id, qty: 12 }], // needs 12 buns, only 8 left
        allowNegativeStock: true,
        payments: [{ paymentMethod: 'cash', amount: 6300 }],
      });
    expect(overrideRes.status).toBe(201);

    // Date range filtering: yesterday should show 0 sales, custom today range shows sales
    const yesterdayDash = await request(app)
      .get('/api/dashboard?preset=yesterday')
      .set('Authorization', `Bearer ${superToken}`);
    expect(yesterdayDash.status).toBe(200);
    expect(yesterdayDash.body.data.selectedPeriod.sales).toBe(0);

    const customDash = await request(app)
      .get('/api/dashboard?preset=custom&startDate=2020-01-01&endDate=2030-12-31')
      .set('Authorization', `Bearer ${superToken}`);
    expect(customDash.status).toBe(200);
    expect(customDash.body.data.selectedPeriod.sales).toBeGreaterThan(0);

    // Concurrent Dine-In orders targeting the same table: exactly 1 succeeds, 1 gets 409
    const tablesRes = await request(app)
      .get('/api/tables')
      .set('Authorization', `Bearer ${superToken}`);
    const table04 = tablesRes.body.tables.find((t) => t.name === 'Table 04');
    const fishTots = menuRes.body.items.find((f) => f.name === 'Fish Tots');

    const [r1, r2] = await Promise.all([
      request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${cashierToken}`)
        .send({ orderType: 'Dine-In', tableId: table04._id, items: [{ foodId: fishTots._id, qty: 1 }] }),
      request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${cashierToken}`)
        .send({ orderType: 'Dine-In', tableId: table04._id, items: [{ foodId: fishTots._id, qty: 1 }] }),
    ]);
    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([201, 409]);
  });
});

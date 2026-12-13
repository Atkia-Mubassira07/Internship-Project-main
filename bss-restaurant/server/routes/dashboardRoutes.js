import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorize.js';
import { getDashboardData } from '../services/dashboardService.js';

const router = Router();
router.use(authenticate);

router.get('/', requirePermission('dashboard:view'), async (req, res, next) => {
  try {
    const data = await getDashboardData({
      preset: req.query.preset || 'this_month',
      startDate: req.query.startDate,
      endDate: req.query.endDate,
    });

    const canSeeFinancials =
      req.user.role === 'superadmin' ||
      (req.user.permissions || []).includes('dashboard:financials');

    if (!canSeeFinancials) {
      delete data.today.totalExpenses;
      delete data.today.grossProfit;
      delete data.today.estimatedNetProfit;
      delete data.monthly;
      delete data.workforce.pendingSalaryPayments;
    }

    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

export default router;

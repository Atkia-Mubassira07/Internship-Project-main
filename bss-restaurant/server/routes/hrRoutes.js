import { Router } from 'express';
import { Employee } from '../models/Employee.js';
import { Department, Designation } from '../models/Department.js';
import { Attendance } from '../models/Attendance.js';
import { Shift } from '../models/Shift.js';
import { LeaveRequest } from '../models/LeaveRequest.js';
import { Payroll, SalaryAdvance } from '../models/Payroll.js';
import { authenticate } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorize.js';
import { AppError } from '../middleware/errorHandler.js';
import { nextSequence } from '../utils/sequences.js';
import { toDhakaDateString } from '../utils/dateRange.js';
import {
  clockInEmployee,
  clockOutEmployee,
  correctAttendance,
  reviewLeaveRequest,
} from '../services/attendanceService.js';
import {
  generateMonthlyPayroll,
  approvePayroll,
  payPayroll,
  issueSalaryAdvance,
} from '../services/payrollService.js';
import { recordAuditLog } from '../services/auditService.js';

const router = Router();
router.use(authenticate);

// Departments & Designations
router.get('/departments', requirePermission('employees:view'), async (_req, res, next) => {
  try {
    const [departments, designations] = await Promise.all([
      Department.find({ isActive: true }).sort({ name: 1 }).lean(),
      Designation.find({ isActive: true }).sort({ name: 1 }).lean(),
    ]);
    res.json({ success: true, departments, designations });
  } catch (err) {
    next(err);
  }
});

router.post('/departments', requirePermission('employees:manage'), async (req, res, next) => {
  try {
    const dept = await Department.create({
      name: req.body.name?.trim(),
      description: req.body.description || '',
    });
    res.status(201).json({ success: true, department: dept });
  } catch (err) {
    next(err);
  }
});

router.post('/designations', requirePermission('employees:manage'), async (req, res, next) => {
  try {
    const desig = await Designation.create({
      name: req.body.name?.trim(),
      department: req.body.department?.trim() || 'Administration',
      canServeTables: Boolean(req.body.canServeTables),
    });
    res.status(201).json({ success: true, designation: desig });
  } catch (err) {
    next(err);
  }
});

// Employees
router.get('/employees', requirePermission('employees:view'), async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.department && req.query.department !== 'All') filter.department = req.query.department;
    if (req.query.status && req.query.status !== 'All') filter.employmentStatus = req.query.status;
    if (req.query.search) {
      const rx = new RegExp(req.query.search.trim(), 'i');
      filter.$or = [{ name: rx }, { email: rx }, { position: rx }, { employeeCode: rx }, { phone: rx }];
    }

    const employees = await Employee.find(filter).sort({ createdAt: -1 }).lean();
    res.json({ success: true, employees });
  } catch (err) {
    next(err);
  }
});

router.post('/employees', requirePermission('employees:manage'), async (req, res, next) => {
  try {
    const b = req.body;
    const employeeCode = b.employeeCode || (await nextSequence('employee', 'EMP', 100));
    const employee = await Employee.create({
      ...b,
      employeeCode,
      position: b.position || b.designation || 'Staff',
      designation: b.designation || b.position || 'Staff',
      employmentHistory: [
        {
          event: 'Joined',
          details: `Appointed as ${b.position || b.designation || 'Staff'} in ${b.department || 'Service'}`,
          date: b.joinDate ? new Date(b.joinDate) : new Date(),
        },
      ],
    });

    await recordAuditLog({
      actor: req.user,
      module: 'Employees',
      action: 'Added employee',
      entityType: 'Employee',
      entityId: employee._id,
      details: `${employee.name} (${employee.employeeCode}, ${employee.position})`,
    });

    res.status(201).json({ success: true, employee });
  } catch (err) {
    next(err);
  }
});

router.put('/employees/:id', requirePermission('employees:manage'), async (req, res, next) => {
  try {
    const emp = await Employee.findById(req.params.id);
    if (!emp) throw new AppError('Employee not found.', 404);

    const prevPos = emp.position;
    const prevStatus = emp.employmentStatus;
    Object.assign(emp, req.body);
    if (req.body.designation && !req.body.position) emp.position = req.body.designation;
    if (req.body.position && !req.body.designation) emp.designation = req.body.position;

    if (prevPos !== emp.position || prevStatus !== emp.employmentStatus) {
      emp.employmentHistory.push({
        event: 'Role/Status Updated',
        details: `${prevPos} (${prevStatus}) → ${emp.position} (${emp.employmentStatus})`,
        date: new Date(),
      });
    }

    await emp.save();

    await recordAuditLog({
      actor: req.user,
      module: 'Employees',
      action: 'Updated employee',
      entityType: 'Employee',
      entityId: emp._id,
      details: `${emp.name} (${emp.employeeCode})`,
    });

    res.json({ success: true, employee: emp });
  } catch (err) {
    next(err);
  }
});

router.delete('/employees/:id', requirePermission('employees:manage'), async (req, res, next) => {
  try {
    const emp = await Employee.findById(req.params.id);
    if (!emp) throw new AppError('Employee not found.', 404);
    emp.employmentStatus = 'Terminated';
    emp.employmentHistory.push({
      event: 'Terminated / Deactivated',
      details: 'Deactivated by administrator',
      date: new Date(),
    });
    await emp.save();

    await recordAuditLog({
      actor: req.user,
      module: 'Employees',
      action: 'Deactivated employee',
      entityType: 'Employee',
      entityId: emp._id,
      details: `${emp.name} (${emp.position})`,
    });

    res.json({ success: true, employee: emp });
  } catch (err) {
    next(err);
  }
});

// Attendance
router.get('/attendance', requirePermission('attendance:view'), async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.employeeId) filter.employeeId = req.query.employeeId;
    if (req.query.date) {
      filter.date = req.query.date;
    } else if (req.query.startDate && req.query.endDate) {
      filter.date = { $gte: req.query.startDate, $lte: req.query.endDate };
    } else {
      filter.date = toDhakaDateString(new Date());
    }

    const records = await Attendance.find(filter)
      .populate('employeeId', 'name employeeCode position department')
      .sort({ date: -1, createdAt: -1 })
      .lean();

    res.json({ success: true, records });
  } catch (err) {
    next(err);
  }
});

router.post('/attendance/clock-in', requirePermission('attendance:manage'), async (req, res, next) => {
  try {
    const record = await clockInEmployee({
      ...req.body,
      actor: req.user,
    });
    res.status(201).json({ success: true, record });
  } catch (err) {
    next(err);
  }
});

router.post('/attendance/clock-out', requirePermission('attendance:manage'), async (req, res, next) => {
  try {
    const record = await clockOutEmployee({
      ...req.body,
      actor: req.user,
    });
    res.json({ success: true, record });
  } catch (err) {
    next(err);
  }
});

router.post('/attendance/mark-absent', requirePermission('attendance:manage'), async (req, res, next) => {
  try {
    const { employeeId, date, notes = 'Marked absent' } = req.body;
    const targetDate = date || toDhakaDateString(new Date());
    const record = await Attendance.findOneAndUpdate(
      { employeeId, date: targetDate },
      { $set: { employeeId, date: targetDate, status: 'Absent', notes } },
      { upsert: true, new: true }
    );
    res.json({ success: true, record });
  } catch (err) {
    next(err);
  }
});

router.patch('/attendance/:id/correct', requirePermission('attendance:correct'), async (req, res, next) => {
  try {
    const record = await correctAttendance(req.params.id, req.body, req.user);
    res.json({ success: true, record });
  } catch (err) {
    next(err);
  }
});

// Shifts
router.get('/shifts', requirePermission('attendance:view'), async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.startDate && req.query.endDate) {
      filter.date = { $gte: req.query.startDate, $lte: req.query.endDate };
    }
    const shifts = await Shift.find(filter)
      .populate('employeeId', 'name employeeCode department position')
      .sort({ date: 1, startTime: 1 })
      .lean();
    res.json({ success: true, shifts });
  } catch (err) {
    next(err);
  }
});

router.post('/shifts', requirePermission('attendance:manage'), async (req, res, next) => {
  try {
    const shift = await Shift.create(req.body);
    res.status(201).json({ success: true, shift });
  } catch (err) {
    next(err);
  }
});

router.delete('/shifts/:id', requirePermission('attendance:manage'), async (req, res, next) => {
  try {
    await Shift.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

// Leaves
router.get('/leaves', requirePermission('attendance:view'), async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.status && req.query.status !== 'All') filter.status = req.query.status;
    const leaves = await LeaveRequest.find(filter)
      .populate('employeeId', 'name employeeCode department position')
      .populate('reviewedBy', 'name')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, leaves });
  } catch (err) {
    next(err);
  }
});

router.post('/leaves', requirePermission('attendance:manage'), async (req, res, next) => {
  try {
    const leave = await LeaveRequest.create(req.body);
    res.status(201).json({ success: true, leave });
  } catch (err) {
    next(err);
  }
});

router.patch('/leaves/:id/review', requirePermission('leave:approve'), async (req, res, next) => {
  try {
    const leave = await reviewLeaveRequest(req.params.id, {
      status: req.body.status,
      reviewNote: req.body.reviewNote,
      actor: req.user,
    });
    res.json({ success: true, leave });
  } catch (err) {
    next(err);
  }
});

// Payroll & Salary Advances
router.get('/payroll', requirePermission('payroll:view'), async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.periodMonth) filter.periodMonth = req.query.periodMonth;
    if (req.query.paymentStatus && req.query.paymentStatus !== 'All') {
      filter.paymentStatus = req.query.paymentStatus;
    }

    const [payrolls, advances] = await Promise.all([
      Payroll.find(filter)
        .populate('employeeId', 'name employeeCode department position paymentMethod bankDetails mobileBankingDetails')
        .sort({ periodMonth: -1, createdAt: -1 })
        .lean(),
      SalaryAdvance.find()
        .populate('employeeId', 'name employeeCode')
        .sort({ createdAt: -1 })
        .lean(),
    ]);
    res.json({ success: true, payrolls, advances });
  } catch (err) {
    next(err);
  }
});

router.post('/payroll/generate', requirePermission('payroll:prepare'), async (req, res, next) => {
  try {
    const payrolls = await generateMonthlyPayroll({
      periodMonth: req.body.periodMonth,
      employeeIds: req.body.employeeIds,
      bonusesByEmployee: req.body.bonusesByEmployee || {},
      actor: req.user,
    });
    res.status(201).json({ success: true, payrolls });
  } catch (err) {
    next(err);
  }
});

router.post('/payroll/:id/approve', requirePermission('payroll:approve'), async (req, res, next) => {
  try {
    const payroll = await approvePayroll(req.params.id, req.user);
    res.json({ success: true, payroll });
  } catch (err) {
    next(err);
  }
});

router.post('/payroll/:id/pay', requirePermission('payroll:pay'), async (req, res, next) => {
  try {
    const result = await payPayroll(req.params.id, {
      amount: req.body.amount,
      paymentMethod: req.body.paymentMethod || 'cash',
      reference: req.body.reference || '',
      actor: req.user,
    });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
});

router.post('/payroll/advances', requirePermission('payroll:pay', 'payroll:prepare'), async (req, res, next) => {
  try {
    const result = await issueSalaryAdvance({
      ...req.body,
      actor: req.user,
    });
    res.status(201).json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
});

export default router;

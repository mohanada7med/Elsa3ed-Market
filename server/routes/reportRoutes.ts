import express from 'express';
import type { Response } from 'express';
import { authenticate, requireAdmin } from '../middleware/auth.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import {
  createReport,
  getMyReports,
  getAdminReports,
  updateAdminReport,
  deleteAdminReport
} from '../services/reportService.ts';
import { createAuditLog } from '../services/auditService.ts';

const router = express.Router();

// Parse authentication cookies / Bearer tokens on all report routes
router.use(authenticate);

/**
 * Helper to resolve verified submitter identity.
 * NEVER trusts unauthenticated x-user-id / body.userId / role headers to prevent IDOR or role spoofing.
 */
export function resolveSubmitter(req: AuthenticatedRequest) {
  if (req.user && req.user.id) {
    return {
      id: req.user.id,
      name: req.user.name,
      role: req.user.role,
      phone: req.user.phone || '',
      email: req.user.email || '',
      governorate: req.user.governorate || ''
    };
  }
  return {
    id: 'guest',
    name: (req.body?.userName as string) || 'زائر',
    role: 'guest' as const,
    phone: (req.body?.userPhone as string) || '',
    email: (req.body?.userEmail as string) || '',
    governorate: (req.body?.userGovernorate as string) || ''
  };
}

export function sanitizeReportForUser<T extends Record<string, any>>(ticket: T): T {
  if (!ticket) return ticket;
  const { internalNotes: _internalNotes, ...safeTicket } = ticket;
  return safeTicket as T;
}

/**
 * POST /api/reports
 * Submit a new ticket/complaint (Buyer, Seller, or Guest)
 */
router.post('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const {
      subject,
      description,
      category,
      priority,
      userName,
      userPhone,
      userEmail,
      userGovernorate,
      relatedOrderId,
      relatedOrderNumber,
      relatedProductId,
      relatedProductName,
      relatedSellerId,
      relatedSellerName,
      attachments
    } = req.body;

    if (!subject || !subject.trim()) {
      return res.status(400).json({ success: false, error: 'عنوان أو موضوع البلاغ مطلوب' });
    }

    if (!description || !description.trim()) {
      return res.status(400).json({ success: false, error: 'تفاصيل وشرح المشكلة مطلوبة' });
    }

    const user = resolveSubmitter(req);

    const name = (userName || user.name || '').trim();
    const phone = (userPhone || user.phone || '').trim();

    if (!name) {
      return res.status(400).json({ success: false, error: 'اسم مقدم البلاغ مطلوب' });
    }

    if (!phone) {
      return res.status(400).json({ success: false, error: 'رقم الهاتف للتواصل والمتابعة مطلوب' });
    }

    const ticket = await createReport(
      {
        userId: user.id,
        userName: name,
        userEmail: userEmail || user.email,
        userPhone: phone,
        userRole: user.role,
        userGovernorate: userGovernorate || user.governorate,
        category: category || 'other',
        priority: priority || 'medium',
        subject,
        description,
        relatedOrderId,
        relatedOrderNumber,
        relatedProductId,
        relatedProductName,
        relatedSellerId,
        relatedSellerName,
        attachments
      },
      user
    );

    await createAuditLog({
      actorId: user.id,
      userName: name || user.name || 'عميل',
      userRole: user.role,
      action: 'تقديم بلاغ / شكوى جديدة',
      resource: 'الدعم والبلاغات',
      resourceId: ticket.id,
      status: 'تنبيه',
      details: `تم تقديم تذكرة بلاغ جديدة بعنوان: "${ticket.subject}" (الأولوية: ${ticket.priority})`
    }).catch(() => {});

    return res.status(201).json({
      success: true,
      message: 'تم إرسال بلاغك بنجاح وجاري مراجعته من الإدارة',
      data: sanitizeReportForUser(ticket)
    });
  } catch (err: any) {
    console.error('[ReportRoutes] POST / error:', err);
    return res.status(500).json({ success: false, error: err.message || 'فشل تسجيل البلاغ' });
  }
});

/**
 * GET /api/reports/my
 * Get current user's submitted reports.
 * STRICT ISOLATION: Authenticated users only see tickets matching their verified req.user.id.
 * Guests only see guest tickets matching specific session ticket IDs.
 */
router.get('/my', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = resolveSubmitter(req);
    const rawTicketIds = req.query.ticketIds as string | undefined;
    const ticketIds = rawTicketIds ? rawTicketIds.split(',').map((s) => s.trim()).filter(Boolean) : undefined;
    const queryPhone = (req.query.phone as string) || undefined;

    const reports = await getMyReports({
      userId: user.id !== 'guest' ? user.id : undefined,
      phone: user.id !== 'guest' ? user.phone : queryPhone,
      ticketIds
    });

    return res.json({
      success: true,
      data: reports.map((ticket) => sanitizeReportForUser(ticket))
    });
  } catch (err: any) {
    console.error('[ReportRoutes] GET /my error:', err);
    return res.status(500).json({ success: false, error: err.message || 'تعذر جلب سجل البلاغات' });
  }
});

/**
 * GET /api/reports/admin
 * Admin: Get all tickets with filtering (Requires Admin Authentication)
 */
router.get('/admin', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { status, category, role, q } = req.query;

    const reports = await getAdminReports({
      status: status as any,
      category: category as any,
      userRole: role as string,
      searchTerm: q as string
    });

    return res.json({
      success: true,
      data: reports
    });
  } catch (err: any) {
    console.error('[ReportRoutes] GET /admin error:', err);
    return res.status(500).json({ success: false, error: err.message || 'تعذر جلب البلاغات للإدارة' });
  }
});

/**
 * PATCH /api/reports/admin/:id
 * Admin: Update status, admin response, or internal notes (Requires Admin Authentication)
 */
router.patch('/admin/:id', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const reportId = req.params.id;
    const { status, adminResponse, internalNotes } = req.body;

    const updated = await updateAdminReport(
      reportId,
      { status, adminResponse, internalNotes },
      { id: req.user?.id || 'admin', name: req.user?.name || 'إدارة منصة وه' }
    );

    await createAuditLog({
      actorId: req.user?.id,
      userName: req.user?.name || 'مدير المنصة',
      userRole: 'admin',
      action: 'تحديث حالة تذكرة بلاغ',
      resource: 'الدعم والبلاغات',
      resourceId: reportId,
      status: 'نجاح',
      details: `قام المسؤول بتحديث حالة التذكرة #${reportId} إلى "${status}"`
    }).catch(() => {});

    return res.json({
      success: true,
      message: 'تم تحديث حالة البلاغ وحفظ الرد بنجاح',
      data: updated
    });
  } catch (err: any) {
    console.error('[ReportRoutes] PATCH /admin/:id error:', err);
    return res.status(500).json({ success: false, error: err.message || 'فشل تحديث البلاغ' });
  }
});

/**
 * DELETE /api/reports/admin/:id
 * Admin: Delete a report (Requires Admin Authentication)
 */
router.delete('/admin/:id', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const reportId = req.params.id;
    const success = await deleteAdminReport(reportId);

    if (!success) {
      return res.status(404).json({ success: false, error: 'البلاغ غير موجود أو تم حذفه مسبقاً' });
    }

    await createAuditLog({
      actorId: req.user?.id,
      userName: req.user?.name || 'مدير المنصة',
      userRole: 'admin',
      action: 'حذف تذكرة بلاغ',
      resource: 'الدعم والبلاغات',
      resourceId: reportId,
      status: 'تنبيه',
      details: `قام المسؤول بحذف تذكرة البلاغ #${reportId} نهائياً`
    }).catch(() => {});

    return res.json({
      success: true,
      message: 'تم حذف البلاغ بنجاح'
    });
  } catch (err: any) {
    console.error('[ReportRoutes] DELETE /admin/:id error:', err);
    return res.status(500).json({ success: false, error: err.message || 'فشل حذف البلاغ' });
  }
});

export default router;

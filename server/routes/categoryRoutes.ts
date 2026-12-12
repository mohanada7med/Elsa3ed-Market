import express from 'express';
import type { Request, Response } from 'express';
import { getAllCategories, getCategoryById, createCategory } from '../services/categoryService.ts';
import { requireSeller, type AuthenticatedRequest } from '../middleware/auth.ts';

const router = express.Router();

// GET /api/categories - Public list of active categories
router.get('/', async (req: Request, res: Response) => {
  try {
    const includeInactive = req.query.all === 'true';
    const categories = await getAllCategories(includeInactive);
    res.json({
      success: true,
      count: categories.length,
      data: categories
    });
  } catch (error) {
    console.error('Error fetching categories:', error);
    res.status(500).json({
      success: false,
      error: 'حدث خطأ أثناء جلب تصنيفات المنتجات',
      code: 'SERVER_ERROR'
    });
  }
});

// POST /api/categories - Create a category for a seller's product
router.post('/', requireSeller, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const created = await createCategory(req.user!, { name: req.body?.name });
    res.status(201).json({
      success: true,
      message: 'تم إضافة التصنيف بنجاح',
      data: created
    });
  } catch (error: any) {
    console.error('Error creating seller category:', error);
    res.status(400).json({
      success: false,
      error: error.message || 'فشل في إنشاء التصنيف',
      code: 'CATEGORY_ERROR'
    });
  }
});

// GET /api/categories/:idOrSlug - Single category details
router.get('/:idOrSlug', async (req: Request, res: Response) => {
  try {
    const category = await getCategoryById(req.params.idOrSlug);
    if (!category) {
      return res.status(404).json({
        success: false,
        error: 'القسم التراثي غير موجود',
        code: 'NOT_FOUND'
      });
    }

    res.json({
      success: true,
      data: category
    });
  } catch (error) {
    console.error('Error fetching category:', error);
    res.status(500).json({
      success: false,
      error: 'حدث خطأ أثناء جلب تفاصيل القسم',
      code: 'SERVER_ERROR'
    });
  }
});

export default router;

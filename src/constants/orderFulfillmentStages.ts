import type { OrderStatus } from '../types.ts';

export type OrderFulfillmentStageStatus = Extract<
  OrderStatus,
  'pending' | 'confirmed' | 'processing' | 'shipped' | 'out_for_delivery' | 'delivered'
>;

export const ORDER_FULFILLMENT_STAGES: {
  status: OrderFulfillmentStageStatus;
  label: string;
  desc: string;
  eta?: string;
}[] = [
  {
    status: 'pending',
    label: 'تم تسجيل الطلب',
    desc: 'تم استلام طلبك ومراجعته بالورشة',
    eta: 'الآن'
  },
  {
    status: 'confirmed',
    label: 'تأكيد الورش الحرفية',
    desc: 'تم تأكيد توافر القطع وجودة الصنعة اليدوية',
    eta: 'خلال ساعتين'
  },
  {
    status: 'processing',
    label: 'التجهيز والتغليف الآمن',
    desc: 'يتم الآن فحص القطعة وتغليفها بمواد امتصاص الصدمات',
    eta: 'خلال 24 ساعة'
  },
  {
    status: 'shipped',
    label: 'تم التنسيق على التوصيل',
    desc: 'اتفق البائع والمشتري مباشرة على طريقة وموعد التوصيل'
  },
  {
    status: 'out_for_delivery',
    label: 'الطلب في طريقه إليك',
    desc: 'يتم توصيل الطلب حسب الاتفاق المباشر مع البائع'
  },
  {
    status: 'delivered',
    label: 'تم استلام الطلب',
    desc: 'تم تأكيد استلام الطلب'
  }
];

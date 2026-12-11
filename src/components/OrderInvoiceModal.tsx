import React from 'react';
import { Printer, X } from 'lucide-react';
import type { OrderStatus, StoreOrder } from '../types';
import { FORMAT_PRICE } from '../data/products';

interface OrderInvoiceModalProps {
  order: StoreOrder | null;
  storeName: string;
  supportPhone?: string;
  onClose: () => void;
}

const STATUS_LABELS: Record<OrderStatus, string> = {
  new: 'طلب جديد',
  confirmed: 'تم التأكيد',
  shipped: 'جاري الشحن',
  delivered: 'تم التسليم',
  cancelled: 'ملغي',
};

export const OrderInvoiceModal: React.FC<OrderInvoiceModalProps> = ({
  order,
  storeName,
  supportPhone,
  onClose,
}) => {
  if (!order) return null;

  return (
    <div
      className="invoice-print-backdrop fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-5"
      onClick={onClose}
    >
      <div
        id="printable-invoice-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={`فاتورة طلب ${order.orderNumber}`}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white text-slate-900 shadow-2xl"
      >
        <div className="no-print flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex min-h-[38px] items-center gap-2 rounded-xl bg-brand-primary px-4 text-xs font-bold text-white transition-colors hover:bg-brand-primary/90"
            >
              <Printer className="h-4 w-4" />
              <span>طباعة الفاتورة / حفظ PDF</span>
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق الفاتورة"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6 sm:p-8">
          {/* ترويسة الفاتورة */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
            <div>
              <h2 className="font-display text-2xl font-bold text-brand-primary">{storeName}</h2>
              <p className="mt-1 text-xs text-slate-600">فاتورة طلب إلكترونية معتمدة</p>
              {supportPhone && (
                <p className="mt-1 text-xs text-slate-600" dir="ltr">
                  خدمة العملاء: {supportPhone}
                </p>
              )}
            </div>

            <div className="text-left text-xs">
              <p className="font-bold text-slate-900 tabular-nums">
                رقم الطلب: #{order.orderNumber}
              </p>
              <p className="mt-1 text-slate-600">
                التاريخ: {new Date(order.createdAt).toLocaleString('ar-EG')}
              </p>
              <p className="mt-1 font-bold text-brand-primary">
                الحالة: {STATUS_LABELS[order.status]}
              </p>
            </div>
          </div>

          {/* بيانات العميل والشحن */}
          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-2">
            <div className="space-y-1.5">
              <p className="font-bold text-slate-800">بيانات العميل</p>
              <p className="text-slate-700">الاسم: {order.customerName}</p>
              <p className="text-slate-700" dir="ltr">
                الموبايل: {order.phone}
              </p>
            </div>
            <div className="space-y-1.5">
              <p className="font-bold text-slate-800">بيانات التوصيل</p>
              {order.governorate && <p className="text-slate-700">المحافظة: {order.governorate}</p>}
              <p className="text-slate-700">العنوان: {order.address}</p>
              {order.estimatedDelivery && (
                <p className="text-slate-700">التوصيل المتوقع: {order.estimatedDelivery}</p>
              )}
              {order.notes && <p className="text-slate-700">ملاحظات: {order.notes}</p>}
            </div>
          </div>

          {/* جدول المنتجات */}
          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full text-right text-xs">
              <thead className="border-b border-slate-200 bg-slate-100 text-slate-700">
                <tr>
                  <th className="px-4 py-2.5 font-bold">المنتج</th>
                  <th className="px-3 py-2.5 font-bold">الكمية</th>
                  <th className="px-3 py-2.5 font-bold">سعر الوحدة</th>
                  <th className="px-4 py-2.5 text-left font-bold">الإجمالي</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {order.items.map((item, idx) => (
                  <tr key={`${item.productId}-${idx}`}>
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900">{item.name}</p>
                      {(item.selectedSize || item.selectedColor) && (
                        <p className="mt-0.5 text-[11px] text-slate-600">
                          {[
                            item.selectedSize ? `المقاس: ${item.selectedSize}` : '',
                            item.selectedColor ? `اللون: ${item.selectedColor}` : '',
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-3 tabular-nums">{item.quantity}</td>
                    <td className="px-3 py-3 tabular-nums">{FORMAT_PRICE(item.price)}</td>
                    <td className="px-4 py-3 text-left font-bold tabular-nums">
                      {FORMAT_PRICE(item.price * item.quantity)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* ملخص الحساب */}
          <div className="mr-auto max-w-xs space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs">
            <div className="flex items-center justify-between text-slate-700">
              <span>الإجمالي الفرعي</span>
              <span className="tabular-nums">{FORMAT_PRICE(order.subtotal)}</span>
            </div>
            {order.couponCode && order.discountAmount ? (
              <div className="flex items-center justify-between font-bold text-brand-primary">
                <span>خصم الكوبون ({order.couponCode})</span>
                <span className="tabular-nums">-{FORMAT_PRICE(order.discountAmount)}</span>
              </div>
            ) : null}
            <div className="flex items-center justify-between text-slate-700">
              <span>مصاريف الشحن</span>
              <span className="tabular-nums">
                {order.shippingCost === 0 ? 'مجاني' : FORMAT_PRICE(order.shippingCost)}
              </span>
            </div>
            <div className="h-px bg-slate-200" />
            <div className="flex items-center justify-between text-sm font-bold text-slate-900">
              <span>الإجمالي المستحق</span>
              <span className="text-brand-primary tabular-nums">{FORMAT_PRICE(order.total)}</span>
            </div>
          </div>

          <p className="border-t border-slate-200 pt-4 text-center text-[11px] text-slate-500">
            شكراً لتسوقك مع {storeName} · الدفع عند الاستلام بعد المعاينة الكاملة للمنتج
          </p>
        </div>
      </div>
    </div>
  );
};

"use client";

import CouponManager from "@/components/coupons/CouponManager";

export default function SellerCouponsPage() {
  return (
    <div className='flex w-full flex-col gap-4 pb-8'>
      <p className='text-sm text-gray-500'>
        Discount codes for your own products. Buyers type the code at checkout.
      </p>
      <CouponManager mode='seller' />
    </div>
  );
}

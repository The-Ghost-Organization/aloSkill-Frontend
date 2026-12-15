"use client";

import CouponManager from "@/components/coupons/CouponManager";

export default function SellerCouponsPage() {
  return (
    <div className='flex w-full flex-col gap-4 pb-8'>
      <CouponManager mode='seller' />
    </div>
  );
}

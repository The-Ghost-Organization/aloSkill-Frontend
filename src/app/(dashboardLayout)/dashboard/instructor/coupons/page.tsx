"use client";

import CouponManager from "@/components/coupons/CouponManager";

export default function InstructorCouponsPage() {
  return (
    <div className='flex w-full flex-col gap-4 pb-8'>
      <div>
        <h1 className='text-xl font-bold text-gray-900'>Coupons</h1>
        <p className='mt-1 text-sm text-gray-500'>Create discount codes for your own courses, books and products.</p>
      </div>
      <CouponManager mode='instructor' />
    </div>
  );
}

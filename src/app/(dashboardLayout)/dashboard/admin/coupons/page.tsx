"use client";

import CouponManager from "@/components/coupons/CouponManager";
import { SectionHeader } from "../Components";

export default function CouponsPage() {
  return (
    <div className='animate-[pageEnter_0.3s_ease-out]'>
      <SectionHeader title='Coupons' sub='Discount codes buyers enter in the cart or at checkout.' />
      <CouponManager mode='admin' />
    </div>
  );
}

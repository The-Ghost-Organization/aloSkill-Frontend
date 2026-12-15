import PublicShell from "@/components/shared/layout/PublicShell";
import type { Metadata } from "next";
import SellerSignupForm from "./SellerSignupForm";

export const metadata: Metadata = {
  title: "Join as an educational tools seller",
  description:
    "Sell books, stationery, pens, educational toys and learning tools on Aloskill. Aloskill stocks, packs and delivers your orders.",
};

export default function SellerSignupPage() {
  return (
    <PublicShell>
      <div className='px-4 pt-8 pb-16'>
        <SellerSignupForm />
      </div>
    </PublicShell>
  );
}

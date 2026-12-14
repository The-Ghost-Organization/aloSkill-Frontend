"use client";

import { BookOpen, Sparkles, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { CreatorAdSlider } from "./CreatorAdSlider";

type PromoCard = {
  icon: LucideIcon;
  title: string;
  href: string;
  gradient: string;
  iconColor: string;
};

const promoCards: PromoCard[] = [
  {
    icon: BookOpen,
    title: "Discover New Books Every Day",
    href: "/books",
    gradient: "from-orange-100 to-orange-50",
    iconColor: "text-orange-dark",
  },
  {
    icon: Sparkles,
    title: "Explore Amazing Stories",
    href: "/successStories",
    gradient: "from-purple-100 to-purple-50",
    iconColor: "text-purple-500",
  },
];

/** Right rail (xl screens): 1. instructor advert slider, 2. books, 3. stories. */
export default function RightSidebar() {
  return (
    <aside className='hidden xl:block sticky top-(--site-header-h) right-0 w-56 shrink-0 self-start h-[calc(100dvh-var(--site-header-h))] overflow-y-auto'>
      <div className='p-4 space-y-4'>
        <CreatorAdSlider />

        {promoCards.map(card => {
          const Icon = card.icon;
          return (
            <Link
              key={card.title}
              href={card.href as never}
              className={`block bg-linear-to-br ${card.gradient} rounded-xl p-6 shadow-md hover:shadow-lg transition-all duration-300 hover:scale-[1.02] border border-gray-100`}
            >
              <div className={`${card.iconColor} mb-3`}>
                <Icon className='w-10 h-10' />
              </div>
              <p className='text-sm font-medium text-navy leading-relaxed'>{card.title}</p>
            </Link>
          );
        })}
      </div>
    </aside>
  );
}

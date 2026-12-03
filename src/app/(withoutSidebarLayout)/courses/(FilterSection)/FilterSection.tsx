import { ChevronRight } from "lucide-react";

interface FilterSectionProps {
  title: string;
  isExpanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
  handleFilterChange?: (fieldName: string, value: string) => void;
}

function FilterSection({ title, isExpanded, onToggle, children }: FilterSectionProps) {
  return (
    <div className='border-b border-gray-100 pb-2 last:border-b-0'>
      <button
        onClick={onToggle}
        className='w-full flex items-center justify-between  p-2  hover:bg-gray-50 rounded-xl transition-all group'
      >
        <h3 className='text-sm font-bold text-muted tracking-wider uppercase group-hover:text-navy transition-colors'>
          {title}
        </h3>
        <div
          className={`p-1.5 bg-gray-100 rounded-lg group-hover:bg-orange-100 transition-all ${isExpanded ? "rotate-90" : ""}`}
        >
          <ChevronRight
            className={`w-3.5 h-3.5 text-muted group-hover:text-orange-dark transition-all`}
          />
        </div>
      </button>
      {isExpanded && (
        <div className='animate-in fade-in slide-in-from-top-2 duration-200'>{children}</div>
      )}
    </div>
  );
}
export default FilterSection;

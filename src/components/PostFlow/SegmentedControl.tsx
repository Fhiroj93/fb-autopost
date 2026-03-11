import { motion } from "framer-motion";

interface SegmentedControlProps {
  options: { label: string; value: string }[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

const SegmentedControl = ({ options, value, onChange, disabled }: SegmentedControlProps) => {
  return (
    <div className="flex w-full p-1 rounded-full" style={{ background: "hsla(222, 30%, 14%, 0.8)" }}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          disabled={disabled}
          onClick={() => onChange(option.value)}
          className="flex-1 relative text-center px-4 py-2.5 rounded-full text-sm font-medium transition-colors duration-150 disabled:opacity-50"
          style={{ color: value === option.value ? "hsl(210, 40%, 98%)" : "hsl(220, 14%, 65%)" }}
        >
          {value === option.value && (
            <motion.div
              layoutId={`segment-${options.map(o => o.value).join("-")}`}
              className="absolute inset-0 rounded-full"
              style={{ background: "hsla(222, 30%, 20%, 0.6)", boxShadow: "inset 0 1px 2px hsla(0,0%,0%,0.3)" }}
              transition={{ type: "spring", stiffness: 400, damping: 30 }}
            />
          )}
          <span className="relative z-10">{option.label}</span>
        </button>
      ))}
    </div>
  );
};

export default SegmentedControl;

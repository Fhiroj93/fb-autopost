import { motion } from "framer-motion";

interface ScheduleToggleProps {
  enabled: boolean;
  onChange: (enabled: boolean) => void;
  disabled?: boolean;
}

const ScheduleToggle = ({ enabled, onChange, disabled }: ScheduleToggleProps) => {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onChange(!enabled)}
      className="flex items-center gap-3 disabled:opacity-50"
    >
      <div
        className="w-12 h-7 rounded-full p-1 transition-colors duration-150 cursor-pointer"
        style={{ background: enabled ? "hsl(38, 92%, 50%)" : "hsla(222, 30%, 20%, 0.8)" }}
      >
        <motion.div
          className="w-5 h-5 rounded-full"
          style={{ background: enabled ? "hsl(228, 48%, 6%)" : "hsl(220, 14%, 65%)" }}
          animate={{ x: enabled ? 20 : 0 }}
          transition={{ type: "spring", stiffness: 400, damping: 30 }}
        />
      </div>
      <span className="text-sm" style={{ color: "hsl(220, 14%, 65%)" }}>
        {enabled ? "Schedule for Later" : "Post Now"}
      </span>
    </button>
  );
};

export default ScheduleToggle;

import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AlertCircle, X } from 'lucide-react';

export function QuotaBanner() {
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    const handleQuotaError = (e: any) => {
      setErrorMessage(e.detail?.message || 'Batas kuota harian tercapai.');
    };

    window.addEventListener('app_quota_exceeded', handleQuotaError);
    return () => window.removeEventListener('app_quota_exceeded', handleQuotaError);
  }, []);

  if (!errorMessage) return null;

  return (
    <AnimatePresence>
      <motion.div 
        initial={{ opacity: 0, y: -50 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -50 }}
        className="fixed top-24 left-1/2 -translate-x-1/2 z-[100] w-[90%] max-w-md bg-red-950 border border-red-500/50 p-4 shadow-2xl backdrop-blur-md"
      >
        <div className="flex items-start gap-4">
          <AlertCircle className="text-red-500 shrink-0 mt-0.5" size={20} />
          <div className="flex-grow">
            <h3 className="text-white text-sm font-bold uppercase tracking-widest mb-1">Quota limit Reached</h3>
            <p className="text-white/70 text-xs leading-relaxed">
              {errorMessage} Harap tunggu hingga kuota direset oleh Google besok pagi.
            </p>
          </div>
          <button 
            onClick={() => setErrorMessage(null)}
            className="text-white/40 hover:text-white transition-colors"
          >
            <X size={18} />
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

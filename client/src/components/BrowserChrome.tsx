import { X } from "lucide-react";

interface BrowserChromeProps {
  url: string;
  children: React.ReactNode;
  onClose?: () => void;
  showClose?: boolean;
}

export function BrowserChrome({
  url,
  children,
  onClose,
  showClose = false,
}: BrowserChromeProps) {
  return (
    <div>
      <div className="bg-[#2a2a2a] rounded-t-xl px-4 py-2 flex items-center gap-2 border border-white/10 border-b-0">
        <div className="flex gap-1.5">
          <div className="w-3 h-3 rounded-full bg-red-500/60" />
          <div className="w-3 h-3 rounded-full bg-yellow-500/60" />
          <div className="w-3 h-3 rounded-full bg-green-500/60" />
        </div>
        <div className="flex-1 bg-[#1a1a1a] rounded px-3 py-1 text-xs text-gray-400 ml-2 truncate">
          {url}
        </div>
        {showClose && onClose && (
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded flex items-center justify-center hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4 text-gray-400" />
          </button>
        )}
      </div>
      <div className="bg-[#111] border border-white/10 border-t-0 rounded-b-xl">
        {children}
      </div>
    </div>
  );
}

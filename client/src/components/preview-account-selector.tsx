import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  PREVIEW_ACCOUNTS,
  getStoredPreviewAccountId,
  setStoredPreviewAccountId,
} from "@/lib/previewAccounts";

type Props = {
  value: string;
  onChange: (id: string) => void;
};

export function PreviewAccountSelector({ value, onChange }: Props) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-amber-200/80 shrink-0">Account</span>
      <Select
        value={value || getStoredPreviewAccountId()}
        onValueChange={(id) => {
          setStoredPreviewAccountId(id);
          onChange(id);
        }}
      >
        <SelectTrigger className="h-8 w-[180px] bg-black/40 border-amber-500/30 text-amber-100 text-xs">
          <SelectValue placeholder="Select account" />
        </SelectTrigger>
        <SelectContent>
          {PREVIEW_ACCOUNTS.map((a) => (
            <SelectItem key={a.id} value={a.id}>
              {a.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

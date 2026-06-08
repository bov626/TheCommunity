import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { updateMemberProfile } from "@/lib/api";
import { useUser } from "@/lib/userContext";
import { supabase } from "@/lib/supabase";

type MemberProfileDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function MemberProfileDialog({
  open,
  onOpenChange,
}: MemberProfileDialogProps) {
  const { currentUser, updateProfile, isPreviewMode } = useUser();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !currentUser) return;
    setFirstName(currentUser.firstName);
    setLastName(currentUser.lastName);
  }, [open, currentUser]);

  const handleSave = async () => {
    const trimmedFirst = firstName.trim();
    const trimmedLast = lastName.trim();
    if (!trimmedFirst) {
      toast.error("First name is required");
      return;
    }

    setSaving(true);
    try {
      await updateMemberProfile(trimmedFirst, trimmedLast);

      if (!isPreviewMode && supabase) {
        await supabase.auth.updateUser({
          data: {
            first_name: trimmedFirst,
            last_name: trimmedLast,
            firstName: trimmedFirst,
            lastName: trimmedLast,
          },
        });
      }

      updateProfile(trimmedFirst, trimmedLast);
      toast.success("Profile updated");
      onOpenChange(false);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to update profile",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-[#111] border-white/10 text-white sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Your profile</DialogTitle>
          <DialogDescription className="text-muted-foreground">
            Update how your name appears in Jumpseat.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="profile-first-name">First name</Label>
              <Input
                id="profile-first-name"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="bg-black/40 border-white/10"
                autoComplete="given-name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="profile-last-name">Last name</Label>
              <Input
                id="profile-last-name"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="bg-black/40 border-white/10"
                autoComplete="family-name"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="profile-email">Email</Label>
            <Input
              id="profile-email"
              value={currentUser?.email ?? ""}
              disabled
              className="bg-black/20 border-white/10 text-muted-foreground"
            />
            <p className="text-xs text-muted-foreground">
              Email is tied to your login. Contact support if you need to change
              it.
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            className="border-white/10"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button
            type="button"
            className="bg-red-600 hover:bg-red-700"
            onClick={() => void handleSave()}
            disabled={saving}
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Saving…
              </>
            ) : (
              "Save"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

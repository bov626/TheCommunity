import { useState } from "react";
import { Link } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  fetchAdminMembers,
  createAdminMember,
  deleteAdminMember,
  type AdminMember,
} from "@/lib/api";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import {
  Search,
  Plus,
  User,
  AlertCircle,
  Eye,
  EyeOff,
  Copy,
  Check,
  Loader2,
  Trash2,
  ChevronRight,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { MemberProgressBubbles } from "@/components/admin/member-progress-bubbles";

function memberFullName(member: AdminMember): string {
  return `${member.first_name} ${member.last_name}`.trim();
}

const MEMBER_SIGN_IN_URL = "https://joblab.tech/login";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildMemberInviteContent(
  firstName: string,
  username: string,
  password: string,
) {
  const greeting = `${firstName.trim()} lets get you logged in.`;
  const plain = `${greeting}\n\nUsername: ${username}\nPassword: ${password}\n\nYou can sign in at joblab.tech\n\n-W.W.`;
  const html = `<p>${escapeHtml(greeting)}</p><p>Username: ${escapeHtml(username)}<br>Password: ${escapeHtml(password)}</p><p>You can sign in at <a href="${MEMBER_SIGN_IN_URL}">joblab.tech</a></p><p>-W.W.</p>`;

  return { plain, html };
}

export default function AdminMembersPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");
  const [isAddOpen, setIsAddOpen] = useState(false);

  const { data: members = [], isLoading, error } = useQuery({
    queryKey: ["admin-members"],
    queryFn: fetchAdminMembers,
  });

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [generatedPassword, setGeneratedPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isCreated, setIsCreated] = useState(false);
  const [memberToDelete, setMemberToDelete] = useState<AdminMember | null>(
    null,
  );

  const createMutation = useMutation({
    mutationFn: createAdminMember,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["admin-members"] });
      setGeneratedPassword(data.generatedPassword);
      setIsCreated(true);
    },
    onError: (err: Error) => {
      toast({
        title: "Error",
        description: err.message || "Failed to create member.",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteAdminMember,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-members"] });
      setMemberToDelete(null);
      toast({
        title: "Member deleted",
        description: "The account and all related data were removed.",
      });
    },
    onError: (err: Error) => {
      toast({
        title: "Delete failed",
        description: err.message || "Could not delete member.",
        variant: "destructive",
      });
    },
  });

  const filteredMembers = members.filter((member) => {
    const haystack = `${memberFullName(member)} ${member.email}`.toLowerCase();
    return haystack.includes(searchTerm.toLowerCase());
  });

  const handleCreate = () => {
    if (!firstName.trim() || !lastName.trim() || !email.trim()) return;
    createMutation.mutate({
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      email: email.trim(),
    });
  };

  const handleCopyInvite = async () => {
    const { plain, html } = buildMemberInviteContent(
      firstName,
      email,
      generatedPassword,
    );

    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          "text/plain": new Blob([plain], { type: "text/plain" }),
          "text/html": new Blob([html], { type: "text/html" }),
        }),
      ]);
    } catch {
      await navigator.clipboard.writeText(plain);
    }

    toast({
      title: "Invite copied",
      description: "Login credentials copied to clipboard.",
    });
  };

  const resetForm = () => {
    setIsAddOpen(false);
    setIsCreated(false);
    setFirstName("");
    setLastName("");
    setEmail("");
    setGeneratedPassword("");
    setShowPassword(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Members</h1>
          <p className="mt-1 text-muted-foreground">
            Create community accounts and share login credentials.
          </p>
        </div>
        <Button
          onClick={() => setIsAddOpen(true)}
          className="bg-primary font-bold text-white hover:bg-primary/90"
        >
          <Plus className="mr-2 h-4 w-4" />
          Add Member
        </Button>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search members..."
          className="border-white/10 bg-[#111] pl-9 text-white"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      <div className="grid gap-4">
        {isLoading && (
          <div className="rounded-lg border border-white/5 bg-[#111] p-12 text-center text-muted-foreground">
            <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin" />
            Loading members...
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-12 text-center text-red-400">
            <AlertCircle className="mx-auto mb-2 h-6 w-6" />
            <p className="font-medium">Failed to load members</p>
            <p className="mt-2 text-sm text-red-300/90">
              {error instanceof Error
                ? error.message
                : "Please try again."}
            </p>
            <p className="mt-3 text-xs text-muted-foreground">
              If you just added admin, restart the dev server so{" "}
              <code className="text-white/70">/api/admin/members</code> is
              registered.
            </p>
          </div>
        )}

        {!isLoading &&
          !error &&
          filteredMembers.map((member) => (
            <Link key={member.id} href={`/admin/members/${member.id}`}>
              <Card className="cursor-pointer border-white/10 bg-[#111] transition-colors hover:border-white/20">
                <CardContent className="flex flex-col gap-4 p-6 md:flex-row md:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/10 text-muted-foreground">
                      <User className="h-6 w-6" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-lg font-bold">
                        {memberFullName(member)}
                      </h3>
                      <div className="mt-1 flex flex-col gap-1 text-sm text-muted-foreground md:flex-row md:items-center md:gap-3">
                        <span className="truncate">{member.email}</span>
                        <span className="hidden text-white/20 md:inline">•</span>
                        <span className="capitalize">{member.status}</span>
                        <span className="hidden text-white/20 md:inline">•</span>
                        <span>
                          Created{" "}
                          {member.created_at
                            ? new Date(member.created_at).toLocaleDateString(
                                "en-US",
                                {
                                  month: "short",
                                  day: "numeric",
                                  year: "numeric",
                                },
                              )
                            : "N/A"}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <MemberProgressBubbles progress={member.progress} />
                    <ChevronRight className="hidden h-5 w-5 shrink-0 text-muted-foreground md:block" />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="shrink-0 text-muted-foreground hover:bg-red-500/10 hover:text-red-400"
                      onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        setMemberToDelete(member);
                      }}
                      aria-label={`Delete ${memberFullName(member)}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}

        {!isLoading && !error && filteredMembers.length === 0 && (
          <div className="rounded-lg border border-dashed border-white/5 bg-[#111] p-12 text-center text-muted-foreground">
            {members.length === 0 ? (
              <>
                <User className="mx-auto mb-4 h-12 w-12 opacity-50" />
                <p className="mb-2 text-lg font-semibold">No members yet</p>
                <p className="text-sm">
                  Click &quot;Add Member&quot; to create the first account.
                </p>
              </>
            ) : (
              <>No members found matching &quot;{searchTerm}&quot;</>
            )}
          </div>
        )}
      </div>

      <Dialog open={isAddOpen} onOpenChange={(open) => !open && resetForm()}>
        <DialogContent className="border-white/10 bg-[#0a0a0a] text-white sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Add Member</DialogTitle>
          </DialogHeader>

          {!isCreated ? (
            <div className="space-y-4 py-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="memberFirstName">First name</Label>
                  <Input
                    id="memberFirstName"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="border-white/10 bg-white/5"
                    placeholder="Jane"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="memberLastName">Last name</Label>
                  <Input
                    id="memberLastName"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="border-white/10 bg-white/5"
                    placeholder="Doe"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="memberEmail">Email</Label>
                <Input
                  id="memberEmail"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="border-white/10 bg-white/5"
                  placeholder="jane@example.com"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-6 py-4">
              <div className="flex items-center gap-3 rounded-lg border border-green-500/20 bg-green-500/10 p-4">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-green-500/20 text-green-500">
                  <Check className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-bold text-green-500">Member created</p>
                  <p className="text-xs text-green-400/80">
                    Copy these credentials to share.
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="space-y-1">
                  <Label className="text-xs uppercase text-muted-foreground">
                    Email
                  </Label>
                  <div className="flex gap-2">
                    <Input
                      readOnly
                      value={email}
                      className="border-white/10 bg-white/5 font-mono"
                    />
                    <Button
                      size="icon"
                      variant="outline"
                      onClick={() => navigator.clipboard.writeText(email)}
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs uppercase text-muted-foreground">
                    Password
                  </Label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Input
                        readOnly
                        type={showPassword ? "text" : "password"}
                        value={generatedPassword}
                        className="border-white/10 bg-white/5 pr-10 font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-white"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    <Button
                      size="icon"
                      variant="outline"
                      onClick={() =>
                        navigator.clipboard.writeText(generatedPassword)
                      }
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            {!isCreated ? (
              <>
                <Button variant="ghost" onClick={resetForm}>
                  Cancel
                </Button>
                <Button
                  onClick={handleCreate}
                  disabled={
                    createMutation.isPending ||
                    !firstName.trim() ||
                    !lastName.trim() ||
                    !email.trim()
                  }
                  className="bg-primary text-white"
                >
                  {createMutation.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    "Create Member"
                  )}
                </Button>
              </>
            ) : (
              <>
                <Button variant="outline" onClick={handleCopyInvite}>
                  <Copy className="mr-2 h-4 w-4" />
                  Copy Invite
                </Button>
                <Button onClick={resetForm} className="bg-primary text-white">
                  Done
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={memberToDelete != null}
        onOpenChange={(open) => !open && setMemberToDelete(null)}
      >
        <AlertDialogContent className="border-white/10 bg-[#0a0a0a] text-white">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete member account?</AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground">
              This permanently removes{" "}
              <span className="font-medium text-white">
                {memberToDelete ? memberFullName(memberToDelete) : ""}
              </span>{" "}
              ({memberToDelete?.email}) — their login, profile, documents,
              applications, and interviews. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-white/10 bg-transparent text-white hover:bg-white/5">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 text-white hover:bg-red-700"
              disabled={deleteMutation.isPending}
              onClick={(event) => {
                event.preventDefault();
                if (memberToDelete) {
                  deleteMutation.mutate(memberToDelete.id);
                }
              }}
            >
              {deleteMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete account"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

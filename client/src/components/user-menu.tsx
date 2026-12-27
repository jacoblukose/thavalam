import { LogOut, Settings } from "lucide-react";
import { Link } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchCurrentUser, logout } from "@/lib/api";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export function UserMenu() {
  const queryClient = useQueryClient();
  const { data: user, isLoading } = useQuery({
    queryKey: ["currentUser"],
    queryFn: fetchCurrentUser,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  if (isLoading || !user) return null;

  const initials = user.name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const handleLogout = async () => {
    await logout();
    queryClient.clear();
    window.location.href = "/";
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          aria-label="Account menu"
          className="relative size-9 rounded-full border border-border/80 p-0 overflow-hidden cursor-pointer shrink-0 hover:ring-2 hover:ring-ring/30 transition-all"
        >
          <Avatar className="size-9 rounded-full">
            <AvatarImage src={user.picture ?? undefined} alt={user.name} referrerPolicy="no-referrer" />
            <AvatarFallback className="rounded-full bg-secondary text-xs font-semibold text-foreground">
              {initials}
            </AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-64 rounded-2xl border border-border bg-popover p-2 text-popover-foreground shadow-lg"
      >
        <div className="flex items-center gap-3 px-2 py-2.5">
          <Avatar className="size-10 rounded-full border border-border/60">
            <AvatarImage src={user.picture ?? undefined} alt={user.name} referrerPolicy="no-referrer" />
            <AvatarFallback className="rounded-full bg-secondary text-sm font-semibold text-foreground">
              {initials}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-foreground">
              {user.name}
            </div>
            <div className="truncate text-xs text-muted-foreground">
              {user.email}
            </div>
          </div>
        </div>
        <DropdownMenuSeparator className="my-1 bg-border" />
        <Link href="/profile">
          <DropdownMenuItem className="gap-2.5 rounded-xl px-3 py-2 text-sm cursor-pointer">
            <Settings className="size-4 text-muted-foreground" strokeWidth={1.75} />
            Profile &amp; Settings
          </DropdownMenuItem>
        </Link>
        <DropdownMenuItem
          onClick={handleLogout}
          className="gap-2.5 rounded-xl px-3 py-2 text-sm text-destructive focus:text-destructive cursor-pointer"
        >
          <LogOut className="size-4" strokeWidth={1.75} />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

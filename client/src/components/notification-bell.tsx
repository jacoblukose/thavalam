import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Bell, Check, CheckCheck, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  fetchCurrentUser,
  fetchNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  clearNotifications,
} from "@/lib/api";

export function NotificationBell() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const { data: user } = useQuery({
    queryKey: ["currentUser"],
    queryFn: fetchCurrentUser,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  const { data: notifications = [] } = useQuery({
    queryKey: ["notifications"],
    queryFn: fetchNotifications,
    enabled: !!user,
    refetchInterval: 30_000,
  });

  const unreadCount = notifications.filter((n) => !n.read).length;

  const markRead = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const markAllRead = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const clearAll = useMutation({
    mutationFn: clearNotifications,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  // Only show notifications bell once signed in
  if (!user) return null;

  const timeAgo = (date: string | Date) => {
    const diff = Date.now() - new Date(date).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    return `${days}d ago`;
  };

  return (
    <div className="relative shrink-0" ref={ref}>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Notifications"
        className="relative size-9 rounded-full border border-white/30 bg-white/10 text-white transition-colors duration-150 hover:bg-white/20 hover:text-white cursor-pointer"
        onClick={() => setOpen(!open)}
      >
        <Bell className="size-4" strokeWidth={1.6} />
        {unreadCount > 0 && (
          <span className="pg-num absolute -right-0.5 -top-0.5 grid size-4 place-items-center rounded-full bg-[#FEC868] text-[10px] font-semibold text-[#473C33]">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </Button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-lg">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <span className="text-sm font-medium text-foreground">Alerts</span>
            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
                  onClick={() => markAllRead.mutate()}
                >
                  <CheckCheck className="size-3.5" strokeWidth={1.5} />
                  Read all
                </Button>
              )}
              {notifications.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
                  onClick={() => clearAll.mutate()}
                >
                  <Trash2 className="size-3.5" strokeWidth={1.5} />
                  Clear
                </Button>
              )}
            </div>
          </div>

          <div className="max-h-72 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="px-4 py-10 text-center text-sm text-muted-foreground">
                You're all caught up.
              </div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`flex items-start gap-3 border-b border-border/60 px-4 py-3 last:border-0 transition-colors ${
                    n.read ? "opacity-60" : "bg-[#FAECE0]/60"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-foreground">{n.title}</div>
                    <div className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                      {n.message}
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-muted-foreground/80">
                      {timeAgo(n.createdAt)}
                    </div>
                  </div>
                  {!n.read && (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Mark as read"
                      className="size-7 shrink-0 rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
                      onClick={() => markRead.mutate(n.id)}
                    >
                      <Check className="size-3.5" strokeWidth={1.6} />
                    </Button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

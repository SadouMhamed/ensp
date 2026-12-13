"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CircleUserRoundIcon,
  EllipsisVerticalIcon,
  LogOutIcon,
  MonitorSmartphoneIcon,
} from "lucide-react";

import { toast } from "sonner";
import { logout } from "@/lib/api/auth";
import { errorMessage } from "@/lib/api/errors";
import {
  getMySessionsAction,
  type UserSessionsResult,
} from "@/server/actions/sessions";
import {
  SessionsDialog,
  withNetworkFallback,
} from "@/components/dashboard/sessions/sessions-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join("") || "?"
  );
}

export function NavUser({
  user,
}: {
  user: {
    name: string;
    email: string;
    image?: string | null;
    role: string;
  };
}) {
  const { isMobile } = useSidebar();
  const router = useRouter();
  const [sessionsPromise, setSessionsPromise] =
    useState<Promise<UserSessionsResult> | null>(null);

  // Start loading on click (not in an effect), so the skeleton shows only as long as needed.
  function openSessions() {
    setSessionsPromise(withNetworkFallback(getMySessionsAction()));
  }

  async function handleSignOut() {
    try {
      await logout();
    } catch (error) {
      toast.error(errorMessage(error));
      return;
    }
    router.push("/login");
    router.refresh();
  }

  const avatar = (
    <Avatar className="size-8 rounded-lg">
      {user.image ? <AvatarImage src={user.image} alt={user.name} /> : null}
      <AvatarFallback className="rounded-lg">
        {initials(user.name)}
      </AvatarFallback>
    </Avatar>
  );

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton size="lg" className="aria-expanded:bg-muted" />
            }
          >
            {avatar}
            <div className="grid flex-1 text-left text-sm leading-tight">
              <span className="truncate font-medium">{user.name}</span>
              <span className="truncate text-xs text-foreground/70">
                {user.email}
              </span>
            </div>
            <EllipsisVerticalIcon className="ml-auto size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="min-w-56"
            side={isMobile ? "bottom" : "right"}
            align="end"
            sideOffset={4}
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel className="p-0 font-normal">
                <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                  {avatar}
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-medium">{user.name}</span>
                    <span className="truncate text-xs text-muted-foreground">
                      {user.email}
                    </span>
                  </div>
                  <Badge variant="outline" className="capitalize">
                    {user.role}
                  </Badge>
                </div>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem render={<Link href="/dashboard/settings" />}>
                <CircleUserRoundIcon />
                Account
              </DropdownMenuItem>
              <DropdownMenuItem onClick={openSessions}>
                <MonitorSmartphoneIcon />
                My sessions
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleSignOut}>
              <LogOutIcon />
              Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        {/* Mounted only while open, so each opening loads fresh data. */}
        {sessionsPromise ? (
          <SessionsDialog
            target={{ kind: "me" }}
            sessionsPromise={sessionsPromise}
            open
            onOpenChange={(open) => !open && setSessionsPromise(null)}
          />
        ) : null}
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

"use client";

import { useState } from "react";
import {
  ArrowUpIcon,
  ArrowUpRightIcon,
  CheckIcon,
  CircleAlertIcon,
  CopyIcon,
  FileTextIcon,
  InboxIcon,
  MessageSquareIcon,
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  SettingsIcon,
  SparklesIcon,
  ThumbsUpIcon,
  TrashIcon,
  XIcon,
} from "lucide-react";
import {
  Avatar,
  AvatarBadge,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
} from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
} from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

const row = "flex flex-wrap items-center justify-center gap-3";

export function AvatarDemo() {
  return (
    <div className={row}>
      <Avatar size="sm">
        <AvatarFallback>M</AvatarFallback>
      </Avatar>
      <Avatar>
        <AvatarFallback>AI</AvatarFallback>
        <AvatarBadge className="bg-emerald-500" />
      </Avatar>
      <Avatar size="lg">
        <AvatarFallback>
          <SparklesIcon className="size-4" />
        </AvatarFallback>
      </Avatar>
      <AvatarGroup>
        <Avatar>
          <AvatarFallback>M</AvatarFallback>
        </Avatar>
        <Avatar>
          <AvatarFallback>A</AvatarFallback>
        </Avatar>
        <AvatarGroupCount>+3</AvatarGroupCount>
      </AvatarGroup>
    </div>
  );
}

export function BadgeDemo() {
  return (
    <div className={row}>
      <Badge>Default</Badge>
      <Badge variant="secondary">Secondary</Badge>
      <Badge variant="destructive">Destructive</Badge>
      <Badge variant="outline">Outline</Badge>
      <Badge variant="ghost">Ghost</Badge>
    </div>
  );
}

export function BadgeIconsDemo() {
  return (
    <div className={row}>
      <Badge variant="secondary">
        <CheckIcon />
        Ran 3 tools
      </Badge>
      <Badge variant="secondary">
        <CircleAlertIcon />
        Needs approval
      </Badge>
      <Badge variant="destructive">
        <XIcon />
        Failed
      </Badge>
    </div>
  );
}

export function BadgeLinksDemo() {
  return (
    <div className={row}>
      <Badge
        variant="secondary"
        render={
          <a
            href="https://github.com/assistant-ui/assistant-ui"
            target="_blank"
            rel="noopener noreferrer"
          />
        }
      >
        GitHub
        <ArrowUpRightIcon />
      </Badge>
      <Badge
        variant="outline"
        render={
          <a
            href="https://www.npmjs.com/package/@assistant-ui/react"
            target="_blank"
            rel="noopener noreferrer"
          />
        }
      >
        npm
        <ArrowUpRightIcon />
      </Badge>
    </div>
  );
}

export function ButtonDemo() {
  return (
    <div className={row}>
      <Button>Send</Button>
      <Button variant="secondary">Regenerate</Button>
      <Button variant="outline">Attach</Button>
      <Button variant="ghost">Cancel</Button>
      <Button variant="destructive">Delete thread</Button>
      <Button variant="link">Learn more</Button>
    </div>
  );
}

export function ButtonSizesDemo() {
  return (
    <div className={row}>
      <Button size="xs">Extra small</Button>
      <Button size="sm">Small</Button>
      <Button>Default</Button>
      <Button size="lg">Large</Button>
      <Button size="icon-sm" aria-label="Copy">
        <CopyIcon />
      </Button>
      <Button size="icon" aria-label="Send">
        <ArrowUpIcon />
      </Button>
    </div>
  );
}

export function ButtonIconsDemo() {
  return (
    <div className={row}>
      <Button>
        <PlusIcon />
        New thread
      </Button>
      <Button variant="secondary">
        <RefreshCwIcon />
        Retry
      </Button>
      <Button variant="outline" disabled>
        <ArrowUpIcon />
        Sending
      </Button>
    </div>
  );
}

export function CommandDemo() {
  return (
    <Command className="h-auto w-full max-w-sm border">
      <CommandInput placeholder="Search commands" />
      <CommandList>
        <CommandEmpty>No command matches.</CommandEmpty>
        <CommandGroup heading="Thread">
          <CommandItem>
            <PlusIcon />
            New thread
            <CommandShortcut>⌘N</CommandShortcut>
          </CommandItem>
          <CommandItem>
            <SearchIcon />
            Search threads
            <CommandShortcut>⌘K</CommandShortcut>
          </CommandItem>
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Model">
          <CommandItem>
            <SparklesIcon />
            Switch model
          </CommandItem>
          <CommandItem>
            <SettingsIcon />
            Open settings
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </Command>
  );
}

export function DialogDemo() {
  return (
    <Dialog>
      <DialogTrigger render={<Button variant="outline" />}>
        <TrashIcon />
        Delete thread
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete this thread?</DialogTitle>
          <DialogDescription>
            Its 14 messages and 2 files are removed for good.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button variant="ghost" />}>Cancel</DialogClose>
          <DialogClose render={<Button variant="destructive" />}>
            Delete
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function InputDemo() {
  return (
    <div className="flex w-full max-w-xs flex-col gap-3">
      <Input placeholder="Name this thread" aria-label="Thread name" />
      <Input defaultValue="Release notes for 0.14" aria-label="Thread name" />
      <Input placeholder="Disabled" aria-label="Disabled" disabled />
      <Input defaultValue="not a key" aria-label="API key" aria-invalid />
    </div>
  );
}

export function LabelDemo() {
  return (
    <div className="flex w-full max-w-xs flex-col gap-2">
      <Label htmlFor="ui-demo-key">API key</Label>
      <Input id="ui-demo-key" placeholder="sk-…" />
    </div>
  );
}

export function PopoverDemo() {
  return (
    <Popover>
      <PopoverTrigger render={<Button variant="outline" />}>
        <SparklesIcon />
        Fable 5.2
      </PopoverTrigger>
      <PopoverContent>
        <PopoverHeader>
          <PopoverTitle>Fable 5.2</PopoverTitle>
          <PopoverDescription>
            1M tokens of context. Best for long, multi-step work.
          </PopoverDescription>
        </PopoverHeader>
      </PopoverContent>
    </Popover>
  );
}

export function SeparatorDemo() {
  return (
    <div className="w-full max-w-xs text-sm">
      <p className="font-medium">Release notes</p>
      <p className="text-muted-foreground">Drafted by the assistant</p>
      <Separator className="my-3" />
      <div className="flex h-5 items-center gap-3">
        <span>Copy</span>
        <Separator orientation="vertical" />
        <span>Edit</span>
        <Separator orientation="vertical" />
        <span>Share</span>
      </div>
    </div>
  );
}

const THREADS = [
  { title: "Release notes for 0.14", icon: FileTextIcon },
  { title: "Vendor contract review", icon: MessageSquareIcon },
  { title: "Payments timeout", icon: MessageSquareIcon },
] as const;

export function SidebarDemo() {
  const [active, setActive] = useState<string>(THREADS[0].title);

  return (
    <SidebarProvider className="h-60 min-h-0 w-64 overflow-hidden rounded-xl border">
      <Sidebar collapsible="none" className="w-full">
        <SidebarHeader>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton>
                <PlusIcon />
                <span>New thread</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton>
                <InboxIcon />
                <span>Inbox</span>
              </SidebarMenuButton>
              <SidebarMenuBadge>4</SidebarMenuBadge>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Today</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {THREADS.map((thread) => (
                  <SidebarMenuItem key={thread.title}>
                    <SidebarMenuButton
                      isActive={active === thread.title}
                      onClick={() => setActive(thread.title)}
                    >
                      <thread.icon />
                      <span>{thread.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
      </Sidebar>
    </SidebarProvider>
  );
}

export function SkeletonDemo() {
  return (
    <div className="flex w-full max-w-sm items-start gap-3">
      <Skeleton className="size-8 shrink-0 rounded-full" />
      <div className="flex flex-1 flex-col gap-2 pt-1">
        <Skeleton className="h-3.5 w-11/12" />
        <Skeleton className="h-3.5 w-full" />
        <Skeleton className="h-3.5 w-2/3" />
      </div>
    </div>
  );
}

export function TextareaDemo() {
  return (
    <div className="flex w-full max-w-sm flex-col gap-2">
      <Label htmlFor="ui-demo-feedback">What went wrong?</Label>
      <Textarea
        id="ui-demo-feedback"
        placeholder="The answer missed the second file"
      />
    </div>
  );
}

export function TooltipDemo() {
  return (
    <TooltipProvider>
      <div className={row}>
        {(
          [
            ["Copy", CopyIcon],
            ["Good response", ThumbsUpIcon],
            ["Regenerate", RefreshCwIcon],
          ] as const
        ).map(([label, Icon]) => (
          <Tooltip key={label}>
            <TooltipTrigger
              render={
                <Button variant="ghost" size="icon-sm" aria-label={label} />
              }
            >
              <Icon />
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
          </Tooltip>
        ))}
      </div>
    </TooltipProvider>
  );
}

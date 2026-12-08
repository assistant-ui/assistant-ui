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
} from "@/components/ui/radix/avatar";
import { Badge } from "@/components/ui/radix/badge";
import { Button } from "@/components/ui/radix/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/radix/command";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/radix/dialog";
import { Input } from "@/components/ui/radix/input";
import { Label } from "@/components/ui/radix/label";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/radix/popover";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { Separator } from "@/components/ui/radix/separator";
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
} from "@/components/ui/radix/sidebar";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/radix/tooltip";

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
      <Badge variant="secondary" asChild>
        <a
          href="https://github.com/assistant-ui/assistant-ui"
          target="_blank"
          rel="noopener noreferrer"
        >
          GitHub
          <ArrowUpRightIcon />
        </a>
      </Badge>
      <Badge variant="outline" asChild>
        <a
          href="https://www.npmjs.com/package/@assistant-ui/react"
          target="_blank"
          rel="noopener noreferrer"
        >
          npm
          <ArrowUpRightIcon />
        </a>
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
      <DialogTrigger asChild>
        <Button variant="outline">
          <TrashIcon />
          Delete thread
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete this thread?</DialogTitle>
          <DialogDescription>
            Its 14 messages and 2 files are removed for good.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">Cancel</Button>
          </DialogClose>
          <DialogClose asChild>
            <Button variant="destructive">Delete</Button>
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
      <Label htmlFor="ui-demo-key-radix">API key</Label>
      <Input id="ui-demo-key-radix" placeholder="sk-…" />
    </div>
  );
}

export function PopoverDemo() {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline">
          <SparklesIcon />
          Fable 5.2
        </Button>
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

export function ResizableDemo() {
  return (
    <ResizablePanelGroup
      orientation="horizontal"
      className="h-56 w-full max-w-xl overflow-hidden rounded-xl border"
    >
      <ResizablePanel defaultSize="40%" minSize="20%">
        <div className="text-muted-foreground flex h-full items-center justify-center text-sm">
          Chat
        </div>
      </ResizablePanel>
      <ResizableHandle withHandle />
      <ResizablePanel defaultSize="60%" minSize="20%">
        <div className="text-muted-foreground flex h-full items-center justify-center text-sm">
          Canvas
        </div>
      </ResizablePanel>
    </ResizablePanelGroup>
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
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label={label}>
                <Icon />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
          </Tooltip>
        ))}
      </div>
    </TooltipProvider>
  );
}

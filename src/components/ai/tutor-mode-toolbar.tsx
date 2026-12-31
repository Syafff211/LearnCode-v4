"use client";

import * as React from "react";
import {
  BookOpen,
  Bug,
  Check,
  ChevronDown,
  ClipboardCheck,
  FileSearch,
  FlaskConical,
  HelpCircle,
  Lightbulb,
  MessageSquare,
  type LucideIcon,
} from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { TUTOR_MODES, TUTOR_MODE_MAP, TUTOR_OVERFLOW_MODES, TUTOR_PRIMARY_MODES } from "@/lib/ai/tutor-ui";
import { cn } from "@/lib/utils";
import type { AiAction } from "@/lib/validation/ai";

const modeIcons: Record<AiAction, LucideIcon> = {
  free_chat: MessageSquare,
  explain_code: FileSearch,
  debug_code: Bug,
  hint: Lightbulb,
  code_review: ClipboardCheck,
  explain_lesson: BookOpen,
  practice_suggestions: FlaskConical,
};

export const TutorModeToolbar = React.memo(function TutorModeToolbar({
  mode,
  disabled,
  onModeChange,
}: {
  mode: AiAction;
  disabled: boolean;
  onModeChange: (mode: AiAction) => void;
}) {
  const activeMode = TUTOR_MODE_MAP[mode];
  const ActiveIcon = modeIcons[mode];

  return (
    <div className="inline-flex shrink-0 items-center gap-1.5">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            disabled={disabled}
            aria-label={`Mode AI Tutor: ${activeMode.label}`}
            title={activeMode.description}
            className="inline-flex h-8 max-w-[10rem] items-center gap-1.5 rounded-[6px] border border-line bg-surface px-2 text-xs font-medium text-ink-soft transition-colors hover:border-line-strong hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-text disabled:opacity-55 motion-reduce:transition-none sm:max-w-[12rem]"
          >
            <ActiveIcon className="size-3.5 shrink-0 text-accent-text" aria-hidden="true" />
            <span className="truncate">{activeMode.shortLabel}</span>
            <ChevronDown className="size-3.5 shrink-0" aria-hidden="true" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-[min(88vw,20rem)] p-1.5">
          <DropdownMenuLabel>Pilih mode</DropdownMenuLabel>
          {TUTOR_PRIMARY_MODES.map((entry) => {
            const Icon = modeIcons[entry.action];
            const isActive = mode === entry.action;
            return (
              <DropdownMenuItem
                key={entry.action}
                disabled={disabled}
                onSelect={() => onModeChange(entry.action)}
                className={cn("flex items-start gap-2.5 py-2", isActive && "bg-accent-soft text-ink")}
              >
                <Icon
                  className={cn("mt-0.5 size-4 shrink-0", isActive ? "text-accent-text" : "text-muted")}
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-ink">{entry.label}</p>
                  <p className="text-xs leading-snug text-muted">{entry.description}</p>
                </div>
                {isActive ? <Check className="mt-0.5 size-3.5 shrink-0 text-accent-text" aria-hidden="true" /> : null}
              </DropdownMenuItem>
            );
          })}
          <DropdownMenuSeparator />
          <DropdownMenuLabel>Mode lainnya</DropdownMenuLabel>
          {TUTOR_OVERFLOW_MODES.map((entry) => {
            const Icon = modeIcons[entry.action];
            const isActive = mode === entry.action;
            return (
              <DropdownMenuItem
                key={entry.action}
                disabled={disabled}
                onSelect={() => onModeChange(entry.action)}
                className={cn("flex items-start gap-2.5 py-2", isActive && "bg-accent-soft text-ink")}
              >
                <Icon
                  className={cn("mt-0.5 size-4 shrink-0", isActive ? "text-accent-text" : "text-muted")}
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-ink">{entry.label}</p>
                  <p className="text-xs leading-snug text-muted">{entry.description}</p>
                </div>
                {isActive ? <Check className="mt-0.5 size-3.5 shrink-0 text-accent-text" aria-hidden="true" /> : null}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Panduan semua mode AI Tutor"
            title="Panduan 7 mode AI Tutor"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-[6px] border border-line bg-surface text-ink-soft transition-colors hover:border-line-strong hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-text motion-reduce:transition-none"
          >
            <HelpCircle className="size-4" aria-hidden="true" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-[min(92vw,22rem)] p-3">
          <p className="text-xs font-semibold text-ink">Panduan 7 Mode AI Tutor</p>
          <p className="mt-0.5 text-xs text-muted">
            Mode aktif: <span className="font-medium text-ink">{activeMode.label}</span>
          </p>
          <ul className="mt-2 space-y-1.5">
            {TUTOR_MODES.map((entry) => {
              const Icon = modeIcons[entry.action];
              const isActive = entry.action === mode;
              return (
                <li
                  key={entry.action}
                  className={cn("flex items-start gap-2 rounded-[5px] px-2 py-1.5", isActive && "bg-accent-soft/75")}
                >
                  <Icon
                    className={cn("mt-0.5 size-3.5 shrink-0", isActive ? "text-accent-text" : "text-muted")}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-ink">
                      {entry.label}
                      {isActive ? <span className="ml-1.5 text-xs font-normal text-accent-text">(Aktif)</span> : null}
                    </p>
                    <p className="text-xs leading-snug text-muted">{entry.description}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
});

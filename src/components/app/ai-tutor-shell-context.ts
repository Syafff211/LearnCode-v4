import * as React from "react";

export type AiTutorShellActions = {
  navigationToggle: React.ReactNode;
  themeToggle: React.ReactNode;
  accountAvatar: React.ReactNode;
};

export const AiTutorShellActionsContext = React.createContext<AiTutorShellActions | null>(null);

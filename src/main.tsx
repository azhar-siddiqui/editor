import React from "react";
import ReactDOM from "react-dom/client";
import { RouterProvider } from "@tanstack/react-router";
import { AppearanceProvider } from "@/components/appearance/appearance-provider";
import { ThemeProvider } from "@/components/theme-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { appWindow } from "@/components/title-bar/use-app-window";
import { router } from "@/router";
import "./styles/App.css";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <ThemeProvider defaultTheme="dark" storageKey="pos-ui-theme">
      <AppearanceProvider>
        <TooltipProvider>
          <RouterProvider router={router} />
        </TooltipProvider>
      </AppearanceProvider>
    </ThemeProvider>
  </React.StrictMode>,
);

// The Tauri window starts hidden (tauri.conf.json "visible": false) so the user never sees an
// unstyled or wrong-theme frame. Show it once React's first frame has been painted.
requestAnimationFrame(() => requestAnimationFrame(appWindow.reveal));

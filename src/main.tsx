import React from "react";
import ReactDOM from "react-dom/client";
import { RouterProvider } from "@tanstack/react-router";
import { AppTooltipProvider } from "@/components/app-tooltip-provider";
import { AppearanceProvider } from "@/components/appearance/appearance-provider";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/toast";
import { appWindow } from "@/components/title-bar/use-app-window";
import { router } from "@/router";
import "./styles/App.css";
import "./styles/fonts.css";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <ThemeProvider defaultTheme="dark" storageKey="editor-ui-theme">
      <AppearanceProvider>
        <AppTooltipProvider>
          <Toaster>
            <RouterProvider router={router} />
          </Toaster>
        </AppTooltipProvider>
      </AppearanceProvider>
    </ThemeProvider>
  </React.StrictMode>,
);

// The Tauri window starts hidden (tauri.conf.json "visible": false) so the user never sees an
// unstyled or wrong-theme frame. Show it once React's first frame has been painted.
requestAnimationFrame(() => requestAnimationFrame(appWindow.reveal));

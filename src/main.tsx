import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { AppearanceProvider } from "@/components/appearance/appearance-provider";
import { NavigationProvider } from "@/components/navigation-provider";
import { ThemeProvider } from "@/components/theme-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { isDesktop } from "@/components/title-bar/use-app-window";
import { getCurrentWindow } from "@tauri-apps/api/window";
import "./styles/App.css";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <ThemeProvider defaultTheme="dark" storageKey="pos-ui-theme">
      <AppearanceProvider>
        <NavigationProvider>
          <TooltipProvider>
            <App />
          </TooltipProvider>
        </NavigationProvider>
      </AppearanceProvider>
    </ThemeProvider>
  </React.StrictMode>,
);

// The Tauri window starts hidden (tauri.conf.json "visible": false) so the user never sees an
// unstyled or wrong-theme frame. Show it once React's first frame has been painted.
if (isDesktop) {
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const win = getCurrentWindow();
      void win.show().then(() => win.setFocus());
    }),
  );
}

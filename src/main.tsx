import { createRoot } from "react-dom/client";
import { ThemeProvider } from "next-themes";
import App from "./App.tsx";
import "./index.css";
import "./lib/i18n";

createRoot(document.getElementById("root")!).render(
  <ThemeProvider attribute="class" storageKey="internhiring-theme" defaultTheme="system" enableSystem>
    <App />
  </ThemeProvider>,
);

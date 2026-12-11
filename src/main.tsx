import ReactDOM from "react-dom/client";
import "@fontsource/plus-jakarta-sans/400.css";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/600.css";
import "./index.css";
import App from "./App";
import { DialogProvider } from "./components/Dialogs";
import { MenuProvider } from "./components/ContextMenu";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <DialogProvider>
    <MenuProvider>
      <App />
    </MenuProvider>
  </DialogProvider>,
);

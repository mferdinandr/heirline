import "@mantine/core/styles.css";
import "./styles.css";
import React from "react";
import { createRoot } from "react-dom/client";
import { MantineProvider } from "@mantine/core";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { theme } from "./theme";
import Landing from "./pages/Landing";
import Owner from "./pages/Owner";
import Heir from "./pages/Heir";
import Notary from "./pages/Notary";

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <MantineProvider theme={theme} defaultColorScheme="light">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/app" element={<Owner />} />
          <Route path="/heir" element={<Heir />} />
          <Route path="/notary" element={<Notary />} />
          <Route path="*" element={<Landing />} />
        </Routes>
      </BrowserRouter>
    </MantineProvider>
  </React.StrictMode>,
);

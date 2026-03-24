import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import ResumeAgent from "../resume_agent_v5.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <ResumeAgent />
  </StrictMode>
);
